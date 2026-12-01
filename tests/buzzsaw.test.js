// The buzzsaw (docs/superpowers/specs/2026-11-26-small-machines-design.md, PR 3): a small machine carrying the
// Ironmaw's saw ring (as a part of its own, `buzzblade`) across its nose. It circles in on the player, revs (its tell),
// dashes, and grinds while its saw stays on them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import {
  BUZZ_CLOSE, BUZZ_CONE, BUZZ_CONTACT, BUZZ_FLOOR, BUZZ_GRIND, BUZZ_HOLD, BUZZ_ORBIT, BUZZ_TELL, ROLE_STATS, sawRevs,
} from '../src/sim/ai.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { WAVE_WEIGHT, extraGroup, planWave, planWaves, roleMix } from '../src/sim/run.js';
import { MAX_ENEMIES, POINTS, createSim } from '../src/sim/world.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, planSideShip } from '../src/gen/sidekits.js';
import { dangerous } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { markOf } from '../src/ui/sidemarks.js';
import { sawGlow } from '../src/render/actors.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, arena, controls } from './simkit.js';

const STATS = ROLE_STATS.buzzsaw;
const BLADE = ROLE_STATS.buzzblade;
const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;
const ofType = (events, type) => events.filter((e) => e.type === type);
const health = (sim) => sim.player.dmg.shield + sim.player.dmg.hull;

/** A quiet arena with a mortal player (a deep hull, no shield regen) at the origin facing -Z. */
function quiet(seed = 5) {
  const sim = arena({}, {}, seed);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e5;
  d.regenTimer = Infinity;
  sim.player.flight.position.set(0, 0, 0);
  return sim;
}
const stillPlayer = (sim) => { sim.player.flight.position.set(0, 0, 0); sim.player.flight.velocity.set(0, 0, 0); };

/** Step `seconds`, calling `each()` before each step for its controls (or the player's own heading); every event. */
function steps(sim, seconds, each = () => controls(sim)) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, each() ?? controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A buzzsaw at `at` held there, nose to -Z (it still thinks and spins), and the hold. */
function heldSaw(sim, at) {
  const e = sim.spawnEnemy('buzzsaw', at.clone());
  const q = e.flight.quaternion.clone();
  const hold = () => {
    e.flight.position.copy(at);
    e.flight.velocity.set(0, 0, 0);
    e.flight.quaternion.copy(q);
  };
  return { e, saw: e.parts[0], hold };
}

test("the buzzsaw's numbers: armoured, 60 hull and no shield, 160 points; its saw grinds 6 a touch every 0.3 s, shoving 20", () => {
  assert.equal(STATS.class, 'armoured');
  assert.deepEqual([STATS.hull, STATS.shield, STATS.fireInterval], [60, 0, Infinity]);
  assert.equal(POINTS.buzzsaw, 160);
  assert.deepEqual({ ...BUZZ_CONTACT }, { damage: 6, shove: 20, rest: 0.3 });
  assert.equal(BLADE.contact, BUZZ_CONTACT);
  assert.deepEqual([BLADE.class, BLADE.spin, BLADE.relay, BLADE.untargeted], ['armoured', 12, 0.5, true]);
  assert.equal(POINTS.buzzblade, undefined, 'its saw scores nothing of its own');
  assert.deepEqual([BUZZ_ORBIT, BUZZ_CLOSE, BUZZ_FLOOR, BUZZ_TELL, BUZZ_GRIND, BUZZ_HOLD], [140, 20, 60, 0.5, 1.5, 12]);
  assert.ok(Math.abs(BUZZ_CONE - (15 * Math.PI) / 180) < 1e-12);
});

test('it hosts its saw as any host does: one saw on its nose, riding it as it flies, though it is no boss', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('buzzsaw', new Vector3(0, 0, -300));
  assert.equal(sim.boss, null);
  assert.equal(e.parts.length, 1);
  const [saw] = e.parts;
  assert.equal(saw.role, 'buzzblade');
  assert.equal(saw.mount.host, e);
  assert.ok(sim.enemies.includes(saw));
  const off = () => saw.flight.position.clone().sub(e.flight.position).applyQuaternion(e.flight.quaternion.clone().invert());
  const was = off();
  assert.ok(was.z < -0.4 * e.radius && Math.abs(was.x) < 1e-6, `across its nose: ${was.toArray()}`);
  steps(sim, 2, () => { stillPlayer(sim); });
  assert.ok(off().distanceTo(was) < 1e-6, 'it rides its host as the host flies');
  assert.ok(e.flight.position.distanceTo(new Vector3(0, 0, -300)) > 50, 'and it flew');
});

test('its saw spins at 12 a second; stunned, it stops and hurts nothing', () => {
  const sim = quiet();
  const { e, saw, hold } = heldSaw(sim, new Vector3(0, 0, -300));
  steps(sim, 1, () => { hold(); stillPlayer(sim); });
  assert.ok(Math.abs(Math.abs(saw.mount.spin) - BLADE.spin) < 0.1, `${saw.mount.spin}`);
  saw.stun = e.stun = 2;
  const spin = saw.mount.spin, before = health(sim);
  const events = steps(sim, 1, () => {
    hold();
    sim.player.flight.position.copy(saw.flight.position).addScaledVector(saw.mount.up, 2);
    sim.player.flight.velocity.set(0, 0, 0);
  });
  assert.equal(saw.mount.spin, spin, 'stopped');
  assert.equal(ofType(events, 'contact').length, 0);
  assert.equal(health(sim), before);
});

test('touching its saw grinds: a touch every 0.3 s, 6 each (times the damage scale), about 20 a second, each shoving the player off its face', () => {
  const sim = quiet();
  const { saw, hold } = heldSaw(sim, new Vector3(0, 0, -300));
  const before = health(sim);
  let shoved = 0;
  const events = steps(sim, 3, () => {
    hold();
    sim.player.flight.position.copy(saw.flight.position).addScaledVector(saw.mount.up, 2);
    sim.player.flight.velocity.set(0, 0, 0);
  });
  const touches = ofType(events, 'contact');
  assert.ok(touches.length >= 10 && touches.length <= 11, `${touches.length} touches in 3 s`);
  assert.ok(touches.every((v) => v.role === 'buzzblade' && v.id === saw.id));
  const taken = before - health(sim);
  assert.ok(Math.abs(taken - touches.length * BUZZ_CONTACT.damage * sim.difficulty.damage) < 1e-6, `took ${taken}`);
  assert.ok(Math.abs(taken / 3 - 20) < 2.5, `${(taken / 3).toFixed(1)} a second`);
  sim.player.flight.position.copy(saw.flight.position).addScaledVector(saw.mount.up, 2);
  sim.player.flight.velocity.set(0, 0, 0);
  saw.touched = -Infinity;
  sim.step(DT, controls(sim));
  shoved = sim.player.flight.velocity.dot(saw.mount.up);
  assert.ok(Math.abs(shoved) > 0.9 * BUZZ_CONTACT.shove, `shoved ${shoved.toFixed(1)} off its face`);
});

/**
 * A buzzsaw from 300 off a still player: its circle (orbit) as it goes, the angle it sweeps round them while on it,
 * and its first rev, dash and bite.
 */
function approach(seed) {
  const sim = quiet(seed);
  const e = sim.spawnEnemy('buzzsaw', new Vector3(80 * (seed - 2), 20, -300));
  const out = { orbits: [], swept: 0, rev: null, dash: null, bite: null, contacts: 0, revOrbit: null, revCourse: null, revAt: null };
  let prev = null;
  for (let i = 0; i < Math.round(12 / DT) && out.bite === null; i++) {
    stillPlayer(sim);
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    const rel = e.flight.position.clone();
    if (e.ai.mode === 'circle') {
      out.orbits.push([sim.time, e.ai.orbit, rel.length()]);
      if (rel.length() < BUZZ_ORBIT + 25) {
        if (prev) out.swept += new Vector3(prev.x, 0, prev.z).angleTo(new Vector3(rel.x, 0, rel.z));
        prev = rel;
      }
    }
    if (out.rev === null && ofType(events, 'sawRev').length) {
      out.rev = sim.time;
      out.revOrbit = e.ai.orbit;
      out.revAt = rel.length();
      out.revCourse = e.flight.velocity.angleTo(rel.clone().negate());
    }
    if (out.dash === null && e.ai.mode === 'dash') out.dash = sim.time;
    out.contacts += ofType(events, 'contact').length;
    if (e.ai.mode === 'grind') out.bite = sim.time;
  }
  return out;
}

test('it circles in: round the player at 140, its circle closing 20 a second to 60; then, its course on them, it revs and dashes and bites', () => {
  for (const seed of [1, 2, 3]) {
    const a = approach(seed);
    const label = `seed ${seed}`;
    assert.ok(a.orbits.every(([, o], k) => k === 0 || o <= a.orbits[k - 1][1]), `${label}: its circle only closes`);
    const closing = a.orbits.filter(([, o]) => o < BUZZ_ORBIT - 1 && o > BUZZ_FLOOR + 1);
    const [t0, o0] = closing[0], [t1, o1] = closing.at(-1);
    assert.ok(Math.abs((o0 - o1) / (t1 - t0) - BUZZ_CLOSE) < 0.5, `${label}: closing ${((o0 - o1) / (t1 - t0)).toFixed(1)} a second`);
    assert.ok(closing.every(([, o, d]) => d < o + 30), `${label}: on its circle as it closes`);
    assert.ok(a.swept > Math.PI / 2, `${label}: it swept ${(a.swept * 57.3).toFixed(0)}° round them`);
    assert.ok(a.rev !== null && a.revOrbit === BUZZ_FLOOR, `${label}: it revs once its circle is down to its floor`);
    assert.ok(a.revCourse < BUZZ_CONE, `${label}: its course ${(a.revCourse * 57.3).toFixed(1)}° off them`);
    assert.ok(a.revAt < BUZZ_FLOOR + 10, `${label}: from ${a.revAt.toFixed(0)}`);
    assert.ok(a.dash !== null && Math.abs(a.dash - a.rev - BUZZ_TELL) < 2 * DT, `${label}: it dashes a tell after it revs`);
    assert.ok(a.bite !== null && a.bite - a.rev < 1.5, `${label}: and bites a still player`);
    assert.ok(a.contacts >= 1, label);
  }
});

test('it grinds a cruising player for at most its grind, touching again and again, then swings out to circle again', () => {
  const sim = quiet(2);
  const e = sim.spawnEnemy('buzzsaw', new Vector3(0, 30, -400));
  let grind = null, during = 0, after = null;
  for (let i = 0; i < Math.round(30 / DT) && after === null; i++) {
    sim.step(DT, controls(sim, { throttle: 1 }));
    const touches = ofType(sim.drainEvents(), 'contact').length;
    if (e.ai.mode === 'grind') {
      grind ??= sim.time;
      during += touches;
    } else if (grind !== null) after = { mode: e.ai.mode, orbit: e.ai.orbit, at: sim.time };
  }
  assert.ok(grind !== null, 'it bit');
  assert.ok(during >= 3, `${during} touches as it ground`);
  assert.ok(after.at - grind <= BUZZ_GRIND + 0.1, `ground ${(after.at - grind).toFixed(2)} s`);
  assert.equal(after.mode, 'circle');
  assert.ok(after.orbit > BUZZ_ORBIT - 1, `its circle back out to ${after.orbit.toFixed(1)}`);
});

test('its tell: it revs (a sawRev, its saw blazing, its edge arrow warning) before it dashes; stunned, it breaks off', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('buzzsaw', new Vector3(0, 20, -300));
  const [saw] = e.parts;
  assert.equal(sawRevs(e), false);
  assert.equal(dangerous(e), false, 'circling: no tell');
  const calm = sawGlow(saw, 0.3);
  let rev = null;
  for (let i = 0; i < Math.round(12 / DT) && rev === null; i++) {
    stillPlayer(sim);
    sim.step(DT, controls(sim));
    rev = sim.drainEvents().find((v) => v.type === 'sawRev') ?? null;
  }
  assert.ok(rev, 'it revved');
  assert.equal(rev.id, e.id);
  assert.ok(rev.pos.distanceTo(saw.flight.position) < 1e-6, 'from its saw');
  assert.equal(e.ai.mode, 'rev');
  assert.ok(sawRevs(e) && dangerous(e), 'its tell is up');
  assert.ok(sawGlow(saw, 0.3) > calm, 'its saw blazes');
  e.stun = 1;
  saw.stun = 1;
  assert.equal(sawRevs(e), false, 'stunned: no tell');
  assert.equal(sawGlow(saw, 0.3), 0.05, 'its saw dark');
  sim.step(DT, controls(sim));
  assert.equal(e.ai.mode, 'circle', 'its rev broken off, it swings out');
  assert.ok(e.ai.orbit > BUZZ_ORBIT - 1, `its circle back out to ${e.ai.orbit.toFixed(1)}`);
});

test('it goes down like any ship, its saw with it, unscored; the saw takes no room of its own', () => {
  const sim = quiet();
  const { e, saw, hold } = heldSaw(sim, new Vector3(0, 0, -300));
  assert.deepEqual(sim.enemies.filter((x) => !x.mount), [e]);
  e.dmg.hull = 0.001;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -800, 0), damage: 1e3, owner: 'player', life: 1, radius: 0.6 });
  const events = steps(sim, 0.2, () => { hold(); stillPlayer(sim); });
  assert.equal(e.alive, false);
  assert.equal(saw.alive, false, 'with its host');
  assert.deepEqual(ofType(events, 'kill').map((k) => k.role), ['buzzsaw'], 'only its host scores');
});

test('its saw takes no room under MAX_ENEMIES: as many buzzsaws fly as any other ship', () => {
  const sim = quiet();
  for (let k = 0; k < MAX_ENEMIES; k++) assert.ok(sim.spawnEnemy('buzzsaw', new Vector3(40 * k, 0, -300)), `buzzsaw ${k + 1}`);
  assert.equal(sim.enemies.length, 2 * MAX_ENEMIES, 'each with its saw');
  assert.equal(sim.spawnEnemy('buzzsaw', new Vector3(0, 40, -300)), null, 'and no more');
});

test('the waves: buzzsaws join the mix from sector 6 at 0.04 (from the rammers and minelayers), at most two a wave', () => {
  for (let s = 1; s <= 5; s++) assert.equal(share(roleMix(s), 'buzzsaw'), 0, `sector ${s}`);
  for (const s of [6, 9]) {
    assert.equal(share(roleMix(s), 'buzzsaw'), 0.04);
    assert.deepEqual(['dart', 'strafer', 'rammer', 'minelayer'].map((r) => share(roleMix(s), r)), [0.3, 0.2, 0.06, 0.04], "the darts' and strafers' room stays the creatures' (see mixShift)");
    assert.ok(Math.abs(roleMix(s).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
  }
  assert.equal(WAVE_WEIGHT.buzzsaw ?? 1, 1);
  let seen = 0;
  for (let seed = 1; seed <= 400; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'belt')) {
      const n = wave.filter((g) => g.role === 'buzzsaw').length;
      assert.ok(n <= 2, `${n} buzzsaws in a wave`);
      seen += n;
    }
  }
  assert.ok(seen > 20, `buzzsaws fly: ${seen}`);
  const only = [['buzzsaw', 1]];
  assert.deepEqual(planWave(createRng(1), only, 4).map((g) => g.role), ['buzzsaw', 'buzzsaw', 'dart'], 'past its cap, a dart pack');
  assert.equal(extraGroup(createRng(1), only, [{ role: 'buzzsaw', count: 1 }, { role: 'buzzsaw', count: 1 }]).role, 'dart', "a relay's call keeps the cap");
});

test('determinism: the same seed flies a buzzsaw the same way, touch for touch', () => {
  const fly = () => {
    const sim = createSim({ seed: 77, environment: 'belt', tuning: TUNING_DEFAULTS });
    sim.invincible = true;
    const e = sim.spawnEnemy('buzzsaw', new Vector3(-30, 10, -320));
    const touches = [], modes = [];
    for (let i = 0; i < 30 / DT; i++) {
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      for (const v of sim.drainEvents()) if (v.type === 'contact' || v.type === 'sawRev') touches.push([v.type, Math.round(sim.time * 60)]);
      if (modes.at(-1) !== e.ai.mode) modes.push(e.ai.mode);
    }
    return { at: e.flight.position.toArray(), saw: e.parts[0].mount.spin, touches, modes };
  };
  const a = fly(), b = fly();
  assert.deepEqual(a, b);
  assert.ok(a.touches.some(([type]) => type === 'sawRev'), 'it revved');
  assert.ok(a.modes.includes('dash'), 'it dashed');
});

test("its look: each side's in its radius, a lit eye and engines, its saw (ripper or grinder) on a mount across its nose; amber", () => {
  const saws = new Set();
  for (const side of RAIDER_SIDES) for (let seed = 1; seed <= 20; seed++) {
    const plan = planSideShip(createRng(seed), 'buzzsaw', side), at = `${side} ${seed}`;
    const [lo, hi] = ROLE_RADIUS.buzzsaw;
    assert.ok(plan.radius >= lo && plan.radius <= hi, at);
    assert.ok(plan.parts.some((p) => p.kind === 'eye' && p.material === 'glow'), `${at}: a lit eye`);
    assert.ok(plan.engines.length >= 1, at);
    assert.equal(plan.mounts.length, 1, at);
    const [m] = plan.mounts;
    assert.equal(m.kind, 'buzzblade', at);
    assert.ok(m.pos[2] < -0.5 && m.pos[0] === 0, `${at}: on its nose, on its centre line`);
    const sim = quiet();
    saws.add(sim.spawnEnemy('buzzsaw', new Vector3(0, 0, -300), undefined, seed, { side }).parts[0].plan.design);
  }
  assert.deepEqual([...saws].sort(), ['grinder', 'ripper']);
  assert.deepEqual(ROLE_RADIUS.buzzsaw, [2.8, 3.4]);
  assert.equal(typeColor('buzzsaw'), TYPE_COLORS.amber);
});

test('its Encounters entry: last in Machines, with its tip, its saw as its part and where it is found', () => {
  const machines = ENCOUNTER_SECTIONS.find((s) => s.title === 'Machines');
  assert.deepEqual(machines.ids, ['pulsedrone', 'scavenger', 'buzzsaw']);
  assert.equal(ENCOUNTER_SECTIONS[0].title, 'Ships', 'Ships stays first');
  const f = encounterFacts('buzzsaw');
  assert.equal(f.name, 'Buzzsaw');
  assert.equal(f.section, 'Machines');
  assert.match(f.description, /circles in/);
  assert.match(f.tip, /boost/);
  assert.match(f.tip, /EMP/);
  assert.deepEqual(f.weaknesses.map((w) => w.layer), ['armoured']);
  assert.deepEqual([f.hull, f.shield, f.points], [60, 0, 160]);
  assert.equal(f.found.from, 6);
  assert.deepEqual(f.found.places, ['Every environment']);
  assert.equal(f.elite, null, 'no kit, no elites');
  assert.equal(f.color, TYPE_COLORS.amber);
  assert.deepEqual(f.parts.map((p) => [p.role, p.name]), [['buzzblade', 'Saw']]);
  assert.match(f.parts[0].description, /grinds/);
});

test("its variants: each side's hull with each saw, labelled", () => {
  for (const side of RAIDER_SIDES) {
    const variants = encounterVariants('buzzsaw', {}, side);
    assert.deepEqual(variants.map((v) => v.key).sort(), [`${side}-buzzsaw-grinder`, `${side}-buzzsaw-ripper`]);
    assert.ok(variants.every((v) => !v.elite && v.side === side), side);
  }
  assert.ok(encounterVariants('buzzsaw', {}, 'compact').some((v) => v.label === 'Compact · ripper saw'));
});

test('the radar shows it in its side’s mark, its amber on its lights; its edge arrow warns through its rev, dash and grind', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('buzzsaw', new Vector3(0, 0, -300));
  const out = createBlips();
  const n = radarBlips(sim, { position: sim.player.flight.position, quaternion: sim.player.flight.quaternion }, [], out);
  assert.ok(e.parts.some((p) => p.role === 'buzzblade' && sim.enemies.includes(p)), 'its saw rides it');
  assert.equal(n, 1, 'one blip: its saw adds none');
  const mark = markOf(e, sim);
  assert.ok(out[0].shape === mark.shape && out[0].color === mark.color, 'its side’s mark');
  assert.equal(e.palette.glow, TYPE_COLORS.amber.hex);
  for (const mode of ['rev', 'dash', 'grind']) {
    e.ai.mode = mode;
    assert.equal(dangerous(e), true, mode);
  }
  e.ai.mode = 'circle';
  assert.equal(dangerous(e), false);
});
