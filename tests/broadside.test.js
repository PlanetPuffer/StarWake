// The Dreadnought's great guns (sim/dreadnought.js): a side fires together, rolling from bow to stern. Its lamps light and
// its barrels swing after the player; as they stop, a player who turns is out of every shell's way. The broadside's last
// shell is a flak shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { BOSS_FORMS, BOSS_PHASES, hullOf, shipGap } from '../src/sim/boss.js';
import { BROADSIDE_FLAK, GAP, LOCK, NEAR_REACH, REACH, SHELLS, WARN, broadsideWarns, gunWarning } from '../src/sim/dreadnought.js';
import { dreadnoughtPlan } from '../src/gen/warships/dreadnought.js';
import { scaledParams } from '../src/sim/flight.js';
import { createPrimary, primaryShot } from '../src/sim/guns.js';
import { barrel } from '../src/sim/pivots.js';
import { PRIMARY_IDS, SECONDARY_IDS, statsFor } from '../src/sim/arsenal.js';
import { SHIP_IDS, shipRecord, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { secondaryStats } from '../src/sim/weapons.js';
import { bossGrowth } from '../src/sim/run.js';
import { broadsideWarning } from '../src/ui/hud.js';
import { DT, arena, controls, inPhase, landed } from './simkit.js';

const total = (d) => d.hull + d.shield;
const { fireInterval, boltSpeed } = ROLE_STATS.broadside;
const FIRST = 2; // seconds to its first warning

/**
 * A quiet arena with a Dreadnought of form `fit` held still, its right side to the player `off` away from its middle; its
 * small turrets asleep. `step(way)` takes a step, the player flying as `way` says (a velocity, or the controls of a
 * pilot who flies it; none: held still), and gives its events. The player is mortal, with a deep hull.
 */
function sideOn({ off = 400, phase = 1, fit = 1, seed = 5, loadout = {} } = {}) {
  const sim = arena(loadout, {}, seed, fit === 1 ? {} : { sector: { number: BOSS_FORMS.dreadnought[fit - 1].from, boss: 'dreadnought' } });
  for (const e of sim.enemies) e.alive = false;
  // From far off, about the arena's middle, so that you are inside it: past its edge your own ship turns back.
  const at = off > NEAR_REACH ? new Vector3(-off / 2, 0, 0) : new Vector3(0, 0, -900), pose = new Quaternion(), f = sim.player.flight;
  const boss = landed(sim.spawnBoss(at, 'dreadnought'));
  inPhase(boss, phase);
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6;
  f.position.copy(at).x += off;
  const home = f.position.clone();
  const step = (way = null) => {
    boss.ai.beam.timer = boss.ai.salvo = 1e9;
    for (const p of boss.parts) if (p.role === 'turret') p.stun = 1000;
    if (off > NEAR_REACH) for (const e of sim.enemies) if (e !== boss && e.mount?.host !== boss) e.alive = false; // no wave comes in over a long wait
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(pose);
    const drawn = way?.isVector3;
    if (drawn) f.velocity.copy(way);
    else if (!way) {
      f.position.copy(home);
      f.velocity.set(0, 0, 0);
    }
    const from = f.position.clone();
    sim.step(DT, controls(sim, drawn ? {} : way ?? {}));
    if (drawn) f.position.copy(from).addScaledVector(way, DT); // held to it, whatever its engines do
    return sim.drainEvents();
  };
  const guns = boss.parts.filter((p) => p.role === 'broadside' && p.mount.offset.x > 0);
  return { sim, boss, step, guns, home, off };
}

/** Fly `seconds`; the shots of its great guns, `{ t, id }` each (its flak shell's with `flak`), and the hits the player took. */
function fly(world, seconds, way = () => null) {
  const ids = new Set(world.guns.map((g) => g.id)), shots = [];
  let hits = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const e of world.step(way(world.sim.time))) {
      if (e.type === 'shot' && ids.has(e.id)) shots.push({ t: world.sim.time, id: e.id, dir: e.dir });
      if (e.type === 'flakMark' && ids.has(e.id)) shots.push({ t: world.sim.time, id: e.id, flak: true, mark: e.pos, life: e.life, radius: e.radius });
      if (e.type === 'playerHit') hits++;
    }
  }
  return { shots, hits };
}

/** Run `world` until its first warning; then until its barrels stop. */
const untilWarned = (world, way = () => null) => { while (!broadsideWarns(world.boss, world.sim.time)) world.step(way(world.sim.time)); };
const untilStopped = (world, way = () => null) => { while (!world.boss.ai.broadsides.right.locked) world.step(way(world.sim.time)); };

test('a side fires together: a warning, then bow to stern, SHELLS from each gun, GAP between one gun and the next', () => {
  for (const fit of [1, 2, 3]) {
    const world = sideOn({ fit }), { guns, sim } = world;
    assert.equal(guns.length, 2 + fit);
    untilWarned(world);
    const warned = sim.time, { shots } = fly(world, WARN + GAP * guns.length + 1);
    const bow = [...guns].sort((a, b) => a.mount.offset.z - b.mount.offset.z);
    bow.forEach((gun, k) => {
      const mine = shots.filter((s) => s.id === gun.id);
      assert.equal(mine.length, SHELLS, `form ${fit}, gun ${k}`);
      assert.ok(Math.abs(mine[0].t - warned - WARN - GAP * k) < 3 * DT, `form ${fit}, gun ${k}: ${(mine[0].t - warned).toFixed(2)} s after the warning`);
    });
  }
});

test('each broadside comes its form\'s `every` after the last, sooner in the second stage, and in the last its form\'s `last` later', () => {
  for (const [fit, wants] of [[1, [6, 5, 8]], [2, [7, 6, 6.5]], [3, [8, 7, 9]]]) for (const phase of [1, 2, 3]) {
    const world = sideOn({ phase, fit }), { sim } = world, want = wants[phase - 1];
    untilWarned(world);
    const first = sim.time;
    fly(world, WARN + 0.1);
    untilWarned(world);
    const gap = sim.time - first;
    assert.ok(Math.abs(gap - want) < 2 * DT, `form ${fit}, stage ${phase}: ${gap.toFixed(2)}, not ${want}`);
  }
});

test('its lamps fill as the warning runs, each until its own gun is done, and the HUD says BROADSIDE until the first shell', () => {
  const world = sideOn(), { sim, boss, guns } = world, bow = guns.reduce((a, b) => (a.mount.order < b.mount.order ? a : b)), stern = guns.reduce((a, b) => (a.mount.order > b.mount.order ? a : b));
  assert.equal(gunWarning(bow, sim.time), 0);
  untilWarned(world);
  assert.equal(broadsideWarning(sim), 'BROADSIDE');
  let last = 0;
  while (broadsideWarns(boss, sim.time)) {
    const g = gunWarning(stern, sim.time);
    assert.ok(g >= last);
    last = g;
    world.step();
  }
  assert.equal(gunWarning(bow, sim.time), 1);
  assert.ok(last > 0.5 && last < 1);
  assert.equal(broadsideWarning(sim), '');
  fly(world, GAP * 2 + SHELLS * fireInterval + 0.1);
  assert.deepEqual(guns.map((g) => gunWarning(g, sim.time)), [0, 0, 0]);
});

test('until they stop its barrels follow the player; from then they do not', () => {
  const world = sideOn(), { sim, guns: [gun] } = world, slide = new Vector3(0, 0, 60);
  untilWarned(world, () => slide);
  untilStopped(world, () => slide);
  const muzzle = gun.flight.position, to = sim.player.flight.position.clone().sub(muzzle).normalize();
  assert.ok(barrel(gun, 0, new Vector3()).angleTo(to) < 0.25, 'on them, with a lead');
  const { shots } = fly(world, LOCK + 1.5, () => new Vector3(0, 0, -150)); // back the other way
  const later = sim.player.flight.position.clone().sub(muzzle).normalize();
  assert.ok(shots.filter((s) => s.id === gun.id && !s.flak).every((s) => s.dir.angleTo(later) > 0.2), 'its shells go where the player was going');
});

test('each gun is laid for its own shells before the barrels stop, so that as they stop they are still', () => {
  for (const fit of [1, 3]) for (const speed of [60, 100]) {
    const world = sideOn({ fit }), { sim, guns } = world, slide = new Vector3(0, 0, speed), at = (g) => barrel(g, 0, new Vector3());
    sim.player.flight.position.addScaledVector(slide, -(FIRST + WARN));
    untilStopped(world, () => slide);
    const laid = guns.map(at);
    while (sim.time < world.boss.ai.broadsides.right.from) {
      world.step(slide);
      guns.forEach((g, k) => assert.ok(at(g).angleTo(laid[k]) < 0.02, `form ${fit}, at ${speed}, gun ${g.mount.order}: ${((at(g).angleTo(laid[k]) * 180) / Math.PI).toFixed(1)}° on`));
    }
  }
});

test('flown by its own controls, a stock ship that holds on is hit, and one that turns as the barrels stop is not', () => {
  for (const fit of [1, 3]) for (const off of [300, 450]) for (const turn of [null, new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(0, -1, 0)]) {
    const world = sideOn({ off, fit }), { sim, boss } = world, nose = new Vector3(0, 0, 1);
    sim.player.flight.position.z -= 60 * (FIRST + WARN);
    const pilot = (aimDir) => () => ({ aimDir, throttle: 1 });
    while (!boss.ai.broadsides.right.locked) world.step(pilot(nose)());
    const { hits } = fly(world, LOCK + GAP * (2 + fit) + 1.6, pilot(turn ?? nose)), most = SHELLS * (2 + fit);
    assert.ok(turn ? hits === 0 : hits >= 0.6 * most, `form ${fit}, ${off} off, ${turn ? `turned to ${turn.toArray()}` : 'held on'}: ${hits} of ${most} hit`);
  }
});

const WAYS = [new Vector3(0, 0, 60), new Vector3(0, 40, -40), new Vector3(-50, 20, 20), new Vector3(0, 60, 0)];
test('a player who holds a course is hit by most of the shells; one who turns away as the barrels stop, by none', () => {
  for (const fit of [1, 3]) for (const off of [250, 400, 550]) for (const [k, way] of WAYS.entries()) {
    const at = `form ${fit}, ${off} off, way ${k}`, most = SHELLS * (2 + fit);
    const ahead = (world) => { world.sim.player.flight.position.addScaledVector(way, -(FIRST + WARN)); untilWarned(world, () => way); }; // `off` away from it as it fires
    const course = sideOn({ off, fit });
    ahead(course);
    const held = fly(course, WARN + GAP * (2 + fit) + 1.6, () => way);
    assert.ok(held.hits >= 0.6 * most, `${at}: held a course, ${held.hits} of ${most} hit`);
    const turner = sideOn({ off, fit });
    ahead(turner);
    untilStopped(turner, () => way);
    const across = new Vector3(way.y, -way.z || 40, way.x).setLength(150); // hard round, on boost
    const turned = fly(turner, LOCK + GAP * (2 + fit) + 1.6, () => across);
    assert.equal(turned.hits, 0, `${at}: turned as they stopped`);
  }
});

test('its guns hold their fire at a player out of reach, off their arcs, or not seen; lost before the barrels stop, they start again', () => {
  const far = sideOn({ off: REACH + 100 });
  assert.equal(fly(far, 30).shots.length, 0, 'out of reach');
  const over = sideOn();
  over.home.copy(over.boss.flight.position).y += 350;
  over.sim.player.flight.position.copy(over.home);
  assert.equal(fly(over, 12).shots.length, 0, 'over it');
  const lost = sideOn(), { sim, home } = lost, was = home.clone();
  untilWarned(lost);
  fly(lost, WARN - LOCK - 0.1);
  home.x += REACH;
  assert.equal(fly(lost, 1).shots.length, 0);
  home.copy(was);
  const back = sim.time;
  untilWarned(lost);
  assert.ok(sim.time - back < 7, 'warned again');
  assert.equal(fly(lost, WARN - 0.1).shots.length, 0, 'a whole warning first');
});

test('once the barrels have stopped they fire where they are laid, the player there or not', () => {
  const world = sideOn();
  untilWarned(world);
  untilStopped(world);
  world.home.x += 2000;
  assert.equal(fly(world, WARN + 1.5).shots.length, SHELLS * world.guns.length);
});

test('a gun that is lost fires no more, and the others keep their times', () => {
  const world = sideOn(), { guns, sim } = world, mid = guns.find((g) => g.mount.order === 1);
  mid.alive = false;
  untilWarned(world);
  const warned = sim.time, { shots } = fly(world, WARN + 1.5);
  assert.equal(shots.length, SHELLS * 2);
  const stern = guns.find((g) => g.mount.order === 2);
  assert.ok(Math.abs(shots.find((s) => s.id === stern.id).t - warned - WARN - 2 * GAP) < 3 * DT);
});

test("a shell flies at its own speed, as big as its role's, and does its form's harm", () => {
  for (const fit of [1, 3]) {
    const world = sideOn({ fit }), { sim, guns } = world, ids = new Set(guns.map((g) => g.id));
    untilWarned(world);
    let shell = null;
    while (!shell) {
      world.step();
      sim.projectiles.forEachActive((b) => { if (ids.has(b.source)) shell ??= { speed: b.vel.length(), radius: b.radius }; });
    }
    assert.ok(Math.abs(shell.speed - boltSpeed) < 1, `${shell.speed}`);
    assert.equal(shell.radius, ROLE_STATS.broadside.boltRadius);
    let took = 0, hits = 0; // its plain shells' harm: a step its flak shell bursts in is left out
    for (let i = 0; i < Math.round(3 / DT); i++) {
      const was = total(sim.player.dmg), events = world.step(), struck = events.filter((e) => e.type === 'playerHit').length;
      if (events.some((e) => e.type === 'burst' && e.kind === 'flak')) continue;
      took += was - total(sim.player.dmg);
      hits += struck;
    }
    const each = BOSS_FORMS.dreadnought[fit - 1].parts.broadside.damage * (fit === 1 ? 1 : sim.difficulty.damage * bossGrowth(BOSS_FORMS.dreadnought[fit - 1].from));
    assert.ok(hits >= SHELLS * 2 && Math.abs(took / hits - each) < 0.1, `form ${fit}: ${(took / hits).toFixed(2)} a shell, not ${each.toFixed(2)}`);
  }
});

/** Each turn as the barrels stop: round to a side of the way it was going, `deg` off it, `after` seconds late, on `boost` or not. */
const SIDES_OF = [[0, 1, 0], [1, 0, 0], [0, -1, 0], [-1, 0, 0]];
function turnAfter(world, side, { deg = 90, after = 0, boost = false } = {}) {
  const nose = new Vector3(0, 0, 1), to = nose.clone().applyAxisAngle(new Vector3().crossVectors(nose, new Vector3(...side)).normalize(), (deg * Math.PI) / 180);
  world.sim.player.flight.position.z -= 60 * (FIRST + WARN);
  while (!world.boss.ai.broadsides.right.locked) world.step({ aimDir: nose, throttle: 1 });
  const stopped = world.sim.time, flak = [];
  let hits = 0, struck = 0;
  for (let i = 0; i < Math.round((LOCK + GAP * world.guns.length + 1.6 + Math.max(0, world.off - NEAR_REACH) / boltSpeed) / DT); i++) {
    const turns = world.sim.time - stopped >= after;
    for (const e of world.step({ aimDir: turns ? to : nose, throttle: 1, boost: turns && boost })) {
      if (e.type === 'flakMark') flak.push(e);
      if (e.type === 'playerHit') struck++;
      if (e.type === 'burst' && e.kind === 'flak' && shipGap(world.sim.player, e.pos, 0.9) < e.radius) hits++;
    }
  }
  return { flak, hits, struck };
}

test('the last shell of a broadside, the last standing gun\'s third, is a flak shell: one a broadside, marked where it bursts', () => {
  for (const fit of [1, 3]) for (const lost of [[], [1 + fit], [0, 1 + fit]]) {
    const world = sideOn({ fit }), { guns, sim } = world, at = `form ${fit}, guns ${lost} lost`;
    for (const g of guns) if (lost.includes(g.mount.order)) g.alive = false;
    const standing = guns.filter((g) => g.alive).sort((a, b) => a.mount.order - b.mount.order);
    untilWarned(world);
    const { shots } = fly(world, WARN + GAP * guns.length + 1);
    assert.equal(shots.length, SHELLS * standing.length, `${at}: no shell added`);
    assert.deepEqual(shots.map((s) => Boolean(s.flak)), shots.map((s, i) => i === shots.length - 1), at);
    assert.equal(shots.at(-1).id, standing.at(-1).id, at);
    assert.ok(shots.at(-1).life > 0 && shots.at(-1).radius >= BROADSIDE_FLAK.near.blast && shots.at(-1).radius <= BROADSIDE_FLAK.far.blast, at);
  }
});

test('the flak shell goes to the last gun that can still fire: a stunned gun passes it on', () => {
  const world = sideOn(), { guns } = world, [mid, stern] = [1, 2].map((k) => guns.find((g) => g.mount.order === k));
  stern.stun = 1000;
  untilWarned(world);
  const { shots } = fly(world, WARN + 1.5);
  assert.equal(shots.filter((s) => s.flak).length, 1);
  assert.equal(shots.find((s) => s.flak).id, mid.id);
});

test('the flak shell bursts wider the later in the row it leaves', () => {
  const radius = (lone) => {
    const world = sideOn({ fit: 3 });
    if (lone) for (const g of world.guns) g.alive = g.mount.order === 0;
    untilWarned(world);
    return fly(world, WARN + GAP * world.guns.length + 1).shots.at(-1).radius;
  };
  assert.ok(Math.abs(radius(true) - BROADSIDE_FLAK.near.blast) < 1, `${radius(true)}`);
  assert.equal(radius(false), BROADSIDE_FLAK.far.blast);
});

test('the flak shell hits a pilot who flies straight on or turns only a little, and on a short row one who turns late', () => {
  for (const fit of [1, 2, 3]) for (const off of [250, 350]) for (const [what, how] of [['straight on', { deg: 0 }], ['a slight turn', { deg: 10 }], ...(fit === 1 ? [['a turn 1.2 s late', { after: 1.2 }]] : [])]) {
    for (const side of SIDES_OF) {
      const { flak, hits } = turnAfter(sideOn({ off, fit }), side, how);
      assert.equal(flak.length, 1);
      assert.equal(hits, 1, `form ${fit}, ${off} off, ${what} to ${side}`);
    }
  }
});

test('wherever you are off its side, the flak shell is the last of the broadside, and no gun fires a fourth', () => {
  let fought = 0;
  for (const fit of [1, 3]) for (const ahead of [-60, -40, 0, 40, 60]) for (const up of [-40, 0, 40]) for (const stun of [0, WARN + GAP]) {
    const world = sideOn({ off: 500, fit }), { sim, guns, home } = world, at = `form ${fit}, ${ahead}° along, ${up}° up, stern stunned ${stun}`;
    const [y, z] = [up, ahead].map((d) => (d * Math.PI) / 180), middle = home.x - 500;
    home.set(middle + 500 * Math.cos(y) * Math.cos(z), 500 * Math.sin(y), -900 - 500 * Math.cos(y) * Math.sin(z));
    sim.player.flight.position.copy(home);
    guns.reduce((a, b) => (a.mount.order > b.mount.order ? a : b)).stun = stun;
    const { shots } = fly(world, FIRST + WARN + GAP * guns.length + 1);
    if (shots.length === 0) continue; // out of every arc
    fought++;
    assert.deepEqual(shots.map((s) => Boolean(s.flak)), shots.map((s, i) => i === shots.length - 1), at);
    for (const g of guns) assert.ok(shots.filter((s) => s.id === g.id).length <= SHELLS, at);
  }
  assert.ok(fought > 30, `${fought} broadsides`);
});

test('a real turn or a boost made as the barrels stop gets clear of the flak shell, near and far, with one gun left or all', () => {
  for (const fit of [1, 2, 3]) for (const off of [100, 150, 250, 400, 550]) for (const alone of [false, true]) for (const side of SIDES_OF) {
    for (const how of [{ deg: 90 }, { deg: 90, boost: true }, { deg: 0, boost: true }]) {
      const world = sideOn({ off, fit });
      if (alone) for (const g of world.guns) g.alive = g.mount.order === 0;
      const { flak, hits } = turnAfter(world, side, how);
      assert.equal(flak.length, 1);
      assert.equal(hits, 0, `form ${fit}, ${off} off${alone ? ', the bow gun alone' : ''}, ${how.deg}°${how.boost ? ' on boost' : ''} to ${side}`);
    }
  }
});

/** The farthest any shot of yours gets: every ship, fully upgraded, with each choice of its perks, firing each weapon at level 5 as it boosts after its shot. */
function longestShot() {
  let most = 0;
  for (const id of SHIP_IDS) for (let picks = 0; picks < 8; picks++) {
    const progress = { ...startingProgress(1), ship: id, mastery: { [id]: { points: 1000, perks: [0, 1, 2].map((k) => (picks & (1 << k) ? 'b' : 'a')) } } };
    progress.fleet = { ...progress.fleet, [id]: structuredClone(shipRecord(progress, id)) };
    for (const track of trackIds(id)) progress.fleet[id].tracks[track] = 5;
    const ship = shipStats(progress, id), boost = scaledParams(TUNING_DEFAULTS, ship).boostSpeed * (ship.cloak?.boost ?? 1);
    for (const gun of PRIMARY_IDS) {
      const shot = primaryShot(createPrimary(gun, 5, { player: true }), TUNING_DEFAULTS, null, ship);
      most = Math.max(most, (shot.speed + boost) * shot.life);
    }
    for (const id2 of SECONDARY_IDS) {
      const st = secondaryStats(id2, 5, ship);
      most = Math.max(most, st.range ?? 0, st.speed && st.life ? (st.speed + boost) * st.life : 0);
    }
  }
  return most;
}

test('its guns reach as far as your longest shot can come from and still hit it', () => {
  const hull = Math.max(...[1, 2, 3].map((fit) => hullOf(dreadnoughtPlan(fit)).reach)), from = longestShot() + hull;
  assert.ok(from > 3000, `the rail driver's, at full boost: ${from.toFixed(0)}`);
  assert.ok(REACH >= from, `${REACH} is short of ${from.toFixed(0)}`);
});

const FAR = [800, 1000, 1400, 2000, REACH - 50];

test('they fire at a player as far off as that, its shells and its flak arriving, but not at one unseen', () => {
  for (const off of FAR) {
    const world = sideOn({ off }), { guns } = world;
    const ids = new Set(guns.map((g) => g.id)), shots = [];
    let near = Infinity, mark = null, burst = null, hits = 0;
    for (let i = 0; i < Math.round((FIRST * (off / NEAR_REACH) + WARN + GAP * guns.length + off / boltSpeed + 0.5) / DT); i++) {
      for (const e of world.step()) {
        if ((e.type === 'shot' || e.type === 'flakMark') && ids.has(e.id)) shots.push(e);
        if (e.type === 'flakMark') mark = e.pos;
        if (e.type === 'burst' && e.kind === 'flak') burst = e.pos;
        if (e.type === 'playerHit') hits++;
      }
      world.sim.projectiles.forEachActive((b) => { if (ids.has(b.source)) near = Math.min(near, b.pos.distanceTo(world.home)); });
    }
    assert.equal(shots.length, SHELLS * guns.length, `${off} off`);
    assert.ok(mark.distanceTo(world.home) < 40, `${off} off: the flak is laid on you, ${mark.distanceTo(world.home).toFixed(0)} from you`);
    assert.ok(near < 45, `${off} off: the nearest shell came ${near.toFixed(0)} from you`);
    assert.ok(burst && burst.distanceTo(world.home) < 40, `${off} off: the flak never burst by you`);
    if (off <= 1400) assert.ok(hits > 0, `${off} off: sitting still cost you nothing`);
    const hidden = sideOn({ off, loadout: { modules: [{ id: 'cloak', level: 1 }] } }), cloak = hidden.sim.player.modules.find((m) => m.id === 'cloak');
    let fired = 0;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      cloak.active = 100;
      fired += hidden.step().filter((e) => e.type === 'shot' || e.type === 'flakMark').length;
      assert.ok(!broadsideWarns(hidden.boss, hidden.sim.time), `${off} off, unseen: warned`);
    }
    assert.equal(fired, 0, `${off} off, unseen`);
  }
});

/** Seconds from the first warning at `off` to the second. */
function paceAt(off) {
  const world = sideOn({ off }), { sim } = world;
  untilWarned(world);
  const first = sim.time;
  fly(world, WARN + 0.1);
  untilWarned(world);
  return sim.time - first;
}

test('past NEAR_REACH broadsides come less often the farther off you are; up to it, as ever', () => {
  const near = BOSS_FORMS.dreadnought[0].parts.broadside.every + BOSS_PHASES.dreadnought[0].reload;
  assert.equal(NEAR_REACH, 650);
  for (const [off, want] of [[300, near], [640, near], [1000, (near * 1000) / NEAR_REACH], [1400, (near * 1400) / NEAR_REACH], [2600, near * 4]]) {
    const pace = paceAt(off);
    assert.ok(Math.abs(pace - want) < 0.1, `${off} off: ${pace.toFixed(2)} s, not ${want.toFixed(2)}`);
  }
});

test('coming in close again, you are not left the long rest of a broadside fired from far off', () => {
  const world = sideOn({ off: 2600 }), { sim, home } = world;
  untilWarned(world);
  fly(world, WARN + 1.5);
  home.x -= 2200;
  const back = sim.time;
  untilWarned(world);
  assert.ok(sim.time - back < BOSS_FORMS.dreadnought[0].parts.broadside.every, `${(sim.time - back).toFixed(1)} s`);
});

test('from far off too, a turn or a boost made as the barrels stop is out of the way of every shell and the flak', () => {
  for (const fit of [1, 3]) for (const off of [800, 1000, 1400, 2500]) for (const side of SIDES_OF) {
    for (const how of [{ deg: 90 }, { deg: 90, boost: true }, { deg: 0, boost: true }]) {
      const world = sideOn({ off, fit });
      world.sim.player.flight.position.z -= 60 * FIRST * (off / NEAR_REACH - 1); // abeam as it fires, however long its first warning took
      const { flak, hits, struck } = turnAfter(world, side, how);
      const at = `form ${fit}, ${off} off, ${how.deg}°${how.boost ? ' on boost' : ''} to ${side}`;
      assert.equal(flak.length, 1, at);
      assert.equal(hits + struck, 0, at);
    }
  }
});

test('a rock between you stops its shells from far off too', () => {
  const hitsWith = (rocked) => {
    const world = sideOn({ off: 1400 }), { sim, home } = world, rock = sim.asteroids[0];
    if (rocked) {
      rock.pos.copy(home).x -= 60;
      rock.radius = 45;
      rock.alive = true;
      sim.obstacleGrid.clear();
      sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
    }
    let hits = 0;
    for (let i = 0; i < Math.round(12 / DT); i++) hits += world.step().filter((e) => e.type === 'playerHit').length;
    return hits;
  };
  assert.ok(hitsWith(false) > 0);
  assert.equal(hitsWith(true), 0);
});

test('with you within NEAR_REACH as they were laid, its shells live no longer than any bolt, however fast you run', () => {
  const world = sideOn({ off: 600 }), { sim, guns } = world, ids = new Set(guns.map((g) => g.id)), away = new Vector3(260, 0, 0);
  sim.player.flight.position.x -= 260 * (FIRST + WARN - LOCK - 0.1); // still within it as its barrels stop, and laid far past it
  let longest = 0;
  for (let i = 0; i < Math.round((FIRST + WARN + GAP * guns.length + 1) / DT); i++) {
    world.step(away);
    sim.projectiles.forEachActive((b) => { if (ids.has(b.source)) longest = Math.max(longest, b.life); });
  }
  assert.ok(longest > 0, 'it fired');
  assert.ok(longest <= 2, `a shell lives ${longest.toFixed(2)} s`);
});
