// The encounters show's sim (see docs/superpowers/specs/2026-11-24-encounters-show-design.md): every encounter at
// every variant stages, acts, and lives through its show unless dying is its act; a show is the same every time and
// never touches a run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterVariants } from '../src/sim/encountervariants.js';
import { OPENING, SHOW_GAP, SHOW_LOOP, stageShow } from '../src/sim/show.js';
import { showControls } from '../src/sim/showpilot.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { ELITE_HULL, createSim } from '../src/sim/world.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DEFAULT_LOADOUT, mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls } from './simkit.js';

const SHIPS = ENCOUNTER_SECTIONS[0].ids;
const BOSSES = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;
const MET = Object.fromEntries(SHIPS.map((id) => [id, 1])); // every Ship met as an elite, so its elite variants come
const variantsOf = (id) => encounterVariants(id, MET);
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
const ACTS = new Set([
  'shot', 'snipe', 'beam', 'beamCharge', 'missile', 'mineDrop', 'flakFire', 'burst', 'shockRing', 'scramble', 'birth', 'clutch', 'acid',
  'leechLatch', 'mimicWake', 'leviathanCharge', 'leviathanBite', 'intercept', 'glint', 'empWind', 'emp', 'kitModule', 'lockWarn', 'playerHit',
]);
/**
 * Whether an event is the encounter acting: an act of the enemy's, or of one of the staged ships by its id, or a
 * launch (a ship spawned whose parent is staged: a hive's spore).
 */
const isAct = (ev, ids) => (ev.type === 'spawn' && ids.has(ev.ship.parent))
  || (ACTS.has(ev.type) && ev.owner !== 'player' && (ev.owner === 'enemy' || ids.has(ev.id) || ev.type === 'playerHit'));
/** The encounters with no weapon: their act is to be hit (a 'hit' on them, or hp lost). */
const UNARMED = new Set(['generator', 'radar', 'relay', 'mast', 'silo']);
/** The encounters whose act is to die: a rammer's blast, spores popping or withering, a row going up, a derelict cracking. */
const DIES = new Set(['rammer', 'spore', 'tank', 'pod', 'derelict']);

test('every encounter, at every variant (and every phase of a boss), stages in its design', () => {
  for (const id of ENCOUNTER_IDS) {
    for (const variant of variantsOf(id)) {
      for (const phase of BOSSES.includes(id) ? [1, 2, 3] : [1]) {
        const label = `${id} ${variant.key} phase ${phase}`;
        const show = stage(id, variant, phase);
        const { ships, structures, rocks } = show.staged;
        assert.ok(ships.length + structures.length + rocks.length > 0, `${label}: nothing staged`);
        if (variant.look !== null && !BOSSES.includes(id)) {
          const own = ships.filter((e) => e.role === id);
          assert.ok(own.length > 0, `${label}: no ${id} staged`);
          for (const e of own) assert.equal(e.plan.design, variant.design, label);
        }
        if (BOSSES.includes(id)) {
          assert.equal(show.sim.boss?.look, variant.look, label);
          assert.equal(show.sim.boss.phase, phase, label);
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
  assert.equal(stage('tank').staged.structures.length, 3);
  assert.equal(stage('mast').staged.structures.length, 1);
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

test('every encounter, at every variant, acts within 20 s, and nothing staged dies but by its act', () => {
  for (const id of ENCOUNTER_IDS) {
    for (const variant of variantsOf(id)) {
      const show = stage(id, variant);
      const ids = stagedIds(show);
      const start = { ships: [...show.staged.ships], structures: [...show.staged.structures], rocks: [...show.staged.rocks] };
      const hidden = new Set(start.ships.filter((e) => e.hidden).map((e) => e.id));
      let actedAt = null;
      const events = play(show, 20, (ev) => {
        if (actedAt !== null) return;
        const unveiled = start.ships.some((e) => hidden.has(e.id) && !e.hidden);
        const ran = start.ships.some((e) => e.ai?.shoal?.mode === 'run'); // a needlefin shoal's run at the stand-in
        const hit = UNARMED.has(id) && (ev.some((e) => e.type === 'hit' && ids.has(e.targetId)) || start.structures.some((s) => s.hp < s.hpMax));
        const died = DIES.has(id) && [...start.ships, ...start.structures, ...start.rocks].some((t) => !t.alive); // dying is its act
        if (ev.some((e) => isAct(e, ids)) || unveiled || ran || hit || died) actedAt = show.sim.time;
      });
      assert.ok(actedAt !== null, `${id} ${variant.key}: no act in 20 s (${[...new Set(events.map((e) => e.type))].join(', ')})`);
      if (!show.ended) play(show, SHOW_LOOP - 20);
      if (DIES.has(id)) continue;
      const dead = [...start.ships.filter((e) => !e.alive).map((e) => e.role), ...start.structures.filter((s) => !s.alive).map((s) => s.kind)];
      assert.deepEqual(dead, [], `${id} ${variant.key}: died in its show`);
      assert.ok(show.sim.player.alive, `${id}: the stand-in died`);
    }
  }
});

test('a boss stays in its staged phase for 30 s, alive, in every phase, at every variant', () => {
  for (const id of BOSSES) {
    for (const [variant, phase] of variantsOf(id).flatMap((v) => [1, 2, 3].map((n) => [v, n]))) {
      const show = stage(id, variant, phase);
      const boss = show.sim.boss;
      const band = BOSS_PHASES[id][phase - 1].at;
      assert.ok(Math.abs(boss.dmg.hull / boss.dmg.hullMax - band) < 1e-9, `${id} ${phase}: staged at the top of its band`);
      let left = null;
      play(show, 30, () => { if (left === null && (boss.phase !== phase || !boss.alive)) left = show.sim.time; });
      assert.equal(left, null, `${id} ${variant.key} phase ${phase}: left it at ${left?.toFixed(1)} s`);
      assert.ok(show.staged.ships.filter((e) => e.mount).every((p) => p.alive), `${id} ${variant.key} phase ${phase}: a part died`);
    }
  }
});

/** What a sim is now: every ship's id, role, place, speed and hull, the rocks and structures, the time, score and kills. */
const snapshot = (sim) => JSON.stringify({
  time: sim.time, score: sim.score, kills: sim.kills, phase: sim.phase,
  ships: [sim.player, ...sim.enemies].map((e) => [e.id, e.role, e.alive, e.flight.position.toArray(), e.flight.velocity.toArray(), e.dmg?.hull, e.dmg?.shield]),
  rocks: sim.asteroids.map((a) => [a.alive, a.hp]), structures: sim.structures.map((s) => [s.alive, s.hp]),
});

test('the same staging gives the same states, step for step', () => {
  for (const [id, phase] of [['dart', 1], ['mimic', 1], ['flak', 1], ['carrier', 2], ['ringfort', 3]]) {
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

test("a show never touches a run: a run's sim stepped alone and stepped beside a show end the same", () => {
  const runSim = () => createSim({ seed: 21, environment: 'belt', sector: { number: 3, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  const alone = runSim(), beside = runSim();
  const shows = ['dart', 'jelly', 'carrier', 'flak', 'derelict'].map((id) => stage(id));
  const steer = (sim) => controls(sim, { throttle: 1, fire: sim.time > 5 });
  for (let i = 0; i < 900; i++) {
    alone.step(DT, steer(alone));
    for (const show of shows) show.step(DT);
    beside.step(DT, steer(beside));
    assert.deepEqual(alone.drainEvents().map((e) => e.type), beside.drainEvents().map((e) => e.type), `apart at step ${i}`);
  }
  assert.equal(snapshot(alone), snapshot(beside));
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
});

test('a show takes its ship, loadout and tuning by value, and its sim floors the stand-in and the encounter', () => {
  const show = stage('gunboat');
  assert.equal(show.sim.player.dmg.floor, 0.25);
  assert.ok(show.staged.ships.every((e) => e.dmg.floor === 0.25));
  const boss = stage('ringfort', variantsOf('ringfort')[0], 2);
  assert.ok(Math.abs(boss.sim.boss.dmg.floor - (BOSS_PHASES.ringfort[2].at + 0.02)) < 1e-9);
  assert.ok(boss.staged.ships.filter((e) => e.mount).every((p) => p.dmg.floor === 0.25));
  assert.equal(stage('carrier', variantsOf('carrier')[0], 3).sim.boss.dmg.floor, 0.05);
  assert.equal(stage('silo').staged.structures[0].floor, 0.25);
  assert.equal(stage('tank').staged.structures[0].floor, 0, 'a row is free to go up');
  assert.ok(!ROLE_STATS.dart.moored);
});
