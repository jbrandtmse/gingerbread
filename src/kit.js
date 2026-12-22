// Geometry kit: primitives with metric UVs, transform stack, per-room material batching.
import * as THREE from 'three';
import { MAT } from './materials.js';
export { MAT };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export { V };
let seed = 7; export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = (seed - 1) / 2147483646; return b === undefined ? r * a : a + r * (b - a); };
export const reseed = s => { seed = s; };
export const pick = a => a[Math.floor(rnd() * a.length)];
const cache = new Map(); const memo = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, g = f()); return g; };
const scaleUV = (g, a, b) => { const u = g.attributes.uv.array; for (let i = 0; i < u.length; i += 2) { u[i] *= a; u[i + 1] *= b; } return g; };
const geo = (p, n, u, i) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); if (n) g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(u), 2)); g.setIndex(i); if (!n) g.computeVertexNormals(); return g; };

export const G = {
  // rounded box
  box(w, h, d, r = .012, s = 1) {
    if (r === 0) s = 0;
    r = !s ? 0 : Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    return memo(`b${w.toFixed(4)},${h.toFixed(4)},${d.toFixed(4)},${r.toFixed(4)},${s}`, () => {
      const n = 2 * s + 1, P = [], N = [], T = [], I = [], H = [w / 2, h / 2, d / 2];
      const F = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, -1], [2, 1, 0, 1], [0, 2, 1, -1], [0, 2, 1, 1]];
      const lin = i => !s ? [i ? 1 : -1, 0] : i <= s ? [-1, s ? Math.tan((i / s - 1) * Math.PI / 4) : -1] : [1, s ? Math.tan(((i - s - 1) / s) * Math.PI / 4) : 1];
      for (const [a, b, c, sg] of F) {
        const base = P.length / 3;
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
          const [sa, ta] = lin(i), [sb, tb] = lin(j); const q = [0, 0, 0], dn = [0, 0, 0];
          dn[a] = ta; dn[b] = tb; dn[c] = sg; const L = Math.hypot(...dn); dn[0] /= L; dn[1] /= L; dn[2] /= L;
          q[a] = sa * (H[a] - r) + dn[a] * r; q[b] = sb * (H[b] - r) + dn[b] * r; q[c] = sg * (H[c] - r) + dn[c] * r;
          P.push(...q); N.push(...dn); T.push(q[a] + H[a], q[b] + H[b]);
        }
        // winding
        const e = [0, 0, 0], f = [0, 0, 0]; e[a] = 1; f[b] = 1; const cr = e[(c + 1) % 3] * f[(c + 2) % 3] - e[(c + 2) % 3] * f[(c + 1) % 3]; const ccw = cr * sg > 0;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = base + j * (n + 1) + i; ccw ? I.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1) : I.push(k, k + n + 2, k + 1, k, k + n + 1, k + n + 2); }
      }
      return geo(P, N, T, I);
    });
  },
  cyl(rt, rb, h, s = 20, open = false, hs = 1) { return memo(`c${rt},${rb},${h},${s},${open},${hs}`, () => { const g = new THREE.CylinderGeometry(rt, rb, h, s, hs, open); return scaleUV(g, 2 * Math.PI * Math.max(rt, rb), h); }); },
  sph(r, s = 16, t = 12) { return memo(`s${r},${s},${t}`, () => scaleUV(new THREE.SphereGeometry(r, s, t), 6.28 * r, 3.14 * r)); },
  hemi(r, s = 18, t = 8) { return memo(`h${r},${s},${t}`, () => scaleUV(new THREE.SphereGeometry(r, s, t, 0, 6.2832, 0, Math.PI / 2), 6.28 * r, 1.57 * r)); },
  tor(R, r, s = 24, t = 10, arc = 6.2832) { return memo(`t${R},${r},${s},${t},${arc}`, () => scaleUV(new THREE.TorusGeometry(R, r, t, s, arc), R * arc, 6.28 * r)); },
  cap(r, l, s = 12, t = 5) { return memo(`p${r},${l},${s},${t}`, () => scaleUV(new THREE.CapsuleGeometry(r, l, t, s), 6.28 * r, l + 3 * r)); },
  // profile [[r,y],...]
  lathe(pts, s = 24) { return memo('l' + pts.join() + s, () => { const v = pts.map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])); let L = 0; for (let i = 1; i < v.length; i++) L += v[i].distanceTo(v[i - 1]); return scaleUV(new THREE.LatheGeometry(v, s), 6.28 * Math.max(...pts.map(p => p[0])), L); }); },
  slathe(pts, s = 24, n = 24) { const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(p[0], p[1]))).getPoints(n); return G.lathe(c.map(p => [Math.max(0, p.x), p.y]), s); },
  quad(w, h) { return memo(`q${w},${h}`, () => new THREE.PlaneGeometry(w, h)); },
  plane(w, h, a = 1, b = 1) { return memo(`P${w},${h},${a},${b}`, () => scaleUV(new THREE.PlaneGeometry(w, h, a, b), w, h)); },
  // tube along points; wrap: stripes-per-turn normalised uv for candy canes
  tube(pts, r, o = {}) {
    const { seg = Math.max(8, pts.length * 5), rad = 10, wrap = 0, closed = false, taper = null, cap = true, tension = .5 } = o;
    const cv = pts.length === 2 ? new THREE.LineCurve3(pts[0], pts[1]) : new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', tension); const L = cv.getLength();
    const g = new THREE.TubeGeometry(cv, seg, r, rad, closed);
    const u = g.attributes.uv.array; for (let i = 0; i < u.length; i += 2) { const a = u[i], b = u[i + 1]; if (wrap) { u[i] = b * wrap; u[i + 1] = a * L / (r * 6.28) * .8; } else { u[i] = a * L; u[i + 1] = b * 6.28 * r; } }
    if (taper) { const p = g.attributes.position.array; for (let i = 0; i <= seg; i++) { const c = cv.getPointAt(i / seg), k = taper(i / seg); for (let j = 0; j <= rad; j++) { const q = (i * (rad + 1) + j) * 3; p[q] = c.x + (p[q] - c.x) * k; p[q + 1] = c.y + (p[q + 1] - c.y) * k; p[q + 2] = c.z + (p[q + 2] - c.z) * k; } } }
    g.userData.ends = cap && !closed ? [pts[0], pts.at(-1), r] : null; return g;
  },
  ext(shape, depth, o = {}) { const { b = .01, seg = 2, cs = 12 } = o; return new THREE.ExtrudeGeometry(shape, { depth: Math.max(depth - 2 * b, .001), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: seg, curveSegments: cs, bevelOffset: -b }).translate(0, 0, -depth / 2 + b); },
  gumdrop(r, h, q = r > .3 ? 14 : 9) { return memo(`g${r},${h},${q}`, () => G.lathe([[0, h], [r * .42, h * .97], [r * .72, h * .74], [r * .9, h * .4], [r, h * .12], [r * .96, 0]].reverse(), q)); },
  // pillow / cushion: superellipsoid
  pillow(w, h, d, e = .45, s = 20) { return memo(`w${w},${h},${d},${e},${s}`, () => { const g = new THREE.SphereGeometry(1, s, s >> 1), p = g.attributes.position.array; const f = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
    for (let i = 0; i < p.length; i += 3) { const y = p[i + 1], q = Math.sqrt(Math.max(0, 1 - y * y)) || 1e-6, a = Math.atan2(p[i + 2], p[i]); const rr = Math.pow(q, .55); p[i] = f(Math.cos(a), e) * rr * w / 2; p[i + 2] = f(Math.sin(a), e) * rr * d / 2; p[i + 1] = f(y, .8) * h / 2 * (1 - .25 * Math.pow(Math.abs(p[i] / (w / 2)) * Math.abs(p[i + 2] / (d / 2)), 1.5)); }
    g.computeVertexNormals(); const n = g.attributes.normal.array; for (let j = 0; j <= s >> 1; j++) { const a = j * (s + 1) * 3, b = (j * (s + 1) + s) * 3; for (let c = 0; c < 3; c++) { const m = (n[a + c] + n[b + c]) / 2; n[a + c] = n[b + c] = m; } }
    return scaleUV(g, w * 2.5, d); }); },
  // hanging cloth: folds along x
  drape(w, h, folds = 6, amp = .05, o = {}) { const { gather = 0, seg = folds * 8, vs = 10, flare = 0, z0 = 0 } = o; return memo(`d${[w, h, folds, amp, gather, flare]}`, () => { const g = new THREE.PlaneGeometry(w, h, seg, vs), p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) { const u = p[i] / w + .5, v = .5 - p[i + 1] / h; const k = 1 + flare * v - gather * Math.exp(-Math.pow((v - .62) / .16, 2)); p[i] = (gather ? (u * k) : (u - .5) * k + .5) * w - w / 2; p[i + 2] = Math.sin(u * folds * 6.2832 + Math.sin(v * 3) * .5) * amp * (.65 + .5 * v) + Math.sin(u * folds * 12.6) * amp * .2; } g.computeVertexNormals(); return scaleUV(g, w * 1.6, h); }); },
};

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler(), tmpP = V(), tmpS = V(), nm = new THREE.Matrix3(), col = new THREE.Color();
class Bucket { constructor(mat) { this.mat = mat; this.parts = []; this.nv = 0; this.ni = 0; } }
const mergeBucket = (b) => {
  const P = new Float32Array(b.nv * 3), N = new Float32Array(b.nv * 3), T = new Float32Array(b.nv * 2), CO = new Float32Array(b.nv * 3), I = b.nv > 65535 ? new Uint32Array(b.ni) : new Uint16Array(b.ni);
  let v = 0, i = 0;
  for (const p of b.parts) { P.set(p.P, v * 3); N.set(p.N, v * 3); T.set(p.T, v * 2); CO.set(p.C, v * 3); for (let k = 0; k < p.I.length; k++) I[i + k] = p.I[k] + v; i += p.I.length; v += p.P.length / 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('color', new THREE.BufferAttribute(CO, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
};
const NOCAST = new Set(['glass', 'pane', 'water', 'glow', 'twinkle', 'ceil']);
export class Kit {
  constructor() { this.m = new THREE.Matrix4(); this.st = []; this.sets = new Map(); this.key = 'ext'; this.cur = this.set('ext'); this.colliders = []; this.updaters = []; }
  set(k) { let s = this.sets.get(k); if (!s) this.sets.set(k, s = new Map()); return s; }
  room(k) { this.key = k; this.cur = this.set(k); }
  at(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) { this.st.push(this.m.clone()); this.m.multiply(tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry || 0, rz, 'YXZ')), typeof s === 'number' ? tmpS.set(s, s, s) : tmpS.set(...s)).clone()); const r = fn?.(this); this.m = this.st.pop(); return r; }
  wp(x = 0, y = 0, z = 0) { return V(x, y, z).applyMatrix4(this.m); }
  add(g, mat, o = {}) {
    const M = typeof mat === 'string' ? MAT[mat] : mat; if (!M) throw new Error('no material ' + mat);
    let b = this.cur.get(M); if (!b) this.cur.set(M, b = new Bucket(M));
    tmpM.compose(tmpP.set(o.x || 0, o.y || 0, o.z || 0), tmpQ.setFromEuler(tmpE.set(o.rx || 0, o.ry || 0, o.rz || 0, o.ord || 'YXZ')), Array.isArray(o.s) ? tmpS.set(...o.s) : tmpS.setScalar(o.s || 1)).premultiply(this.m);
    const p = g.attributes.position.array, n = g.attributes.normal.array, t = g.attributes.uv.array, c = p.length / 3, e = tmpM.elements; nm.getNormalMatrix(tmpM); const f = nm.elements;
    const P = new Float32Array(c * 3), N = new Float32Array(c * 3), T = new Float32Array(c * 2), CO = new Float32Array(c * 3);
    let cr = 1, cg = 1, cb = 1; if (o.c !== undefined) { if (Array.isArray(o.c)) [cr, cg, cb] = o.c; else { col.set(o.c); cr = col.r; cg = col.g; cb = col.b; } }
    const tile = M.userData.tile || 1, uo = o.uo ?? (M.map && !o.keep ? rnd() : 0), us = o.us || 1, tw = o.tw;
    for (let i = 0; i < c; i++) {
      const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2], nx = n[a], ny = n[a + 1], nz = n[a + 2];
      P[a] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[a + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[a + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      let X = f[0] * nx + f[3] * ny + f[6] * nz, Y = f[1] * nx + f[4] * ny + f[7] * nz, Z = f[2] * nx + f[5] * ny + f[8] * nz; const L = Math.hypot(X, Y, Z) || 1; N[a] = X / L; N[a + 1] = Y / L; N[a + 2] = Z / L;
      if (tw) { T[i * 2] = tw[0]; T[i * 2 + 1] = tw[1]; } else if (o.keep) { T[i * 2] = t[i * 2]; T[i * 2 + 1] = t[i * 2 + 1]; } else { T[i * 2] = t[i * 2] / tile * us + (o.uv0 ? o.uv0[0] / tile : uo); T[i * 2 + 1] = t[i * 2 + 1] / tile * us + (o.uv0 ? o.uv0[1] / tile : uo * .7); }
      let q = 1; if (o.g) q = o.g(x, y, z); if (Array.isArray(q)) { CO[a] = q[0]; CO[a + 1] = q[1]; CO[a + 2] = q[2]; } else { CO[a] = cr * q; CO[a + 1] = cg * q; CO[a + 2] = cb * q; }
    }
    let I = g.index ? g.index.array : null; if (!I) { I = new Uint32Array(c); for (let i = 0; i < c; i++) I[i] = i; }
    if (tmpM.determinant() < 0) { I = I.slice(); for (let i = 0; i < I.length; i += 3) { const s = I[i]; I[i] = I[i + 1]; I[i + 1] = s; } }
    b.parts.push({ P, N, T, C: CO, I }); b.nv += c; b.ni += I.length;
    if (g.userData.ends) { const [a0, a1, r] = g.userData.ends, sg = G.sph(r, 10, 6); for (const q of [a0, a1]) { const w = V(q.x, q.y, q.z); this.at(o.x || 0, o.y || 0, o.z || 0, o.ry || 0, () => this.add(sg, M, { x: w.x, y: w.y, z: w.z, c: M.name?.startsWith('stripe') ? 0xffffff : o.c, tw: o.tw }), 1, o.rx || 0, o.rz || 0); } }
    return this;
  }
  // short-hands
  box(w, h, d, mat, x, y, z, o = {}) { return this.add(G.box(w, h, d, o.r, o.sg), mat, { x, y, z, ...o }); }
  bx(w, h, d, mat, x, y, z, o = {}) { return this.add(G.box(w, h, d, o.r, o.sg), mat, { x, y: y + h / 2, z, ...o }); } // y = bottom
  cyl(rt, rb, h, mat, x, y, z, o = {}) { return this.add(G.cyl(rt, rb, h, o.seg || 20, o.open), mat, { x, y: y + h / 2, z, ...o }); }
  sph(r, mat, x, y, z, o = {}) { return this.add(G.sph(r, o.seg || 16, o.seg ? o.seg * .7 | 0 : 12), mat, { x, y, z, ...o }); }
  tube(pts, r, mat, o = {}) { return this.add(G.tube(pts.map(p => Array.isArray(p) ? V(...p) : p), r, o), mat, o); }
  // axis-aligned collider given in local space
  solid(x0, x1, z0, z1, y0 = 0, y1 = 1.2) { const a = V(1e9, 1e9, 1e9), b = V(-1e9, -1e9, -1e9); for (const x of [x0, x1]) for (const z of [z0, z1]) for (const y of [y0, y1]) { const p = this.wp(x, y, z); a.min(p); b.max(p); } this.colliders.push({ x0: a.x, x1: b.x, z0: a.z, z1: b.z, y0: a.y, y1: b.y }); }
  // detached group with its own pivot at the current transform
  group(fn, o = {}) {
    const pm = this.m, pc = this.cur; this.m = new THREE.Matrix4(); this.cur = new Map(); const extra = [];
    const g = new THREE.Group(); const pa = this.attach; this.attach = g; fn(this); this.attach = pa;
    for (const b of this.cur.values()) { const me = new THREE.Mesh(mergeBucket(b), b.mat); me.castShadow = o.cast ?? false; me.receiveShadow = true; g.add(me); }
    this.m = pm; this.cur = pc; if (o.cast === undefined) { }
    g.applyMatrix4(this.m); (this.attach || this.roomGroup(this.key)).add(g); return g;
  }
  put(obj) { obj.applyMatrix4(this.m); (this.attach || this.roomGroup(this.key)).add(obj); return obj; }
  roomGroup(k) { this.groups ??= {}; return this.groups[k] ??= Object.assign(new THREE.Group(), { name: k }); }
  finish(scene) {
    let tris = 0, dc = 0;
    for (const [k, s] of this.sets) { const g = this.roomGroup(k); for (const b of s.values()) { if (!b.nv) continue; const me = new THREE.Mesh(mergeBucket(b), b.mat); me.castShadow = !NOCAST.has(b.mat.name); me.receiveShadow = !NOCAST.has(b.mat.name) || b.mat.name === 'ceil'; me.name = k + ':' + b.mat.name; me.matrixAutoUpdate = false; g.add(me); tris += b.ni / 3; dc++; b.parts = null; } }
    for (const g of Object.values(this.groups)) scene.add(g);
    this.sets.clear(); return { tris, dc };
  }
}
