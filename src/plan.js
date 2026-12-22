// Floor plan: rooms, walls, openings, windows, doors, stairs.
import * as THREE from 'three';
import { G, V, rnd, pick, MAT } from './kit.js';
import { ctex } from './materials.js';
import * as D from './decor.js';

export const H = { c0: 3.2, f1: 3.5, c1: 6.3, top: 6.5 };
const CREAM = 0xfff3df, CHOC = 0x5a3420;
export const ROOMS = {
  living: { f: 0, r: [-8, -1.8, -1.2, 6], n: 'Living Room', fl: 'planks', wa: 'wp_living', wc: 0xfff6e6 },
  library: { f: 0, r: [-8, -4.6, -6, -1.2], n: 'Library & Music Room', fl: 'planks', wa: 'wp_library', wc: 0xfff3df },
  guest: { f: 0, r: [-4.6, -1.8, -6, -1.2], n: 'Guest Bathroom', fl: 'hex', wa: 'wp_guest', wt: 1, tc: 0xffffff },
  foyer: { f: 0, r: [-1.8, 1.8, -2.4, 6], n: 'Entry Hall', fl: 'checker', wa: 'wp_foyer', wc: CREAM },
  mud: { f: 0, r: [-1.8, 1.8, -6, -2.4], n: 'Mudroom & Laundry', fl: 'tile', fc: 0xe0b98a, wa: 'wp_mud', wc: CREAM },
  kitchen: { f: 0, r: [1.8, 8, -6, .2], n: 'Kitchen', fl: 'checker', wa: 'wp_kitchen', wt: 1, tc: 0xfff4e4 },
  dining: { f: 0, r: [1.8, 8, .2, 6], n: 'Dining Room', fl: 'planks', wa: 'wp_dining', wc: CREAM },
  master: { f: 1, r: [-8, -1.8, 0, 6], n: 'Mom & Dad\u2019s Suite', fl: 'planks', wa: 'wp_master', wc: CREAM },
  mbath: { f: 1, r: [-8, -3.9, -6, 0], n: 'Primary Bath', fl: 'hex', wa: 'wp_mbath', wt: 1, tc: 0xf2fbff },
  closet: { f: 1, r: [-3.9, -1.8, -3, 0], n: 'Walk-in Closet', fl: 'planks', wa: 'wp_closet' },
  gift: { f: 1, r: [-3.9, -1.8, -6, -3], n: 'Secret Present Closet', fl: 'planks', wa: 'wp_gift' },
  hall: { f: 1, r: [-1.8, 1.8, -2.6, 6], n: 'Upstairs Hall', fl: 'planks', wa: 'wp_hall', wc: CREAM },
  study: { f: 1, r: [-1.8, 1.8, -6, -2.6], n: 'Study', fl: 'planks', wa: 'wp_study', wc: 0xfff3df },
  boy: { f: 1, r: [1.8, 8, 1.2, 6], n: 'Nutmeg\u2019s Room', fl: 'planks', wa: 'wp_boy', wc: 0xfff6e8 },
  jj: { f: 1, r: [1.8, 8, -1.2, 1.2], n: 'Jack & Jill Bathroom', fl: 'hex', wa: 'wp_jj', wt: 1, tc: 0xfff0f4 },
  girl: { f: 1, r: [1.8, 8, -6, -1.2], n: 'Clove\u2019s Room', fl: 'planks', wa: 'wp_girl', wc: 0xfff6fa },
};
export const roomAt = (x, z, y) => { if (y < -.6 || Math.abs(x) > 8 || Math.abs(z) > 6) return null; const f = y > 2.2 ? 1 : 0; for (const [k, R] of Object.entries(ROOMS)) if (R.f === f && x >= R.r[0] && x <= R.r[1] && z >= R.r[2] && z <= R.r[3]) return k; return null; };
export const boxOf = k => { const R = ROOMS[k], y = R.f ? H.f1 : 0; return [R.r[0], y - .1, R.r[2], R.r[1], (R.f ? H.c1 : H.c0) + .05, R.r[3]]; };
export const STAIR = { x0: .56, x1: 1.7, zt: -.78, zb: 3.7, run: .28, n: 17 };

// ax 'z': wall at constant z (runs along x). ax 'x': wall at constant x (runs along z)
const WL = [
  [0, 'z', 6, -8.18, 8.18, 1], [0, 'z', -6, -8.18, 8.18, 1], [0, 'x', -8, -5.82, 5.82, 1], [0, 'x', 8, -5.82, 5.82, 1],
  [0, 'x', -1.8, -5.82, 5.82], [0, 'x', 1.8, -5.82, 5.82], [0, 'z', -1.2, -7.82, -1.9], [0, 'x', -4.6, -5.82, -1.3], [0, 'z', .2, 1.9, 7.82], [0, 'z', -2.4, -1.7, 1.7],
  [1, 'z', 6, -8.18, 8.18, 1], [1, 'z', -6, -8.18, 8.18, 1], [1, 'x', -8, -5.82, 5.82, 1], [1, 'x', 8, -5.82, 5.82, 1],
  [1, 'x', -1.8, -5.82, 5.82], [1, 'x', 1.8, -5.82, 5.82], [1, 'z', 0, -7.82, -1.9], [1, 'x', -3.9, -5.82, -.1], [1, 'z', -3, -3.8, -1.9], [1, 'z', 1.2, 1.9, 7.82], [1, 'z', -1.2, 1.9, 7.82], [1, 'z', -2.6, -1.7, 1.7],
];
const O = (f, ax, at, c, w, y, h, k, o = {}) => ({ f, ax, at, c, w, y, h, k, ...o });
export const OPEN = [
  O(0, 'z', 6, 0, 1.24, 0, 2.3, 'door', { id: 'front', ext: 1 }), O(0, 'z', -6, -.7, 1.0, 0, 2.15, 'door', { id: 'back', ext: 1 }),
  O(0, 'z', 6, -1.12, .42, .35, 1.95, 'win', { rm: 'foyer', st: 'side' }), O(0, 'z', 6, 1.12, .42, .35, 1.95, 'win', { rm: 'foyer', st: 'side' }),
  O(0, 'x', -1.8, 2.5, 2.7, 0, 2.55, 'arch'), O(0, 'x', 1.8, 4.75, 1.7, 0, 2.55, 'arch'), O(0, 'z', .2, 4.9, 3.2, 0, 2.6, 'arch'), O(0, 'x', 1.8, -1.6, 1.05, 0, 2.3, 'arch'),
  O(0, 'z', -2.4, -.65, 1.0, 0, 2.2, 'door', { id: 'mud', s: 1 }), O(0, 'z', -1.2, -6.2, 1.7, 0, 2.5, 'arch'), O(0, 'z', -1.2, -3.1, .92, 0, 2.15, 'door', { id: 'guest', s: -1 }),
  O(0, 'z', 6, -5, 2.2, .75, 1.75, 'win', { rm: 'living', st: 'big' }), O(0, 'x', -8, 4.5, 1.2, .75, 1.75, 'win', { rm: 'living' }), O(0, 'x', -8, -.2, .9, .75, 1.75, 'win', { rm: 'living' }),
  O(0, 'x', -8, -3.6, 1.5, .8, 1.7, 'win', { rm: 'library' }), O(0, 'z', -6, -6.3, 1.4, .8, 1.7, 'win', { rm: 'library' }), O(0, 'z', -6, -3.2, .8, 1.35, 1.1, 'win', { rm: 'guest', st: 'small' }),
  O(0, 'z', -6, 5, 2.0, 1.1, 1.35, 'win', { rm: 'kitchen', st: 'cafe' }), O(0, 'x', 8, -2.2, 1.5, 1.1, 1.35, 'win', { rm: 'kitchen', st: 'cafe' }),
  O(0, 'z', 6, 5, 2.2, .75, 1.75, 'win', { rm: 'dining', st: 'big' }), O(0, 'x', 8, 3.1, 1.6, .75, 1.75, 'win', { rm: 'dining' }),
  O(1, 'x', -1.8, .85, .95, 0, 2.15, 'door', { id: 'master', s: 1 }), O(1, 'z', 0, -6.0, 1.0, 0, 2.15, 'door', { id: 'mbath', s: -1 }), O(1, 'z', 0, -2.85, .9, 0, 2.15, 'door', { id: 'closet', s: 1 }),
  O(1, 'x', 1.8, 3.5, .95, 0, 2.15, 'door', { id: 'boy', s: 1 }), O(1, 'x', 1.8, -1.85, .95, 0, 2.15, 'door', { id: 'girl', s: -1 }), O(1, 'z', 1.2, 2.75, .88, 0, 2.15, 'door', { id: 'jjb', s: 1 }), O(1, 'z', -1.2, 2.75, .88, 0, 2.15, 'door', { id: 'jjg', s: 1 }),
  O(1, 'z', -2.6, -.65, .95, 0, 2.15, 'door', { id: 'study', s: 1 }), O(1, 'x', -1.8, -4.5, .85, 0, 2.1, 'door', { id: 'gift', s: 1 }),
  O(1, 'z', 6, -5, 2.0, .8, 1.5, 'win', { rm: 'master', st: 'big' }), O(1, 'x', -8, 4.5, 1.2, .8, 1.5, 'win', { rm: 'master' }), O(1, 'x', -8, -3, 1.6, 1.15, 1.2, 'win', { rm: 'mbath', st: 'small' }), O(1, 'z', -6, -6, 1.2, 1.15, 1.2, 'win', { rm: 'mbath', st: 'small' }),
  O(1, 'z', 6, 0, 1.8, .85, 1.55, 'win', { rm: 'hall', st: 'big' }), O(1, 'z', -6, 0, 1.4, .8, 1.5, 'win', { rm: 'study' }),
  O(1, 'z', 6, 5, 2.0, .8, 1.5, 'win', { rm: 'boy', st: 'big' }), O(1, 'x', 8, 3.6, 1.4, .8, 1.5, 'win', { rm: 'boy' }), O(1, 'z', -6, 5, 2.0, .8, 1.5, 'win', { rm: 'girl' }), O(1, 'x', 8, -3.6, 1.4, .8, 1.5, 'win', { rm: 'girl' }), O(1, 'x', 8, 0, .8, 1.35, 1.0, 'win', { rm: 'jj', st: 'small' }),
];
const CURT = { living: 0x9c1f26, library: 0x2c5a3c, foyer: 0xb23a34, dining: 0xa3262c, master: 0xe9dcc3, hall: 0xb8453c, study: 0x4a3566, boy: 0xc53a35, girl: 0xffffff, kitchen: 0xd2323a, guest: 0xffffff, mbath: 0xffffff, jj: 0xffffff };

export function buildHouse(W) {
  const { kit: k, rig, scene } = W; const gi = rig.gi;
  MAT.frost = new THREE.MeshStandardMaterial({ name: 'frost', transparent: true, depthWrite: false, roughness: .6, vertexColors: true, map: ctex(256, 256, (g, w) => { g.lineCap = 'round'; const fern = (x, y, a, l, d) => { if (d > 3 || l < 3) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.lineWidth = Math.max(.5, 2.2 - d * .6); g.strokeStyle = `rgba(238,246,255,${.5 - d * .1})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); for (let i = 1; i < 6; i++) { const t = i / 6; for (const s of [-1, 1]) fern(x + (x2 - x) * t, y + (y2 - y) * t, a + s * .95, l * .36 * (1 - t * .5), d + 1); } }; for (const [cx, cy] of [[0, 0], [w, 0], [0, w], [w, w]]) { const r = g.createRadialGradient(cx, cy, 4, cx, cy, w * .36); r.addColorStop(0, 'rgba(236,245,255,.72)'); r.addColorStop(.5, 'rgba(236,245,255,.22)'); r.addColorStop(1, 'rgba(236,245,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); for (let i = 0; i < 5; i++) { const a = Math.atan2(w / 2 - cy, w / 2 - cx) + (i - 2) * .32; fern(cx, cy, a, 44 + Math.random() * 34, 0); } } }, false) });
  MAT.frost.userData.tile = 1;

  /* structural walls */
  for (const [f, ax, at, a0, a1, ext] of WL) {
    const t = ext ? .36 : .2, y0 = f ? H.c0 : (ext ? -.6 : 0), yT = f ? H.top : (ext ? H.c0 : H.c0), fy = f ? H.f1 : 0; k.room('shell');
    const ops = OPEN.filter(o => o.f === f && o.ax === ax && o.at === at && o.c > a0 && o.c < a1).sort((p, q) => p.c - q.c);
    const seg = (p0, p1, q0, q1) => { if (p1 - p0 < .01 || q1 - q0 < .01) return; const m = (p0 + p1) / 2, w = p1 - p0, h = q1 - q0; ax === 'z' ? k.add(G.box(w, h, t, 0), 'ginger', { x: m, y: (q0 + q1) / 2, z: at, uv0: [p0, q0] }) : k.add(G.box(t, h, w, 0), 'ginger', { x: at, y: (q0 + q1) / 2, z: m, uv0: [p0, q0] }); };
    const col = (p0, p1) => { if (p1 - p0 < .02) return; const c = ax === 'z' ? { x0: p0, x1: p1, z0: at - t / 2, z1: at + t / 2 } : { x0: at - t / 2, x1: at + t / 2, z0: p0, z1: p1 }; k.colliders.push({ ...c, y0: fy - .3, y1: fy + 3 }); };
    const gr = (p0, p1, v) => ax === 'z' ? gi.rect(f, p0, p1, at - t / 2 - .03, at + t / 2 + .03, v) : gi.rect(f, at - t / 2 - .03, at + t / 2 + .03, p0, p1, v);
    gr(a0, a1, 0); let cur = a0, cc = a0;
    for (const o of ops) {
      const l = o.c - o.w / 2, r = o.c + o.w / 2; seg(cur, l, y0, yT); seg(l, r, y0, fy + o.y); seg(l, r, fy + o.y + o.h, yT); cur = r;
      if (o.k !== 'win') { col(cc, l); cc = r; }
      gr(l, r, o.k === 'win' ? .5 : o.k === 'arch' ? 1 : o.ext ? 0 : .22);
    }
    seg(cur, a1, y0, yT); col(cc, a1);
  }
  for (const f of [0, 1]) gi.rect(f, -8, 8, -6, 6, 1, gi.inside[f]);

  /* slabs */
  const S = STAIR, st = [S.x0 - .06, S.x1 + .1, S.zt, 2.6];
  const slab = (x0, x1, z0, z1, y0, y1, m = 'graham') => k.add(G.box(x1 - x0, y1 - y0, z1 - z0, 0), m, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 });
  slab(-8, 8, -6, 6, -.6, -.01, 'ginger'); slab(-8, st[0], -6, 6, H.c0 + .01, H.f1 - .01); slab(st[1], 8, -6, 6, H.c0 + .01, H.f1 - .01); slab(st[0], st[1], -6, st[2], H.c0 + .01, H.f1 - .01); slab(st[0], st[1], st[3], 6, H.c0 + .01, H.f1 - .01); slab(-8.18, 8.18, -6.18, 6.18, H.c1 + .01, H.top);

  /* rooms */
  for (const [id, R] of Object.entries(ROOMS)) {
    k.room(id); const [x0, x1, z0, z1] = R.r, fy = R.f ? H.f1 : 0, ch = (R.f ? H.c1 : H.c0), ex = v => Math.abs(v) === 8 ? .18 : .1, ez = v => Math.abs(v) === 6 ? .18 : .1;
    const X0 = x0 + ex(x0), X1 = x1 - ex(x1), Z0 = z0 + ez(z0), Z1 = z1 - ez(z1); R.in = [X0, X1, Z0, Z1]; R.y = fy;
    const flat = (a, b, c, d, y, m, dn, cc) => { if (b - a < .01 || d - c < .01) return; k.add(G.plane(b - a, d - c), m, { x: (a + b) / 2, y, z: (c + d) / 2, rx: dn ? Math.PI / 2 : -Math.PI / 2, uv0: [a + 20, dn ? c + 20 : 20 - d], c: cc ?? 0xffffff }); };
    const cut = (y, m, dn, cc, hole) => { if (!hole) return flat(X0, X1, Z0, Z1, y, m, dn, cc); flat(X0, st[0], Z0, Z1, y, m, dn, cc); flat(st[1], X1, Z0, Z1, y, m, dn, cc); flat(st[0], st[1], Z0, st[2], y, m, dn, cc); flat(st[0], st[1], st[3], Z1, y, m, dn, cc); };
    cut(fy, R.fl, false, R.fc, id === 'hall'); cut(ch - .005, 'ceil', true, 0xffffff, id === 'foyer');
    // walls
    const sides = [['z', z0, Z0, 0, X0, X1], ['z', z1, Z1, Math.PI, X0, X1], ['x', x0, X0, Math.PI / 2, Z0, Z1], ['x', x1, X1, -Math.PI / 2, Z0, Z1]];
    for (const [ax, at, s, ry, a0, a1] of sides) {
      const ops = OPEN.filter(o => o.f === R.f && o.ax === ax && Math.abs(o.at - at) < .01 && o.c > a0 && o.c < a1).sort((p, q) => p.c - q.c);
      const nx = ax === 'x' ? (at === x0 ? 1 : -1) : 0, nz = ax === 'z' ? (at === z0 ? 1 : -1) : 0, along = (ry === 0 || ry === -Math.PI / 2) ? 1 : -1;
      const place = (g, m, c, y, off, o = {}) => k.add(g, m, { x: ax === 'x' ? s + nx * off : c, z: ax === 'z' ? s + nz * off : c, y, ry, ...o });
      const wh = R.wt ? 1.25 : R.wc ? .95 : 0;
      const pan = (p0, p1, q0, q1) => { if (p1 - p0 < .01 || q1 - q0 < .01) return; const st0 = along > 0 ? p0 : -p1; place(G.plane(p1 - p0, q1 - q0), R.wa, (p0 + p1) / 2, (q0 + q1) / 2, .003, { uv0: [st0 + 20, q0] }); };
      const low = (p0, p1, top) => { // wainscot between openings
        const L = p1 - p0, m = (p0 + p1) / 2; if (L < .03) return; const h = Math.min(wh, top); if (!wh) { place(G.box(L, .13, .025, .006), 'icing', m, fy + .065, .012, { c: CREAM }); return; }
        if (R.wt) { place(G.box(L, h, .02, 0), 'tile', m, fy + h / 2, .01, { c: R.tc, uv0: [p0 + 20, 0] }); if (h === wh) place(G.box(L, .05, .035, .012), 'gloss', m, fy + h, .015, { c: id === 'jj' ? 0xf28aa6 : id === 'kitchen' ? 0xc9252f : id === 'guest' ? 0xc9252f : 0xd9b25e }); return; }
        const mm = R.wm || 'icing', c = R.wm ? 0xffffff : R.wc; place(G.box(L, h, .022, 0), mm, m, fy + h / 2, .011, { c }); place(G.box(L, .15, .04, .01), mm, m, fy + .075, .02, { c }); if (h === wh) place(G.box(L, .055, .05, .018, 2), mm, m, fy + h, .025, { c });
        const n = Math.max(1, Math.round(L / .62)), pw = L / n; if (pw > .22) for (let i = 0; i < n; i++) { const cx = p0 + (i + .5) * pw, w2 = pw - .12; place(G.box(w2, h - .36, .02, .009), mm, cx, fy + .2 + (h - .36) / 2, .026, { c }); if (w2 > .24) place(G.box(w2 - .1, h - .46, .016, .007), mm, cx, fy + .2 + (h - .36) / 2, .035, { c: R.wm ? 0xe8d8cc : 0xfffaf0 }); }
      };
      let cur = a0, lc = a0;
      for (const o of ops) { const l = Math.max(a0, o.c - o.w / 2), r = Math.min(a1, o.c + o.w / 2); pan(cur, l, fy, ch); pan(l, r, fy, fy + o.y); pan(l, r, fy + o.y + o.h, ch); cur = r; if (o.k !== 'win' || o.y < wh) { low(lc, l - (o.k === 'win' ? 0 : .11), 9); if (o.k === 'win') low(l, r, o.y - .04); lc = r + (o.k === 'win' ? 0 : .11); }
        // interior casing
        if (o.k !== 'win') { const cm = R.wm || 'icing', c = R.wm ? 0xffffff : CREAM; for (const sg of [-1, 1]) place(G.box(.11, o.h + .06, .045, .015, 2), cm, o.c + sg * (o.w / 2 + .05), fy + (o.h + .06) / 2, .02, { c }); place(G.box(o.w + .3, .14, .055, .02, 2), cm, o.c, fy + o.h + .07, .025, { c }); place(G.box(o.w + .36, .035, .08, .015), cm, o.c, fy + o.h + .15, .035, { c });
          if (o.w > 1.5) place(G.gumdrop(.05, .075), 'sugar', o.c, fy + o.h + .165, .04, { c: 0xe8303a }); }
      }
      pan(cur, a1, fy, ch); low(lc, a1, 9);
      // piped crown
      const p = q => ax === 'x' ? V(s + nx * .03, ch - .035, q) : V(q, ch - .035, s + nz * .03); D.piping(k, [p(a0), p(a1)], .045, { gap: 1.5, seg: 7 });
    }
  }
  // thresholds
  k.room('shell'); for (const o of OPEN) if (o.k !== 'win') { const fy = o.f ? H.f1 : 0, t = o.ext ? .4 : .24, g = o.ax === 'z' ? G.box(o.w, .02, t, .006) : G.box(t, .02, o.w, .006); k.add(g, 'choc', { x: o.ax === 'z' ? o.c : o.at, y: fy + .002, z: o.ax === 'z' ? o.at : o.c }); // jamb liner
    const jt = (o.ext ? .36 : .2) + .02; for (const sg of [-1, 1]) { const g2 = o.ax === 'z' ? G.box(.03, o.h, jt, 0) : G.box(jt, o.h, .03, 0); k.add(g2, 'icing', { x: o.ax === 'z' ? o.c + sg * (o.w / 2 - .014) : o.at, z: o.ax === 'z' ? o.at : o.c + sg * (o.w / 2 - .014), y: fy + o.h / 2, c: CREAM }); } k.add(o.ax === 'z' ? G.box(o.w, .03, jt, 0) : G.box(jt, .03, o.w, 0), 'icing', { x: o.ax === 'z' ? o.c : o.at, z: o.ax === 'z' ? o.at : o.c, y: fy + o.h - .014, c: CREAM }); }

  for (const o of OPEN) if (o.k === 'win') windowUnit(W, o); else if (o.k === 'door') doorUnit(W, o);
  stairs(W); k.room('ext');
}

function windowUnit(W, o) {
  const k = W.kit, fy = o.f ? H.f1 : 0, ry = o.ax === 'z' ? (o.at > 0 ? 0 : Math.PI) : (o.at > 0 ? Math.PI / 2 : -Math.PI / 2), w = o.w, h = o.h;
  const x = o.ax === 'z' ? o.c : o.at, z = o.ax === 'z' ? o.at : o.c; k.room('shell');
  k.at(x, fy + o.y, z, ry, () => {
    for (const sg of [-1, 1]) { k.box(.05, h, .1, 'icing', sg * (w / 2 - .025), h / 2, .02, { c: CREAM }); k.box(.02, h, .36, 'icing', sg * (w / 2 - .008), h / 2, 0, { c: CREAM, r: 0 }); }
    k.box(w, .05, .1, 'icing', 0, .025, .02, { c: CREAM }); k.box(w, .05, .1, 'icing', 0, h - .025, .02, { c: CREAM }); k.box(w, .02, .36, 'icing', 0, h - .008, 0, { c: CREAM, r: 0 });
    const nv = w > 1.7 ? 3 : w > 1 ? 1 : 0, nh = h > 1.6 ? 2 : 1; for (let i = 1; i <= nv; i++) k.box(.032, h, .05, 'icing', -w / 2 + w * i / (nv + 1), h / 2, .02, { c: CREAM }); for (let i = 1; i <= nh; i++) k.box(w, .032, .05, 'icing', 0, h * i / (nh + 1), .02, { c: CREAM });
    k.add(G.quad(w, h), 'pane', { y: h / 2, z: .02 });
    for (let i = 0; i <= nv; i++) for (let j = 0; j <= nh; j++) k.add(G.quad(w / (nv + 1), h / (nh + 1)), 'frost', { keep: 1, x: -w / 2 + w * (i + .5) / (nv + 1), y: h * (j + .5) / (nh + 1), z: .024 });
    // interior sill
    k.box(w + .24, .04, .16, 'icing', 0, -.02, -.2, { c: CREAM, r: .015 });
    if (W.curtOff?.has(o)) return;
  });
  // exterior dressing
  k.room('ext');
  k.at(x, fy + o.y, z, ry, () => {
    const e = .19; const cane = o.st === 'big' || o.st === 'side';
    if (cane) { const r = o.st === 'side' ? .035 : .055; for (const sg of [-1, 1]) k.at(sg * (w / 2 + r * .8), -.05, e, 0, () => D.post(k, h + .1, r)); k.at(-w / 2 - r * 1.6, h + r * .7, e, 0, () => D.post(k, w + r * 3.2, r), 1, 0, -Math.PI / 2); }
    else D.piping(k, D.swag([[-w / 2 - .05, 0, e], [-w / 2 - .05, h + .05, e]], 0, 1), .055), D.piping(k, [[w / 2 + .05, 0, e], [w / 2 + .05, h + .05, e]], .055), D.piping(k, [[-w / 2 - .05, h + .05, e], [w / 2 + .05, h + .05, e]], .055);
    if (o.st !== 'side') {
      k.at(0, h + .13, e, 0, () => { for (let i = -2; i <= 2; i++) D.gumdrop(k, .07, i * w / 5.2, 0, .02, D.GUM[(i + 5) % 7]); });
      k.box(w + .34, .08, .26, 'graham', 0, -.06, .26); D.snowBlob(k, w + .36, .13, .27, 0, -.005, .27); D.drips(k, [-w / 2 - .16, -.03, .39], [w / 2 + .16, -.03, .39], { r: .035, len: .16 });
      // shutters
      if (w > 1 && o.st !== 'cafe' || o.st === 'cafe') { const sw = Math.min(.46, w * .3); for (const sg of [-1, 1]) k.at(sg * (w / 2 + .16 + sw / 2), h / 2, e + .01, 0, () => { k.box(sw, h + .06, .05, 'choc', 0, 0, 0, { r: .012 }); const n = h > 1.4 ? 4 : 3; for (let i = 0; i < n; i++) for (const q of [-1, 1]) k.box(sw / 2 - .05, h / n - .05, .035, 'choc', q * (sw / 4 - .008), -h / 2 + (i + .5) * h / n, .03, { r: .014, sg: 2 }); D.mint(k, .075, .04, { z: .065 }); }); }
      // candy window box
      if (o.f === 0 && h > 1.3) k.at(0, -.6, .42, 0, () => { k.bx(w + .1, .2, .24, 'wafer', 0, 0, 0, { r: .02 }); D.piping(k, [[-w / 2 - .05, .2, .12], [w / 2 + .05, .2, .12]], .03); const n = w / .15 | 0; for (let i = 0; i < n; i++) { const xx = -w / 2 + (i + .5) * w / n; const t = i % 3; if (t === 0) k.at(xx, .16, 0, 0, () => D.lollipop(k, rnd(.12, .22), .065, pick(D.CANDY))); else D.gumdrop(k, rnd(.05, .075), xx, .17, rnd(-.04, .05)); } });
      const b = .13; D.lightString(k, D.swag([[-w / 2 - b, -.02, e + .05], [-w / 2 - b, h + .1, e + .05], [w / 2 + b, h + .1, e + .05], [w / 2 + b, -.02, e + .05]], 0, 5), { gap: .2, size: .024 });
    } else k.box(w + .1, .06, .2, 'graham', 0, -.04, .24);
  });
  // curtains
  k.room(o.rm); const c = CURT[o.rm] ?? 0xffffff;
  k.at(x, fy + o.y, z, ry, () => {
    const zi = -.27;
    if (o.st === 'side') return;
    if (o.st === 'cafe') { k.add(G.drape(w + .1, .42, w * 6 | 0, .03), 'cloth', { y: h - .1, z: zi, c }); k.tube([[-w / 2 - .12, h + .11, zi], [w / 2 + .12, h + .11, zi]], .014, 'metal', { c: 0xd9a441 }); for (const sg of [-1, 1]) k.add(G.drape(w * .3, h * .55, 4, .03), 'cloth', { x: sg * w * .36, y: h * .27, z: zi, c: 0xfff8ec }); return; }
    if (o.st === 'small') { k.add(G.drape(w + .1, .34, w * 7 | 0, .028), 'cloth', { y: h - .1, z: zi, c }); k.tube([[-w / 2 - .1, h + .07, zi], [w / 2 + .1, h + .07, zi]], .012, 'metal', { c: 0xd9a441 }); return; }
    const top = h + .2, len = h + (o.y > .5 ? .55 : .3), cw = Math.min(.5, w * .32);
    for (const sg of [-1, 1]) { k.add(G.drape(cw, len, 5, .045, { flare: .12 }), 'cloth', { x: sg * (w / 2 + .02), y: top - len / 2, z: zi - .02, c }); k.add(G.tor(cw * .36, .018, 14, 6), 'metal', { x: sg * (w / 2 + .03), y: top - len * .62, z: zi - .02, rx: 1.57, s: [1.25, .5, 1], c: 0xd9a441 }); }
    k.tube([[-w / 2 - .36, top + .02, zi - .02], [w / 2 + .36, top + .02, zi - .02]], .018, 'metal', { c: 0xd9a441 }); for (const sg of [-1, 1]) k.sph(.035, 'candy', sg * (w / 2 + .38), top + .02, zi - .02, { c: 0xc4141f });
    // valance swag
    const n = w > 1.7 ? 3 : 2; for (let i = 0; i < n; i++) { const g = G.drape(w / n + .1, .3, 3, .03), sx = -w / 2 + (i + .5) * w / n; k.add(g, 'cloth', { x: sx, y: top - .13, z: zi - .07, c, s: [1, 1, 1] }); }
    if (o.rm === 'living' || o.rm === 'dining' || o.rm === 'hall') D.garland(k, D.swag([[-w / 2 - .3, top + .06, zi - .08], [0, top + .1, zi - .1], [w / 2 + .3, top + .06, zi - .08]], .12, 6), { r: .07, dens: 300 });
  });
}

function doorUnit(W, o) {
  const k = W.kit, fy = o.f ? H.f1 : 0, w = o.w - .05, h = o.h - .04, ext = o.ext; k.room(o.id === 'front' || o.id === 'back' ? 'ext' : 'shell');
  // pivot at one jamb; leaf extends along +x local
  const ry = o.ax === 'z' ? 0 : -Math.PI / 2, px = o.ax === 'z' ? o.c - w / 2 : o.at, pz = o.ax === 'z' ? o.at : o.c - w / 2; let g;
  k.at(px, fy + .015, pz, ry, () => { g = k.group(() => {
    const m = ext ? 'choc' : 'icing', c = ext ? (o.id === 'front' ? 0xffffff : 0xffffff) : 0xfff1dc; k.bx(w, h, .05, m, w / 2, 0, 0, { c, r: .01 });
    for (const s of [-1, 1]) {
      if (o.id === 'front') { for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { if (j === 2 || j === 3) continue; k.box(w / 2 - .14, h / 4 - .1, .03, 'choc', w * (.27 + i * .46), (j + .5) * h / 4 + .02, s * .032, { r: .014, sg: 2 }); } k.box(w - .2, h / 2 - .12, .03, 'choc', w / 2, h * .75 - .01, s * .032, { r: .014, sg: 2 }); }
      else { const cc = ext ? 0xffffff : 0xffe7cc; for (const [y0, hh] of [[.14, .7], [.96, h - 1.1]]) for (let i = 0; i < 2; i++) { k.box(w / 2 - .13, hh, .02, m, w * (.27 + i * .46), y0 + hh / 2, s * .028, { r: .009, c: cc }); k.box(w / 2 - .24, hh - .11, .02, m, w * (.27 + i * .46), y0 + hh / 2, s * .036, { r: .009, c: ext ? 0xffffff : 0xfffaf2 }); } }
      k.sph(.04, 'candy', w - .085, h * .45, s * .085, { c: ext ? 0xf6b21b : 0xd01c28 }); k.add(G.cyl(.012, .012, .07, 8), 'metal', { x: w - .085, y: h * .45, z: s * .05, rx: 1.57, c: 0xd9a441 }); k.add(G.cyl(.04, .04, .012, 16), 'metal', { x: w - .085, y: h * .45, z: s * .03, rx: 1.57, c: 0xd9a441 });
    }
    if (o.id === 'front') { k.at(w / 2, h * .74, .1, 0, () => D.wreath(k, .3, { ci: 0 })); k.at(w / 2, h * .74, -.1, Math.PI, () => D.wreath(k, .22, { ci: 1 })); }
    if (o.id === 'back') k.at(w / 2, h * .74, .07, 0, () => D.wreath(k, .2, { ci: 1 }));
    if (!ext && ['boy', 'girl'].includes(o.id)) { k.at(w / 2, h * .74, .06, 0, () => D.wreath(k, .17)); }
  }, { cast: true }); });
  g.userData.base = ry; W.doors.push({ g, o, a: 0, x: o.ax === 'z' ? o.c : o.at, z: o.ax === 'z' ? o.at : o.c, y: fy, base: ry, ext });
}

function stairs(W) {
  const k = W.kit, S = STAIR, rise = H.f1 / S.n, cx = (S.x0 + S.x1) / 2, w = S.x1 - S.x0; k.room('foyer');
  for (let i = 0; i < S.n - 1; i++) {
    const y = (i + 1) * rise, z = S.zb - (i + .5) * S.run; k.box(w + .06, .045, S.run + .035, 'graham', cx - .02, y - .022, z + .012, { r: .014, sg: 2 }); k.box(w, rise, .02, 'icing', cx, y - rise / 2, z + S.run / 2, { c: CREAM, r: 0 });
    k.box(.66, .014, S.run + .03, 'plush', cx, y + .006, z + .014, { c: 0xa3141e }); k.box(.66, rise - .04, .012, 'plush', cx, y - rise / 2 - .02, z + S.run / 2 + .014, { c: 0xa3141e }); for (const s of [-1, 1]) k.box(.03, .017, S.run + .032, 'plush', cx + s * .3, y + .006, z + .014, { c: 0xe9c46a });
    // candy cane balusters
    k.at(S.x0 + .015, y, z + .05, 0, () => { D.post(k, .86 + rise * .3, .02); k.add(G.gumdrop(.032, .03), 'icing', {}); }); if (i % 1 === 0) k.at(S.x0 + .015, y, z - .09, 0, () => { D.post(k, .86 + rise * .8, .02, i % 2 ? 'stripeG' : 'stripe'); });
  }
  k.box(w, rise, .02, 'icing', cx, H.f1 - rise / 2, S.zt + .002, { c: CREAM, r: 0 });
  // enclosed side below the stringer
  const sh = new THREE.Shape(); sh.moveTo(-S.zb + .02, 0); for (let i = 0; i < S.n - 1; i++) { const z = -(S.zb - i * S.run), y = (i + 1) * rise; sh.lineTo(z + .02, y - .03); sh.lineTo(z + S.run + .02, y - .03); } sh.lineTo(-S.zt, 0);
  k.add(G.ext(sh, .05, { b: 0 }), 'graham', { x: S.x0 + .02, ry: Math.PI / 2, ord: 'XYZ' });
  k.add(G.plane(w, 3.2), 'wp_foyer', { x: cx, y: 1.6, z: S.zt - .02, ry: Math.PI });
  // icing swirls + buttons on the stringer
  for (let i = 0; i < 7; i++) { const z = S.zb - .8 - i * .5, y = (S.zb - z) / S.run * rise * .5; k.at(S.x0 - .008, y, z, -Math.PI / 2, () => { const p = []; for (let a = 0; a < 26; a++) { const r = .012 + a * .0045; p.push(V(Math.cos(a * .5) * r, Math.sin(a * .5) * r, 0)); } k.tube(p, .011, 'icing', { rad: 6, seg: 50 }); D.gumdrop(k, .03, 0, -.017, .012, D.GUM[i % 7], { rx: 1.57 }); }); }
  // hand rail, newels
  const rail = (a, b, n = 1) => { k.tube(D.line(a, b, n), .034, 'candy', { c: 0xa0101a, rad: 12 }); };
  const top = V(S.x0 + .015, H.f1 + .92, S.zt + .05), bot = V(S.x0 + .015, .98, S.zb - .02); rail(bot, top);
  D.garland(k, D.swag([[S.x0 - .02, .99, S.zb - .1], [S.x0 - .02, 1.86, S.zb - 1.25], [S.x0 - .02, 2.75, S.zb - 2.4], [S.x0 - .02, 3.62, S.zb - 3.5], [S.x0 - .02, 4.34, S.zt + .1]], .16, 8), { r: .095, dens: 460 });
  for (let i = 0; i < 4; i++) k.at(S.x0 - .05, 1.05 + i * .89, S.zb - .12 - i * 1.135, -Math.PI / 2, () => D.bow(k, .13));
  const newel = (x, y, z, h = 1.15) => k.at(x, y, z, 0, () => { D.post(k, h, .062); k.add(G.gumdrop(.09, .13), 'sugar', { y: h, c: 0xe8303a }); k.cyl(.08, .09, .08, 'icing', 0, 0, 0); k.cyl(.085, .07, .05, 'icing', 0, h - .04, 0); });
  newel(S.x0 + .015, 0, S.zb + .06); newel(S.x0 + .015, H.f1, S.zt + .02); newel(S.x0 + .015, H.f1, 2.66); newel(S.x1 - .02, H.f1, 2.66);
  k.room('hall'); // upstairs balustrade
  const y1 = H.f1; for (let i = 0; i < 17; i++) k.at(S.x0 + .015, y1, S.zt + .2 + i * .195, 0, () => D.post(k, .92, .019, i % 2 ? 'stripeG' : 'stripe')); for (let i = 1; i < 6; i++) k.at(S.x0 + .015 + i * .185, y1, 2.66, 0, () => D.post(k, .92, .019, i % 2 ? 'stripe' : 'stripeG'));
  rail([S.x0 + .015, y1 + .94, S.zt], [S.x0 + .015, y1 + .94, 2.66]); rail([S.x0 + .015, y1 + .94, 2.66], [S.x1, y1 + .94, 2.66]);
  k.box(.07, .33, 2.6 - S.zt + .1, 'icing', S.x0 - .03, y1 - .15, (2.6 + S.zt) / 2, { c: CREAM }); k.box(S.x1 - S.x0 + .1, .33, .07, 'icing', cx, y1 - .15, 2.63, { c: CREAM });
  D.garland(k, D.swag([[S.x0 - .02, y1 + .95, S.zt + .1], [S.x0 - .02, y1 + .95, .9], [S.x0 - .02, y1 + .95, 2.55]], .16, 7), { r: .085, dens: 420 });
  // colliders
  const C = k.colliders; C.push({ x0: S.x0 - .06, x1: S.x0 + .05, z0: S.zt, z1: S.zb + .1, y0: 0, y1: 3.2 }, { x0: S.x0 - .06, x1: S.x0 + .05, z0: S.zt, z1: 2.7, y0: 3.4, y1: 5 }, { x0: S.x0, x1: S.x1 + .1, z0: 2.6, z1: 2.72, y0: 3.45, y1: 5 }, { x0: S.x0, x1: S.x1 + .1, z0: S.zt - .1, z1: S.zt + .02, y0: 0, y1: 2.6 });
}
export function stairY(x, z) { const S = STAIR; if (x < S.x0 - .02 || x > 1.8 || z < S.zt || z > S.zb + .25) return null; return Math.max(0, Math.min(H.f1, (S.zb + .1 - z) / S.run * (H.f1 / S.n))); }
