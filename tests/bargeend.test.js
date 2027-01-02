// The prison barge's end (sim/bargefight.js, render/bargeview.js): brought down by your own shot while her beam holds you and her scrap
// flies, she is drawn on to her end, and nothing of her fight is left: no beam, no hold, no warning, no plate. Nor of her riot line, her
// fire drums or her broadside, brought down in the middle of those. Nor if you leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { UNIT } from '../src/gen/warships/bargelayout.js';
import { mouthOf } from '../src/sim/bargebeam.js';
import { BREAKS, blockPose } from '../src/sim/bargebreak.js';
import { HOLD_BEAM, beamOn, emitterOf } from '../src/sim/bargefight.js';
import { FIRE_DRUMS } from '../src/sim/bargefuel.js';
import { FALLS } from '../src/sim/breakup.js';
import { tractorWarning } from '../src/ui/hud.js';
import { V, bolts, meet, on as onFor, said } from './bargelinekit.js';
import { DT, arena, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); // enough of a canvas (actors.test.js)
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000);

/** You held, off her bow, a blast of her scrap just out of its barrels. */
function held(at = [200, 200, -620], roll = 0) {
  const sim = arena({}, {}, 3), scene = new THREE.Group(), actors = createActors(sim, scene), boss = sim.spawnBoss(new THREE.Vector3(), 'barge'), f = sim.player.flight, quiet = controls(sim), events = [];
  f.position.set(...at);
  f.velocity.set(0, 0, 0);
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll);
  sim.invincible = true;
  const { grip, scrap, turnIn } = boss.ai;
  turnIn.wait = scrap.wait = 1e9;
  grip.wait = HOLD_BEAM.tell;
  const on = (seconds, till = () => false) => { for (let t = 0; t < seconds && !till(); t += DT) { actors.beforeStep(); sim.step(DT, quiet); events.push(...actors.sync(DT, 1, sim.time));  actors.draw(DT, camera, 800); } };
  on(9, () => { f.velocity.multiplyScalar(grip.held ? 1 : 0); return grip.held === sim.player; });
  assert.ok(grip.held === sim.player, 'she holds you');
  Object.assign(scrap, { tell: DT, who: sim.player });
  on(0.2);
  return { sim, scene, actors, boss, on, events, plates: () => ({ visible: [0, 1, 2].some((i) => scene.getObjectByName(`barge scrap ${i}`).visible) }), lines: () => scene.getObjectByName('lines').count };
}

test('the beam that holds you is drawn from her emitter\'s mouth all the way to your ship, thin there and never gone, wherever you are and however she lies', () => {
  const m = new THREE.Matrix4(), from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3();
  for (const [at, roll] of [[[200, 200, -620]], [[700, 160, 60]], [[60, 200, 900]], [[-640, 60, 100], 0.5]]) {
    const { sim, scene, boss, on } = held(at, roll), you = scene.getObjectByName('lines'), end = sim.player.flight.position;
    on(DT);
    assert.ok(boss.ai.grip.held === sim.player);
    const mouth = mouthOf(emitterOf(boss), new THREE.Vector3()), whole = [], about = [];
    for (let i = 0; i < you.count; i++) {
      you.getMatrixAt(i, m);
      from.setFromMatrixPosition(m);
      way.setFromMatrixColumn(m, 2);
      if (way.length() < 100) { // the ice, and the light on you: from before your middle to behind it, no wider than your ship
        const middle = from.clone().addScaledVector(way, 0.5), wide = to.setFromMatrixColumn(m, 0).length();
        if (wide > 0.5) about.push(middle.distanceTo(end) < 1 && way.length() > 2 * sim.player.radius && wide <= sim.player.radius);
        continue;
      }
      const near = you.geometry.getAttribute('aNear').getX(i), ends = you.geometry.getAttribute('aEnd'), wide = new THREE.Vector3().setFromMatrixColumn(m, 0).length() * ends.getX(i);
      whole.push({ start: from.distanceTo(mouth), stop: to.copy(from).add(way).distanceTo(end), wide, share: Math.max(ends.getY(i), Math.min(1, (11 / Math.max(near, 1e-3)) ** 2)) });
    }
    assert.ok(about.length >= 3 && about.every(Boolean), 'its light on you');
    assert.equal(whole.length, 3, 'its glow, its light, its core');
    for (const l of whole) {
      assert.ok(l.start < 2 && l.stop < 1, `${at}: starts ${l.start.toFixed(1)} off the mouth, ends ${l.stop.toFixed(1)} off you`);
      assert.ok(l.wide < 3.2, `${at}: ${l.wide.toFixed(1)} wide at you: your eye is not in it`); // it stands 3.2 over your ship, 11 behind (camera.js CHASE)
      assert.ok(l.share >= 0.35, `${at}: ${l.share.toFixed(2)} of it left at your seat`);
    }
  }
});

test('killed by your own shot as she holds you and her scrap flies, she is drawn on to her end in nine pieces, and nothing of her fight is left', () => {
  const { sim, scene, boss, on, events, plates, lines } = held();
  assert.ok(plates().visible && lines() > 30 && tractorWarning(sim) !== '');
  Object.assign(boss.dmg, { hull: 1 });
  boss.phase = 4;
  if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  const inHer = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(boss.flight.quaternion);
  sim.projectiles.spawn({ pos: inHer(180, 250, 150).add(boss.flight.position), vel: inHer(0, -700, 0), damage: 1e5, owner: 'player', life: 1, radius: 2 }); // onto the roof of a block
  on(0.6, () => !boss.alive);
  assert.ok(!boss.alive && sim.boss === null, 'your shot killed her');
  on(DT);
  assert.equal(beamOn(sim.boss, sim.player), null);
  assert.equal(tractorWarning(sim), '');
  assert.equal(lines(), 0, 'no beam, no ice');
  events.length = 0;
  on(1.4);
  assert.ok(!plates().visible, 'her last plates burn out');
  const pieces = [];
  on(FALLS + 1);
  scene.traverse((o) => { if (o.name === 'barge piece') pieces.push(o.position.clone()); });
  assert.equal(pieces.length, 9, 'bow, middle and stern of each block and of what is between');
  assert.ok(pieces.every((p) => p.toArray().every(Number.isFinite)));
  assert.ok(!events.some((e) => e.type === 'barge'), 'nor a word of hers after');
});

const WAVES = ['barge plates', 'barge drums', 'barge fires'];
/** She in the middle of her line, her fire drums or her broadside, drawn: `m` of bargelinekit.js, `on` that draws it too, and what of hers shows. */
function amid(what) {
  const m = meet(what === 'broadside' ? V(420, -20, 0) : V(0, 60, 800), { stage: 3, wants: [what === 'broadside' ? what : 'line'] });
  const scene = new THREE.Group(), actors = createActors(m.sim, scene);
  const on = (seconds, done) => onFor(m, seconds, () => { actors.sync(DT, 1, m.sim.time); actors.draw(DT, camera, 800); return done?.() ?? false; }, { each: () => actors.beforeStep() });
  if (what === 'broadside') assert.ok(on(15, () => m.ai.broadside.next > 20));
  else {
    assert.ok(on(25, () => m.ai.line.mode === 'stands'));
    m.ai.fuel.wait = 0;
    assert.ok(on(15, () => m.ai.fuel.out.length === FIRE_DRUMS.each && m.ai.fuel.out[2].wide > 20 && m.ai.line.mode === 'stands'), 'both at once');
  }
  return { ...m, m, on, actors, scene, shows: () => [...WAVES, 'barge light'].filter((name) => { const o = scene.getObjectByName(name); return o?.visible && (o.count ?? o.geometry.instanceCount) > 0; }) };
}
/** Your own shot, the last she takes. */
function fells({ sim, boss, on }) {
  boss.dmg.hull = 1;
  boss.phase = 4;
  if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  const inHer = (x, y, z) => V(x, y, z).applyQuaternion(boss.flight.quaternion);
  sim.projectiles.spawn({ pos: inHer(180, 250, 150).add(boss.flight.position), vel: inHer(0, -700, 0), damage: 1e5, owner: 'player', life: 1, radius: 2 });
  assert.ok(on(0.6, () => !boss.alive) && sim.boss === null, 'your shot killed her');
}

test('killed as her line stands and her fire drums burn: the drums go with her at once, her line goes dark and bursts, and none of it is drawn or burns over the store', () => {
  const it = amid('line'), { sim, m, on, shows, scene } = it, ships = [...it.ai.line.ships];
  assert.deepEqual(shows().slice(0, 3), WAVES);
  fells(it);
  let mines = 0;
  sim.ordnance.forEachActive((o) => { if (o.fuel) mines++; });
  assert.equal(mines, 0, 'not one drum');
  const plates = scene.getObjectByName('barge plates'), first = () => { const at = new THREE.Matrix4(); plates.getMatrixAt(plates.count - 1, at); return V().setFromMatrixPosition(at); };
  it.ai.line.dropped.push({ pos: V(0, 500, 0), vel: V(0, -26, 0), turn: new THREE.Quaternion(), t: 0, salt: 3, broke: false });
  on(DT);
  const fell = first();
  on(0.5);
  assert.ok(first().y < fell.y - 10, 'a plate in the air falls on');
  m.at = null;
  sim.player.flight.position.copy(it.ai.fuel.out[0].pos); // where one burned
  m.hurt = 0;
  m.events.length = 0;
  on(1);
  assert.ok(!shows().includes('barge fires') && !shows().includes('barge drums'), `${shows()}`);
  assert.ok(ships.every((s) => !s.riot?.fires || !s.alive || s.disarmed), 'those of her line fire no more');
  assert.ok(on(12, () => ships.every((s) => !s.alive)), 'and burst, one after another');
  on(1.5);
  assert.deepEqual(shows(), []);
  assert.equal(m.hurt, 0);
  assert.equal(m.events.length, 0, 'nor a word');
});

test('killed in the middle of her broadside: not another window fires, and none stays lit', () => {
  const it = amid('broadside'), { sim, m, on, shows } = it;
  assert.ok(shows().includes('barge light'));
  fells(it);
  const flying = bolts(sim).length;
  m.events.length = 0;
  on(DT);
  assert.ok(bolts(sim).length <= flying);
  assert.ok(!shows().includes('barge light'), 'dark');
  on(3);
  assert.equal(said(m, 'window').length, 0);
  assert.equal(bolts(sim).length, 0, 'what was in the air has flown out');
});

test('left behind with her line standing and her drums burning, all of it goes with the sector', () => {
  const { scene, actors } = amid('line'), left = [];
  actors.dispose();
  scene.traverse((o) => { if (/barge/.test(o.name)) left.push(o.name); });
  assert.deepEqual(left, []);
});

test('left behind while she holds you, everything she had drawn goes with the sector', () => {
  const { scene, actors } = held();
  actors.dispose();
  const left = [];
  scene.traverse((o) => { if (/barge|lines/.test(o.name)) left.push(o.name); });
  assert.deepEqual(left, []);
});

test('killed in her storm: she breaks up in turn, bow to stern, in the six pieces she has left; the storm lets go, hurts nobody and is out', () => {
  let actors = null;
  const scene = new THREE.Group(), m = meet(V(0, 900, 0), { stage: 4, before: (its) => { actors = createActors(its, scene); } }), { sim, boss } = m, f = sim.player.flight, quiet = controls(sim), booms = [];
  const drawn = (seconds, done) => {
    for (let t = 0; t < seconds; t += DT) {
      actors.beforeStep();
      if (m.at) f.position.copy(boss.flight.position).add(m.at);
      f.velocity.set(0, 0, 0);
      const was = sim.player.dmg.hull;
      sim.step(DT, quiet);
      m.hurt += was - sim.player.dmg.hull;
      booms.push(...actors.sync(DT, 1, sim.time).filter((e) => e.type === 'explode'));
      actors.draw(DT, camera, 800);
      if (done?.()) return true;
    }
    return false;
  };
  const seen = (name) => { let n = 0; scene.traverse((o) => { if (o.name === name && o.visible) n++; }); return n; };
  assert.ok(drawn(5, () => boss.ai.block.mode === 'loose'));
  drawn(1);
  assert.equal(seen('barge piece'), 1, 'the block on its way');
  assert.ok(drawn(8, () => boss.ai.storm.mode === 'turns'));
  assert.equal(seen('barge piece'), 0);
  assert.equal(seen('barge storm 0') + seen('barge storm 1') + seen('barge storm 2'), 3);
  const { side } = boss.ai.block, inHer = (x, y, z) => V(x, y, z).applyQuaternion(boss.flight.quaternion);
  boss.dmg.hull = 1;
  if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  sim.projectiles.spawn({ pos: inHer(-side * 180, 250, 100).add(boss.flight.position), vel: inHer(0, -700, 0), damage: 1e5, owner: 'player', life: 1, radius: 2 });
  assert.ok(drawn(0.6, () => !boss.alive));
  const turn = boss.flight.quaternion.clone().invert(), at = boss.flight.position.clone(), z = (e) => e.pos.clone().sub(at).applyQuaternion(turn).z;
  booms.length = 0;
  m.at = null;
  sim.player.flight.position.copy(inHer(0, 440, 0).add(boss.flight.position)); // where it swirled
  m.hurt = 0;
  /** How far each piece has gone from where it was at the first break, bow, middle and stern. */
  const places = () => { const its = []; scene.traverse((o) => { if (o.name === 'barge piece' && o.visible) its.push(o.position.clone()); }); return its; };
  drawn(0.55);
  assert.equal(seen('barge piece'), 0, 'whole as the first blasts run over her bow');
  drawn(0.1);
  const were = places(), still = (now, a, b) => now[a].clone().sub(were[a]).distanceTo(now[b].clone().sub(were[b])); // (she keeps some way on)
  assert.equal(were.length, 6);
  const sections = [0, 1, 2].map((n) => were.map((p, i) => [p.clone().sub(at).applyQuaternion(turn).z, i]).sort((a, b) => a[0] - b[0]).slice(2 * n, 2 * n + 2).map(([, i]) => i));
  drawn(0.8);
  let now = places();
  assert.ok(sections[0].every((i) => still(now, i, sections[2][0]) > 8), 'her bow is away');
  assert.ok(sections[1].every((i) => still(now, i, sections[2][0]) < 0.5), 'her middle still holds to her stern');
  drawn(1);
  now = places();
  assert.ok(sections[1].every((i) => still(now, i, sections[2][0]) > 5), 'then her middle');
  drawn(FALLS + 0.2 - 2.45);
  const along = booms.filter((e) => e.id === boss.id || e.id === -1).map(z), third = Math.floor(along.length / 3), mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(along.length >= 6 && mean(along.slice(0, third)) < mean(along.slice(-third)) - 250, `${along.map(Math.round)}`);
  drawn(3.5);
  assert.equal(seen('barge storm 0') + seen('barge storm 1') + seen('barge storm 2'), 0);
  assert.equal(m.hurt, 0);
});

test('killed in the very step her block goes, she still falls in the six pieces she has left', () => {
  let actors = null;
  const scene = new THREE.Group(), { sim, boss } = meet(V(0, 900, 0), { stage: 4, before: (its) => { actors = createActors(its, scene); } }), quiet = controls(sim);
  const frame = () => { actors.sync(DT, 1, sim.time); actors.draw(DT, camera, 800); };
  for (let t = 0; t < 6 && boss.plan.shed === undefined; t += DT) { actors.beforeStep(); sim.step(DT, quiet); if (boss.plan.shed === undefined) frame(); }
  assert.ok(boss.plan.shed !== undefined);
  boss.dmg.hull = 1;
  if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  for (let i = 0; i < 40 && boss.alive; i++) { // (no frame is drawn till she is down)
    sim.projectiles.spawn({ pos: V(-boss.ai.block.side * 180, 250, 100).applyQuaternion(boss.flight.quaternion).add(boss.flight.position), vel: V(0, -900, 0).applyQuaternion(boss.flight.quaternion), damage: 1e5, owner: 'player', life: 1, radius: 2 });
    actors.beforeStep();
    sim.step(DT, quiet);
  }
  assert.ok(!boss.alive);
  for (let t = 0; t < FALLS + 0.3; t += DT) { frame(); actors.beforeStep(); sim.step(DT, quiet); }
  let pieces = 0;
  scene.traverse((o) => { if (o.name === 'barge piece' && o.visible) pieces++; });
  assert.equal(pieces, 6);
});

test('killed while her block still flies off, it comes apart behind its last blasts as it would have, and none goes off where it was', () => {
  for (const [side, after] of [[1, 0.2], [-1, 1.2]]) {
    const { sim, boss } = meet(V(0, 900, 0), { stage: 4, before: (its) => its }), quiet = controls(sim), { block } = boss.ai, booms = [];
    block.side = side;
    const run = (seconds, until = () => false) => { for (let t = 0; t < seconds && !until(); t += DT) { sim.step(DT, quiet); for (const e of sim.drainEvents()) if (e.type === 'explode' && e.role === 'barge' && !boss.alive) booms.push({ ...e, t: sim.time - block.since }); } };
    run(6, () => block.mode === 'loose' && sim.time - block.since >= after);
    boss.dmg.hull = 1;
    if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
    for (let i = 0; i < 40 && boss.alive; i++) {
      sim.projectiles.spawn({ pos: V(-side * 25.7, 35.7, 14.3).multiplyScalar(UNIT).applyQuaternion(boss.flight.quaternion).add(boss.flight.position), vel: V(0, -900, 0).applyQuaternion(boss.flight.quaternion), damage: 1e5, owner: 'player', life: 1, radius: 2 });
      run(DT);
    }
    assert.ok(!boss.alive && sim.time - block.since < BREAKS.parts - BREAKS.runs, 'she is down before its first');
    run(FALLS + 0.3);
    const its = booms.filter((e) => e.size === 3.7 * UNIT && blockPose(block, e.t, V(), new THREE.Quaternion()).distanceTo(e.pos) < 60 * UNIT + 1);
    assert.equal(its.length, BREAKS.bursts, `side ${side}`);
  }
});
