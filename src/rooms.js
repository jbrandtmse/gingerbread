import * as THREE from 'three';
import * as X from './fx.js';
import { buildGround } from './ground.js';
import { buildUpper } from './upper.js';
import { person } from './people.js';
import { MAT } from './kit.js';
import * as D from './decor.js';
import { G } from './kit.js';
import { terrain } from './exterior.js';
export async function buildRooms(W) {
  W.boil = []; W.tubU = { value: 1 }; W.jetU = { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, -99, 0)) }; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); W.softTex = new THREE.CanvasTexture(c);
  X.fxMaterials(W); W.puffs = new X.Puffs(W); buildGround(W); await new Promise(r => setTimeout(r, 10)); buildUpper(W);
  W.puffs.add({ x: -8.57, y: 13.8, z: 1.9, n: 30, size: .95, rise: 5.5, spread: .35, life: 9, a: .34, wind: 3.2, c: 0xffffff }); W.puffs.build(W.scene);
  const bl = []; for (const [x, y, z, R, m] of W.boil) for (let i = 0; i < 12; i++) bl.push({ x, y, z, R, s: .012 + Math.random() * .014, v: 1.1 + Math.random() * 1.3, o: Math.random() * 9, m }); for (const m of new Set(bl.map(b => b.m))) X.bubbles(W, bl.filter(b => b.m === m), MAT[m], 'kitchen', () => W.stove ? 1 : 0);
  yard(W);
  // you, as seen in mirrors
  const k = W.kit; k.room('sky'); W.avatar = k.group(() => person(k, 'you', 1.84), { cast: false }); W.avatar.traverse(o => o.layers.set(1)); W.rugAt = (x, z, y) => W.rugs.some(q => x > q[0] && x < q[1] && z > q[2] && z < q[3] && Math.abs(y - q[4]) < .3);
}

function yard(W) {
  const k = W.kit, d = W.dog, tw = W.U.uTw.value; k.room('ext');
  W.inter.push({ x: d.x, y: d.y + .5, z: d.z, r: 2.1, label: 'Pet Biscuit', act: () => { d.bark = 1.3; W.sfx('bark', .8); W.card('Biscuit', ['Woof! His tail is a candy cane. It never stops.', 'Who’s a good dog? Santa’s list says so too.', 'He guards the marshmallows. Mostly from himself.'][Math.floor(Math.random() * 3)]); } });
  W.inter.push({ x: 1.05, y: 1.25, z: 6.1, r: 1.5, label: 'Ring the doorbell', act: () => W.sfx('bing', .8) }); k.at(.83, 1.25, 6.13, 0, () => { D.mint(k, .05, .03, { ry: 0 }); D.gumdrop(k, .018, 0, 0, .015, 0xffc021, { rx: 1.57 }); });
  let on = 1; const flip = { label: () => on ? 'Turn off the outdoor twinkle lights' : 'Turn on the outdoor twinkle lights', act: () => { on = 1 - on; W.sfx('click'); } }; for (const [x, z] of [[-1.75, 8.1], [.35, -6.4]]) W.inter.push({ x, y: 1.2, z, r: 1.35, ...flip }); W.updates.push((t, dt) => { tw[0] += (on - tw[0]) * Math.min(1, dt * 3); W.extOn = tw[0]; });
  W.inter.push({ x: 7.2, y: 1.1, z: 10.2, r: 1.9, label: 'Greet the snowman', act: () => { W.sfx('crunch', .6); W.card('The snowman', ['“I’m powdered sugar, actually. Nobody asks.”', '“Lovely evening for it. Every evening is, out here.”', '“Did you hear something on the roof just now?”'][Math.floor(Math.random() * 3)]); } });
  // hoofprints that begin in the middle of nowhere, and what fell off the harness
  const P = [[-13.4, -9.2], [-9.4, -8.3]], bx = -9.0, bz = -8.2; for (let j = 0; j < 2; j++) for (let i = 0; i < 9; i++) { const q = i / 8, x = P[0][0] + (P[1][0] - P[0][0]) * q + (j ? .1 : -.1), z = P[0][1] + (P[1][1] - P[0][1]) * q + (j ? .34 : -.34) + (i % 2) * .12; k.at(x, terrain(x, z) + .012, z, -1.35, () => { for (const s of [-1, 1]) k.add(G.sph(.05, 10, 6), 'matte', { x: s * .032, s: [.5, .14, 1.15], c: 0x8fa2c6 }); }); }
  k.at(bx, terrain(bx, bz) + .07, bz, .5, () => { k.add(G.sph(.075, 22, 16), 'metal', { c: 0xffc94a }); k.add(G.tor(.076, .007, 26, 6), 'metal', { rx: 1.57, c: 0xe0a030 }); for (const s of [-1, 1]) k.sph(.012, 'gloss', s * .03, -.028, .062, { c: 0x201008, seg: 7 }); k.box(.07, .006, .006, 'gloss', 0, -.03, .066, { c: 0x201008, r: .001 }); k.add(G.tor(.02, .005, 12, 5), 'metal', { y: .085, c: 0xffc94a }); D.bow(k, .1); k.box(.3, .012, .03, 'satin', -.14, -.055, .03, { c: 0xa81420, ry: .4 }); });
  W.secret('bell', { x: bx, y: terrain(bx, bz) + .1, z: bz, r: 1.8, label: 'Pick up something shiny', again: 'Jingle the bell', act: () => W.sfx('bells', .8), title: 'A bell from the harness', text: 'The hoofprints start in the middle of the yard. No tracks lead in.' });
}
