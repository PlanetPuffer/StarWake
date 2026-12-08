// Boot: wires the sim, the view, input, sound, HUD, screens, the dock and the
// tuning panel to the fixed-step loop, and carries a run from sector to sector.
// The game is in one of nine modes:
//   title   → the start screen over a still of a sector
//   sides   → a save with no side yet chooses one before the hangar
//   hangar  → between runs, in the dock: buy, choose the ship and the loadout, launch
//   playing → the loop runs
//   aboard  → landed in a bay of your side's capital: the loop runs, the bay panel is open, the cursor free
//   route   → through a warp gate: the warp tunnel and the route screen's cards (sim frozen, cursor free)
//   paused  → Esc, losing pointer lock, or leaving the window/tab
//   tuning  → the tuning panel is open (sim frozen, cursor free)
//   summary → the run is over and banked; Continue goes to the hangar
import { Vector3 } from 'three';
import { randomSeed } from './core/rng.js';
import { createRenderer } from './render/renderer.js';
import { createView } from './render/view.js';
import { createSim, ARRIVE_TIME, BOSS_DELAY } from './sim/world.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS, nextBiome, nextEnvironment, seedFor } from './gen/scene.js';
import { TUNING_DEFAULTS, mergeTuning } from './sim/tuning.js';
import { SHIPS, armedLoadout, buy, choosePerk, chooseShip, chooseSide, launchCarry, mergeLoadouts, mergeProgress, resetProgress, shipStats } from './sim/progress.js';
import { CONSUMABLE_IDS } from './sim/arsenal.js';
import { advanceRun, bossPool, createRun, endRun, foldLeg, mergeSummary, restartSector, routeCards, runSoFar, sectorOptions } from './sim/run.js';
import { buyOffer, warpShop } from './sim/warpshop.js';
import { forwardOf, rightOf } from './sim/flight.js';
import { CAPITAL_ARRIVAL } from './sim/capital.js';
import { CAPITALS, raidCapital } from './sim/capitalraid.js';
import { GLIDE_TIME, bayModel, pendingRefit, rearmAboard, refitAboard, repairAboard, swapAboard } from './sim/landing.js';
import { gustStrength } from './sim/hazards.js';
import { createInput, controlsFromInput } from './input/input.js';
import { keyText, mergeBindings, pressAction, setBindings } from './input/bindings.js';
import { createAimFrame } from './input/aimframe.js';
import { createLoop } from './platform/loop.js';
import { createStorage, defaultBacking } from './platform/storage.js';
import { AUTOSAVE_ID, AUTOSAVE_NAME, BACKUP_ID, BACKUP_NAME, buildSave, cleanName, readAll, slugify, writeAll } from './platform/savefmt.js';
import { sanitizeSave } from './platform/savemerge.js';
import { createSaveClient } from './platform/saveclient.js';
import { MUTED_KEY, createAudio, startsMuted } from './audio/audio.js';
import { intensityFor } from './audio/music.js';
import { BOSS_NAMES, CAPITAL_NAMES, DOCK_TEXT, RAID_TEXT, battleOpenText, battleOverText, gateOpenText, THROWN_OUT_TEXT, BAY_CLEARED_TEXT, reaverText, chargeState, clearText, lostText, raidText, ENTRY_SWAP, ENTRY_TIME, abilityText, arrivalText, bountyText, consumableText, destroyedText, defendText, interceptText, distressText, eliteText, escortText, createHud, pilotArriveText, pilotDownText, supplyText, DOME_BACK_TEXT, DOME_BREAK_TEXT, DOME_DOWN_TEXT, GENERATOR_BLINK, shieldedText, enemyLock, HOSTILE_DOWN, incomingMissiles, entryLevel, objectiveText, pickupText, scoreText, slotHint, targetDownText, waveText, wingText, riderText, wakeText } from './ui/hud.js';
import { LINE_DRAIN } from './sim/domes.js';
import { TWIST_IDS } from './sim/twists.js';
import { SIDES, SIDE_IDS } from './sim/sides.js';
import { bloomHeld, fillTerritory } from './sim/territory.js';
import { SOLO, isSquadron } from './sim/sectormix.js';
import { BATTLE_MIX } from './sim/battleroute.js';
import { OBJECTIVES } from './sim/objectives.js';
import { withCapital } from './sim/yourcapital.js';
import { castFor, lineFor, toggleMate } from './sim/campaign.js';
import { buyMate, squadronFor } from './sim/squadron.js';
import { routeKey, routeMapView, sectorSpot, sightingsAfter } from './ui/frontmapmodel.js';
import { createScreens } from './ui/screens.js';
import { createSoundToggle } from './ui/soundtoggle.js';
import { createTuningPanel } from './ui/tuning.js';
import { createDock } from './ui/dock.js';
import { createRouteScreen } from './ui/route.js';
import { createBay } from './ui/bay.js';
import { createFrameStats, probeText } from './ui/perf.js';

const HEARING_RANGE = 650; // units at which distant shots and explosions fade out
const ARRIVAL_HEARD = 0.3; // a jump in from hyperspace is heard at least this loud however far (a boss's at full)
const SPAWN_AHEAD = 150;
const RIDER_PREY = 60; // the gunboat Shift+E stages for its rider stands this far beyond it
const BOSS_AHEAD_DEBUG = 350;
const CAPITAL_AHEAD_DEBUG = 300; // the debug key's capital ship arrives this far ahead, broadside: too near to fit the view (look along it), its widest flank 100 off
const BOSS_PHASE_NOTES = {
  carrier: { 2: 'LAUNCH BAYS SURGING', 3: 'ALL GUNS' },
  dreadnought: { 2: 'MISSILES ARMED', 3: 'ALL GUNS' },
  leviathan: { 2: 'ENRAGED', 3: 'COILING' },
  ringfort: { 2: 'RINGS ACCELERATING', 3: 'CORE BREACHED' },
  maelstrom: { 2: 'PULL SURGING', 3: 'COLLAPSE' },
  ovarch: { 2: 'CLUTCH SWELLING', 3: 'CARAPACE SHED' },
  ironmaw: { 2: 'RAIL OVERCHARGED', 3: 'JAWS UNLOCKED' },
  prism: { 2: 'LANCE DOUBLING', 3: 'SHATTERING' },
};
const BEAM_NOTES = { dreadnought: 'DREADNOUGHT · BEAM CHARGING', prism: 'PRISM · LANCE CHARGING', shard: 'SHARD · LANCE CHARGING' }; // as a swept beam starts its charge
const BOSS_KEYS = { Digit9: 'carrier', Digit0: 'dreadnought', Minus: 'leviathan', Equal: 'ringfort', BracketLeft: 'ovarch', BracketRight: 'ironmaw', Backslash: 'maelstrom', Semicolon: 'prism' };
const SUMMARY_DELAY = 2.5; // seconds from the ship's destruction to the run summary
const GATE_NOTE_DELAY = 2.5; // the gate's message follows the sector-clear one
const SUPPLY_NOTE_DELAY = 1.4; // the boss's consumable is announced between the two
const RESCUE_NOTE = 2.2;       // a saved freighter's pay is shown this long, then its consumable as long
const DOME_NOTE_DELAY = 2;   // a dome's message follows its generator's target-down one
const CHEAT_CREDITS = 1000;
const WING_SHOT = 0.4; // a wingman's shot sounds as loud as the drone's, close by, and fades with distance
const SKY_UP = new Vector3(0, 1, 0);
const AIM_LEVEL_RATE = 1.5; // rad/s: on a surface the aim frame rolls back to a level horizon this fast
const DEBUG_KEYS = [
  ['I', 'Invincible on / off'],
  ['Shift+1', 'Spawn a dart pack ahead'],
  ['Shift+2', 'Spawn a strafer ahead'],
  ['Shift+3', 'Spawn a rammer ahead'],
  ['Shift+4–8', 'Spawn a sniper, minelayer, missile frigate, shield drone or gunboat ahead'],
  ['Shift+, / Shift+. / Shift+/', 'Spawn a pulse drone / a scavenger / a buzzsaw ahead'],
  ['Shift+Y', "Spawn an Aegis ahead: the Compact's, whoever the raiders are (an ally while you fly for the Compact)"],
  ['Shift+F', "Spawn a skimmer shoal ahead: the Bloom's own fighters"],
  ['Shift+E', 'Spawn a rider ahead, with a gunboat of the raiders beyond it for it to take (it rides you if it reaches you first)'],
  ['Shift+K', "Wreck a gunboat and a dart of the raiders ahead for the Bloom, anywhere in space: their growth creeps over the wrecks for 6 s, then they rise as fusions unless you shoot it first"],
  ["Shift+'", 'Spawn a Reaver ahead with its two escorts, a Compact and a Hegemony wreck beside it to strip'],
  ['Shift+U', "Spawn a Tether ahead: the Hegemony's, whoever the raiders are (an ally while you fly for the Hegemony)"],
  ['Shift+9 / Shift+0 / Shift+− / Shift+= / Shift+[ / Shift+] / Shift+\\ / Shift+;', 'Bring in a carrier / a dreadnought / a leviathan / a ringfort / an ovarch / an Ironmaw / a maelstrom / a prism (no gate when it dies)'],
  ['Shift+H', "Warp in your side's capital ship ahead (the Compact's Meridian carrier, the Hegemony's Bastion; unaligned, a Meridian), broadside, crawling across your view: fly into one of its bays at anything short of boost to land (a Bastion opens its door for you)"],
  ['Shift+Z', "Rebuild this sector as a capital raid in your rival's space: its capital (a Compact pilot meets the Bastion, the others the Meridian) and its fighters, no waves and no boss; again for a plain sector"],
  ['Shift+X', "Rebuild this sector as a fleet battle against your first rival, in a battle-size sector: your side's capital jumps in beside you, the rival's beyond it, each with its fleet; break its defences, then finish its exposed core (you must fly for a side); again for a plain sector"],
  ['Shift+O', "Rebuild this sector as an escort in your rival's space: your side's convoy of three to bring through, no waves and no boss; again with a wing of two guarding it; again as a defend in your space: your side's station to hold against your rival for 2:30, a wing of two guarding it; again as an intercept in your rival's space: its courier to destroy before it jumps; again for a plain sector (flying for a side)"],
  ['K', 'Destroy all enemies'],
  ['J', "Skip this wave (or bring in, or destroy, the boss; in a capital raid, cripple it; in a fleet battle, drop the rival capital's bar to its last broadside, or once yours has fallen cripple it; in an escort, a defend or an intercept, win it if it is not lost yet, and clear the attackers)"],
  ['Shift+J', "In a fleet battle, drop your capital's bar to its last broadside, so it falls in moments: the battle lost, the warp hole open"],
  ['N', 'Jump to the next sector, by its first route card (no clear bonus)'],
  ['Shift+N', 'Rebuild this sector as the next environment type'],
  ['T', 'Rebuild this sector with the next twist (ion storm, elite wave, bounty, salvage field, ambush, none)'],
  ['Y', "Rebuild this sector as the next kind (squadron defence and attack with your side's capital launching your wing, the two without it, rival space, Bloom space even while the route sends no one there, border, open space)"],
  ['L', "Drop to this sector's planet surface as a planet sector (again: the next biome); climb out for its boss (a sector with none, a raid's, a battle's or an objective's included, ends on the surface, its gate over the ground once the targets are down), or N or Shift+N for space"],
  ['Shift+C', `+${scoreText(CHEAT_CREDITS)} credits (in flight or the hangar)`],
  ['Shift+R', 'Fill the consumables carry: as many kinds as the ship carries, the most of each (what is left banks with the run)'],
  ['Shift+B', 'Call a beacon wing, spending no beacon (an elite one at its odds)'],
  ['Shift+V', 'Call an elite beacon wing, spending no beacon'],
  ['Shift+G', 'Bring a distress call now: a freighter and its raid (in a sector, in space)'],
  ['P', 'Frame probe on / off: the worst recent frame, split by part'],
];
/** The tuning panel's key list: the debug keys, then the two bound keys it is handy to see there. */
const panelKeys = () => [...DEBUG_KEYS, [keyText('sound'), 'Sound on / off'], [keyText('tuning'), 'Open / close this panel']];

const canvas = document.getElementById('game');
// The save slots (the dock's Saves panel) exist only when serve.mjs served this page; the published build has none.
let changedSinceStart = false; // storage changed after startup: the page has progress worth an autosave when it closes
let started = false;
const backing = defaultBacking();
const storage = createStorage('starwake', backing, { onChange: () => { if (started) changedSinceStart = true; } });
const tuning = mergeTuning(storage.get('tuning', null));
setBindings(mergeBindings(storage.get('bindings', null))); // before anything names a key
let progress = mergeProgress(storage.get('progress', null), randomSeed());
storage.set('progress', progress); // at once, so a newly rolled ship seed sticks
// A loadout per owned ship; a save from before them has one 'loadout', which every owned ship takes (and which is
// read only until 'loadouts' is written, at once).
let loadouts = mergeLoadouts(storage.get('loadouts', null), storage.get('loadout', null), progress);
storage.set('loadouts', loadouts);
started = true;
const gfx = createRenderer(canvas, { quality: storage.get('quality', 'high') === 'low' ? 'low' : 'high' });
const audio = createAudio(globalThis.AudioContext, { muted: startsMuted(storage) });
const aim = createAimFrame(); // where the player tells the ship to fly; the camera follows it
const input = createInput(canvas, { tuning, aim });
const hud = createHud(document.getElementById('hud'));

let sim = null;
let view = null;
let run = null; // the run being flown (or the last one, banked: `run.over`)
let sightings = {}; // where on the front map the run last met each rival pilot (see frontmapmodel.js sightingsAfter)
let mode;
setMode('title');
let hadLock = false;
let wasBoosting = false;
let fps = 60;
let probe = null; // the frame probe's state while it is on (debug key P)
let timers = []; // [{ at, fn }]: calls due at a sim time of the current sector
let passage = null; // sim seconds into a passage through a planet's atmosphere (see ENTRY_TIME), or null
let domeTaught = false; // the run has shown shieldedText, on your first hit on a shield dome

/** The page mirrors the mode so CSS can hide the flight-only HUD on the other screens. */
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  input.active = m === 'playing'; // the mouse only turns the aim while flying
}

const liveRun = () => run !== null && !run.over;

const saveClient = createSaveClient(globalThis, (u, o) => fetch(u, o), (u, body) => navigator.sendBeacon(u, new Blob([body], { type: 'text/plain' })));
let leaving = false; // a loaded save is about to reload the page: nothing may write over it

/** The game as it stands in storage, as a save named `name`. */
const currentSave = (name) => buildSave(name, readAll(backing, 'starwake'));
/** A game with nothing banked yet is not worth an autosave (a fresh port must not overwrite a good one). */
const worthSaving = (keys) => (keys.progress?.best ?? 0) > 0 || (keys.progress?.credits ?? 0) > 0;

/** Write the Autosave: after each run, and (sendBeacon) when the page closes with progress this page made. */
function autosave(beacon = false) {
  if (!saveClient || leaving || !worthSaving(readAll(backing, 'starwake'))) return;
  const save = currentSave(AUTOSAVE_NAME);
  if (beacon) saveClient.beaconAutosave(save);
  else saveClient.write(AUTOSAVE_ID, save);
}

/** What the dock's Saves panel calls. Saves change only between runs, in the hangar. */
const saves = saveClient && {
  list: () => saveClient.list(),
  async load(id) {
    const between = () => mode === 'hangar' && !liveRun();
    if (!between()) return { ok: false, message: 'Saves can be loaded only between runs.' };
    const r = await saveClient.read(id);
    if (!r.ok) return r;
    const { keys } = sanitizeSave(r.save, randomSeed()); // through the same merges as a saved game, so a bad file cannot break the game
    const current = readAll(backing, 'starwake');
    if (worthSaving(current)) { // keep the game being replaced, so a Load never destroys progress
      const kept = await saveClient.write(BACKUP_ID, buildSave(BACKUP_NAME, current));
      if (!kept.ok) return { ok: false, message: 'Your current game could not be copied first, so nothing was loaded.' };
    }
    if (!between()) return { ok: false, message: 'Saves can be loaded only between runs.' }; // a run began while the file was read
    if (!writeAll(backing, 'starwake', keys)) return { ok: false, message: 'The browser would not store that save.' };
    leaving = true;
    location.reload();
    return { ok: true };
  },
  async overwrite(id, name) {
    if (mode !== 'hangar') return { ok: false, message: 'Saves can be changed only between runs.' };
    return saveClient.write(id, currentSave(name));
  },
  async create(rawName) {
    if (mode !== 'hangar') return { ok: false, message: 'Saves can be made only between runs.' };
    const name = cleanName(rawName);
    const id = slugify(name);
    if (!id) return { ok: false, message: 'Give the save a name with at least one letter or number.' };
    if (id === AUTOSAVE_ID || id === BACKUP_ID) return { ok: false, message: 'That name is kept for the game itself. Choose another.' };
    const r = await saveClient.write(id, currentSave(name), { create: true });
    return r.exists ? { ok: false, message: 'A save with that name already exists. Use Overwrite on it instead.' } : r;
  },
};

function saveProgress() {
  storage.set('progress', progress);
}

/** The hangar's selected ship's saved loadout: the one behind the dock, and the one a run launches with (mid-run the run carries its own). */
const flownLoadout = () => loadouts[progress.ship];

/** Give every owned ship a loadout (a ship just bought starts on the default) and save them. */
function saveLoadouts() {
  loadouts = mergeLoadouts(loadouts, null, progress);
  storage.set('loadouts', loadouts);
}

/** Put `next` on screen in place of the current sim. The tuning object is shared, so panel changes carry over. */
function show(next) {
  if (view) view.dispose();
  sim = next;
  timers = [];
  passage = null; // a new sector ends a passage; only the leg swap carries one on (see route)
  aim.reset(sim.player.flight.quaternion);
  view = createView(sim, gfx);
  wasBoosting = false;
  audio.setMusic(sim.seed, sim.plan.environment);
}

/** A still sector behind the title and the hangar, with your ship in it: a new one, or sector `seed` again. */
function showBackdrop(seed = randomSeed()) {
  show(createSim({ seed, tuning, loadout: armedLoadout(progress, flownLoadout()), ship: shipStats(progress) }));
  frame(0, 1); // places the chase camera so the screen sits over the sector
}

/**
 * Build the run's current sector (its leg, in a planet sector) in the run's ship with the run's own loadout of it,
 * armed from what you own, carrying what the run carries (see sectorOptions); `biome` replaces the descent planet's
 * (debug). The orbit leg arrives unannounced: its boss warning speaks for it.
 */
function buildSector({ biome } = {}) {
  const loadout = armedLoadout(progress, run.loadouts[run.ship] ?? null, run.ship);
  show(createSim({ tuning, loadout, ship: shipStats(progress, run.ship), ...sectorOptions(run, { biome }) }));
  hud.blinkTarget(null, 0, 0); // a blink is its sector's: ids and the clock start again in the next
  if (sim.terrain || run.leg !== 'orbit') hud.message(arrivalText(sim), ARRIVE_TIME);
}

/** Call `fn` once `seconds` of this sector's sim time have passed; a new sector drops what is still waiting. */
function after(seconds, fn) {
  timers.push({ at: sim.time + seconds, fn });
}

function runTimers() {
  const due = timers.filter((t) => sim.time >= t.at);
  if (due.length === 0) return;
  timers = timers.filter((t) => sim.time < t.at);
  for (const t of due) t.fn();
}

function falloff(pos) {
  const t = 1 - pos.distanceTo(gfx.camera.position) / HEARING_RANGE;
  return t > 0 ? t * t : 0;
}

function route(ev) {
  switch (ev.type) {
    case 'shot':
      if (ev.owner === 'enemy') audio.enemyBlaster(falloff(ev.pos));
      else if (ev.owner === 'wing' || ev.owner === 'cover') audio.blaster(WING_SHOT * falloff(ev.pos)); // an ally's, or your capital's turrets'
      else if (ev.drone) audio.blaster(0.4);
      else if (ev.weapon === 'scatter') audio.scatter();
      else if (ev.weapon === 'rail') audio.rail();
      else if (ev.weapon === 'massdriver') audio.scatter();
      else if (ev.weapon === 'beamcarbine') audio.blaster(0.5);
      else if (ev.weapon === 'acidsprayer') audio.spray();
      else if (ev.weapon === 'needlegun') audio.needle();
      else audio.blaster();
      break;
    case 'hit': audio.hit(ev.shield, falloff(ev.pos), ev.effect); break;
    case 'explode':
      audio.explosion(ev.size, falloff(ev.pos));
      if (Object.hasOwn(HOSTILE_DOWN, ev.role)) hud.message(HOSTILE_DOWN[ev.role], 2.5);
      break;
    case 'asteroidBreak': audio.explosion(Math.min(3, ev.radius / 8), falloff(ev.pos)); break;
    case 'playerHit': hud.hitFlash(ev.fromDir, gfx.camera); break;
    case 'shieldDown':
      hud.message('SHIELDS DOWN', 1.5);
      audio.shieldDown();
      break;
    case 'playerDestroyed':
      timers = []; // nothing still waiting (the gate's message, a leg's swap) talks over the death
      passage = null;
      hud.message(destroyedText(ev), SUMMARY_DELAY);
      after(SUMMARY_DELAY, finishRun);
      break;
    case 'boundary': hud.message(ev.inside ? 'BACK IN THE SECTOR' : 'LEAVING THE SECTOR — TURNING BACK', 2.5); break;
    case 'waveStart':
      hud.message(waveText(ev), 2);
      audio.waveHorn();
      break;
    case 'bounty': hud.message(bountyText(ev), ev.name ? 2.5 : 1.2); break; // a rogue's is small change, said briefly
    case 'rogueRaid': hud.message(RAID_TEXT, 2.5); break;
    case 'reaverArrive': hud.message(reaverText(ev), 3); break;
    case 'stripped': audio.explosion(Math.min(3, ev.radius / 8), falloff(ev.pos)); break; // a wreck torn apart
    case 'eliteArrive': hud.message(eliteText(ev), 2.5); break;
    case 'pilotArrive': hud.message(pilotArriveText(ev), 3); break;
    case 'pilotDown': hud.message(pilotDownText(ev), 2.5); break;
    case 'capitalIn': audio.arrival(1, CAPITAL_ARRIVAL); break; // at full, whatever the distance: it is that big
    case 'landing': hud.message('LANDING', GLIDE_TIME); break;
    case 'landed': enterBay(); break;
    case 'launch': if (ev.forced) thrownOut(); break;
    case 'bayClear': bayCleared(); break;
    case 'bayRefused': hud.message('TOO FAST TO LAND', 1.5); break;
    case 'warpIn': audio.arrival(ev.id === sim.boss?.id ? 1 : Math.max(ARRIVAL_HEARD, falloff(ev.pos))); break; // a boss, an elite or an ally jumping in
    case 'sectorClear': hud.message(clearText(ev), GATE_NOTE_DELAY); break;
    case 'capitalRaid': hud.message(raidText(ev), 3.5); break;
    case 'fighterDocked': if (ev.first) hud.message(DOCK_TEXT, 3); break;
    case 'fightersLost': hud.message(lostText(ev), 2.5); break;
    case 'capitalCrippled': audio.explosion(3, falloff(ev.pos)); break;
    case 'battleOpen': hud.message(battleOpenText(ev, sim.ship.side), 3.5); break;
    case 'battleOver': if (battleOverText(ev)) hud.message(battleOverText(ev), GATE_NOTE_DELAY); break; // won, the clear says it
    case 'bossWarning':
      hud.message(`WARNING · ${BOSS_NAMES[ev.role]} INBOUND`, BOSS_DELAY);
      audio.bossAlarm();
      break;
    case 'bossPhase': hud.message(`${BOSS_NAMES[ev.role]} · ${BOSS_PHASE_NOTES[ev.role][ev.phase]}`, 2.5); break;
    case 'beamCharge':
      hud.message(BEAM_NOTES[ev.role], 1.8);
      audio.lockTone();
      break;
    case 'railCharge':
      hud.message('IRONMAW · RAIL CHARGING', 1.8);
      audio.lockTone();
      break;
    case 'bossShatter':
      hud.message(`${BOSS_NAMES[ev.role]} SHATTERED · DESTROY THE SHARDS`, 2.5);
      audio.explosion(2, falloff(ev.pos));
      break;
    case 'shardsFusing': hud.message('SHARDS FUSING', 2); break;
    case 'bossFuse':
      hud.message(`${BOSS_NAMES[ev.role]} FUSED`, 2);
      audio.arrival(1); // as a boss jumping in is heard
      break;
    case 'railLock': audio.lockTone(); break;
    case 'wellSurge': audio.lockTone(); break; // a maelstrom's pull starts to surge (its tell)
    case 'debrisFling': audio.droneLaunch(); break; // a piece of its debris leaves its orbit
    case 'debrisBreak': case 'hulkCrush': audio.explosion(Math.min(3, ev.radius / 8), falloff(ev.pos)); break;
    case 'spew': audio.flak(); break; // an Ironmaw's shrapnel
    case 'bladeThrow': audio.droneLaunch(); break;
    case 'bladeHit': audio.hit(false); break;
    case 'gearJam': audio.hit(false, 0.6 * falloff(ev.pos)); break;
    case 'jawsOpen': audio.lockTone(); break; // its jaws' tell
    case 'sawRev': audio.lockTone(); break; // a buzzsaw's tell: its dash comes next
    case 'jawsSlam': audio.explosion(1, falloff(ev.pos)); break;
    case 'scramble': case 'clutch': audio.droneLaunch(); break;
    case 'birth': audio.explosion(0.4, falloff(ev.pos)); break; // its sac bursts
    case 'acid': case 'spit': audio.breach(falloff(ev.pos)); break; // an ovarch's stream starting, a leviathan's spit or an ovarch's lob
    case 'leechLatch': // a leech on another ship (a rival, a wingman) is no warning of yours
      if (!ev.you) break;
      hud.message('LEECH · BOOST TO SHAKE IT OFF', 2);
      audio.hit(true);
      break;
    case 'leechShed': if (ev.you) audio.hit(false, 0.6); break;
    case 'riderLatch': case 'riderFree': case 'riderFuse': { // on you, or on a wingman: a rival's is no warning of yours
      const text = riderText(ev);
      if (!text) break;
      hud.message(text, 2);
      if (ev.type === 'riderLatch') audio.hit(true);
      break;
    }
    case 'riderShed': if (ev.you) audio.hit(false, 0.6); break;
    case 'wakeClaim': case 'wakeRise': case 'wakeStop': { // the Bloom claiming a wreck, its rising, or its growth shot away
      const text = wakeText(ev);
      if (text) hud.message(text, 2);
      if (ev.type === 'wakeClaim') audio.breach(falloff(ev.pos));
      if (ev.type === 'wakeRise') audio.explosion(0.6, falloff(ev.pos));
      break;
    }
    case 'misfire': audio.hit(false, 0.3, 'weak'); break; // a rider on you jammed the shot: a dull clunk where it would have fired
    case 'tractorCue': if (ev.you) audio.lockTone(); break; // a Tether aims its tractor at you
    case 'tractor': if (ev.you) audio.hit(true); break; // and takes hold (the HUD's warning says how to break it)
    case 'tractorBreak': if (ev.you) audio.hit(false, 0.6); break;
    case 'shockRing': audio.explosion(0.25, falloff(ev.pos) * 0.6); break;
    case 'mimicWake': audio.explosion(0.4, falloff(ev.pos)); break;
    case 'leviathanCharge':
      hud.message('LEVIATHAN · CHARGING', 1.5);
      audio.lockTone();
      break;
    case 'leviathanBite': audio.explosion(0.35, falloff(ev.pos)); break;
    case 'targetDown': if (ev.left > 0) hud.message(targetDownText(ev.left), DOME_NOTE_DELAY); break;
    case 'domeHit':
      audio.hit(true, falloff(ev.pos) * 0.5);
      if (ev.owner === 'player' && !domeTaught) { // once a run: the two ways through, and where its generator is
        domeTaught = true;
        const relays = ev.sources.filter((id) => sim.enemies.some((e) => e.id === id && e.relay)).length; // once a run
        hud.message(shieldedText({ generator: relays < ev.sources.length, relays }), 4);
        hud.blinkTarget(ev.sources, GENERATOR_BLINK, sim.time);
      }
      break;
    case 'domeBreak':
      audio.explosion(1, falloff(ev.pos));
      hud.message(DOME_BREAK_TEXT, 2.5);
      break;
    case 'domeBack':
      audio.hit(true, falloff(ev.center));
      if (ev.guarding) hud.message(DOME_BACK_TEXT, 2); // over a target already destroyed, nothing worth saying
      break;
    case 'domeDown':
      if (!ev.broken) audio.explosion(1.2, falloff(ev.center)); // a broken one is already gone
      if (ev.guarding) after(DOME_NOTE_DELAY - LINE_DRAIN, () => hud.message(DOME_DOWN_TEXT, 2.5)); // as its generator's target-down message ends: its line drained meanwhile
      break;
    case 'objectiveDone':
      hud.message(objectiveText(ev.bonus), 3);
      audio.gateChime();
      break;
    case 'descent': hud.message('DESCEND · DESTROY THE GROUND TARGETS', 3); break;
    case 'atmosphere':
      // Heat, shake and cloud, and under full cover the next leg: the surface going down, the orbit coming up.
      passage = 0;
      audio.heatRoar();
      after(ENTRY_SWAP, () => { // on the same clock as the passage, so it is under full cover
        run = foldLeg(run, sim, ev.entering ? 'surface' : 'orbit');
        buildSector();
        passage = ENTRY_SWAP; // the clouds clear over the new leg
      });
      break;
    case 'gateOpen':
      audio.gateChime();
      after(GATE_NOTE_DELAY, () => { if (!ev.hole || sim.phase === 'battle') hud.message(gateOpenText(ev), 3); }); // a hole's fight already over (the rival crippled) says nothing more
      break;
    case 'warp':
      hud.warpFlash();
      audio.warp();
      enterRoute();
      break;
    case 'pickup':
      hud.message(pickupText(ev), 1.2);
      audio.pickup(ev.kind);
      break;
    case 'supply': { // the boss's, as the sector clears, between the clear's line and the gate's; a freighter's after its pay
      const boss = ev.from === 'boss';
      after(boss ? SUPPLY_NOTE_DELAY : RESCUE_NOTE, () => {
        hud.message(supplyText(ev.id, ev.stowed), boss ? GATE_NOTE_DELAY - SUPPLY_NOTE_DELAY : RESCUE_NOTE);
        audio.pickup('consumable');
      });
      break;
    }
    case 'distress': hud.message(distressText(ev), 2.5); break;
    case 'freighterLost': hud.message(ev.left === null ? distressText(ev) : escortText(ev), 2.5); break; // a convoy's says how many are left
    case 'convoySafe': hud.message(escortText(ev), 2); break;
    case 'convoyThrough': case 'convoyLost': hud.message(escortText(ev), 3); break;
    case 'stationWarn': hud.message(defendText(ev), 2); break;
    case 'stationHeld': case 'stationLost': hud.message(defendText(ev), 3); break;
    case 'courierCharge': hud.message(interceptText(ev), 2); break;
    case 'courierDown': case 'courierJump': hud.message(interceptText(ev), 3); break;
    case 'freighterSafe': hud.message(distressText(ev), RESCUE_NOTE); break;
    case 'lock': audio.lockTone(); break;
    case 'paint': audio.paint(); break;
    case 'missile': audio.missile(ev.count); break; // one homing on you is warned of for its whole flight (hud.js)
    case 'snipe': audio.lockTone(); break;
    case 'ordnanceHit': audio.explosion(0.8, falloff(ev.pos)); break;
    case 'breach': audio.breach(falloff(ev.pos)); break;
    case 'flares': audio.flares(ev.owner === 'player' ? 1 : falloff(ev.pos)); break; // another ship's, by how far off it is
    case 'flareOut': if (ev.soaked) audio.explosion(0.2, falloff(ev.pos)); break;
    case 'beam': audio.beam(); break;
    case 'overcharged': audio.overcharged(); break;
    case 'flakFire': case 'mortarFire': case 'podFire': case 'intercept': case 'screenShot': audio.flak(); break;
    case 'spores': audio.spores(falloff(ev.pos)); break;
    case 'ram': audio.explosion(0.5); break; // your ram prow strikes
    case 'barrierStop': audio.hit(true, 0.6); break;
    case 'refract': audio.hit(true, 1, 'strong'); break;
    case 'burst':
      audio.explosion(ev.radius / 15, falloff(ev.pos));
      if (ev.kind === 'nova') hud.message('NOVA', 1);
      break;
    case 'mineDrop': if (ev.owner !== 'enemy') audio.mineDrop(); break; // a minelayer's are seen, not heard
    case 'mineArm': audio.mineArm(falloff(ev.pos)); break;
    case 'emp': audio.emp(); break;
    case 'geyser': audio.explosion(0.7, falloff(ev.pos)); break;
    case 'rockfall': case 'rockLand': audio.explosion(0.35, falloff(ev.pos)); break; // boulders loosed and landing
    case 'cloak':
      audio.cloak(ev.on);
      hud.message(ev.on ? 'CLOAKED' : 'VISIBLE', 1.2);
      break;
    case 'kitModule': // an elite's repair or overdrive starting, heard by how far off it is
      if (!ev.on) break;
      if (ev.item === 'repair') audio.repair(falloff(ev.pos));
      else audio.overdrive(falloff(ev.pos));
      break;
    case 'consumable':
      hud.message(consumableText(ev), 1.6);
      hud.consumableUsed(ev.id);
      if (ev.id === 'repairkit') audio.repair();
      else if (ev.id === 'overcharge') audio.overdrive();
      else audio.pickup(ev.id);
      break;
    case 'consumableRefused': hud.message(consumableText(ev), 1.2); break;
    case 'abilityRefused': hud.message(abilityText(ev), 1.2); break;
    case 'ability': // your side ability: its name as it starts, and a sound of its kind
      if (!ev.on) break;
      hud.message(abilityText(ev), 1);
      if (ev.id === 'arcburst') audio.emp();
      else if (ev.id === 'phaseblink') audio.cloak(true);
      else if (ev.id === 'armoursurge') audio.overdrive();
      else if (ev.id === 'beamsurge') audio.overcharged();
      else if (ev.id === 'tractorclamp') audio.lockTone();
      else if (ev.id === 'mortarstrike') audio.flak();
      else if (ev.id === 'aegisbubble' || ev.id === 'barrier') audio.repair();
      else if (ev.id === 'needles' || ev.id === 'talons') audio.lockTone(); // the call goes out; their warp-in is heard as any ally's
      else if (ev.id === 'ramprow') audio.boost(true);
      else if (ev.id === 'siegelock') audio.mineArm();
      else if (ev.id === 'launchrider') audio.breach(); // a wet leap
      else if (ev.id === 'wakewreck') audio.explosion(0.6); // the wreck tears free of its growth, as a woken one does
      else if (ev.id === 'callshoal') audio.droneLaunch(); // the shoal bursts out
      else if (ev.id === 'regrow') audio.repair(); // flesh knits, as a repair patches
      else if (ev.id === 'acidspit') audio.breach(1.3); // the acid's hiss, as an ovarch's stream
      else if (ev.id === 'shed') audio.explosion(0.3); // a skin torn away
      break;
    case 'wingLeaving': case 'wingDown': hud.message(wingText(ev), 2); break;
    case 'callout': hud.callout(ev); break; // a squadron mate on the radio: the comms feed, never the message slot
    case 'module':
      if (!ev.on) break;
      if (ev.id === 'repair') audio.repair();
      else if (ev.id === 'overdrive') audio.overdrive();
      else if (ev.id === 'drone') audio.droneLaunch();
      break;
    default: break;
  }
}

/** `interval` is the uncapped seconds since the last animation frame; frames drawn outside the loop have none. */
function frame(dt, alpha, interval = null) {
  const t0 = probe ? performance.now() : 0;
  if (dt > 0) fps += (1 / dt - fps) * 0.08;
  const wash = passage === null ? 0 : entryLevel(passage);
  const events = view.frame(dt, alpha, aim.quaternion, wash);
  if (mode === 'route') routeScreen.update(dt);
  for (const ev of events) route(ev);
  runTimers();
  const p = sim.player;
  const boosting = p.alive && p.flight.boosting;
  if (boosting !== wasBoosting) audio.boost(boosting);
  wasBoosting = boosting;
  audio.setEngine(p.alive ? p.flight.throttle : 0, boosting);
  audio.setWind(sim.terrain && p.alive ? Math.max(Math.min(1, p.flight.velocity.length() / sim.playerParams.boostSpeed), gustStrength(sim.hazards)) : 0); // its gusts rise on the same wind
  audio.setIntensity(intensityFor(sim.phase));
  const sec = p.alive ? p.secondaries[p.selected] : null;
  const charge = chargeState(sec);
  audio.setCharge(charge ? charge.charge + charge.over : 0);
  if (sec?.phase === 'locking' && sec.lockTarget) audio.lockTick(sec.lockT / sec.stats.lockTime);
  const lock = p.alive ? enemyLock(sim) : null;
  if (lock) audio.lockWarn(lock.progress);
  const incoming = incomingMissiles(sim);
  if (incoming.length > 0) audio.missileWarn(incoming[0].urgent);
  hud.update(sim, view, gfx.camera, fps, dt, input, { lock, incoming });
  if (mode === 'aboard') {
    const model = bayModel(run, sim, progress);
    bay.update(model);
    if (dock.isOpen) dock.setClock(model.timeLeft);
  }
  hud.setEntry(wash);
  if (probe) recordFrame(interval, performance.now() - t0, events);
}

/** Frame probe (P): see ui/perf.js. */
function toggleProbe() {
  if (probe) {
    probe = null;
    gfx.probeGpu(false);
    hud.setProbe(null);
    return;
  }
  probe = { stats: createFrameStats(), simMs: 0, shown: 0 };
  if (!gfx.probeGpu(true)) hud.message('GPU TIMING UNAVAILABLE IN THIS BROWSER', 1.6);
}

function recordFrame(interval, frameMs, events) {
  const now = performance.now() / 1000;
  probe.stats.frame(interval === null ? null : interval * 1000, {
    id: gfx.renders - 1, t: now, sim: probe.simMs, scene: frameMs - gfx.drawMs, draw: gfx.drawMs,
    events: events.map((ev) => ev.type),
  });
  probe.simMs = 0;
  for (const r of gfx.pollGpu()) probe.stats.gpu(r.id, r.ms);
  if (now - probe.shown > 0.25) { // a few times a second, so the line can be read
    probe.shown = now;
    hud.setProbe(probeText(probe.stats.worst(now), [gfx.renderer.domElement.width, gfx.renderer.domElement.height]));
  }
}

function step(dt) {
  if (mode === 'route') return; // the sim waits in the warp while the route is chosen
  const t0 = probe ? performance.now() : 0;
  view.beforeStep();
  if (sim.terrain) aim.level(SKY_UP, AIM_LEVEL_RATE, dt);
  if (sim.player.landing) aim.reset(sim.player.flight.quaternion); // the stick is the game's: the view looks where the ship does
  const controls = controlsFromInput(input, aim, sim.player, sim.playerParams, dt);
  if (controls.emptySlot !== null && sim.player.alive) hud.message(slotHint(controls.emptySlot, sim.loadout, run.ship), 1.8);
  sim.step(dt, controls);
  if (passage !== null && (passage += dt) >= ENTRY_TIME) passage = null;
  if (probe) probe.simMs += performance.now() - t0;
}

const loop = createLoop({ step, frame });

/** Let go of the controls: a lock or charge doesn't carry across a pause or the warp, so letting go of the button there fires nothing. */
function releaseControls() {
  input.fire = false;
  input.secondary = false;
  input.dropPresses();
  sim.cancelHolds();
}

function stopPlaying() {
  loop.setPaused(true);
  releaseControls();
  audio.suspend();
}

/** Pause, in flight or aboard (the bay panel, or the dock over it, closes under the pause screen; Resume opens the bay panel again). */
function pause() {
  if (mode !== 'playing' && mode !== 'aboard') return;
  bay.close();
  if (dock.isOpen) dock.close();
  setMode('paused');
  stopPlaying();
  screens.showPause();
  if (document.pointerLockElement) document.exitPointerLock(); // Esc lets go of it itself; a rebound pause key does not
}

/** Whether the player is landed in a bay (aboard, whatever screen is over it); not a fleet battle's opening, which launches you itself. */
const landed = () => sim.player.landing?.phase === 'aboard' && !sim.opening;

/** Fly on: in flight with the mouse locked, or, landed, aboard with the bay panel open. */
function play() {
  const aboard = landed();
  setMode(aboard ? 'aboard' : 'playing');
  panel.close();
  screens.hide();
  audio.resume();
  if (aboard) bay.open(bayModel(run, sim, progress));
  else input.requestLock();
  loop.setPaused(false);
  loop.start();
}

/**
 * Landed in a bay of your side's capital: the bay panel opens over the view out of the bay and the fight runs on, the
 * loadout picked on the pause screen since the sector began fitted (see landing.js pendingRefit). The mode changes
 * before the mouse is let go, so losing the lock pauses nothing.
 */
function enterBay() {
  const pending = pendingRefit(run, sim, progress);
  if (pending !== null) refit(pending);
  setMode('aboard');
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  bay.open(bayModel(run, sim, progress));
}

/** Thrown out of the bay by the capital breaking up (see world.js flingOut): flying again, the panel closed if it was open. */
function thrownOut() {
  hud.message(THROWN_OUT_TEXT, 2.5);
  leaveBay();
}

/** The bay's clock ran out (see landing.js BAY_TIME): the sim has launched you as Launch does; flying again, whatever panel was open closed, a refit kept. */
function bayCleared() {
  hud.message(BAY_CLEARED_TEXT, 2.5);
  leaveBay();
}

/** Out of the bay by the sim's doing, not the player's Launch: flying again, the bay panel or the dock over it closed. */
function leaveBay() {
  if (mode !== 'aboard') return; // still gliding in: flying already
  bay.close();
  if (dock.isOpen) dock.close(); // refitting when it came
  play();
}

/** Out of the bay: flung out of it, flying again. */
function launchFromBay() {
  if (!sim.launch()) return;
  bay.close();
  play();
}

/** Repair aboard: the run pays (when it banks) and the hull is mended at once (see landing.js repairAboard). */
function repairInBay() {
  const r = repairAboard(run, sim, progress);
  if (!r.ok) return;
  run = r.run;
  sim.player.dmg.hull = r.hull;
  audio.repair();
  bay.update(bayModel(run, sim, progress));
}

/** Rearm aboard: the run pays and records the restock it took from the stock; the sim refills and carries the restock (see landing.js rearmAboard). */
function rearmInBay() {
  const r = rearmAboard(run, sim, progress);
  if (!r.ok || !sim.rearm(r.consumables)) return;
  run = r.run;
  audio.pickup('consumable');
  bay.update(bayModel(run, sim, progress));
}

/** Aboard, the bay panel's Loadout: the dock's Loadout tab for the run's ship, over the view out of the bay, the fight going on. */
function openBayLoadout() {
  dock.open({ progress, loadouts: run.loadouts, ship: run.ship, midRun: true, aboard: true, tab: 'loadout', carrying: sim.player.consumables, run: runSoFar(run, sim) });
  bay.close(); // after the dock opens, so a failed open leaves the bay panel up, not the ship stranded
}

/** From the dock aboard, back to the bay panel. */
function backToBay() {
  dock.close();
  bay.open(bayModel(run, sim, progress));
}

/**
 * A refit aboard, free and at once: the run's own loadout of its ship becomes `picked` and the sim re-arms (see
 * landing.js refitAboard and world.js refit). Saved loadouts are untouched. Whether it was made (only aboard).
 */
function refit(picked) {
  const r = refitAboard(run, sim, progress, picked);
  if (!sim.refit(r.loadout, r.consumables)) return false;
  run = r.run;
  return true;
}

/** A pick in the dock aboard (from the bay panel's Loadout, or the pause screen's while landed): a refit, the dock redrawn. */
function refitInBay(picked) {
  if (refit(picked)) dock.refresh(progress, run.loadouts, sim.player.consumables);
}

/** Change ship aboard: the run pays and flies ship `id` from here (see landing.js swapAboard and world.js changeShip). */
function swapInBay(id) {
  const r = swapAboard(run, sim, progress, id);
  if (!r.ok || !sim.changeShip(r.ship, r.loadout, r.consumables)) return;
  run = r.run;
  hud.message(`${SHIPS[id].name.toUpperCase()} · READY`, 1.5);
  audio.repair();
  bay.update(bayModel(run, sim, progress));
}

/** Into the dock between runs; a save with no side yet chooses one first (see sides.js). */
function openHangar() {
  if (!progress.side) {
    setMode('sides');
    screens.showSides(progress);
    return;
  }
  setMode('hangar');
  screens.hide();
  dock.open({ progress, loadouts, midRun: false, tab: 'shop' });
}

/** Fly for side `id` (free; the standing of the side you leave stays), saved at once, the backdrop's ship repainted. */
function takeSide(id) {
  progress = chooseSide(progress, id);
  saveProgress();
  showBackdrop(sim.seed);
}

/**
 * Launch a run, carrying what the loadout chose of what you hold (the stock settles when the run banks), with the
 * war's line as it stands from your side's view (null when your side is not at war), fixed for the run, and your
 * squadron as your rank flies it (squadron.js squadronFor), fixed for the run too.
 */
function launch() {
  dock.close();
  const { campaign } = progress.war;
  run = createRun(randomSeed(), launchCarry(progress, flownLoadout()), progress.ship, progress.side, loadouts, lineFor(campaign, progress.side), castFor(campaign, progress.side), squadronFor(campaign, progress.side, shipStats(progress).perks));
  sightings = {};
  domeTaught = false;
  buildSector();
  play();
}

/**
 * Bank the run (once: a banked run gives no second result) and show its summary. The summary is saved until
 * Continue, so a run banked by leaving the page shows it on the next visit.
 */
function finishRun() {
  const r = liveRun() && !leaving ? endRun(run, sim, progress) : null;
  if (!r) return;
  run = r.run;
  progress = r.progress;
  saveProgress();
  storage.set('lastRun', r.summary);
  autosave();
  if (mode === 'playing' || mode === 'aboard' || mode === 'route') stopPlaying();
  routeScreen.hide(); // pagehide can come on the route screen
  panel.close(); // pagehide can come with the tuning panel or the dock open
  dock.close();
  bay.close();
  setMode('summary');
  screens.showSummary(r.summary);
  if (document.pointerLockElement) document.exitPointerLock();
}

/**
 * Through the gate: the warp tunnel round the ship and the next sector's cards over it. The mode changes before the
 * mouse is let go, so losing the lock pauses nothing.
 */
function enterRoute() {
  setMode('route');
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  view.setWarp();
  sightings = sightingsAfter(sightings, run.war.met ?? {}, sim.pilotLog ?? {}, sectorSpot(progress, run)); // met in the sector just flown
  routeScreen.show(routeCards(run, sim.ship.perks), run.sector + 1, warpShop(run, sim, progress), routeMapView(progress, run, sim, sightings));
}

/**
 * Buy one in the warp shop: the run pays (when it banks) and the carry gains it at once. The run is not yet advanced
 * and the sim is frozen in the warp, so the carry goes on the sim's player, where advanceRun and endRun read it.
 */
function buyInWarp(id) {
  const r = buyOffer(run, sim, progress, id);
  if (!r.ok) return;
  run = r.run;
  sim.player.consumables = r.consumables;
  audio.pickup('consumable');
  routeScreen.setShop(warpShop(run, sim, progress));
}

/** A card is chosen: the run goes the way it names. */
function takeRoute(card) {
  hud.warpFlash();
  routeScreen.hide();
  run = advanceRun(run, sim, card);
  buildSector();
  play();
}

function openTuning() {
  if (mode !== 'playing' && mode !== 'paused') return;
  setMode('tuning');
  stopPlaying();
  screens.hide();
  panel.open();
  if (document.pointerLockElement) document.exitPointerLock();
}

/** Show the frozen frame again after something cleared the canvas or changed what it shows (resize, quality change). */
function redrawIfStill() {
  if (mode !== 'playing') view.redraw();
}

function setMuted(m) {
  audio.setMuted(m);
  storage.set(MUTED_KEY, audio.muted);
  soundToggle.set(audio.muted);
}

function spawnAhead(role) {
  const p = sim.player;
  if (!p.alive) return;
  const at = forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(SPAWN_AHEAD).add(p.flight.position);
  if (sim.spawnGroup(role, at).length === 0) hud.message(`ENEMY LIMIT · ${sim.fieldMax}`, 1.5);
}

// With Shift; plain 1–3 pick a secondary.
const SPAWN_KEYS = {
  Digit1: 'dart', Digit2: 'strafer', Digit3: 'rammer', Digit4: 'sniper', Digit5: 'minelayer', Digit6: 'frigate', Digit7: 'shielder', Digit8: 'gunboat',
  Comma: 'pulsedrone', Period: 'scavenger', Slash: 'buzzsaw', KeyY: 'aegis', KeyU: 'tether', KeyF: 'skimmer',
};

/** Debug (Shift+'): a Reaver and its escorts ahead, a Compact and a Hegemony wreck either side of it to strip. */
function reaverAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const f = p.flight, at = forwardOf(f.quaternion, new Vector3()).multiplyScalar(SPAWN_AHEAD).add(f.position);
  if (sim.spawnGroup('reaver', at).length === 0) {
    hud.message(`ENEMY LIMIT · ${sim.fieldMax}`, 1.5);
    return;
  }
  const right = rightOf(f.quaternion, new Vector3());
  sim.addWreck(at.clone().addScaledVector(right, 80), 8, 'compact');
  sim.addWreck(at.clone().addScaledVector(right, -80), 8, 'hegemony');
}

/** Debug (Shift+E): a rider ahead, and a gunboat of the raiders' RIDER_PREY beyond it, for it to take and turn. */
function riderAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const f = p.flight, ahead = forwardOf(f.quaternion, new Vector3());
  const prey = sim.spawnGroup('gunboat', ahead.clone().multiplyScalar(SPAWN_AHEAD + RIDER_PREY).add(f.position));
  if (prey.length === 0 || sim.spawnGroup('rider', ahead.multiplyScalar(SPAWN_AHEAD).add(f.position)).length === 0) hud.message(`ENEMY LIMIT · ${sim.fieldMax}`, 1.5);
}

/** Debug (Shift+K): a gunboat and a dart of the raiders ahead, wrecked at once for the Bloom to claim (see wake.js). */
function wakeAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const f = p.flight, ahead = forwardOf(f.quaternion, new Vector3()), right = rightOf(f.quaternion, new Vector3());
  const at = ahead.multiplyScalar(SPAWN_AHEAD).add(f.position);
  const wrecks = [...sim.spawnGroup('gunboat', at.clone().addScaledVector(right, 40), 1), ...sim.spawnGroup('dart', at.clone().addScaledVector(right, -40), 1)];
  if (wrecks.length === 0) hud.message(`ENEMY LIMIT · ${sim.fieldMax}`, 1.5);
  for (const e of wrecks) sim.wakeWreck(e);
}

/** Debug: a boss of `role` ahead, unless a boss already flies. */
function spawnBossAhead(role) {
  const p = sim.player;
  if (!p.alive) return;
  const at = forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(BOSS_AHEAD_DEBUG).add(p.flight.position);
  if (sim.spawnBoss(at, role)) return;
  hud.message(sim.terrain ? 'BOSSES STAY IN SPACE' : sim.boss ? `A ${BOSS_NAMES[sim.boss.role]} ALREADY FLIES` : `ENEMY LIMIT · ${sim.fieldMax}`, 1.5);
}

/**
 * Debug: your side's capital ship (an unaligned pilot's, a Meridian carrier) warps in CAPITAL_AHEAD_DEBUG ahead of the
 * player, broadside (its nose along their right), or as near that as keeps it clear of the bodies (see the sim's
 * capitalSpot), unless one already flies or the player is on a surface. Marks the run assisted.
 */
function warpCapitalAhead() {
  const p = sim.player;
  if (!p.alive) return;
  if (sim.ship.side && !CAPITALS[sim.ship.side]) { // the Bloom has no capital ship yet (the Hive-ark is capital ships PR 5)
    hud.message(`THE ${SIDES[sim.ship.side].short.toUpperCase()} HAS NO CAPITAL SHIP`, 1.5);
    return;
  }
  const design = CAPITALS[sim.ship.side] ?? 'meridian', { position, quaternion } = sim.capitalSpot(CAPITAL_AHEAD_DEBUG, design);
  if (!sim.terrain && !sim.capitals.length && sim.warpCapital(position, quaternion, design, { side: sim.ship.side })) { // your side's, so you can land on it
    run.assisted = true;
    hud.message(`${CAPITAL_NAMES[design]} INBOUND`, 2);
    return;
  }
  hud.message(sim.terrain ? 'CAPITAL SHIPS STAY IN SPACE' : 'A CAPITAL SHIP ALREADY FLIES', 1.5);
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as a full fleet battle (the fleet battles
 * design) against your first rival, in the battle arena, in that rival's space, with no twist and no planet, as a
 * route card's battle (BATTLE_MIX): it opens with you aboard your side's capital as it jumps in, the rival's beyond
 * it (see the world's openBattle); from one, a plain solo sector again. An unaligned pilot has no capital to fight it
 * with: refused, said so. Marks the run assisted. Once the ship is destroyed it does nothing (see debugRebuild).
 */
function debugBattle() {
  if (!sim.player.alive) return;
  if (!run.battle && !CAPITALS[run.side]) { // unaligned, or the Bloom: no capital to fight it with
    hud.message(run.side ? `THE ${SIDES[run.side].short.toUpperCase()} HAS NO CAPITAL SHIP` : 'A FLEET BATTLE NEEDS A SIDE TO FLY FOR', 1.5);
    return;
  }
  run.assisted = true;
  if (run.battle) run = restartSector(run, { battle: null, arena: ARENA_RADIUS, mix: SOLO });
  else {
    const territory = fillTerritory('rival1', run.side, {});
    run = restartSector(run, { battle: { rival: territory.sides[0] }, arena: BATTLE_ARENA_RADIUS, capital: null, twist: null, planet: false, mix: BATTLE_MIX, territory });
  }
  buildSector();
  hud.message(run.battle ? 'FLEET BATTLE' : 'NO FLEET BATTLE', 1.5);
}

/**
 * Debug: down to this sector's surface leg, making it a planet sector, on its descent planet's biome; on a surface
 * already, the next biome (nextBiome: no city before CITY_FROM). The sector keeps its boss or its lack of one (the boss
 * odds design, §4): with a boss the climb past the ceiling brings it on the orbit leg; without, the surface ends the
 * sector, its gate opening over the ground once its targets are down. Marks the run assisted.
 */
function debugSurface() {
  if (!sim.player.alive) return;
  run.assisted = true;
  const biome = sim.terrain ? nextBiome(sim.terrain.plan.biome, run.sector) : null;
  run = foldLeg({ ...run, planet: true }, sim, 'surface');
  buildSector({ biome });
}

/**
 * A debug jump mid-run: to the next sector (no seed; the sector was not cleared, so it pays no clear credit) or to
 * this one again from `seed`, as the run entered it (see restartSector). It marks the run assisted. Once the ship is
 * destroyed it does nothing, since a new sector would revive the ship and drop the summary. True if it rebuilt.
 */
function debugRebuild(seed) {
  if (!sim.player.alive) return false;
  run.assisted = true;
  if (seed === undefined) {
    run = advanceRun(run, sim, routeCards(run, sim.ship.perks)[0]);
    buildSector();
  } else {
    run = restartSector(run, { sectorSeed: seed });
    buildSector();
  }
  return true;
}

/**
 * Debug: this sector again from its space leg, as the run entered it, with the next twist in TWIST_IDS order, then
 * none, then the first; says which. Marks the run assisted. Once the ship is destroyed it does nothing (see
 * debugRebuild).
 */
function debugTwist() {
  if (!sim.player.alive) return;
  run.assisted = true;
  const order = [...TWIST_IDS, null];
  run = restartSector(run, { twist: order[(order.indexOf(run.twist) + 1) % order.length] });
  buildSector();
  if (!run.twist) hud.message('NO TWIST', 1.5);
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as a capital raid in the run's first rival's
 * space (see capitalraid.js; a solo sector, as a raid always is), or, from one, as a plain sector again; says which.
 * The raid's capital is the one the run's pilot meets there (see capitalraid.js raidCapital): a Compact pilot meets the
 * Bastion, a Hegemony or unaligned pilot the Meridian. Marks the run assisted. Once the ship is destroyed it does
 * nothing (see debugRebuild).
 */
function debugCapitalRaid() {
  if (!sim.player.alive) return;
  run.assisted = true;
  const territory = fillTerritory('rival1', run.side);
  run = run.capital
    ? restartSector(run, { capital: null })
    : restartSector(run, { capital: raidCapital(run.side, territory.sides[0]), battle: null, arena: ARENA_RADIUS, twist: null, planet: false, mix: SOLO, territory });
  buildSector();
  hud.message(run.capital ? 'CAPITAL RAID' : 'NO CAPITAL RAID', 1.5);
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as an objective sector (no twist, no planet, no
 * capital raid, no fleet battle: an objective card never has them, see objectives.js), in turn: an escort in your
 * first rival's space, then one with its wing, then a defend in your space attacked by that rival (with its wing, as
 * its card always brings one), then an intercept in that rival's space (solo), then as it was drawn but solo; says
 * which. Only for a pilot flying for a side (whose convoy or station it is, and who intercepts). Marks the run assisted. Once the ship is destroyed it does nothing (see debugRebuild).
 */
function debugObjective() {
  if (!sim.player.alive) return;
  if (!SIDE_IDS.includes(run.side)) {
    hud.message(run.side ? `NO OBJECTIVES FOR THE ${SIDES[run.side].short.toUpperCase()}` : 'NO SIDE · NO OBJECTIVE', 1.5);
    return;
  }
  run.assisted = true;
  const kind = run.mix?.kind, rival = SIDE_IDS.find((id) => id !== run.side);
  const next = kind === 'intercept' ? null
    : kind === 'defend' ? { mix: { kind: 'intercept', wing: 0 }, territory: fillTerritory('rival1', run.side), says: 'INTERCEPT' }
      : kind !== 'escort' ? { mix: { kind: 'escort', wing: 0 }, territory: fillTerritory('rival1', run.side), says: 'ESCORT' }
        : run.mix.wing === 0 ? { mix: { kind: 'escort', wing: OBJECTIVES.escort.wing }, territory: fillTerritory('rival1', run.side), says: 'ESCORT · WITH A WING' }
          : { mix: { kind: 'defend', wing: OBJECTIVES.defend.wing }, territory: fillTerritory('yours', run.side, rival), says: 'DEFEND · WITH A WING' };
  run = next === null
    ? restartSector(run, { mix: SOLO, territory: fillTerritory('rival1', run.side) }) // never a solo sector in your space
    : restartSector(run, { mix: next.mix, twist: null, planet: false, capital: null, battle: null, arena: ARENA_RADIUS, territory: next.territory });
  buildSector();
  hud.message(next === null ? 'NO OBJECTIVE' : next.says, 1.5);
}

/**
 * The sectors debug key Y cycles through (see debugTerritory), each its label, map slot, mix (see sectormix.js) and
 * whether your side's capital is in it (see yourcapital.js): a squadron's defence and attack (a wing of three) with
 * your capital, then without, then solo in a rival's space, rival 2's (the Bloom's, whether or not the route sends you
 * there, BLOOM_SPACE; unaligned, the other playable side's), a border and open space. Unaligned, the solo ones only.
 */
const DEBUG_SECTORS = Object.freeze([
  ['SQUADRON · DEFENCE · YOUR CAPITAL', 'yours', { kind: 'squadron', role: 'defence', wing: 3 }, true],
  ['SQUADRON · ATTACK · YOUR CAPITAL', 'rival1', { kind: 'squadron', role: 'attack', wing: 3 }, true],
  ['SQUADRON · DEFENCE', 'yours', { kind: 'squadron', role: 'defence', wing: 3 }],
  ['SQUADRON · ATTACK', 'rival1', { kind: 'squadron', role: 'attack', wing: 3 }],
  ['RIVAL SPACE', 'rival1', SOLO],
  ['BLOOM SPACE', 'rival2', SOLO],
  ['BORDER', 'border', SOLO],
  ['OPEN SPACE', 'open', SOLO],
]);

/**
 * Debug: this sector again from its space leg, as the run entered it, as the next of DEBUG_SECTORS filled in for the
 * run's side (your space attacked by your first rival; see territory.js); says which. Marks the run assisted. Once
 * the ship is destroyed it does nothing (see debugRebuild).
 */
function debugTerritory() {
  if (!sim.player.alive) return;
  run.assisted = true;
  const held = (slot) => fillTerritory(slot, run.side, SIDE_IDS.find((id) => id !== run.side), { bloomSpace: true });
  const kinds = DEBUG_SECTORS.filter(([, , mix]) => SIDE_IDS.includes(run.side) || mix === SOLO)
    .map(([label, slot, mix, yours]) => [label, slot, withCapital(mix, yours ? CAPITALS[run.side] : null)]);
  const same = ([, slot, mix]) => JSON.stringify([held(slot), mix]) === JSON.stringify([run.territory, run.mix]);
  const [label, slot, mix] = kinds[(kinds.findIndex(same) + 1) % kinds.length];
  run = restartSector(run, { territory: held(slot), mix, capital: isSquadron(mix) ? null : run.capital }); // a raid is solo
  buildSector();
  hud.message(slot === 'rival2' && !bloomHeld(run.territory) ? 'RIVAL SPACE' : label, 1.5); // unaligned, rival 2 is a side
}

/**
 * Debug: this sector again from its space leg, as the run entered it, in a fleet battle's larger arena, or back in
 * the normal one from a larger; says which. Nothing draws a battle sector yet (see the fleet battles design), so
 * this is how it is flown. Marks the run assisted. Once the ship is destroyed it does nothing (see debugRebuild).
 */
function debugArena() {
  if (!sim.player.alive) return;
  run.assisted = true;
  const arena = sim.plan.arena === ARENA_RADIUS ? BATTLE_ARENA_RADIUS : ARENA_RADIUS;
  run = restartSector(run, { arena });
  buildSector();
  hud.message(`${arena === ARENA_RADIUS ? 'NORMAL' : 'BATTLE'} ARENA · ${arena.toLocaleString('en')}`, 1.5);
}

/** Debug: fill the carry with the first kinds the ship can carry, the most of each, the first selected. Marks the run assisted. */
function debugFill() {
  if (!sim.player.alive) return;
  run.assisted = true;
  const { kinds, each } = sim.ship.carry;
  sim.player.consumables = CONSUMABLE_IDS.slice(0, kinds).map((id) => ({ id, count: each }));
  sim.player.pick = 0;
  hud.message('CONSUMABLES FILLED', 1.2);
}

/** Debug keys. Any that changes the fight marks the run assisted, so it sets no best score. */
function debugKey(e) {
  if (e.shiftKey && e.code === 'KeyC') {
    if (liveRun()) run.assisted = true;
    progress = { ...progress, credits: progress.credits + CHEAT_CREDITS };
    saveProgress();
    if (mode === 'hangar') dock.refresh(progress, loadouts);
    else hud.message(`+${scoreText(CHEAT_CREDITS)} CREDITS`, 1.2);
    return;
  }
  if (mode !== 'playing') return;
  if (e.code === 'KeyP') {
    toggleProbe(); // it changes nothing in the fight, so the run stays unassisted
    return;
  }
  if (e.shiftKey && SPAWN_KEYS[e.code]) {
    run.assisted = true;
    spawnAhead(SPAWN_KEYS[e.code]);
    return;
  }
  if (e.shiftKey && e.code === 'KeyE') {
    run.assisted = true;
    riderAhead();
    return;
  }
  if (e.shiftKey && e.code === 'KeyK') {
    run.assisted = true;
    wakeAhead();
    return;
  }
  if (e.shiftKey && e.code === 'Quote') {
    run.assisted = true;
    reaverAhead();
    return;
  }
  if (e.shiftKey && e.code === 'KeyJ') {
    run.assisted = true;
    sim.loseBattle();
    return;
  }
  if (e.shiftKey && e.code === 'KeyR') {
    debugFill();
    return;
  }
  if (e.shiftKey && (e.code === 'KeyB' || e.code === 'KeyV')) { // V: an elite one
    if (!sim.player.alive) return;
    // Its use or refusal shows as a carried one's does; only a wing that came changes the fight.
    if (sim.callBeacon(e.code === 'KeyV' ? { elite: true } : {}).length) run.assisted = true;
    return;
  }
  if (e.shiftKey && e.code === 'KeyH') {
    warpCapitalAhead();
    return;
  }
  if (e.shiftKey && e.code === 'KeyX') {
    debugBattle();
    return;
  }
  if (e.shiftKey && e.code === 'KeyO') {
    debugObjective();
    return;
  }
  if (e.shiftKey && e.code === 'KeyZ') {
    debugCapitalRaid();
    return;
  }
  if (e.shiftKey && e.code === 'KeyG') {
    if (!sim.player.alive) return;
    run.assisted = true;
    if (!sim.callDistress()) hud.message(sim.freighters.some((f) => f.alive && f.convoy === undefined) ? 'A FREIGHTER IS ALREADY OUT' : 'NO DISTRESS CALL HERE', 1.5);
    return;
  }
  if (e.shiftKey && BOSS_KEYS[e.code]) {
    run.assisted = true;
    spawnBossAhead(BOSS_KEYS[e.code]);
    return;
  }
  switch (e.code) {
    case 'KeyI':
      run.assisted = true;
      sim.invincible = !sim.invincible;
      hud.message(sim.invincible ? 'INVINCIBLE' : 'INVINCIBLE OFF', 1.2);
      break;
    case 'KeyK':
      run.assisted = true;
      sim.killAllEnemies();
      break;
    case 'KeyJ':
      run.assisted = true;
      sim.skipWave();
      break;
    case 'KeyL':
      debugSurface();
      break;
    case 'KeyT':
      debugTwist();
      break;
    case 'KeyY':
      debugTerritory();
      break;
    case 'KeyO':
      debugArena();
      break;
    case 'KeyN':
      // With Shift: this sector again as a seed of the next environment type, so every type is easy to visit.
      if (e.shiftKey) debugRebuild(seedFor(nextEnvironment(sim.plan.environment), randomSeed()));
      else debugRebuild();
      break;
    default: break;
  }
}

const bay = createBay(document.getElementById('landing-bay'), {
  onRepair: repairInBay, onRearm: rearmInBay, onLoadout: openBayLoadout, onSwap: swapInBay, onLaunch: launchFromBay,
});

const routeScreen = createRouteScreen(document.getElementById('route'), { onChoose: takeRoute, onBuy: buyInWarp });

const screens = createScreens(document.getElementById('screen'), {
  onStart: openHangar,
  onResume: play,
  onQuality() {
    gfx.setQuality(gfx.quality === 'high' ? 'low' : 'high');
    storage.set('quality', gfx.quality);
    screens.setQuality(gfx.quality);
    redrawIfStill();
  },
  onLoadout: openLoadout,
  onEndRun: finishRun,
  onContinue() {
    storage.set('lastRun', null);
    showBackdrop();
    openHangar();
  },
  onChooseSide(id) {
    takeSide(id);
    openHangar();
  },
  onBindings(bindings) {
    storage.set('bindings', bindings);
    soundToggle.set(audio.muted); // they name the sound key
  },
});

/**
 * The dock: the screen between runs (Shop, Loadout and Encounters), and over the pause screen mid-run (Loadout and
 * Encounters; the shop is closed). A slot pick is saved at once; mid-flight it waits for the next sector or a landing,
 * so a trip to the pause screen never swaps or refills weapons; landed, it is a refit at once.
 */
const dock = createDock(document.getElementById('dock'), {
  tuning,
  saves,
  onBuy(purchase) {
    const r = buy(progress, purchase);
    if (!r.ok) return;
    progress = r.progress;
    saveProgress();
    saveLoadouts();
    dock.refresh(progress, loadouts);
    showBackdrop(sim.seed); // a bought slot or level can change the hardware: the same sector, re-armed
  },
  onChooseShip(id) {
    progress = chooseShip(progress, id);
    saveProgress();
    dock.refresh(progress, loadouts);
    showBackdrop(); // the ship behind the dock is the one you fly
  },
  onChooseSide(id) {
    takeSide(id);
    dock.refresh(progress, loadouts);
  },
  onChoosePerk(ship, rank, choice) {
    progress = choosePerk(progress, ship, rank, choice);
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onPickMate(id) { // a pilot of your side into or out of your squadron, within your rank's slots
    progress = { ...progress, war: { ...progress.war, campaign: toggleMate(progress.war.campaign, progress.side, id, shipStats(progress).perks.squadSlots) } };
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onBuyMate(id, track) { // a squadron upgrade for a pilot of your side: between runs only, as the Shop
    if (liveRun()) return;
    const r = buyMate(progress, id, track);
    if (!r.ok) return;
    progress = r.progress;
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onLoadout(next) {
    if (landed()) refitInBay(next);
    else if (liveRun()) run = { ...run, loadouts: { ...run.loadouts, [run.ship]: next } }; // the run's own; it waits for the next sector
    else {
      loadouts = { ...loadouts, [progress.ship]: next };
      storage.set('loadouts', loadouts);
      showBackdrop(sim.seed);
    }
  },
  onReset() {
    progress = resetProgress(progress, randomSeed()); // the encounters and mastery are kept
    loadouts = {};
    saveProgress();
    saveLoadouts();
    dock.refresh(progress, loadouts);
    showBackdrop();
  },
  onLaunch: launch,
  onResume() {
    if (mode === 'aboard') backToBay();
    else {
      dock.close();
      play();
    }
  },
});

/**
 * The pause screen's Loadout: the dock on its Loadout tab for the run's ship and its own loadouts, with the shop
 * closed until the run ends; landed, a pick is a refit at once, as from the bay panel. Its Encounters count what this
 * run has destroyed so far too (banked when the run ends).
 */
function openLoadout() {
  if (mode !== 'paused') return;
  dock.open({ progress, loadouts: run.loadouts, ship: run.ship, midRun: true, aboard: landed(), tab: 'loadout', carrying: sim.player.consumables, run: runSoFar(run, sim) });
  screens.hide(); // after the dock opens, so a failed open leaves the pause screen up
}
screens.setQuality(gfx.quality);
const soundToggle = createSoundToggle([...document.querySelectorAll('.sound-toggle')], () => setMuted(!audio.muted));
soundToggle.set(audio.muted);

const panel = createTuningPanel(document.getElementById('tuning'), {
  tuning,
  defaults: TUNING_DEFAULTS,
  getSeed: () => sim.seed,
  onSeed(seed) {
    if (!debugRebuild(seed)) return;
    frame(0, 1);
    panel.refresh();
  },
  onChange: () => storage.set('tuning', tuning),
  onClose: play,
  debugKeys: panelKeys,
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const typing = e.target instanceof HTMLInputElement && e.target.type !== 'checkbox' && e.target.type !== 'range';
  const action = pressAction(e); // none for a Shift chord: those are the debug keys below
  const pausing = e.code === 'Escape' || (action === 'pause' && !typing); // Esc always pauses, so no binding can lock a player out
  if (dock.isOpen && (mode === 'paused' || mode === 'aboard')) {
    if (pausing && mode === 'aboard') pause(); // aboard, Esc or the pause key pauses (the landing design's §1)
    else if (e.code === 'Escape') {
      dock.close();
      screens.show();
    }
    return; // mid-run the dock is its own little screen: no flight, tuning or debug keys behind it
  }
  if (pausing) {
    if (mode === 'tuning') {
      panel.close();
      setMode('paused');
      screens.showPause();
    } else pause();
    return;
  }
  if (typing) return;
  const card = mode === 'route' ? routeKey(e.code) : -1; // the route screen's keys are fixed: 1 to 4
  if (card >= 0) {
    routeScreen.choose(card);
  } else if (action === 'tuning') {
    if (mode === 'tuning') play();
    else openTuning();
  } else if (action === 'sound') {
    setMuted(!audio.muted);
  } else if (mode === 'playing' || mode === 'hangar') {
    debugKey(e);
  }
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (hadLock && !locked && mode === 'playing') pause(); // aboard, the mouse is let go on purpose
  hadLock = locked;
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
// Closing or leaving the page mid-run banks it, as End run does.
window.addEventListener('pagehide', finishRun);
window.addEventListener('pagehide', () => { if (changedSinceStart) autosave(true); });
window.addEventListener('resize', redrawIfStill);

showBackdrop();
const lastRun = mergeSummary(storage.get('lastRun', null));
if (lastRun) {
  setMode('summary');
  screens.showSummary(lastRun);
} else screens.showTitle(progress.best);

window.starwake = {
  get sim() { return sim; },
  get view() { return view; },
  get run() { return run; },
  get progress() { return progress; },
  tuning, gfx, input, aim, audio, loop,
  get mode() { return mode; },
  /** The frame probe's record (P), with its logged spikes, or null while it is off. */
  get probe() { return probe?.stats ?? null; },
  /** Debug (the screenshot tool): the warp tunnel and this sector's route cards at once, as through an open gate. Marks the run assisted. */
  warpToRoute() {
    if (!liveRun() || (mode !== 'playing' && mode !== 'route')) return false;
    run.assisted = true;
    enterRoute();
    return true;
  },
  /**
   * Debug (the screenshot tool): this sector again as sector `n` of the run (its boss from that sector's pool, no twist),
   * with `changes` over that (`{ planet: true, spaceWaves: 0 }` a straight-down planet sector, `{ boss: null }` a
   * boss-less one). Marks the run assisted.
   */
  jumpToSector(n, changes = {}) {
    if (!liveRun() || !sim.player.alive || !Number.isInteger(n) || n < 1) return false;
    run.assisted = true;
    const pool = bossPool(n);
    run = restartSector(run, { sector: n, boss: pool[n % pool.length], twist: null, ...changes });
    buildSector();
    return true;
  },
  /** Debug: run `seconds` of fixed steps and draw one frame, for checks in a tab that gets no animation frames. */
  advance(seconds) {
    const dt = 1 / 60;
    for (let i = 0; i < Math.round(seconds / dt); i++) step(dt);
    frame(dt, 1);
  },
};
