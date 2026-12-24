// The gingerbread family, their dog, and "photographs" rendered from the 3-D models.
import * as THREE from 'three';
import { Kit, G, V, rnd, MAT, reseed } from './kit.js';
import { ctex, star, heart, flake } from './materials.js';
import { U } from './core.js';
import * as D from './decor.js';

const HALF = [[0, .985], [.1, .957], [.163, .88], [.166, .79], [.122, .705], [.09, .668], [.14, .638], [.25, .628], [.35, .626], [.414, .588], [.42, .515], [.365, .468], [.27, .462], [.196, .447], [.168, .385], [.182, .3], [.217, .2], [.246, .115], [.236, .042], [.168, .003], [.098, .02], [.066, .1], [.042, .195], [0, .238]];
const OUT = [...HALF, ...HALF.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
const inset = (pts, d) => pts.map((p, i) => { const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]; const tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty); return [p[0] - ty / L * -d * -1, p[1] + tx / L * -d]; });
const shape = pts => { const s = new THREE.Shape(); const v = pts.map(p => new THREE.Vector2(...p)); s.moveTo(v[0].x, v[0].y); const c = new THREE.CatmullRomCurve3(v.map(p => V(p.x, p.y, 0)), true).getPoints(110); s.setFromPoints(c.map(p => new THREE.Vector2(p.x, p.y))); return s; };
const bodyG = (() => { let g; return () => g ??= G.ext(shape(OUT), .125, { b: .036, seg: 4 }); })();
const Z = .064;

export function person(k, who, h = 1.7, o = {}) {
  const W = 0xffffff; k.at(0, 0, 0, 0, () => {
    k.add(bodyG(), 'skin', { c: o.c ?? 0xf2dcc8, us: 1.2, g: (x, y, z) => { const e = 1 - Math.min(1, Math.max(0, (Math.abs(z) - .03) / .034)) * .0; const n = Math.abs(z) < .05 ? .62 : 1; return n * e; } });
    const ic = (pts, r = .0085, c = W, q = {}) => k.tube(pts.map(p => V(p[0], p[1], p[2] ?? Z + .001)), r, 'icing', { c, rad: 7, seg: q.seg || pts.length * 5, closed: q.closed, z: q.z || 0 });
    ic(inset(OUT, -.026), .0075, W, { closed: true, seg: 190 }); // piped outline
    // face
    for (const s of [-1, 1]) { k.add(G.sph(.021, 14, 10), 'candy', { x: s * .06, y: .85, z: Z + .002, s: [1, 1.2, .7], c: 0x1c100a }); k.sph(.006, 'icing', s * .06 + .007, .861, Z + .016, { seg: 8 }); k.add(G.sph(.026, 12, 8), 'sugar', { x: s * .102, y: .793, z: Z, s: [1, .8, .25], c: 0xf07a86 }); ic([[s * .04, .893], [s * .06, .902], [s * .083, .894]], .005, who === 'grandpa' || who === 'santa' ? W : 0x6b3216); }
    ic([[-.056, .785], [-.032, .763], [0, .754], [.032, .763], [.056, .785]], .0075, who === 'mom' || who === 'girl' ? 0xd8283c : W);
    k.sph(.011, 'candy', 0, .815, Z + .004, { c: 0xd8283c, seg: 10 });
    const zig = (x, y, a, w, n = 6) => { const p = []; for (let i = 0; i <= n; i++) { const t = (i / n - .5) * w, s = (i % 2 ? .014 : -.014); p.push([x + Math.cos(a) * t - Math.sin(a) * s, y + Math.sin(a) * t + Math.cos(a) * s]); } ic(p, .0065); };
    for (const s of [-1, 1]) { zig(s * .345, .547, 1.45, .115); zig(s * .172, .105, s * .18, .13); }
    const btn = (cs, xs = 0) => cs.forEach((c, i) => k.add(G.gumdrop(.026, .024), 'sugar', { x: xs, y: .585 - i * .085, z: Z - .002, rx: 1.57, c }));
    if (who === 'dad') { btn([0x2f9e4f, 0xd8283c, 0x2f9e4f]); for (const s of [-1, 1]) { k.add(G.pillow(.1, .062, .034, .8, 12), 'satin', { x: s * .05, y: .668, z: Z + .014, rz: s * .1, c: 0x127a3a }); ic([[0, .785, Z + .006], [s * .03, .789, Z + .01], [s * .055, .777, Z + .006], [s * .075, .79, Z]], .013, 0xf7f0e4, { seg: 14 }); } k.sph(.02, 'satin', 0, .668, Z + .026, { c: 0x0d5c2b });
      if (o.hat !== 0) santaHat(k); }
    if (who === 'mom') { const s = new THREE.Shape(); s.moveTo(-.075, .62); s.quadraticCurveTo(0, .585, .075, .62); s.lineTo(.105, .46); s.quadraticCurveTo(.2, .4, .212, .235); s.quadraticCurveTo(0, .185, -.212, .235); s.quadraticCurveTo(-.2, .4, -.105, .46); s.closePath(); k.add(G.ext(s, .022, { b: .008 }), 'icing', { z: Z + .008, c: 0xfff6f4 });
      D.piping(k, [[-.205, .235, Z + .018], [-.1, .212, Z + .02], [0, .205, Z + .02], [.1, .212, Z + .02], [.205, .235, Z + .018]], .013, { c: 0xf39ab5, seg: 6 }); ic([[-.105, .46, Z + .022], [0, .447, Z + .024], [.105, .46, Z + .022]], .011, 0xe0486e); k.at(0, .34, Z + .02, 0, () => { const h = new THREE.Shape(); h.moveTo(0, -.05); h.bezierCurveTo(-.085, .0, -.045, .062, 0, .025); h.bezierCurveTo(.045, .062, .085, 0, 0, -.05); k.add(G.ext(h, .012, { b: .004 }), 'icing', { c: 0xe0486e }); });
      for (let i = 0; i < 9; i++) { const a = Math.PI * (.12 + i / 8 * .76); k.add(G.sph(.034, 10, 8), 'icing', { x: Math.cos(a) * .15, y: .845 + Math.sin(a) * .125, z: .01, s: [1, 1, 1.6], c: 0x7a3d1c }); } k.at(.11, .955, .04, -.1, () => D.bow(k, .1, 0xe0486e)); for (const q of [-1, 1]) for (let i = 0; i < 3; i++) ic([[q * (.07 + i * .008), .868 - i * .004], [q * (.082 + i * .012), .884 - i * .007]], .003, 0x2a1408, { seg: 3 });
      for (let i = -4; i <= 4; i++) k.sph(.011, 'gloss', i * .021, .672 - (16 - i * i) * .0011, Z + .004, { c: 0xfff6ea, seg: 8 }); }
    if (who === 'boy') { btn([0xffc021, 0x2f86d6, 0xffc021]); // beanie + scarf
      k.add(G.hemi(.172, 20, 8), 'knit', { y: .908, s: [.98, .8, .62], c: 0x2468b0 }); k.add(G.tor(.17, .026, 28, 8), 'knit', { y: .922, rx: 1.57, s: [.98, .62, 1.1], c: 0xf6f0e4 }); k.sph(.04, 'plush', 0, 1.062, 0, { c: 0xf6f0e4 });
      k.add(G.tor(.108, .03, 24, 8), 'knit', { y: .672, rx: 1.57, s: [1.05, .86, 1.1], c: 0xc4202c }); k.box(.06, .2, .022, 'knit', .075, .57, Z + .022, { c: 0xc4202c, rz: .1 }); k.box(.062, .02, .024, 'knit', .068, .5, Z + .022, { c: 0xf6f0e4, rz: .1 }); }
    if (who === 'girl') { for (let r = 0; r < 3; r++) k.add(G.lathe([[.12, 0], [.19 + r * .02, -.06], [.24 + r * .012, -.115 - r * .01], [.235 + r * .012, -.12 - r * .01]], 40), 'cloth', { y: .44 - r * .02, s: [1, 1, .62], c: [0xf7a8c4, 0xf488ae, 0xec6a98][r], g: (x, y, z) => .9 + .1 * Math.sin(Math.atan2(z, x) * 20) }); k.add(G.tor(.128, .017, 24, 8), 'icing', { y: .445, rx: 1.57, s: [1.28, .68, 1], c: 0xffffff }); btn([0xf06aa0]);
      for (const q of [-1, 1]) { for (let i = 0; i < 4; i++) k.add(G.sph(.036 - i * .004, 10, 8), 'icing', { x: q * (.175 + i * .016), y: .87 - i * .05, c: 0x8a4a22 }); k.at(q * .172, .915, .03, 0, () => D.bow(k, .075, 0xf0559a)); }
      for (let i = 0; i < 7; i++) { const a = Math.PI * (.2 + i / 6 * .6); k.add(G.sph(.032, 10, 8), 'icing', { x: Math.cos(a) * .145, y: .855 + Math.sin(a) * .12, s: [1, 1, 1.6], c: 0x8a4a22 }); } }
    if (who === 'you') { btn([0xe8303a, 0x35b558, 0xffc021]); santaHat(k); }
    if (who === 'santa') { santaHat(k); btn([0x1c100a, 0x1c100a]); k.add(G.tor(.17, .024, 28, 8), 'gloss', { y: .43, rx: 1.57, s: [1.03, .45, 1.2], c: 0x1c1410 }); k.box(.06, .055, .02, 'metal', 0, .43, Z + .03, { c: 0xffcf5a }); for (let i = 0; i < 26; i++) { const a = Math.PI * (1.05 + rnd(.9)), r = rnd(.05, .15); k.sph(.03, 'icing', Math.cos(a) * r, .79 + Math.sin(a) * r, Z + rnd(.01), { seg: 8 }); } }
    if (who === 'bride') { btn([0xfff6ea, 0xfff6ea]); for (let i = 0; i < 9; i++) { const a = Math.PI * (.12 + i / 8 * .76); k.add(G.sph(.034, 10, 8), 'icing', { x: Math.cos(a) * .15, y: .845 + Math.sin(a) * .125, z: .01, s: [1, 1, 1.6], c: 0x7a3d1c }); } k.add(G.drape(.62, .85, 7, .03), 'cloth', { y: .56, z: -.1, c: 0xffffff }); k.add(G.lathe([[.1, 0], [.2, -.12], [.29, -.36], [.3, -.38]], 40), 'cloth', { y: .45, s: [1, 1, .7], c: 0xffffff }); for (let i = 0; i < 8; i++) k.sph(.032, 'icing', .02 + Math.cos(i) * .05, .42 + Math.sin(i * 2) * .04, .2, { c: i % 2 ? 0xf79ab8 : 0xffffff, seg: 8 }); }
    if (who === 'groom') { btn([0x1c100a, 0x1c100a, 0x1c100a]); for (const s of [-1, 1]) k.add(G.pillow(.09, .055, .03, .8, 12), 'satin', { x: s * .045, y: .668, z: Z + .014, c: 0x14100e }); k.cyl(.115, .12, .15, 'satin', 0, .965, 0, { c: 0x14100e }); k.cyl(.19, .19, .014, 'satin', 0, .96, 0, { c: 0x14100e }); }
    if (who === 'granny') { btn([0x9b5fd0, 0xf6e0c0]); for (let i = 0; i < 12; i++) { const a = Math.PI * (.02 + i / 11 * .96); k.add(G.sph(.036, 10, 8), 'icing', { x: Math.cos(a) * .155, y: .845 + Math.sin(a) * .125, s: [1, 1, 1.6], c: 0xf0ece6 }); } for (const s of [-1, 1]) k.add(G.tor(.034, .004, 20, 6), 'metal', { x: s * .06, y: .85, z: Z + .02, c: 0xffd070 }); }
    if (who === 'grandpa') { btn([0x8a5a2a, 0x8a5a2a, 0x8a5a2a]); for (const s of [-1, 1]) { ic([[0, .783, Z + .006], [s * .04, .785, Z + .01], [s * .075, .765, Z + .004]], .015, 0xf3efe8); k.add(G.tor(.034, .004, 20, 6), 'metal', { x: s * .06, y: .85, z: Z + .02, c: 0xc9c9c9 }); } k.cyl(.11, .15, .05, 'weave', 0, .95, .01, { c: 0x5a4a38 }); }
  }, h);
}
function santaHat(k) { k.at(0, .935, 0, 0, () => { k.add(G.tor(.135, .036, 24, 8), 'plush', { rx: 1.57, s: [1.05, .95, 1.1], c: 0xffffff }); k.tube([[0, 0, 0], [.01, .1, 0], [.07, .19, 0], [.16, .17, .01]], .112, 'plush', { c: 0xb8121e, rad: 14, seg: 14, cap: false, taper: t => 1 - t * .82 }); k.sph(.04, 'plush', .175, .155, .01, { c: 0xffffff }); }, 1, 0, .06); }

const DOG = [[-.40, .47], [-.36, .53], [-.3, .5], [-.22, .47], [.05, .47], [.14, .52], [.17, .6], [.18, .7], [.24, .75], [.33, .74], [.38, .68], [.47, .65], [.52, .6], [.49, .55], [.38, .54], [.33, .49], [.3, .4], [.3, .25], [.31, .1], [.31, .03], [.26, 0], [.2, .03], [.18, .14], [.14, .22], [0, .24], [-.13, .22], [-.17, .13], [-.17, .03], [-.22, 0], [-.27, .03], [-.29, .15], [-.31, .3], [-.35, .39], [-.43, .42]];
export function dog(k, o = {}) {
  const c = new THREE.CatmullRomCurve3(DOG.map(p => V(p[0], p[1], 0)), true).getPoints(90), s = new THREE.Shape(c.map(p => new THREE.Vector2(p.x, p.y)));
  k.add(G.ext(s, .17, { b: .05, seg: 4 }), 'skin', { c: 0xe8c8a4, g: (x, y, z) => Math.abs(z) < .06 ? .66 : 1 });
  for (const q of [-1, 1]) { k.at(0, 0, 0, 0, () => { const ins = inset(DOG, -.024).map(p => V(p[0], p[1], q * .087)); k.tube(ins, .0075, 'icing', { closed: true, seg: 150, rad: 6 }); k.sph(.022, 'candy', .33, .66, q * .084, { c: 0x1a0e08, seg: 12 }); k.add(G.pillow(.1, .2, .045, .9, 14), 'skin', { x: .23, y: .66, z: q * .1, rz: .35, c: 0x9a6238 }); for (const [x, y] of [[-.15, .36], [.02, .35]]) k.add(G.gumdrop(.028, .026), 'sugar', { x, y, z: q * .083, rx: q * 1.57, c: 0x35b558 }); }); }
  k.sph(.038, 'candy', .515, .625, 0, { c: 0x1a0e08 }); k.add(G.tor(.125, .024, 22, 8), 'candy', { x: .235, y: .5, rx: 1.57, ry: 0, rz: -.35, s: [1, .9, 1], c: 0xc4141f }); k.add(G.cyl(.035, .035, .012, 16), 'metal', { x: .34, y: .44, rx: 1.57, ry: .9, c: 0xffcf5a });
  k.add(G.pillow(.03, .07, .05, .9, 10), 'candy', { x: .47, y: .535, c: 0xf0708a });
}

/* ------------ photographs ------------ */
const back = {
  tree: g => { grad(g, '#5c1a1c', '#2a0a0e'); g.fillStyle = '#17452a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(400, 30 + i * 62); g.lineTo(400 - 60 - i * 26, 150 + i * 68); g.lineTo(400 + 60 + i * 26, 150 + i * 68); g.fill(); } for (let i = 0; i < 90; i++) { const y = 80 + Math.random() * 400, w = (y - 40) * .36; bok(g, 400 + (Math.random() - .5) * w * 1.3, y, 4 + Math.random() * 9); } for (let i = 0; i < 26; i++) bok(g, Math.random() * 512, Math.random() * 512, 8 + Math.random() * 18, .25); },
  beach: g => { grad(g, '#8fd3f2', '#e9f7ff'); g.fillStyle = '#fdfdf6'; g.fillRect(0, 230, 512, 120); g.fillStyle = 'rgba(180,215,235,.8)'; for (let i = 0; i < 8; i++) g.fillRect(0, 240 + i * 14, 512, 3); g.fillStyle = '#d9a866'; g.fillRect(0, 330, 512, 200); g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(410, 90, 46, 0, 7); g.fill(); g.strokeStyle = '#e94e5e'; for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff' : '#e2323c'; g.beginPath(); g.moveTo(100, 150); g.arc(100, 230, 100, Math.PI + i * .5236, Math.PI + (i + 1) * .5236); g.fill(); } g.fillStyle = '#8a5a2a'; g.fillRect(97, 180, 6, 180); },
  snow: g => { grad(g, '#5b8fd6', '#dcecfb'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 330); g.lineTo(130, 120); g.lineTo(230, 270); g.lineTo(350, 80); g.lineTo(512, 320); g.lineTo(512, 512); g.lineTo(0, 512); g.fill(); g.fillStyle = 'rgba(120,160,210,.45)'; g.beginPath(); g.moveTo(350, 80); g.lineTo(300, 350); g.lineTo(512, 320); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 80; i++) { g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 0, 7); g.fill(); } },
  church: g => { grad(g, '#f6d9d6', '#fdf3e6'); g.fillStyle = '#fff'; g.strokeStyle = '#e8c4b8'; g.lineWidth = 10; g.beginPath(); g.arc(256, 250, 190, Math.PI, 0); g.lineTo(446, 520); g.moveTo(66, 250); g.lineTo(66, 520); g.stroke(); for (let i = 0; i < 60; i++) { const a = Math.PI + Math.random() * Math.PI; g.fillStyle = ['#f29ab4', '#fff', '#b9d8a4', '#e46a88'][i % 4]; g.beginPath(); g.arc(256 + Math.cos(a) * (180 + Math.random() * 24), 250 + Math.sin(a) * (180 + Math.random() * 24), 8 + Math.random() * 9, 0, 7); g.fill(); } },
  blue: g => { const r = g.createRadialGradient(256, 200, 20, 256, 256, 380); r.addColorStop(0, '#8fb6dc'); r.addColorStop(1, '#2e4a74'); g.fillStyle = r; g.fillRect(0, 0, 512, 512); },
  pink: g => { const r = g.createRadialGradient(256, 200, 20, 256, 256, 380); r.addColorStop(0, '#ffd3e0'); r.addColorStop(1, '#c05f8a'); g.fillStyle = r; g.fillRect(0, 0, 512, 512); },
  sepia: g => { grad(g, '#c9a877', '#7a5a38'); g.fillStyle = 'rgba(70,45,25,.5)'; g.fillRect(60, 60, 150, 300); g.fillRect(310, 120, 170, 240); },
  room: g => { grad(g, '#c98f55', '#6e3a1e'); for (let i = 0; i < 40; i++) bok(g, Math.random() * 512, Math.random() * 300, 6 + Math.random() * 16, .4); },
};
const grad = (g, a, b) => { const r = g.createLinearGradient(0, 0, 0, 512); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, 512, 512); };
const bok = (g, x, y, r, a = .8) => { g.globalAlpha = a; g.fillStyle = ['#ffd37a', '#ff8a6a', '#fff0c0', '#8fe0a0', '#ffb04a'][Math.random() * 5 | 0]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1; };

export const PHOTOS = {
  family: { b: 'tree', a: 1.4, d: 3.4, y: .92, f: k => { k.at(-.62, 0, 0, .12, () => person(k, 'dad', 1.62)); k.at(.2, 0, -.05, -.05, () => person(k, 'mom', 1.5)); k.at(-.2, 0, .55, .05, () => person(k, 'boy', .98)); k.at(.72, 0, .5, -.15, () => person(k, 'girl', .9)); k.at(1.05, 0, .55, -.3, () => dog(k), .7); } },
  wedding: { b: 'church', a: .8, d: 3.1, y: .98, f: k => { k.at(-.4, 0, 0, .12, () => person(k, 'groom', 1.55)); k.at(.38, 0, .05, -.12, () => person(k, 'bride', 1.45)); } },
  beach: { b: 'beach', a: 1.35, d: 3.2, y: .9, f: k => { k.at(-.75, 0, 0, .15, () => person(k, 'dad', 1.55, { hat: 0 })); k.at(.05, 0, 0, 0, () => person(k, 'mom', 1.45)); k.at(.62, 0, .3, -.1, () => person(k, 'girl', .9)); k.at(-.32, 0, .5, .1, () => person(k, 'boy', .95)); } },
  ski: { b: 'snow', a: 1.35, d: 3, y: .85, f: k => { k.at(-.55, 0, 0, .2, () => { person(k, 'dad', 1.5); for (const s of [-1, 1]) k.at(s * .25, 0, .1, 0, () => { k.box(.1, .03, 1.2, 'candy', 0, .02, .2, { c: 0xd8283c }); D.post(k, 1.1, .018, 'stripeB', { x: s * .42 }); }); }); k.at(.55, 0, .3, -.2, () => { person(k, 'boy', 1); for (const s of [-1, 1]) k.box(.08, .03, .9, 'candy', s * .17, .02, .3, { c: 0x2f9e4f }); }); } },
  boy: { b: 'blue', a: .8, d: 1.7, y: .72, f: k => k.at(0, 0, 0, .08, () => person(k, 'boy', 1)) },
  girl: { b: 'pink', a: .8, d: 1.7, y: .72, f: k => k.at(0, 0, 0, -.08, () => person(k, 'girl', 1)) },
  santa: { b: 'room', a: .8, d: 3.1, y: .9, f: k => { person(k, 'santa', 1.6); k.at(-.52, 0, .4, .25, () => person(k, 'boy', .88)); k.at(.52, 0, .4, -.25, () => person(k, 'girl', .82)); } },
  grand: { b: 'sepia', a: .8, d: 3, y: .95, sepia: 1, f: k => { k.at(-.38, 0, 0, .1, () => person(k, 'grandpa', 1.5)); k.at(.38, 0, .1, -.1, () => person(k, 'granny', 1.38)); } },
  dog: { b: 'snow', a: 1.25, d: 1.7, y: .42, f: k => { k.at(-.05, 0, 0, .25, () => dog(k)); k.at(.62, 0, -.1, -.2, () => person(k, 'boy', .85)); } },
  couple: { b: 'room', a: 1.25, d: 2.3, y: 1.05, f: k => { k.at(-.33, 0, 0, .15, () => person(k, 'dad', 1.5)); k.at(.37, 0, .06, -.15, () => person(k, 'mom', 1.4)); } },
};
export const PHOTO = {};
export function bakePhotos(renderer, env) {
  U.uGIon.value = 0; const ln = U.uLN.value; U.uLN.value = 0;
  for (const [n, p] of Object.entries(PHOTOS)) {
    const sc = new THREE.Scene(); sc.environment = env; const k = new Kit(); k.room('p'); p.f(k); k.finish(sc);
    const cam = new THREE.PerspectiveCamera(34, p.a, .1, 20); const D0 = p.d * (p.a < 1 ? 1.02 : .92) + .35; cam.position.set(.08, p.y + .12, D0 + .3); cam.lookAt(0, p.y, 0);
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(5.2 * Math.max(1, p.a), 5.2), new THREE.MeshBasicMaterial({ map: ctex(512, 512, back[p.b], false), color: 0xd8d8d8 })); bg.position.set(0, 1.25, -1.5); bg.scale.setScalar(p.d < 2 ? .62 : .9); sc.add(bg);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(12, 4), new THREE.MeshStandardMaterial({ color: { snow: 0xf4f8ff, beach: 0xd9a866, sepia: 0x8a6a44 }[p.b] ?? 0x9a5a34, roughness: .9 })); fl.rotation.x = -Math.PI / 2; fl.position.z = .5; sc.add(fl);
    const key = new THREE.DirectionalLight(0xfff0dc, 2.3); key.position.set(-1.6, 2.6, 3); sc.add(key); const rim = new THREE.DirectionalLight(0xcfe0ff, .9); rim.position.set(2.5, 2, -.6); sc.add(rim);
    const rw = p.a >= 1 ? 640 : 512, rt = new THREE.WebGLRenderTarget(rw, Math.round(rw / p.a), { samples: 4, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
    renderer.setRenderTarget(rt); renderer.setClearColor(0x888888, 1); renderer.clear(); renderer.render(sc, cam);
    renderer.setRenderTarget(null); { const gl = renderer.getContext(), q = renderer.properties.get(rt); for (const b of [q.__webglColorRenderbuffer, q.__webglDepthRenderbuffer, q.__webglDepthbuffer].flat()) if (b) gl.deleteRenderbuffer(b); } PHOTO[n] = { tex: rt.texture, a: p.a, sepia: p.sepia }; sc.traverse(o => o.geometry?.dispose());
  }
  renderer.setRenderTarget(null); U.uGIon.value = 1; U.uLN.value = ln;
}
let pn = 0;
// framed photograph centred at origin facing +z
export function photo(k, name, h, o = {}) {
  const P = PHOTO[name], w = h * P.a, f = o.f ?? .05; const m = MAT['photo_' + name] ??= Object.assign(new THREE.MeshStandardMaterial({ map: P.tex, roughness: .28, vertexColors: true, color: P.sepia ? 0xe8c79a : 0xffffff }), { name: 'photo_' + name });
  k.add(G.quad(w, h), m, { keep: 1, z: .013 });
  const fm = o.m || 'choc', c = o.c ?? 0xffffff; k.box(w + f * 2, h + f * 2, .012, fm, 0, 0, 0, { c, r: .003 });
  for (const s of [-1, 1]) { k.box(f, h + f * 2, .04, fm, s * (w / 2 + f / 2), 0, .012, { c, r: .014, sg: 2 }); k.box(w + f * 2, f, .04, fm, 0, s * (h / 2 + f / 2), .012, { c, r: .014, sg: 2 }); }
  D.piping(k, [[-w / 2 - .002, h / 2, .03], [w / 2, h / 2, .03]], .011, { seg: 6 }); D.piping(k, [[-w / 2, -h / 2, .03], [w / 2, -h / 2, .03]], .011, { seg: 6 }); D.piping(k, [[-w / 2, -h / 2, .03], [-w / 2, h / 2, .03]], .011, { seg: 6 }); D.piping(k, [[w / 2, -h / 2, .03], [w / 2, h / 2, .03]], .011, { seg: 6 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) k.add(G.gumdrop(f * .5, f * .5), 'sugar', { x: sx * (w / 2 + f / 2), y: sy * (h / 2 + f / 2), z: .03, rx: 1.57, c: D.GUM[pn++ % 7] });
}
