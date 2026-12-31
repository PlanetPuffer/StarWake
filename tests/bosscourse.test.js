// The course a boss flies (the boss presence design, §2 and §5): straight legs past the player at arm's length, a surge
// on each and an ease for its turn, side-on to them, clear of bodies, of the arena's edge and of the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BOSS_PHASES, shipGap } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { flyAhead } from '../src/sim/course.js';
import { forwardOf } from '../src/sim/flight.js';
import { createSim } from '../src/sim/world.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { BELLS, LENGTH, UNIT } from '../src/gen/warships/bargelayout.js';
import { DT, controls, landed } from './simkit.js';

/** The bosses that fly a course. */
const COURSED = Object.keys(BOSS_PHASES).filter((role) => ROLE_STATS[role].course);
const SEEDS = [1, 2, 3];
// Arsenal fights (a pilot parked on the edge) in which it has passed within 90 of them.
const CLOSED = [['wrecks', 12], ['belt', 17], ['wrecks', 33], ['belt', 38]];
// Where it arrives in open space, by seed: ahead, above to starboard, below astern, near overhead.
const START = [new Vector3(0, 0, -600), new Vector3(420, 300, -300), new Vector3(-250, -420, 350), new Vector3(60, 580, 90)];
const SIDE_ON = Math.cos(Math.PI / 4); // side-on: the player within 45° of straight off its flank
const DEG = 180 / Math.PI;
const UP = new Vector3(0, 1, 0);

const still = (sim) => {
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim, { throttle: -1 });
};
const PROWS = LENGTH - BELLS[0][2] * UNIT; // the barge's, so far before her middle
/** How far off its middle a pilot circles: 200 clear of its bow, 230 of the barge's prows. */
const RING = { barge: PROWS + 230 };
/** Round the boss at cruise, one way or the other. */
const circle = (way) => (sim, boss) => {
  const out = sim.player.flight.position.clone().sub(boss.flight.position), d = out.length();
  out.divideScalar(d);
  return controls(sim, { aimDir: new Vector3(0.3, 1, 0.2).multiplyScalar(way).normalize().cross(out).normalize().addScaledVector(out, ((RING[boss.role] ?? 400) - d) / 100).normalize(), throttle: 1 });
};
const circling = circle(1);

/** Parked 20 inside the arena's edge, where `seed` puts it. */
const edged = (seed) => (sim, boss) => {
  sim.player.flight.position.set(Math.cos(2 * seed), 0, Math.sin(2 * seed)).multiplyScalar(sim.plan.arena - 20);
  return still(sim, boss);
};
/** Hidden `off` from the harm of the body nearest the start, on the arena's inside of it. */
const hiding = (off) => {
  let spot = null;
  return (sim, boss) => {
    const me = sim.player.flight.position;
    if (!spot && sim.bodies.length) {
      const b = sim.bodies.reduce((a, c) => (a.pos.distanceTo(me) - a.harm < c.pos.distanceTo(me) - c.harm ? a : c));
      spot = b.pos.clone().negate().normalize().multiplyScalar(b.harm + off).add(b.pos);
    }
    if (spot) me.copy(spot);
    return still(sim, boss);
  };
};

/** `seconds` of a `role` boss unhurt about `pilot`, in open space or, with `sector`, among a real one's bodies, arriving where it would: what it did. */
function fly(role, pilot, { seed, seconds = 90, options = { environment: 'belt', bare: {} }, first = () => {}, at = options.sector ? undefined : START[seed % START.length].clone() }) {
  const sim = createSim({ seed, ...options });
  sim.invincible = true;
  first(sim); // what is there before it comes, `at`, or where it would
  const boss = landed(sim.spawnBoss(at, role)), f = boss.flight, me = sim.player.flight;
  const to = new Vector3(), was = me.position.clone().sub(f.position).normalize(), nose = new Vector3();
  const out = { sim, boss, round: 0, sideOn: 0, legs: [], near: Infinity, body: Infinity, middle: Infinity, edge: Infinity, speeds: [], turning: 0 };
  let leg = null;
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (e !== boss && !e.mount) e.alive = false;
    sim.step(DT, pilot(sim, boss));
    sim.drainEvents();
    const speed = f.velocity.length();
    if (boss.ai.course.legs !== leg?.n) out.legs.push(leg = { n: boss.ai.course.legs, low: Infinity, high: 0 });
    leg.low = Math.min(leg.low, speed);
    leg.high = Math.max(leg.high, speed);
    out.speeds.push(speed);
    to.copy(me.position).sub(f.position).normalize();
    out.round += to.angleTo(was) * DEG;
    was.copy(to);
    if (Math.abs(forwardOf(f.quaternion, nose).dot(to)) < SIDE_ON) out.sideOn += DT / seconds;
    out.near = Math.min(out.near, shipGap(boss, me.position, 1));
    for (const b of sim.bodies) {
      out.body = Math.min(out.body, shipGap(boss, b.pos, 1) - b.harm); // its hull's own room, not a ball's round it
      out.middle = Math.min(out.middle, b.pos.distanceTo(f.position) - b.harm);
    }
    out.edge = Math.min(out.edge, sim.plan.arena - f.position.length());
  }
  out.round *= 60 / seconds;
  return out;
}
/** How far ahead of its middle a pilot is parked on its bow: 100 to 350 clear of it; the barge, whose prows reach so far before her
 * middle and come round wide to each side of it, from 150: with less, at the speed of her legs, neither stopping nor turning keeps them off you. */
const AHEAD = { barge: [150, 250, 350].map((clear) => PROWS + clear), carrier: [320, 420, 570], arsenal: [230, 330, 480], dreadnought: [320, 420, 570] };
/** Degrees round a still pilot a minute, at least: the bigger ship is the statelier, and the barge is by far the longest of them: her legs run
 * nearly twice as far off you as the Carrier's, more slowly, and she stops them to turn her bow in. */
const ROUND = { barge: 75, carrier: 155, arsenal: 170, dreadnought: 175 };
/** How long its legs are watched: one of the barge's takes twice as long as the others'. */
const WATCHED = { barge: 180 };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the warships fly courses: the carrier, the arsenal, the barge and the dreadnought', () => assert.deepEqual(COURSED.toSorted(), ['arsenal', 'barge', 'carrier', 'dreadnought']));

for (const role of COURSED) {
  test(`the ${role} surges onto each leg and eases for its turn, its speed rising and falling by a third`, (t) => {
    for (const seed of SEEDS) {
      const { legs, speeds } = fly(role, still, { seed, seconds: WATCHED[role] ?? 90 });
      const whole = legs.slice(1, -1).filter((l) => l.high > ROLE_STATS[role].course.turn + 1); // the first is its arrival, the last cut short, and one it never got onto it left to lie side-on
      t.diagnostic(`seed ${seed}: ${legs.length} legs, ${mean(speeds).toFixed(0)} on average, ${whole.map((l) => `${l.low.toFixed(0)}–${l.high.toFixed(0)}`).join(', ')}`);
      assert.ok(whole.length >= 2, `seed ${seed}: ${legs.length} legs`);
      for (const l of whole) assert.ok(l.low <= (2 / 3) * l.high, `seed ${seed}: ${l.low.toFixed(1)} to ${l.high.toFixed(1)}`);
    }
  });

  test(`the ${role} goes at least ${ROUND[role]}° round a still pilot a minute, side-on to one at least half of phase 1`, (t) => {
    for (const [name, pilot] of [['still', still], ['circling', circling], ['circling back', circle(-1)]]) for (const seed of SEEDS) {
      const r = fly(role, pilot, { seed });
      t.diagnostic(`${name}, seed ${seed}: ${r.round.toFixed(0)}° a minute, side-on ${(100 * r.sideOn).toFixed(0)}%, never nearer than ${r.near.toFixed(0)}`);
      if (name === 'still') assert.ok(r.round >= ROUND[role], `seed ${seed}: ${r.round.toFixed(0)}° a minute`);
      assert.ok(r.sideOn >= 0.5, `${name}, seed ${seed}: side-on ${(100 * r.sideOn).toFixed(0)}% of the time`);
    }
  });

  test(`the ${role} parades level: its nose within 25° of the horizon nine tenths of the time, however it arrived`, () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const nose = new Vector3();
      let steep = 0, n = 0;
      fly(role, (sim, boss) => {
        if (sim.time > 10) { n++; if (Math.abs(Math.asin(forwardOf(boss.flight.quaternion, nose).y)) * DEG > 25) steep++; }
        return still(sim);
      }, { seed, seconds: 60 });
      assert.ok(steep / n < 0.1, `seed ${seed}: steep ${((100 * steep) / n).toFixed(0)}% of the time`);
    }
  });

  test(`the ${role} never rams: one parked on its bow, or come close, is left standing`, (t) => {
    for (const seed of SEEDS) for (const ahead of AHEAD[role]) {
      let parked = null;
      const r = fly(role, (sim, boss) => {
        const p = sim.player.flight;
        if (!parked && sim.time > 12) { // on its bow, once it is under way
          parked = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(ahead).add(boss.flight.position);
          p.position.copy(parked);
        }
        return still(sim);
      }, { seed, seconds: 45 });
      t.diagnostic(`seed ${seed}, parked ${ahead} ahead: came to ${r.near.toFixed(0)}`);
      assert.ok(r.near > 20, `seed ${seed}, parked ${ahead} ahead: came to ${r.near.toFixed(0)}`);
    }
  });

  test(`the ${role} never flies into a body or out of the arena`, () => {
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) {
      const r = fly(role, circling, { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(r.body > 0, `${environment}, seed ${seed}: ${(-r.body).toFixed(0)} into a body`);
      assert.ok(r.edge > 0, `${environment}, seed ${seed}: ${(-r.edge).toFixed(0)} past the edge`);
    }
  });

  test(`the ${role} gives a pilot parked on the arena's edge room, whatever else it is short of`, () => {
    for (const environment of ENVIRONMENTS) for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const { near } = fly(role, edged(seed), { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(near > 90, `${environment}, seed ${seed}: came to ${near.toFixed(0)}`);
    }
  });

  if (role === 'arsenal') test(`the arsenal gives one there room in fights where its forecast of its own turn once let it close`, () => {
    for (const [environment, seed] of CLOSED) {
      const { near } = fly(role, edged(seed), { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(near > 90, `${environment}, seed ${seed}: came to ${near.toFixed(0)}`);
    }
  });

  test(`the ${role}'s forecast of a leg starts a step on from where it is, which every leg shares`, () => {
    const sim = createSim({ seed: 1, environment: 'belt', bare: {} });
    const boss = landed(sim.spawnBoss(START[1].clone(), role));
    const { flight, course: spec } = ROLE_STATS[role], here = boss.flight.position, seen = [];
    flyAhead(boss, new Vector3(600, 0, 600), sim.player.flight.position, spec, flight, (at) => seen.push(at.distanceTo(here)));
    assert.ok(seen.length > 2 && seen[0] > 1, `first seen ${seen[0]?.toFixed(1)} on`);
  });

  if (ROLE_STATS[role].course.about) test(`the ${role} flies the path its course forecast for a leg, in open space`, () => {
    const { flight, course: spec } = ROLE_STATS[role];
    for (const seed of SEEDS) {
      let leg = 0, path, held = 0, most = 0;
      fly(role, (sim, boss) => {
        const c = boss.ai.course, at = boss.flight.position;
        if (boss.ai.turnIn?.left > 0) path = []; // the barge leaves her leg to turn her bow in, and begins another after
        else if (c.legs !== leg) {
          leg = c.legs;
          held = 0;
          path = [];
          if (leg > 0) flyAhead(boss, c.to, c.from, spec, flight, (p) => path.push(p.clone()), 60, c.slow ? spec.slow : spec.turn);
        } else if (++held % Math.round(1 / DT) === 0) {
          const second = path[Math.round(held * DT) - 1];
          if (second) most = Math.max(most, second.distanceTo(at));
        }
        return still(sim);
      }, { seed });
      assert.ok(most > 0 && most < 20, `seed ${seed}: ${most.toFixed(0)} off the path`);
    }
  });

  test(`the ${role} never puts its middle in a body's harm about a pilot who cruises to and fro by one`, () => {
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) {
      let body = null, r = 0;
      const out = fly(role, (sim) => {
        const me = sim.player.flight;
        if (!body && sim.bodies.length) {
          body = sim.bodies.reduce((a, c) => (a.pos.length() - a.harm < c.pos.length() - c.harm ? a : c));
          r = body.harm + 250;
        }
        if (body) { // along an arc on the arena's side of it, at cruise
          const at = (t) => body.pos.clone().negate().setY(0).normalize().applyAxisAngle(UP, (Math.abs(((60 * t) % (2.4 * r)) - 1.2 * r) - 0.6 * r) / r).multiplyScalar(r).add(body.pos);
          me.position.copy(at(sim.time));
          me.velocity.copy(at(sim.time + 0.05)).sub(me.position).multiplyScalar(20);
        }
        return controls(sim, { throttle: 0 });
      }, { seed, seconds: 120, options: { environment, sector: { number: 1, boss: role } } });
      assert.ok(out.middle > 0, `${environment}, seed ${seed}: ${(-out.middle).toFixed(0)} into a body`); // what a ship's middle is out of does not hurt it
    }
  });

  test(`the ${role} keeps out of the bodies' harm about a pilot who hides by one`, (t) => {
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) for (const off of [60, 200]) {
      const r = fly(role, hiding(off), { seed, seconds: 150, options: { environment, sector: { number: 1, boss: role } } });
      if (r.body < 40 || r.edge < 40) t.diagnostic(`${environment}, seed ${seed}, ${off} off a body: ${r.body.toFixed(0)} from a body, ${r.edge.toFixed(0)} from the edge`);
      assert.ok(r.body > 0, `${environment}, seed ${seed}, ${off} off a body: ${(-r.body).toFixed(0)} into a body`);
      assert.ok(r.edge > 0, `${environment}, seed ${seed}, ${off} off a body: ${(-r.edge).toFixed(0)} past the edge`);
    }
  });
}

// The dreadnought steadies for its lance, swings its flank to you as its hull seals, and leans in on you in its last
// phase (the design's §2 and §3).

/** A `still` pilot with the dreadnought held at the top of `phase`'s band, `watch`ed each step. */
const inPhase = (phase, watch = () => {}, pilot = still) => (sim, boss) => {
  boss.phase = phase;
  boss.dmg.hull = Math.min(boss.dmg.hull, boss.dmg.hullMax * BOSS_PHASES.dreadnought[phase - 1].at);
  watch(sim, boss);
  return pilot(sim, boss);
};
const noseOff = (sim, boss) => forwardOf(boss.flight.quaternion, new Vector3()).angleTo(sim.player.flight.position.clone().sub(boss.flight.position)) * DEG;

test('the dreadnought throttles down for its lance, then surges again', (t) => {
  for (const seed of SEEDS) {
    const lances = [];
    let was = 'idle', nose = null, lance = null, between = 0;
    fly('dreadnought', inPhase(3, (sim, boss) => {
      const { mode } = boss.ai.beam, speed = boss.flight.velocity.length();
      if (mode === 'charge' && was === 'idle') { nose = forwardOf(boss.flight.quaternion, new Vector3()); lance = { charge: speed, surged: between }; }
      if (mode === 'idle' && was === 'sweep') {
        lances.push({ ...lance, end: speed, turned: forwardOf(boss.flight.quaternion, new Vector3()).angleTo(nose) * DEG });
        between = 0;
      }
      if (mode === 'idle') between = Math.max(between, speed);
      was = mode;
    }), { seed });
    const all = lances.slice(2); // the first two may come while it still swings from its arrival
    t.diagnostic(`seed ${seed}: ${all.map((l) => `${l.surged.toFixed(0)}/${l.charge.toFixed(0)}/${l.end.toFixed(0)} turned ${l.turned.toFixed(0)}°`).join(', ')}`);
    assert.ok(all.length >= 3);
    for (const l of all) {
      assert.ok(l.end <= 14, `${l.end.toFixed(1)} as its last pass ends`);
      assert.ok(l.surged >= 20, `no surge between lances, ${l.surged.toFixed(1)}`);
    }
  }
});

test('the dreadnought swings its flank to you while its hull is sealed', () => {
  for (const seed of SEEDS) {
    let from = null, to = null, sealed = 0;
    fly('dreadnought', inPhase(1, (sim, boss) => {
      boss.ai.beam.timer = 1e9;
      if (sim.time < 12) return;
      if (from === null) { // you, dead ahead of its bow, as it seals
        sim.player.flight.position.copy(forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(560).add(boss.flight.position));
        from = noseOff(sim, boss);
        boss.dmg.staying.seal = 1;
      }
      if (sealed < 5) { boss.dmg.staying.seal = 1; sealed += DT; to = noseOff(sim, boss); }
    }), { seed, seconds: 20 });
    assert.ok(from < 5 && to > 25, // as far as it turns in a seal
       `seed ${seed}: ${from.toFixed(0)}° to ${to.toFixed(0)}° off its nose`);
  }
});

test('in its last phase the dreadnought bears in on you through its lance from farther than it closes', () => {
  const { closes } = BOSS_PHASES.dreadnought[2];
  for (const seed of SEEDS) {
    const turns = [], offs = [];
    let was = 'idle', start = null;
    fly('dreadnought', inPhase(3, (sim, boss) => {
      const { mode } = boss.ai.beam, far = boss.flight.position.distanceTo(sim.player.flight.position);
      if (mode === 'sweep' && was === 'charge') start = far > closes ? far : null;
      if (mode === 'idle' && was === 'sweep' && start !== null) { turns.push(start - far); offs.push(noseOff(sim, boss)); }
      was = mode;
    }), { seed });
    assert.ok(turns.length >= 1 && mean(turns) > 0, // once it has closed, it mostly lances from there
      `seed ${seed}: ${turns.map((x) => x.toFixed(0))}`);
    assert.ok(Math.min(...offs) < 45, `seed ${seed}: never bow-on, ${offs.map((x) => x.toFixed(0))}° off its nose as its sweeps end`);
  }
});

test('the dreadnought never rams and keeps out of bodies and the arena in its later phases too', () => {
  for (const phase of [2, 3]) {
    for (const seed of SEEDS) for (const ahead of AHEAD.dreadnought) {
      let parked = null;
      const r = fly('dreadnought', inPhase(phase, (sim, boss) => {
        if (parked || sim.time <= 12) return;
        parked = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(ahead).add(boss.flight.position);
        sim.player.flight.position.copy(parked);
      }), { seed, seconds: 45 });
      assert.ok(r.near > 20, `phase ${phase}, seed ${seed}, parked ${ahead} ahead: came to ${r.near.toFixed(0)}`);
    }
    for (const environment of ENVIRONMENTS) for (const seed of SEEDS) {
      const r = fly('dreadnought', inPhase(phase, () => {}, circling), { seed, seconds: 120, options: { environment, sector: { number: 1, boss: 'dreadnought' } } });
      assert.ok(r.body > 0 && r.edge > 0, `phase ${phase}, ${environment}, seed ${seed}: ${r.body.toFixed(0)} from a body, ${r.edge.toFixed(0)} from the edge`);
    }
    for (const environment of ENVIRONMENTS) for (const seed of [1, 2, 3, 7, 8]) {
      const options = { environment, sector: { number: 1, boss: 'dreadnought' } };
      for (const [name, pilot] of [['hiding 60 off a body', hiding(60)], ['hiding 200 off a body', hiding(200)], ['on the edge', edged(seed)]]) {
        const r = fly('dreadnought', inPhase(phase, () => {}, pilot), { seed, seconds: 120, options });
        // a pilot on the edge may sit in a body's harm (the corona's star, seed 7), leaving no leg clear of it: there its middle stays out
        assert.ok((name === 'on the edge' ? r.middle : r.body) > 0 && r.edge > 0, `phase ${phase}, ${environment}, seed ${seed}, ${name}: ${r.body.toFixed(0)} from a body, ${r.edge.toFixed(0)} from the edge`);
      }
    }
  }
});

test('with a capital ship in the sector the dreadnought never flies into its hull', () => {
  for (const design of ['meridian', 'bastion']) for (const seed of SEEDS) {
    let inside = 0, checked = 0;
    const [x, y, z] = START[seed % START.length], at = new Vector3(x, y, Math.abs(z)); // the capital lies the other way
    fly('dreadnought', (sim, boss) => {
      for (const hull of sim.solidHulls) {
        checked++;
        for (const z of [-0.8, -0.4, 0, 0.4, 0.8]) {
          const at = new Vector3(0, 0, z * boss.radius).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
          if (shipGap(hull, at, 1) < 0) inside += DT;
        }
      }
      return circling(sim, boss);
    }, { seed, seconds: 90, options: { environment: 'belt', sector: { number: 5, boss: 'dreadnought' } }, at, first(sim) {
      assert.ok(sim.openCapitalRaid(design));
      for (let i = 0; i < 20 / DT && sim.solidHulls.length === 0; i++) sim.step(DT, still(sim));
    } });
    assert.ok(checked > 0, 'no capital came');
    assert.equal(inside, 0, `${design}, seed ${seed}: ${inside.toFixed(1)} s inside it`);
  }
});

test('a seal does not drive the dreadnought into one close on its bow', (t) => {
  for (const phase of [2, 3]) for (const seed of SEEDS) for (const ahead of [320, 370, 420]) { // as close as the parked pilot above comes
    let parked = null, sealed = 0;
    const r = fly('dreadnought', inPhase(phase, (sim, boss) => {
      if (sim.time <= 12) return;
      if (!parked) {
        parked = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(ahead).add(boss.flight.position);
        sim.player.flight.position.copy(parked);
      }
      if (sealed < 5) { boss.dmg.staying.seal = 1; sealed += DT; }
    }), { seed, seconds: 30 });
    t.diagnostic(`phase ${phase}, seed ${seed}, ${ahead} ahead: came to ${r.near.toFixed(0)}`);
    assert.ok(r.near > 20, `phase ${phase}, seed ${seed}, ${ahead} ahead: came to ${r.near.toFixed(0)}`);
  }
});
