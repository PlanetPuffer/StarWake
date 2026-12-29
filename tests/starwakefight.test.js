// The last duel in open dark (src/sim/starwakefight.js): how it flies, changes its guns, boosts and answers you, and its
// wake; a rule a test. How it goes over many fights is measured by tests/tools/starwakefight.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { PRIMARY_IDS, SECONDARY_IDS } from '../src/sim/arsenal.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { SHARED_SHIPS, SHIPS } from '../src/sim/progress.js';
import { ANSWERS, ARC, CLAMP, DRIVES, GAP, STRIKE, createAnswers, stepAnswers } from '../src/sim/starwakeanswers.js';
import { BACK, KEEPS, REASONS, createDrive, stepDrive } from '../src/sim/starwakeboost.js';
import { CHANGE, HULL, MOST, SIZE } from '../src/sim/starwakefight.js';
import { MAIN, REACHES, SECOND, armoury, createHabits, noteHabits, shown, takeNext } from '../src/sim/starwakeguns.js';
import { DT, controls } from './simkit.js';
import { middle, outOfWake, starwakeFight, starwakeSim } from './starwakekit.js';
import { TRAIL, inTrail, newTrail, slotOf, stepTrail } from '../src/sim/trail.js';
import { applyDamage } from '../src/sim/damage.js';
import { harden, stepStaying } from '../src/sim/staying.js';
import { DASH, LAST, LIGHT, createGreat } from '../src/sim/starwakegreat.js';
import { END, WORDS, createEnding, darkAt, stepEnding } from '../src/sim/starwakeending.js';
import { glowAt, showStar, stowedAt } from '../src/render/starwakearms.js';
import { BASE_FOV, CHASE, createChaseRig, updateChaseCamera } from '../src/render/camera.js';
import { clampLines } from '../src/render/lines.js';
import { openPlates, wholeWings } from '../src/gen/shipkit/starwake.js';
import { starwakePalette } from '../src/gen/palettes.js';
import { kitScale } from '../src/render/kitbuild.js';

/** `sim` flown `seconds` on by `make(sim)`'s controls (still, looking at it), every event it gave; `until` stops it. */
function flown(sim, seconds, make = null, until = null) {
  const events = [], to = new Vector3();
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const { foe } = sim.starwake, p = sim.player;
    sim.step(DT, make ? make(sim) : controls(sim, { aimDir: to.copy(foe.flight.position).sub(p.flight.position).normalize().clone(), throttle: 0.4 }));
    for (const ev of sim.drainEvents()) events.push({ ...ev, t: sim.time });
    if (until?.(events.at(-1), sim)) break;
  }
  return events;
}
const safe = (of) => { const sim = starwakeSim(of); sim.invincible = true; return sim; };
/** It `ahead` of you, its nose `away` from you or on you, at rest beside its own mind's plans. */
function put(sim, ahead, away = true) {
  const { foe } = sim.starwake, f = sim.player.flight;
  foe.flight.position.copy(forwardOf(f.quaternion, new Vector3())).multiplyScalar(ahead).add(f.position);
  foe.flight.quaternion.copy(f.quaternion);
  if (!away) foe.flight.quaternion.multiply(foe.flight.quaternion.clone().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
  foe.flight.velocity.copy(forwardOf(foe.flight.quaternion, new Vector3())).multiplyScalar(60);
  return foe;
}

test('the sector is empty but for the two of you, and it has its own size, hull and speeds', () => {
  const sim = starwakeSim(), { foe } = sim.starwake;
  assert.equal(sim.asteroids.length, 0);
  assert.equal(sim.wing.length, 0);
  assert.deepEqual(sim.enemies, [foe]);
  assert.equal(foe.hitRadius, 4.5 * SIZE);
  assert.deepEqual([foe.dmg.hullMax, foe.dmg.shieldMax], [HULL, 0]);
  assert.ok(Math.abs(foe.params.maxSpeed - 60 * SHIPS.starwake.speed) < 1e-9 && Math.abs(foe.params.boostSpeed - 207) < 1e-9);
  const said = flown(sim, 3).filter((e) => e.type === 'callout').map((e) => e.text);
  assert.equal(said[0], 'Hold still.');
});

test('no burst ends it in under a minute and a half, and a good pilot is refused less than half of what they land', () => {
  const { dmg } = starwakeSim().starwake.foe;
  let t = 0;
  for (; dmg.hull > LAST.at * dmg.hullMax * 1.001 && t < 300; t += DT) { applyDamage(dmg, 1500 * DT); stepStaying(dmg.staying, DT); }
  assert.ok(t >= 90 && t < 300, `${t}`);
  let landed = 0, refused = 0;
  for (let seed = 1; seed <= 6; seed++) { const g = starwakeFight({ hands: 'good', seed, seconds: 60, invincible: true }); landed += g.landed; refused += g.refused; }
  assert.ok(landed > 6 * 60 * 40 && refused < 0.45 * landed, `${(refused / landed).toFixed(2)} of ${landed}`);
});

test('every gun of yours has its row, and none comes twice until all have', () => {
  assert.deepEqual(Object.keys(MAIN).sort(), [...PRIMARY_IDS].sort());
  assert.deepEqual(Object.keys(SECOND).sort(), [...SECONDARY_IDS].sort());
  for (const { main, second } of Object.values(REACHES)) for (const id of [...main, ...second]) assert.ok(id in MAIN || id in SECOND, id);
  for (const [slot, ids] of [['main', PRIMARY_IDS], ['second', SECONDARY_IDS]]) {
    const rng = createRng(3), left = [...ids], got = [];
    for (let i = 0; i < 27; i++) got.push(takeNext(left, ['close'], slot, rng, got.at(-1)));
    for (let k = 0; k < 27; k += 9) assert.equal(new Set(got.slice(k, k + 9)).size, 9);
    got.forEach((id, i) => assert.notEqual(id, got[i - 1]));
    assert.ok(REACHES.close[slot].includes(got[0]));
  }
});

test('it reads how you flew', () => {
  const seen = (d, tail, turn) => { const h = createHabits(); for (let i = 0; i < 600; i++) noteHabits(h, d, tail, turn, DT); return shown(h, []); };
  assert.equal(seen(500, false, 0.4)[0], 'far');
  assert.ok(seen(80, false, 0.4).includes('close') && seen(200, true, 0.4).includes('tail'));
  assert.deepEqual([seen(200, false, 0), seen(200, false, 1.4)], [['straight'], ['turning']]);
});

test('its guns change some every 15 s: bare half a second, and a full second before the new ones fire', () => {
  const sim = safe(), events = flown(sim, 70), at = (type) => events.filter((e) => e.type === type);
  const arms = at('starwakeArm'), bares = at('starwakeBare');
  assert.ok(arms.length >= 5);
  for (let i = 1; i < arms.length; i++) {
    assert.ok(Math.abs(arms[i].t - bares[i - 1].t - CHANGE.bare) < 0.05);
    const gap = arms[i].t - arms[i - 1].t;
    assert.ok(gap > 12 && gap < 18.5, `${gap}`);
    assert.ok(!events.some((e) => (e.type === 'shot' && e.owner === 'enemy' || e.type === 'missile' && e.owner === 'enemy') && e.t > bares[i - 1].t && e.t < arms[i].t + CHANGE.fresh - DT), 'it fires only then');
    assert.ok(events.some((e) => e.type === 'callout' && e.t === arms[i].t && e.text.includes(' · ')), 'and the comms name them');
  }
});

test('its shot does the harm its table says, by your own gun', () => {
  const sim = safe({ seed: 2 });
  const harms = new Set();
  flown(sim, 140, null, () => { sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && !b.bounced && !sim.starwake.great.flying) harms.add(`${sim.starwake.gun.main}:${b.damage.toFixed(2)}`); }); return false; });
  for (const id of ['pulse', 'scatter', 'rail', 'needlegun', 'arccaster', 'massdriver']) if ([...harms].some((h) => h.startsWith(`${id}:`))) assert.ok(harms.has(`${id}:${MAIN[id].harm.toFixed(2)}`), `${id}: ${[...harms]}`);
  assert.ok(harms.size >= 5);
});

test('its boost: only for a reason, a third kept for getting away, and once spent none till half is back', () => {
  const s = createDrive();
  for (let i = 0; i < 600; i++) assert.equal(stepDrive(s, null, 1, DT), false, 'a full store is no reason');
  assert.equal(stepDrive(s, 'chase', 1, DT), true);
  for (let i = 0; i < 60; i++) stepDrive(s, 'chase', 0.6, DT);
  assert.equal(stepDrive(s, 'chase', KEEPS - 0.01, DT), false, 'it keeps a third');
  assert.equal(stepDrive(s, 'danger', KEEPS - 0.01, DT), true, 'but to get away');
  assert.equal(stepDrive(s, 'danger', 0.01, DT), false);
  assert.ok(s.spent);
  assert.equal(stepDrive(s, 'danger', BACK - 0.01, DT), false, 'spent, it flies without');
  assert.equal(stepDrive(s, 'danger', BACK, DT), true);
});

test('it boosts after you when you run, away when you sit on its tail and hit, and out of a falling shell', () => {
  const whys = (sim, seconds, make) => new Set(flown(sim, seconds, make).filter((e) => e.type === 'starwakeBoost' && e.on).map((e) => e.why));
  assert.ok(whys(safe(), 12, (sim) => controls(sim, { aimDir: forwardOf(sim.player.flight.quaternion, new Vector3()).clone(), throttle: 1, boost: true })).has('chase'));
  const tail = safe();
  flown(tail, 3);
  assert.ok(whys(tail, 3, (sim) => { put(sim, 110).hurtAt = sim.time; return controls(sim); }).has('tail'));
  const shell = safe();
  flown(shell, 3);
  const g = put(shell, 200, false);
  shell.ordnance.spawn({ kind: 'shell', pos: g.flight.position.clone().add(new Vector3(0, 100, 0)), vel: new Vector3(0, -100, 0), damage: 100, blast: 60, life: 1, owner: 'player', damageKind: 'explosive', source: shell.player.id });
  assert.ok(whys(shell, 0.2).has('danger'));
  assert.deepEqual(Object.keys(REASONS), ['danger', 'tail', 'chase', 'round', 'front']);
});

test('you see whom you fight: on the screen, and near, well over half the time it is not cloaked, and soon found again after a boost', () => {
  const got = Array.from({ length: 24 }, (_, i) => i + 1).map((seed) => starwakeFight({ hands: 'good', seed, seconds: 60, invincible: true })), all = (key) => got.flatMap((g) => g[key]);
  const seen = got.reduce((s, g) => s + g.seen, 0) / got.length;
  assert.ok(seen > 0.62, `${seen}`);
  assert.ok(middle(all('sizes')) > 0.14, `${middle(all('sizes'))}`);
  assert.ok(middle(all('found'), 0.9) < 2, `${middle(all('found'), 0.9)}`);
});

test('before you it turns on itself and faces you, sliding on ahead; behind you it comes by you, never through you', () => {
  const front = safe();
  flown(front, 5);
  const foe = put(front, 90), nose = new Vector3(), to = new Vector3(), was = to.copy(foe.flight.position).sub(front.player.flight.position).length();
  let faced = 0;
  flown(front, 4, (sim) => { if (sim.starwake.flies === 'in' && forwardOf(foe.flight.quaternion, nose).dot(to.copy(sim.player.flight.position).sub(foe.flight.position).normalize()) > 0.95) faced += DT; return controls(sim, { throttle: 0.6 }); });
  assert.ok(faced > 1 && was < 150, `${faced}`);
  const behind = safe();
  flown(behind, 5);
  let least = Infinity, ahead = -Infinity;
  put(behind, -90);
  flown(behind, 14, (sim) => { const f = sim.player.flight; to.copy(sim.starwake.foe.flight.position).sub(f.position); least = Math.min(least, to.length()); ahead = Math.max(ahead, to.dot(forwardOf(f.quaternion, nose))); return controls(sim, { throttle: 0.6 }); });
  assert.ok(least > 15 && ahead > 40, `${least}, ${ahead}`);
});

test('its new guns come out of its hull within a second, in their light, and are out before they fire', () => {
  const bare = { bare: 10, out: Infinity }, out = { bare: -Infinity, out: 10 };
  assert.deepEqual([stowedAt(bare, 10), stowedAt(bare, 10 + CHANGE.bare)], [0, 1]);
  assert.deepEqual([stowedAt(out, 10), glowAt(out, 10), stowedAt(out, 10 + CHANGE.fresh), glowAt(out, 10 + CHANGE.fresh)], [1, 1, 0, 0]);
});

test('its answers share a gap, and each waits out its own', () => {
  const s = createAnswers(), it = { lost: () => 1, volley: () => true, hunted: () => true, cloak: () => true, blink: () => true, flares: () => true, near: () => 0, fled: 9, straight: 9, sat: 9, faced: 9, arc: () => true, clamp: () => true, strike: () => true, drive: () => true, surge: () => true }, got = [];
  for (let i = 0; i < 60 * 60; i++) { const id = stepAnswers(s, it, 0.5, false, DT); if (id) got.push([id, i * DT]); }
  got.forEach(([, t], i) => i && assert.ok(t - got[i - 1][1] >= GAP - 2 * DT));
  for (const { id, after } of ANSWERS) { const at = got.filter(([x]) => x === id).map(([, t]) => t); at.forEach((t, i) => i && assert.ok(t - at[i - 1] >= after - 2 * DT)); assert.ok(at.length > 0, id); }
  assert.equal(stepAnswers(createAnswers(), { ...it, volley: () => false, hunted: () => false, near: () => 99, fled: 0, straight: 0, sat: 0, faced: 0 }, 0.9, false, DT), null, 'no cloak while its hull is whole');
});

test('it blinks aside from a volley about to land, throws flares at a missile, and cloaks badly hurt, its wake going on', () => {
  const volley = (sim, foe) => { const from = foe.flight.position.clone().add(new Vector3(0, 60, 0)); for (let i = 0; i < 4; i++) sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -400, 0).add(foe.flight.velocity), damage: 13, owner: 'player', life: 1, radius: 0.5, source: sim.player.id }); };
  const a = safe(); flown(a, 3);
  const foe = put(a, 200, false); volley(a, foe);
  const blinked = flown(a, 0.1).find((e) => e.type === 'blink');
  assert.ok(blinked && blinked.from.distanceTo(blinked.to) > 60, `${JSON.stringify(blinked)} ${JSON.stringify(a.starwake.answers.used)}`);
  const b = safe(); flown(b, 3);
  const prey = put(b, 200, false);
  b.ordnance.spawn({ kind: 'missile', pos: b.player.flight.position.clone(), vel: new Vector3(0, 0, -140), damage: 60, life: 6, turnRate: 3, speed: 140, target: prey, targetId: prey.id, owner: 'player', damageKind: 'explosive', source: b.player.id });
  assert.ok(flown(b, 1).some((e) => e.type === 'flares' && e.owner === 'enemy'));
  const c = safe(); flown(c, 3);
  const hurt = put(c, 200, false);
  hurt.dmg.hull = 0.7 * HULL;
  c.starwake.struck(0.05 * HULL);
  const kept = c.starwake.trail.count, off = flown(c, 3, null);
  assert.ok(off.some((e) => e.type === 'starwakeCloak' && e.on) && hurt.hidden);
  assert.ok(c.starwake.trail.count > kept + 50, 'the wake goes on');
  assert.ok(!off.some((e) => e.type === 'shot' && e.owner === 'enemy' && e.t > off.find((x) => x.type === 'starwakeCloak').t), 'and it fires on nobody');
  flown(c, 1.5);
  assert.ok(!hurt.hidden);
});

/** `sim`, whose Starwake may answer with `id` alone, flown by `make` until it does. */
const answersOf = (sim, id, seconds, make) => {
  flown(sim, 5);
  const { answers } = sim.starwake;
  Object.assign(answers, { gap: 0, waits: { ...answers.waits, [id]: 0 }, used: { ...answers.used, [id]: 0 } });
  return flown(sim, seconds, make, () => sim.starwake.answers.used[id] > 0);
};

test('you within 40: a ring closes in for its time and strikes, and only whoever is still in it', () => {
  for (const out of [false, true]) {
    const sim = starwakeSim({ answers: ['arcburst'] });
    answersOf(sim, 'arcburst', 1, () => { put(sim, 34); return controls(sim, { throttle: 0.4 }); });
    assert.equal(sim.starwake.answers.used.arcburst, 1);
    sim.player.dmg.shield = sim.player.dmg.shieldMax;
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    if (out) sim.player.flight.position.add(new Vector3(0, 300, 0));
    const was = sim.player.dmg.shield, foe = sim.starwake.foe, events = [];
    let hit = 0;
    for (let i = 0; i < 60 * (ARC.warns + 0.5); i++) {
      if (!out) { foe.flight.position.copy(sim.player.flight.position).add(new Vector3(0, 0, -34)); foe.stun = 1; }
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) { events.push(e.type); if (e.type === 'arcBurst') hit = i * DT; }
      if (hit) break;
    }
    assert.ok(Math.abs(hit - ARC.warns) < 0.1, `${hit}`);
    assert.equal(sim.player.dmg.shield < was - ARC.harm / 4, !out);
  }
});

test('you run: its clamp reaches out, and draws you in, unless you boost as it takes you; boosting in it frees you', () => {
  const flight = (boosts) => {
    const sim = safe({ answers: ['tractorclamp'] });
    flown(sim, 5);
    const foe = sim.starwake.foe, seen = [];
    let near = Infinity, far = 0;
    for (let i = 0; i < 6 * 60; i++) {
      const held = seen.at(-1);
      if (!sim.starwake.answers.used.tractorclamp) { foe.flight.position.copy(sim.player.flight.position).add(new Vector3(0, 0, 420)); }
      sim.step(DT, controls(sim, { aimDir: new Vector3(0, 0, -1), throttle: 0.5, boost: boosts(held) }));
      for (const e of sim.drainEvents()) if (e.type === 'starwakeClamp') seen.push(e.what);
      const d = foe.flight.position.distanceTo(sim.player.flight.position);
      if (held === 'holds') [near, far] = [Math.min(near, d), Math.max(far, d)];
    }
    return { seen, drawn: far - near };
  };
  const still = flight(() => false);
  assert.deepEqual(still.seen.slice(0, 3), ['reaches', 'holds', 'off']);
  assert.ok(still.drawn > 0.6 * CLAMP.pulls * CLAMP.holds, `${still.drawn}`);
  assert.equal(flight((held) => held === 'reaches').seen.includes('holds'), false);
  const broke = flight((held) => held === 'holds');
  assert.ok(broke.seen.includes('off') && broke.drawn < still.drawn);
});

test('you fly straight for three seconds: shells fall where you are headed, each with its ring; turned, you are under none', () => {
  for (const turns of [false, true]) {
    const sim = starwakeSim({ answers: ['mortarstrike'] });
    answersOf(sim, 'mortarstrike', 12, () => controls(sim, { throttle: 0.6 }));
    assert.equal(sim.starwake.answers.used.mortarstrike, 1);
    let shells = 0;
    sim.player.dmg.shield = sim.player.dmg.shieldMax;
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.projectiles.forEachActive((b) => sim.projectiles.kill(b));
    sim.ordnance.forEachActive((o) => { if (o.kind === 'shell' && o.owner === 'enemy' && o.damage === STRIKE.harm) shells++; });
    assert.equal(shells, STRIKE.shells);
    sim.starwake.foe.stun = 3; // (its guns still)
    const f = sim.player.flight, aside = new Vector3(1, 0.2, 0).applyQuaternion(f.quaternion);
    for (let i = 0; i < 2.4 * 60; i++) {
      sim.step(DT, controls(sim, turns ? { aimDir: aside.clone(), throttle: 1, boost: true } : { throttle: 0.6 }));
      sim.drainEvents();
    }
    const lost = sim.player.dmg.shieldMax + sim.player.dmg.hullMax - sim.player.dmg.shield - sim.player.dmg.hull;
    if (!turns) assert.ok(lost > 0); else assert.ok(lost < 1e-6, `${lost}`);
  }
});

test('you sit on its tail: its guns run faster for a while, and then no longer', () => {
  const sim = safe({ answers: ['overdrive'] });
  flown(sim, 5);
  const { foe, gun } = sim.starwake;
  flown(sim, 6, () => { put(sim, 100); foe.hurtAt = -9; return controls(sim); }, () => sim.starwake.answers.used.overdrive > 0);
  assert.equal(sim.starwake.answers.used.overdrive, 1);
  assert.ok(foe.kit.module.active > 0);
  const fast = sim.starwake.shot().period, on = gun.main;
  flown(sim, DRIVES.lasts + 0.5);
  assert.equal(foe.kit.module, null);
  assert.equal(gun.main, on, 'the same gun yet');
  assert.ok(Math.abs(sim.starwake.shot().period / fast - DRIVES.rate) < 1e-6, `${sim.starwake.shot().period / fast}`);
});

test('its wake burns whoever crosses it, and a homing missile of either side loses its mark there', () => {
  const sim = starwakeSim(); flown(sim, 5);
  const { trail, foe } = sim.starwake, p = sim.player, i = (trail.last + 122 - 10) % 122;
  p.dmg.regenRate = 0;
  p.flight.position.add(new Vector3(0, 400, 0)); // out of it first
  sim.step(DT, controls(sim));
  sim.drainEvents();
  p.flight.position.fromArray(trail.at, i * 6);
  const was = p.dmg.hull + p.dmg.shield, events = [];
  for (const [owner, target] of [['player', foe], ['enemy', p]]) sim.ordnance.spawn({ kind: 'missile', pos: p.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: 0, life: 6, turnRate: 0, speed: 1, target, targetId: target.id, owner, source: owner === 'enemy' ? foe.id : p.id });
  sim.step(DT, controls(sim));
  events.push(...sim.drainEvents());
  assert.ok(events.some((e) => e.type === 'starwakeSears') && p.dmg.hull + p.dmg.shield < was);
  for (const [owner, target] of [['player', foe], ['enemy', p]]) { // each side's alone, so that neither stands for the other
    const s = starwakeSim(); flown(s, 5);
    const at = new Vector3().fromArray(s.starwake.trail.at, ((s.starwake.trail.last + 122 - 10) % 122) * 6), mark = target === foe ? s.starwake.foe : s.player;
    s.ordnance.spawn({ kind: 'missile', pos: at, vel: new Vector3(0, 0, -1), damage: 0, life: 6, turnRate: 0, speed: 1, target: mark, targetId: mark.id, owner, side: owner === 'player' ? null : 'rogue', radius: 1, source: -1 });
    s.step(DT, controls(s));
    assert.ok(s.drainEvents().some((e) => e.type === 'trailShake'), owner);
  }
});

/** What the sim says as a gun of either kind goes off: you fire nothing here. */
const FIRED = ['shot', 'emp', 'beam', 'missile', 'flakFire', 'mortarFire', 'podFire', 'mineDrop'];

test('its wake is a ribbon, not a bent wire: a second and a half old, its bands turn by less than 20 degrees at 99 points of a hundred', () => {
  const sim = safe(), { trail } = sim.starwake, a = new Vector3(), b = new Vector3(), size = trail.born.length;
  const turns = [];
  let seen = 0;
  flown(sim, 60, null, () => {
    if (trail.count < 122 || seen === trail.count) return false;
    seen = trail.count;
    for (const k of [0, 3]) {
      const i = (trail.last - 30 + size) % size, j = (i + 1) % size, h = (i - 1 + size) % size, at = (n, out) => out.fromArray(trail.at, n * 6 + k);
      if (trail.cut[i] || trail.cut[j]) continue;
      const from = at(i, a).sub(at(h, new Vector3())), on = at(j, b).sub(at(i, new Vector3()));
      if (from.length() > 0.5 && on.length() > 0.5) turns.push((from.angleTo(on) * 180) / Math.PI);
    }
    return false;
  });
  assert.ok(turns.length > 500 && middle(turns, 0.99) < 20, `${middle(turns, 0.99).toFixed(0)} degrees`);
});

test('it is lit to be seen: more of its paint given off than by one you fly, an edge, a lamp at its nose; dark of its lamp when its boost is spent, and no light at all of it cloaked', () => {
  const { foe } = starwakeSim().starwake, plain = starwakePalette(null);
  assert.ok(foe.palette.fill > 0.4 && foe.palette.rim && plain.fill === undefined);
  const lights = (ship) => { const list = []; showStar({ mesh: { position: new Vector3(), quaternion: new Quaternion(), userData: {} }, arms: null, ship: { ...foe, plan: foe.plan, dim: false, hidden: false, lifts: 0, ...ship } }, new Vector3(0, 0, 200), 0, { mountLight: (p) => list.push(p.clone()) }); return list; };
  const [lamp, ...more] = lights({});
  assert.ok(lamp.z < -6 * kitScale(foe.plan) && more.length === 0);
  assert.deepEqual([lights({ dim: true }).length, lights({ hidden: true, lifts: 1 }).length], [0, 0]);
});

test('the sign of its dash: light runs out along both wings from the spine as their plates lift, to the tips by its end', () => {
  const { foe } = starwakeSim().starwake;
  const span = (lifts) => { let least = 0, most = 0; showStar({ mesh: { position: new Vector3(), quaternion: new Quaternion(), userData: {} }, arms: null, ship: { plan: foe.plan, dim: true, hidden: false, lifts } }, new Vector3(0, 0, 200), 0, { mountLight: (p) => { least = Math.min(least, p.x); most = Math.max(most, p.x); } }); return [least, most].map((x) => x / kitScale(foe.plan)); };
  assert.deepEqual(span(0), [0, 0]);
  const half = span(0.5), whole = span(1);
  assert.ok(half[1] > 2 && half[1] < 5 && whole[1] > 7 && whole[0] < -7, `${half} ${whole}`);
});

test('its clamp is a ladder of light from its wings to yours: part of the way as it comes, all of it once it has you', () => {
  const from = { position: new Vector3(0, 0, -200), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI) }, to = { position: new Vector3(), quaternion: new Quaternion() };
  const ends = (tow) => { const list = []; clampLines({ add: (a, b) => list.push([a.clone(), b.clone()]) }, { tow, radius: 8 }, from, to, 3, 0.3); return list; };
  const comes = ends(0.5), has = ends(1);
  assert.ok(Math.abs(comes[0][1].z + 100) < 1 && has[0][1].z === 0);
  assert.ok(has[0][0].x * has[1][0].x < 0 && has[0][1].x * has[1][1].x < 0 && has[0][0].x * has[0][1].x > 0, 'a strand a side, uncrossed');
  assert.ok(has.length > comes.length && comes.length >= 2);
  clampLines({ add: (a, b, color, wide, near) => assert.ok(near > CHASE[2], 'thinning away by your eye: it comes from behind you as you run, past the camera') }, { tow: 1, radius: 8 }, from, to, 3, 0.3);
});

/** `sim`'s Starwake at the last of its hull. */
const spent = (sim) => { sim.starwake.foe.dmg.hull = LAST.at * HULL; sim.starwake.road.communion.done = true; return sim; }; // (Communion comes before the last pass)

test('the dash: its plates lift for the whole of its sign, then it goes the one way it took aim, and aside is out of it', () => {
  for (const aside of [false, true]) {
    const sim = starwakeSim({ answers: [] }), { great, foe } = sim.starwake, p = sim.player;
    flown(sim, 5);
    great.nextAt = 0;
    const events = flown(sim, 12, () => {
      Object.assign(p.dmg, { shield: p.dmg.shieldMax, hull: p.dmg.hullMax });
      if (great.mode === 'sets') put(sim, 220, false);
      const goes = great.busy && great.mode !== 'sets';
      return controls(sim, aside && goes ? { aimDir: new Vector3(1, 0, 0).applyQuaternion(p.flight.quaternion), throttle: 1, boost: true } : { throttle: 0.5 });
    }, () => sim.time > 6 && !great.busy && great.nextAt > 0);
    const at = (type) => events.find((e) => e.type === type)?.t;
    assert.ok(at('starwakeGoes') - at('starwakeDash') >= DASH.warns - 2 * DT, `${at('starwakeGoes')} ${at('starwakeDash')}`);
    assert.equal(at('starwakeRam') !== undefined, !aside);
    assert.ok(!events.some((e) => e.type === 'shot' && e.owner === 'enemy' && e.id === foe.id && e.t > at('starwakeDash') && e.t < at('starwakeGoes')));
  }
});

test('any ship, the slowest too, gets aside of the dash as its last plates lift, without its boost', () => {
  for (const ship of SHARED_SHIPS) {
    let went = 0, struck = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const sim = safe({ ship, seed, answers: [] }), { great, foe } = sim.starwake, up = new Vector3();
      let way = null;
      great.nextAt = 5;
      const events = flown(sim, 60, () => {
        const { flight } = sim.player, on = great.mode === 'goes' || (great.mode === 'sign' && great.t > DASH.warns - 0.3);
        if (on) way ??= forwardOf(flight.quaternion, new Vector3()).applyAxisAngle(upOf(flight.quaternion, up), seed % 2 ? 1.25 : -1.25);
        return controls(sim, { aimDir: on ? way : foe.flight.position.clone().sub(flight.position).normalize(), throttle: on ? 1 : 0.6 });
      }, () => way && !great.busy);
      went += events.some((e) => e.type === 'starwakeGoes');
      struck += events.some((e) => e.type === 'starwakeRam');
    }
    assert.ok(went >= 5 && struck === 0, `${ship}: struck by ${struck} of ${went}`);
  }
});

test('any ship, the slowest too, gets out of its pulse and of its arcs in the time they take to close, if it turns and boosts at once', () => {
  for (const ship of ['wayfarer', 'gunship', 'mattock']) for (const [answers, ring, radius] of [[[], 'emp', SECOND.emp.stats.radius], [['arcburst'], 'arcBurst', ARC.radius]]) {
    let rings = 0, inside = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const sim = safe({ ship, seed, answers }), { great, foe } = sim.starwake, { flight } = sim.player, up = new Vector3();
      let at = null, way = null;
      great.nextAt = Infinity;
      flown(sim, 140, () => {
        const closing = foe.kit.empWind > 0 && (ring === 'emp' || sim.starwake.answers.used.arcburst > 0);
        at = closing ? at ?? sim.time : null;
        if (closing && sim.time - at > 0.25) way ??= forwardOf(flight.quaternion, new Vector3()).applyAxisAngle(upOf(flight.quaternion, up), 1.25);
        return controls(sim, way ? { aimDir: way, throttle: 1, boost: true } : { aimDir: foe.flight.position.clone().sub(flight.position).normalize(), throttle: 0.9 });
      }, (e) => {
        if (e?.type !== ring || e.owner === 'player') return false;
        rings++;
        inside += foe.flight.position.distanceTo(flight.position) < radius;
        return true;
      });
    }
    assert.ok(rings >= 6 && inside <= 1, `${ship}, ${ring}: in ${inside} of ${rings}`);
  }
});

test('any ship, the slowest too, that flies along in a band of its wake is out of it in two thirds of a second, if it turns aside', () => {
  for (const ship of SHARED_SHIPS) {
    const sim = starwakeSim({ ship }), { player } = sim, f = player.flight, trail = newTrail(SIZE), lays = { position: new Vector3(), quaternion: f.quaternion.clone() }, fwd = forwardOf(f.quaternion, new Vector3());
    for (let i = 0; i < 60; i++) sim.step(DT, controls(sim, { throttle: 1 }));
    for (let i = 0; i < 100; i++) { // laid straight on over it, its right band on you, a second old
      lays.position.copy(slotOf({ position: new Vector3(), quaternion: f.quaternion }, 1, new Vector3(), SIZE)).negate().add(f.position).addScaledVector(fwd, 4 * (i - 30));
      stepTrail(trail, lays, sim.time - 1 + i * 1e-4, TRAIL.every);
    }
    const inIt = () => inTrail(trail, f.position, player.hitRadius ?? player.radius, sim.time), out = new Vector3();
    assert.ok(inIt());
    let t = 0;
    for (; inIt() && t < 3; t += DT) sim.step(DT, controls(sim, { aimDir: outOfWake(trail, f.position, forwardOf(f.quaternion, fwd), out).multiplyScalar(0.8).add(fwd).normalize().clone(), throttle: 1 }));
    assert.ok(t < 0.67, `${ship} ${t.toFixed(2)}`);
  }
});

test('its flares meet your missiles, and never fly at you', () => {
  const sim = safe({ answers: ['flares'] });
  let thrown = 0, atYou = 0;
  flown(sim, 60, (s) => controls(s, { aimDir: s.starwake.foe.flight.position.clone().sub(s.player.flight.position).normalize(), throttle: 0.4, secondary: s.player.secondaries[0].phase !== 'locked' }), () => {
    sim.flares.forEachAlive((f) => { if (f.owner === 'enemy') { thrown++; atYou += f.target === sim.player; } });
    return false;
  });
  assert.ok(thrown > 60 && atYou === 0, `${thrown} ${atYou}`);
});

test('what burns on it is no fire kept on it: it blinks from no ship that has stopped firing', () => {
  const sim = safe({ answers: ['phaseblink'] }), { foe, answers } = sim.starwake;
  sim.starwake.great.nextAt = Infinity;
  flown(sim, 6, () => { foe.burn = { dps: 20, kind: 'acid', left: 1, puff: 1 }; return controls(sim); });
  assert.ok(foe.dmg.hull < HULL && answers.used.phaseblink === 0, `${answers.used.phaseblink}`);
});

test('fire that never lets it go makes it blink, from a gun nobody sees coming too', () => {
  for (const primary of ['arccaster', 'beamcarbine', 'pulse']) {
    const used = [1, 2, 3].map((seed) => starwakeFight({ hands: 'good', seed, seconds: 60, invincible: true, primary, answers: ['phaseblink'] }).answers.phaseblink);
    assert.ok(Math.min(...used) >= 1, `${primary}: ${used}`);
  }
});

test('your back kept to it, it stops flying out to be seen: it stays behind you and fires', () => {
  const sim = safe({ answers: [] }), { foe, great } = sim.starwake, to = new Vector3(), nose = new Vector3();
  great.nextAt = Infinity;
  let behind = 0, all = 0, shots = 0;
  flown(sim, 40, () => {
    const { flight } = sim.player, away = to.copy(flight.position).sub(foe.flight.position).normalize().clone();
    if (sim.time > 15) { all++; behind += to.dot(forwardOf(flight.quaternion, nose)) > 0; }
    return controls(sim, { aimDir: away, throttle: 1 });
  }, (e) => { shots += e?.type === 'shot' && e.t > 15; return false; });
  assert.ok(behind / all > 0.8 && shots > 10, `${(behind / all).toFixed(2)} ${shots}`);
});

test('its light, at every second change: back over its wake, then its last pass again, its shots at half their harm; nobody can hit it', () => {
  const sim = safe({ answers: [] }), { great } = sim.starwake;
  great.nextAt = Infinity;
  const events = flown(sim, 70), lit = events.filter((e) => e.type === 'starwakeLight'), arms = events.filter((e) => e.type === 'starwakeArm');
  assert.deepEqual(lit.map((e) => arms.findIndex((a) => Math.abs(a.t - e.t) < 1e-9)), [2, 4]);
  flown(sim, 30, null, () => great.flying);
  assert.ok(great.flying);
  flown(sim, LIGHT.back + LIGHT.lasts + 0.2);
  assert.ok(!great.flying && great.lights[0].on === 0);
  assert.ok(!sim.enemies.includes(great.lights[0]));
});

test('its light fires a shot for each that left the ship, no more', () => {
  const sim = safe({ answers: [] }), { great, foe } = sim.starwake, { keep } = great;
  let marks = 0;
  great.nextAt = Infinity;
  great.keep = (f, mark, you) => { if (mark) marks++; keep(f, mark, you); };
  const shots = flown(sim, 16).filter((e) => e.type === 'shot' && e.id === foe.id).length;
  assert.ok(marks > 5 && marks <= shots, `${marks} kept of ${shots}`);
});

test('its light flies its pass before your eyes: on your screen nearly as much as the ship itself, though you have flown on', () => {
  let lit = 0, seen = 0, all = 0, ship = 0;
  const q = new Quaternion(), at = new Vector3();
  const on = (p, f) => at.copy(p).sub(f.position).applyQuaternion(q.copy(f.quaternion).invert()).z < 0 && Math.abs(at.x) < -at.z && Math.abs(at.y) < -0.55 * at.z;
  for (let seed = 1; seed <= 24; seed++) starwakeFight({ hands: 'good', seed, seconds: 75, invincible: true, watch: ({ starwake, player: { flight: f } }) => {
    const l = starwake.great.lights[0];
    all++;
    if (on(starwake.foe.flight.position, f)) ship++;
    if (l.on === 0) return;
    lit++;
    if (on(l.position, f)) seen++;
  } });
  assert.ok(lit > 3600 && seen / lit > 0.75 * (ship / all), `${lit} ${(seen / lit).toFixed(2)}, the ship ${(ship / all).toFixed(2)}`);
});

test('the sign of its dash is given before you, and never from close by', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) starwakeFight({ hands: 'good', seed, seconds: 90, invincible: true, watch: (() => {
    let was = null;
    const to = new Vector3(), ahead = new Vector3();
    return ({ starwake: { great, foe }, player: { flight: f } }) => {
      if (great.mode === 'sign' && was !== 'sign' && great.busy && great.pass === null) {
        const d = to.copy(foe.flight.position).sub(f.position).length();
        assert.ok(d > 0.8 * great.from && to.dot(forwardOf(f.quaternion, ahead)) > 0.75 * d, `${seed}: ${d}`);
      }
      was = great.busy ? great.mode : null;
    };
  })() });
});

test('stunned as it signs its dash, it breaks it off; your death ends the last pass, unwon', () => {
  const sim = safe({ answers: [] }), { great, foe } = sim.starwake;
  flown(sim, 5);
  great.nextAt = 0;
  flown(sim, 12, () => { if (great.mode === 'sets') put(sim, 220, false); return controls(sim, { throttle: 0.5 }); }, () => great.busy && great.mode === 'sign');
  assert.ok(great.busy && great.mode === 'sign');
  foe.stun = 1;
  sim.step(DT, controls(sim));
  assert.ok(!great.busy && foe.lifts === 0);
  const lost = starwakeSim({ answers: [] });
  flown(lost, 5);
  spent(lost);
  flown(lost, 45, () => { Object.assign(lost.player.dmg, { shield: lost.player.dmg.shieldMax, hull: lost.player.dmg.hullMax }); return controls(lost, { throttle: 0.4 }); }, () => lost.starwake.great.pass === 2 && lost.starwake.great.mode === 'goes');
  assert.equal(lost.starwake.great.pass, 2);
  lost.player.alive = false;
  for (let i = 0; i < 180; i++) lost.step(DT, controls(lost));
  assert.ok(!lost.mission.won && lost.mission.beaten === null);
});

test('its lights in the last pass stay on the sides they stood on, however you roll', () => {
  const g = createGreat(), f = { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() }, right = new Vector3(1, 0, 0);
  g.begin(2);
  g.sign(right);
  g.beside(f);
  const was = g.lights[1].position.clone();
  right.set(0, 1, 0);
  g.beside(f);
  assert.ok(g.lights[1].on && was.length() > 10 && g.lights[1].position.distanceTo(was) < 1e-9);
});

// (in open dark: among the pieces of the wreck, before the jump, it has no cloak yet)
test('a good pilot sees its cloak: hurt as hard as they hurt it, it goes unseen once in some two minutes at the least', () => {
  let cloaks = 0, secs = 0;
  for (let seed = 1; seed <= 12; seed++) { const g = starwakeFight({ hands: 'good', seed, seconds: 150, invincible: true, dark: true }); cloaks += g.answers.cloak; secs += g.seconds; }
  assert.ok(cloaks / (secs / 60) > 0.35, `${cloaks} in ${secs.toFixed(0)} s`);
});

test('its hull holds at the last of it whatever it is about: a dash under way, you unseen, itself stunned', () => {
  for (const about of ['dash', 'unseen', 'stunned']) {
    const sim = safe({ answers: [] }), { foe, great } = sim.starwake;
    great.nextAt = about === 'dash' ? 5 : Infinity;
    flown(sim, 30, () => controls(sim, { aimDir: foe.flight.position.clone().sub(sim.player.flight.position).normalize(), throttle: 0.4 }), () => (about === 'dash' ? great.mode === 'sign' : sim.time > 6));
    foe.dmg.hull = (LAST.at + 0.005) * HULL;
    for (let i = 0; i < 30; i++) {
      if (about === 'unseen') sim.player.stormed = true;
      if (about === 'stunned') foe.stun = 1;
      for (let k = 0; k < 6; k++) sim.projectiles.spawn({ pos: foe.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -900, 0).add(foe.flight.velocity), damage: 60, owner: 'player', life: 1, radius: 1 });
      sim.step(DT, controls(sim, { throttle: 0.4 }));
    }
    assert.ok(Math.abs(foe.dmg.hull / HULL - LAST.at) < 1e-6 && !sim.mission.done, `${about}: ${foe.dmg.hull / HULL}`);
  }
});

test('no single hit of it takes over two fifths of your hull, a shot of energy on a light hull and an opened one too', () => {
  const sim = starwakeSim({ level: 1 }), p = sim.player;
  flown(sim, 5, () => { Object.assign(p.dmg, { hull: p.dmg.hullMax }); return controls(sim); });
  p.dmg.shield = 0;
  p.dmg.hull = p.dmg.hullMax;
  p.breach = { factor: 1.25, time: 6 };
  const r = applyDamage(p.dmg, SECOND.lance.stats.damage, { shield: 1, hull: 1.25 * 1.25 });
  assert.ok(r.hullDamage <= MOST * p.dmg.hullMax + 1e-9 && r.hullDamage > 0.3 * p.dmg.hullMax, `${r.hullDamage} of ${p.dmg.hullMax}`);
});

test('at the last of its hull it holds, and comes three times, faster each time, a light beside it, then two; then it stops', () => {
  const sim = safe();
  flown(sim, 5);
  spent(sim);
  const beside = [], events = flown(sim, 60, (s) => { const { great } = s.starwake; if (great.mode === 'goes') beside[great.pass] = great.lights.filter((l) => l.on > 0).length; return controls(s, { fire: true, aimDir: s.starwake.foe.flight.position.clone().sub(s.player.flight.position).normalize(), throttle: 0.4 }); }, (e) => e?.type === 'starwakeStops');
  const signs = events.filter((e) => e.type === 'starwakeDash'), goes = events.filter((e) => e.type === 'starwakeGoes');
  assert.deepEqual(signs.map((e) => e.pass), [0, 1, 2]);
  goes.forEach((e, i) => assert.ok(e.t - signs[i].t >= LAST.warns[i] - 2 * DT));
  assert.deepEqual(beside, [0, 1, 2]);
  assert.ok(sim.mission.won && Math.abs(sim.starwake.foe.dmg.hull / HULL - LAST.at) < 1e-6, `${sim.starwake.foe.dmg.hull / HULL}`);
  assert.equal(events.filter((e) => e.type === 'callout' && e.text === 'Are you warm?').length, 1);
});

test('the ending: it comes to lie before you, its plates shut, the four lines are said, none as a foe\'s; then it is yours, the beacons light in turn, and it is over', () => {
  const sim = safe();
  flown(sim, 5);
  sim.starwake.beaten();
  const { foe, ending } = sim.starwake, was = sim.player.plan.design, stick = (s) => controls(s, { throttle: -1, fire: true, secondary: true, modules: [true], ability: true });
  const events = flown(sim, END.aboard - 0.1, stick), said = events.filter((e) => e.type === 'callout');
  assert.deepEqual(said.slice(-4).map((e) => [e.text, e.foe]), WORDS.map((w) => [w.text, false]));
  assert.ok(foe.flight.position.distanceTo(sim.player.flight.position) < 60, `${foe.flight.position.distanceTo(sim.player.flight.position)}`);
  assert.ok(foe.shuts === 1 && foe.hatch === 1 && ending.lit === 0 && was === 'wayfarer');
  const lay = foe.flight.position.clone(), looked = forwardOf(sim.player.flight.quaternion, new Vector3());
  events.push(...flown(sim, 0.2, stick));
  assert.ok(sim.player.plan.design === 'starwake' && sim.trail && !foe.alive && sim.player.flight.position.distanceTo(lay) < 30);
  assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).angleTo(looked) < 0.05 && sim.player.flight.throttle > 0.4, 'the way you looked, under way');
  events.push(...flown(sim, END.done - END.aboard - 0.5, stick));
  assert.ok(ending.lit === END.beacons && !events.some((e) => e.type === 'starwakeOver'));
  events.push(...flown(sim, 1, stick));
  assert.equal(events.filter((e) => e.type === 'starwakeOver').length, 1);
  assert.ok(!events.some((e) => FIRED.includes(e.type)), 'no shot leaves either of you');
});

/** Its outline: nose, tail, wingtips fore and aft, tails (the kit's units, gen/shipkit/starwake.js). */
const OUTLINE = [[0, 0, -7], [0, 0, 6.3], [7.74, -0.1, 1.5], [7.74, -0.1, 6], [-7.74, -0.1, 1.5], [-7.74, -0.1, 6], [4.3, 2.3, 5.5], [-4.3, 2.3, 5.5]].map((p) => new Vector3(...p));
/** It in the picture of a pilot who looks along `aim`: how far its middle is from the picture's, and its share of the width (of the picture's), whether it is whole in it, how much its back is turned to the eye (1: all), and how near your ship it comes. */
function inPicture(sim, aim, aspect = 16 / 9) {
  const camera = new PerspectiveCamera(BASE_FOV, aspect, 0.1, 5000), { foe } = sim.starwake, q = foe.flight.quaternion;
  updateChaseCamera(camera, createChaseRig(), sim.player.flight.position, aim, DT, 0, 0, sim.ship.id);
  camera.updateMatrixWorld();
  const at = OUTLINE.map((p) => p.clone().multiplyScalar(kitScale(foe.plan)).applyQuaternion(q).add(foe.flight.position).project(camera)), xs = at.map((p) => p.x / 2);
  const [lo, hi] = [Math.min(...xs), Math.max(...xs)], up = upOf(q, new Vector3());
  return { off: Math.abs(lo + hi) / 2, wide: hi - lo, whole: at.every((p) => p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1), back: up.dot(camera.position.clone().sub(foe.flight.position).normalize()), clear: Math.min(...at.map((p) => p.clone().unproject(camera).distanceTo(sim.player.flight.position))) };
}
const UPRIGHT = new Vector3(0, 1, 0);
/** What each does as it stops: how their controls are, and where they look at `t`, `began` what they looked along. */
const LOOKERS = {
  'holds still': { stick: { throttle: -1 }, looks: (t, began) => began },
  'flies on at full throttle': { stick: { throttle: 1, boost: true }, looks: (t, began) => began },
  'turns away': { stick: { throttle: 0.3 }, looks: (t, began) => new Quaternion().setFromAxisAngle(UPRIGHT, Math.min(2.6, 2 * t)).multiply(began) },
  'glances away from it': { stick: { throttle: 0 }, looks: (t, began, side) => new Quaternion().setFromAxisAngle(UPRIGHT, side * Math.min(0.27, 0.1 * Math.max(0, t - 3))).multiply(began) },
  'glances up': { stick: { throttle: 0 }, looks: (t, began) => began.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.min(0.27, 0.1 * Math.max(0, t - 3)))) },
  'rolls over': { stick: { throttle: 0 }, looks: (t, began) => began.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.min(1.5, t))) },
  'turns their eyes on it': { stick: { throttle: 0 }, onIt: true, looks: (t, began) => began },
};
for (const [who, { stick, looks, onIt }] of Object.entries(LOOKERS)) {
  for (const ship of ['wayfarer', 'gunship']) test(`stopped, it comes to lie whole in the picture, a third of its width and near its middle, its back to you: a pilot of the ${ship} who ${who}`, () => {
    const sim = safe({ ship });
    flown(sim, 5);
    sim.starwake.beaten();
    const f = sim.player.flight, began = f.quaternion.clone(), aim = began.clone(), to = new Vector3(), m = new Matrix4(), none = new Vector3();
    let came = null, last = null, least = 1;
    for (let t = 0; t < END.aboard - 0.9; t += DT) {
      if (onIt && t > 3) aim.rotateTowards(new Quaternion().setFromRotationMatrix(m.lookAt(none, to.copy(sim.starwake.foe.flight.position).sub(f.position), UPRIGHT)), 0.5 * DT);
      else aim.copy(looks(t, began, Math.sign(to.copy(sim.starwake.foe.flight.position).sub(f.position).dot(rightOf(began, new Vector3())))));
      sim.step(DT, controls(sim, { ...stick, aimDir: forwardOf(aim, new Vector3()), aimUp: upOf(aim, new Vector3()) }));
      const now = last = inPicture(sim, aim);
      if (now.whole) came ??= t;
      if (t < 3.5) continue;
      least = Math.min(least, now.wide);
      const says = `${t.toFixed(1)} s: ${JSON.stringify(now)}`;
      assert.ok(now.whole && now.back > 0.45 && (who.startsWith('glances') || inPicture(sim, aim, 4 / 3).whole), says);
      assert.ok(now.wide > 0.25 && now.wide < 0.42, says);
      assert.ok(now.off < 0.25 && now.clear > 8, says);
    }
    assert.ok(came < 2.5, `there after ${came} s`);
    if (onIt) assert.ok(last.off < 0.13, `it lets itself be looked at: ${last.off}`);
    assert.ok(f.velocity.length() < 12, `your ship has slowed by itself: ${f.velocity.length()}`);
    console.log(ship, who, came?.toFixed(1), least.toFixed(3), JSON.stringify(last));
  });
}

test('its plates shut one by one, some with each of its three lines and none between them; its hatch opens after the last, over a second', () => {
  const sim = safe(), open = [], hatch = [];
  sim.starwake.foe.dmg.hull = LAST.at * HULL;
  sim.starwake.beaten();
  const torn = wholeWings(), count = () => { const { right, left } = openPlates(torn, sim.starwake.foe.shuts); return right + left; }, [, a, b, c] = WORDS.map((w) => w.at);
  for (let t = 0; t < END.aboard - 0.1; t += DT) {
    flown(sim, DT);
    const n = count();
    assert.ok(open.length === 0 || (n <= open.at(-1)[1] && n >= open.at(-1)[1] - 1), 'one at a time');
    open.push([t, n]);
    hatch.push([t, sim.starwake.foe.hatch]);
  }
  const at = (list, t) => list.find(([when]) => when >= t)[1];
  assert.deepEqual([a - 0.1, b - 0.1, c - 0.1, END.hatch].map((t) => at(open, t)), [11, 7, 3, 0]);
  assert.deepEqual([at(hatch, END.hatch - 0.1), at(hatch, END.hatch + 2)], [0, 1]);
  assert.ok(Math.abs(at(hatch, END.hatch + 0.7) - 0.5) < 0.05);
});

test('while it lies there your throttle, boost and brake are not yours, and before and after they are', () => {
  const sim = safe(), press = { ...controls(sim), throttle: 1, boost: true, brake: true };
  assert.equal(sim.starwake.eased(press), press);
  sim.starwake.beaten();
  const { throttle, boost, brake, aimDir } = sim.starwake.eased(press);
  assert.deepEqual([throttle, boost, brake, aimDir], [-1, false, false, press.aimDir]);
  flown(sim, END.aboard + 0.1);
  assert.equal(sim.starwake.eased(press), press);
});

test('the dark falls as you go aboard and at the end, and at no other time', () => {
  const at = [null, 0, END.hatch, END.aboard, END.lights, END.done - 3, END.done].map((t) => darkAt(t));
  assert.deepEqual(at.map((x) => x > 0), [false, false, false, true, false, false, true]);
  assert.deepEqual([at[3], at[6]], [1, 1]);
  assert.deepEqual([END.aboard, END.done - 1, END.done, 2 * END.done].map((t) => darkAt(t, true)), [1, 0, 0, 0], 'where the run goes on, only as you go aboard');
});

test('a beacon burns in its time, or before it for whoever flies faster; where the run goes on its gate stands by the last from the first', () => {
  const way = new Vector3(0, 0, -1), right = new Vector3(1, 0, 0), at = new Vector3(), slow = createEnding(true), fast = createEnding(true), dark = createEnding();
  for (const e of [slow, fast, dark]) stepEnding(e, END.aboard, at, way, right, () => {});
  assert.equal(dark.gate, null);
  assert.ok(slow.gate.pos.distanceTo(slow.beacons.at(-1)) < 100 && slow.gate.normal.z === 1 && slow.lit === 0);
  stepEnding(slow, END.lights + 0.1, at, way, right, () => {});
  stepEnding(fast, END.lights + 0.1, slow.gate.pos.clone().setZ(slow.gate.pos.z + 300), way, right, () => {});
  assert.ok(slow.lit < END.beacons && !slow.burning && fast.burning, `${slow.lit}, ${fast.lit}`);
  stepEnding(slow, END.lights + END.every * END.beacons, at, way, right, () => {});
  assert.ok(slow.burning);
});

test('its road out has no end: past the edge of the sector you are not turned back', () => {
  const sim = safe();
  flown(sim, 5);
  sim.starwake.beaten();
  flown(sim, END.aboard + 1);
  sim.player.flight.position.setLength(4000);
  const events = flown(sim, 1, (s) => controls(s, { throttle: 1 }));
  assert.ok(!sim.player.outside && !events.some((e) => e.type === 'boundary'));
});

test('its rail burns along the line it drew', () => {
  const sim = safe({ answers: [] }), foe = sim.starwake.foe;
  sim.starwake.great.nextAt = Infinity;
  let drawn = null, checked = 0;
  flown(sim, 150, null, (e) => {
    if (e?.type === 'shot' && e.id === foe.id && sim.starwake.gun.main === 'rail' && drawn && e.t === sim.time) { assert.ok(drawn.clone().sub(e.pos).normalize().dot(e.dir) > 0.9999); checked++; }
    drawn = foe.kit.glint > 0 ? foe.kit.laid.clone() : drawn;
    return checked >= 2;
  });
  assert.ok(checked >= 2, `${checked}`);
});

test('won, the acid that burns you and the spores about you are over', () => {
  const sim = starwakeSim(), { dmg } = sim.player;
  flown(sim, 5);
  dmg.regenRate = 0;
  sim.starwake.gun.main = 'acidsprayer';
  sim.starwake.seared();
  let was = dmg.shield + dmg.hull;
  flown(sim, 0.2);
  assert.ok(dmg.shield + dmg.hull < was - 0.1, 'it burns');
  sim.starwake.seared();
  sim.starwake.beaten();
  flown(sim, 0.1);
  was = dmg.shield + dmg.hull;
  sim.ordnance.spawn({ kind: 'pod', pos: sim.player.flight.position.clone(), vel: new Vector3(), damage: 5, blast: 20, life: 0.01, linger: 6, owner: 'enemy', damageKind: 'acid', source: sim.starwake.foe.id });
  flown(sim, 2);
  assert.ok(dmg.shield + dmg.hull >= was - 1e-9, `${was - dmg.shield - dmg.hull}`);
});

test('its hull gone, it is not killed: it stops, fires no more, and no gate opens: the road does', () => {
  const sim = safe(); flown(sim, 3);
  spent(sim);
  const events = flown(sim, 60 + END.done, null, (ev) => ev?.type === 'starwakeOver');
  assert.ok(sim.mission.won && sim.starwake.aboard && !sim.gate && events.at(-1).type === 'starwakeOver');
  const { t } = events.find((e) => e.type === 'starwakeStops');
  assert.ok(!events.some((e) => e.type === 'shot' && e.owner === 'enemy' && e.t > t));
});

test('won, nothing of it can still kill you: its wake does not burn and its shots are gone', () => {
  const sim = starwakeSim(); flown(sim, 6);
  sim.starwake.beaten();
  assert.ok(sim.mission.won);
  let left = 0;
  sim.projectiles.forEachActive((b) => { left += b.owner === 'enemy'; });
  sim.ordnance.forEachActive((o) => { left += o.owner === 'enemy'; });
  assert.equal(left, 0);
  const { trail } = sim.starwake, p = sim.player;
  p.flight.position.fromArray(trail.at, ((trail.last + 122 - 10) % 122) * 6);
  p.dmg.shield = 0;
  const was = p.dmg.hull;
  sim.step(DT, controls(sim));
  assert.ok(p.dmg.hull >= was);
});

test('won, nothing of yours goes on either: a drone out, a strike marked, its shells to come, and what you press then', () => {
  const sim = starwakeSim({ side: 'hegemony', module: 'drone', ability: 'mortarstrike', consumables: ['decoy'] }), { foe } = sim.starwake;
  sim.invincible = true;
  const press = (of) => (it) => controls(it, { aimDir: foe.flight.position.clone().sub(it.player.flight.position).normalize(), throttle: 0.4, ...of });
  flown(sim, 5);
  const began = flown(sim, 0.4, press({ modules: [true], ability: true, useConsumable: true }));
  for (const type of ['module', 'ability', 'consumable']) assert.ok(began.some((e) => e.type === type), `it does all three: ${type}`);
  assert.ok(sim.player.ability.strike && sim.player.modules[0].active > 0);
  sim.starwake.beaten();
  const { hull } = foe.dmg, left = sim.player.consumables[0].count;
  for (const a of [sim.player.ability, ...sim.player.modules]) a.cooldown = 0;
  const mine = () => { let n = 0; sim.ordnance.forEachActive((o) => { n += o.owner === 'player'; }); return n; };
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  flown(sim, 0.1, press({}));
  const after = flown(sim, 6, press({ fire: true, secondary: true, modules: [true], ability: true, useConsumable: true }), () => { assert.equal(mine(), 0); return false; });
  assert.deepEqual([...new Set(after.filter((e) => ['shot', 'ordnance', 'mortarFire', 'ability', 'consumable', 'missile'].includes(e.type) || (e.type === 'module' && e.on)).map((e) => e.type))], []);
  assert.deepEqual([foe.dmg.hull, sim.player.consumables[0].count], [hull, left]);
});

test('won with a Starfall about you: what hangs is lost, and none of it falls', () => {
  const sim = starwakeSim({ ship: 'starwake', ability: 'starfall' });
  sim.invincible = true;
  flown(sim, 5);
  flown(sim, 1.5, (it) => controls(it, { ability: true }));
  assert.ok(sim.player.ability.shell.count > 5);
  sim.starwake.beaten();
  flown(sim, 0.1);
  sim.player.ability.cooldown = 0; // ready again: it is not begun either
  const after = flown(sim, 5, (it) => controls(it, { ability: it.time % 1 < 0.5 }));
  assert.ok(!after.some((e) => e.type === 'starfall' || (e.type === 'ability' && e.on)));
  assert.deepEqual([sim.player.ability.active, sim.player.ability.shell.count], [0, 0]);
});

test('its second gun, ready and bearing, stays still while it is stunned', () => {
  let fired = 0;
  for (const stun of [0, 3]) for (let seed = 1; seed <= 10; seed++) {
    const sim = safe({ seed }); flown(sim, 5 + seed);
    const { foe } = sim.starwake;
    put(sim, 60);
    foe.flight.quaternion.copy(sim.player.flight.quaternion).multiply(sim.player.flight.quaternion.clone().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI));
    for (const k of foe.kit.secondaries) Object.assign(k, { charges: 3, cooldown: 0 });
    foe.stun = stun;
    const n = flown(sim, 2.5).filter((e) => FIRED.includes(e.type) && e.type !== 'shot').length;
    if (stun) assert.equal(n, 0, `seed ${seed}`);
    else fired += n;
  }
  assert.ok(fired > 3, `${fired} unstunned`);
});

test('silenced, neither of your guns fires, and a trigger held through it must be let go', () => {
  const sim = safe({ secondary: 'flak' }); flown(sim, 5);
  const yours = (events) => events.filter((e) => (e.type === 'shot' && e.owner === 'player') || (e.type === 'flakFire' && !e.id)).length;
  const hold = (seconds) => flown(sim, seconds, () => ({ ...controls(sim), fire: true, secondary: true }));
  sim.starwake.silence(2);
  const quiet = hold(1.9);
  assert.equal(quiet.filter((e) => e.type === 'shot' && e.owner === 'player').length, 0);
  assert.equal(sim.player.secondaries[0].charges, sim.player.secondaries[0].stats.charges);
  const after = hold(0.6);
  assert.ok(yours(after) > 0, 'your main gun is back');
  assert.equal(sim.player.secondaries[0].charges, sim.player.secondaries[0].stats.charges, 'the held trigger waits');
});

test('cloaked, it changes no gun; stunned, its cloak runs out all the same; and it shows itself if you die', () => {
  const hide = (sim) => { const { foe, answers, struck } = sim.starwake; foe.dmg.hull = 0.5 * foe.dmg.hullMax; for (const id of Object.keys(answers.waits)) answers.waits[id] = id === 'cloak' ? 0 : 20; answers.gap = 0; struck(0.06 * foe.dmg.hullMax); sim.step(DT, controls(sim)); assert.ok(foe.hidden); };
  const a = safe(); flown(a, 20, null, () => a.starwake.changing === 'comes');
  assert.equal(a.starwake.changing, 'comes');
  put(a, -200); // (it is not before you yet)
  hide(a);
  const bare = flown(a, 6), on = bare.find((e) => e.type === 'starwakeCloak' && !e.on);
  assert.ok(on && !bare.some((e) => ['starwakeBare', 'starwakeArm'].includes(e.type) && e.t < on.t));
  const b = safe(); flown(b, 6); hide(b); b.starwake.foe.stun = 9; flown(b, 4);
  assert.ok(!b.starwake.foe.hidden);
  const c = starwakeSim(); flown(c, 6); hide(c); c.player.dmg.hull = 0; c.player.alive = false; flown(c, 0.2);
  assert.ok(!c.starwake.foe.hidden);
});

test('no rail lights in the step you die in', () => {
  let seed = 0, steps = 0;
  while (!steps && ++seed < 40) {
    const sim = safe({ seed });
    for (let i = 0; i < 3600 && !steps; i++) if (flown(sim, DT).some((e) => e.type === 'glint')) steps = i;
  }
  const sim = safe({ seed }), p = sim.player, { foe } = sim.starwake;
  flown(sim, steps * DT);
  Object.assign(p.dmg, { hull: 1e-9, shield: 0 });
  sim.invincible = false;
  Object.assign(sim.spores.lay(p.flight.position, 40, 5), { damage: 50, theirs: true }); // its spores end you after it has laid its guns, and before they fire
  assert.ok(flown(sim, DT).every((e) => e.type !== 'glint') && !p.alive);
  assert.ok(!(foe.kit.glint > 0));
  assert.doesNotThrow(() => flown(sim, 1));
});

test('stunned or cloaked it fires nothing, a rail already lit included', () => {
  for (const how of ['stun', 'cloak']) for (let seed = 1; seed <= 6; seed++) {
    const sim = safe({ seed }), { foe, answers, struck, great } = sim.starwake;
    great.nextAt = Infinity;
    flown(sim, 5 + seed * 4);
    if (how === 'stun') foe.stun = 3;
    else {
      foe.dmg.hull = 0.5 * foe.dmg.hullMax;
      for (const id of Object.keys(answers.waits)) answers.waits[id] = id === 'cloak' ? 0 : 20;
      answers.gap = 0;
      foe.kit.glint = 0.4;
      struck(0.06 * foe.dmg.hullMax);
    }
    sim.step(DT, controls(sim));
    if (how === 'cloak') assert.ok(foe.hidden, `seed ${seed}`);
    const events = [...sim.drainEvents(), ...flown(sim, 2)].filter((e) => FIRED.includes(e.type));
    assert.deepEqual(events.map((e) => e.type), [], `${how}, seed ${seed}`);
  }
});

test('its aim is its own again after a rail', () => {
  const sim = safe(); flown(sim, 5);
  const { foe } = sim.starwake;
  foe.kit.laid = new Vector3(1e5, 0, 0); // as the world leaves it once a rail has lit
  foe.kit.glint = 0;
  flown(sim, 0.5);
  assert.ok(foe.kit.laid.distanceTo(sim.player.flight.position) < 400);
});

test('its penetration missile opens you for its time, not for good', () => {
  const sim = safe();
  let longest = 0, held = 0;
  for (let i = 0; i < 300 * 60; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    held = sim.player.breach.left > 0 ? held + DT : 0;
    assert.ok(Number.isFinite(sim.player.breach.left));
    longest = Math.max(longest, held);
  }
  assert.ok(longest > 0 && longest < 8, `${longest} s`);
});

test('unseen, you are looked for where it last saw you', () => {
  const sim = safe(); flown(sim, 5);
  const { foe } = sim.starwake;
  foe.kit.glint = 0;
  sim.player.stormed = true;
  sim.lastSeen.copy(foe.flight.position).add(new Vector3(0, 900, 0));
  sim.starwake.controls(DT);
  const nose = foe.kit.laid.clone().sub(foe.flight.position).normalize(); // (it leads for its own speed)
  assert.ok(nose.y > 0.7, `${nose.y}`);
});

for (const [main, much] of [['pulse', 'a gun without a sign'], ['rail', 'the rail, whose line is laid there first']]) test(`gone dark before its eyes, you are fired at where you would have flown on to, for two seconds and a half; then it holds its fire: ${much}`, () => {
  let sim, seed = 0;
  do { sim = safe({ module: 'cloak', answers: [], seed: ++seed }); flown(sim, 5); } while (sim.starwake.gun.main !== main);
  const { foe } = sim.starwake, { position, velocity, quaternion } = sim.player.flight, ahead = forwardOf(quaternion, new Vector3());
  foe.flight.position.copy(position).addScaledVector(ahead, 100);
  const was = position.clone(), went = velocity.clone(), fired = [], from = sim.time;
  let off = Infinity;
  flown(sim, 4, (at) => {
    if (sim.time - from > 0.9 && sim.time - from < 1.1) {
      off = Math.min(off, foe.kit.laid.distanceTo(was.clone().addScaledVector(went, sim.time - from)));
      assert.ok(foe.star.guess.velocity.distanceTo(went) < 1, 'and led as if you flew on');
    }
    assert.ok(sim.time === from || at.player.unseen, 'cloaked');
    return controls(at, { modules: [sim.time === from], throttle: 1, aimDir: upOf(quaternion, new Vector3()) }); // (you turn away as you vanish)
  }).forEach((e) => { if (e.type === 'shot' && e.id === foe.id) fired.push(e.t - from); });
  assert.ok(went.length() > 50 && off < 40, `aimed ${off.toFixed(0)} from there`);
  assert.ok(fired.some((t) => t > 0.5) && fired.every((t) => t < 2.6), `${fired.map((t) => t.toFixed(1))}`);
});

test('left alone for four seconds, it takes a hundredth of its hull in full at one blow: a gun that fires seldom loses nothing by it', () => {
  const sim = safe({ answers: [] }), { dmg } = sim.starwake.foe, blow = 0.01 * dmg.hullMax;
  flown(sim, 5);
  assert.ok(Math.abs(harden(dmg.staying, blow) - blow) < 1e-9);
  flown(sim, 0.5);
  assert.ok(harden(dmg.staying, blow) < 0.9 * blow, 'and not so soon again');
});

test('stunned as you go dark, it still knows where you were bound', () => {
  const sim = safe({ module: 'cloak', answers: [] }), { foe } = sim.starwake, f = sim.player.flight;
  flown(sim, 5);
  foe.stun = 4;
  flown(sim, 2, (at) => controls(at, { throttle: 1, aimDir: upOf(f.quaternion, new Vector3()) }));
  const was = f.position.clone(), went = f.velocity.clone();
  flown(sim, 0.5, (at) => controls(at, { modules: [!at.player.unseen], throttle: 1 }));
  assert.ok(sim.player.unseen && foe.stun > 0);
  const { guess } = sim.starwake, far = guess.position.distanceTo(was.addScaledVector(went, 0.5));
  assert.ok(far < 15, `${far.toFixed(0)} from there`);
});

test('its missiles leave it to the one side and the other by turns, also those that go one at a time', () => {
  for (const id of ['penetrator', 'seeker']) {
    const sim = safe({ answers: [] }), { foe } = sim.starwake, rack = armoury().second[id], sides = [];
    const known = new Map(); // (a missile's place in the pool is used again)
    for (let i = 0; i < 60 * 60 && sides.length < 4; i++) {
      foe.kit.primary = null;
      foe.kit.secondaries = rack;
      sim.step(DT, controls(sim, { throttle: 0.6 }));
      sim.drainEvents();
      sim.ordnance.forEachActive((o) => {
        if (o.kind !== 'missile' || o.source !== foe.id || known.get(o) === o.serial) return;
        known.set(o, o.serial);
        const v = o.vel.clone().normalize();
        const off = v.angleTo(forwardOf(foe.flight.quaternion, new Vector3()));
        assert.ok(off > 0.4, `well off its nose: ${off.toFixed(2)}, missile ${sides.length} of a ${id}`);
        sides.push(Math.sign(v.dot(rightOf(foe.flight.quaternion, new Vector3()))));
      });
    }
    assert.ok(sides.length >= 4 && sides[0] === -sides[1] && sides[2] === -sides[3], `${id}: ${sides}`);
  }
});

test('the same seed flies the same fight; flying straight dies, and hanging far off never wins', () => {
  const a = starwakeFight({ hands: 'good', seed: 4, seconds: 40 }), b = starwakeFight({ hands: 'good', seed: 4, seconds: 40 });
  assert.deepEqual([a.left, a.met, a.boosts], [b.left, b.met, b.boosts]);
  for (const seed of [1, 2, 3]) {
    assert.ok(starwakeFight({ hands: 'straight', seed }).died);
    const far = starwakeFight({ hands: 'far', seed });
    assert.ok(!far.won && far.left > 0.9, `${far.left}`);
  }
});

test('what it answers with saves it at most a fifth of what a good pilot would do', () => {
  const does = (answers) => { let done = 0; for (let seed = 1; seed <= 40; seed++) done += starwakeFight({ hands: 'good', seed, seconds: 120, invincible: true, answers }).done; return done; };
  const all = does(null), none = does([]);
  assert.ok(all >= 0.8 * none, `${1 - all / none}`);
});
