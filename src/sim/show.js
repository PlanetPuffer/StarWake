// The encounters show's sim (see docs/superpowers/specs/2026-11-24-encounters-show-design.md): a tiny fight of the
// game's own sim in which one encounter variant meets a stand-in (your ship and loadout), each with its real
// behaviour, and neither can die except where dying is the act. Each section is staged the way the sim already
// brings it in, at the variant's look, so nothing here is per enemy. Pure: no drawing; its sim, seed and events are
// its own, and it is handed the ship, loadout and tuning by value, never progress or the run.
import { Euler, Quaternion, Vector3 } from 'three';
import { createRng, hashSeed } from '../core/rng.js';
import { BROOD, createSim } from './world.js';
import { ENCOUNTER_SECTIONS } from './encounters.js';
import { designLooks } from './encountervariants.js';
import { BOSS_PHASES } from './boss.js';
import { planKit } from './kits.js';
import { spotAt } from '../gen/airfieldplan.js';
import { ROW_GAP, STRUCTURES } from '../gen/sites.js';
import { GAS } from '../gen/terrain.js';
import { SATELLITE_MIDDLE } from '../gen/satellites.js';
import { CRUISER_PLANS } from '../gen/cruiserplan.js';
import { SHEATH_FROM } from './run.js';
import { RIVAL_SAT_PLANS } from '../gen/rivalsatplan.js';
import { OPENING, showControls } from './showpilot.js';
import { WAR_UNITS, stageUnits } from './warunits.js';

export { OPENING };
export const SHOW_LOOP = 40;   // a show restarts from its seed this often…
export const SHOW_GAP = 2;     // …or this long after an act that ends it (every staged thing gone)
export const FLOOR = 0.25;     // the stand-in's and the encounter's hull floor, and a standing structure's
const BAND_FLOOR = 0.02;       // a boss's floor sits this share of its hull over its next band's line…
const LAST_FLOOR = 0.05;       // …and in its last phase, at this
const SPACE = 'belt';          // where the show's space entries fly…
const GROUND = 'ice';          // …and the ground its ground entries stand on: dry, and gentle enough to pass low over
const AHEAD = 300;             // a flier or hostile satellite is staged this far ahead of the stand-in (a mimic
                               // wakes once it closes, just after the opening)…
const CRUISER_AT = 520;       // …a cruiser this far…
const SAT_AT = 1.6;           // …a navy's satellite so many of its own widths…
const DERELICT_AT = 160;       // …a derelict this far…
const PERCH = [340, 40];       // …and the barbshell's rock this far, this big (PERCH_ROCK and PERCH_RANGE in the world)
const ROW = 3;                 // a tank or pod row: this many, ROW_GAP apart (LAYOUTS' rows)
const RUN_IN = [90, 420];      // over a ground entry the stand-in starts this high and this far out, heading in
const FIELD_IN = [150, 110, -400]; // …and off an airfield, in its own frame (gen/airfieldplan.js)
const WALKER_IN = [170, 620];  // …and over a great walker, or a diving warship
const BROOD_SPREAD = 8;        // a brood of spores is staged this far apart, as freshly burst
const ESCORT_GAP = 25;         // a shield drone or a pulse drone stands this far behind the group it guards
/**
 * The encounters that guard others, and the group each is staged behind to guard: a shield drone and an Aegis a dart
 * pack, a pulse drone a gunboat (it screens only ships it can keep up with, so never darts).
 */
const ESCORTS = Object.freeze({ shielder: 'dart', aegis: 'dart', pulsedrone: 'gunboat' });
/** The ship staged before a cruiser that covers its wave (the Vigil); its other lamps are free, to burn. */
const COVERED = Object.freeze({ vigil: 'gunboat' });
/** The drops staged past an encounter that hunts them (a scavenger), BAIT_GAP beyond it and BAIT_SPREAD apart. */
const BAIT = Object.freeze({ scavenger: Object.freeze(['credits', 'hull', 'credits']) });
const BAIT_GAP = 60;
const BAIT_SPREAD = 30;
/** The wrecks staged past an encounter that strips them (a Reaver), by side, WRECK_SPREAD apart BAIT_GAP beyond it, WRECK_SIZE across. */
const WRECKS = Object.freeze({ reaver: Object.freeze(['compact', 'hegemony']) });
const WRECK_SPREAD = 70;
/** The ship staged past an encounter that takes ships (a rider), BAIT_GAP beyond it: one for it to take and turn on you. */
const PREY = Object.freeze({ rider: 'gunboat' });
const WRECK_SIZE = 8;
/** The defences staged hurt to either side of an encounter that mends them (a repair rig), PATIENT_AT off. */
const PATIENTS = Object.freeze({ repairrig: Object.freeze(['pointdef', 'pointdef']) });
const PATIENT_AT = 45;

/**
 * The weapons the show lends where an encounter answers only one the loadout may lack: point defense brings down
 * missiles and mines, and a pulse drone's wave pops missiles, so with none armed the first secondary slot carries a
 * stock seeker.
 */
const LENDS = Object.freeze({
  pointdef: { answers: ['seeker', 'swarm', 'penetrator', 'mines'], lend: Object.freeze({ id: 'seeker', level: 1 }) },
  pulsedrone: { answers: ['seeker', 'swarm', 'penetrator'], lend: Object.freeze({ id: 'seeker', level: 1 }) },
});

const SECTION = new Map(ENCOUNTER_SECTIONS.flatMap((s) => s.ids.map((id) => [id, s.title])));

/**
 * `loadout` with `id`'s lent weapon in its first secondary slot unless the secondary the stand-in fires (its selected
 * one: the first armed, since the pilot never selects another) is one `id` answers.
 */
function lend(id, loadout) {
  const rule = LENDS[id];
  const fired = loadout.secondaries.slice(0, loadout.secondarySlots).find(Boolean);
  if (!rule || (fired && rule.answers.includes(fired.id))) return loadout;
  return { ...loadout, secondarySlots: Math.max(1, loadout.secondarySlots), secondaries: [rule.lend, ...loadout.secondaries.slice(1)] };
}

/**
 * The ships of `id`'s variant staged in `sim`: its usual group (a hostile satellite alone, moored where it spawns),
 * with what it needs beside it (a ship to guard, drops or wrecks to take, a ship to ride), its lead kitted (and jumping in from hyperspace) if elite.
 */
function stageGroup(sim, id, variant) {
  const at = new Vector3(0, 0, -AHEAD);
  let group;
  if (id === 'spore') {
    group = Array.from({ length: BROOD }, (_, k) => new Vector3(Math.cos((2 * Math.PI * k) / BROOD), Math.sin((2 * Math.PI * k) / BROOD), 0))
      .flatMap((o) => sim.spawnGroup('spore', at.clone().addScaledVector(o, BROOD_SPREAD), Infinity, undefined, variant.look));
  } else if (id === 'barbshell') group = sim.spawnGroup(id, undefined, Infinity, undefined, variant.look); // it finds its own perch
  else group = sim.spawnGroup(id, at, Infinity, undefined, variant.look);
  const ward = ESCORTS[id];
  if (ward) sim.spawnGroup(ward, at.clone().add(new Vector3(0, 0, ESCORT_GAP)), Infinity, undefined, designLooks(ward, sim.raiders)[0]);
  (BAIT[id] ?? []).forEach((kind, k, all) => sim.addPickup(kind, at.clone().add(new Vector3((k - (all.length - 1) / 2) * BAIT_SPREAD, 0, -BAIT_GAP)), new Vector3()));
  if (PREY[id]) sim.spawnGroup(PREY[id], at.clone().add(new Vector3(0, 0, -BAIT_GAP)), Infinity, undefined, designLooks(PREY[id], sim.raiders)[0]); // a raider: its holder's look
  (WRECKS[id] ?? []).forEach((side, k, all) => sim.addWreck(at.clone().add(new Vector3((k - (all.length - 1) / 2) * WRECK_SPREAD, 0, -BAIT_GAP)), WRECK_SIZE, side));
  if (variant.elite) {
    sim.makeElite(group[0]);
    sim.armKit(group[0], planKit(createRng(hashSeed('encounter show', id, variant.key)).fork('kit'), id));
    sim.warpIn(group[0]); // as the director's kitted elite jumps in
  }
}

/** Boss `id` at its variant's look, in `phase`: its hull at the top of that phase's band, floored just above the next. */
function stageBoss(sim, id, variant, phase) {
  sim.swarmWay = 'surprise'; // a Swarm's stages are those of its three and the fourth that hides
  const boss = sim.spawnBoss(undefined, id, variant.look);
  const bands = BOSS_PHASES[id];
  sim.stageBoss(phase); // through the sim's own phase change, so what the phase sheds is shed
  if (sim.swarm && !sim.enemies.some((e) => e.alive && e.role !== id)) sim.step(1 / 60, showControls({ sim, staged: { ships: [], structures: [], rocks: [] } })); // its three down: the fourth is among them a step on
  return phase < bands.length ? bands[phase].at + BAND_FLOOR : LAST_FLOOR;
}

/**
 * Stage encounter `id`'s `variant` (see encountervariants.js) in `phase` (a boss's, 1–3), or the named rival `pilot`
 * (campaign.js castOf) in their own player ship, paint and kit as a sector's flight brings them, against the stand-in:
 * `ship` (progress.js shipStats), `loadout` (the dock's draft) and `tuning`, all taken by value. Returns
 * `{ sim, staged, step(dt), ended }`: `staged` the ships (a boss's parts among them), structures and rocks it put in
 * at the start; `step` moves the show one step with the pilot's controls; `ended` once SHOW_LOOP is up, or SHOW_GAP
 * after every staged thing is gone. The sim's events are left for whoever draws the show to drain.
 */
export function stageShow({ id, variant, phase = 1, pilot = null, ship, loadout, tuning }) {
  const section = pilot ? 'Pilots' : SECTION.get(id);
  if (!section) throw new Error(`unknown encounter '${id}'`);
  const flies = id === 'grazer' || id === 'warden'; // the ships met only over a planet
  const army = Object.hasOwn(WAR_UNITS, id ?? '');
  const onGround = section === 'Ground' || army || flies;
  const rocks = id === 'derelict' ? [{ pos: [0, 0, -DERELICT_AT], radius: SATELLITE_MIDDLE, satellite: variant.design }]
    : id === 'barbshell' ? [{ pos: [0, 0, -PERCH[0]], radius: PERCH[1] }] : [];
  // A type a side builds flies for the side it is staged for (its variant's), with what it guards, as that side's
  // waves would hold them; and the stand-in, if it flies for that side, flies unaligned, so the two still fight.
  const sat = pilot ? null : RIVAL_SAT_PLANS[variant.design], side = pilot ? pilot.side : (CRUISER_PLANS[id] ?? sat)?.side ?? variant.holder ?? variant.side;
  const sim = createSim({
    seed: pilot ? hashSeed('encounter show', 'pilot', pilot.id) : hashSeed('encounter show', id, variant.key, phase), tuning, loadout: lend(id, loadout), ship: side && ship.side === side ? { ...ship, side: null } : ship,
    ...(onGround ? { surface: { biome: id === 'divercore' ? 'ocean' : id === 'fortcore' ? 'lava' : STRUCTURES[id]?.afloat ? GAS : GROUND, ...(id === 'walkercore' || id === 'divercore' || id === 'fortcore' ? { walker: variant.design } : {}), ...(id === 'airfield' ? { airfield: true } : {}) } } : { environment: SPACE }), bare: { rocks }, ...(side ? { raiders: side } : {}),
  });
  let bossFloor = null;
  const mini = sim.walker ?? sim.diver ?? sim.fort;
  if (mini) { // at its work on its beat: the stand-in's first shots, or its coming near, turn it on them
    const { x, z } = mini.body.flight.position;
    sim.player.flight.position.set(x, sim.terrain.surfaceAt(x, z + WALKER_IN[1]) + WALKER_IN[0], z + WALKER_IN[1]);
  } else if (sim.airfield) { // in over its ramp, its fighters coming the other way
    const { site } = sim.airfield, at = spotAt(site.at, ...FIELD_IN);
    sim.player.flight.position.copy(at).setY(Math.max(at.y, sim.terrain.surfaceAt(at.x, at.z) + 40));
    const { position, quaternion } = sim.player.flight, to = sim.airfield.e.flight.position;
    quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(position.x - to.x, position.z - to.z));
  } else if (onGround) {
    const level = sim.terrain.surfaceAt(0, 0);
    sim.player.flight.position.set(0, level + RUN_IN[0], RUN_IN[1]);
    if (STRUCTURES[id]?.afloat) sim.placeFloat(id, 0, 0);
    else if (Object.hasOwn(STRUCTURES, id)) {
      // What goes up stands in a row, to go up in its chain, placed from its middle out so its site opens on the
      // levelled centre.
      const n = STRUCTURES[id].blast ? ROW : 1;
      const along = Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * ROW_GAP).sort((a, b) => Math.abs(a) - Math.abs(b));
      for (const x of along) sim.placeStructure(id, x, 0, 0);
    } else if (flies) stageGroup(sim, id, variant);
    else if (army) stageUnits(sim, id, variant.holder, createRng(hashSeed('encounter show', id, variant.key)));
    else {
      sim.spawnGround(id, 0, 0, variant.look, { objective: false });
      (PATIENTS[id] ?? []).forEach((role, k) => {
        const { dmg } = sim.spawnGround(role, (2 * k - 1) * PATIENT_AT, 0, variant.look, { objective: false });
        dmg.hull = dmg.hullMax * (FLOOR + 0.05);
      });
    }
  } else if (pilot) sim.spawnRival(pilot, new Vector3(0, 0, -AHEAD));
  else if (section === 'Bosses') bossFloor = stageBoss(sim, id, variant, phase);
  else if (section === 'Capital ships') sim.openCapitalRaid(id); // as its raid sector opens: ahead, its escort beside it
  else if (section === 'Cruisers') { // jumping in: the Crescent with a wreck on two of its lines
    const from = new Vector3(0, 0, -1), cruiser = id === 'sheath' ? sim.callRogueCruiser(SHEATH_FROM) : Object.hasOwn(CRUISER_PLANS, id) ? sim.callCruiser(id, from) : sim.callCrescent(from);
    cruiser.flight.position.setLength(CRUISER_AT);
    if (COVERED[id]) sim.spawnGroup(COVERED[id], new Vector3(0, 0, -AHEAD), Infinity, undefined, designLooks(COVERED[id], sim.raiders)[0]);
  }
  else if (sat) sim.showSatellite(sat.design, { pos: new Vector3(0, 0, -SAT_AT * sat.length), quaternion: new Quaternion().setFromEuler(new Euler(0.2, Math.PI, 0)) });
  else if (id !== 'derelict') stageGroup(sim, id, variant);

  // The rogues' cruiser fires from its hull, not its parts: the hull is a ship of its show, though not one of the sim's list.
  const staged = { ships: [...sim.enemies.filter((e) => e.alive), ...(id === 'sheath' ? [sim.waveCruiser] : [])], structures: [...sim.structures], rocks: [...sim.asteroids] };
  sim.player.dmg.floor = FLOOR;
  for (const e of staged.ships) e.dmg.floor = e === sim.boss ? bossFloor : FLOOR;
  if (sim.waveCruiser) sim.waveCruiser.dmg.floor = FLOOR; // a navy's or the Bloom's is no ship of the list
  for (const s of staged.structures) if (!STRUCTURES[s.kind].blast) s.floor = FLOOR; // a tank or pod going up is its act

  const gone = () => staged.ships.every((e) => !e.alive) && staged.structures.every((s) => !s.alive) && staged.rocks.every((r) => !r.alive);
  let goneAt = null;
  const show = {
    sim, staged,
    step(dt) {
      sim.step(dt, showControls(show));
      if (goneAt === null && gone()) goneAt = sim.time;
    },
    get ended() {
      return sim.time >= SHOW_LOOP - 1e-9 || (goneAt !== null && sim.time >= goneAt + SHOW_GAP - 1e-9);
    },
  };
  return show;
}
