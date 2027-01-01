// The encounters show's sim (see docs/superpowers/specs/2026-11-24-encounters-show-design.md): every encounter at
// every variant stages, acts, and lives through its show unless dying is its act; a show is the same every time and
// never touches a run.
import { WAR_UNITS } from '../src/sim/warunits.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { ENCOUNTER_PAGES, entrySide } from '../src/sim/encounterpages.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { buildersOf } from '../src/gen/sidekits.js';
import { FLOOR, OPENING, SHOW_GAP, SHOW_LOOP, stageShow } from '../src/sim/show.js';
import { showControls } from '../src/sim/showpilot.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { ELITE_HULL, createSim } from '../src/sim/world.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DEFAULT_LOADOUT, mergeLoadout } from '../src/sim/loadout.js';
import { castOf, newWar } from '../src/sim/campaign.js';
import { mateShip } from '../src/sim/squadron.js';
import { DT, controls } from './simkit.js';
import { arriving } from '../src/sim/hyperspace.js';

const SHIPS = ENCOUNTER_SECTIONS[0].ids;
const BOSSES = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;
const MET = Object.fromEntries(SHIPS.map((id) => [id, 1])); // every Ship met as an elite, so its elite variants come
/** `id`'s variants as `side` builds it: by default the first side that builds it in its look, if any does. */
const variantsOf = (id, side = buildersOf(id)[0] ?? null) => encounterVariants(id, MET, side);
/** Every entry of every page of the tab: each type, and the side it is staged for there. */
const ENTRIES = ENCOUNTER_PAGES.flatMap((p) => p.sections.flatMap((s) => s.ids.map((id) => [id, entrySide(p.id, id)])));
const stage = (id, variant = variantsOf(id)[0], phase = 1, loadout = DEFAULT_LOADOUT) => stageShow({ id, variant, phase, ship: BASE_SHIP, loadout, tuning: TUNING_DEFAULTS });

/** Every staged ship's id (a boss's parts among them). */
const stagedIds = (show) => new Set(show.staged.ships.map((e) => e.id));

/** Step `show` for `seconds`, calling `each(events)` every step; the events. */
function play(show, seconds, each = () => {}) {
  const all = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    show.step(DT);
    const ev = show.sim.drainEvents();
    each(ev);
    all.push(...ev);
  }
  return all;
}

/** The acts: events an encounter's weapons, launches and contacts send. */
const ACTS = new Set(['airfieldScramble',
  'shot', 'strike', 'throwBack', 'snipe', 'beam', 'beamCharge', 'prismLance', 'crystals', 'missile', 'mineDrop', 'flakFire', 'burst', 'shockRing', 'scramble', 'birth', 'clutch', 'acidVolley', 'acidJets',
  'leechLatch', 'riderLatch', 'mimicWake', 'shoalRun', 'ward', 'contact', 'sawRev', 'intercept', 'glint', 'empWind', 'emp', 'kitModule', 'lockWarn',
  'chew', 'spew', 'storm', 'ray', 'weld', 'smokeFire', 'swarm', // the Swarm's change of shape: its drones are no ships
]);
const SOURCE_NEAR = 15; // an act event with no id (a missile, a mine, flak, a beam) is its source's when it starts this near it
/** The encounter's own ships among the staged: those of its role, and a boss's parts (not a shield drone's darts). */
const ownShips = (id, show) => show.staged.ships.filter((e) => e.role === (WAR_UNITS[id] ? 'vehicle' : id) || e.mount);
/**
 * Whether an event is one of the encounter's own (`own`) acting: an act it sends by its id, or that starts at it, or
 * a launch (a ship spawned whose parent it is: a hive's spore).
 */
function isAct(ev, own) {
  if (ev.type === 'spawn') return own.some((e) => e.id === ev.ship.parent);
  if (ev.type === 'walker' || ev.type === 'diver' || ev.type === 'fort') return ev.what === 'fired';
  if (ev.type === 'sheath') return ['strikes', 'rockets', 'thorns', 'spit'].includes(ev.what) && own.some((e) => e.id === ev.id);
  if (!ACTS.has(ev.type) || ev.owner === 'player') return false;
  if (ev.type === 'storm' && (ev.what === 'inside' || ev.what === 'coil')) return false; // done to it, not by it
  if (own.some((e) => e.id === ev.id)) return true;
  const at = ev.from ?? ev.pos;
  return ev.owner === 'enemy' && Boolean(at) && own.some((e) => e.flight.position.distanceTo(at) < e.radius + SOURCE_NEAR);
}
/** The encounters with no weapon: their act is to be hit (a 'hit' on them, or hp lost). */
const UNARMED = new Set(['generator', 'reactor', 'radar', 'relay', 'mast', 'silo', 'truck', 'railcar', 'crawler', 'burner', 'waybuoy', 'balloon', ...Object.keys(WAR_UNITS)]); // a convoy's vehicles: their gun rides apart; an army's stand there with no army to fire for
/**
 * The encounters whose act is to die: a rammer's blast, spores popping or withering, a row going up, a derelict
 * cracking, a rider consumed as the ship it holds becomes the Bloom's.
 */
const DIES = new Set(['rammer', 'spore', 'tank', 'pod', 'gasbarge', 'derelict', 'rider']);

/** The phases of boss `id`: the Gate's five stages, every other's three. */
const phasesOf = (id) => BOSS_PHASES[id].map((_, k) => k + 1);

test('every entry of every page, at every variant (and every phase of a boss), stages in its design', () => {
  for (const [id, side] of ENTRIES) {
    for (const variant of variantsOf(id, side)) {
      for (const phase of BOSSES.includes(id) ? phasesOf(id) : [1]) {
        const label = `${id} ${variant.key} phase ${phase}`;
        const show = stage(id, variant, phase);
        const { ships, structures, rocks } = show.staged;
        assert.ok(ships.length + structures.length + rocks.length > 0, `${label}: nothing staged`);
        if (variant.look !== null && !BOSSES.includes(id)) {
          const own = ships.filter((e) => e.role === id);
          assert.ok(own.length > 0, `${label}: no ${id} staged`);
          for (const e of own) { // a machine with parts: its own design, then its parts' (see encountervariants.js)
            const design = e.parts ? [e.plan.design, ...new Set(e.parts.map((p) => p.plan.design))] : e.plan.design;
            assert.deepEqual(design, variant.design, label);
          }
        }
        if (BOSSES.includes(id)) {
          assert.equal(show.sim.boss?.look, variant.look, label);
          assert.equal(show.sim.boss.phase, phase, label);
          if (id === 'greatgate') assert.deepEqual([show.sim.boss.ai.at, show.sim.boss.ai.change], [phase, null], `${label}: its body as that stage has it`);
        }
        if (id === 'derelict') assert.deepEqual(rocks.map((r) => r.satellite), [variant.design], label);
        if (structures.length) assert.ok(structures.every((s) => s.kind === id), label);
        if (variant.elite) {
          const [lead, ...rest] = ships.filter((e) => e.role === id);
          assert.ok(lead.kit && lead.elite, `${label}: the lead is kitted`);
          assert.ok(rest.every((e) => !e.kit), `${label}: only the lead`);
        } else assert.ok(ships.every((e) => !e.kit), `${label}: no kit`);
      }
    }
  }
});

test('the usual groups: darts three, fins a shoal, spores a brood, the shield drone with a dart pack, a barbshell clamped', () => {
  const count = (id, role = id) => stage(id).staged.ships.filter((e) => e.role === role).length;
  assert.equal(count('dart'), 3);
  assert.equal(count('needlefin'), 6);
  assert.equal(count('spore'), 3);
  assert.equal(count('shielder'), 1);
  assert.equal(count('shielder', 'dart'), 3);
  assert.equal(count('sniper'), 1);
  assert.equal(count('rider', 'gunboat'), 1, 'a ship for the rider to take');
  const prey = stage('rider').staged.ships.find((e) => e.role === 'gunboat');
  assert.deepEqual([prey.side, prey.plan.design], ['rogue', 'rogue-gunboat'], "a raider: in the show's raiders' look");
  assert.equal(stage('tank').staged.structures.length, 3);
  assert.equal(stage('mast').staged.structures.length, 1);
  const row = stage('tank').sim;
  assert.deepEqual([row.sites.length, row.sites[0].x, row.sites[0].z], [1, 0, 0], 'the row stands on one site, on the levelled centre');
  const barb = stage('barbshell');
  assert.ok(barb.staged.ships[0].ai.perch, 'clamped to its rock');
  assert.equal(barb.staged.rocks.length, 1);
});

test('an elite is staged as the director stages a lone elite: twice the hull, its kit fixed per variant', () => {
  const v = variantsOf('dart').find((x) => x.elite);
  const a = stage('dart', v), b = stage('dart', v);
  const [lead, mate] = a.staged.ships;
  assert.equal(lead.dmg.hullMax, mate.dmg.hullMax * ELITE_HULL);
  assert.deepEqual(JSON.stringify(lead.kit), JSON.stringify(b.staged.ships[0].kit));
});

test('a boss entry and an elite variant open with their hyperspace arrival, as in flight; a plain one appears', () => {
  const boss = stage('carrier');
  assert.ok(boss.staged.ships.every(arriving), 'the boss and its parts jump in');
  const [lead, mate] = stage('dart', variantsOf('dart').find((x) => x.elite)).staged.ships;
  assert.ok(arriving(lead), 'the elite jumps in');
  assert.equal(arriving(mate), false, 'its plain mate appears');
  assert.ok(stage('dart').staged.ships.every((e) => !arriving(e)));
});

test('a type a side builds is staged for that side, in its look, what it guards with it, against a stand-in of another side', () => {
  for (const [id, side] of ENTRIES.filter(([, s]) => s !== null)) {
    for (const variant of variantsOf(id, side)) {
      const show = stage(id, variant);
      const own = show.staged.ships.filter((e) => e.role === id);
      assert.ok(own.every((e) => e.side === side && e.plan.design === `${side}-${id}`), `${side} ${id}`);
      const guarded = show.staged.ships.filter((e) => !e.mount && e.role !== id);
      if (id === 'shielder' || id === 'aegis' || id === 'pulsedrone') assert.ok(guarded.length > 0 && guarded.every((e) => e.side === side), `${side} ${id}: what it guards flies for it`);
    }
  }
  for (const side of ['compact', 'hegemony']) {
    const show = stageShow({ id: 'dart', variant: variantsOf('dart', side)[0], ship: { ...BASE_SHIP, side }, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    assert.equal(show.sim.player.side, null, `flying for the ${side}, the stand-in meets its darts unaligned`);
    const other = stageShow({ id: 'dart', variant: variantsOf('dart', 'rogue')[0], ship: { ...BASE_SHIP, side }, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    assert.equal(other.sim.player.side, side, 'against rogues it flies for its own side');
  }
});

test('every entry of every page, at every variant, acts within 20 s, and nothing staged dies but by its act', () => {
  for (const [id, side] of ENTRIES) {
    for (const variant of variantsOf(id, side)) {
      const show = stage(id, variant);
      const own = ownShips(id, show), ownIds = new Set(own.map((e) => e.id));
      const start = { ships: [...show.staged.ships], structures: [...show.staged.structures], rocks: [...show.staged.rocks] };
      const hidden = new Set(own.filter((e) => e.hidden).map((e) => e.id));
      let actedAt = null;
      const events = play(show, 20, (ev) => {
        if (actedAt !== null) return;
        const unveiled = own.some((e) => hidden.has(e.id) && !e.hidden);
        const hit = UNARMED.has(id) && (ev.some((e) => e.type === 'hit' && ownIds.has(e.targetId)) || start.structures.some((s) => s.hp < s.hpMax));
        const died = DIES.has(id) && [...own, ...start.structures, ...start.rocks].some((t) => !t.alive); // dying is its act
        if (ev.some((e) => isAct(e, own)) || unveiled || hit || died) actedAt = show.sim.time;
      });
      assert.ok(actedAt !== null, `${id} ${variant.key}: no act in 20 s (${[...new Set(events.map((e) => e.type))].join(', ')})`);
      if (!show.ended) events.push(...play(show, SHOW_LOOP - 20));
      assert.ok(show.sim.player.alive, `${id} ${variant.key}: the stand-in died`);
      if (DIES.has(id)) continue;
      const docked = new Set(events.filter((e) => e.type === 'fighterDocked').map((e) => e.id)); // a capital's fighter gone aboard its bay, to launch again: not dead; nor is a wreck gone through the Crescent
      const dead = [...start.ships.filter((e) => !e.alive && !docked.has(e.id) && !e.claim?.hauled).map((e) => e.role), ...start.structures.filter((s) => !s.alive).map((s) => s.kind)];
      assert.deepEqual(dead, [], `${id} ${variant.key}: died in its show`);
    }
  }
});

/** The stage a boss throws pieces of itself off in, whole of parts till then: the Gate its ring's, the prison barge a cell block with the drum on it. */
const LOSES_IN = Object.freeze({ greatgate: 4, barge: 4 });

test('a boss stays in its staged phase for 30 s, alive, in every phase, at every variant', () => {
  for (const id of BOSSES) {
    for (const [variant, phase] of variantsOf(id).flatMap((v) => phasesOf(id).map((n) => [v, n]))) {
      const show = stage(id, variant, phase);
      const boss = show.sim.boss;
      const { at: band, fallen } = BOSS_PHASES[id][phase - 1];
      if (fallen !== undefined) assert.equal(boss.split.bodies.filter((b) => !b.alive).length, fallen, `${id} ${phase}: as many of its bodies down`);
      else assert.ok(Math.abs(boss.dmg.hull / boss.dmg.hullMax - band) < 1e-9, `${id} ${phase}: staged at the top of its band`);
      let left = null, shattered = false;
      const inBodies = Boolean(ROLE_STATS[id]?.bodies); // in several bodies from the start: that is no shatter
      play(show, 30, () => {
        if (left === null && (boss.phase !== phase || !boss.alive)) left = show.sim.time;
        if (boss.split && !inBodies) shattered = true;
      });
      assert.equal(left, null, `${id} ${variant.key} phase ${phase}: left it at ${left?.toFixed(1)} s`);
      assert.equal(shattered, phase > 1 && id === 'prism', `${id} ${variant.key} phase ${phase}: shattered only in a phase that shatters`);
      if (!shattered && phase !== (Object.hasOwn(LOSES_IN, id) && LOSES_IN[id])) assert.ok(show.staged.ships.filter((e) => e.mount).every((p) => p.alive), `${id} ${variant.key} phase ${phase}: a part died`); // a shatter breaks its parts off; the Gate throws pieces of its own ring in its fourth stage
    }
  }
});

/** What a sim is now: every ship's id, role, place, speed and hull, the rocks and structures, the time, score and kills. */
const snapshot = (sim) => JSON.stringify({
  time: sim.time, score: sim.score, kills: sim.kills, phase: sim.phase,
  ships: [sim.player, ...sim.enemies].map((e) => [e.id, e.role, e.alive, e.flight.position.toArray(), e.flight.velocity.toArray(), e.dmg?.hull, e.dmg?.shield]),
  rocks: sim.asteroids.map((a) => [a.alive, a.hp]), structures: sim.structures.map((s) => [s.alive, s.hp]),
});

/** A run's sim (sector 3, its waves coming) and how the isolation test flies it. */
const runSim = () => createSim({ seed: 21, environment: 'belt', sector: { number: 3, boss: 'carrier', hull: null, score: 0, slot: 0 } });
const steer = (sim) => controls(sim, { throttle: 1, fire: sim.time > 5 });
const RUN_STEPS = 900;
/**
 * The run's sim stepped alone, as this file loads: before any test stages a show, so whatever a show might write
 * where a run could read it (at staging or stepping) cannot already be in it. Each step's event types, and the end.
 */
const ALONE = (() => {
  const sim = runSim(), events = [];
  for (let i = 0; i < RUN_STEPS; i++) {
    sim.step(DT, steer(sim));
    events.push(sim.drainEvents().map((e) => e.type));
  }
  return { events, state: snapshot(sim) };
})();

test('the same staging gives the same states, step for step', () => {
  for (const [id, phase] of [['dart', 1], ['mimic', 1], ['flak', 1], ['carrier', 2], ['stormfort', 3]]) {
    const a = stage(id, variantsOf(id)[0], phase), b = stage(id, variantsOf(id)[0], phase);
    for (let i = 0; i < 300; i++) {
      a.step(DT);
      b.step(DT);
      assert.equal(snapshot(a.sim), snapshot(b.sim), `${id}: apart at step ${i}`);
      assert.deepEqual(a.sim.drainEvents().map((e) => e.type), b.sim.drainEvents().map((e) => e.type));
    }
  }
});

test('the pilot draws nothing: asking it again changes nothing', () => {
  const once = stage('frigate'), often = stage('frigate');
  for (let i = 0; i < 240; i++) {
    for (let k = 0; k < 3; k++) assert.deepEqual(JSON.stringify(showControls(often)), JSON.stringify(showControls(often)));
    once.step(DT);
    often.step(DT);
  }
  assert.equal(snapshot(once.sim), snapshot(often.sim));
});

test("a show never touches a run: a run's sim stepped alone and stepped beside shows end the same", () => {
  const beside = runSim();
  const shows = ['dart', 'jelly', 'carrier', 'flak', 'derelict'].map((id) => stage(id));
  for (let i = 0; i < RUN_STEPS; i++) {
    for (const show of shows) show.step(DT);
    beside.step(DT, steer(beside));
    assert.deepEqual(beside.drainEvents().map((e) => e.type), ALONE.events[i], `apart at step ${i}`);
  }
  assert.equal(snapshot(beside), ALONE.state);
});

test('a show ends at SHOW_LOOP, or SHOW_GAP after the act that ends it', () => {
  const dart = stage('dart');
  let at = null;
  play(dart, SHOW_LOOP + 1, () => { if (at === null && dart.ended) at = dart.sim.time; });
  assert.ok(Math.abs(at - SHOW_LOOP) < DT * 1.5, `ended at ${at}`);
  const rammer = stage('rammer');
  let blew = null, ended = null;
  play(rammer, SHOW_LOOP, (ev) => {
    if (blew === null && ev.some((e) => e.type === 'explode' && e.role === 'rammer')) blew = rammer.sim.time;
    if (ended === null && rammer.ended) ended = rammer.sim.time;
  });
  assert.ok(blew !== null && blew < 20, 'the rammer blew');
  assert.ok(Math.abs(ended - (blew + SHOW_GAP)) < DT * 1.5, `ended ${ended} after a blast at ${blew}`);
});

test('the stand-in holds fire through the opening, then fights; it never cloaks', () => {
  const show = stage('strafer');
  const events = play(show, SHOW_LOOP);
  const shots = events.filter((e) => e.type === 'shot' && e.owner === 'player');
  assert.ok(shots.length > 0, 'it fires');
  // the first shot comes after the opening: no player shot before OPENING
  const firstShot = (() => { const s = stage('strafer'); let t = null; play(s, 10, (ev) => { if (t === null && ev.some((e) => e.type === 'shot' && e.owner === 'player')) t = s.sim.time; }); return t; })();
  assert.ok(firstShot >= OPENING, `fired at ${firstShot}`);
  assert.ok(!events.some((e) => e.type === 'cloak'), 'it cloaked');
  assert.ok(events.some((e) => e.type === 'hit' && stagedIds(show).has(e.targetId)), 'it hits the encounter');
});

test('the stand-in uses its modules: flares on a closing missile, repair below half, overdrive and the drone while engaging', () => {
  const flares = mergeLoadout({ ...DEFAULT_LOADOUT, moduleSlots: 2, modules: [{ id: 'flares', level: 1 }, { id: 'repair', level: 1 }] });
  const fr = stage('frigate', variantsOf('frigate')[0], 1, flares);
  fr.sim.player.dmg.hull = 0.4 * fr.sim.player.dmg.hullMax;
  const ev = play(fr, 20);
  assert.ok(ev.some((e) => e.type === 'flares' && e.owner === 'player'), 'no flares against the missiles');
  assert.ok(ev.some((e) => e.type === 'module' && e.id === 'repair' && e.on), 'no repair below half');
  const fight = mergeLoadout({ ...DEFAULT_LOADOUT, moduleSlots: 2, modules: [{ id: 'overdrive', level: 1 }, { id: 'drone', level: 1 }] });
  const on = play(stage('gunboat', variantsOf('gunboat')[0], 1, fight), 20).filter((e) => e.type === 'module' && e.on).map((e) => e.id);
  assert.ok(on.includes('overdrive') && on.includes('drone'), `modules started: ${on.join(', ')}`);
});

test('point defense is lent a stock seeker when the loadout has no missile or mine, and only then', () => {
  const lance = mergeLoadout({ ...DEFAULT_LOADOUT, secondaries: [{ id: 'lance', level: 2 }, null, null] });
  const lent = stage('pointdef', variantsOf('pointdef')[0], 1, lance);
  assert.equal(lent.sim.player.secondaries[0].id, 'seeker');
  assert.ok(play(lent, 20).some((e) => e.type === 'intercept'), 'it intercepts the seeker');
  const swarm = mergeLoadout({ ...DEFAULT_LOADOUT, secondaries: [{ id: 'swarm', level: 3 }, null, null] });
  assert.equal(stage('pointdef', variantsOf('pointdef')[0], 1, swarm).sim.player.secondaries[0].id, 'swarm');
  assert.equal(stage('flak', variantsOf('flak')[0], 1, lance).sim.player.secondaries[0].id, 'lance', 'nothing lent elsewhere');
  assert.equal(lance.secondaries[0].id, 'lance', 'the loadout handed in is untouched');
  // The stand-in fires only its selected secondary, the first armed: a seeker behind a lance is never fired, so lend.
  const behind = stage('pointdef', variantsOf('pointdef')[0], 1, mergeLoadout({ ...DEFAULT_LOADOUT, secondarySlots: 2, secondaries: [{ id: 'lance', level: 2 }, { id: 'seeker', level: 1 }, null] }));
  const fired = behind.sim.player.secondaries[behind.sim.player.selected];
  assert.equal(fired.id, 'seeker', `it fires a ${fired.id}`);
  assert.ok(play(behind, 20).some((e) => e.type === 'intercept'), 'it intercepts the seeker behind the lance');
  const first = stage('pointdef', variantsOf('pointdef')[0], 1, { ...DEFAULT_LOADOUT, secondarySlots: 2, secondaries: [null, { id: 'seeker', level: 2 }, null] });
  assert.deepEqual(first.sim.player.secondaries.map((w) => [w.id, w.level, w.slot]), [['seeker', 2, 1]], 'the first armed is a seeker: nothing lent');
});

test('the pulse drone screens a gunboat, lent a stock seeker the way point defense is, and pops it', () => {
  const ships = stage('pulsedrone').staged.ships;
  assert.deepEqual(ships.map((e) => e.role).sort(), ['gunboat', 'pulsedrone']);
  const lance = mergeLoadout({ ...DEFAULT_LOADOUT, secondaries: [{ id: 'lance', level: 2 }, null, null] });
  const lent = stage('pulsedrone', variantsOf('pulsedrone')[0], 1, lance);
  assert.equal(lent.sim.player.secondaries[0].id, 'seeker');
  const ev = play(lent, 30);
  assert.ok(ev.some((e) => e.type === 'shockRing'), 'it pulses');
  assert.ok(ev.some((e) => e.type === 'ordnanceHit' && e.targetId === null), 'and pops a seeker');
});

test('the scavenger is staged with drops lying past it, sucks them up before the stand-in reaches them, and spits', () => {
  for (const variant of variantsOf('scavenger')) {
    const show = stage('scavenger', variant);
    const [e] = show.staged.ships;
    assert.equal(e.role, 'scavenger');
    const drops = show.sim.pickups.filter((p) => p.alive);
    assert.equal(drops.length, 3, 'three drops staged');
    assert.ok(drops.every((p) => p.pos.distanceTo(show.sim.player.flight.position) > e.flight.position.distanceTo(show.sim.player.flight.position)), 'past it');
    const ev = play(show, 15);
    assert.equal(e.ai.hoard.length, 3, `${variant.key}: it took them all`);
    assert.equal(ev.filter((v) => v.type === 'pickup').length, 0, 'the stand-in gathered none');
    assert.ok(ev.some((v) => v.type === 'spew' && v.id === e.id), 'and it spits');
  }
});

test('the Reaver is staged with its escorts and a Compact and a Hegemony wreck past it, and strips one', () => {
  for (const variant of variantsOf('reaver')) {
    const show = stage('reaver', variant);
    const [e, ...escorts] = show.staged.ships;
    assert.equal(e.role, 'reaver');
    assert.deepEqual(escorts.map((x) => x.role), ['dart', 'dart'], 'its two escorts');
    assert.deepEqual(show.sim.wreckHulks.map((h) => h.side), ['compact', 'hegemony'], 'two wrecks staged');
    const ev = play(show, 15);
    assert.ok(ev.some((v) => v.type === 'stripped' && v.id === e.id), `${variant.key}: it strips one`);
  }
});

test('a show takes its ship, loadout and tuning by value, and its sim floors the stand-in and the encounter', () => {
  const show = stage('gunboat');
  assert.equal(show.sim.player.dmg.floor, FLOOR);
  assert.ok(show.staged.ships.every((e) => e.dmg.floor === FLOOR));
  const boss = stage('stormfort', variantsOf('stormfort')[0], 2);
  assert.ok(Math.abs(boss.sim.boss.dmg.floor - (BOSS_PHASES.stormfort[2].at + 0.02)) < 1e-9);
  assert.ok(boss.staged.ships.filter((e) => e.mount).every((p) => p.dmg.floor === FLOOR));
  assert.equal(stage('carrier', variantsOf('carrier')[0], 3).sim.boss.dmg.floor, 0.05);
  assert.equal(stage('silo').staged.structures[0].floor, FLOOR);
  assert.equal(stage('tank').staged.structures[0].floor, 0, 'a row is free to go up');
});

/** Player bolts of `damage` at `ship` from six sides, from just outside its own hull. */
function pound(sim, ship, damage) {
  const c = ship.flight.position, reach = (ship.hull?.reach ?? ship.radius) + 4;
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const from = c.clone().addScaledVector(new Vector3(...d), reach);
    sim.projectiles.spawn({ pos: from, vel: c.clone().sub(from).normalize().multiplyScalar(600), damage, owner: 'player', life: 1, radius: 0.6 });
  }
}

test("a boss under fire that would kill it stops at its floor, in its phase, in every phase", () => {
  for (const id of BOSSES) {
    for (const phase of phasesOf(id)) {
      const show = stage(id, variantsOf(id)[0], phase);
      const boss = show.sim.boss;
      const hit = boss.split?.bodies.filter((b) => b.alive) ?? [boss]; // a boss in several bodies is hit, and floored, on them
      const over = (e) => e.dmg.hull > e.dmg.floor * e.dmg.hullMax + 1e-6;
      for (let k = 0; k < 150 && hit.some(over); k++) {
        pound(show.sim, hit.find(over), 1e9);
        play(show, 0.25);
      }
      if (id === 'greatgate') for (let k = 0; k < 60; k++) { // and stays there: its last stand, which ends its floor, is no part of a show
        pound(show.sim, boss, 1e9);
        play(show, 0.25);
      }
      for (const e of hit) {
        assert.ok(e.alive, `${id} phase ${phase}: died`);
        assert.ok(Math.abs(e.dmg.hull / e.dmg.hullMax - e.dmg.floor) < 1e-9, `${id} phase ${phase}: hull at ${(e.dmg.hull / e.dmg.hullMax).toFixed(3)}, floor ${e.dmg.floor}`);
      }
      assert.equal(boss.phase, phase, `${id}: left phase ${phase}`);
    }
  }
});

test("a boss's phase is entered through the sim's own phase change: the ovarch's third sheds its plates", () => {
  const show = stage('ovarch', variantsOf('ovarch')[0], 3);
  assert.ok(show.sim.boss.parts.some((p) => p.role === 'plate'), 'it had plates');
  assert.ok(show.sim.boss.parts.filter((p) => p.role === 'plate').every((p) => !p.alive));
  assert.ok(!show.staged.ships.some((e) => e.role === 'plate'), 'no shed plate is staged');
  assert.ok(stage('ovarch', variantsOf('ovarch')[0], 2).staged.ships.some((e) => e.role === 'plate'), 'phase 2 keeps them');
});

test('the ovarch spits acid that bursts into its cloud in its show, at every variant, in every phase', () => {
  for (const [variant, phase] of variantsOf('ovarch').flatMap((v) => phasesOf('ovarch').map((n) => [v, n]))) {
    const show = stage('ovarch', variant, phase);
    let puffs = 0;
    const events = play(show, 20, () => { puffs = Math.max(puffs, show.sim.cloud.activeCount); });
    assert.ok(events.some((e) => e.type === 'acidVolley' && e.id === show.sim.boss.id), `${variant.key} phase ${phase}: it spat`);
    assert.ok(events.some((e) => e.type === 'burst' && e.kind === 'acid'), `${variant.key} phase ${phase}: a glob burst`);
    assert.ok(puffs > 0, `${variant.key} phase ${phase}: its cloud`);
  }
});

test("a latched leech's drain never takes the stand-in under its floor", () => {
  const show = stage('leech');
  const d = show.sim.player.dmg;
  d.shield = d.shieldMax = 0;
  d.hull = FLOOR * d.hullMax;
  let latched = false;
  play(show, 10, (ev) => { latched ||= ev.some((e) => e.type === 'leechLatch'); });
  assert.ok(latched, 'it latched');
  assert.ok(show.sim.player.alive);
  assert.ok(d.hull >= FLOOR * d.hullMax - 1e-9, `hull ${d.hull} under its floor`);
});

test("a named pilot's show flies their own player ship, paint and kit, as a sector brings them (the rival flights design, §7)", () => {
  const roster = newWar(1).campaign.rosters.hegemony;
  const ship = { ...BASE_SHIP, side: 'compact' };
  for (const pilot of roster.map(castOf)) {
    const flown = () => stageShow({ pilot, ship, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
    const show = flown();
    const [e, ...rest] = show.staged.ships;
    assert.deepEqual([rest.length, e.role, e.shipId, e.pilot.id, e.side], [0, 'rival', mateShip(pilot), pilot.id, 'hegemony']);
    assert.equal(e.kit.plan, pilot.kit, 'armed with their kit');
    const flight = createSim({ seed: 1, tuning: TUNING_DEFAULTS, loadout: DEFAULT_LOADOUT, ship, environment: 'belt', bare: { rocks: [] } });
    const sector = flight.spawnRival(pilot, new Vector3(0, 0, -300));
    assert.deepEqual([e.plan, e.palette], [sector.plan, sector.palette], 'the ship they really fly');
  }
  const show = stageShow({ pilot: castOf(roster[0]), ship, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
  play(show, 12);
  assert.ok(show.staged.ships[0].alive && show.sim.player.alive, 'neither dies in a show');
});
