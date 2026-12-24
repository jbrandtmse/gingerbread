// Rendering core: shader patches, light system with room masks, 2-D diffusion GI,
// shadow-light pool, and the HDR post pipeline (SSAO, bloom, tone mapping).
import * as THREE from 'three';
import { SIZE } from './device.js';

export const LN = 40;
const v4s = () => Array.from({ length: LN }, () => new THREE.Vector4());
export const GRID = { cs: 0.125, x0: -14, z0: -12, nx: 224, nz: 224 };

export const U = {
  uTime: { value: 0 },
  uLP: { value: v4s() }, uLC: { value: v4s() }, uLA: { value: v4s() }, uLB: { value: v4s() },
  uLN: { value: 0 },
  uGI: { value: null },
  uGIr: { value: new THREE.Vector4(GRID.x0, GRID.z0, 1 / (GRID.cs * GRID.nx), 1 / (GRID.cs * GRID.nz)) },
  uGIon: { value: 1 },
  uSky: { value: new THREE.Color(0.155, 0.215, 0.40) },
  uGnd: { value: new THREE.Color(0.085, 0.10, 0.17) },
  uAmb: { value: new THREE.Color(0.55, 0.52, 0.5) },
  uTw: { value: [1, 1, 1, 1] },
};

// every material shares the same uniform objects
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, U); };
export const patch = (m, fn) => {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); fn(s); };
  const key = fn.toString().length + '_' + (m.name || Math.random());
  m.customProgramCacheKey = () => key;
  return m;
};

const C = THREE.ShaderChunk;
C.lights_pars_begin = /* glsl */`
#define GB_LN ${LN}
uniform vec4 uLP[GB_LN]; uniform vec4 uLC[GB_LN]; uniform vec4 uLA[GB_LN]; uniform vec4 uLB[GB_LN];
uniform int uLN; uniform sampler2D uGI; uniform vec4 uGIr; uniform float uGIon;
uniform vec3 uSky, uGnd, uAmb;
#ifndef GB_TIME
#define GB_TIME
uniform float uTime;
#endif
vec4 gbTap(vec2 xz, float up){
  vec2 uv = (xz - uGIr.xy) * uGIr.zw;
  vec2 e = abs(uv - .5) * 2.;
  float edge = 1. - smoothstep(.86, .99, max(e.x, e.y));
  uv = clamp(uv, .004, .996);
  vec4 t = up > .5 ? texture2D(uGI, vec2(uv.x, uv.y * .5 + .5)) : texture2D(uGI, vec2(uv.x, uv.y * .5));
  return vec4(t.rgb * edge, mix(1., t.a, edge));
}
vec4 gbGI(vec3 p, vec3 fn, vec3 n){
  if (uGIon < .5) return vec4(uAmb * (.8 + .2 * n.y), 0.);
  float up = step(3.36, p.y);
  vec3 q = p + fn * .2;
  vec4 a = gbTap(q.xz, up);
  vec4 b = gbTap(q.xz + n.xz * .7, up);
  vec4 g = vec4(mix(a.rgb, min(b.rgb, a.rgb * 2.5), .5), a.a);
  float roof = smoothstep(6.35, 6.6, p.y);
  g.a = mix(g.a, 1., roof); g.rgb *= 1. - roof * .9;
  g.rgb *= .84 + .16 * n.y;
  return g;
}
vec3 gbHash3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
` + C.lights_pars_begin;

C.lights_fragment_begin = C.lights_fragment_begin.replace('IncidentLight directLight;', /* glsl */`
IncidentLight directLight;
vec3 gbW = cameraPosition + (vec4(geometryPosition, 0.) * viewMatrix).xyz;
vec3 gbN = inverseTransformDirection(geometryNormal, viewMatrix);
vec3 gbSSS = vec3(0.);
#ifdef RE_Direct
for (int i = 0; i < uLN; i++) {
  if (any(lessThan(gbW, uLA[i].xyz)) || any(greaterThan(gbW, uLB[i].xyz))) continue;
  vec3 gL = uLP[i].xyz - gbW; float gd2 = dot(gL, gL), gr = uLP[i].w;
  if (gd2 > gr * gr) continue;
  float gw = 1. - gd2 * gd2 / (gr * gr * gr * gr);
  directLight.direction = normalize((viewMatrix * vec4(gL, 0.)).xyz);
  directLight.color = uLC[i].rgb * (gw * gw / (gd2 + .16));
  directLight.visible = true;
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  #ifdef GB_SSS
  gbSSS += directLight.color * pow(saturate((dot(geometryNormal, directLight.direction) + .7) / 1.7), 2.);
  #endif
}
#endif
`);

C.lights_fragment_maps = /* glsl */`
#if defined( RE_IndirectDiffuse )
  vec3 gbFN = inverseTransformDirection(nonPerturbedNormal, viewMatrix);
  vec4 gbG = gbGI(gbW, gbFN, gbN);
  vec3 gbSkyL = mix(uGnd, uSky, gbN.y * .5 + .5) * gbG.a;
  vec3 gbAmb = gbG.rgb + gbSkyL;
  irradiance += gbAmb * PI;
  #ifdef GB_SSS
    gbSSS += gbAmb * PI;
    totalEmissiveRadiance += diffuseColor.rgb * gbSSS * GB_SSS * RECIPROCAL_PI;
  #endif
  #ifdef GB_FUZZ
    totalEmissiveRadiance += diffuseColor.rgb * gbAmb * GB_FUZZ * pow(1. - saturate(dot(geometryNormal, geometryViewDir)), 3.);
  #endif
  #ifdef GB_GLITTER
  {
    float gdist = length(vViewPosition);
    vec3 gc = floor(gbW * GB_GLITTER), gh = gbHash3(gc + 71.);
    vec3 gv = inverseTransformDirection(geometryViewDir, viewMatrix);
    float gs = fract(gh.x + dot(gv, gh.yzx * 5.) + dot(gv, vec3(3., 1., 2.)));
    vec3 gf = fract(gbW * GB_GLITTER) - .5;
    float gm = smoothstep(.985, 1., gs) * smoothstep(.5, .1, length(gf)) * smoothstep(14., 3., gdist);
    totalEmissiveRadiance += gm * (gbAmb * 7. + reflectedLight.directDiffuse * 2.) ;
  }
  #endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
  vec3 gbRT = uGIon < .5 ? vec3(1.) : gbG.rgb * 1.5 + gbG.a * vec3(.10, .135, .22);
  radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * gbRT;
  #ifdef USE_CLEARCOAT
    clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * gbRT;
  #endif
#endif
`;
// baked albedo textures carry roughness in alpha
C.roughnessmap_fragment = C.roughnessmap_fragment.replace('texelRoughness.g', 'texelRoughness.a');

/* ------------------------------------------------------------------ GI */
export class GISolver {
  constructor() {
    const { nx, nz } = GRID, n = nx * nz;
    this.n = n;
    this.w = [new Float32Array(n).fill(1), new Float32Array(n).fill(1)];
    this.inside = [new Uint8Array(n), new Uint8Array(n)];
    this.v = [new Float32Array(n * 3), new Float32Array(n * 3)];
    this.sky = [new Float32Array(n), new Float32Array(n)];
    this.half = new Uint16Array(n * 2 * 4);
    this.tex = new THREE.DataTexture(this.half, nx, nz * 2, THREE.RGBAFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;
    U.uGI.value = this.tex;
  }
  rect(f, x0, x1, z0, z1, val, arr = this.w[f]) {
    const { cs, nx, nz } = GRID;
    for (let j = 0; j < nz; j++) {
      const z = GRID.z0 + (j + .5) * cs; if (z < z0 || z > z1) continue;
      for (let i = 0; i < nx; i++) {
        const x = GRID.x0 + (i + .5) * cs; if (x < x0 || x > x1) continue;
        arr[j * nx + i] = val;
      }
    }
  }
  prepare() {
    const { nx, nz, cs } = GRID;
    this.co = [0, 1].map(f => {
      const w = this.w[f], ins = this.inside[f], n = this.n;
      const wx = new Float32Array(n), wz = new Float32Array(n), inv = new Float32Array(n), list = [];
      for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const k = j * nx + i; if (!w[k]) continue;
        wx[k] = Math.min(w[k], w[k + 1]); wz[k] = Math.min(w[k], w[k + nx]); list.push(k);
      }
      for (const k of list) {
        const lam = ins[k] ? 4.2 : 1.5;
        inv[k] = 1 / (wx[k] + wx[k - 1] + wz[k] + wz[k - nx] + (cs / lam) ** 2);
      }
      return { wx, wz, inv, list: Int32Array.from(list) };
    });
    // sky visibility leaking in through windows
    for (const f of [0, 1]) {
      const { wx, wz, list } = this.co[f], s = this.sky[f], ins = this.inside[f];
      for (let k = 0; k < this.n; k++) s[k] = ins[k] ? 0 : 1;
      for (let it = 0; it < 70; it++) for (const k of list) {
        if (!ins[k]) continue;
        const d = wx[k] + wx[k - 1] + wz[k] + wz[k - nx] + (cs / .8) ** 2;
        const nv = (wx[k] * s[k + 1] + wx[k - 1] * s[k - 1] + wz[k] * s[k + nx] + wz[k - nx] * s[k - nx]) / d;
        s[k] += 1.6 * (nv - s[k]);
      }
    }
  }
  solve(f, srcs, iters = 60) {
    const { nx, cs, nz } = GRID, { wx, wz, inv, list } = this.co[f], v = this.v[f];
    const s = new Float32Array(this.n * 3);
    for (const L of srcs) {
      const ci = Math.round((L.x - GRID.x0) / cs - .5), cj = Math.round((L.z - GRID.z0) / cs - .5), R = 4, cells = [];
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const k = (cj + j) * nx + ci + i;
        if (i * i + j * j <= R * R && ci + i > 0 && ci + i < nx - 1 && cj + j > 0 && cj + j < nz - 1 && this.w[f][k] > .5) cells.push(k);
      }
      for (const k of cells) for (let c = 0; c < 3; c++) s[k * 3 + c] += L.c[c] / cells.length;
    }
    const om = 1.82;
    for (let it = 0; it < iters; it++) {
      const rev = it & 1;
      for (let q = 0; q < list.length; q++) {
        const k = rev ? list[list.length - 1 - q] : list[q], k3 = k * 3, iv = inv[k];
        const a = wx[k], b = wx[k - 1], c = wz[k], d = wz[k - nx], u = nx * 3;
        for (let h = 0; h < 3; h++) {
          const p = k3 + h;
          v[p] += om * ((a * v[p + 3] + b * v[p - 3] + c * v[p + u] + d * v[p - u] + s[p]) * iv - v[p]);
        }
      }
    }
    // write to texture with dilation into walls
    const w = this.w[f], sky = this.sky[f], off = f * this.n * 4, H = THREE.DataUtils.toHalfFloat, h = this.half;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i; let r = 0, g = 0, b = 0, a = 0;
      if (w[k]) { r = v[k * 3]; g = v[k * 3 + 1]; b = v[k * 3 + 2]; a = sky[k]; }
      else {
        let n = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const q = (j + dj) * nx + i + di; if (q < 0 || q >= this.n || !w[q]) continue;
          r += v[q * 3]; g += v[q * 3 + 1]; b += v[q * 3 + 2]; a += sky[q]; n++;
        }
        if (n) { r /= n; g /= n; b /= n; a /= n; }
      }
      const o = off + k * 4;
      h[o] = H(Math.max(0, r)); h[o + 1] = H(Math.max(0, g)); h[o + 2] = H(Math.max(0, b)); h[o + 3] = H(a);
    }
    this.tex.needsUpdate = true;
  }
}

/* -------------------------------------------------------------- lights */
export class LightRig {
  constructor(scene, nShadow) {
    this.list = []; this.gi = new GISolver(); this.dirty = [true, true]; this.left = [0, 0]; this.slots = [];
    for (let i = 0; i < nShadow; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 14, 2);
      l.castShadow = true; l.shadow.mapSize.set(SIZE.lamp, SIZE.lamp); l.shadow.radius = 3.2; l.shadow.bias = -0.004; l.shadow.normalBias = 0.02;
      l.shadow.camera.near = .12; l.shadow.camera.far = 14; l.shadow.autoUpdate = false; l.position.set(0, -50, 0);
      scene.add(l); this.slots.push({ l, src: null });
    }
  }
  // o: {name, room, x,y,z, color, power, r, box, on, gi, shadow, flick, mats:[{m, on, off}]}
  add(o) {
    const c = new THREE.Color(o.color ?? 0xffc98a);
    const L = { on: true, gi: .1, r: 9, flick: null, shadow: 1, mats: [], sw: 0, vis: 1, level: 1, ...o, col: c, floor: o.floor ?? (o.y > 3.4 ? 1 : 0) };
    L.level = L.on ? 1 : 0;
    this.list.push(L); return L;
  }
  touch(x, y, z) { for (const s of this.slots) if (s.src && Math.hypot(s.src.x - x, s.src.y - y, s.src.z - z) < s.src.r + .6) s.stale = true; }
  toggle(L, on = !L.on) { L.on = on; this.dirty[L.floor] = true; }
  update(dt, t, cam, visRooms, room) {
    const P = cam.position;
    for (const L of this.list) {
      L.level += ((L.on ? 1 : 0) - L.level) * Math.min(1, dt * 14);
      L.f = L.flick ? L.flick(t) : 1;
      for (const q of L.mats) (q.p ? q.m[q.p] : q.m.color).copy(q.on).multiplyScalar(L.level * L.f).add(q.off);
    }
    for (const f of [0, 1]) if (this.dirty[f] || this.left[f] > 0) {
      this.left[f] = this.dirty[f] ? 60 : this.left[f] - 1; this.dirty[f] = false;
      this.gi.solve(f, this.list.filter(L => L.on && L.floor === f && L.gi).map(L => {
        const s = L.power * L.gi * .82; return { x: L.x, z: L.z, c: [L.col.r * s, L.col.g * s, L.col.b * s] };
      }), this.warm ? 34 : 900);
      if (this.warm) break;
    }
    this.warm = true;
    const act = this.list.filter(L => L.level > .004 && (L.always || visRooms.has(L.room)));
    for (const L of act) {
      const d = Math.hypot(L.x - P.x, L.y - P.y, L.z - P.z);
      L.score = d + (L.room === room ? 0 : 7) - L.shadow * 1.6 + (L.sw > 0 ? -1 : 0);
    }
    act.sort((a, b) => a.score - b.score);
    // shadow slots with cross-fade
    const want = act.filter(L => L.shadow > 0).slice(0, this.slots.length);
    for (const s of this.slots) {
      if (s.src && (!want.includes(s.src) || !act.includes(s.src))) {
        s.src.sw -= dt * 4; if (s.src.sw <= 0) { s.src.sw = 0; s.src = null; s.l.intensity = 0; }
      } else if (s.src) s.src.sw = Math.min(1, s.src.sw + dt * 3);
    }
    for (const L of want) if (!this.slots.some(s => s.src === L)) {
      const s = this.slots.find(s => !s.src); if (!s) break;
      s.src = L; s.l.position.set(L.x, L.y, L.z); s.l.color.copy(L.col); s.l.distance = L.r + 2; s.l.shadow.needsUpdate = true; break;
    }
    for (const s of this.slots) if (s.src) {
      s.l.intensity = s.src.power * s.src.sw * s.src.level * s.src.f;
      if (s.stale && (this.fr = (this.fr || 0) + 1) % 2 === 0) { s.stale = false; s.l.shadow.needsUpdate = true; }
    }
    let n = 0;
    for (const L of act) {
      if (n >= LN) break; const k = L.power * L.level * L.f * (1 - L.sw); if (k < .002) continue;
      U.uLP.value[n].set(L.x, L.y, L.z, L.r); U.uLC.value[n].set(L.col.r * k, L.col.g * k, L.col.b * k, 0);
      const b = L.box; U.uLA.value[n].set(b[0], b[1], b[2], 0); U.uLB.value[n].set(b[3], b[4], b[5], 0); n++;
    }
    U.uLN.value = n;
  }
}

/* ---------------------------------------------------------------- post */
const VS = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.mesh = new THREE.Mesh(g); this.mesh.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.mesh);
    const M = (u, fs) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
    const T = () => ({ value: null });
    this.mAO = M({ tD: T(), px: { value: new THREE.Vector2() }, pr: { value: new THREE.Vector4() }, nf: { value: new THREE.Vector2() } }, `
      varying vec2 v; uniform sampler2D tD; uniform vec2 px; uniform vec4 pr; uniform vec2 nf;
      float lz(vec2 u){ float d = texture2D(tD, u).r; return nf.x * nf.y / (nf.y - d * (nf.y - nf.x)); }
      vec3 P(vec2 u){ float z = lz(u); return vec3((u * 2. - 1.) * pr.xy * z, -z); }
      void main(){
        vec3 p = P(v); if (-p.z > 45.) { gl_FragColor = vec4(1., -p.z / 100., 0., 1.); return; }
        vec3 r = P(v + vec2(px.x, 0.)), l = P(v - vec2(px.x, 0.)), t = P(v + vec2(0., px.y)), b = P(v - vec2(0., px.y));
        vec3 dx = abs(r.z - p.z) < abs(l.z - p.z) ? r - p : p - l, dy = abs(t.z - p.z) < abs(b.z - p.z) ? t - p : p - b;
        vec3 n = normalize(cross(dx, dy));
        float a0 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831;
        float R = .55, s = 0.; float rad = min(R / (-p.z * pr.y) * .5, .22);
        for (int i = 0; i < 16; i++) {
          float f = (float(i) + .5) / 16.; float a = a0 + f * 6.2831 * 5.;
          vec2 o = vec2(cos(a) * pr.y / pr.x, sin(a)) * rad * f;
          vec3 d = P(v + o) - p; float dd = dot(d, d), dn = dot(d, n) - .012 - .002 * -p.z;
          s += max(0., 1. - dd / (R * R)) * max(0., dn) / (sqrt(dd) + .02);
        }
        gl_FragColor = vec4(pow(clamp(1. - s / 16. * 2.7, 0., 1.), 1.25), -p.z / 100., 0., 1.);
      }`);
    this.mBlur = M({ t: T(), d: { value: new THREE.Vector2() } }, `
      varying vec2 v; uniform sampler2D t; uniform vec2 d;
      void main(){ vec2 c = texture2D(t, v).rg; float s = c.r, w = 1.;
        for (int i = -4; i <= 4; i++) { if (i == 0) continue; vec2 q = texture2D(t, v + d * float(i)).rg;
          float k = exp(-float(i * i) * .09) * max(0., 1. - abs(q.g - c.g) * 100. / (.05 + c.g * 4.)); s += q.r * k; w += k; }
        gl_FragColor = vec4(s / w, c.g, 0., 1.); }`);
    this.mDown = M({ t: T(), px: { value: new THREE.Vector2() }, first: { value: 0 } }, `
      varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 S(vec2 o){ vec3 c = texture2D(t, v + o * px).rgb; if (first > .5) { c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 2.2, l); c /= 1. + l * .06; } return c; }
      void main(){ vec3 c = S(vec2(0.)) * .125 + (S(vec2(-1., -1.)) + S(vec2(1., -1.)) + S(vec2(-1., 1.)) + S(vec2(1., 1.))) * .125
        + (S(vec2(-2., 0.)) + S(vec2(2., 0.)) + S(vec2(0., 2.)) + S(vec2(0., -2.))) * .0625 + (S(vec2(-2.)) + S(vec2(2.)) + S(vec2(2., -2.)) + S(vec2(-2., 2.))) * .03125;
        gl_FragColor = vec4(c, 1.); }`);
    this.mUp = M({ t: T(), b: T(), px: { value: new THREE.Vector2() }, k: { value: .85 } }, `
      varying vec2 v; uniform sampler2D t, b; uniform vec2 px; uniform float k;
      void main(){ vec3 c = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (2. - abs(float(x))) * (2. - abs(float(y))) / 16.; c += texture2D(t, v + vec2(x, y) * px).rgb * w; }
        gl_FragColor = vec4(texture2D(b, v).rgb + c * k, 1.); }`);
    this.mOut = M({ tC: T(), tA: T(), tB: T(), exp: { value: 1 }, time: U.uTime, fade: { value: 1 }, warm: { value: 1 } }, `
      varying vec2 v; uniform sampler2D tC, tA, tB; uniform float exp, time, fade, warm;
      vec3 aces(vec3 c){ const mat3 a = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), b = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
        c = a * c; c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081); return clamp(b * c, 0., 1.); }
      vec3 neutral(vec3 c){ float s = .76, d = .15; float x = min(c.r, min(c.g, c.b)); float o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < s) return c; float e = 1. - s; float np = 1. - e * e / (p + e - s); c *= np / p; float g = 1. - 1. / (d * (p - np) + 1.); return mix(c, vec3(np), g); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
      void main(){
        vec3 c = texture2D(tC, v).rgb; float ao = texture2D(tA, v).r; float l = dot(c, vec3(.25, .6, .15));
        c *= mix(ao, 1., smoothstep(.7, 2.5, l));
        c += texture2D(tB, v).rgb * .085;
        c *= exp;
        c = mix(neutral(c * 1.05), aces(c * 1.15), .55);
        float g = dot(c, vec3(.3, .59, .11)); c = mix(vec3(g), c, 1.08);
        c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .18);
        c *= mix(vec3(1.), vec3(1.02, 1., .97), warm);
        vec2 q = v - .5; c *= 1. - dot(q, q) * .55;
        c += (h(v) - .5) / 200.;
        gl_FragColor = vec4(c * fade, 1.); }`);
  }
  size(w, h) {
    for (const k of ['rt', 'ao', 'ao2']) this[k]?.dispose(); this.mips?.forEach(m => m.forEach(t => t.dispose()));
    this.w = w; this.h = h;
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.q.msaa });
    this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const aw = Math.ceil(w * this.q.ao), ah = Math.ceil(h * this.q.ao);
    this.ao = new THREE.WebGLRenderTarget(aw, ah, o); this.ao2 = new THREE.WebGLRenderTarget(aw, ah, o);
    this.mips = []; let mw = w >> 1, mh = h >> 1;
    for (let i = 0; i < 6 && mh > 6; i++) { this.mips.push([new THREE.WebGLRenderTarget(mw, mh, o), new THREE.WebGLRenderTarget(mw, mh, o)]); mw >>= 1; mh >>= 1; }
  }
  pass(m, rt) { this.mesh.material = m; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.rt); r.clear(); r.render(scene, cam);
    const au = this.mAO.uniforms, tanY = Math.tan(cam.fov * Math.PI / 360);
    au.tD.value = this.rt.depthTexture; au.px.value.set(1 / this.w, 1 / this.h).multiplyScalar(1 / this.q.ao);
    au.pr.value.set(tanY * cam.aspect, tanY, 0, 0); au.nf.value.set(cam.near, cam.far);
    this.pass(this.mAO, this.ao);
    const bu = this.mBlur.uniforms; bu.t.value = this.ao.texture; bu.d.value.set(1.3 / this.ao.width, 0); this.pass(this.mBlur, this.ao2);
    bu.t.value = this.ao2.texture; bu.d.value.set(0, 1.3 / this.ao.height); this.pass(this.mBlur, this.ao);
    let src = this.rt.texture, sw = this.w, sh = this.h; const du = this.mDown.uniforms;
    this.mips.forEach((m, i) => { du.t.value = src; du.px.value.set(1 / sw, 1 / sh); du.first.value = i ? 0 : 1; this.pass(this.mDown, m[0]); src = m[0].texture; sw = m[0].width; sh = m[0].height; });
    let up = this.mips.at(-1)[0]; const uu = this.mUp.uniforms;
    for (let i = this.mips.length - 2; i >= 0; i--) { uu.t.value = up.texture; uu.b.value = this.mips[i][0].texture; uu.px.value.set(1 / up.width, 1 / up.height); this.pass(this.mUp, this.mips[i][1]); up = this.mips[i][1]; }
    const o = this.mOut.uniforms; o.tC.value = this.rt.texture; o.tA.value = this.ao.texture; o.tB.value = up.texture;
    this.pass(this.mOut, null);
  }
}
