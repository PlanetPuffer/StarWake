// What draw.mjs takes: sets of { shot, code }, the code run in the page (`sw` the game; `to(look, env, seed)` goes to a sector, `see(pick, off, turn)` looks at a thing).
import { ENVIRONMENTS, planSector, seedFor } from '../../../src/gen/scene.js';

export const LOOK_FROM = /* js */ `
  window.to = async (look, seed, env, settle = 2) => {
    Object.assign(LOOK, { rocks: 'today', small: 'today', rings: 'today', comet: 'today' }, look);
    if (!starwake.jumpToSector(6, { planet: false, twist: null, battle: null, capital: null, boss: null, mix: { kind: 'solo', wing: 0 }, territory: null, sectorSeed: seed })) throw new Error('refused');
    if (starwake.sim.plan.environment !== env) throw new Error('it is ' + starwake.sim.plan.environment);
    starwake.sim.invincible = true; starwake.loop.setPaused(true); starwake.advance(settle);
    for (const e of starwake.sim.enemies) e.alive = false;
  };
  window.rock = (least, nth = 2) => starwake.sim.asteroids.filter((a) => a.alive && a.satellite === null && a.radius > least).sort((a, b) => b.radius - a.radius)[nth];
  window.see = (it, off, turn = 0.7, up = 0.25, fov = null) => {
    const { sim, gfx, view } = starwake, c = gfx.camera, V = c.position.constructor, at = new V().copy(it.pos.isVector3 ? it.pos : new V(...it.pos)), star = new V(...sim.plan.star.pos);
    const lit = star.sub(at).normalize(), side = new V(0, 1, 0).cross(lit).normalize();
    c.position.copy(at).addScaledVector(lit.multiplyScalar(Math.cos(turn)).addScaledVector(side, Math.sin(turn)).add(new V(0, up, 0)).normalize(), it.radius * off);
    c.up.set(0, 1, 0); c.lookAt(at); if (fov) { c.fov = fov; c.updateProjectionMatrix(); } c.updateMatrixWorld(); view.redraw();
  };`;

const find = (env, stuff, star = null, from = 5) => { for (let s = from; ; s++) { const seed = seedFor(env, s), p = planSector(seed, env); if ((!stuff || p.material === stuff) && (star === null || p.star.color === star)) return seed; } };
/** A sector of each stuff under a star of colour `star`. */
const WHERE = { rock: 'belt', ice: 'ringed', metal: 'belt', carbon: 'corona' };
const STUFFS = Object.keys(WHERE);
const STARS = { rock: 0xfff1d6, ice: 0xff7a4a, metal: 0xcfe0ff, carbon: 0xffd27a }; // the ice under the reddest star there is
const go = (look, stuff, star = STARS[stuff]) => ({ code: `await to(${JSON.stringify(look)}, ${find(WHERE[stuff], stuff, star)}, '${WHERE[stuff]}');` });
const LOOKS = (process.env.LOOKS ?? 'today,A,B,C').split(','), ONLY = (process.env.STUFFS ?? STUFFS.join()).split(',');

const SMALL = (process.env.SMALL ?? 'today,A,B,C').split(',');
/** Your ship in a field, `back` from its `nth` great rock with that a little to one side, as you fly it. */
const SEAT = (nth, back) => `{ const { sim, aim, gfx } = sw, a = rock(10, ${nth}), f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor, star = new V(...sim.plan.star.pos).sub(a.pos).normalize();
  const side = new V(0, 1, 0).cross(star).normalize(), eye = a.pos.clone().addScaledVector(star.multiplyScalar(0.75).addScaledVector(side, 0.65).normalize(), a.radius + ${back}), to = a.pos.clone().addScaledVector(side, -a.radius * 1.4);
  for (let i = 0; i < 40; i++) { f.position.copy(eye); f.velocity.set(0, 0, 0); f.quaternion.setFromRotationMatrix(new M().lookAt(eye, to, new V(0, 1, 0))); aim.reset(f.quaternion); sw.advance(1 / 60); } for (const id of ['hud', 'btn-sound']) document.getElementById(id)?.style.setProperty('display', 'none'); }`;
const NEB = process.env.NEBULA ?? 'today';
/** How plain a grey ball the size of a fighter is against the gas beside it (its middle less the ring round it, of 255) at each distance, the middle of 40 ways out from the sector's middle. */
const SEEN = `const THREE_ = sw.gfx.camera.constructor, scene = sw.view.scene, c = sw.gfx.camera, V = c.position.constructor; let like; scene.traverse((o) => { if (!like && o.isMesh && o.material?.isMeshStandardMaterial && !o.isInstancedMesh && o.geometry?.attributes.position && !o.material.onBeforeCompile.toString().includes('uniforms')) like = o; });
  const ball = like.clone(); ball.material = like.material.clone(); ball.material.color?.set(0x808080); ball.material.map = null; ball.geometry = like.geometry.clone(); const p = ball.geometry.attributes.position; ball.geometry.computeBoundingSphere(); const s = ball.geometry.boundingSphere, k = 9 / s.radius; ball.geometry.translate(-s.center.x, -s.center.y, -s.center.z); ball.geometry.scale(k, k, k); ball.matrixAutoUpdate = true; ball.rotation.set(0, 0, 0); ball.scale.setScalar(1); ball.frustumCulled = false; scene.add(ball);
  for (const a of sw.sim.asteroids) a.alive = false; const out = {}, canvas = sw.gfx.renderer.domElement, pic = document.createElement('canvas'); pic.width = pic.height = 64; const g = pic.getContext('2d', { willReadFrequently: true });
  c.position.set(0, 0, 0); c.up.set(0, 1, 0);
  for (const far of [150, 250, 350, 450, 550, 700]) { const got = [];
    for (let i = 0; i < 40; i++) { const z = 0.9 * (1 - (2 * (i + 0.5)) / 40), an = i * 2.4, r = Math.sqrt(1 - z * z), d = new V(Math.cos(an) * r, z, Math.sin(an) * r); c.lookAt(d); c.updateMatrixWorld(); const read = () => { sw.view.redraw(); const px = Math.round((9 / far) * canvas.height * 1.0 / Math.tan((c.fov * Math.PI) / 360) / 2 * 0.6); g.drawImage(canvas, canvas.width / 2 - px, canvas.height / 2 - px, 2 * px, 2 * px, 0, 0, 64, 64); const q = g.getImageData(8, 8, 48, 48).data; let sum = 0; for (let j = 0; j < q.length; j += 4) sum += 0.3 * q[j] + 0.6 * q[j + 1] + 0.1 * q[j + 2]; return sum / (q.length / 4); };
      ball.position.copy(d).multiplyScalar(far); ball.visible = true; ball.updateMatrixWorld(true); const on = read(); ball.visible = false; got.push(Math.abs(on - read())); }
    got.sort((a, b) => a - b); out[far] = [got[20].toFixed(1), got[34].toFixed(1)].join('/'); }
  scene.remove(ball); for (const a of sw.sim.asteroids) a.alive = a.hp > 0; sw.view.redraw(); return JSON.stringify(out);`;
/** Your ship out by the rings of the sector's giant: `over` them by so much, `in_` of the way across them. */
const RING = (over, in_, look) => `{ const { sim, aim, gfx, view } = sw, p = sim.plan.planets.find((x) => x.rings), f = sim.player.flight, V = f.position.constructor, M = gfx.camera.matrix.constructor, hub = new V(...p.pos), up = new V(...p.axis), star = new V(...sim.plan.star.pos).sub(hub);
  if (up.dot(hub.clone().negate()) < 0) up.negate(); const out = hub.clone().negate().projectOnPlane(up).normalize(), side = out.clone().cross(up), at = (r, h, s) => hub.clone().addScaledVector(out, r * p.radius).addScaledVector(up, h).addScaledVector(side, s), eye = at(1.35 + 0.95 * ${in_}, ${over}, 0), to = ${look};
  gfx.camera.position.copy(eye); gfx.camera.up.copy(up); gfx.camera.lookAt(to); f.position.copy(eye).addScaledVector(up, 4000); gfx.camera.updateMatrixWorld(); view.redraw(); }`;
/** What is drawn: draws and triangles of the whole sector, and how long it took to make. */
const COST = `let t = 0, d = 0; sw.view.scene.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry, n = Math.min((g.index ?? g.attributes.position).count, g.drawRange.count) / 3, k = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? Math.min(g.instanceCount, g.attributes.aAt?.count ?? 0) : 1; if (k) { t += n * k; d++; } }); return Math.round(t / 1000) + 'k triangles, ' + d + ' meshes, ' + sw.sim.asteroids.length + ' rocks; made in ' + Math.round(window.TOOK) + ' ms';`;
export const SETS = {
  costs: () => ['rock', 'ice'].flatMap((s) => [{}, { rocks: 'A' }, { rocks: 'B' }, { rocks: 'C' }, { small: 'A' }, { small: 'B' }, { small: 'C' }, { rings: 'A' }, { rings: 'B' }, { rings: 'C' }, {}, { rocks: 'A' }].flatMap((look) => [{ code: `const t0 = performance.now(); await to(${JSON.stringify(look)}, ${find(WHERE[s], s)}, '${WHERE[s]}', 0.1); window.TOOK = performance.now() - t0; sw.advance(1);` }, { code: COST, say: `cost ${s} ${JSON.stringify(look)}` }])),
  rings: () => (process.env.RINGS ?? 'today,A,B,C').split(',').flatMap((l) => [{ code: `await to({ rings: '${l}' }, ${find('ringed', 'ice', 0xfff1d6)}, 'ringed');` },
    { shot: `rings-${l}-field`, code: RING(420, 2.2, 'hub') }, { shot: `rings-${l}-over`, code: RING(90, 0.95, 'at(1.5, 0, -500)') }, { shot: `rings-${l}-in`, code: RING(16, 0.8, 'at(1.7, 0, -420)') }]),
  nebula: () => [5, 260, 900].flatMap((s, i) => { const seed = find('nebula', null, null, s), star = planSector(seed, 'nebula').star.pos; return [{ code: `window.STAR = ${JSON.stringify(star)}; await to({ rocks: '${process.env.ROCKS ?? 'A'}' }, ${seed}, 'nebula');` },
    { shot: `nebula-${NEB}-${i}-seat`, code: SEAT(3, 140) }, { code: SEEN, say: `seen ${NEB} ${i}` }, { shot: `nebula-${NEB}-${i}-wide`, code: `see({ pos: [0, 0, 0], radius: 400 }, 0.9, 2.4, 0.1);` }]; }),
  small: () => SMALL.flatMap((l) => ONLY.flatMap((s) => [go({ rocks: process.env.ROCKS ?? 'A', small: l }, s), { shot: `small-${s}-${l}-seat`, code: SEAT(4, 70) }, { shot: `small-${s}-${l}-far`, code: SEAT(4, 230) }])),
  seat: () => LOOKS.flatMap((l) => ONLY.flatMap((s) => [go({ rocks: l }, s), { shot: `seat-${s}-${l}`, code: SEAT(4, 110) }])),
  comet: () => (process.env.COMETS ?? 'today,A,B,C').split(',').flatMap((l) => [{ code: `await to({ comet: '${l}' }, ${find('belt', 'rock', 0xffd27a)}, 'belt', 3); if (!sw.sim.callSpaceEvent()) throw new Error('no event'); if (sw.sim.space.kind !== 'comet') throw new Error(sw.sim.space.kind); sw.advance(12);` },
    ...[[3.4, 'near'], [7, 'whole']].map(([off, n]) => ({ shot: `comet-${l}-${n}`, code: `const e = sw.sim.space; see({ pos: sw.view.scene.getObjectByName('lump').position, radius: 45 }, ${off}, 0.7); return e.phase + JSON.stringify(window.CORE ?? '');` }))]),
  every: () => LOOKS.flatMap((l) => ONLY.flatMap((s) => [go({ rocks: l }, s), ...[0, 1, 2, 3].map((n) => ({ shot: `every-${s}-${l}-${n}`, code: `see(rock(10, ${n}), 2.4, 0.7); return rock(10, ${n}).variant + JSON.stringify(Object.values(window.ROCKS?.shapes?.[rock(10, ${n}).variant] ?? {}).map((x) => +x.toFixed(2)));` }))])),
  worn: () => LOOKS.flatMap((l) => ONLY.flatMap((s) => [go({ rocks: l }, s), ...[0, 0.5, 0.92].map((w) => ({ shot: `worn-${s}-${l}-${w * 100}`, code: `const r = rock(10, ${process.env.NTH ?? 2}); r.hp = r.hpMax * ${1 - w}; see(r, 2.2, 0.8);` }))])),
  rocks: () => LOOKS.flatMap((l) => ONLY.flatMap((s) => [go({ rocks: l }, s),
    { shot: `rock-${s}-${l}-near`, code: 'const r = rock(10); see(r, 3.1, 0.9); return JSON.stringify(window.ROCKS?.shapes?.[r.variant] ?? {}, (k, v) => typeof v === "number" ? +v.toFixed(2) : v);' },
    { shot: `rock-${s}-${l}-close`, code: 'see(rock(10), 1.55, 0.9);' }])),
};
