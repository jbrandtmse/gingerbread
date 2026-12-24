import * as THREE from 'three';
import { quality, CFG, touch } from './device.js';
import { LightRig, Post, U } from './core.js';
import { bakeAll, buildMaterials, buildWalls, MAT } from './materials.js';
import { Kit, V } from './kit.js';
import { buildHouse, roomAt, ROOMS, H, stairY, boxOf } from './plan.js';
import { buildExterior, terrain } from './exterior.js';
import { bakePhotos } from './people.js';
import { buildRooms } from './rooms.js';
import { Sound } from './audio.js';

const $ = i => document.getElementById(i), Q = new URLSearchParams(location.search), DBG = Q.has('debug');
const step = (p, t) => new Promise(r => { $('bar').firstChild.style.width = p + '%'; $('lt').textContent = t; setTimeout(r, 16); });

async function boot() {
  const canvas = $('c'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { $('err').style.display = 'flex'; $('err').textContent = 'This experience needs WebGL 2, which this browser has turned off or does not support. Try a current version of Chrome, Edge, Safari or Firefox.'; return; }
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .06, 260); cam.rotation.order = 'YXZ'; scene.add(cam);
  await step(8, 'Mixing the dough'); bakeAll(renderer); buildMaterials(); buildWalls();
  const env = scene.environment = buildEnv(renderer);
  await step(22, 'Posing the family for photos'); const rig = new LightRig(scene, CFG.sh);
  const W = window.__gb = { THREE, scene, cam, renderer, rig, kit: new Kit(), inter: [], doors: [], updates: [], secrets: [], p: { x: 0, z: 21.5, y: -.36, yaw: 0, pitch: .06 }, extOn: 1, MAT, U, t: 0, mirrors: [], roomNow: null };
  bakePhotos(renderer, env); const snd = W.snd = new Sound(W); W.sfx = (n, v, o) => snd.play(n, v, o);
  W.lamp = (L, o = {}) => { W.inter.push({ x: o.lx ?? L.x, y: o.ly ?? L.y, z: o.lz ?? L.z, r: o.r ?? 1.5, label: () => (L.on ? 'Turn off the ' : 'Turn on the ') + L.name, act: () => { rig.toggle(L); o.also?.forEach(q => rig.toggle(q, L.on)); o.cb?.(L.on); W.sfx('click'); }, L }); return L; };
  W.secret = (id, o) => W.inter.push({ r: 1.5, ...o, label: () => o.found ? o.again ?? o.label : o.label, act: () => { o.act?.(); if (!o.found) { o.found = true; W.secrets.push(id); $('fc').textContent = `${W.secrets.length} of 10 secrets`; W.sfx('chime'); card(o.title, o.text + (W.secrets.length === 10 ? ' That’s all ten. Merry Christmas!' : '')); if (W.secrets.length === 10) W.sfx('fanfare', 1, 1.2); } else { W.sfx('click'); card(o.title, o.text); } } });
  await step(34, 'Raising the walls'); buildHouse(W);
  await step(46, 'Piping the roof'); buildExterior(W);
  await step(62, 'Decorating every room'); await buildRooms(W);
  await step(80, 'Letting the icing set'); W.stats = W.kit.finish(scene); rig.gi.prepare();
  const post = new Post(renderer, CFG); W.post = post; const groups = W.kit.groups;

  /* sizing with adaptive resolution */
  let scale = Math.min(devicePixelRatio, CFG.dpr) * CFG.start; if (Q.has('s')) scale = +Q.get('s'); const maxScale = Math.min(devicePixelRatio, CFG.dpr);
  const resize = () => { const w = innerWidth, h = innerHeight; if (w < 2 || h < 2) return; renderer.setPixelRatio(scale); renderer.setSize(w, h, false); const s = renderer.getDrawingBufferSize(new THREE.Vector2()); post.size(s.x, s.y); cam.aspect = w / h; cam.fov = w < h ? 82 : 66; cam.updateProjectionMatrix(); if (W.snowU) W.snowU.px.value = s.y / (2 * Math.tan(cam.fov * Math.PI / 360)); W.pxh = s.y; }; addEventListener('resize', resize); resize();

  /* visibility */
  const ARCH = [['living', 'foyer'], ['foyer', 'dining'], ['dining', 'kitchen'], ['foyer', 'kitchen'], ['living', 'library']];
  const DR = { mud: ['foyer', 'mud'], guest: ['living', 'guest'], master: ['hall', 'master'], mbath: ['master', 'mbath'], closet: ['master', 'closet'], boy: ['hall', 'boy'], girl: ['hall', 'girl'], jjb: ['boy', 'jj'], jjg: ['girl', 'jj'], study: ['hall', 'study'], gift: ['study', 'gift'] };
  const vis = new Set(); const flood = s => { const st = [s]; while (st.length) { const r = st.pop(); if (vis.has(r)) continue; vis.add(r); for (const [a, b] of ARCH) if (a === r) st.push(b); else if (b === r) st.push(a); for (const d of W.doors) if (Math.abs(d.a) > .01 && DR[d.o.id]) { const [a, b] = DR[d.o.id]; if (a === r) st.push(b); else if (b === r) st.push(a); } } };
  const visibility = () => { vis.clear(); const { x, z } = W.p, r = W.roomNow; if (!r) { const add = a => a.forEach(q => vis.add(q)); if (z > 5.9) { flood('living'); add(['foyer', 'master', 'hall', 'boy']); } if (z < -5.9) add(['library', 'guest', 'mud', 'kitchen', 'dining', 'living', 'mbath', 'study', 'girl']); if (x < -7.9) add(['living', 'library', 'foyer', 'master', 'mbath']); if (x > 7.9) add(['kitchen', 'dining', 'foyer', 'boy', 'girl', 'jj']); } else { flood(r); if (['foyer', 'living', 'dining'].includes(r)) vis.add('hall'); if (ROOMS[r].f === 1 && vis.has('hall')) { vis.add('foyer'); vis.add('living'); } }
    for (const [k, g] of Object.entries(groups)) if (ROOMS[k]) g.visible = vis.has(k); groups.roof.visible = !r; const noWin = r === 'closet' || r === 'gift'; groups.ext.visible = !noWin; W.snow.visible = !noWin; };

  /* input */
  const K = new Set(); let started = false, tStart = 0, drag = null, userPitch = 0, help = true, idle = 0; const MOVE = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', ArrowRight: 'r', KeyA: 'sl', KeyD: 'sr', KeyQ: 'l', KeyE: 'r', KeyR: 'u', PageUp: 'u', KeyF: 'd', PageDown: 'd' };
  const start = () => { if (started) return; started = true; tStart = W.t; $('title').style.opacity = 0; setTimeout(() => $('title').remove(), 1200); snd.start(); for (const i of ['found', 'help']) $(i).style.opacity = 1; canvas.focus(); setTimeout(() => { $('help').style.opacity = 0; help = false; }, 16000); };
  const down = c => { if (MOVE[c] || c === 'Space' || c === 'Enter') { if (!started) { start(); if (c === 'Space' || c === 'Enter') return; } if (c === 'Space' || c === 'Enter') interact(); else K.add(MOVE[c]); return true; } if (c === 'ShiftLeft' || c === 'ShiftRight') K.add('run'); if (c === 'KeyM') { snd.toggleMusic(); } if (c === 'KeyH') { help = !help; $('help').style.opacity = +help; } };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.repeat) { if (MOVE[e.code] || e.code === 'Space') e.preventDefault(); return; } if (down(e.code)) e.preventDefault(); }); addEventListener('keyup', e => { K.delete(MOVE[e.code]); if (e.code.startsWith('Shift')) K.delete('run'); }); addEventListener('blur', () => K.clear());
  $('go').addEventListener('click', start); canvas.addEventListener('pointerdown', e => { if (!started) return start(); drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); }); canvas.addEventListener('pointermove', e => { if (!drag) return; W.p.yaw += (e.clientX - drag[0]) * .0042; userPitch = THREE.MathUtils.clamp(userPitch + (e.clientY - drag[1]) * .0036, -1.2, 1.2); drag = [e.clientX, e.clientY]; idle = 0; }); addEventListener('pointerup', () => { drag = null; });
  for (const b of document.querySelectorAll('#pad button')) { b.addEventListener('pointerdown', e => { e.preventDefault(); down(b.dataset.k); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => K.delete(MOVE[b.dataset.k])); }

  /* interaction */
  let sel = null, cardT = 0; const choose = () => { const p = W.p; let best = null, bs = 1e9; const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); for (const i of W.inter) { const dx = i.x - p.x, dz = i.z - p.z, d = Math.hypot(dx, dz); if (d > i.r || i.y < p.y - .6 || i.y > p.y + 3.4 || (i.room && i.room !== W.roomNow)) continue; const dot = d > .35 ? (dx * fx + dz * fz) / d : 1; if (dot < .42) continue; if (!i.room && blocked(p.x, p.z, i.x, i.z, p.y)) continue; const s = d * (2.1 - dot) - (i.pri || 0) * .5; if (s < bs) { bs = s; best = i; } } return best; };
  const blocked = (x0, z0, x1, z1, y) => { const r0 = roomAt(x0, z0, y), r1 = roomAt(x1, z1, y); return (r0 && r1 && r0 !== r1) || (!r0) !== (!r1); };
  const interact = () => { if (sel) sel.act(sel); else W.sfx('tap', .4); }; const card = W.card = (t, s) => { $('card').innerHTML = ''; const b = document.createElement('b'); b.textContent = t; $('card').append(b, s); $('card').style.opacity = 1; cardT = 7; };

  /* movement */
  const R = .27, col = W.kit.colliders; const hit = (x, z, y) => { for (const c of col) if (x > c.x0 - R && x < c.x1 + R && z > c.z0 - R && z < c.z1 + R && y < c.y1 - .12 && y + 1.55 > c.y0) return true; return Math.abs(x) > 21 || z > 27 || z < -20; };
  const ground = (x, z, y) => { const s = stairY(x, z); if (s !== null && Math.abs(s - y) < .75) return s; if (Math.abs(x) < 8.2 && Math.abs(z) < 6.2) return y > 2.6 ? H.f1 : 0; if (Math.abs(x) < 2.2 && z > 6 && z < 9) return z < 8.35 ? 0 : THREE.MathUtils.lerp(0, terrain(x, 9.05), (z - 8.35) / .65); if (x > -1.6 && x < .2 && z < -6 && z > -8) return z > -7.45 ? 0 : THREE.MathUtils.lerp(0, terrain(x, -8), (-7.45 - z) / .55); return terrain(x, z); };
  W.hit = hit; let vf = 0, vs = 0, vt = 0, bob = 0, stepAcc = 0, eyeY = W.p.y, pitch = .06, lastRoom = 'x'; const prints = footprints(scene);
  const move = dt => { const p = W.p, sp = K.has('run') ? 4.3 : 2.35, e = Math.min(1, dt * 9); vf += (((K.has('f') ? 1 : 0) - (K.has('b') ? .75 : 0)) * sp - vf) * e; vs += (((K.has('sr') ? 1 : 0) - (K.has('sl') ? 1 : 0)) * sp * .8 - vs) * e; vt += (((K.has('l') ? 1 : 0) - (K.has('r') ? 1 : 0)) * 1.75 - vt) * Math.min(1, dt * 10); p.yaw += vt * dt; if (K.has('u')) userPitch = Math.min(1.2, userPitch + dt * 1.1); if (K.has('d')) userPitch = Math.max(-1.2, userPitch - dt * 1.1);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw); let dx = (fx * vf - fz * vs) * dt, dz = (fz * vf + fx * vs) * dt; const L = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(L / .08)), was = hit(p.x, p.z, p.y); dx /= n; dz /= n; let moved = 0; for (let i = 0; i < n; i++) { const ox = p.x, oz = p.z; if (was || !hit(p.x + dx, p.z, p.y)) p.x += dx; if (was || !hit(p.x, p.z + dz, p.y)) p.z += dz; moved += Math.hypot(p.x - ox, p.z - oz); const g = ground(p.x, p.z, p.y); p.y += THREE.MathUtils.clamp(g - p.y, -.3, .3); }
    p.y += (ground(p.x, p.z, p.y) - p.y) * Math.min(1, dt * 12); const speed = moved / Math.max(dt, 1e-3); stepAcc += moved; bob += moved * 4.3; if (stepAcc > .74) { stepAcc = 0; const r = W.roomNow; const surf = !r ? (Math.abs(p.x) < 2.2 && p.z > 6 && p.z < 8.6 ? 'wood' : 'snow') : { hex: 'tile', checker: 'tile', tile: 'tile', planks: 'wood' }[ROOMS[r].fl]; snd.footstep(stairY(p.x, p.z) !== null || W.rugAt?.(p.x, p.z, p.y) ? 'soft' : surf); if (surf === 'snow') prints(p.x, p.y, p.z, p.yaw); }
    idle = speed > .15 || Math.abs(vt) > .1 ? 0 : idle + dt; if (speed > .4 && !drag) userPitch *= Math.exp(-dt * .9);
    let ap = 0; if (sel && idle > .25) { const d = Math.max(.35, Math.hypot(sel.x - p.x, sel.z - p.z)); ap = THREE.MathUtils.clamp(Math.atan2(sel.y - p.y - 1.6, d) * .72, -.75, .7); } const sy = stairY(p.x, p.z); if (sy !== null && p.y > .3 && p.y < 3.4) ap = -fz * .22 - .06; if (Math.abs(userPitch) > .05) ap *= .3; pitch += (ap + userPitch - pitch) * Math.min(1, dt * 3.2); p.pitch = pitch;
    eyeY += (p.y - eyeY) * Math.min(1, dt * 11); cam.position.set(p.x + Math.cos(p.yaw) * Math.sin(bob * .5) * .014 * Math.min(1, speed), eyeY + 1.6 + Math.sin(bob) * .018 * Math.min(1, speed), p.z - Math.sin(p.yaw) * Math.sin(bob * .5) * .014 * Math.min(1, speed)); cam.rotation.set(pitch, p.yaw, 0); };

  const doors = dt => { const p = W.p; for (const d of W.doors) { const dist = Math.hypot(p.x - d.x, p.z - d.z), same = Math.abs(p.y - d.y) < 1.2, near = same && dist < (d.open ? 2.3 : d.ext ? 1.9 : 1.45); if (near && !d.open) { d.open = true; const side = d.o.ax === 'z' ? p.z > d.o.at : p.x < d.o.at; d.t = (side ? 1 : -1) * (d.ext ? 1.62 : 1.5); W.sfx('door', d.ext ? .8 : .45); if (d.o.id === 'front') W.sfx('bells', .6, .12); } else if (!near && d.open) { d.open = false; d.t = 0; W.sfx('doorclose', d.ext ? .55 : .3, .35); } const pa = d.a; d.a += ((d.t || 0) - d.a) * Math.min(1, dt * 4.2); if (Math.abs(d.a) < .004 && !d.open) d.a = 0; if (Math.abs(pa - d.a) > .0006) { d.g.rotation.y = d.base + d.a; rig.touch(d.x, d.y + 1, d.z); } } };

  /* first frame: everything visible so the moon shadow map is complete */
  await step(88, 'Hanging the lights'); for (const g of Object.values(groups)) g.visible = true; W.mirrors.forEach((m, i) => { m.visible = !i; }); rig.update(.016, 0, cam, new Set(), 'none'); cam.position.set(0, 1.4, 22); cam.lookAt(0, 4.5, 0); if (renderer.compileAsync) { try { await renderer.compileAsync(scene, cam); } catch { } } W.mirrors.forEach(m => { m.visible = false; });
  { // hand the house to the graphics chip a room at a time, so a phone never gets it all in one frame
    const all = Object.values(groups), due = [W.moon, ...rig.slots.map(s => s.l)].map(l => [l.shadow, l.shadow.needsUpdate]); due.forEach(([s]) => { s.needsUpdate = false; });
    for (let i = 0; i < all.length; i++) { all.forEach((g, j) => { g.visible = i === j; }); post.render(scene, cam); await step(88 + 8 * (i + 1) / all.length, 'Hanging the lights'); }
    all.forEach(g => { g.visible = true; }); due.forEach(([s, n]) => { s.needsUpdate = n; });
  }
  await step(97, 'Lighting the fire'); post.render(scene, cam); for (const n of ['ext', 'roof']) groups[n].traverse(o => { o.castShadow = false; }); W.moon.shadow.needsUpdate = false;
  const mirrorsFor = r => { for (const m of W.mirrors) { const on = m.userData.room === r; if (m.visible && !on) m.getRenderTarget().dispose(); m.visible = on; } }; mirrorsFor(null); // a mirror only holds memory while you are in its room
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); W.pause = true; const n = $('err'); n.innerHTML = ''; const b = document.createElement('button'); b.id = 'again'; b.textContent = 'Back to the house'; b.onclick = () => location.reload(); n.append('The house nodded off while you were away.', b); n.style.display = 'flex'; });

  let last = performance.now(), slow = 0, fast = 0, nx = 0, expo = 1.15; const frame = now => { requestAnimationFrame(frame); if (W.pause) return; const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .05); W.t += dt; W.tick(dt, raw); };
  W.tick = (dt, raw = dt) => {
    const t = U.uTime.value = W.t, p = W.p; const r = W.roomNow = roomAt(p.x, p.z, p.y); if (started || DBG) move(dt); else { const a = Math.sin(t * .13) * .16; cam.position.set(Math.sin(a) * 25, 1.75 + Math.sin(t * .1) * .3, Math.cos(a) * 21.5 + .5); cam.lookAt(0, 5.0, 0); }
    if (started && t - tStart < 1.4) { const q = 1 - (t - tStart) / 1.4, e = q * q * (3 - 2 * q); cam.position.y += e * .5; cam.rotation.x += e * .12; }
    doors(dt); visibility(); rig.update(dt, t, cam, vis, r); for (const f of W.updates) f(t, dt, vis, r); W.snowU.cam.value.copy(cam.position);
    mirrorsFor(r); W.avatar && (W.avatar.position.set(p.x, eyeY, p.z), W.avatar.rotation.y = p.yaw + Math.PI);
    if (started || DBG) { sel = choose(); const s = sel ? (typeof sel.label === 'function' ? sel.label() : sel.label) : ''; if (s !== W.lastP) { W.lastP = s; if (s) $('pt').textContent = s; $('prompt').style.opacity = s ? 1 : 0; } const zn = r || (p.z < -6.4 ? 'The Back Yard' : p.z > 6.4 ? 'The Front Yard' : 'The Side Yard'); if (zn !== lastRoom) { lastRoom = zn; const n = $('room'); n.textContent = r ? ROOMS[r].n : zn; n.style.opacity = 1; clearTimeout(W.rt); W.rt = setTimeout(() => { n.style.opacity = 0; }, 3600); } if (cardT > 0 && (cardT -= dt) <= 0) $('card').style.opacity = 0; }
    snd.update(dt, r, vis); expo += ((r ? 1.0 : 1.22) - expo) * Math.min(1, dt * 2.5); post.mOut.uniforms.exp.value = expo * (W.exp ?? 1); post.mOut.uniforms.warm.value = r ? 1 : .2; renderer.info.reset(); post.render(scene, cam);
    if (!Q.has('s') && document.visibilityState === 'visible') { nx += raw; if (raw > 1 / 48) slow++; else if (raw < 1 / 57) fast++; if (nx > 2) { const tot = slow + fast; if (slow > tot * .55 && scale > .5) { scale = Math.max(.5, scale * .84); resize(); W.capped = (W.capped || 0) + 1; } else if (slow < tot * .04 && scale < maxScale && (W.capped || 0) < 2) { scale = Math.min(maxScale, scale * 1.1); resize(); } nx = slow = fast = 0; } }
  };
  W.go = (x, z, yaw = 0, pt = 0, y = null) => { Object.assign(W.p, { x, z, yaw, y: y ?? (Math.abs(x) < 8.2 && Math.abs(z) < 6.2 ? 0 : terrain(x, z)) }); userPitch = pitch = pt; eyeY = W.p.y; vf = vs = vt = 0; }; W.setPitch = v => { userPitch = pitch = v; }; W.press = down; W.keys = K; W.start = start; W.groups = groups; W.vis = vis; W.getSel = () => sel; W.scaleNow = () => scale; if (DBG) { W.sim = dt => { W.roomNow = roomAt(W.p.x, W.p.z, W.p.y); move(dt); doors(dt); }; W.choose = choose; W.roomOf = roomAt; W.label = i => typeof i.label === 'function' ? i.label() : i.label; }
  await step(100, 'Done'); $('load').style.opacity = 0; setTimeout(() => $('load').remove(), 900); W.ready = true; if (DBG) { $('title').remove(); } requestAnimationFrame(n => { last = n; frame(n); });
}

function buildEnv(renderer) { // soft neutral studio: warm bulbs above, dark floor
  const s = new THREE.Scene(), B = (w, h, d, x, y, z, c, side) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: side || THREE.FrontSide })); m.position.set(x, y, z); s.add(m); };
  B(20, 10, 20, 0, 2, 0, [.34, .31, .29], THREE.BackSide); B(20, .1, 20, 0, -2.9, 0, [.16, .11, .08]); B(4, .1, 4, 0, 6.8, 0, [6, 5.4, 4.6]); for (const [x, z] of [[-6, -9.7], [6, -9.7], [-5, 9.7], [5, 9.7]]) B(2.2, 3, .1, x, 2.4, z, [1.5, 1.6, 2.0]); for (const [z, x] of [[-4, -9.7], [4, 9.7]]) B(.1, 3, 2.4, x, 2.4, z, [1.8, 1.7, 1.6]); for (let i = 0; i < 14; i++) B(.35, .35, .35, Math.cos(i * 2.4) * 7, 3 + Math.sin(i * 5.1) * 2.4, Math.sin(i * 2.4) * 7, [22, 14, 6]);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); return t;
}
function footprints(scene) { const N = 90, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 4, 32, 32, 30); r.addColorStop(0, 'rgba(60,75,120,.85)'); r.addColorStop(.6, 'rgba(70,90,140,.6)'); r.addColorStop(1, 'rgba(90,110,160,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, color: 0x8899cc }), N); m.count = 0; m.frustumCulled = false; scene.add(m); let i = 0, s = 1; const M = new THREE.Matrix4(); return (px, py, pz, yaw) => { s = -s; M.makeRotationY(yaw); M.setPosition(px + Math.cos(yaw) * .13 * s, py + .02, pz - Math.sin(yaw) * .13 * s); m.setMatrixAt(i % N, M); i++; m.count = Math.min(i, N); m.instanceMatrix.needsUpdate = true; }; }
boot().catch(e => { console.error(e); const n = $('err'); n.style.display = 'flex'; n.textContent = 'Something went wrong while baking: ' + e.message; });
