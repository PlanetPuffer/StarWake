// The Nightjar's own cloak (docs/superpowers/specs/2026-12-10-weapons-nightjar-design.md, §3): it goes dark by itself
// after a wait without firing, a shot from the dark opens the strike, and the cloak module no longer fits it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { pickQuarry } from '../src/sim/ai.js';
import { statsFor } from '../src/sim/arsenal.js';
import { hullPoint } from '../src/sim/boss.js';
import { breakDark, createDark, heldLit, stepDark } from '../src/sim/dark.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf } from '../src/sim/flight.js';
import { moduleStats } from '../src/sim/modules.js';
import { BASE_SHIP, SHIPS, SHIP_IDS, armedLoadout, fitsShip, mergeLoadouts, mergeProgress, ownedIds, shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { RANKS } from '../src/sim/ranks.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { rearmAboard } from '../src/sim/landing.js';
import { darkMark } from '../src/ui/deckmodel.js';
import { calm, land, squadron, toHire } from './baykit.js';
import { groundSim } from './groundkit.js';
import { approach, flyIn, quiet, withCarrier } from './landingkit.js';
import { DT, controls, run } from './simkit.js';

const close = (a, b, msg, by = 1e-9) => assert.ok(Math.abs(a - b) < by, `${msg}: ${a} vs ${b}`);

/** The Nightjar's stats, Baffles at `baffles`, with `perks`, flying for `side` at rank `rank`. */
function nightjar({ baffles = 1, perks = [], side = null, rank = 0 } = {}) {
  const tracks = { ...Object.fromEntries(trackIds('nightjar').map((t) => [t, 1])), baffles };
  const mastery = perks.length ? { nightjar: { points: [0, 10, 30, 60][perks.length], perks } } : {};
  const start = startingProgress(0), standing = rank ? { ...start.standing, [side]: { points: RANKS[rank - 1].at } } : start.standing;
  return shipStats({ ...start, side, standing, ship: 'nightjar', mastery, fleet: { nightjar: { tracks, secondarySlots: 2, moduleSlots: 2 } } });
}

/** A quiet sim flying `ship`, invincible, the rocks pushed out of the way. */
function flying(ship = nightjar(), loadout = { modules: [null, null, null] }) {
  const sim = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS, loadout: mergeLoadout(loadout), ship });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}
const still = (sim, seconds, extra) => run(sim, seconds, () => controls(sim, extra));
const cloaks = (events) => events.filter((e) => e.type === 'cloak').map((e) => e.on);

// ---- the numbers ----

test("its numbers are the ship's own, by Baffles: 4 s dark and 10 s after at 1, to 9 s and 6 s at 5; no other ship has them", () => {
  const at = (baffles) => { const c = nightjar({ baffles }).cloak; return [c.time, c.cooldown]; };
  assert.deepEqual([1, 3, 5].map(at), [[4, 10], [6.5, 8], [9, 6]]);
  for (const [baffles, level] of [[1, 1], [5, 5]]) { // the module's own run and cooldown, with today's half second a level and halved cooldown
    const m = statsFor('cloak', level);
    assert.deepEqual(at(baffles), [m.duration + 0.5 * (baffles - 1), m.cooldown / 2]);
  }
  const { wait, window, damageMul, vanish, boost } = nightjar().cloak;
  assert.deepEqual({ wait, window, damageMul, vanish, boost }, { wait: 2, window: 3, damageMul: 1.5, vanish: false, boost: 1 });
  for (const id of SHIP_IDS) if (id !== 'nightjar') assert.equal(shipStats(startingProgress(0), id).cloak, null, id);
  assert.deepEqual(moduleStats('cloak', 3, BASE_SHIP), statsFor('cloak', 3), "the module's are the item's");
});

test('its perks read its own cloak: Deep shade, Flicker, Ambusher (5 s), Vanish and Night run', () => {
  const c = (perks) => nightjar({ perks }).cloak;
  assert.deepEqual([c(['a']).time, c(['a']).cooldown], [5, 12]);
  assert.deepEqual([c(['b']).time, c(['b']).cooldown], [3, 7.5]);
  assert.equal(c(['a', 'a']).window, 5);
  assert.deepEqual([c(['a', 'b']).vanish, c(['a', 'b']).time], [true, 4.5]);
  assert.equal(c(['a', 'a', 'b']).boost, 1.2);
});

// ---- the state ----

const NUMBERS = { wait: 2, time: 4, cooldown: 10, window: 3, damageMul: 1.5 };
const steps = (d, seconds, lit = false) => {
  const said = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const r = stepDark(d, lit, DT);
    if (r) said.push([r, Number(((i + 1) * DT).toFixed(1))]);
  }
  return said;
};

test('the rhythm: dark after the wait, a shot opens the strike, then the cooldown, then dark again if it held its fire', () => {
  const d = createDark(NUMBERS);
  assert.deepEqual(steps(d, 3), [['start', 2]]);
  assert.equal(breakDark(d), true);
  assert.deepEqual([d.active, d.strike, d.cooldown], [0, 3, 0]);
  assert.deepEqual(steps(d, 12.9), [], 'the strike, then all of its cooldown');
  assert.deepEqual(steps(d, 0.2), [['start', 0.1]], 'the wait was over long before');
  assert.equal(breakDark(createDark(NUMBERS)), false, 'a shot in the light opens nothing');
});

test('a cloak that runs out unfired gives no strike, and cools', () => {
  const d = createDark(NUMBERS);
  assert.deepEqual(steps(d, 6.1), [['start', 2], ['end', 6]]);
  assert.equal(d.strike, 0);
  close(d.cooldown, 9.9, 'cooling', 0.05);
});

test('every shot starts the wait again; held lit, it neither goes dark nor stays so', () => {
  const d = createDark(NUMBERS);
  steps(d, 1.9);
  breakDark(d);
  assert.deepEqual(steps(d, 1.9), []);
  assert.deepEqual(steps(d, 0.2), [['start', 0.1]]);
  assert.deepEqual(stepDark(d, true, DT), 'end', 'lit, it ends');
  assert.deepEqual([d.strike, d.cooldown], [0, 10], 'with no strike');
  assert.deepEqual(steps(d, 11, true), []);
  assert.deepEqual(steps(d, 2.1), [['start', 2]], 'the wait counts from when it is no longer lit');
});

// ---- in the sim ----

test('the Nightjar goes dark by itself two seconds after its last shot, hidden as the module hides a ship, with no module fitted', () => {
  const sim = flying();
  assert.deepEqual(sim.player.modules, []);
  still(sim, 1, { fire: true });
  assert.deepEqual(cloaks(still(sim, 1.9)), []);
  assert.deepEqual(cloaks(still(sim, 0.2)), [true]);
  assert.deepEqual([sim.player.cloaked, sim.player.unseen], [true, true]);
  assert.deepEqual(cloaks(still(sim, 4)), [false], 'and shows again when its time is up');
  assert.equal(sim.player.unseen, false);
  const other = flying(BASE_SHIP);
  assert.deepEqual(cloaks(still(other, 8)), [], 'no other ship does');
  assert.equal(other.player.dark, null);
});

test('the shot from the dark and every shot for 3 s after it do half again as much, the secondaries too; a timeout gives none', () => {
  const sim = flying(nightjar(), { secondaries: [{ id: 'mines', level: 1 }, null, null, null], modules: [null, null, null] });
  const bolt = 10 * SHIPS.nightjar.damage;
  still(sim, 2.1);
  assert.equal(sim.player.cloaked, true);
  still(sim, DT, { fire: true });
  close(sim.player.primary.shot.damage, bolt * 1.5, 'the bolt that breaks it');
  assert.equal(sim.player.cloaked, false);
  still(sim, 2.5);
  still(sim, DT, { secondary: true });
  const mines = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine') mines.push(o.damage); });
  assert.deepEqual(mines, [statsFor('mines', 1).damage * 1.5], 'a mine in the window');
  still(sim, 0.6);
  close(sim.player.primary.shot.damage, bolt, 'the window is shut');
  const late = flying();
  still(late, 6.2);
  assert.equal(late.player.cloaked, false, 'it ran out');
  still(late, DT, { fire: true });
  close(late.player.primary.shot.damage, bolt, 'no strike for a timeout');
});

test('Vanish and Night run answer its own dark', () => {
  const sim = flying(nightjar({ perks: ['a', 'b', 'b'] })), p = sim.player, open = sim.playerParams.boostSpeed;
  const chasing = (sim) => sim.ordnance.spawn({
    kind: 'missile', pos: sim.player.flight.position.clone().add(new Vector3(0, 0, 900)), vel: new Vector3(0, 0, -5), damage: 10, life: 10,
    turnRate: 2, speed: 5, target: sim.player, targetId: sim.player.id, owner: 'enemy',
  });
  const missile = chasing(sim), plain = flying(), kept = chasing(plain);
  still(plain, 2.1);
  assert.deepEqual([plain.player.cloaked, kept.target], [true, plain.player], 'without Vanish the lock holds');
  still(sim, 1.9);
  assert.equal(missile.target, p);
  still(sim, 0.2);
  assert.deepEqual([p.cloaked, missile.target], [true, null]);
  close(sim.playerParams.boostSpeed, open * 1.2, 'faster in the dark');
  still(sim, p.dark.stats.time + 0.1);
  assert.equal(p.cloaked, false);
  close(sim.playerParams.boostSpeed, open, 'and not after it');
});

test('its own tractor clamp holds the Nightjar lit while it grips a ship; throwing a decoy does not', () => {
  const sim = flying(nightjar({ side: 'hegemony' }), { modules: [null, null, null], abilities: { hegemony: { id: 'tractorclamp', level: 1 } } });
  const p = sim.player;
  still(sim, 2.1);
  sim.spawnEnemy('strafer', forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(200).add(p.flight.position));
  still(sim, 2 * DT);
  assert.equal(p.cloaked, true);
  assert.deepEqual(cloaks(still(sim, DT, { ability: true })), [false], 'the clamp is an attack: it breaks the dark');
  assert.equal(heldLit(sim), 'clamp');
  assert.equal(p.dark.strike > 0, true, 'and opens the strike');
  Object.assign(p.dark, { strike: 0, cooldown: 0 });
  still(sim, p.ability.active - 0.1);
  assert.deepEqual([p.cloaked, p.dark.quiet], [false, 0], 'not while it holds');
  assert.deepEqual(cloaks(still(sim, 2.2)), [true], 'two seconds after it lets go');
  p.consumables = [{ id: 'decoy', count: 1 }];
  p.pick = 0;
  still(sim, DT, { useConsumable: true });
  assert.ok(sim.decoy);
  assert.equal(p.cloaked, true);
});

test('landed it is lit: it does not go dark in the bay, one dark comes out of it, a rearm readies it and a refit leaves it', () => {
  const sim = quiet('compact', { modules: [null, null, null] }, nightjar({ side: 'compact' }));
  const cap = withCarrier(sim), d = sim.player.dark;
  assert.equal(sim.player.cloaked, true, 'dark as it waited for the carrier');
  approach(sim, cap, 20);
  assert.ok(cloaks(flyIn(sim)).includes(false));
  assert.equal(sim.player.landing.phase, 'aboard');
  assert.equal(heldLit(sim), 'landed');
  assert.deepEqual([d.strike, d.quiet], [0, 0]);
  assert.ok(d.cooldown > 0);
  sim.refit(mergeLoadout({ modules: [{ id: 'repair', level: 1 }, null, null] }), []);
  assert.equal(sim.player.dark, d, 'its own through a refit');
  assert.equal(sim.rearm([]), true);
  assert.equal(sim.player.dark.cooldown, 0, 'ready');
  still(sim, 3);
  assert.equal(sim.player.cloaked, false);
  sim.changeShip(shipStats({ ...startingProgress(1), side: 'compact' }), mergeLoadout({}), []);
  assert.equal(sim.player.dark, null, 'the next ship has none');
});

test('dead, it is a wreck like any other: not dark, and nothing said', () => {
  const sim = flying();
  still(sim, 2.1);
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 0.001;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 1e4, owner: 'enemy', life: 1, radius: 0.6 });
  assert.deepEqual(cloaks(still(sim, 4)), []);
  assert.deepEqual([sim.player.alive, sim.player.cloaked], [false, false]);
});

test('passing between the legs of a planet sector holds it lit: it neither goes dark nor stays so', () => {
  const lit = { wait: 2, time: 4, cooldown: 10, window: 3 };
  const sim = flying();
  sim.phase = 'leaving';
  assert.equal(heldLit(sim), 'leaving');
  const d = createDark(lit);
  d.active = 3;
  assert.equal(stepDark(d, heldLit(sim) !== null, DT), 'end');
  assert.deepEqual([d.active, d.strike, d.cooldown], [0, 0, 10]);
});

test('aboard, a cooling dark or an open strike is something to rearm', () => {
  const sim = quiet('compact', { modules: [null, null, null] }, nightjar({ side: 'compact' }));
  approach(sim, withCarrier(sim), 20);
  flyIn(sim);
  const run0 = createRun(7, [], 'nightjar', 'compact'), progress = { ...startingProgress(1), side: 'compact', credits: 1000, stock: {} };
  sim.rearm([]);
  assert.deepEqual(rearmAboard(run0, sim, progress), { ok: false, reason: 'full' });
  sim.player.dark.cooldown = 3;
  assert.equal(rearmAboard(run0, sim, progress).ok, true);
  Object.assign(sim.player.dark, { cooldown: 0, strike: 1 });
  assert.equal(rearmAboard(run0, sim, progress).ok, true, 'its cooldown is still to come');
});

test('its dark is carried to the next leg of a planet sector', () => {
  const run0 = { ...createRun(3, [], 'nightjar'), planet: true, twist: null };
  const make = (r) => createSim({ ...sectorOptions(r), tuning: TUNING_DEFAULTS, ship: nightjar(), loadout: mergeLoadout({ modules: [null, null, null] }) });
  const sim = make(run0);
  Object.assign(sim.player.dark, { active: 0, strike: 1.5, cooldown: 0, quiet: 0.4 });
  const next = make(foldLeg(run0, sim, 'space'));
  const { active, strike, cooldown, quiet } = next.player.dark;
  assert.deepEqual({ active, strike, cooldown, quiet }, { active: 0, strike: 1.5, cooldown: 0, quiet: 0.4 });
});

// ---- beside what flies with it: a hired pilot, the rescue shuttle, a Bloom pilot's own ground ----

/** Hold the Nightjar of `sim` dark, or lit, and step it `seconds` with every enemy's guns and flight as they are. */
function hold(sim, dark, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    Object.assign(sim.player.dark, dark ? { active: 5, strike: 0, cooldown: 0 } : { active: 0, strike: 0, cooldown: 5 });
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
}

test('dark, it still lands with a hired pilot and a shuttle out: the shuttle flies its round, and the bay takes it in', () => {
  const sim = squadron({ wing: 2, mates: 1, hires: toHire('compact', ['regular']), ship: nightjar({ side: 'compact', baffles: 5, rank: 3 }) });
  land(sim);
  const [hire] = sim.orderStatus().hires;
  assert.ok(sim.send('pilot', 'with', 1, hire.id), 'hired');
  const w = sim.wing.find((x) => x.mate && !x.bought);
  hullPoint(sim.home.cap, new Vector3(500, 40, 0), w.flight.position);
  Object.assign(w.dmg, { shield: 0, hull: 1 });
  const source = sim.spawnEnemy('dart', sim.player.flight.position.clone().addScalar(900));
  sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: w.flight.velocity.clone(), damage: 3, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  calm(sim, DT);
  assert.ok(sim.fetchPod(w.id, 1), 'the shuttle is called');
  calm(sim, 6);
  assert.ok(sim.launch());
  calm(sim, 6);
  assert.equal(sim.player.landing, null);
  for (let i = 0; i < 90 && sim.pods[0].state !== 'home'; i++) {
    sim.player.dark.active = 5;
    calm(sim, 1);
    assert.equal(sim.player.cloaked, true);
  }
  assert.equal(sim.pods[0].state, 'home');
  assert.ok(sim.wing.some((x) => x.alive && x.bought && x.mate), 'the hired pilot flies with it still');
  sim.player.dark.active = 5;
  land(sim); // asserts it is aboard
  assert.equal(heldLit(sim), 'landed');
});

test('dark, an enemy leaves it for the next ship of its side, the shuttle as any other, and comes back to it lit', () => {
  const sim = squadron({ wing: 1, mates: 1, ship: nightjar({ side: 'compact', baffles: 5 }) }), w = sim.wing[0];
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -300)));
  assert.equal(dart.side, 'hegemony');
  const at = (ship, away) => { ship.flight.position.copy(dart.flight.position).add(new Vector3(away, 0, 0)); };
  const shuttle = { ...w, id: 99999, freighter: true, shuttle: {}, flight: { ...w.flight, position: new Vector3() } };
  sim.freighters.push(shuttle);
  at(sim.player, 200); at(w, 500); at(shuttle, 400);
  sim.player.cloaked = false;
  assert.equal(pickQuarry(dart, sim), sim.player);
  sim.player.cloaked = true;
  assert.equal(pickQuarry(dart, sim), shuttle, 'the nearer of the two');
  at(w, 350);
  assert.equal(pickQuarry(dart, sim), w, 'no draw of its own');
  sim.player.cloaked = false;
  assert.equal(pickQuarry(dart, sim), sim.player);
});

test("on a Bloom pilot's own ground it goes dark as anywhere: the landing force goes for the nests and fliers meanwhile, and for it again once lit", () => {
  const sim = groundSim({ seed: 1, sector: 8, ship: nightjar({ side: 'bloom', baffles: 5 }) }), over = () => {
    sim.player.flight.position.set(0, sim.terrain.surfaceAt(0, 0) + 200, 0);
    sim.player.flight.velocity.set(0, 0, -60);
  };
  const raiders = () => sim.enemies.filter((e) => e.alive && !e.friendly && !e.fenced && !e.grounded && e.arrival <= 0);
  assert.equal(heldLit(sim), null);
  for (let i = 0; i < 80 && raiders().length === 0; i++) { over(); hold(sim, false, 1); }
  assert.ok(raiders().length > 0);
  for (const lit of [true, false, true]) {
    for (let i = 0; i < 4; i++) { over(); hold(sim, !lit, 1); }
    assert.equal(sim.player.cloaked, !lit);
    const on = raiders().filter((e) => pickQuarry(e, sim) === sim.player).length;
    assert.ok(lit ? on > 0 : on === 0, `${on} on it, ${lit ? 'lit' : 'dark'}`);
    if (!lit) assert.ok(raiders().some((e) => pickQuarry(e, sim)?.friendly), 'for what else is there');
  }
});

// ---- the module comes off ----

test('the cloak module does not fit the Nightjar: a saved loadout loses it from its slot on load, and it stays owned', () => {
  assert.equal(fitsShip('nightjar', 'cloak'), false);
  for (const id of SHIP_IDS) if (id !== 'nightjar') assert.equal(fitsShip(id, 'cloak'), true, id);
  const p = mergeProgress({ items: { cloak: 4, repair: 2 }, fleet: { wayfarer: {}, nightjar: { moduleSlots: 2 } }, ship: 'nightjar' }, 1);
  assert.equal(p.items.cloak, 4, 'still owned');
  const saved = { modules: [{ id: 'cloak', level: 4 }, { id: 'repair', level: 2 }, null] };
  const l = mergeLoadouts({ wayfarer: saved, nightjar: saved }, null, p);
  assert.deepEqual(l.nightjar.modules, [null, { id: 'repair', level: 2 }, null], 'that slot emptied, the other kept');
  assert.deepEqual(l.wayfarer.modules, [{ id: 'cloak', level: 4 }, { id: 'repair', level: 2 }, null], 'the others keep theirs');
  assert.deepEqual(mergeLoadouts({ nightjar: null }, null, p).nightjar.modules, [null, null, null], 'the default loadout for it has none');
  assert.deepEqual(mergeLoadouts(null, saved, p).nightjar.modules, [null, { id: 'repair', level: 2 }, null], 'nor an old one-loadout save');
  assert.deepEqual(armedLoadout(p, saved, 'nightjar').modules, [null, { id: 'repair', level: 2 }, null], 'nor is it ever armed');
  assert.equal(armedLoadout(p, { modules: [{ id: 'drone', level: 1 }] }, 'nightjar').modules[0], null, 'an unowned one leaves the slot empty');
  assert.deepEqual(armedLoadout(p, saved, 'wayfarer').modules[0], { id: 'cloak', level: 4 });
});

test('the dock does not offer the cloak for the Nightjar', () => {
  const p = mergeProgress({ items: { repair: 1 } }, 1);
  assert.deepEqual(ownedIds(p, 'module', 'nightjar'), ['repair']);
  assert.deepEqual(ownedIds(p, 'module', 'wayfarer'), ['cloak', 'repair']);
});

// ---- shown ----

test('the mark by the boost bar says whether it is dark, and why not: hold fire, dark, strike, recharge, held lit; none on another ship', () => {
  const sim = flying(), d = sim.player.dark;
  const mark = (state) => { Object.assign(d, { quiet: 0, active: 0, strike: 0, cooldown: 0 }, state); return darkMark(sim); };
  assert.deepEqual(mark({ quiet: 0.5 }), { state: 'wait', label: 'HOLD FIRE', left: 1.5, share: 0.25 });
  assert.deepEqual(mark({ active: 3 }), { state: 'dark', label: 'DARK', left: 3, share: 0.75 });
  assert.deepEqual(mark({ strike: 1.5 }), { state: 'strike', label: 'STRIKE', left: 1.5, share: 0.5 });
  assert.deepEqual(mark({ cooldown: 7.5 }), { state: 'cooling', label: 'RECHARGE', left: 7.5, share: 0.25 });
  sim.player.landing = { phase: 'aboard' };
  assert.deepEqual(mark({ quiet: 5 }), { state: 'lit', label: 'LANDED', left: null, share: 0 });
  sim.player.landing = null;
  const phase = sim.phase;
  sim.phase = 'leaving';
  assert.equal(mark({ quiet: 5 }).label, 'IN TRANSIT');
  sim.phase = phase;
  sim.player.ability = { id: 'tractorclamp', active: 1 };
  assert.equal(mark({ quiet: 5 }).label, 'CLAMPING');
  sim.player.ability = null;
  sim.player.alive = false;
  assert.equal(mark({}), null, 'not on a wreck');
  assert.equal(darkMark(flying(BASE_SHIP)), null);
});
