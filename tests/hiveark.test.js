// The Hive-ark (docs/superpowers/specs/2026-12-07-hive-ark-design.md): the Bloom's capital, raided as the other two
// are, with its sacs' roots, its maw where its hurt skimmers mend, and its own finisher.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { createCapital } from '../src/sim/capital.js';
import { splitCapital } from '../src/sim/capitalbreak.js';
import { buildSectionMesh } from '../src/render/capital.js';
import { COUNT_WORDS } from '../src/ui/messages.js';
import { breakPart, fightersOf, partsOf, raidSector, typed, watch } from './capitalkit.js';
import { DT, controls } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { hullPoint } from '../src/sim/boss.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { MAW } from '../src/gen/hiveplan.js';
import { CAPITAL_RAID_FROM, HIVE_SCRAMBLE, RAIDED, SCRAMBLE, raidCard, raidCapital } from '../src/sim/capitalraid.js';
import { BREATH, FINISHER_KINDS, FORGE_REACH, inBreath } from '../src/sim/finisher.js';
import { REGROW_TIME, REGROW_TOUGH, ROOT, ROOT_TIME } from '../src/sim/hiveark.js';
import { SOLO } from '../src/sim/sectormix.js';

/** A raid on the Hive-ark, arrived, with its ship and every event so far in `events`. */
function ark(seed = 3) {
  const sim = raidSector(seed, 8, 'bloom');
  const events = [];
  watch(sim, 6, (e) => { events.push(e); });
  return { sim, events, cap: sim.capitals[0] };
}
const alive = (cap, role, s) => cap.parts.filter((p) => p.alive && p.role === role && (s === undefined || (p.mount.shields ?? p.mount.section) === s));
/** Open and silence section `s`: its glands and its knot. */
function open(sim, cap, s) {
  return ['emitter', 'firenode'].flatMap((role) => alive(cap, role, s).flatMap((p) => breakPart(sim, p)));
}
function wait(sim, seconds) {
  const events = [];
  watch(sim, seconds, (e) => { events.push(e); });
  return events;
}

test('a navy pilot meets the Hive-ark where the map drew the Bloom\'s slot, on the terms of any raid; nobody else does', () => {
  const card = (side, slot, k = 9, kind = 'open') => {
    for (let seed = 1; seed <= 60; seed++) {
      const got = raidCard(createRng(seed), { k, mix: SOLO, side, territory: { kind, sides: ['rogue'] }, planet: false, raids: 0, slot });
      if (got) return got;
    }
    return null;
  };
  assert.equal(RAIDED.bloom, 'hiveark');
  assert.equal(card('compact', 'rival2'), 'hiveark');
  assert.equal(card('hegemony', 'rival2'), 'hiveark');
  assert.equal(card(null, 'rival2'), null, 'unaligned');
  assert.equal(card('compact', 'open'), null, 'open space that was not the Bloom\'s slot');
  assert.equal(card('compact', 'rival2', CAPITAL_RAID_FROM - 1), null);
  assert.equal(raidCapital('bloom', 'bloom'), null);
});

test('it jumps in as a raid with its parts: twelve spitters, eight sacs, three bladders, six glands and three knots, and a patrol of skimmers and fusions', () => {
  const { sim, cap } = ark();
  assert.equal(sim.phase, 'raid');
  assert.equal(cap.design, 'hiveark');
  assert.equal(cap.side, 'bloom');
  for (const [role, n] of [['pdturret', 12], ['bay', 8], ['engine', 3], ['emitter', 6], ['firenode', 3], [ROOT, 0]]) assert.equal(partsOf(cap, role).length, n, role);
  const patrol = fightersOf(sim, cap);
  assert.deepEqual(patrol.map((e) => e.role).sort(), ['skimmer', 'skimmer', 'skimmer', 'strafer', 'strafer']);
  for (const e of patrol) assert.equal(e.side, 'bloom');
  assert.equal(patrol.find((e) => e.role === 'strafer').fusion, 'compact', 'a wreck of a side\'s that is not yours');
  assert.ok(HIVE_SCRAMBLE.flat().reduce((n, g) => n + g.count, 0) <= 30, 'about a raid\'s complement');
});

test('a sac burst takes its pair and bares one root; the section asks for the root', () => {
  const { sim, cap } = ark();
  open(sim, cap, 0);
  const sac = alive(cap, 'bay', 0)[0];
  const events = breakPart(sim, sac);
  assert.equal(alive(cap, 'bay', 0).length, 0);
  assert.equal(typed(events, 'rootExposed').length, 1);
  assert.equal(alive(cap, ROOT).length, 1);
  assert.ok(alive(cap, ROOT)[0].flight.position.distanceTo(sac.flight.position) < 20, 'where the sac was');
  assert.equal(sim.raidStatus().job.id, 'root');
});

test('a root burned in time keeps the pair gone for good and the section falls', () => {
  const { sim, cap } = ark();
  open(sim, cap, 0);
  breakPart(sim, alive(cap, 'bay', 0)[0]);
  const events = breakPart(sim, alive(cap, ROOT)[0]);
  assert.equal(typed(events, 'rootBurned').length, 1);
  assert.equal(typed(events, 'sectionDark').length, 1);
  wait(sim, REGROW_TIME + 2);
  assert.equal(alive(cap, 'bay', 0).length, 0);
});

test(`a root left withdraws after ${ROOT_TIME} s, and the pair grows back ${REGROW_TIME} s after its burst, weaker, unpaid a second time`, () => {
  const { sim, cap } = ark();
  open(sim, cap, 0);
  const sac = alive(cap, 'bay', 0)[0], whole = sac.dmg.hullMax;
  breakPart(sim, sac);
  const paid = sim.score;
  let events = wait(sim, ROOT_TIME + 0.5);
  assert.equal(alive(cap, ROOT).length, 0);
  assert.equal(typed(events, 'sacRegrown').length, 0);
  assert.equal(sim.raidStatus().job?.id === 'root', false);
  events = wait(sim, REGROW_TIME - ROOT_TIME);
  assert.equal(typed(events, 'sacRegrown').length, 2);
  const back = alive(cap, 'bay', 0);
  assert.equal(back.length, 2);
  assert.equal(back[0].dmg.hullMax, whole * REGROW_TOUGH);
  assert.ok(back.some((p) => p.mount.offset.equals(sac.mount.offset)), 'in its old socket');
  assert.equal(partsOf(cap, 'bay').length, 8, 'the dead pair is replaced, not added to');
  assert.equal(sim.raidStatus().job.id, 'bay');
  assert.ok(sim.score >= paid);
  const score = sim.score, other = back.find((p) => !p.mount.offset.equals(sac.mount.offset));
  breakPart(sim, other);
  assert.equal(sim.score, score, 'the pair pays once, whichever of the two you break next');
});

test('it is crippled once every sac is gone for good, its spitters standing or not, and counts defeated', () => {
  const { sim, cap } = ark();
  for (const s of [0, 1, 2]) {
    open(sim, cap, s);
    for (;;) {
      const sac = alive(cap, 'bay', s)[0];
      if (!sac) break;
      breakPart(sim, sac);
      if (!cap.crippled) breakPart(sim, alive(cap, ROOT)[0]);
    }
  }
  assert.equal(cap.crippled, true);
  assert.ok(alive(cap, 'pdturret').length > 0);
  assert.equal(sim.defeated.hiveark, 1);
});

test('a hurt skimmer of its makes for the maw, not a sac, is taken in there and comes back out by a sac', () => {
  const { sim, cap } = ark();
  const e = fightersOf(sim, cap).find((f) => f.role === 'skimmer');
  e.dmg.hull = e.dmg.hullMax * 0.2;
  e.dmg.shield = 0;
  const events = wait(sim, 0.1);
  assert.equal(typed(events, 'fighterRetreat').length, 1);
  assert.deepEqual(e.dock.bay.slot, CAPITAL_PLANS.hiveark.maw);
  e.flight.position.copy(hullPoint(cap, new Vector3(...MAW.center), new Vector3()));
  const docked = wait(sim, 0.1);
  assert.equal(typed(docked, 'fighterDocked').length, 1);
});

test('its finisher is the maw: its heart takes fire only from close, and its breath catches who sits before it', () => {
  assert.equal(FINISHER_KINDS.hiveark, 'maw');
  assert.equal(inBreath(new Vector3(0, -30, BREATH.lips - 40), 3), true);
  assert.equal(inBreath(new Vector3(0, 120, BREATH.lips - 40), 3), false);
  assert.equal(inBreath(new Vector3(0, -30, 0), 3), false);
  const { sim, cap } = ark();
  sim.skipWave();
  const events = wait(sim, 0.2);
  assert.equal(typed(events, 'finisherOpen').length, 1);
  const heart = sim.finisher.parts[0];
  assert.equal(sim.finisher.turnsAway(heart.flight.position.clone().add(new Vector3(FORGE_REACH + 10, 0, 0))), true);
  const before = new Vector3(0, -30, BREATH.lips - 40), f = sim.player.flight;
  sim.invincible = false;
  const hp = () => sim.player.dmg.hull + sim.player.dmg.shield, was = hp();
  for (let i = 0; i < Math.round(6 / DT); i++) {
    hullPoint(cap, before, f.position);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
  }
  assert.ok(hp() < was, 'the breath bites');
  breakPart(sim, heart, 1e6);
});

test('its finisher: the heart struck from in front of the maw breaks it up for the finishing pay', () => {
  const { sim, cap } = ark();
  sim.skipWave();
  wait(sim, 0.2);
  const heart = sim.finisher.parts[0];
  const from = hullPoint(cap, new Vector3(0, -30, -460), new Vector3()), to = heart.flight.position;
  sim.player.flight.position.copy(from);
  sim.projectiles.spawn({ pos: from.clone(), vel: to.clone().sub(from).setLength(400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const events = wait(sim, 0.5);
  assert.equal(typed(events, 'capitalFinished').length, 1, 'a shot down the throat reaches the heart');
});

test('left alone, it slips away crippled', () => {
  const { sim } = ark();
  sim.skipWave();
  const events = wait(sim, 62);
  assert.equal(typed(events, 'capitalJumpOut').length, 1);
  assert.equal(sim.capitals.length, 0);
});

test('its break-up draws every section of it, the maw\'s ring alone among them', () => {
  const material = new MeshStandardMaterial();
  for (const plan of Object.values(CAPITAL_PLANS)) {
    for (let seed = 1; seed <= 40; seed++) {
      const cap = createCapital(1, plan, new Vector3(), new Quaternion());
      let id = 2;
      for (const s of splitCapital(cap, createRng(seed), () => id++)) assert.ok(buildSectionMesh(s.solids, s.colors, material, 'low').geometry.attributes.position.count > 0);
    }
  }
});

test('crippled, its maw takes no fighter in: one making for it breaks off and fights on', () => {
  const { sim, cap } = ark();
  const e = fightersOf(sim, cap).find((f) => f.role === 'skimmer');
  e.dmg.hull = e.dmg.hullMax * 0.2;
  e.dmg.shield = 0;
  wait(sim, 0.1);
  assert.ok(e.dock);
  sim.skipWave();
  wait(sim, 0.1);
  assert.equal(cap.crippled, true);
  assert.equal(e.dock, null);
});

test('the debug skip cripples it even with a pair waiting to grow back', () => {
  const { sim, cap } = ark();
  open(sim, cap, 0);
  breakPart(sim, alive(cap, 'bay', 0)[0]);
  wait(sim, ROOT_TIME + 1);
  assert.equal(sim.raidStatus().job.waiting, true);
  sim.skipWave();
  assert.equal(cap.crippled, true);
});

test('every alarm of every capital has its count in words', () => {
  for (const scramble of [SCRAMBLE, HIVE_SCRAMBLE]) {
    for (const groups of scramble) {
      const count = groups.reduce((n, g) => n + g.count, 0);
      assert.ok(COUNT_WORDS[count], `${count}`);
    }
  }
});
