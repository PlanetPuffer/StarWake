// The Organ's satellites loose (docs/superpowers/specs/2026-12-25-organ-design.md §2, PR 3): when they leave their berths and how
// they fly; the sound each makes by itself, its aim taken late and from its own side, and fewer of them with fewer standing; their
// own small cannons, in the berths and out; and the great horns' own rhythm, which goes by hull alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BERTHS, STATIONS, UNIT } from '../src/gen/warships/organlayout.js';
import { shipHit } from '../src/sim/boss.js';
import { GREAT, SMALL, SPEED, soundFor, wayOutOf } from '../src/sim/organfront.js';
import { LEAVES, LONE, SOUND } from '../src/sim/organfight.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const V = (...p) => new Vector3(...p);
const near = (a, b, within, what = '') => assert.ok(Math.abs(a - b) <= within, `${what} ${a} is not ${b}`);
const hide = (p) => Object.defineProperty(p, 'stormed', { get: () => true, set() {} });
/** An Organ in open space, at rest, its horns at you: `me` from its middle, held there or flying at `vel`; `phase`: how far worn; `out`: its satellites already at their stations. */
function met({ me = [0, 0, -500], vel = [0, 0, 0], guns = false, phase = 1, out = false } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(V(), 'organ'));
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e4;
  const still = () => { boss.flight.quaternion.identity(); boss.flight.position.set(0, 0, 0); boss.flight.velocity.set(0, 0, 0); };
  still();
  for (const p of boss.parts) if (p.role === 'organgun') p.alive = false;
  const sats = boss.parts.filter((p) => p.role === 'organsat');
  if (!guns) for (const s of sats) s.fireCooldown = Infinity;
  boss.phase = phase;
  boss.dmg.hull = boss.dmg.hullMax * [1, 0.8, 0.5][phase - 1];
  const f = sim.player.flight, events = [];
  f.position.set(...me);
  const on = (seconds, { held = true, each = () => {}, free = false } = {}) => {
    const from = events.length;
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      if (held) f.position.set(...me);
      f.velocity.set(...vel);
      if (!free) still();
      sim.step(DT, controls(sim, { throttle: -1 }));
      if (!held) f.velocity.set(...vel);
      events.push(...sim.drainEvents().map((e) => ({ ...e, time: sim.time })));
      each();
    }
    return events.slice(from);
  };
  const until = (what, options, most = 30) => { for (let t = 0; t < most; t += DT) { const e = on(DT, options).find(is(what)); if (e) return e; } return assert.fail('never'); };
  if (out) { boss.ai.age = LEAVES.after; on(LEAVES.flight + 2 * DT); }
  return { sim, boss, on, until, me: sim.player, sats };
}
const is = (what) => (e) => e.type === 'organ' && e.what === what; // a satellite's own: 'fill' as it starts to shudder, 'aim', 'sing'
const station = (i) => V(...STATIONS[i]).multiplyScalar(UNIT), berthed = (s, i) => s.flight.position.distanceTo(V(...BERTHS[i].at).multiplyScalar(UNIT)) < 8;

test('they leave at 80% of its hull, or 50 s after it arrives, whichever is first, and are at their stations 3 s later', () => {
  const worn = met();
  worn.on(5);
  assert.ok(worn.sats.every(berthed), 'docked till then');
  worn.boss.phase = 2;
  const left = worn.until('leave');
  assert.ok(left.first);
  worn.on(LEAVES.flight / 2);
  assert.ok(worn.sats.every((s, i) => !berthed(s, i) && s.flight.position.distanceTo(station(i)) > 10), 'on their way');
  worn.on(LEAVES.flight / 2 + 0.05);
  worn.sats.forEach((s, i) => near(s.flight.position.distanceTo(station(i)), 0, 1, `satellite ${i + 1}`));
  const slow = met();
  assert.ok(!slow.on(LEAVES.after - 0.5).some((e) => e.what === 'leave'));
  assert.ok(slow.on(1).some((e) => e.what === 'leave'));
  assert.equal(slow.on(20).filter((e) => e.what === 'leave').length, 0, 'once');
});

test('on their way out they go into neither the fort nor one another, and their stations turn with it', () => {
  const { boss, sats, on } = met({ phase: 2 }), at = V();
  on(LEAVES.flight + 0.1, { each: () => {
    sats.forEach((s, i) => {
      if (s.ai.out > 0.3) assert.equal(shipHit(boss, s.flight.position, at.copy(s.flight.position).addScalar(0.01), 13, 1), null, `satellite ${i + 1} in the fort, ${s.ai.out.toFixed(2)} out`);
      for (const o of sats.slice(i + 1)) assert.ok(o.flight.position.distanceTo(s.flight.position) > 29, `${i + 1} and another ${s.ai.out.toFixed(2)} out`);
    });
  } });
  on(6, { free: true, each: () => { sats.forEach((s, i) => near(s.flight.position.distanceTo(station(i).applyQuaternion(boss.flight.quaternion).add(boss.flight.position)), 0, 1)); } });
});

test('one destroyed in its berth never flies; one shot down on its way or out there is gone for good, and pays nothing', () => {
  const { sim, boss, sats, on } = met();
  sats[2].alive = false;
  const was = sats[2].flight.position.clone();
  boss.phase = 2;
  on(1.5);
  assert.ok(sats[2].flight.position.equals(was));
  const { score } = sim, shot = V().copy(sats[0].flight.position);
  for (let n = 0; n < 400 && sats[0].alive; n++) { // your own bolts, at one in flight
    if (n % 5 === 0) sim.projectiles.spawn({ pos: V().copy(sats[0].flight.position).add(V(0, -40, -40)), vel: V(0, 1, 1).setLength(420), damage: 10, owner: 'player', life: 1, radius: 1, source: sim.player.id });
    on(DT);
  }
  assert.ok(!sats[0].alive && !shot.equals(sats[0].flight.position), 'shot down on its way');
  assert.equal(sim.score, score);
  on(10);
  assert.deepEqual(sats.map((s) => s.alive), [false, true, false, true, true, true]);
});

test('no chord with none docked: the great horns alone, every 5, 9 and 8 s by its hull; and none sings by itself before it is there', () => {
  for (const [phase, every] of [[2, 9], [3, 8]]) {
    const { on, boss } = met({ phase });
    assert.ok(!on(LEAVES.flight - 0.1).some(is('fill')), 'not on their way');
    const great = on(42, { each: () => assert.ok(boss.ai.fronts.every((f) => !f.many)) }).filter((e) => e.what === 'sound' && e.great);
    near((great.at(-1).time - great[0].time) / (great.length - 1), every, 0.35, `stage ${phase}`);
  }
  const { on } = met({ out: true }), early = on(24).filter((e) => e.what === 'sound' && e.great); // out by the clock, the hull whole
  near((early.at(-1).time - early[0].time) / (early.length - 1), 5, 0.35, 'by the clock');
});

test('out there they sound one at a time, in turn, every 5 s with six and the slower the fewer are left: 10 with three, 30 with one', () => {
  for (const [left, every] of [[6, 5], [3, 10], [1, 30]]) {
    const { sim, boss, sats, on } = met({ out: true, phase: 2 }), who = [];
    sats.slice(left).forEach((s) => { s.alive = false; });
    let was = null;
    const heard = on(Math.max(40, every * 4), { each: () => { const { solo } = boss.ai; if (solo && solo !== was) who.push(sats.indexOf(solo.sat)); was = solo; } }).filter(is('sing'));
    near((heard.at(-1).time - heard[0].time) / (heard.length - 1), every, 0.12 * every, `${left} left`);
    assert.equal(new Set(who.slice(0, left)).size, left, `each in its turn: ${who}`);
    assert.ok(sim.player.alive);
  }
  const none = met({ out: true, phase: 2 });
  for (const s of none.sats) s.alive = false;
  const after = none.on(20);
  assert.ok(!after.some(is('fill')) && after.some((e) => e.what === 'sound' && e.great), 'with none the great horns carry on alone');
});

test('each takes its spot half a second into its shudder, or a tenth of one close by, from where it is itself: fly on as you were and it meets you', () => {
  for (const [me, vel, aims] of [[[0, 0, -520], [0, 0, 0], LONE.aims], [[0, 30, -560], [50, 10, 0], LONE.aims], [null, [0, 0, 0], LONE.soon]]) {
    const { sim, boss, sats, on, until } = met({ me: me ?? station(1).add(V(0, 0, -150)).toArray(), vel, out: true, phase: 2 });
    if (!me) sats.forEach((s, i) => { s.alive = i === 1; });
    boss.ai.wait = Infinity; // the great horns hold their peace
    until('fill', { held: false });
    const from = sim.time - DT;
    until('aim', { held: false });
    near(sim.time - from, aims, 1.5 * DT, `${me}`);
    const { solo } = boss.ai, spot = solo.spot.clone(), { sat } = solo;
    until('sing', { held: false });
    near(sim.time - from, SOUND.tell, 1.5 * DT);
    const f = boss.ai.fronts.at(-1);
    assert.ok(f.kind === SMALL && f.speed === LONE.speed && f.from.distanceTo(sat.flight.position) < 6, 'from its own place');
    assert.ok(f.from.clone().addScaledVector(f.dir, spot.distanceTo(f.from)).distanceTo(spot) < 0.1);
    assert.ok(on(4, { held: false }).some((e) => e.type === 'organ' && e.what === 'bite' && Math.abs(e.took - e.deep * SMALL.bite * sim.difficulty.damage) < 0.01), 'and it bites');
  }
});

test('what you do before it takes its spot it knows, what you do after it does not', () => {
  const { boss, me, until, on } = met({ vel: [0, 0, 0], out: true, phase: 2 });
  boss.ai.wait = Infinity;
  until('fill');
  me.flight.position.set(0, 60, -500);
  on(LONE.aims + DT, { held: false });
  near(boss.ai.solo.spot.distanceTo(V(0, 60, -500)), 0, 3);
  me.flight.position.set(0, 160, -500);
  const { spot } = boss.ai.solo, was = spot.clone();
  on(0.3, { held: false });
  assert.ok(spot.equals(was));
});

test('no two sounds for you are due within 0.8 s, the great horns\' and the satellites\' together', () => {
  const { boss, on } = met({ me: [0, 60, -430], out: true, phase: 3 }), due = new Map();
  on(90, { each: () => { for (const f of boss.ai.fronts) due.set(f.serial, f.due); } });
  const times = [...due.values()].sort((a, b) => a - b);
  assert.ok(times.length >= 20, `${times.length}`);
  times.forEach((t, i) => assert.ok(i === 0 || t - times[i - 1] >= SOUND.apart - 0.02, `${(t - times[i - 1]).toFixed(2)}`));
});

test('nor are they when you weave, circle or come and go: a satellite whose aim would crowd another sound holds its shudder till it does not', () => {
  const flown = { weaving: (t) => [150 * Math.sin(t * 0.4), 60, -380 + 100 * Math.sin(t * 0.6)], 'in and out': (t) => [40, 60, -390 + 90 * Math.sin(t * 0.7)], circling: (t) => [300 * Math.sin(t * 0.25), 40, -300 * Math.cos(t * 0.25)] };
  for (const [name, at] of Object.entries(flown)) for (const phase of [2, 3]) {
    const me = at(0), vel = [0, 0, 0], { boss, on } = met({ me, vel, out: true, phase }), due = new Map();
    let t = 0;
    on(90, { each: () => {
      for (const f of boss.ai.fronts) due.set(f.serial, f.due);
      t += DT;
      const next = at(t);
      next.forEach((x, i) => { vel[i] = (x - me[i]) / DT; me[i] = x; });
    } });
    const times = [...due.values()].sort((a, b) => a - b);
    assert.ok(times.length >= 20, `${name}: ${times.length}`);
    times.forEach((d, i) => assert.ok(i === 0 || d - times[i - 1] >= SOUND.apart - 0.02, `${name}, stage ${phase}: ${(d - times[i - 1]).toFixed(2)}`));
  }
});

test('one stunned or shot down as it shudders does not sing, before it has aimed or after', () => {
  for (const when of ['fill', 'aim']) for (const lose of [(s) => { s.stun = 40; }, (s, sim) => { s.dmg.shield = 0; s.dmg.hull = 0.1; sim.projectiles.spawn({ pos: V(0, 0, -30).add(s.flight.position), vel: V(0, 0, 400), damage: 999, owner: 'player', life: 1, radius: 0.6 }); }]) {
    const { sim, boss, until, on } = met({ me: [0, 0, -520], out: true, phase: 2 });
    boss.ai.wait = Infinity;
    until(when);
    const { sat } = boss.ai.solo;
    lose(sat, sim);
    const after = on(SOUND.tell + 0.3);
    assert.ok(!sat.alive || sat.stun > 0, 'lost');
    assert.ok(!after.some((e) => is('sing')(e) && e.sat === sat.id), `${when}: dropped`);
  }
});

test('one in flight is as fast as it looks, so a shot led by its speed meets it; and at its station as its fort turns', () => {
  const me = [0, 0, -500], { sats, on } = met({ me, phase: 2 }), was = sats.map(() => V());
  const goes = (seconds, options) => {
    let fastest = 0;
    on(2 * DT, options);
    sats.forEach((s, i) => was[i].copy(s.flight.position));
    on(seconds, { ...options, each: () => sats.forEach((s, i) => {
      const moved = V().copy(s.flight.position).sub(was[i]).divideScalar(DT);
      was[i].copy(s.flight.position);
      fastest = Math.max(fastest, moved.length());
      assert.ok(moved.distanceTo(s.flight.velocity) < 4, `${moved.toArray().map(Math.round)} but ${s.flight.velocity.toArray().map(Math.round)}`);
    }) });
    return fastest;
  };
  assert.ok(goes(2.5) > 60);
  on(1);
  me.splice(0, 3, 500, 0, 0); // off to its side: it turns to you
  on(0.5, { free: true });
  assert.ok(goes(2, { free: true }) > 20, 'swung round with it');
});

test('an EMP drops the shudder under way, a stunned one\'s turn goes to the next and the rest sing slower; unseen, or out of their reach, none does', () => {
  const { boss, sats, until, on } = met({ out: true, phase: 2 });
  boss.ai.wait = Infinity;
  until('fill');
  const { sat } = boss.ai.solo;
  sat.stun = 60;
  assert.ok(!on(SOUND.tell + 0.2).some((e) => is('sing')(e) && e.sat === sat.id), 'dropped');
  const heard = on(40, { each: () => assert.notEqual(boss.ai.solo?.sat, sat) }).filter(is('sing'));
  near((heard.at(-1).time - heard[0].time) / (heard.length - 1), 6, 0.3, 'five sing');
  for (const s of sats) s.stun = 9;
  on(1.2);
  assert.ok(!on(6).some(is('fill')));
  for (const [me, set] of [[[0, 0, -520], hide], [[0, 0, -1300], () => {}]]) {
    const far = met({ me, out: true, phase: 2 });
    far.boss.ai.solo = null;
    set(far.me);
    assert.ok(!far.on(5).some(is('fill')), `${me}`);
  }
  const close = met({ me: station(1).add(V(0, 0, -60)).toArray(), out: true, phase: 2 });
  close.on(14, { each: () => assert.notEqual(close.boss.ai.solo?.sat, close.sats[1], 'nor one too near') });
});

test('behind it, where its horns cannot reach, the satellites still sing at you', () => {
  const { on } = met({ me: [0, 0, 420], out: true, phase: 2 }), heard = on(24);
  assert.ok(heard.filter(is('sing')).length >= 4 && !heard.some((e) => e.what === 'sound' && e.great));
});

test('its board is on whom it sings at, and a stunned one turns no more', () => {
  const me = [120, 80, -560], { boss, sats, until, on } = met({ me, out: true, phase: 2 });
  on(3);
  until('aim');
  const { sat } = boss.ai.solo, off = () => V(0, 0, -1).applyQuaternion(sat.flight.quaternion).angleTo(V(120, 80, -560).sub(sat.flight.position));
  assert.ok(off() < 0.1, `${off().toFixed(2)}`);
  assert.ok(V(0, 1, 0).applyQuaternion(sat.flight.quaternion).y > 0.7, 'and it stands upright');
  for (const s of sats) s.stun = 5;
  const was = sats.map((s) => s.mount.rest.clone());
  boss.ai.solo = null;
  me.splice(0, 3, -300, 60, -420); // you go elsewhere
  on(1);
  sats.forEach((s, i) => assert.ok(s.mount.rest.angleTo(was[i]) < 1e-3));
  for (const s of sats) s.stun = 0;
  on(1);
  assert.ok(sats.every((s, i) => s.mount.rest.angleTo(was[i]) > 0.1), 'and does once it is itself again');
});

test('their own cannons fire from the berths and out there, 4 a bolt, each at most every 6 s, within 500, never through the fort', () => {
  for (const [name, options] of [['docked', { me: [0, 0, -470] }], ['out', { me: [0, 0, -440], out: true, phase: 2 }], ['over it', { me: [0, 330, 60], out: true, phase: 2 }]]) {
    const { sim, boss, sats, on } = met({ ...options, guns: true }), seen = new Set(), by = new Map(), me = V(...options.me);
    boss.ai.wait = boss.ai.rest = Infinity;
    on(48, { each: () => sim.projectiles.forEachActive((b) => {
      if (b.owner !== 'enemy' || seen.has(`${b.index} ${b.serial}`)) return;
      seen.add(`${b.index} ${b.serial}`);
      by.set(b.source, (by.get(b.source) ?? 0) + 1);
      near(b.damage, 4 * sim.difficulty.damage, 0.01, 'a bolt');
      const way = V().copy(b.vel).normalize();
      assert.equal(shipHit(boss, V().copy(b.pos).addScaledVector(way, 20), V().copy(b.pos).addScaledVector(way, 400), 0, 1), null, `${name}: through the fort`);
      const to = V().copy(me).sub(b.pos), off = to.addScaledVector(way, -to.dot(way)).length();
      assert.ok(off < 25, `${name}: at you, ${off.toFixed(0)} off`);
    }) });
    assert.ok([...by.values()].filter((n) => n >= 4).length >= 3, `${name}: ${by.size} of them fire`);
    for (const [id, n] of by) assert.ok(sats.some((s) => s.id === id) && n <= 9 && (name === 'over it' || n >= 4), `${name}: ${n} in 48 s of ${sats.map((s) => by.get(s.id) ?? 0)}`);
  }
  const { on } = met({ me: [0, 0, -1000], guns: true, out: true, phase: 2 });
  assert.ok(!on(6).some((e) => e.type === 'shot' && e.owner === 'enemy'), 'out of reach');
});

test('one that has chosen you is pointed to where it stands, when what else is for you is in sight; the way out of it is known once it has aimed', () => {
  const { sim, boss, until, me } = met({ me: [0, 0, -300], out: true, phase: 2 }), at = V(), out = V();
  boss.ai.wait = Infinity;
  until('fill');
  const { sat } = boss.ai.solo;
  assert.ok(soundFor(sim, me, at, (p) => p.distanceTo(sat.flight.position) < 1) && at.distanceTo(sat.flight.position) < 1);
  assert.equal(soundFor(sim, me, at, () => false), null);
  const front = (x) => ({ who: me, from: V(x, 0, -300), dir: V(-Math.sign(x), 0, 0), flown: 0 });
  boss.ai.fronts.splice(0, Infinity, front(200), front(-400));
  assert.ok(soundFor(sim, me, at, (p) => p.x < 0) && at.x === -400, 'the nearer is in sight: the arrow is for the other');
  boss.ai.fronts.length = 0;
  assert.equal(wayOutOf(boss, me, out), 0, 'nobody can tell yet');
  until('aim');
  const left = wayOutOf(boss, me, out);
  assert.ok(left > 0.5, `${left}`);
  near(out.dot(V().copy(boss.ai.solo.spot).sub(sat.flight.position).normalize()), 0, 0.05, 'square off its line');
});

test('one in four of theirs goes for a wingman, said as theirs, and a wingman gets out of the way: six fights', () => {
  const marks = { you: 0, mate: 0 };
  let struck = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = bossSim({ boss: 'organ', ahead: 700, number: 8, seed }), { boss } = sim, meant = new Set();
    sim.invincible = true;
    for (let t = 0; t < 100; t += DT) {
      for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax;
      for (const p of boss.parts) p.dmg.hull = p.dmg.hullMax;
      boss.dmg.hull = 0.7 * boss.dmg.hullMax;
      const f = sim.player.flight;
      f.position.copy(boss.flight.position).add(V(0, 40, -520).applyQuaternion(boss.flight.quaternion));
      f.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) {
        if (is('fill')(e)) marks[e.mate ? 'mate' : 'you']++;
        if (e.type === 'organ' && e.what === 'bite' && e.mate && boss.ai.fronts.some((x) => !x.great && x.kind !== GREAT && x.who.id === e.mate && x.bites.has(e.mate) && !meant.has(x.serial) && meant.add(x.serial))) struck++;
      }
    }
  }
  const share = marks.mate / (marks.mate + marks.you);
  assert.ok(share > 0.17 && share < 0.33 && marks.mate >= 15, JSON.stringify(marks));
  assert.ok(struck <= marks.mate / 2, `struck by ${struck} of ${marks.mate}`);
});
