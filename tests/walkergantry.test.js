// The gantry's fight (src/sim/walkergantry.js): its sweep, which is climbed over or dived under, its curtain, its rockets, and what its beam gun
// and its turrets shot out are worth. What it shares with the others: walkerfight.test.js. How hard it is: walkergantrybalance.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { drawnOn, shapesFor } from '../src/gen/walkerpath.js';
import { WALKERS, legsBeside } from '../src/gen/walkerplan.js';
import { hurtable } from '../src/sim/targeting.js';
import { ATTACKS as ALL } from '../src/sim/walkerattacks.js';
import { HORIZON, walkerHits } from '../src/sim/walkerfight.js';
import { DT } from './simkit.js';
import { GROUNDS, by, far, fightWalker, ground, hold, strike, told } from './walkerkit.js';

const ATTACKS = ALL.gantry, UP = new Vector3(0, 1, 0);
const gantry = (over) => ground({ walker: 'gantry', seed: 2, ...over });
const alone = (sim, ...names) => { const { lit } = sim.walker.attacks, { table } = sim.walker.attacks; return Object.keys(table).filter((k) => !names.includes(k) && lit[k] >= 0); };
/** Its part `ship` gone. */
const gone = (sim, ship) => { sim.walker.down(Object.assign(ship, { alive: false }), 'player'); };
/** Every sweep of its in `seconds`, you at `at(t)`, `dodge(since)` further once one's line has stopped so long: `{ met, way }`. */
function sweeps(sim, seconds, at, dodge = () => null) {
  const all = [], w = sim.walker, off = new Vector3();
  let since = -1, last = null;
  hold(sim, seconds, (t) => at(t).clone().add(since >= 0 ? dodge(since, at(t).clone().sub(w.body.flight.position).setY(0).normalize()) ?? off : off), () => {
    const { sweep, lines } = w.attacks;
    if (lines[0]?.stopped || sweep) since = since < 0 ? 0 : since + DT; else since = -1;
    if (sweep && sweep !== last) all.push(last = sweep);
  });
  return all.filter((s) => s !== w.attacks.sweep).map((s) => ({ met: s.met.includes(sim.player.id), way: s.way, n: s.n }));
}

test('its beam sweeps across your path as high as you: level you are struck however you go sideways, over it or under it you are not', () => {
  const place = (sim) => by(sim, 420, 0.2, 150), run = (at, dodge) => { const sim = gantry(); sim.invincible = true; sim.walker.takes(sim.walker.core, 'player'); const start = place(sim); return sweeps(sim, 40, (t) => at(start, t), dodge); };
  const share = (all) => all.filter((s) => s.met).length / all.length;
  const still = run((p) => p), aside = run((p) => p, (s, out) => new Vector3().crossVectors(UP, out).multiplyScalar(50 * s)), over = run((p) => p, (s) => UP.clone().multiplyScalar(50 * s)), under = run((p) => p, (s) => UP.clone().multiplyScalar(-50 * s));
  assert.ok(still.length >= 5, `${still.length} sweeps`);
  assert.equal(share(still), 1);
  assert.equal(share(aside), 1, 'no going sideways takes you out of it');
  assert.equal(share(over), 0);
  assert.equal(share(under), 0);
  assert.ok(new Set(still.map((s) => s.way)).size === 2, 'now one way, now the other');
});

test('its line stands to one side of you, follows you, and has stopped before the beam comes', () => {
  const sim = gantry(), { walker: w } = sim, at = by(sim, 420, 0, 150);
  w.takes(w.core, 'player');
  let stood = null, beam = null, stopped = 0;
  hold(sim, 20, () => at, () => {
    const [l] = w.attacks.lines;
    if (l?.stopped) { stopped += DT; stood ??= l.to.clone().sub(l.from).normalize(); }
    if (w.attacks.sweep && !beam) beam = w.attacks.sweep.to.clone().sub(w.attacks.sweep.from).normalize();
    return beam !== null;
  });
  assert.ok(Math.abs(stopped - ATTACKS.sweep.hold) < 0.1, `${stopped}`);
  assert.ok(stood.angleTo(beam) < 0.06, 'it comes from where the line stood');
  const you = at.clone().sub(w.body.flight.position).setY(0).normalize();
  assert.ok(Math.abs(stood.clone().setY(0).normalize().angleTo(you) - ATTACKS.sweep.arc / 2) < 0.15);
});

test('for each knee gone, up to two, it comes back once more the other way, after its line; whole it does not', () => {
  const run = (knees) => { const sim = gantry(), at = by(sim, 420, 0, 150); for (let k = 0; k < knees; k++) gone(sim, sim.walker.knees[k]); sim.walker.takes(sim.walker.core, 'player'); return sweeps(sim, 30, () => at); };
  for (const knees of [0, 1, 2]) {
    const all = run(knees);
    assert.equal(Math.max(...all.map((s) => s.n)), knees);
    all.forEach((s, i) => { if (s.n && i) { assert.equal(all[i - 1].n, s.n - 1); assert.equal(all[i - 1].way, -s.way); } });
  }
});

test('its beam gun can be shot out: no more sweeps, half of both knees of the end it stands at, and its hatches for whoever is far off', () => {
  const sim = gantry(), { walker: w } = sim, at = far(sim), beam = w.guns[0], whole = w.knees[0].dmg.hullMax;
  w.takes(w.core, 'player');
  hold(sim, 60, () => by(sim, 420, 0, 150), () => w.attacks.sweep !== null);
  assert.ok(w.attacks.sweep && Math.abs(w.aim[0].run) > 0.5);
  assert.ok(hurtable(sim, beam));
  const end = legsBeside(WALKERS.gantry, 0, w.aim[0].run), score = sim.score;
  gone(sim, beam);
  assert.deepEqual(w.knees.map((k) => Math.round((100 * k.dmg.hull) / whole)), w.knees.map((_, i) => (end.includes(i) ? 50 : 100)));
  assert.equal(WALKERS.gantry.legs.hips[end[0]][0], WALKERS.gantry.legs.hips[end[1]][0], 'both of one end');
  assert.equal(sim.score, score, 'nothing for the gun');
  const after = hold(sim, 40, at);
  assert.ok(w.attacks.sweep === null && w.attacks.lines.length === 0);
  assert.equal(told(after, 'sweep').length, 0);
  assert.ok(told(after, 'missiles').length >= 3);
  gone(sim, w.guns[1 + (WALKERS.gantry.legs.hips[end[0]][0] < 0 ? 1 : 0)]);
  assert.equal(w.gait.broken, 2, 'and the turret over them brings that end down');
});

test('it needs none of that: three knees open it, and its turrets gone it has no bursts', () => {
  const sim = gantry(), { walker: w } = sim;
  for (const k of [0, 1, 2]) gone(sim, w.knees[k]);
  assert.ok(w.open && w.guns.every((g) => g.alive));
  const bare = gantry(), at = by(bare, 300, 0, 150);
  gone(bare, bare.walker.guns[1]); gone(bare, bare.walker.guns[2]);
  bare.walker.takes(bare.walker.core, 'player');
  assert.equal(told(hold(bare, 20, () => at), 'guns').length, 0);
});

test('its curtain falls on whoever is under its belly, and on nobody beside it', () => {
  const poured = (out) => {
    const sim = gantry(), { walker: w } = sim;
    w.takes(w.core, 'player');
    let struck = false, fell = 0;
    hold(sim, 30, () => by(sim, out, 0, 45), (now) => { fell += told(now, 'poured').length; if (w.attacks.curtain?.met.includes(sim.player.id)) struck = true; });
    return { struck, fell };
  };
  assert.deepEqual([poured(0).struck, poured(60).struck], [true, false]);
  assert.ok(poured(60).fell > 0, 'it shuts the way in, too');
  assert.equal(poured(250).fell, 0);
});

test('its rockets are for whoever is before it: across their path they pass you, and behind it there are none', () => {
  const sent = (round) => { const sim = gantry(), { walker: w } = sim, yaw = w.gait.yaw; w.takes(w.core, 'player'); return told(hold(sim, 12, () => { w.gait.yaw = yaw; return by(sim, 300, round, 130); }), 'fired').filter((e) => e.gun === 'rockets').length; };
  assert.ok(sent(0) >= 10);
  assert.equal(sent(Math.PI), 0);
});

test('its missiles are for whoever its beam does not get to', () => {
  const sim = gantry(), { walker: w } = sim, events = (at) => { const now = hold(sim, 20, at); return [told(now, 'sweep').length > 0, told(now, 'missiles').length > 0]; };
  sim.invincible = true;
  w.takes(w.core, 'player');
  assert.deepEqual(events(() => by(sim, 600, 0, 150)), [true, false]);
  hold(sim, 8, () => by(sim, 300, 0, 600));
  assert.deepEqual(events(() => by(sim, 300, 0, 600)), [false, true]);
});

test('calm again, or dead, in the middle of any of it, nothing of its is left burning', () => {
  const still = { sweep: (a) => a.sweep !== null, line: (a) => a.lines.length > 0, curtain: (a) => a.curtain !== null, rockets: (a) => a.rockets > 0.2 && a.rockets < 0.9 };
  for (const [name, on] of Object.entries(still)) for (const way of ['calm', 'dead']) {
    const sim = gantry(), { walker: w } = sim, { attacks } = w, near = name === 'curtain' ? by(sim, 20, 0, 45) : by(sim, 300, 0, 120);
    sim.invincible = true;
    w.takes(w.core, 'player');
    hold(sim, 60, () => near, () => on(attacks));
    assert.ok(on(attacks), `${name} never came`);
    if (way === 'dead') w.down(Object.assign(w.core, { alive: false }), 'player');
    else { const off = by(sim, 1300, 0, 300); hold(sim, 14, () => off, () => w.mode === 'work'); }
    assert.equal(w.mode, way === 'dead' ? 'dead' : 'work');
    assert.ok(attacks.sweep === null && attacks.curtain === null && attacks.lines.length === 0 && attacks.rockets === 0 && alone(sim).length === 0, `${name}, ${way}`);
    assert.equal(told(hold(sim, 0.5, far(sim)), 'fired').length, 0, `${name}, ${way}: nothing more leaves it`);
  }
});

test('its rockets only ever leave forward: one who has got out from before it is not fired at', () => {
  const sim = gantry(), w = sim.walker, { attacks } = w;
  sim.invincible = true;
  w.takes(w.core, 'player');
  let left = 0, spared = 0, was = -1;
  const front = () => by(sim, 300, 0, 110), behind = () => by(sim, 300, Math.PI, 110);
  hold(sim, 90, () => (attacks.lit.rockets > 1 && Math.floor(sim.time / 15) % 2 ? behind() : front()), (now) => {
    for (const e of told(now, 'fired')) if (e.gun === 'rockets') {
      left++;
      assert.ok(e.way.x * -Math.sin(w.gait.yaw) + e.way.z * -Math.cos(w.gait.yaw) > 0.4, 'out of its brow, not back through it');
    }
    if (was > ATTACKS.rockets.warn - 0.1 && attacks.lit.rockets < 0 && attacks.rockets === 0) spared++;
    was = attacks.lit.rockets;
  });
  assert.ok(left >= 10 && spared > 0, `${left} left, ${spared} times spared`);
});

test('nor do they leave backward after one who crosses it close and fast', () => {
  let left = 0;
  for (const [round, up, vx, vz] of [[1.1, 100, 0, 110], [-1.1, 100, 0, 110], [0.1, 60, 0, 160], [0.3, 100, 0, 60]]) {
    const sim = gantry(), w = sim.walker, { yaw } = w.gait;
    sim.invincible = true;
    w.takes(w.core, 'player');
    const at = by(sim, 160, round, up), v = new Vector3(vx, 0, vz).applyAxisAngle(UP, yaw);
    for (let t = 0; t < 25; t += DT) {
      sim.player.flight.position.copy(at);
      sim.player.flight.velocity.copy(v);
      for (const e of told(hold(sim, DT), 'fired')) if (e.gun === 'rockets') {
        left++;
        assert.ok(e.way.x * -Math.sin(w.gait.yaw) + e.way.z * -Math.cos(w.gait.yaw) > 0, `from ${round} round`);
      }
    }
  }
  assert.ok(left >= 10, `${left} left`);
});

test('its beam gun gone, whose sight laid them, its rockets spread about whoever is close in, still all forward; with it, or far off, they come as close together as ever', () => {
  /** How many of ten would strike your ship, `out` from it: a rocket's size and its radius. */
  const meet = (out, round, whole) => {
    const sim = gantry(), w = sim.walker, { yaw } = w.gait, at = by(sim, out, round, 130), sent = [];
    sim.invincible = true;
    if (!whole) gone(sim, w.guns[0]);
    w.takes(w.core, 'player');
    hold(sim, 30, () => { w.gait.yaw = yaw; return at; }, (now) => { sent.push(...told(now, 'fired').filter((e) => e.gun === 'rockets')); return sent.length >= 10; });
    assert.equal(sent.length, 10, `${out} out: ten leave`);
    assert.ok(sent.every(({ way }) => way.x * -Math.sin(yaw) + way.z * -Math.cos(yaw) > 0), 'forward');
    const reach = ATTACKS.rockets.size + sim.player.radius;
    return sent.filter(({ pos, way }) => at.clone().sub(pos).cross(way).length() < reach).length;
  };
  for (const round of [0, 0.8]) assert.ok(meet(90, round, false) >= 1 && meet(90, round, false) * 2 <= meet(90, round, true), `${round} round: ${meet(90, round, false)} of ten, ${meet(90, round, true)} with its gun there`);
  assert.equal(meet(400, 0, false), meet(400, 0, true));
});

test('once the first has left, one who gets behind it, or dies, turns none of the rest back over it', () => {
  for (const way of ['behind', 'dead']) {
    const sim = gantry(), w = sim.walker, front = by(sim, 300, 0, 110), behind = by(sim, 300, Math.PI, 110), ways = [];
    sim.invincible = true;
    w.takes(w.core, 'player');
    let left = 0;
    for (let t = 0; t < 40 && left < 10; t += DT) for (const e of told(hold(sim, DT, () => (left && way === 'behind' ? behind : front)), 'fired')) if (e.gun === 'rockets') {
      left++;
      ways.push(e.way.x * -Math.sin(w.gait.yaw) + e.way.z * -Math.cos(w.gait.yaw));
      if (way === 'dead') sim.player.alive = false;
    }
    assert.equal(left, 10, `${way}: all of them leave`);
    assert.ok(ways.every((forward) => forward > 0.4), `${way}: ${ways.map((x) => x.toFixed(1))}`);
  }
});

test('it hits as hard at sector 5 as at 11, and harder from there on; the others grow from 5', () => {
  const [five, eleven, twelve] = [5, 11, 12].map((number) => gantry({ number }).walker.hits);
  assert.ok(five === eleven && twelve > eleven, `${five}, ${eleven}, ${twelve}`);
  for (const id of ['siege', 'keep']) assert.ok(walkerHits(5, id) < walkerHits(8, id) && walkerHits(11, id) === eleven);
});

test('the scripted pilots, diving, turn about over the ground, not into it', () => {
  for (const go of [2071, 2027, 2005]) { // in each a pilot nearly whole flew into the ground (tools/walkerfight.mjs flies them as --from 4143, 4055 and 4011)
    const { by } = fightWalker({ who: 'good', sector: 8, biome: 'rocky', seed: GROUNDS.rocky[go % 6], turn: go, walker: 'gantry', plan: 2 });
    assert.ok(!(by.crash > 100), `fight ${go}: ${by.crash}`);
  }
});

test('its beam gun shot out, at any place on its rail, breaks both knees of one end, and fires no more over the horizon', () => {
  for (const run of [0, 0.01, -0.3, 1, -1]) assert.equal(new Set(legsBeside(WALKERS.gantry, 0, run).map((leg) => Math.sign(WALKERS.gantry.legs.hips[leg][0]))).size, 1, `at ${run}`);
  const sim = gantry(), w = sim.walker;
  gone(sim, w.guns[0]);
  assert.equal(w.mode, 'work');
  assert.equal(told(hold(sim, 60, far(sim)), 'horizon').length, 0);
});

test('its line stands where it will be from the first step it is there, the way back too', () => {
  const sim = gantry(), w = sim.walker, at = by(sim, 300, 0.2, 110), seen = new Set();
  sim.invincible = true;
  w.takes(w.core, 'player');
  gone(sim, w.knees[0]);
  hold(sim, 30, () => at, () => {
    for (const l of w.attacks.lines) if (!seen.has(l)) {
      seen.add(l);
      assert.ok(l.from.distanceTo(w.body.flight.position) < 150 && l.to.distanceTo(l.from) > 20, 'by it, and as long as it is');
    }
  });
  assert.ok(seen.size >= 4);
});

test('its sweep and its rockets are for your wing too, and its beam strikes whoever of them it crosses', () => {
  const sim = gantry(), w = sim.walker, you = by(sim, 1300, 0, 400), theirs = by(sim, 300, 0, 110), on = new Set();
  w.takes(w.core, 'player');
  sim.callWing();
  let met = 0, last = null;
  hold(sim, 60, () => you, (now) => {
    if (!sim.wing.some((m) => m.alive)) sim.callWing();
    for (const m of sim.wing) { m.flight.position.copy(theirs); m.flight.velocity.set(0, 0, 0); m.dmg.hull = m.dmg.hullMax; m.arrival = 0; }
    w.takes(w.core, 'player');
    for (const e of now) if (e.type === 'walker' && e.mate) on.add(e.what);
    const { sweep } = w.attacks;
    if (last && sweep !== last && last.met.some((id) => id !== sim.player.id)) met++;
    last = sweep;
  });
  assert.ok(on.has('sweep') && on.has('rockets'), [...on].join());
  assert.ok(met > 0, 'it struck one of them');
});

test('which one comes: a side\'s own in half its meetings, the others a quarter each; on ice never a gantry, its share the others\' evenly', () => {
  assert.deepEqual([...drawnOn('ice')], ['siege', 'keep']);
  const want = { desert: { hegemony: [0.5, 0.25, 0.25], compact: [0.25, 0.5, 0.25], rogue: [0.25, 0.25, 0.5] }, ice: { hegemony: [0.625, 0, 0.375], compact: [0.5, 0, 0.5], rogue: [0.375, 0, 0.625] } };
  for (const [biome, sides] of Object.entries(want)) for (const [side, shares] of Object.entries(sides)) {
    const n = { siege: 0, gantry: 0, keep: 0 };
    for (let seed = 1; seed <= 2000; seed++) {
      const order = shapesFor(seed, side, biome);
      assert.equal(new Set(order).size, drawnOn(biome).length);
      n[order[0]]++;
    }
    Object.values(n).forEach((k, i) => assert.ok(Math.abs(k / 2000 - shares[i]) < 0.035, `${side} on ${biome}: ${JSON.stringify(n)}`));
  }
});

test('at its work its beam goes over the horizon, and never at you', () => {
  const sim = gantry(), w = sim.walker, wide = Math.cos(HORIZON.aside), away = new Vector3();
  const at = (t) => by(sim, 420, Math.floor(t / 20) * 1.6, 90);
  const events = hold(sim, 100, at, (now) => {
    for (const e of told(now, 'horizon')) {
      assert.equal(e.gun, 'beam');
      away.copy(sim.player.flight.position).sub(w.body.flight.position).setY(0).normalize();
      assert.ok(e.way.y > 0.25 && new Vector3(e.way.x, 0, e.way.z).normalize().dot(away) < wide, 'up, and not your way');
    }
  });
  assert.equal(w.mode, 'work');
  assert.ok(told(events, 'horizon').length >= 2);
});

test('its rockets and its sweep take turns: what you turn from the one for is not the other', () => {
  const sim = gantry(), w = sim.walker, { attacks } = w, at = by(sim, 300, 0, 110);
  sim.invincible = true;
  w.takes(w.core, 'player');
  let left = 0, swept = 0;
  hold(sim, 60, () => at, (now) => {
    assert.ok(!(attacks.lit.rockets >= 0 && attacks.lit.sweep >= 0));
    for (const e of told(now, 'fired')) if (e.gun === 'rockets') { left++; assert.ok(attacks.lit.sweep < 0); } else if (e.gun === 'sweep') swept++;
  });
  assert.ok(left >= 40 && swept >= 5, `${left} rockets, ${swept} sweeps`);
});

test('one who dives on at it, or climbs on away, is out of its beam without turning; one who drifts is not', () => {
  const met = (rate) => {
    const sim = gantry(), w = sim.walker, from = by(sim, 420, 0, 200), all = [];
    sim.invincible = true;
    w.takes(w.core, 'player');
    let t = 0, last = null;
    for (let i = 0; i < 40 / DT; i++) { // up and down between 80 and 320 over the ground at `rate`, as fast as told
      t += DT;
      const p = sim.player.flight, span = 240, k = ((t * rate) % (2 * span)) / span, up = k < 1 ? k : 2 - k;
      p.position.set(from.x, from.y - 120 + up * span, from.z);
      p.velocity.set(0, k < 1 ? rate : -rate, 0);
      sim.step(DT, hold.still(sim));
      sim.drainEvents();
      const { sweep } = w.attacks;
      if (sweep && sweep !== last) all.push(last = sweep);
    }
    return all.filter((s) => s !== w.attacks.sweep && s.met.includes(sim.player.id)).length / all.length;
  };
  assert.ok(met(3) >= 0.7, `drifting: ${met(3)}`);
  assert.ok(met(30) <= 0.35, `climbing and diving: ${met(30)}`);
});
