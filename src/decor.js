// Reusable edible decorations.
import * as THREE from 'three';
import { LITE } from './device.js';
import { G, V, rnd, pick } from './kit.js';

export const CANDY = [0xe0202c, 0x1f9a4c, 0xf6b21b, 0xf06aa0, 0x2f86d6, 0x8a4fc0, 0xff7a1f, 0xfff4e6];
export const GUM = [0xe8303a, 0x35b558, 0xffc021, 0xf27fb0, 0xff8a2a, 0x9b5fd0, 0x4aa8e6];
export const BULB = [[3.2, 1.75, .62], [3.2, .22, .12], [.3, 2.1, .32], [3.2, 1.05, .1], [.28, .7, 3.0]];
export const WARM = [[3.4, 1.9, .7]];
const P = p => Array.isArray(p) ? V(...p) : p;
export const line = (a, b, n = 1, sag = 0) => { a = P(a); b = P(b); const r = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); r.push(p); } return r; };
export const swag = (pts, sag, n = 6) => { const r = []; pts = pts.map(P); for (let i = 0; i < pts.length - 1; i++) { const l = line(pts[i], pts[i + 1], n, sag); if (i) l.shift(); r.push(...l); } return r; };
export const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map(P), closed);
export const ring = (r, n = 24, y = 0, ax = 'y') => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, c = Math.cos(a) * r, s = Math.sin(a) * r; return ax === 'y' ? V(c, y, s) : V(c, s, y); });

// sprig needles along a curve
export function needleGeo(cv, len, o = {}) {
  const { dens = 330, r = .085, w = .0055, dark = 0x1d4a26, light = 0x4f8a45, tip = 0, lean = .55, base = .004 } = o;
  const n = Math.round(len * dens * (LITE ? .45 : 1)), Pn = [], N = [], T = [], C = [], I = []; const a = new THREE.Color(dark), b = new THREE.Color(light), wh = new THREE.Color(0xf4f8fb);
  const t0 = V(), side = V(), up = V(), d = V(), q = V(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const u = (i + rnd()) / n, p = cv.getPointAt(Math.min(u, 1)); cv.getTangentAt(Math.min(u, 1), t0);
    side.set(t0.y, -t0.x, .01).normalize(); if (side.lengthSq() < .01) side.set(1, 0, 0); up.crossVectors(t0, side).normalize(); side.crossVectors(up, t0).normalize();
    const an = rnd(6.2832); d.copy(side).multiplyScalar(Math.cos(an)).addScaledVector(up, Math.sin(an)).addScaledVector(t0, lean + rnd(.35)).normalize();
    const l = r * rnd(.65, 1.15) * (o.taper ? o.taper(u) : 1); q.crossVectors(d, V(rnd() - .5, rnd() - .5, rnd() - .5)).normalize().multiplyScalar(LITE ? w * 1.8 : w);
    const k = Pn.length / 3; p.addScaledVector(d, base); const e = p.clone().addScaledVector(d, l), nn = V().crossVectors(d, q).normalize(); if (nn.y < 0) nn.negate(); nn.lerp(d, .35).normalize();
    Pn.push(p.x - q.x, p.y - q.y, p.z - q.z, p.x + q.x, p.y + q.y, p.z + q.z, e.x + q.x * .3, e.y + q.y * .3, e.z + q.z * .3, e.x - q.x * .3, e.y - q.y * .3, e.z - q.z * .3);
    for (let j = 0; j < 4; j++) { N.push(nn.x, nn.y, nn.z); T.push(0, 0); }
    c.copy(a).lerp(b, rnd()); C.push(c.r * .55, c.g * .55, c.b * .55, c.r * .55, c.g * .55, c.b * .55); if (tip && rnd() < tip) c.lerp(wh, .8); C.push(c.r, c.g, c.b, c.r, c.g, c.b); I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.userData.col = C; return g;
}
export function addNeedles(k, g, o = {}) { let i = 0; const C = g.userData.col; k.add(g, 'needles', { ...o, g: () => { const r = [C[i], C[i + 1], C[i + 2]]; i += 3; return r; } }); }

export function bulbs(k, cv, len, o = {}) {
  const { gap = .16, size = .017, cols = BULB, ci = 1, off = .06, down = false } = o; const n = Math.max(1, Math.round(len / gap));
  for (let i = 0; i < n; i++) { const p = cv.getPointAt((i + .5) / n); const a = rnd(6.28); k.add(G.sph(size, 7, 6), 'twinkle', { x: p.x + Math.cos(a) * off, y: p.y + (down ? -size : Math.sin(a) * off), z: p.z + (down ? 0 : Math.sin(a * 2.3) * off), s: [1, 1.35, 1], c: cols[i % cols.length], tw: [rnd(), ci] }); }
}
export function lightString(k, pts, o = {}) { const cv = curve(pts), L = cv.getLength(); k.tube(pts, .005, 'satin', { c: 0x17351f, rad: 4, seg: Math.max(4, pts.length * 2), cap: false }); bulbs(k, cv, L, { off: .012, down: true, size: .03, gap: .28, ci: 0, ...o }); }
export function garland(k, pts, o = {}) {
  const cv = curve(pts, o.closed), L = cv.getLength(); addNeedles(k, needleGeo(cv, L, { r: .1, dens: 420, tip: .16, ...o }));
  if (o.lights !== 0) bulbs(k, cv, L, { gap: .2, ci: o.ci ?? 1, off: .07, cols: o.cols ?? WARM });
  if (o.berries !== 0) { const n = Math.round(L / .17); for (let i = 0; i < n; i++) { const p = cv.getPointAt((i + rnd()) / n), a = rnd(6.28); k.add(G.sph(.016, 8, 6), 'candy', { x: p.x + Math.cos(a) * .065, y: p.y + Math.sin(a) * .06, z: p.z + Math.sin(a + 2) * .05, c: 0xc8141e }); } }
}
export function bow(k, s = .2, c = 0xc4141f, mat = 'satin') {
  for (const sg of [-1, 1]) { k.add(G.pillow(1, .62, .3, .8, 16), mat, { x: sg * s * .52, z: s * .06, rz: sg * .28, s, c }); k.add(G.tor(.26, .07, 18, 8), mat, { x: sg * s * .5, z: s * .12, rz: sg * .3, s: [s * 1.5, s * .85, s], c });
    k.add(G.box(.3, 1.15, .05, .02), mat, { x: sg * s * .28, y: -s * .55, rz: sg * .34, s, c }); }
  k.add(G.sph(.17, 12, 9), mat, { z: s * .16, s, c });
}
export function wreath(k, R = .38, o = {}) { const pts = ring(R, 20, 0, 'z'), cv = curve(pts, true); addNeedles(k, needleGeo(cv, cv.getLength(), { r: R * .36, dens: 900, tip: .15 })); addNeedles(k, needleGeo(cv, cv.getLength(), { r: R * .26, dens: 500 }), { z: R * .12 });
  bulbs(k, cv, cv.getLength(), { gap: .13, off: R * .2, ci: o.ci ?? 1, cols: WARM }); for (let i = 0; i < 16; i++) { const a = rnd(6.28), q = R + rnd(-.2, .2) * R; k.add(G.sph(R * rnd(.05, .085), 10, 8), 'candy', { x: Math.cos(a) * q, y: Math.sin(a) * q, z: R * .25, c: pick([0xc8141e, 0xf6c04a, 0xffffff]) }); }
  k.at(0, -R, R * .32, 0, () => bow(k, R * .62)); }
// shell-piped icing
export function piping(k, pts, r = .05, o = {}) {
  const cv = o.cv || (pts.length === 2 ? new THREE.LineCurve3(P(pts[0]), P(pts[1])) : curve(pts, o.closed)), L = cv.getLength(), n = Math.max(2, Math.round(L / (r * (o.gap || 1.35)))); const g = G.sph(1, o.seg || 7, 5), z = V(0, 0, 1), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, p = cv.getPointAt(t), d = cv.getTangentAt(t); q.setFromUnitVectors(z, d); e.setFromQuaternion(q, 'YXZ'); const s = r * rnd(.92, 1.08); k.add(g, o.mat || 'icing', { x: p.x, y: p.y, z: p.z, rx: e.x, ry: e.y, rz: e.z, s: [s, s, s * 1.05], c: o.c ?? 0xffffff }); }
}
// icing edge with drips
export function drips(k, a, b, o = {}) {
  a = P(a); b = P(b); const L = a.distanceTo(b), { r = .05, len = .22, gap = .11, mat = 'icing' } = o; const n = Math.round(L / gap);
  k.tube([a, b], r, mat, { rad: 8, seg: Math.max(2, L * 5 | 0) }); let run = rnd();
  for (let i = 0; i < n; i++) { run = run * .6 + rnd() * .4; const p = a.clone().lerp(b, (i + rnd(.2, .8)) / n), l = len * (.25 + rnd() * run * 1.7), q = r * rnd(.55, .9); k.add(G.slathe([[0, -1], [.32, -.97], [.42, -.86], [.34, -.62], [.42, -.3], [.8, 0], [.9, .1], [0, .2]], 8, 12), mat, { x: p.x, y: p.y, z: p.z, s: [q, l, q] }); }
}
export function icicles(k, a, b, o = {}) { a = P(a); b = P(b); const L = a.distanceTo(b), { len = .4, gap = .13 } = o; for (let i = 0, n = L / gap | 0; i < n; i++) { if (rnd() < .25) continue; const p = a.clone().lerp(b, (i + rnd()) / n), l = len * Math.pow(rnd(), 1.6) + .06; k.add(G.lathe([[.0, -1], [.12, -.8], [.3, -.5], [.55, -.2], [1, 0]], 6), 'glass', { x: p.x, y: p.y, z: p.z, s: [l * .09 + .008, l, l * .09 + .008], c: 0xe8f4ff }); } }
export function candyCane(k, h, r, o = {}) { const { mat = 'stripe', hook = .28, dir = 1 } = o; const R = h * hook * .5, pts = [V(0, 0, 0), V(0, h * .33, 0), V(0, h * .66, 0), V(0, h - R, 0)]; for (let i = 1; i <= 7; i++) { const a = Math.PI - i / 7 * Math.PI * 1.08; pts.push(V((R + Math.cos(a) * R) * dir, h - R + Math.sin(a) * R, 0)); } k.add(G.tube(pts, r, { wrap: 1, seg: 42, rad: 12, tension: .3 }), mat, { ...o, uo: 0 }); }
export function post(k, h, r, mat = 'stripe', o = {}) { k.add(G.tube([V(0, 0, 0), V(0, h, 0)], r, { wrap: 1, seg: 8, rad: 18, cap: false }), mat, { ...o, uo: 0 }); }
export function mint(k, r, t, o = {}) { const cap = Object.assign({ keep: 1 }, o); const g = mintGeo; k.add(g, 'mint', { ...cap, s: [r, r, t] }); }
const mintGeo = (() => { const g = new THREE.LatheGeometry([[0, .5], [.6, .5], [.88, .4], [1, .15], [1, -.15], [.88, -.4], [.6, -.5], [0, -.5]].map(p => new THREE.Vector2(p[0], p[1])).reverse(), 28).rotateX(Math.PI / 2); const p = g.attributes.position.array, u = g.attributes.uv.array; for (let i = 0; i < u.length / 2; i++) { u[i * 2] = p[i * 3] * .5 + .5; u[i * 2 + 1] = p[i * 3 + 1] * .5 + .5; } return g; })();
export function gumdrop(k, r, x, y, z, c = pick(GUM), o = {}) { k.add(G.gumdrop(1, 1.15, r < .05 ? 9 : r < .15 ? 13 : 22), 'sugar', { x, y, z, s: r, c, us: r, ...o }); }
export function lollipop(k, h, r, c = 0xe0202c, o = {}) {
  if (c === 0xffffff) c = 0xe0202c;
  k.cyl(.012 + r * .03, .012 + r * .03, h, 'icing', 0, 0, 0, { seg: 8 }); 
  k.add(r < .12 ? lolS : lolGeo, 'lolly', { y: h + r * .85, s: [r, r, r * .22], ry: o.ry || 0, keep: 1, c });
}
const lolMk = (a, b) => { const g = new THREE.SphereGeometry(1, a, b).rotateX(Math.PI / 2), p = g.attributes.position.array, u = g.attributes.uv.array; for (let i = 0; i < u.length / 2; i++) { u[i * 2] = p[i * 3] * .5 + .5; u[i * 2 + 1] = p[i * 3 + 1] * .5 + .5; } return g; }, lolGeo = lolMk(48, 24), lolS = lolMk(20, 10);
export function present(k, w, h, d, c, rc = 0xffd873, o = {}) {
  k.bx(w, h, d, o.mat || 'satin', 0, 0, 0, { c, r: .008 }); const t = Math.min(w, d) * .16; k.bx(t, h + .006, d + .006, 'foil', 0, -.001, 0, { c: rc, r: .003 }); k.bx(w + .006, h + .006, t, 'foil', 0, -.001, 0, { c: rc, r: .003 });
  k.at(0, h + .01, 0, rnd(3), () => { for (let i = 0; i < 6; i++) k.add(G.tor(.5, .13, 14, 6), 'foil', { ry: i * 1.047, rz: .75, x: Math.cos(-i * 1.047) * t * .55, z: Math.sin(-i * 1.047) * t * .55, y: t * .35, s: [t * .9, t * .55, t * .9], c: rc }); });
}
export function snowBlob(k, w, h, d, x, y, z, o = {}) { k.add(G.pillow(1, 1, 1, .6, 18), 'snowcap', { x, y, z, s: [w, h, d], ...o }); }
export const candyBits = (k, n, fn, r = .02) => { for (let i = 0; i < n; i++) { const p = fn(i); k.add(G.sph(1, 9, 7), 'candy', { x: p[0], y: p[1], z: p[2], s: [r, r * .7, r], c: pick(CANDY) }); } };
