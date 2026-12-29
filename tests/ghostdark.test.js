// The Ghost's veil (src/sim/ghostfight.js; docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §5 to §7): what it does as
// it fades, in the dark and as it strikes, its masts, how it is forced out, and that nothing gives it away meanwhile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { isShut } from '../src/sim/boss.js';
import { warned } from '../src/sim/bossquarry.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { STRIKE, WALL, goneDark, scannedAt } from '../src/sim/ghostfight.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { messageFor, wayTo } from '../src/ui/messages.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { bossBar, incomingMissiles, scanMark } from '../src/ui/hud.js';
import { bossSim } from './bossquarrykit.js';
import { dogfight, met } from './ghostkit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const SEEDS = [1, 2, 3, 4, 5, 6], VEILED = ['fade', 'dark', 'strike'];
const MASTS = (boss) => boss.parts.filter((p) => p.role === 'veilmast');
const down = (part) => { part.dmg.hull = 0; part.alive = false; };
/** `boss` as it goes into `mode`, `t` in: what comes before it done with. */
function into(sim, boss, mode, more = {}) {
  sim.step(DT, controls(sim));
  Object.assign(boss.ai, { mode, t: 0, lay: 0, burst: 0, flip: 0, kick: 0, veil: 99, gun: 99, up: 3, ...more });
  if (mode === 'dark') Object.assign(boss.ai.dark, { phase: (boss.phase ?? 1) - 1, cold: 0, kicks: 0, turnsIn: false, harm: 0 });
}
/** Steps on, you doing `hands`, until `boss` is out of `mode`: how long that took, and what happened. */
function through(sim, boss, mode, hands = {}) {
  const all = [];
  for (let t = 0; t < 12; t += DT) {
    sim.step(DT, controls(sim, hands));
    all.push(...sim.drainEvents());
    if (boss.ai.mode !== mode) return { t, all };
  }
  return { t: Infinity, all };
}
const hit = (sim, boss, amount) => sim.projectiles.spawn({ pos: boss.flight.position.clone().addScaledVector(upOf(boss.flight.quaternion, new Vector3()), 14), vel: upOf(boss.flight.quaternion, new Vector3()).multiplyScalar(-600).add(boss.flight.velocity), damage: amount, owner: 'player', life: 1, radius: 0.6 });

test('the dark is never over 6, 5 and 3 s by the phase it began in, nor over two fifths of a fight; sooner over once it has you ahead of it; and it kicks at least every 2.5 s', () => {
  const darks = [];
  for (const hand of ['average', 'good']) for (const seed of SEEDS) {
    let all = 0, dark = 0, now = null;
    dogfight({ hand, seed, each: (sim, boss) => {
      const { ai, hidden } = boss;
      all++;
      if (hidden) {
        if (!now) darks.push(now = { phase: boss.phase ?? 1, side: ai.dark.side, seed, hand, since: 0 });
        dark++;
        now.since = ai.kick > 0 ? 0 : now.since + DT;
        now.long = ai.t;
        assert.ok(now.since <= 2.5, `${now.since.toFixed(1)} s with nothing to see`);
        assert.ok(ai.t <= [6, 5, 3][now.phase - 1] + 2 * DT, `${ai.t.toFixed(2)} s from phase ${now.phase}`);
      } else if (now) {
        if (ai.mode === 'strike') {
          assert.ok(ai.soft > 3, 'soft as it shows itself');
          now.whole = MASTS(boss).every((m) => m.alive);
        }
        now = null;
      }
    } });
    assert.ok(dark < 0.4 * all, `${((100 * dark) / all).toFixed(0)}% of it dark`);
  }
  const whole = darks.filter((d) => d.whole);
  assert.ok(darks.length > 24 && whole.length > 6, `${darks.length} darks`);
  for (const d of whole) assert.ok(d.long >= [4.3, 3.3, 1.6][d.phase - 1] - 2 * DT, `over in ${d.long.toFixed(2)} s`);
  assert.ok(whole.some((d) => d.long < [6, 5, 3][d.phase - 1] - 0.3), 'none sooner');
  darks.forEach((d, i) => { if (darks[i - 1]?.seed === d.seed && darks[i - 1].hand === d.hand) assert.equal(d.side, -darks[i - 1].side, 'to the other side each time'); });
});

test('a dark goes by the phase it began in, whatever ends in it', () => {
  const { sim, boss } = met({ seed: 3 });
  into(sim, boss, 'dark');
  sim.step(DT, controls(sim));
  boss.phase = 3;
  sim.player.flight.position.addScaledVector(forwardOf(sim.player.flight.quaternion, new Vector3()), -800);
  assert.ok(through(sim, boss, 'dark').t > 5.8);
});

test('each kick swings its way round, and between them that bends slowly: a wisp says where it was', () => {
  const { sim, boss } = met({ seed: 2 }), way = new Vector3(), v = boss.flight.velocity;
  into(sim, boss, 'dark');
  let coasts = 0;
  while (boss.ai.mode === 'dark') {
    way.copy(v);
    const kicking = boss.ai.kick > 0;
    sim.step(DT, controls(sim));
    if (kicking || boss.ai.kick > 0 || boss.ai.dark.turnsIn || !boss.hidden) continue;
    coasts++;
    assert.ok(way.angleTo(v) < 0.62 * DT && way.angleTo(v) > 0.4 * DT, `${(way.angleTo(v) / DT).toFixed(2)} a second`);
  }
  assert.ok(coasts > 100);
});

test('it can be hit in the dark as in the light: a shot that meets it hurts it', () => {
  const { sim, boss } = met({}), d = boss.dmg;
  into(sim, boss, 'dark');
  d.shield = 0;
  for (let i = 0; i < 4; i++) {
    const was = d.hull;
    hit(sim, boss, 20);
    for (let k = 0; k < 6; k++) sim.step(DT, controls(sim));
    assert.ok(boss.hidden && d.hull < was, `hit ${i}`);
  }
});

test('it drops four torpedoes as it fades, for whom it is after, and looses nothing from the dark nor in the warning of a strike', () => {
  let torpedoes = 0, fades = 0, walls = 0;
  for (const seed of SEEDS) {
    let was = '';
    dogfight({ seed, each: (sim, boss, lost, events) => {
      const { ai } = boss;
      if (ai.mode === 'dark' && was === 'fade') fades++;
      for (const e of events) {
        if (e.type === 'missile' && e.owner === 'enemy') {
          torpedoes++;
          assert.ok(ai.mode === 'fade', `a torpedo in ${ai.mode}`);
        }
        if (e.type === 'shot' && e.id === boss.id) assert.ok(!VEILED.includes(ai.mode));
        if (e.type === 'ghost' && e.what === 'wall') {
          walls++;
          assert.ok(was === 'strike');
        }
      }
      was = ai.mode;
    } });
  }
  assert.ok(fades >= 12 && Math.abs(torpedoes - 4 * fades) <= 4 * SEEDS.length, `${torpedoes} in ${fades} fades`);
  assert.ok(walls >= 12);
  const { sim, boss } = met({});
  into(sim, boss, 'strike');
  boss.ai.walls = 1;
  assert.ok(through(sim, boss, 'strike').t >= STRIKE.tell - 2 * DT);
});

/** A wall at you standing still 150 ahead of it, you put `side` and `up` off its middle: what you lose. */
function walled({ gun = true, at = [0, 0], strike = 1 } = {}) {
  const { sim, boss } = met({}), f = sim.player.flight, d = sim.player.dmg;
  into(sim, boss, 'strike', { t: STRIKE.tell - DT / 2, fired: 0, walls: 1, strikes: strike });
  if (!gun) down(boss.parts.find((p) => p.role === 'nose'));
  boss.flight.velocity.set(0, 0, 0);
  f.velocity.set(0, 0, 0);
  boss.flight.quaternion.identity();
  f.position.copy(boss.flight.position).add(new Vector3(0, 0, -150));
  d.shield = 0;
  const hull = d.hull;
  sim.step(DT, controls(sim, { throttle: -1 }));
  const shells = [];
  sim.projectiles.forEachActive((p) => { if (p.kind === 'shell') shells.push(p); });
  boss.alive = false; // nothing more of it
  f.position.addScaledVector(rightOf(boss.flight.quaternion, new Vector3()), at[0]).addScaledVector(upOf(boss.flight.quaternion, new Vector3()), at[1]);
  for (let t = 0; t < 1.5; t += DT) {
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { throttle: -1 }));
  }
  return { lost: hull - d.hull, shells: shells.length };
}

test('a strike is twelve shells and one gap, another place each time: in it you are not touched', () => {
  const places = [0.5, 1.5, 2.5, 3.5].map((i) => [WALL.wide * Math.cos((i * Math.PI) / 2), WALL.wide * Math.sin((i * Math.PI) / 2)]), gaps = new Set();
  for (let strike = 0; strike < 4; strike++) {
    const lost = places.map((at) => walled({ at, strike }).lost), safe = lost.findIndex((x) => x === 0);
    assert.equal(lost.filter((x) => x === 0).length, 1, `strike ${strike}: ${lost}`);
    gaps.add(safe);
  }
  assert.equal(gaps.size, 4);
  assert.equal(walled().shells, 12);
  assert.ok(walled().lost > 0, 'its middle is never the gap');
  assert.ok(walled({ gun: false }).shells < 8, 'with its nose guns gone, every other shell is missing');
});

test('in its last phase a strike is two walls, 0.9 s apart, not the same place empty', () => {
  const { sim, boss } = met({}), at = [], gaps = [];
  boss.phase = 3;
  boss.dmg.hull = 0.2 * boss.dmg.hullMax;
  into(sim, boss, 'dark', { t: 2.99, phase: 3 });
  boss.ai.phase = 3;
  for (let t = 0; t < 4; t += DT) {
    sim.step(DT, controls(sim));
    for (const did of boss.ai.did) if (did.what === 'wall') gaps.push(did.gap);
    for (const e of sim.drainEvents()) if (e.type === 'ghost' && e.what === 'wall' && e.id === boss.id) at.push(t);
  }
  assert.equal(at.length, 2);
  assert.ok(Math.abs(at[1] - at[0] - STRIKE.again) < 2 * DT);
  assert.notEqual(gaps[0], gaps[1]);
});

test('each mast gone takes a second off its darks, down to 1.6; with all four gone it strikes in plain sight, with the same warning, and drops nothing', () => {
  const lasts = [0, 1, 2, 3, 4].map((n) => {
    const { sim, boss } = met({ seed: 3 });
    into(sim, boss, 'dark');
    boss.ai.dark.harm = -1e9;
    MASTS(boss).slice(0, n).forEach(down);
    sim.player.flight.position.addScaledVector(forwardOf(sim.player.flight.quaternion, new Vector3()), -800); // far off: it is as long as it may be
    return through(sim, boss, 'dark').t;
  });
  [6, 5, 4, 3, 2].forEach((most, i) => assert.ok(Math.abs(lasts[i] - most) < 0.1, `${i} gone: ${lasts[i].toFixed(2)}`));
  let strikes = 0;
  for (const seed of SEEDS) {
    let was = '';
    dogfight({ seed, seconds: 60, each: (sim, boss, lost, events) => {
      const { ai, hidden } = boss;
      MASTS(boss).forEach((p) => p.alive && down(p));
      assert.ok(!hidden && ai.mode !== 'fade');
      assert.ok(!events.some((e) => e.type === 'missile' && e.owner === 'enemy'));
      strikes += ai.mode === 'strike' && was !== 'strike';
      if (was === 'strike' && ai.mode !== 'strike') assert.ok(ai.t === 0);
      was = ai.mode;
    } });
  }
  assert.ok(strikes >= 12, `${strikes} strikes`);
});

test('its masts can be hit only while they stand: from the fade until 3 s after a strike', () => {
  const { sim, boss } = met({}), [mast] = MASTS(boss);
  sim.step(DT, controls(sim));
  assert.ok(isShut(mast));
  into(sim, boss, 'fade', { up: 0 });
  sim.step(DT, controls(sim));
  assert.ok(!isShut(mast));
  while (boss.ai.mode !== 'strike') sim.step(DT, controls(sim));
  while (boss.ai.mode === 'strike') sim.step(DT, controls(sim));
  let t = 0;
  for (; !isShut(mast) && t < 5; t += DT) sim.step(DT, controls(sim));
  assert.ok(Math.abs(t - 3) < 0.05, `${t.toFixed(2)} s`);
});

test('hit for 8% of its hull in one dark it is forced out, 2.5 s in at the soonest: stunned, soft and there to be seen; at a sealed hull too', () => {
  for (const sealed of [false, true]) {
    const { sim, boss } = met({}), { ai, dmg } = boss;
    into(sim, boss, 'dark');
    dmg.shield = 0;
    if (sealed) dmg.staying.seal = 9;
    hit(sim, boss, 0.04 * dmg.hullMax);
    let t = 0;
    for (; t < 1; t += DT) sim.step(DT, controls(sim));
    assert.ok(boss.hidden);
    hit(sim, boss, 0.045 * dmg.hullMax);
    for (; boss.hidden && t < 6; t += DT) sim.step(DT, controls(sim));
    assert.ok(Math.abs(t - 2.5) < 0.05, `out at ${t.toFixed(2)}`);
    assert.ok(boss.stun > 1.9 && ai.soft > 0 && boss.parts.every((p) => !p.hidden));
    const says = sim.drainEvents().filter((e) => e.type === 'ghost' && e.what === 'forced');
    assert.equal(says.length, 1);
    const knee = dmg.staying.knee;
    for (let s = 0; s < 3.9; s += DT) {
      sim.step(DT, controls(sim));
      assert.equal(dmg.staying.knee, knee, 'soft while stunned and after');
      assert.ok(!sim.drainEvents().some((e) => (e.type === 'shot' && e.id === boss.id) || e.type === 'missile'));
    }
    for (let s = 0; s < 0.2; s += DT) sim.step(DT, controls(sim));
    assert.ok(dmg.staying.knee < knee && isShut(MASTS(boss)[0]) === (ai.up <= 0), 'soft for 4 s in all');
  }
  const { sim, boss } = met({});
  into(sim, boss, 'dark');
  hit(sim, boss, 0.05 * boss.dmg.hullMax);
  through(sim, boss, 'dark');
  assert.notEqual(boss.ai.mode, 'hunt', 'hit for less, it goes on');
});

test('a blast that meets it and its parts counts once toward forcing it out', () => {
  const { sim, boss } = met({}), { ai } = boss;
  into(sim, boss, 'dark');
  sim.step(DT, controls(sim));
  sim.ordnance.spawn({ kind: 'flak', pos: boss.flight.position.clone(), vel: boss.flight.velocity.clone(), damage: 40, blast: 60, life: DT / 2, owner: 'player', speed: 1 });
  for (let i = 0; i < 5; i++) sim.step(DT, controls(sim));
  assert.ok(ai.dark.harm > 20 && ai.dark.harm <= 40, `${ai.dark.harm} of 40`);
});

test('a burn on it gives nothing of it away in the dark, and counts', () => {
  const { sim, boss } = met({}), { ai } = boss;
  into(sim, boss, 'dark');
  boss.dmg.shield = 0;
  boss.burn = { dps: 5, left: 3, puff: 0, kind: null };
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim));
  assert.ok(ai.dark.harm > 4);
  assert.equal(ai.struck, -Infinity);
});

test('its last mast lost as it fades, it goes no further into the dark: it strikes', () => {
  const { sim, boss } = met({});
  into(sim, boss, 'fade');
  MASTS(boss).forEach(down);
  through(sim, boss, 'fade');
  assert.deepEqual([boss.ai.mode, boss.ai.lifts, boss.hidden ?? false], ['strike', true, false]);
});

test('an EMP breaks its veil at once, fading or dark', () => {
  for (const mode of ['fade', 'dark']) {
    const sim = openSpace(arena({ secondaries: [{ id: 'emp', level: 1 }] })), boss = landed(sim.spawnBoss(new Vector3(0, 0, -90), 'ghost'));
    into(sim, boss, mode);
    boss.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { secondary: true }));
    for (let i = 0; i < 4; i++) sim.step(DT, controls(sim));
    assert.ok(!boss.hidden && boss.stun > 1.5, mode);
  }
});

test('at a phase\'s end it fades, at once or, on your tail, once it has let you go, and at its first\'s after three jumps; with no mast left it does not', () => {
  const next = (mode, masts = 4, ends = 2) => {
    const { sim, boss } = met({}), seen = [];
    into(sim, boss, mode, { runs: 9 });
    boss.phase = ends;
    boss.ai.phase = ends - 1;
    boss.ai.jump.next = ends === 1 ? boss.ai.jump.next : 99; // its clock is not what this is about
    MASTS(boss).slice(masts).forEach(down);
    if (mode === 'chase') Object.assign(boss.ai.tail, { rest: 0, near: false, lost: 0, slow: 0, work: 0 });
    sim.step(DT, controls(sim));
    boss.phase = ends + 1;
    for (let t = 0; t < 20 && seen.at(-1) !== 'fade'; t += DT) {
      sim.step(DT, controls(sim));
      if (seen.at(-1) !== boss.ai.mode) seen.push(boss.ai.mode);
    }
    return seen;
  };
  assert.deepEqual(next('hunt'), ['fade']);
  assert.deepEqual(next('run'), ['fade']);
  assert.deepEqual(next('chase'), ['chase', 'over', 'run', 'fade']);
  for (const mode of ['run', 'chase']) assert.equal(next(mode, 4, 1).at(-1), 'fade', `its first's, in a ${mode}`);
  const first = next('hunt', 4, 1);
  assert.deepEqual([first.slice(0, 8), first.at(-1)], [['hunt', 'jump', 'landed', 'jump', 'landed', 'jump', 'landed', 'hunt'], 'fade']);
  assert.ok(!next('hunt', 0).includes('fade'));
});

/** You with `ship` and `loadout`, and a Ghost held `off` ahead of you in the dark, or in sight: `seconds` of it, `each(sim, boss, events)` a step. */
function held({ dark, off = 160, side = 0, ship, loadout = {}, seconds = 3, hands = () => ({}), each = () => {} }) {
  const sim = openSpace(arena(loadout, {}, 5, ship ? { ship } : {})), boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'ghost')), f = sim.player.flight;
  sim.step(DT, controls(sim));
  for (let t = 0; t < seconds; t += DT) {
    Object.assign(boss.ai, { mode: dark ? 'dark' : 'run', t: 0.5, runs: 99, veil: 99, gun: 99, kick: 0, lay: 0, burst: 0, steady: 9 });
    boss.ai.dark.cold = 9;
    boss.ai.dark.harm = 0;
    boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), off).addScaledVector(rightOf(f.quaternion, new Vector3()), side);
    boss.flight.velocity.copy(f.velocity);
    sim.step(DT, controls(sim, { throttle: 0.5, ...hands(sim, boss, t) }));
    each(sim, boss, sim.drainEvents());
  }
  return { sim, boss };
}
/** What `of(sim, boss, events)` counts over a Ghost held in sight and in the dark (after the first step of it): `[seen, dark]`. */
const both = (options, of) => [false, true].map((dark) => {
  let n = 0, i = 0;
  held({ ...options, dark, each: (sim, boss, events) => { if (i++ > 1) n += Number(of(sim, boss, events)); } });
  return n;
});
/** …is something in sight, and nothing in the dark. */
const givesNothing = (what, options, of) => {
  const [seen, dark] = both(options, of);
  assert.ok(seen > 0, `${what}: in sight, ${seen}`);
  assert.equal(dark, 0, `${what} in the dark`);
};

test('in the dark it is no target: no ring, no lead, no warm sight, nor on a part of it', () => {
  givesNothing('a target', {}, (sim) => sim.player.target !== null);
  givesNothing('a lead', {}, (sim) => sim.player.hasLead);
  givesNothing('a warm sight', {}, (sim) => sim.player.onTarget);
});

test('in the dark no shot of yours is bent onto it', () => {
  const askew = (sim) => ({ fire: true, aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()) });
  givesNothing('a bent shot', { side: 6, hands: askew }, (sim, boss, events) => events.some((e) => e.type === 'shot' && e.id === sim.player.id && Math.abs(e.dir.clone().dot(rightOf(sim.player.flight.quaternion, new Vector3()))) > 0.02));
});

test('in the dark a missile finds no lock, and those in the air fly straight on', () => {
  givesNothing('a lock', { loadout: { secondaries: [{ id: 'seeker', level: 1 }] }, hands: () => ({ secondary: true }) }, (sim, boss, events) => events.some((e) => e.type === 'lock'));
  const { sim, boss } = met({});
  sim.step(DT, controls(sim));
  boss.flight.position.set(300, 0, -300);
  const vel = new Vector3(0, 0, -80);
  sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(0, 0, -60), vel: vel.clone(), damage: 1, life: 9, turnRate: 2, speed: 80, target: boss, targetId: boss.id, owner: 'player' });
  into(sim, boss, 'dark');
  sim.step(DT, controls(sim));
  let shot = null;
  sim.ordnance.forEachActive((o) => { if (o.owner === 'player') shot = o; });
  const way = shot.vel.clone();
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim));
  assert.ok(boss.hidden && way.angleTo(shot.vel) < 1e-6);
  assert.equal(shot.target, null);
});

test('in the dark it has no mark on the radar, nor an arrow; a scanner\'s pulse shows for a second where it was, and does not follow it', () => {
  const spots = (sim, boss) => {
    const out = createBlips(), n = radarBlips(sim, sim.player.flight, incomingMissiles(sim), out);
    return out.slice(0, n).filter((b) => b.shape === 'diamond' || b.shape === 'dot').length;
  };
  givesNothing('a radar mark', {}, spots);
  const scan = { seconds: 5, hands: (sim, boss, t) => { if (t > 1 && !(sim.scan > 0)) sim.scan = 10; } };
  let found = null, stood = 0;
  held({ ...scan, dark: true, each: (sim, boss) => {
    if (!boss.hidden) return;
    assert.equal(spots(sim, boss), 0);
    assert.equal(scanMark(boss), null);
    const at = scannedAt(boss, sim.time);
    if (!at) return;
    assert.ok(sim.scan > 0);
    found ??= at.clone();
    assert.ok(at.equals(found), 'it stands still');
    stood += DT;
  } });
  assert.ok(Math.abs(stood - 1) < 0.05, `${stood.toFixed(2)} s`);
  assert.deepEqual([goneDark({ role: 'ghost', hidden: true }), goneDark({ role: 'veilwing', hidden: true })], [true, false]);
});

test('in the dark nothing that fires by itself fires at it: turrets, drones', () => {
  const tracks = { hull: 1, engines: 1, boost: 1, rate: 1, range: 1, damage: 1, hangar: 1, turrets: 1 };
  const ship = (side, id) => shipStats({ ...startingProgress(7), side, ship: id, fleet: { [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
  const byItself = (sim, boss, events) => events.some((e) => (e.type === 'shot' && (e.turret || e.drone)) || (e.type === 'mortarFire' && e.turret));
  givesNothing('a turret', { ship: ship('hegemony', 'ironclad'), off: 20, side: 130 }, byItself);
  givesNothing('a drone', { ship: ship('compact', 'shepherd'), off: 140, seconds: 5, hands: () => ({ fire: true }) }, byItself);
});

test('in the dark your squadron holds its fire, and does not turn toward it', () => {
  const fires = (dark) => {
    const sim = bossSim({ boss: 'ghost', seed: 2 });
    let n = 0, turned = 0;
    sim.step(DT, controls(sim));
    for (const e of sim.enemies) if (e !== sim.boss && e.mount?.host !== sim.boss) e.alive = false;
    for (let t = 0; t < 30; t += DT) {
      sim.boss.flight.position.copy(sim.player.flight.position).add(new Vector3(0, 40, -160));
      sim.boss.dmg.hull = sim.boss.dmg.hullMax;
      Object.assign(sim.boss.ai, { mode: dark ? 'dark' : 'run', t: 0.5, runs: 99, veil: 99, gun: 99, kick: 0, lay: 0, burst: 0 });
      Object.assign(sim.boss.ai.dark, { cold: 9, harm: 0 });
      sim.step(DT, controls(sim, { throttle: 0.2, fire: true }));
      const events = sim.drainEvents();
      if (t < 1) continue;
      n += events.filter((e) => e.owner === 'wing' && ['shot', 'arc', 'missile', 'beam'].includes(e.type)).length;
      turned += sim.wing.some((w) => w.mind.foe?.role === 'ghost' || w.mind.foe?.mount?.host === sim.boss);
    }
    return [n, turned];
  };
  const [seen] = fires(false), [dark, turned] = fires(true);
  assert.ok(seen > 0, `${seen} shots in sight`);
  assert.deepEqual([dark, turned], [0, 0]);
});

test('passing close by it in the dark is told by nothing', () => {
  const passed = (dark) => {
    let calls = 0;
    const sim = openSpace(arena()), boss = landed(sim.spawnBoss(new Vector3(0, 0, -120), 'ghost')), f = sim.player.flight;
    sim.step(DT, controls(sim));
    const at = new Vector3(0, 10, f.position.z - 90);
    for (let t = 0; t < 3; t += DT) {
      Object.assign(boss.ai, { mode: dark ? 'dark' : 'run', t: 0.5, runs: 99, veil: 99, gun: 99, kick: 0 });
      Object.assign(boss.ai.dark, { cold: 9, harm: 0 });
      f.velocity.set(0, 0, -150);
      f.quaternion.identity();
      boss.flight.position.copy(at);
      boss.flight.velocity.set(0, 0, 0);
      boss.flight.quaternion.identity();
      sim.step(DT, controls(sim, { throttle: 1 }));
      calls += sim.drainEvents().filter((e) => e.type === 'closeCall').length;
    }
    return calls;
  };
  assert.deepEqual([passed(false), passed(true)], [1, 0]);
});

test('its bar stands in the dark, its name dimmed, and falls as you hit it', () => {
  const { sim, boss } = met({});
  sim.step(DT, controls(sim));
  assert.equal(bossBar(sim).veiled, false);
  into(sim, boss, 'dark');
  sim.step(DT, controls(sim));
  const was = bossBar(sim);
  assert.equal(was.veiled, true);
  boss.dmg.shield = 0;
  hit(sim, boss, 40);
  for (let i = 0; i < 6; i++) sim.step(DT, controls(sim));
  assert.ok(bossBar(sim).hull < was.hull);
});

test('it is told in the comms alone: the first fade, and which side a strike comes from', () => {
  const said = [];
  for (const seed of SEEDS) dogfight({ seed, seconds: 60, each: (sim, boss, lost, events) => {
    for (const e of events) if (e.type === 'ghost' && (e.what === 'fade' || e.what === 'strike' || e.what === 'forced' || e.what === 'wall')) {
      const words = messageFor(e, sim);
      if (words) assert.deepEqual(Object.keys(words), ['news']);
      said.push(`${e.what}: ${words?.news.text ?? ''}`);
    }
  } });
  assert.equal(said.filter((x) => x === 'fade: GONE DARK · WATCH FOR ITS WISPS').length, SEEDS.length);
  assert.ok(said.filter((x) => x.startsWith('strike: THREE GHOSTS · ')).length >= 2 * SEEDS.length);
  const { sim, boss } = met({}), alone = { type: 'ghost', what: 'strike', id: boss.id, pos: boss.flight.position.clone() }; // in plain sight, its masts gone
  assert.match(messageFor(alone, sim).news.text, /^GHOST · AHEAD/);
  assert.ok(said.filter((x) => x.startsWith('wall') || x.startsWith('forced')).every((x) => x.endsWith(': ')));
  const from = { position: new Vector3(), quaternion: openSpace(arena()).player.flight.quaternion.clone().identity() };
  assert.deepEqual([[-9, 9, -9], [9, 0, 0], [0, -9, 0], [0, 0, 9], [1, 1, -9], [-9, 1, 9], [2, 9, 9], [1, -9, 9]].map((p) => wayTo(new Vector3(...p), from)), ['HIGH LEFT', 'RIGHT', 'LOW', 'BEHIND', 'AHEAD', 'BEHIND LEFT', 'HIGH BEHIND', 'LOW BEHIND']);
});

test('with its masts gone a strike in plain sight is told as whose it is', () => {
  let mates = 0, yours = 0;
  for (const seed of SEEDS) {
    const sim = bossSim({ boss: 'ghost', seed });
    MASTS(sim.boss).forEach(down);
    for (let t = 0; t < 90 && sim.boss?.alive; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      for (const s of [sim.player, ...sim.wing, sim.boss]) s.dmg.hull = s.dmg.hullMax;
      for (const e of sim.drainEvents()) if (e.type === 'ghost' && e.what === 'strike') {
        const { on } = sim.boss.ai.marks.strike;
        assert.equal(sim.boss.ai.lifts, false);
        assert.equal(e.mate, on === null || on === sim.player ? undefined : on.id);
        if (e.mate) mates++;
        else yours++;
      }
    }
  }
  assert.ok(mates > 0 && yours > 0, `${mates} for a wingman, ${yours} for you`);
});

test('the wingman its strike is for shot down, its shells are for nobody', () => {
  let lost = 0;
  for (const seed of SEEDS) {
    const sim = bossSim({ boss: 'ghost', seed });
    let gone = false;
    for (let t = 0; t < 90 && sim.boss?.alive; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      for (const s of [sim.player, ...sim.wing]) s.dmg.hull = s.dmg.hullMax;
      const events = sim.drainEvents(), { ai } = sim.boss, on = ai.marks?.strike?.on;
      if (gone) assert.ok(!events.some((e) => e.type === 'ghost' && e.what === 'wall'));
      if (ai.mode !== 'strike') gone = false;
      else if (on?.alive && ai.t > 0.5) {
        on.alive = false;
        gone = true;
        lost++;
      }
    }
  }
  assert.ok(lost > 0);
});

test('with a squadron a strike is a wingman\'s now and then: its torpedoes, its place and its shells, named in the comms', () => {
  let mates = 0, yours = 0, torpedoes = 0;
  for (const seed of SEEDS) {
    const sim = bossSim({ boss: 'ghost', seed });
    let mark = null;
    for (let t = 0; t < 90 && sim.boss?.alive; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      for (const s of [sim.player, ...sim.wing]) s.dmg.hull = s.dmg.hullMax;
      const events = sim.drainEvents();
      for (const e of events) if (e.type === 'ghost' && e.what === 'strike') {
        if (e.mate === undefined) yours++;
        else {
          mates++;
          mark = sim.wing.find((w) => w.id === e.mate);
          assert.match(messageFor(e, sim).news.text, /^GHOST ON /);
        }
      }
      sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy' && sim.wing.includes(o.target)) { torpedoes++; assert.ok(warned(sim.boss, o.target, sim.time), 'its warning stands while it flies'); } });
    }
  }
  assert.ok(mates >= 2 && yours >= 6 && torpedoes > 0, `${mates} at a wingman, ${yours} at you`);
});
