// GPU-baked procedural textures and the shared material library.
import * as THREE from 'three';
import { patch, U } from './core.js';
import { SIZE } from './device.js';

const LIB = /* glsl */`
precision highp float; varying vec2 v;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h2(vec2 p){ float n = h1(p); return vec2(n, h1(p + n * 17.3 + 3.1)); }
float vn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define W(o) h1(mod(i + o, per) + per * .37)
  return mix(mix(W(vec2(0.)), W(vec2(1., 0.)), f.x), mix(W(vec2(0., 1.)), W(vec2(1.)), f.x), f.y); }
float vn2(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  #define W2(o) h1(mod(i + o, per) + per * .37)
  return mix(mix(W2(vec2(0.)), W2(vec2(1., 0.)), f.x), mix(W2(vec2(0., 1.)), W2(vec2(1.)), f.x), f.y); }
float fbm(vec2 p, float per){ float a = .5, s = 0.; vec2 q = p * per; for (int i = 0; i < 5; i++) { s += a * vn(q, per); q *= 2.; per *= 2.; a *= .5; } return s; }
vec3 wor(vec2 p, float per){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 c = mod(i + o, per); vec2 r = o + h2(c + per) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h1(c + 7.7); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b), id); }
vec3 S(float r, float g, float b){ return pow(vec3(r, g, b), vec3(2.2)); }
`;
const R = {
  ginger: [`float H(vec2 p){ float a = fbm(p, 5.) * .012; a += fbm(p + .3, 28.) * .0035; vec3 w = wor(p * 46., 46.); float pit = step(.55, w.z) * (1. - smoothstep(.0, .34, w.x)); a -= pit * .0035; vec3 w2 = wor(p * 110., 110.); a -= step(.7, w2.z) * (1. - smoothstep(.05, .4, w2.x)) * .0014; float cr = abs(fbm(p + .7, 4.) - .5); a -= (1. - smoothstep(0., .007, cr)) * .0012; return a; }`,
    `vec4 K(vec2 p, float h){ float m = fbm(p + .11, 4.), n = fbm(p + .57, 22.); vec3 c = mix(S(.62,.375,.19), S(.79,.525,.295), smoothstep(.2, .8, m * .5 + n * .5)); vec3 w = wor(p * 46., 46.); float pit = step(.55, w.z) * (1. - smoothstep(.0, .34, w.x)); c *= 1. - pit * .42; vec3 w2 = wor(p * 80. , 80.); c = mix(c, S(.27,.13,.055), step(.86, w2.z) * (1. - smoothstep(.12, .3, w2.x)) * .7); float cr = abs(fbm(p + .7, 4.) - .5); c *= 1. - (1. - smoothstep(0., .006, cr)) * .16; return vec4(c, .78 + n * .18); }`, 1],
  graham: [`float H(vec2 p){ vec2 q = fract(p * 4.); vec2 e = min(q, 1. - q); float a = smoothstep(0., .035, min(e.x, e.y)) * .008; vec2 d = fract(p * 16.) - .5; a -= (1. - smoothstep(.07, .13, length(d))) * .006; return a + fbm(p, 24.) * .004; }`,
    `vec4 K(vec2 p, float h){ float n = fbm(p, 9.), m = fbm(p + .4, 40.); vec3 c = mix(S(.66,.42,.2), S(.86,.62,.34), n * .7 + m * .35); vec2 d = fract(p * 16.) - .5; c *= 1. - .5 * (1. - smoothstep(.06, .15, length(d))); vec2 q = fract(p * 4.); vec2 e = min(q, 1. - q); c *= .62 + .38 * smoothstep(0., .05, min(e.x, e.y)); return vec4(c, .85); }`, 1],
  planks: [`vec4 PL(vec2 p){ float r = floor(p.x * 8.); float y = p.y * 2. + h1(vec2(r, 3.)) ; float b = mod(floor(y), 2.); vec2 f = vec2(fract(p.x * 8.), fract(y)); return vec4(f, r, b); }
    float H(vec2 p){ vec4 q = PL(p); float ex = min(q.x, 1. - q.x) / 8., ey = min(q.y, 1. - q.y) / 2.; float a = smoothstep(0., .0045, min(ex, ey)) * .0045; return a + vn2(p * vec2(140., 10.) , vec2(140., 10.)) * .0005 + fbm(p, 20.) * .0012; }`,
    `vec4 K(vec2 p, float h){ vec4 q = PL(p); float id = h1(q.zw + 1.3); float g = vn2(p * vec2(96., 6.) + vec2(0., id * 5.), vec2(96., 6.)), n = fbm(p + id, 12.); vec3 c = mix(S(.40,.215,.095), S(.66,.41,.205), id * .55 + g * .3 + n * .3 - .08); float ex = min(q.x, 1. - q.x) / 8., ey = min(q.y, 1. - q.y) / 2.; c *= .35 + .65 * smoothstep(.0, .004, min(ex, ey)); return vec4(c, .26 + n * .22); }`, 1.2],
  checker: [`float H(vec2 p){ vec2 q = fract(p * 2.); vec2 e = min(q, 1. - q) * .5; return smoothstep(0., .006, min(e.x, e.y)) * .005 + fbm(p, 14.) * .0012; }`,
    `vec4 K(vec2 p, float h){ vec2 i = floor(p * 2.); float k = mod(i.x + i.y, 2.); float n = fbm(p, 10.), m = fbm(p + .5, 50.); vec3 a = mix(S(.93,.88,.78), S(.99,.96,.9), n), b = mix(S(.33,.16,.08), S(.47,.25,.13), n * .7 + m * .3); vec3 c = mix(a, b, k); vec2 q = fract(p * 2.); vec2 e = min(q, 1. - q) * .5; float g = smoothstep(.0, .005, min(e.x, e.y)); c = mix(S(.97,.95,.92), c, g); return vec4(c, mix(.7, .17 + n * .1, g)); }`, 1],
  tile: [`float H(vec2 p){ vec2 q = fract(p * 6.); vec2 e = min(q, 1. - q) / 6.; return smoothstep(0., .014, min(e.x, e.y)) * .008 + fbm(p, 12.) * .001; }`,
    `vec4 K(vec2 p, float h){ vec2 i = floor(p * 6.); vec2 q = fract(p * 6.); vec2 e = min(q, 1. - q) / 6.; float g = smoothstep(.002, .007, min(e.x, e.y)); vec3 c = vec3(.86 + .12 * h1(i)); c = mix(vec3(.6), c, g); return vec4(c, mix(.8, .12, g)); }`, 1],
  hex: [`vec3 HX(vec2 p){ vec2 q = p * vec2(8., 8. / 1.1547 * 1.0104); q = p * vec2(8., 14. / 2.); vec2 r = vec2(1., 1.); vec2 a = mod(q, r) - .5 * r, b = mod(q - .5 * r, r) - .5 * r; vec2 s = vec2(1., 1.1547); vec2 as = a * s, bs = b * s; bool k = dot(as, as) < dot(bs, bs); vec2 g = k ? as : bs; vec2 id = q - (k ? a : b); g = abs(g); float d = max(g.x, dot(g, vec2(.5, .866))); return vec3(d, mod(floor(id * 2. + .5), vec2(16., 14.))); }
    float H(vec2 p){ return (1. - smoothstep(.40, .49, HX(p).x)) * .006; }`,
    `vec4 K(vec2 p, float h){ vec3 q = HX(p); float g = 1. - smoothstep(.44, .475, q.x); float r = h1(q.yz); vec3 c = r > .86 ? S(.93,.42,.46) : r > .74 ? S(.62,.86,.76) : vec3(.9 + .08 * r); c = mix(vec3(.62,.6,.58), c, g); return vec4(c, mix(.8, .14, g)); }`, 1],
  choc: [`float H(vec2 p){ return fbm(p, 5.) * .012 + fbm(p + .2, 30.) * .0012; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 6.), m = fbm(p + n * .15, 14.); return vec4(mix(S(.21,.1,.05), S(.36,.19,.105), m), .28 + n * .2); }`, 1],
  icing: [`float H(vec2 p){ return fbm(p, 5.) * .03 + fbm(p + .3, 16.) * .006; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 6.); return vec4(mix(S(.94,.92,.89), S(1.,.985,.96), n), .42 + n * .15); }`, .8],
  ceil: [`float H(vec2 p){ vec2 q = p * 6.; vec2 i = floor(q), f = fract(q); float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 c = mod(i + o, 6.); vec2 r = o + .5 + (h2(c) - .5) * .5 - f; float d = length(r); float a = atan(r.y, r.x) + h1(c) * 6.; s = max(s, (1. - smoothstep(.2, .95, d)) * (.6 + .4 * sin(d * 26. + a))); } return s * .012 + fbm(p, 20.) * .003; }`, `vec4 K(vec2 p, float h){ return vec4(S(.985,.965,.93) * (.86 + h * 11.), .7); }`, 1],
  snow: [`float H(vec2 p){ return fbm(p, 4.) * .05 + fbm(p + .2, 30.) * .007 + h1(floor(p * 700.)) * .0006; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 5.); return vec4(mix(S(.86,.9,.97), S(.97,.985,1.), n), .82); }`, 1],
  wafer: [`float H(vec2 p){ vec2 q = vec2(p.x + p.y, p.x - p.y) * 7.; vec2 e = abs(fract(q) - .5); return smoothstep(.02, .24, min(.5 - e.x, .5 - e.y)) * -.022 + fbm(p, 30.) * .003; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 14.); vec2 q = vec2(p.x + p.y, p.x - p.y) * 7.; vec2 e = .5 - abs(fract(q) - .5); float r = 1. - smoothstep(.03, .2, min(e.x, e.y)); return vec4(mix(S(.75,.5,.25), S(.93,.73,.45), r * .7 + n * .4), .7); }`, 1],
  knit: [`float KN(vec2 p){ vec2 q = p * vec2(24., 32.); float cx = fract(q.x) - .5; float s = sign(cx); float y = fract(q.y + abs(cx) * 1.1); vec2 a = vec2(abs(cx) - .25, y - .5); float d = length(a * vec2(2.3, 1.15)); return 1. - smoothstep(.1, .62, d); }
    float H(vec2 p){ return KN(p) * .014 + h1(floor(p * 500.)) * .0008; }`, `vec4 K(vec2 p, float h){ float k = KN(p); return vec4(vec3(.42 + .55 * k) * (.92 + .1 * h1(floor(p * 340.))), .95); }`, 1],
  weave: [`float WV(vec2 p){ vec2 q = p * 90.; vec2 i = floor(q), f = fract(q) - .5; float k = mod(i.x + i.y, 2.); float a = k > .5 ? cos(f.x * 3.14) * (.7 + .3 * cos(f.y * 3.14)) : cos(f.y * 3.14) * (.7 + .3 * cos(f.x * 3.14)); return a; }
    float H(vec2 p){ return WV(p) * .0035 + fbm(p, 6.) * .006; }`, `vec4 K(vec2 p, float h){ return vec4(vec3(.66 + .3 * WV(p)) * (.88 + .2 * fbm(p, 9.)), .92); }`, 1],
  plush: [`float H(vec2 p){ return fbm(p, 40.) * .02 + fbm(p + .3, 90.) * .008; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 60.); return vec4(vec3(.55 + n * .6), .96); }`, 1],
  nougat: [`float H(vec2 p){ return fbm(p, 4.) * .001; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 4.), m = fbm(p + n * .4, 5.); float a = 1. - smoothstep(0., .045, abs(m - .5)), b = 1. - smoothstep(0., .018, abs(fbm(p + m * .3 + .3, 8.) - .47)); vec3 c = mix(S(.95,.92,.87), S(.88,.83,.77), n); c = mix(c, S(.72,.48,.27), a * .55); c = mix(c, S(.5,.3,.16), b * .55); return vec4(c, .1 + a * .06); }`, 1],
  brick: [`vec4 BR(vec2 p){ float r = floor(p.y * 6.); vec2 q = vec2(p.x * 3. + mod(r, 2.) * .5, p.y * 6.); vec2 f = fract(q); vec2 e = min(f, 1. - f) * vec2(1. / 3., 1. / 6.); return vec4(min(e.x, e.y), mod(floor(q.x), 3.), r, 0.); }
    float H(vec2 p){ vec4 b = BR(p); return smoothstep(.007, .02, b.x + (fbm(p, 20.) - .5) * .006) * .03 + fbm(p, 24.) * .008; }`, `vec4 K(vec2 p, float h){ vec4 b = BR(p); float k = smoothstep(.008, .015, b.x + (fbm(p, 20.) - .5) * .006), id = h1(b.yz + 2.); float n = fbm(p, 26.); vec3 c = mix(S(.46,.22,.11), S(.68,.38,.2), id * .7 + n * .4); return vec4(mix(S(.97,.95,.92), c, k), mix(.5, .85, k)); }`, 1],
  bark: [`float H(vec2 p){ return vn2(p * vec2(22., 3.), vec2(22., 3.)) * .03 + vn2(p * vec2(70., 8.), vec2(70., 8.)) * .01 + fbm(p, 30.) * .006; }`, `vec4 K(vec2 p, float h){ float a = vn2(p * vec2(22., 3.), vec2(22., 3.)), b = vn2(p * vec2(80., 7.), vec2(80., 7.)); return vec4(mix(S(.27,.13,.06), S(.6,.35,.18), a * .6 + b * .45), .8); }`, 1],
  sugar: [`float H(vec2 p){ vec3 w = wor(p * 44., 44.), x = wor(p * 80., 80.); return (1. - w.x) * .013 * (.4 + w.z) + (1. - x.x) * .005; }`, `vec4 K(vec2 p, float h){ vec3 w = wor(p * 44., 44.); return vec4(vec3(.7 + .3 * w.z + .25 * step(.86, w.z)), .22 + w.z * .5); }`, 1],
  crumb: [`float H(vec2 p){ vec3 w = wor(p * 20., 20.); return (1. - w.x) * .03 + fbm(p, 40.) * .02; }`, `vec4 K(vec2 p, float h){ float n = fbm(p, 20.); return vec4(vec3(.72 + n * .4), .9); }`, 1],
};

export const TEX = {}, MAT = {};
let rnd;
export function bakeAll(renderer) {
  rnd = renderer;
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  q.frustumCulled = false; sc.add(q);
  const N = SIZE.bake, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const [n, [hf, kf, bump]] of Object.entries(R)) {
    TEX[n] = [0, 1].map(isN => {
      const rt = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, colorSpace: isN ? THREE.NoColorSpace : THREE.SRGBColorSpace });
      q.material = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: LIB + hf + kf + (isN ? `void main(){ float e = 1. / ${N}.; float a = H(v - vec2(e, 0.)), b = H(v + vec2(e, 0.)), c = H(v - vec2(0., e)), d = H(v + vec2(0., e)); vec3 n = normalize(vec3((a - b) / (2. * e) * ${bump.toFixed(2)}, (c - d) / (2. * e) * ${bump.toFixed(2)}, 1.)); gl_FragColor = vec4(n * .5 + .5, 1.); }`
          : 'void main(){ vec4 k = K(v, H(v)); gl_FragColor = vec4(clamp(k.rgb, 0., 1.), clamp(k.a, 0., 1.)); }') });
      renderer.setRenderTarget(rt); renderer.render(sc, cam); q.material.dispose();
      return rt.texture;
    });
  }
  renderer.setRenderTarget(null);
}

export function ctex(w, h, draw, rep = true, live = false) {
  const c = document.createElement('canvas'), q = Math.min(1, SIZE.canvas / Math.max(w, h)); c.width = Math.round(w * q); c.height = Math.round(h * q); const g = c.getContext('2d'); if (q < 1) g.scale(c.width / w, c.height / h); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.userData = { g, c }; if (!live) t.onUpdate = () => { c.width = c.height = 0; t.onUpdate = null; }; return t; // the picture lives on the GPU from here
}
const D = (m, d) => { m.defines = { ...m.defines, ...d }; return m; };
export function std(n, o = {}, tile = 1, d) {
  const { ns = 1, phys, ...p } = o; const m = new (phys ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ vertexColors: true, ...p });
  if (p.normalMap) m.normalScale.set(ns, ns); m.name = n; m.userData.tile = tile; if (d) D(m, d); MAT[n] = m; return m;
}
const T = (n, o) => ({ map: TEX[n][0], normalMap: TEX[n][1], roughnessMap: TEX[n][0], roughness: 1, ...o });

export function buildMaterials() {
  std('ginger', T('ginger', { ns: 1 }), 1.5);
  std('skin', T('ginger', { ns: .55 }), .8, { GB_SSS: '.12' });
  std('graham', T('graham', { ns: 1 }), .9);
  std('planks', T('planks', { ns: 1 }), 1.3);
  std('checker', T('checker', { ns: 1 }), 1.1);
  std('tile', T('tile', { ns: 1 }), .66);
  std('hex', T('hex', { ns: 1 }), .9);
  std('choc', T('choc', { ns: .8 }), .7);
  std('icing', T('icing', { ns: .8 }), .7, { GB_SSS: '.18' });
  std('ceil', T('ceil', { ns: .9 }), 1.8);
  std('snow', T('snow', { ns: .9 }), 2.6, { GB_SSS: '.12', GB_GLITTER: '55.' });
  std('snowcap', T('snow', { ns: .9 }), 1.4, { GB_SSS: '.18', GB_GLITTER: '70.' });
  std('wafer', T('wafer', { ns: 1 }), .8);
  std('knit', T('knit', { ns: 1 }), .42, { GB_FUZZ: '.8' });
  std('weave', T('weave', { ns: 1 }), .45, { GB_FUZZ: '.35' });
  std('cloth', T('weave', { ns: .7, side: THREE.DoubleSide }), .45, { GB_SSS: '.18' });
  std('plush', T('plush', { ns: 1 }), .3, { GB_FUZZ: '1.2' });
  std('nougat', T('nougat', { ns: 1, envMapIntensity: 1.3 }), 1.3);
  std('brick', T('brick', { ns: 1 }), .75);
  std('bark', T('bark', { ns: 1 }), .5);
  std('sugar', { ...T('sugar', { ns: .8 }) }, .16, { GB_SSS: '.42', GB_GLITTER: '190.' });
  std('crumb', T('crumb', { ns: 1 }), .25);
  std('candy', { phys: true, roughness: .28, clearcoat: 1, clearcoatRoughness: .06 }, 1, { GB_SSS: '.22' });
  patch(std('lolly', { phys: true, roughness: .26, clearcoat: 1, clearcoatRoughness: .05, map: ctex(4, 4, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }) }, 1, { GB_SSS: '.22' }), s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `{ vec2 q = vMapUv * 2. - 1.; float r = length(q), a = fract(atan(q.y, q.x) / 6.28318 * 2. + r * 2.6), w = fwidth(r) * 3.2 + .004; float m = smoothstep(.5 - w, .5 + w, a) * (1. - smoothstep(1. - w * 2., 1., a)); diffuseColor.rgb = mix(vColor.rgb, vec3(1., .95, .9), m); }`); });
  std('gloss', { roughness: .22 }, 1, { GB_SSS: '.1' });
  std('satin', { roughness: .5 }, 1, { GB_SSS: '.08' });
  std('matte', { roughness: .88 });
  std('metal', { roughness: .24, metalness: 1, envMapIntensity: 1.5 });
  std('foil', { roughness: .32, metalness: 1, envMapIntensity: 1.6, normalMap: TEX.crumb[1], ns: .25 }, .2);
  std('glass', { roughness: .04, metalness: 0, transparent: true, opacity: .16, depthWrite: false, envMapIntensity: 2.2, side: THREE.DoubleSide });
  std('pane', { roughness: .05, transparent: true, opacity: .09, depthWrite: false, envMapIntensity: 2 });
  std('water', { roughness: .04, transparent: true, opacity: .55, depthWrite: false, envMapIntensity: 2 });
  const stripe = (n, a, b, n2 = 2) => std(n, { phys: true, roughness: .25, clearcoat: 1, clearcoatRoughness: .05, map: ctex(256, 256, (g, w, h) => {
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    for (let k = -n2; k < n2 * 2 + 1; k++) { const s = w / n2; const band = (o, ww, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(k * s + o, 0); g.lineTo(k * s + o + ww, 0); g.lineTo(k * s + o + ww + w, h); g.lineTo(k * s + o + w, h); g.fill(); g.beginPath(); g.moveTo(k * s + o - w, 0); g.lineTo(k * s + o + ww - w, 0); g.lineTo(k * s + o + ww, h); g.lineTo(k * s + o, h); g.fill(); };
      band(0, s * .46, b); band(s * .62, s * .07, b); band(s * .8, s * .05, b); }
  }) }, 1, { GB_SSS: '.16' });
  stripe('stripe', '#fffaf4', '#c8101c'); stripe('stripeG', '#fffaf4', '#138048'); stripe('stripeP', '#fff6fa', '#ef6fa6'); stripe('stripeB', '#f6fbff', '#2b77c9');
  // peppermint disc: normalised uv
  std('mint', { phys: true, roughness: .22, clearcoat: 1, clearcoatRoughness: .05, map: ctex(512, 512, (g, w) => {
    g.fillStyle = '#fffaf5'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2);
    for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.fillStyle = '#cc1220'; g.beginPath(); g.moveTo(0, 0); const r = w * .72; g.bezierCurveTo(r * .3, r * .05, r * .6, r * .28, r * .7, r * .62); g.lineTo(r * .4, r * .84); g.bezierCurveTo(r * .42, r * .5, r * .28, r * .2, 0, 0); g.fill(); }
  }, false) }, 1, { GB_SSS: '.2' });
  std('needles', { roughness: .62, side: THREE.DoubleSide }, 1, { GB_SSS: '.3' });
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true }); glow.name = 'glow'; glow.userData.tile = 1; MAT.glow = glow;
  // slow, warm twinkle: uv.x = phase, uv.y = circuit
  const tw = patch(Object.assign(new THREE.MeshBasicMaterial({ vertexColors: true }), { name: 'twinkle' }), s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 uv2t; varying float vT; uniform float uTime; uniform float uTw[4];')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = uv.x * 6.2831; float w = .5 + .5 * sin(uTime * (.55 + fract(uv.x * 7.13) * .45) + ph); w = w * w * (3. - 2. * w);
        vT = (.16 + 1.15 * w) * uTw[int(uv.y + .5)];`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vT;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * vT + vColor * .012;');
  });
  tw.userData.tile = 0; MAT.twinkle = tw;
  // glowing embers / burning logs
  const em = patch(std('ember', T('bark', { ns: 1 }), .5), s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 ew = vMapUv.xyx * 9.; float a = sin(ew.x * 2.1 + uTime * .7) * sin(ew.y * 3.3 - uTime * .5) * .5 + .5; float k = 1. - smoothstep(.16, .42, diffuseColor.r * 2.2); float up = smoothstep(.2, .9, vColor.r);
      totalEmissiveRadiance += vec3(3.4, .62, .07) * pow(k, 2.) * (.35 + a) * up; diffuseColor.rgb *= .25; }`);
  });
}

/* ---- wallpapers, rugs, prints ---- */
const flake = (g, x, y, r, n = 6) => { g.save(); g.translate(x, y); g.lineCap = 'round'; for (let i = 0; i < n; i++) { g.rotate(Math.PI * 2 / n); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r); for (const k of [.45, .7]) { g.moveTo(0, r * k); g.lineTo(r * .22, r * (k + .2)); g.moveTo(0, r * k); g.lineTo(-r * .22, r * (k + .2)); } g.stroke(); } g.restore(); };
export const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .75, y - s * 1.1, x, y - s * .35); g.bezierCurveTo(x + s * .75, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9); g.fill(); };
export const star = (g, x, y, r, n = 5, k = .45, a0 = -Math.PI / 2) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = a0 + i * Math.PI / n, q = i % 2 ? r * k : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); };
export { flake };
const wrap = (g, w, h, x, y, fn) => { for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(x + dx, y + dy); fn(); g.restore(); } };
export const WALLS = {
  living: ['#f3dfbb', (g, w, h) => { g.fillStyle = 'rgba(255,250,236,.55)'; for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 64, h); g.strokeStyle = 'rgba(178,34,40,.62)'; g.fillStyle = 'rgba(178,34,40,.6)'; g.lineWidth = 3; for (const [x, y] of [[128, 128], [384, 384]]) wrap(g, w, h, x, y, () => { for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, 12); g.bezierCurveTo(50, 40, 60, 100, 0, 118); g.bezierCurveTo(-60, 100, -50, 40, 0, 12); g.stroke(); g.beginPath(); g.arc(0, 78, 9, 0, 7); g.fill(); g.beginPath(); g.arc(34, 34, 20, 2.4, 6.4); g.stroke(); } star(g, 0, 0, 16, 8, .5); }); }],
  library: ['#6f9c7c', (g, w, h) => { g.strokeStyle = 'rgba(255,240,190,.55)'; g.lineWidth = 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + (j % 2) * 64, y = j * 128; wrap(g, w, h, x, y, () => { g.beginPath(); g.moveTo(0, -60); g.quadraticCurveTo(46, 0, 0, 60); g.quadraticCurveTo(-46, 0, 0, -60); g.stroke(); g.fillStyle = 'rgba(255,240,190,.5)'; heart(g, 0, 0, 14); }); } }],
  foyer: ['#e9d3ac', (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(176,58,46,.75)' : 'rgba(255,248,232,.6)'; g.fillRect(i * 64 + 12, 0, i % 2 ? 9 : 40, h); } }],
  guest: ['#bfe3d3', (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) flake(g, i * 256 + 80 + j * 90, j * 256 + 120, 54); g.fillStyle = 'rgba(214,60,70,.8)'; for (const [x, y] of [[250, 60], [30, 300], [420, 240], [200, 470]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } }],
  mud: ['#cfae7c', (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 4; i++) g.fillRect(i * 128, 0, 64, h); for (let i = 0; i < 4; i++) g.fillRect(0, i * 128, w, 64); g.fillStyle = 'rgba(160,60,40,.35)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 128 + 30, 0, 5, h); g.fillRect(0, i * 128 + 30, w, 5); } }],
  kitchen: ['#f6e3bd', (g, w, h) => { g.fillStyle = 'rgba(200,40,50,.8)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 128 + (j % 2) * 64 + 30, y = j * 128 + 60; g.beginPath(); g.arc(x, y, 9, 0, 7); g.arc(x + 22, y + 6, 9, 0, 7); g.fill(); g.strokeStyle = 'rgba(50,120,60,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 8); g.quadraticCurveTo(x + 8, y - 34, x + 20, y - 38); g.quadraticCurveTo(x + 20, y - 18, x + 22, y - 2); g.stroke(); } }],
  dining: ['#8fc0a2', (g, w, h) => { g.fillStyle = 'rgba(255,250,228,.42)'; for (let i = 0; i < 8; i++) g.fillRect(i * 64, 0, 22, h); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3.5; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) flake(g, i * 128 + 75, j * 170 + 60 + (i % 2) * 80, 26); }],
  master: ['#b4d0c8', (g, w, h) => { g.strokeStyle = 'rgba(255,250,235,.5)'; g.lineWidth = 4; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) wrap(g, w, h, i * 256 + 128 * (j % 2) + 64, j * 256 + 128, () => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 110); g.bezierCurveTo(70 * s, 60, 90 * s, -10, 30 * s, -40); g.bezierCurveTo(-10 * s, -50, 0, 0, 30 * s, 0); g.stroke(); } g.fillStyle = 'rgba(255,250,235,.45)'; star(g, 0, -80, 18, 6, .5); heart(g, 0, 40, 12); }); }],
  mbath: ['#d9e8ec', (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 8; i++) g.fillRect(i * 64, 0, 30, h); g.fillStyle = 'rgba(210,170,90,.55)'; for (let i = 0; i < 8; i++) g.fillRect(i * 64 + 46, 0, 3, h); }],
  closet: ['#ecd2cb', (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.beginPath(); g.arc(i * 64 + (j % 2) * 32 + 16, j * 64 + 32, 7, 0, 7); g.fill(); } }],
  hall: ['#d8b98a', (g, w, h) => { g.fillStyle = 'rgba(255,248,230,.45)'; for (let i = 0; i < 8; i++) g.fillRect(i * 64, 0, 26, h); g.fillStyle = 'rgba(150,40,40,.5)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) star(g, i * 128 + 45 + (j % 2) * 64, j * 128 + 60, 12, 5); }],
  study: ['#9a86b8', (g, w, h) => { g.fillStyle = 'rgba(255,240,190,.85)'; for (let i = 0; i < 40; i++) star(g, (i * 197) % w, (i * 331) % h, 5 + (i % 4) * 3, i % 3 ? 4 : 5, .4); }],
  boy: ['#6fb0e2', (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 3 ? 'rgba(255,255,255,.85)' : 'rgba(255,214,90,.95)'; star(g, (i * 157 + 40) % w, (i * 239 + 50) % h, 9 + (i % 3) * 7, 5); } for (const [x, y, a] of [[120, 150, .5], [390, 380, -.4]]) wrap(g, w, h, x, y, () => { g.rotate(a); g.fillStyle = '#fff6e6'; g.beginPath(); g.moveTo(0, -54); g.quadraticCurveTo(30, -10, 18, 34); g.lineTo(-18, 34); g.quadraticCurveTo(-30, -10, 0, -54); g.fill(); g.fillStyle = '#d8323a'; g.beginPath(); g.moveTo(18, 10); g.lineTo(36, 44); g.lineTo(-36, 44); g.lineTo(-18, 10); g.fill(); g.fillStyle = '#fff6e6'; g.fillRect(-15, 0, 30, 34); g.fillStyle = '#3aa0d8'; g.beginPath(); g.arc(0, -12, 9, 0, 7); g.fill(); g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(-10, 46); g.lineTo(0, 74); g.lineTo(10, 46); g.fill(); }); }],
  girl: ['#f3a9c1', (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,255,255,.32)'; g.fillRect(i * 64, 0, 32, h); } for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,.95)' : 'rgba(214,60,110,.8)'; heart(g, i * 128 + 48 + (j % 2) * 64, j * 128 + 60, 13); } }],
  jj: ['#c9eadf', (g, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = ['#ef7f9f', '#5aaee0', '#ffd25e', '#8ed08a'][(i + j * 3) % 4]; g.beginPath(); g.arc(i * 128 + 64 * (j % 2) + 32, j * 128 + 64, 15, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(i * 128 + 64 * (j % 2) + 28, j * 128 + 59, 5, 0, 7); g.fill(); } }],
  gift: ['#d85a58', (g, w, h) => { g.strokeStyle = 'rgba(255,240,220,.6)'; g.lineWidth = 3; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) flake(g, i * 170 + 85, j * 170 + 60 + (i % 2) * 60, 34); }],
};
export function buildWalls() {
  for (const [n, [bg, fn]] of Object.entries(WALLS)) {
    const map = ctex(512, 512, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); fn(g, w, h); });
    std('wp_' + n, { map, normalMap: TEX.ginger[1], ns: .22, roughness: .78 }, 1.0);
  }
}
export function rugMat(n, w, h, draw) { return std(n, { map: ctex(1024, Math.round(1024 * h / w), draw, false), normalMap: TEX.knit[1], ns: .0, roughness: .96 }, 1, { GB_FUZZ: '.5' }); }
export function picMat(n, tex, o = {}) { const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .35, vertexColors: true, ...o }); m.name = n; m.userData.tile = 1; MAT[n] = m; return m; }
