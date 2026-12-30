// The prison barge's rocket drums (sim/bargerockets.js): each rocket out of the tube it lay in, clear of her; the drum that empties and
// fills; what brings a rocket down or throws it off; the corkscrew, its middle, its wall and wide of it; and whom they go for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DRUM, DRUMS, RADII, ROCKET, SOLIDS, UNIT } from '../src/gen/warships/bargelayout.js';
import { clearLine, mouthOf } from '../src/sim/bargebeam.js';
import { CORKSCREW, ROCKETS } from '../src/sim/bargerockets.js';
import { warned } from '../src/sim/bossquarry.js';
import { barrel } from '../src/sim/pivots.js';
import { messageFor } from '../src/ui/messages.js';
import { DRUM_TRAIL, FLAME, rocketGeometry } from '../src/render/bargerocket.js';
import { flyBoss } from './bossquarrykit.js';
import { DT, arena, controls } from './simkit.js';

const V = (...p) => new Vector3(...p);
/** She at rest in the middle, you `at`; only her drums at work, the first `wait` seconds from now. */
function meet(at = V(560, 160, 120), { wait = 0.1, stage = 1, loadout = {}, still = true } = {}) {
  const sim = arena(loadout, {}, 3);
  sim.player.flight.position.copy(at);
  const boss = sim.spawnBoss(V(), 'barge');
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
  sim.invincible = false;
  sim.player.flight.throttle = 0;
  Object.assign(sim.player.dmg, { shield: 0, shieldMax: 0 });
  boss.ai.turnIn.wait = boss.ai.scrap.wait = boss.ai.grip.wait = boss.ai.waves.wait = 1e9;
  boss.ai.rockets.wait = wait;
  boss.ai.rockets.winds = stage >= CORKSCREW.from ? 0 : 1e9;
  boss.phase = stage;
  if (stage > 1) boss.dmg.hull = boss.dmg.hullMax * (1 - (stage - 1) / 4 - 0.01);
  const m = { sim, boss, r: boss.ai.rockets, drums: boss.parts.filter((p) => p.role === 'rocketdrum'), events: [], onHer: 0, at: at.clone(), still };
  return m;
}
/** On for `seconds` or till `done`; you stand where you are put unless `keys` fly you. */
function on(m, seconds, done = () => false, { keys = {}, each = () => {} } = {}) {
  for (let t = 0; t < seconds; t += DT) {
    each(t);
    if (m.still) { // (put along, you fly as fast as you are put)
      const { position, velocity } = m.sim.player.flight;
      velocity.copy(m.at).sub(m.was ?? m.at).divideScalar(DT);
      position.copy(m.was = m.at.clone());
    }
    m.sim.step(DT, controls(m.sim, keys));
    const all = m.sim.drainEvents();
    m.events.push(...all.filter((e) => e.type === 'barge'));
    m.onHer += all.filter((e) => e.type === 'ordnanceHit' && e.targetId === null && e.salvo).length; // (bargeIo.gone's)
    if (done()) return true;
  }
  return false;
}
const hers = (m) => { const list = []; m.sim.ordnance.forEachActive((o) => { if (o.source === m.boss.id && o.kind === 'missile') list.push(o); }); return list; };
const drumOf = (m) => m.drums.indexOf(m.r.part);

test('a drum sends its eight one after another, each from the tube it lay in and out of the mouth, and is seen empty', () => {
  const m = meet();
  const left = [], seen = new Set();
  let drum = null;
  assert.ok(on(m, 20, () => drum && drum.ai.left === 0, { each: () => {
    drum ??= m.r.part;
    if (drum) left.push(drum.ai.left);
  } }), 'it empties');
  assert.deepEqual([...new Set(left)], [8, 7, 6, 5, 4, 3, 2, 1]);
  assert.equal(m.events.filter((e) => e.what === 'rocket').length, 8);
  const one = meet(), from = V(), way = V();
  on(one, 9, () => {
    for (const o of hers(one)) {
      if (seen.has(o.serial * 1000 + o.index)) continue;
      seen.add(o.serial * 1000 + o.index);
      const p = one.r.part;
      barrel(p, 0, way);
      mouthOf(p, from).addScaledVector(way, -(DRUM.rests - DRUM.mouth[2]) * DRUM.s * UNIT);
      assert.ok(o.pos.distanceTo(from) < 8, `${o.pos.distanceTo(from).toFixed(1)} off its tube`);
      assert.ok(o.vel.clone().normalize().angleTo(way) < 0.2, 'and out along it');
    }
    return seen.size === 5;
  });
  assert.equal(seen.size, 5);
});

test('an empty drum fills again tube by tube in nine seconds, and fires again; the others have their turn between', () => {
  const m = meet();
  let drum = null;
  m.sim.invincible = true;
  assert.ok(on(m, 20, () => (drum ??= m.r.part) && drum.ai.left === 0));
  const counts = new Set();
  let t = 0;
  assert.ok(on(m, 12, () => drum.ai.left === 8, { each: () => { t += DT; counts.add(drum.ai.left); } }));
  assert.ok(Math.abs(t - ROCKETS.refill) < 0.1, `${t.toFixed(2)} s`);
  assert.equal(counts.size, 8);
  const fired = new Set();
  on(m, 60, () => false, { each: () => { if (m.r.part) fired.add(drumOf(m)); } });
  assert.ok(fired.size >= 2, `drums ${[...fired]}`);
});

test('all round her, no rocket passes through any of her, and most places are fired at', () => {
  const places = [[0, 60, -700], [450, 60, -300], [-450, 60, -300], [600, 0, 100], [-600, 0, 100], [0, 60, 750], [0, 500, 0], [0, -500, 0], [420, -300, 200], [-420, -300, 200], [300, 330, -200], [0, -330, -420], [380, -30, 0], [0, 900, 100], [-300, -250, -500]];
  const blind = [], lost = [0, 0]; // rockets that went off on her, and all of them
  for (const place of places) for (const stage of [1, 3]) {
    const m = meet(V(...place), { stage, wait: 0.2 }), aside = new Vector3();
    m.sim.invincible = true;
    let n = 0;
    on(m, 26, () => false, { each: (t) => { // you go up and down a little, so they turn as they come
      m.at.copy(V(...place)).applyQuaternion(m.boss.flight.quaternion).add(m.boss.flight.position).add(aside.set(0, 60 * Math.sin(t * 1.7), 0));
      for (const o of hers(m)) {
        n++;
        if (o.prev.distanceTo(o.pos) > 1e-6) assert.ok(clearLine(m.boss, o.pos, o.pos.clone().addScaledVector(o.vel, 1e-4), 0, 0) || m.drums.some((p) => p.flight.position.distanceTo(o.pos) < 110), `${place}: one inside her at ${o.pos.toArray().map(Math.round)}`);
      }
    } });
    if (!n) blind.push([...place, stage]);
    lost[0] += m.onHer;
    lost[1] += m.events.filter((e) => e.what === 'rocket' || e.what === 'uncoils').length;
  }
  assert.ok(blind.every(([x, y, z]) => (x === 0 && z === 750) || (x === 380 && y === -30)), `only dead astern of her tower, and hard by her flank, does no drum see you: ${blind.join(' | ')}`);
  assert.ok(lost[1] > 200 && lost[0] <= 0.01 * lost[1], `${lost[0]} of ${lost[1]} went off on her own hull`);
});

test('a drum that cannot see you holds its fire: with her other drums gone, one on the roof fires at nobody right under her', () => {
  const m = meet(V(0, -420, 100));
  assert.ok(on(m, 14, () => m.r.part === m.drums[2] && m.drums[2].ai.left < 8), 'the hanging one covers what is under her');
  const alone = meet(V(0, -420, 100));
  alone.drums[2].alive = false;
  on(alone, 14);
  assert.equal(alone.events.filter((e) => e.what === 'rocket').length, 0);
});

test('a rocket is shot down by one bolt, and does no harm then', () => {
  const m = meet(V(620, 200, 0)), hull = m.sim.player.dmg.hull;
  const shot = new Set();
  on(m, 24, () => false, { each: () => {
    for (const o of hers(m)) {
      const key = o.serial * 1000 + o.index;
      if (shot.has(key) || o.pos.distanceTo(m.at) > 260) continue;
      shot.add(key);
      const way = o.pos.clone().sub(m.at).normalize();
      m.sim.projectiles.spawn({ pos: o.pos.clone().addScaledVector(way, -14), vel: way.multiplyScalar(900), damage: 1, owner: 'player', life: 0.2, radius: 1 });
    }
  } });
  assert.ok(m.events.filter((e) => e.what === 'rocket').length >= 8);
  assert.equal(m.sim.player.dmg.hull, hull);
  const hit = meet(V(620, 200, 0)); // …and left alone they hurt
  assert.ok(on(hit, 14, () => hit.sim.player.dmg.hull < hull));
});

test('a drum broken fires no more, mid-salvo too; the others go on; with all three gone there are no more rockets', () => {
  const m = meet();
  assert.ok(on(m, 12, () => m.r.part && m.r.part.ai.left === 5));
  const drum = m.r.part;
  drum.alive = false;
  on(m, 2 * DT);
  let more = 0;
  on(m, 30, () => false, { each: () => { if (m.r.part === drum) more++; } });
  assert.equal(more, 0);
  assert.equal(drum.ai.left, 5);
  assert.ok(m.events.filter((e) => e.what === 'rocket').length > 4);
  for (const p of m.drums) p.alive = false;
  on(m, 8);
  m.events.length = 0;
  on(m, 25);
  assert.equal(m.events.length, 0);
});

test('cloaked, you are sent no more of them (what flies finds you still, as any missile does); a decoy draws those that come', () => {
  const m = meet(undefined, { loadout: { modules: [{ id: 'cloak', level: 5 }] } });
  assert.ok(on(m, 12, () => hers(m).length >= 3));
  on(m, 0.1, () => false, { keys: { modules: [true, false] } });
  assert.ok(m.sim.player.unseen, 'you are cloaked');
  const sent = () => m.events.filter((e) => e.what === 'rocket').length, n = sent();
  on(m, 1.5);
  assert.ok(m.sim.player.unseen);
  assert.equal(sent(), n);
  const d = meet();
  d.sim.player.consumables = [{ id: 'decoy', count: 1 }];
  assert.ok(on(d, 12, () => hers(d).some((o) => o.pos.distanceTo(d.at) < 200)));
  on(d, 0.05, () => false, { keys: { useConsumable: true } });
  assert.ok(d.sim.decoy, 'a decoy out');
  assert.ok(on(d, 2, () => hers(d).some((o) => o.target === d.sim.decoy)), 'one goes for it');
});

test('stunned mid-salvo a drum stops, and has another turn later; an EMP clears the air; as she goes down what flies loses you', () => {
  const m = meet();
  m.sim.invincible = true;
  assert.ok(on(m, 12, () => m.r.part?.ai.left === 5));
  const drum = m.r.part;
  drum.stun = 2;
  on(m, 2 * DT);
  assert.notEqual(m.r.part, drum);
  assert.ok(on(m, 60, () => m.r.part === drum), 'it comes round again');
  const e = meet(undefined, { loadout: { secondaries: [{ id: 'emp', level: 5 }] } });
  assert.ok(on(e, 14, () => hers(e).some((o) => o.pos.distanceTo(e.at) < 60)));
  const before = hers(e).length;
  on(e, 0.1, () => false, { keys: { secondary: true } });
  on(e, 0.1);
  assert.ok(hers(e).length < before && e.sim.player.dmg.hull === e.sim.player.dmg.hullMax, `${before} then ${hers(e).length}`);
  const d = meet();
  assert.ok(on(d, 12, () => hers(d).length >= 3));
  d.boss.phase = 4;
  d.boss.dmg.hull = 1;
  d.sim.projectiles.spawn({ pos: V(180, 200, 120).applyQuaternion(d.boss.flight.quaternion).add(d.boss.flight.position), vel: V(0, -700, 0).applyQuaternion(d.boss.flight.quaternion), damage: 1e4, owner: 'player', life: 1, radius: 2 });
  assert.ok(on(d, 1, () => !d.boss.alive), 'she is down');
  assert.ok(hers(d).length > 0 && hers(d).every((o) => o.target === null));
});

/** You at `off` from the line of a corkscrew aimed at one who stands at `at`, once it is laid: what it took off you. */
function wound(off, at = V(640, 260, 0)) {
  const m = meet(at, { stage: 3 }), { sim, r } = m, hull = sim.player.dmg.hull;
  assert.ok(on(m, 20, () => r.screw.mode === 'laid'), 'one is laid');
  const { from, dir } = r.screw, along = V().copy(m.at).sub(from).dot(dir), side = V(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
  m.at.copy(from).addScaledVector(dir, along).addScaledVector(side, off);
  assert.ok(on(m, 3, () => hers(m).length === 8), 'eight of them, all at once');
  on(m, 2 * DT);
  r.wait = 1e9;
  on(m, 9, () => hers(m).length === 0);
  assert.equal(hers(m).length, 0, 'they burn out');
  return { m, took: hull - sim.player.dmg.hull };
}
test('the corkscrew: its middle is safe, and wide of it; its wall is not, wherever in it you are', () => {
  assert.equal(wound(0).took, 0, 'the middle');
  assert.equal(wound(CORKSCREW.round * 0.45).took, 0, 'near the middle');
  assert.equal(wound(CORKSCREW.round * 1.7).took, 0, 'wide of it');
  for (const at of [V(640, 260, 0), V(500, 300, -300), V(-600, 200, 200), V(300, -400, 0), V(640, 260, 40)]) assert.ok(wound(CORKSCREW.round, at).took > 0, `its wall, at ${at.toArray()}`);
});

test('it is told of before it comes, in the comms alone; it begins on nobody she holds, and not before her third stage', () => {
  const { m } = wound(0), { sim, boss } = m, ev = m.events.find((e) => e.what === 'spins');
  assert.ok(ev && m.events.findIndex((e) => e.what === 'spins') < m.events.findIndex((e) => e.what === 'uncoils'));
  const said = messageFor(ev, sim);
  assert.match(said.news.text, /MIDDLE/);
  assert.equal(said.centre, undefined);
  const early = meet(undefined, { stage: 2 });
  early.r.winds = 0;
  on(early, 25);
  assert.equal(early.events.filter((e) => e.what === 'spins').length, 0);
  const held = meet(V(560, 260, 120), { stage: 3 });
  Object.assign(held.boss.ai.grip, { mode: 'holds', held: held.sim.player, who: held.sim.player });
  on(held, 0.05);
  assert.equal(held.r.screw.mode, 'rest');
  assert.equal(boss.alive, true);
});

test('the drum spins right round as they go, and no other corkscrew begins while one flies', () => {
  const m = meet(V(640, 260, 0), { stage: 3 }), turns = [];
  m.sim.invincible = true;
  assert.ok(on(m, 20, () => m.r.screw.mode === 'flies'));
  const drum = m.r.part;
  assert.ok(Math.abs(drum.ai.turned) < 0.5, `${drum.ai.turned}: its first tube is at the guide`);
  let was = drum.ai.turned;
  const off = meet(V(640, 260, 0), { stage: 3 });
  assert.ok(on(off, 20, () => off.r.screw.mode === 'laid'));
  const stunned = off.r.part;
  on(off, 0.4);
  stunned.stun = 0.1;
  on(off, 1.2);
  assert.ok(Math.abs(stunned.ai.turned) < 0.01, `called off, it is soon back: ${stunned.ai.turned}`);
  on(m, 0.72, () => false, { each: () => { turns.push(drum.ai.turned - was); was = drum.ai.turned; } });
  assert.ok(Math.max(...turns) < 0.4 && turns.filter((t) => t > 0).length > 16, `${turns.map((t) => t.toFixed(2))}`);
  on(m, 4, () => m.r.screw.mode === 'rest', { each: () => { m.r.wait = m.r.winds = 0; assert.notEqual(m.r.screw.mode, 'spins'); } });
});

test('shot at as it comes, the corkscrew has a hole in it to go through', () => {
  const m = meet(V(640, 260, 0), { stage: 3 }), hull = m.sim.player.dmg.hull;
  assert.ok(on(m, 20, () => m.r.screw.mode === 'laid'));
  const { from, dir } = m.r.screw, along = V().copy(m.at).sub(from).dot(dir), side = V(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
  m.at.copy(from).addScaledVector(dir, along).addScaledVector(side, CORKSCREW.round);
  on(m, 3, () => hers(m).length === 8);
  on(m, 2 * DT);
  m.r.wait = 1e9;
  for (const o of hers(m)) m.sim.projectiles.spawn({ pos: o.pos.clone().addScaledVector(dir, 20), vel: dir.clone().multiplyScalar(-600), damage: 1, owner: 'player', life: 0.2, radius: 2 });
  on(m, 8);
  assert.equal(m.sim.player.dmg.hull, hull);
});

test('they go for your squadmates too, who see it is for them; and it is said whose it is', () => {
  let at = 0, seen = 0, said = 0, yours = 0;
  for (const seed of [1, 2]) flyBoss({ boss: 'barge', number: 8, wing: 3, mates: 3, seed, seconds: 90, hands: () => (sim) => controls(sim, { throttle: 0 }), watch(sim, events) {
    const { who } = sim.boss.ai.rockets;
    if (who === sim.player) yours++;
    else if (who) { at++; if (warned(sim.boss, who, sim.time)) seen++; }
    for (const e of events) if (e.type === 'barge' && e.what === 'opens' && e.mate && /^ROCKETS ON /.test(messageFor(e, sim)?.news.text)) said++;
  } });
  assert.ok(at > 0 && yours > 0, `${at} steps at a wingman, ${yours} at you`);
  assert.ok(seen > at * 0.95, `${seen} of ${at}`);
  assert.ok(said > 0);
});

test('a rocket in flight is the one that lay in the tube: as long, every face of it outward, its nose before the point the sim has it by', () => {
  const g = rocketGeometry(), p = g.attributes.position, box = g.computeBoundingBox() ?? g.boundingBox, long = 7.95 * DRUM.s * UNIT;
  assert.ok(Math.abs(box.max.z - box.min.z - long) < 0.15 * long, `${box.max.z - box.min.z}`);
  assert.ok(box.max.z > 0 && box.max.z < 0.3 * long);
  let out = 0, n = 0;
  const a = V(), b = V(), c = V();
  for (let i = 0; i < (ROCKET.length - 3) * 12 * 6; i += 3) { // the round of it, looked at from its middle line
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, i + k));
    const mid = a.clone().add(b).add(c).divideScalar(3), way = b.clone().sub(a).cross(c.clone().sub(a));
    if (way.length() < 1e-6 || Math.abs(way.normalize().dot(V(mid.x, mid.y, 0).normalize())) < 0.3) continue; // its ends
    n++;
    if (way.dot(V(mid.x, mid.y, 0)) > 0) out++;
  }
  assert.ok(n > 100 && out === n, `${out} of ${n}`);
});

test('her drums are a turret on her deck, sized by one number, and what leaves them is plainly smaller than the tube: body, fins, flame and smoke', () => {
  assert.ok(Math.abs(DRUM.s - 0.9 * 0.65) < 1e-9, `${DRUM.s}`);
  assert.ok(Math.abs(RADII.rocketdrum - 9.4 * DRUM.s * UNIT) < 1e-9);
  const rings = SOLIDS.filter((b) => DRUMS.some(({ at }) => Math.abs(b.center[0] - at[0] * UNIT) < 1e-9 && Math.abs(b.center[2] - at[2] * UNIT) < 1e-9));
  assert.ok(rings.length === 3 && rings.every((b) => Math.abs(b.half[0] - 8.7 * DRUM.s * UNIT) < 1e-9), 'their rings');
  const bore = 1.62 * DRUM.s * UNIT, g = rocketGeometry(), p = g.attributes.position;
  let wide = 0;
  for (let i = 0; i < p.count; i++) wide = Math.max(wide, Math.hypot(p.getX(i), p.getY(i)));
  assert.ok(wide <= bore, `fins to ${wide}, bore ${bore}`);
  assert.ok(Math.max(...ROCKET.map(([, r]) => r)) <= 0.55 * 1.62);
  assert.ok(FLAME < 2 * bore, 'its flame and the flash at the mouth');
  assert.ok(2 * 1.8 * DRUM_TRAIL < bore, 'its smoke at its widest'); // ribbons.js: half as wide at its tail as 1.8 of an Arsenal's
});

test('small as it is, a drum is shot off by bolts, a rail and a beam alike', () => {
  for (const primary of ['pulse', 'rail', 'beam']) {
    const m = meet(V(380, 270, -340), { wait: 1e9, loadout: { primary: { id: primary, level: 1 } } }), drum = m.drums[0], aim = V();
    const keys = { fire: true, get aimDir() { return aim.copy(drum.flight.position).sub(m.sim.player.flight.position).normalize(); } };
    m.sim.player.flight.quaternion.setFromUnitVectors(V(0, 0, -1), keys.aimDir);
    assert.ok(on(m, 60, () => !drum.alive, { keys }), `${primary}: ${drum.dmg.hull} of ${drum.dmg.hullMax} left`);
  }
});
