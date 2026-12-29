// The Organ's sound and its guns (docs/superpowers/specs/2026-12-25-organ-design.md §2, §3, PR 2): the front and whom it
// strikes, past any shield; the spot chosen as the horns shudder; the chord with the docked satellites; when it is silent or
// two at once; its turrets' turns, past its own hull; whom it goes for, and how a wingman gets out of the way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { applyDamage, createDamageable, stepDamageable } from '../src/sim/damage.js';
import { shipHit } from '../src/sim/boss.js';
import { GREAT, RINGING, SMALL, SPEED, createFront, passes, stepFront, wayOutOf, wideAt } from '../src/sim/organfront.js';
import { LONE, PLACES, SOUND, TURNS, mouthOf } from '../src/sim/organfight.js';
import { difficulty } from '../src/sim/run.js';
import { bossSim } from './bossquarrykit.js';
import { averaged } from './fightkit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const V = (...p) => new Vector3(...p);
const near = (a, b, within, what = '') => assert.ok(Math.abs(a - b) <= within, `${what} ${a} is not ${b}`);
/** `p` out of its sight from now on. */
const hide = (p) => Object.defineProperty(p, 'stormed', { get: () => true, set() {} });
/** An Organ in open space with its horns down +z's other way, at you: `me` from its middle; `each` step you are there again, flying at `vel`. */
function met({ me = [0, 0, -500], vel = [0, 0, 0], guns = false, phase = 1 } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(V(0, 0, 0), 'organ'));
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e4;
  boss.flight.quaternion.identity();
  boss.flight.position.set(0, 0, 0);
  for (const p of boss.parts) {
    if (p.role === 'organgun' && !guns) p.alive = false;
    if (p.role === 'organsat') p.fireCooldown = Infinity; // their own cannons: organloose.test.js
  }
  boss.phase = phase;
  const f = sim.player.flight, events = [];
  f.position.set(...me);
  /** `seconds` on, you kept at `me` (`held`) or carried along at `vel`. */
  const on = (seconds, { held = true, each = () => {} } = {}) => {
    const from = events.length;
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      if (held) f.position.set(...me);
      f.velocity.set(...vel);
      sim.step(DT, controls(sim, { throttle: -1 }));
      if (!held) f.velocity.set(...vel);
      events.push(...sim.drainEvents());
      each();
    }
    return events.slice(from);
  };
  /** On until its horns shudder, or sound. */
  const until = (what, options) => { for (let t = 0; t < 20; t += DT) if (on(DT, options).some((e) => e.type === 'organ' && e.what === what)) return; assert.fail(`no ${what}`); };
  return { sim, boss, on, until, me: sim.player, sats: boss.parts.filter((p) => p.role === 'organsat') };
}

test('a front leaves as wide as its mouth, is squeezed within 60, then widens as it flies', () => {
  assert.deepEqual([wideAt(GREAT, 0), wideAt(GREAT, 60), wideAt(GREAT, 300), wideAt(GREAT, 600)].map(Math.round), [52, 13, 25, 40]);
  assert.deepEqual([wideAt(SMALL, 0), wideAt(SMALL, 300)].map(Math.round), [22, 14]);
});

test('it strikes what its cap passes over, bulging ahead in its middle, and nothing outside its rim', () => {
  const f = createFront({ kind: GREAT, from: V(), spot: V(0, 0, -300), time: 0, serial: 1 }), r = wideAt(GREAT, 300), struck = (x, z, flown, to, was = z) => { f.flown = to; return passes(f, flown, V(x, 0, was), V(x, 0, z), 4); };
  assert.ok(struck(0, -300, 298, 301), 'over its middle');
  assert.ok(!struck(0, -300, 301, 304) && !struck(0, -300, 290, 293), 'only as it passes');
  assert.ok(!struck(r - 1, -300, 298, 301), 'its rim trails its middle');
  assert.ok(struck(r - 1, -300, 300 + 0.45 * r - 3, 300 + 0.45 * r + 1), 'and comes after');
  assert.ok(struck(r + 3, -300, 290, 330) && !struck(r + 6, -300, 290, 330), 'its rim, and the ship\'s own size');
  assert.ok(struck(0, -303, 290, 292, -289), 'a ship that flies into it');
  assert.ok(!struck(0, 40, 0, 3), 'nothing behind the mouth');
  // In the fight the ship's own travel in the step counts: one coming head on so fast that it is past the front when the step ends.
  const g = createFront({ kind: GREAT, from: V(), spot: V(0, 0, -300), time: 0, serial: 1 }), me = { id: 1, flight: { position: V(0, 0, -300), velocity: V(0, 0, 6000) } }, bitten = [];
  g.flown = 330;
  stepFront(g, { ai: { ringing: new Map() } }, DT, { each: (fn) => fn(me), radius: () => 1, bite: (o, n) => bitten.push(n) });
  assert.deepEqual(bitten, [GREAT.bite]);
});

test('past the shield: none of it, nor its wait to recharge, is touched; flesh goes before hull', () => {
  const d = createDamageable({ hull: 100, shield: 50, flesh: 5 });
  d.shield = 30;
  d.fleshRate = 2;
  d.regenTimer = 0.5;
  const r = applyDamage(d, 7, undefined, 1, true);
  assert.deepEqual([d.shield, d.flesh, d.hull, d.regenTimer, r.shieldDamage, r.shieldBroken], [30, 0, 98, 0.5, 0, false]);
  stepDamageable(d, 0.5);
  stepDamageable(d, 0.1);
  assert.ok(d.shield > 30, 'it goes on recharging');
  assert.equal(d.flesh, 0, 'while the flesh has its own quiet to wait for');
  for (let t = 0; t < d.regenDelay; t += 0.1) stepDamageable(d, 0.1);
  assert.ok(d.flesh > 0 && d.flesh < 2, `${d.flesh}`);
});

test('in the fight a blast takes its bite off your hull alone, past your shield and an aegis bubble, and a phase blink lets it by', () => {
  for (const [name, set, bite] of [['shield up', () => {}, GREAT.bite], ['aegis', (p) => { p.aegis = 500; p.aegisLeft = 60; }, GREAT.bite], ['unhit', (p, sim) => { sim.invincible = true; }, 0]]) {
    const { sim, me, on, until } = met({ me: [0, 0, -500] }), d = me.dmg;
    until('sound');
    set(me, sim);
    const was = [d.shield, d.hull, me.aegis], shot = on(3);
    near(was[1] - d.hull, bite * sim.difficulty.damage, 0.01, name);
    assert.deepEqual([d.shield, me.aegis], [was[0], was[2]], `${name}: untouched`);
    assert.equal(shot.filter((e) => e.type === 'organ' && e.what === 'bite').length, bite ? 1 : 0);
    assert.ok(!sim.boss.ai.fronts.some((f) => f.flown > 420 && f.kind === GREAT && f.bites.size === 0), 'it passed them');
  }
});

test('the spot is chosen as the horns shudder: fly on as you were and it meets you, turn and it does not', () => {
  for (const vel of [[0, 0, 0], [60, 0, 0], [-40, 30, 20]]) {
    const { boss, until, me, on } = met({ vel });
    until('shudder', { held: false });
    const { song } = boss.ai, spot = song.spot.clone(), at = me.flight.position.clone();
    const t = SOUND.tell + spot.distanceTo(song.from) / SPEED;
    near(spot.distanceTo(at.addScaledVector(V(...vel), t)), 0, 3, `${vel}`);
    assert.equal(song.who, me);
    const hit = on(t + 0.6, { held: false });
    assert.ok(hit.some((e) => e.type === 'organ' && e.what === 'bite'), `${vel} is met`);
  }
  const { boss, until, me, on } = met({ vel: [60, 0, 0] });
  until('shudder', { held: false });
  const spot = boss.ai.song.spot.clone();
  me.flight.velocity.set(0, 0, 0);
  on(0.9);
  assert.ok(boss.ai.song.spot.equals(spot), 'and it keeps to it, whatever you do');
});

test('a chord: every docked satellite\'s front at its own place, edge to edge round the great one, all there at once, and none straight up or down', () => {
  const { boss, until, sats } = met({ me: [0, 0, -500] });
  assert.equal(sats.length, 6);
  until('sound');
  const { fronts } = boss.ai, [great, ...small] = fronts, places = small.map((f) => f.from.clone().addScaledVector(f.dir, (f.due - boss.ai.sounded) * f.speed).sub(great.from).addScaledVector(great.dir, -(great.due - boss.ai.sounded) * SPEED));
  assert.deepEqual([fronts.length, great.kind, new Set(small.map((f) => f.kind)).size], [7, GREAT, 1]);
  for (const f of small) {
    assert.ok(f.speed >= SPEED && f.speed <= SOUND.fastest);
    near(f.due, great.due, 0.02, 'there with the great one');
  }
  const far = (great.due - boss.ai.sounded) * SPEED;
  for (const [i, p] of places.entries()) {
    const flown = (small[i].due - boss.ai.sounded) * small[i].speed;
    near(p.length(), wideAt(GREAT, far) + wideAt(SMALL, flown), 1, 'edge to edge');
    assert.equal(Math.sign(p.x), Math.sign(small[i].from.x - 2), 'on its own side');
    assert.ok(Math.abs(p.y) < p.length() * 0.75, 'up and down stay open');
  }
  assert.equal(new Set(PLACES.map((p) => `${p.side} ${p.up}`)).size, 6);
});

test('a chord strikes a ship once: a satellite\'s small bite, made up to the great one\'s if that catches it too', () => {
  for (const [name, off, bite] of [['both', 0, GREAT.bite], ['a satellite alone', 1, SMALL.bite]]) {
    const { sim, boss, until, me, on } = met({ me: [0, 0, -500] });
    until('sound');
    const [great, ...small] = boss.ai.fronts, f = small.find((x) => x.dir.x > great.dir.x), was = me.dmg.hull;
    const place = off ? f.from.clone().addScaledVector(f.dir, (f.due - sim.time) * f.speed) : V(0, 0, -500);
    for (let t = 0; t < 3.2; t += DT) { me.flight.position.copy(place); me.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim, { throttle: -1 })); boss.ai.wait = 9; }
    near(was - me.dmg.hull, bite * sim.difficulty.damage, 0.01, name);
    on(0);
  }
});

test('a hull that still rings from one sound is bitten one bite deeper by the next, and deeper by the one after, to its stage\'s most; quiet again, by one', () => {
  for (const [phase, most] of [[1, 2], [2, 6], [3, 6]]) {
    const { sim, boss, me } = met({ me: [0, 0, -500], phase }), io = { each: (fn) => fn(me), radius: () => 4, bite: (o, n) => bites.push(n) };
    const pass = (serial, kind = GREAT) => { const f = createFront({ kind, from: V(), spot: V(0, 0, -300), time: 0, serial }); f.flown = 295; stepFront(f, boss, 0.1, io); };
    let bites = [];
    me.flight.position.set(0, 0, -305);
    me.flight.velocity.set(0, 0, 0);
    for (let k = 1; k <= 8; k++) pass(k);
    assert.deepEqual(bites, Array.from({ length: 8 }, (_, k) => GREAT.bite * Math.min(k + 1, most)), `stage ${phase}`);
    bites = [];
    pass(8, SMALL);
    assert.deepEqual(bites, [SMALL.bite * most], 'two fronts of one sound bite alike');
    boss.ai.wait = boss.ai.rest = Infinity;
    me.flight.position.set(0, 0, 900); // out of every way
    for (let t = 0; t < RINGING.holds + 0.05; t += DT) { me.flight.position.set(0, 0, 900); sim.step(DT, controls(sim, { throttle: -1 })); }
    bites = [];
    me.flight.position.set(0, 0, -305);
    pass(9);
    assert.deepEqual(bites, [GREAT.bite], 'its ringing has died away');
  }
});

test('a sound that takes nothing, as you blink out of phase, leaves no ringing: the next to catch you is the first', () => {
  const { sim, boss, me, on, until } = met({ me: [0, 0, -500] }), was = me.dmg.hull;
  until('sound');
  sim.invincible = true;
  for (let t = 0; t < 3; t += DT) { on(DT); boss.ai.wait = 9; }
  assert.ok(boss.ai.fronts.every((f) => f.bites.has(me.id) || !f.great || f.kind !== GREAT) && me.dmg.hull === was, 'it passed');
  assert.ok(!(boss.ai.ringing.get(me.id)?.left > 0));
  sim.invincible = false;
  boss.ai.wait = 0;
  assert.deepEqual(on(4).filter((e) => e.type === 'organ' && e.what === 'bite').map((e) => e.deep), [1]);
});

test('a satellite broken in its berth leaves its place empty, and one stunned; with all of them gone the great horn sounds alone', () => {
  const { boss, until, sats, sim } = met();
  sats[1].alive = false;
  sats[4].stun = 9;
  until('sound');
  assert.equal(boss.ai.fronts.length, 5);
  for (const s of sats) s.alive = false;
  boss.ai.fronts.length = 0;
  until('sound');
  assert.deepEqual(boss.ai.fronts.map((f) => f.kind), [GREAT]);
  assert.ok(sim.boss);
});

test('inside 250 of its mouth the great horn is silent and its satellites sing at the one spot; with none left there is no sound', () => {
  const { boss, until, sats, on } = met({ me: [0, 0, -300] }); // the mouth is some 95 ahead of its middle
  until('sound');
  assert.deepEqual([boss.ai.fronts.length, boss.ai.fronts.every((f) => f.kind === SMALL)], [6, true]);
  const spots = boss.ai.fronts.map((f) => f.from.clone().addScaledVector(f.dir, (f.due - (f.due - f.from.distanceTo(V(0, 0, -300)) / f.speed)) * f.speed));
  for (const s of spots) near(s.distanceTo(V(0, 0, -300)), 0, 2);
  for (const s of sats) s.alive = false;
  boss.ai.song = null;
  assert.ok(!on(8).some((e) => e.type === 'organ' && (e.what === 'shudder' || e.what === 'sound')));
});

test('nothing for one behind it, or out of reach, or unseen; past 600 two great fronts at once', () => {
  for (const [name, me, set] of [['beside and behind', [700, 0, 300], () => {}], ['out of reach', [0, 0, -1500], () => {}], ['unseen', [0, 0, -500], hide]]) {
    const { sim, boss, on } = met({ me });
    set(sim.player);
    const heard = on(3.6, { each: () => { boss.flight.quaternion.identity(); boss.flight.position.set(0, 0, 0); } });
    assert.ok(!heard.some((e) => e.type === 'organ' && e.what === 'shudder'), name);
  }
  const { boss, until, me } = met({ me: [0, 0, -850], vel: [50, 0, 0] });
  until('sound', { held: false });
  const great = boss.ai.fronts.filter((f) => f.kind === GREAT);
  assert.equal(great.length, 2);
  assert.ok(great[0].dir.angleTo(great[1].dir) > 0.15, 'one where you are heading, one where you were');
  assert.ok(me.alive);
});

test('it sounds every 5 seconds, no two of its sounds due at one ship within 0.8 s of each other', () => {
  const { sim, boss, on } = met({ me: [0, 0, -560] }), at = [], due = new Map();
  on(35, { each: () => { for (const f of boss.ai.fronts) due.set(f.serial, f.due); if (boss.ai.song && boss.ai.song.t < -SOUND.tell + DT / 2 && at.at(-1) !== sim.time) at.push(sim.time); } });
  assert.ok(due.size >= 6 && due.size <= 7, `${due.size}`);
  const times = [...due.values()];
  assert.ok(times.every((t, i) => i === 0 || t - times[i - 1] >= SOUND.apart));
  // One closing at such a speed that a later sound would be there with the last: it waits.
  const b = met({ me: [0, 0, -900] });
  b.until('sound');
  b.boss.ai.wait = 0;
  b.sim.player.flight.position.set(0, 0, -900 + SPEED);
  b.on(DT, { held: false });
  assert.equal(b.boss.ai.song, null, 'held');
});

test('a sound under way comes though its horns\' mark goes unseen, and an EMP on the satellites drops theirs alone', () => {
  const { boss, sim, sats, until } = met();
  until('shudder');
  for (const s of sats) s.stun = 3;
  hide(sim.player);
  until('sound');
  assert.deepEqual(boss.ai.fronts.map((f) => f.kind), [GREAT]);
});

test('its turrets fire one bolt at a time, in turn, far faster at a ship close to its horns; and none when none bears', () => {
  for (const [phase, me, every] of [[1, [0, 0, -480], TURNS.every], [3, [0, 0, -480], TURNS.every], [1, [0, 0, -280], TURNS.near]]) {
    const { boss, on } = met({ guns: true, me, phase }), its = new Set(boss.parts.map((p) => p.id)); // not its guards' (organguards.test.js)
    on(4);
    const shots = [], by = new Set();
    const heard = on(16);
    for (const e of heard) if (e.type === 'shot' && its.has(e.id)) { shots.push(e); by.add(e.id); }
    near(shots.length, 16 / every, 1.6, `stage ${phase} at ${me}`);
    assert.ok(by.size >= 2, `${by.size} of them take turns`);
  }
  const far = met({ guns: true, me: [0, 0, -1050] });
  assert.ok(!far.on(6).some((e) => e.type === 'shot' && e.owner === 'enemy'));
});

test('no turret fires with the fort itself in its way, wherever you are: low down some have', () => {
  let blocked = 0, shots = 0;
  for (let i = 0; i < 40; i++) {
    const y = 1 - (2 * i + 1) / 40, a = i * 2.39996, r = Math.sqrt(1 - y * y), me = [Math.cos(a) * r * 440, y * 440, Math.sin(a) * r * 440];
    const { sim, boss, on } = met({ guns: true, me }), way = V(), seen = new Set();
    boss.ai.wait = Infinity;
    on(5, { each: () => {
      boss.flight.quaternion.identity();
      const shut = boss.parts.findIndex((g) => g.role === 'organgun' && g.ai.on && shipHit(boss, g.flight.position.clone().addScaledVector(way.set(...me).sub(g.flight.position).normalize(), 20), V(...me), 0.5, 1) !== null);
      if (shut >= 0) { blocked++; boss.ai.turn = shut; } // and its turn is next
      sim.projectiles.forEachActive((b) => {
        const bolt = `${b.index} ${b.serial}`;
        if (b.owner !== 'enemy' || seen.has(bolt)) return;
        seen.add(bolt);
        shots++;
        assert.equal(shipHit(boss, b.pos, b.pos.clone().addScaledVector(b.vel, 3), 0, 1), null, `through the fort at ${me.map(Math.round)}`);
      });
    } });
  }
  assert.ok(shots >= 70, `${shots} shots`);
  assert.ok(blocked > 0, 'some were on you through the fort, and held');
});

test('it goes for a wingman one time in four, says whose it is, and that wingman breaks out of its way', () => {
  const sim = bossSim({ boss: 'organ', ahead: 700, number: 8, seed: 3 }), marks = { you: 0, mate: 0 };
  let struck = 0, bites = 0, sung = 0;
  sim.invincible = true;
  const { boss } = sim;
  assert.equal(boss.role, 'organ');
  for (let t = 0; t < 90; t += DT) {
    for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
    boss.dmg.hull = boss.dmg.hullMax;
    const f = sim.player.flight;
    f.position.copy(boss.flight.position).add(V(0, 40, -520).applyQuaternion(boss.flight.quaternion));
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) {
      if (e.type !== 'organ') continue;
      if (e.what === 'shudder') { sung++; if (e.mate) { marks.mate++; assert.ok(sim.wing.some((w) => w.id === e.mate)); } else marks.you++; }
      if (e.what === 'bite' && e.mate) { bites++; if (boss.ai.fronts.some((x) => x.who.id === e.mate && x.bites.has(e.mate))) struck++; }
    }
  }
  assert.ok(marks.mate >= 4 && marks.you > 1.7 * marks.mate, `${JSON.stringify(marks)}`);
  assert.ok(struck <= marks.mate / 2, `struck by ${struck} of the ${marks.mate} meant for them`);
  assert.ok(bites / (sung * sim.wing.length) < 0.25, `with four of them flying beside you, each of ${sung} sounds struck ${(bites / sung).toFixed(2)} of them`);
});

test('the way out: up or down out of a chord, whichever is nearer; straight off the line of one alone; none with nothing coming', () => {
  const { boss, until, me } = met(), out = V();
  assert.ok(!wayOutOf(boss, me, out));
  until('shudder');
  me.flight.velocity.set(0, 5, 0);
  assert.ok(wayOutOf(boss, me, out) && out.y > 0.9, `${out.toArray()}`);
  me.flight.velocity.set(0, -5, 0);
  assert.ok(wayOutOf(boss, me, out) && out.y < -0.9);
  boss.ai.song.many = false;
  me.flight.velocity.set(20, 0, 0);
  assert.ok(wayOutOf(boss, me, out) && Math.abs(out.x) > 0.9, `${out.toArray()}`);
  boss.ai.song = null;
  // A loose satellite's that has aimed, at one who crosses: it meets them where its own, quicker sound does, so the way out is square to its line there and not on along their way.
  const sat = boss.parts.find((p) => p.role === 'organsat'), from = sat.flight.position, at = from.clone().add(V(0, 0, -350)), going = V(60, 0, 0);
  me.flight.position.copy(at);
  me.flight.velocity.copy(going);
  let t = 0.2;
  while (at.clone().addScaledVector(going, t).distanceTo(from) > LONE.speed * (t - 0.2)) t += 0.001;
  boss.ai.solo = { t: -0.2, who: me, sat, spot: at.clone().addScaledVector(going, t).add(V(0, -3, 0)), serial: 1 };
  assert.ok(wayOutOf(boss, me, out) && out.y > 0.9, `${out.toArray()}`);
  boss.ai.solo = null;
  me.flight.position.set(0, 300, -500);
  assert.ok(!wayOutOf(boss, me, out), 'well out of its way');
});

// The Storm Fort's last stage, all of it under its cloud, may take more than the Organ's: "Storm fort can hit too hard." (the owner, 29 December 2026)
test('at sector 8 one who never dodges loses more hull a minute than to a Storm Fort in the first two stages, and no stage takes less than the one before; one who heeds it all has a fight in every stage', () => {
  const [organ, fort, ace] = [['organ', 'strafer', [1, 2, 3]], ['stormfort', 'strafer', [1, 2]], ['organ', 'ace', [1, 2, 3]]].map(([boss, pilot, phases]) => phases.map((phase) => averaged(boss, phase, pilot, undefined, 8)));
  const said = (of) => of.map((r) => `${r.taken.toFixed(0)} (${r.hull.toFixed(0)})`).join(', ');
  assert.ok(fort.every((r, i) => organ[i].hull >= 1.05 * r.hull) && organ.every((r, i) => r.taken >= 400 && r.hull >= 220 && r.taken >= (organ[i - 1]?.taken ?? 0)), `never dodging: ${said(organ)}; a Storm Fort's first two: ${said(fort)}`);
  assert.ok(ace.every((r) => r.taken >= 60 && r.bitten <= 40), `heeding: ${said(ace)}`);
});

test('a pilot who heeds it loses at most 40 of hull a minute to sound at sector 8, one sound in five striking; one who never dodges is struck by seven in ten', () => {
  const flown = (pilot) => averaged('organ', 1, pilot, (sim) => { sim.difficulty = difficulty(8); sim.curve = 8; }, 8), ace = flown('ace'), strafer = flown('strafer');
  assert.ok(ace.bitten <= 40 && ace.sounded <= 0.2 * ace.sounds, `the ace: ${ace.bitten.toFixed(0)}, by ${ace.sounded.toFixed(1)} of ${ace.sounds.toFixed(1)}`);
  assert.ok(strafer.sounded >= 0.7 * strafer.sounds, `the strafer: by ${strafer.sounded.toFixed(1)} of ${strafer.sounds.toFixed(1)}`);
});
