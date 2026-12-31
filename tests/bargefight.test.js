// The prison barge's fight (sim/bargefight.js): her holding beam from its line to the ways out of it, whom it goes for, what losing her
// emitter or a bank of her scrap guns stops, her scrap, and that no run deals her yet. Her lines of fire: bargeline.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BANKS, REACHES, UNIT } from '../src/gen/warships/bargelayout.js';
import { HOLD_BEAM, SCRAP, TURNS_IN, beamOn, emitterOf, meets } from '../src/sim/bargefight.js';
import { shipGap } from '../src/sim/boss.js';
import { warned } from '../src/sim/bossquarry.js';
import { DEBUG_ROWS } from '../src/input/debugkeys.js';
import { BOSS_DRAW, bossPool } from '../src/sim/run.js';
import { tractorWarning } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls, landed } from './simkit.js';
import { flyBoss } from './bossquarrykit.js';

const V = (...p) => new Vector3(...p), DEG = Math.PI / 180;
/** She at rest in the middle, you `at`; nothing of hers comes but what a test lets. */
function meet(at = V(560, 160, 120)) {
  const sim = arena({}, {}, 3);
  sim.player.flight.position.copy(at);
  const boss = sim.spawnBoss(V(), 'barge');
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
  sim.invincible = false;
  sim.player.flight.throttle = 0;
  boss.ai.turnIn.wait = boss.ai.scrap.wait = boss.ai.grip.wait = boss.ai.rockets.wait = 1e9;
  return { sim, boss, grip: boss.ai.grip, events: [] };
}
/** On for `seconds` or till `done`, with `keys` held and `each` before every step: whether it was. */
function on(m, seconds, done = () => false, keys = {}, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    each();
    m.sim.step(DT, controls(m.sim, keys));
    m.events.push(...m.sim.drainEvents().filter((e) => e.type === 'barge'));
    if (done()) return true;
  }
  return false;
}
const still = (m) => () => m.sim.player.flight.velocity.set(0, 0, 0);
/** You held, from `at`. */
function held(at) {
  const m = meet(at);
  m.grip.wait = HOLD_BEAM.tell;
  assert.ok(on(m, 9, () => m.grip.held === m.sim.player, {}, still(m)), 'it holds you');
  return m;
}
const last = (m, what) => m.events.filter((e) => e.what === what).at(-1);

test('its line finds you, then stands still for half a second, then holds you; you stay where you are, and can turn; it lets go by itself', () => {
  const m = held(), { sim } = m, f = sim.player.flight, at = f.position.clone(), looked = f.quaternion.clone(), hull = sim.player.dmg.hull;
  assert.deepEqual(m.events.map((e) => e.what), ['finds', 'stands', 'held']);
  assert.match(tractorWarning(sim), /^HELD/);
  on(m, 1, undefined, { throttle: 1, aimDir: V(1, 0, 0).applyQuaternion(looked) });
  assert.ok(f.position.distanceTo(at) < 2, `${f.position.distanceTo(at).toFixed(2)}`);
  assert.ok(f.quaternion.angleTo(looked) > 0.5, 'it turns');
  assert.ok(on(m, HOLD_BEAM.hold, () => !m.grip.held));
  assert.equal(last(m, 'free').why, 'time');
  assert.equal(sim.player.dmg.hull, hull, 'it hurts nobody by itself');
  assert.equal(tractorWarning(sim), '');
});

test('there are many ways out: off its line as it stands, a boost, a hard hit on the emitter, a rock between, her own hull between', () => {
  const aside = meet(); // off it
  aside.grip.wait = HOLD_BEAM.tell;
  assert.ok(on(aside, 9, () => aside.grip.mode === 'stands', {}, still(aside)));
  on(aside, 1, () => aside.grip.mode === 'rest', {}, () => aside.sim.player.flight.velocity.set(0, 0, -120));
  assert.equal(last(aside, 'lost').why, 'miss');

  const boost = held(); // strained loose, sooner than it lets go
  assert.ok(on(boost, HOLD_BEAM.strain + 0.3, () => !boost.grip.held, { boost: true }));
  assert.equal(last(boost, 'free').why, 'strain');

  const shot = held(), part = emitterOf(shot.boss);
  part.dmg.hull -= HOLD_BEAM.breaks * part.dmg.hullMax + 0.1; // hit, by you or by a mate
  on(shot, DT);
  assert.equal(last(shot, 'free').why, 'hurt');

  const rock = held(), { from, to } = rock.grip;
  const [stone] = rock.sim.asteroids;
  stone.pos.copy(from).lerp(to, 0.5);
  stone.radius = 25;
  rock.sim.obstacleGrid.insert(stone, stone.pos, stone.radius);
  on(rock, DT * 2);
  assert.equal(last(rock, 'free').why, 'between');

  const hull = held(); // she turns, or you were near her side: whatever brings herself between
  hull.boss.flight.quaternion.setFromAxisAngle(V(0, 0, 1), Math.PI / 2);
  on(hull, 0.5, () => !hull.grip.held);
  assert.ok(['hull', 'swung'].includes(last(hull, 'free')?.why), `${last(hull, 'free')?.why}, at ${hull.boss.ai.lean}`);
});

test('with her emitter shot off there are no more beams, and one that holds you goes out', () => {
  const m = held();
  emitterOf(m.boss).alive = false;
  on(m, DT);
  assert.equal(last(m, 'free').why, 'emitter');
  m.grip.wait = 0;
  assert.ok(!on(m, 20, () => m.grip.mode !== 'rest', {}, still(m)));
});

test('her scrap comes after a second of heat, at one off her bow: near it hurts badly, far off little, and a bank shot off is a third of it gone', () => {
  const blast = (far, lost = 0, serial = 0) => {
    const m = meet(V(0, -30, -far));
    m.boss.parts.filter((p) => p.role === 'scrapbank').slice(0, lost).forEach((p) => { p.alive = false; });
    Object.assign(m.boss.ai.scrap, { wait: 0, serial });
    const was = m.sim.player.dmg.hull + m.sim.player.dmg.shield;
    let pieces = 0, heat = 0;
    on(m, 5, () => { pieces = Math.max(pieces, m.boss.ai.scrap.blasts[0]?.pieces.length ?? 0); if (!pieces) heat += DT; m.boss.ai.scrap.wait = 1e9; return false; }, {}, still(m));
    return { pieces, heat, took: was - m.sim.player.dmg.hull - m.sim.player.dmg.shield };
  };
  const mean = (far) => [0, 1, 2, 3, 4, 5, 6, 7].reduce((sum, serial) => sum + blast(far, 0, serial).took / 8, 0), nigh = mean(500), off = mean(950);
  const near = blast(460), less = blast(460, 1);
  assert.equal(near.pieces, SCRAP.each * BANKS.length);
  assert.ok(Math.abs(near.heat - SCRAP.tell) < 0.1, `${near.heat}`);
  assert.equal(less.pieces, SCRAP.each * (BANKS.length - 1));
  assert.ok(nigh > 20 && nigh < 90, `near: ${nigh}`);
  assert.ok(off > 0 && off < nigh * 0.4, `far: ${off}, near: ${nigh}`);
  assert.equal(blast(460, 3).pieces, 0);
});

test('her scrap meets one who circles her: she turns her bow round to them, and fires for where they will be; far off her bow she holds it', () => {
  for (const [ring, speed, way] of [[500, 140, 1], [700, 100, -1]]) {
    const m = meet(V(0, 0, -ring)), { boss } = m, f = m.sim.player.flight, met = new Set(), fired = [], wide = [];
    m.sim.invincible = true;
    boss.ai.scrap.wait = SCRAP.first;
    boss.ai.turnIn.wait = TURNS_IN.first + 1; // (how many she gets off at one so near and so fast hangs on where they are as she begins: 1 to 3, over twelve starts)
    let a = 0;
    on(m, 120, () => {
      const { blasts } = boss.ai.scrap, bow = boss.flight.quaternion, middle = V(0, -4.6, -51).multiplyScalar(UNIT).applyQuaternion(bow).add(boss.flight.position);
      if (blasts.at(-1)?.t < DT * 1.5 && fired.at(-1)?.serial !== blasts.at(-1).serial) fired.push({ serial: blasts.at(-1).serial, middle, home: bow.clone().invert(), at: m.sim.time, met: false });
      for (const b of fired) if (!b.met && (m.sim.time - b.at) * 445 >= b.middle.distanceTo(f.position)) { // the plates have come to them: how far off her bow, as she fired, they are
        const off = f.position.clone().sub(b.middle).applyQuaternion(b.home);
        b.met = true;
        wide.push(Math.abs(Math.atan2(off.x, -off.z)) / DEG);
      }
      for (const { pieces } of blasts) for (const p of pieces) if (p.gone && p.at.distanceTo(f.position) < p.r + 14) met.add(p);
      return false;
    }, {}, () => {
      a += (way * speed * DT) / ring;
      f.position.set(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(ring).add(boss.flight.position);
      f.velocity.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(way * speed).add(boss.flight.velocity);
      f.quaternion.setFromUnitVectors(V(0, 0, -1), f.velocity.clone().normalize());
    });
    const blasts = m.events.filter((e) => e.what === 'scrap').length;
    assert.ok(blasts >= 3, `${ring} off: ${blasts} blasts in two minutes`);
    assert.ok(wide.toSorted((a, b) => a - b)[wide.length >> 1] < 6, `${ring} off: ${wide.map((w) => w.toFixed(1))} degrees off her bow`);
    assert.ok(met.size >= blasts, `${ring} off: ${met.size} plates met them in ${blasts} blasts`);
  }
  const late = meet(V(300, 0, -600));
  Object.assign(late.boss.ai.turnIn, { left: 0.2, blasts: 0 });
  Object.assign(late.boss.ai.scrap, { tell: SCRAP.tell, who: late.sim.player });
  on(late, SCRAP.tell - 0.1);
  assert.ok(late.boss.ai.turnIn.left > 0, 'she does not turn away while they glow');
  const m = meet(V(180, 0, -900));
  m.boss.ai.scrap.wait = 0;
  on(m, 1, () => false, {}, still(m));
  assert.equal(m.boss.ai.scrap.tell, 0);
});

test('she turns in only where she has room: not onto one parked too near for her length, nor by a body or the arena\'s edge, and she leaves one as it runs out', () => {
  const turnsIn = (at, seconds = 6, set = () => {}) => {
    const m = meet(at);
    m.sim.invincible = true;
    m.boss.ai.scrap.wait = 1;
    m.boss.ai.turnIn.wait = 0;
    set(m);
    let near = Infinity, turning = 0;
    on(m, seconds, () => { if (m.boss.ai.turnIn.left > 0) { turning += DT; near = Math.min(near, shipGap(m.boss, m.sim.player.flight.position, 1)); } return false; }, {}, still(m));
    return { ...m, turning, near };
  };
  const side = V(980, 0, 0);
  assert.ok(turnsIn(side).turning > 5, 'she has room');
  assert.equal(turnsIn(V(REACHES + 94, 0, 0)).turning, 0, 'parked by her: her prows would come round through them');
  const wall = (m) => m.sim.bodies.push({ pos: V(700, 0, -450), harm: 200, radius: 200 });
  assert.equal(turnsIn(side, 6, wall).turning, 0, 'a body where she would come round to');
  assert.equal(turnsIn(side, 6, (m) => { m.sim.plan.arena = m.boss.radius + TURNS_IN.clear + TURNS_IN.spare + 44; }).turning, 0, 'the edge');
  const long = turnsIn(V(0, 0, -860), 20, (m) => { m.boss.ai.scrap.wait = 4.9; }); // on her bow, all she does is come on: she breaks it off
  assert.ok(long.turning > 0 && long.near > 90, `${long.turning.toFixed(1)} s, as near as ${long.near.toFixed(0)}`);
  const m = turnsIn(side, 2);
  assert.ok(m.boss.ai.turnIn.left > 0);
  wall(m);
  assert.ok(on(m, 1, () => m.boss.ai.turnIn.left === 0, {}, still(m)), 'she leaves it');
  assert.equal(m.boss.ai.course.legs > 0, true, 'for a leg');
});

test('one she holds, or who has just stopped, does not end her turn onto them, near her as they are; one who stays there does', () => {
  const m = meet(V(620, 0, 0)), f = m.sim.player.flight;
  m.sim.invincible = true;
  m.boss.ai.scrap.wait = 4;
  m.boss.ai.turnIn.wait = 0;
  assert.ok(on(m, 1, () => m.boss.ai.turnIn.left > 0, {}, () => f.velocity.set(0, 0, -60)), 'she turns in on one who flies');
  m.boss.ai.scrap.wait = 1e9;
  assert.ok(!on(m, HOLD_BEAM.hold + 0.3, () => m.boss.ai.turnIn.left <= 0, {}, still(m)), 'and goes on as they are held');
  assert.ok(on(m, TURNS_IN.stands, () => m.boss.ai.turnIn.left <= 0, {}, still(m)), 'they stay there');
});

test('flown round at a cruise, 600 to 850 off her middle, wherever she comes in, she turns her bow in on you and fires', () => {
  const fired = [];
  for (const ring of [600, 700, 850]) for (const at of [V(0, 0, -ring), V(420, 300, -300), V(-250, -420, 350)]) for (const way of [1, -1]) {
    const sim = createSim({ seed: 1, environment: 'belt', bare: {} }), boss = landed(sim.spawnBoss(at.clone(), 'barge')), out = V();
    sim.invincible = true;
    let blasts = 0;
    for (let t = 0; t < 200; t += DT) {
      for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
      const far = out.copy(sim.player.flight.position).sub(boss.flight.position).length();
      out.divideScalar(far);
      sim.step(DT, controls(sim, { throttle: 1, aimDir: V(0.3, 1, 0.2).multiplyScalar(way).normalize().cross(out).normalize().addScaledVector(out, (ring - far) / 100).normalize() }));
      blasts += sim.drainEvents().filter((e) => e.type === 'barge' && e.what === 'scrap').length;
    }
    fired.push(blasts);
  }
  assert.ok(Math.min(...fired) >= 2 && fired.reduce((a, b) => a + b) / fired.length >= 3, `${fired} blasts in 200 s`);
});

/** Round and round her, `ring` off her middle. */
const round = (ring) => () => (sim) => {
  const off = sim.player.flight.position.clone().sub(sim.boss.flight.position), r = off.length();
  return controls(sim, { throttle: 1, aimDir: V(0.3, 1, 0.2).cross(off.divideScalar(r)).normalize().addScaledVector(off, (ring - r) / 100).normalize() });
};
test('flown round for three minutes she holds you and your wingmen in turn, theirs said as theirs, and nobody for longer than its time', () => {
  const found = { you: 0, mate: 0 }, held = { you: 0, mate: 0 }, since = new Map();
  let long = 0;
  flyBoss({ boss: 'barge', number: 8, wing: 3, mates: 3, seed: 2, seconds: 180, hands: round(700), watch(sim, events) {
    for (const s of [sim.player, ...sim.wing]) {
      since.set(s.id, beamOn(sim.boss, s)?.held ? (since.get(s.id) ?? 0) + DT : 0);
      long = Math.max(long, since.get(s.id));
    }
    for (const e of events) if (e.type === 'barge') {
      if (e.what === 'finds') { found[e.mate ? 'mate' : 'you']++; if (e.mate) assert.ok(messageFor(e, sim)?.news, 'said'); }
      if (e.what === 'held') held[e.mate ? 'mate' : 'you']++;
    }
  } });
  assert.ok(found.you > found.mate && found.mate > 0, JSON.stringify(found));
  assert.ok(held.you >= 3 && held.mate > 0, JSON.stringify(held));
  assert.ok(long > 0.5 && long <= HOLD_BEAM.hold + 0.1, `${long}`);
});

test('where her scrap will meet somebody counts in how her bow swings the guns round before they fire', () => {
  const { boss, sim } = meet(V(100, 0, -800)), up = V(0, 1, 0), guns = V(0, -4.6 * UNIT, -51 * UNIT);
  boss.flight.velocity.set(0, 0, -30);
  boss.ai.swing.copy(up).multiplyScalar(-0.14);
  const from = guns.applyAxisAngle(up, -0.14).add(V(0, 0, -30)).add(boss.flight.position), to = meets(boss, sim.player.flight, V(), 1, (at, vel, turn, t, out) => out.copy(at), V());
  assert.ok(to.distanceTo(sim.player.flight.position.clone().sub(from)) < 1e-6);
});

// (She is at a wingman one time in four, so it takes a dozen fights to see a few.)
test('a wingman sees her line and her scrap are for him; held, he boosts and strains loose; and a beam at him costs you none of yours', () => {
  const ends = [], told = { hold: 0, scrap: 0 };
  let seen = 0, lines = 0, was = null;
  for (const seed of [1, 2, 3, 4, 5, 6]) for (const hands of [() => (sim) => controls(sim, { throttle: 0 }), round(700)]) flyBoss({ boss: 'barge', number: 8, wing: 3, mates: 3, seed, seconds: 100, hands, watch(sim, events) {
    const { grip, scrap } = sim.boss.ai;
    for (const e of events) if (e.type === 'barge' && e.mate) {
      if (e.what === 'free') ends.push(e.why);
      if ((e.what === 'free' || e.what === 'lost') && was !== null && was !== sim.player && e.why !== 'blocked') assert.ok(grip.wait <= HOLD_BEAM.tell, `yours is next, in ${grip.wait} s`); // (one meant for you may catch him too)
    }
    was = grip.who;
    for (const [attack, who, on] of [['hold', grip.who, grip.mode === 'finds' || grip.mode === 'stands'], ['scrap', scrap.who, scrap.tell > 0]]) {
      if (!on || who === sim.player || !who?.alive) continue;
      lines++;
      told[attack]++;
      if (warned(sim.boss, who, sim.time - DT)) seen++;
    }
  } });
  assert.ok(ends.length >= 4 && ends.every((why) => why !== 'time') && ends.includes('strain'), ends.join());
  assert.ok(told.hold > 0 && told.scrap > 0 && seen === lines, `${seen} of ${lines} steps of ${JSON.stringify(told)}`);
});

test('each way you come loose is said, once; none for the dead, and no line for one it cannot hold', () => {
  const m = held(V(260, 160, -560)), said = (why, first = true) => messageFor({ type: 'barge', what: 'free', why, first }, m.sim)?.news ?? null;
  m.grip.t = 1e9;
  on(m, 0.1);
  assert.deepEqual([last(m, 'free').why, last(m, 'free').first], ['time', true]);
  on(m, 25, () => { if (m.grip.mode === 'rest') m.grip.wait = Math.min(m.grip.wait, HOLD_BEAM.tell); return m.grip.held; }, {}, still(m));
  emitterOf(m.boss).dmg.hull = emitterOf(m.boss).dmg.hullMax * 0.5;
  on(m, 0.1);
  assert.deepEqual([last(m, 'free').why, last(m, 'free').first], ['hurt', true]);
  assert.ok(said('time') && said('hurt') && !said('gone'));
  const n = meet(V(260, 160, -560));
  n.grip.wait = 0;
  n.sim.player.ability = { id: 'phaseblink', active: 1, stats: {} };
  on(n, 6, () => false, {}, () => { still(n)(); n.sim.player.ability.active = 1e9; });
  assert.ok(!n.events.some((e) => e.what === 'finds') && n.grip.wait === 0, 'and it stays ready');
});

test('no run deals her yet: a debug key alone brings her in', () => {
  assert.ok(!('barge' in BOSS_DRAW) && !bossPool(Infinity).includes('barge'));
  assert.equal(DEBUG_ROWS.filter((r) => Object.values(r.keys).some(([what, who]) => what === 'boss' && who === 'barge')).length, 1);
});
