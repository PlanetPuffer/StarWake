// Boot: wires the sim, the view, input, sound, HUD, screens, the dock and the
// tuning panel to the fixed-step loop, and carries a run from sector to sector.
// The game is in one of these modes:
//   title   → the start screen over a still of a sector
//   sides   → a save with no side yet chooses one before the hangar
//   hangar  → between runs, in the dock: buy, choose the ship and the loadout, launch
//   playing → the loop runs
//   aboard  → landed in a bay of your side's capital: the loop runs, the bay panel is open, the cursor free
//   route   → through a warp gate: the warp tunnel and the route screen's cards (sim frozen, cursor free)
//   takeoff → flying at your base: off it before the run starts, or in to it and off it on a visit (see sim/takeoff.js)
//   docked  → on a visit, down on the strip: the build map over the whole screen (see visitBase)
//   jump    → on the way to a sector, from the route screen or the dock, while it is made (see render/jump.js)
//   paused  → Esc, losing pointer lock, or leaving the window/tab
//   tuning  → the tuning panel is open (sim frozen, cursor free)
//   cityview→ the hangar's View city: the dock away, the camera round your base
//   summary → the run is over and banked; Continue goes to the hangar
import { Quaternion, Vector3 } from 'three';
import { randomSeed } from './core/rng.js';
import { inOneGo } from './core/steps.js';
import { createRenderer } from './render/renderer.js';
import { buildView, createView, warmSpace } from './render/view.js';
import { ON_STRIP, STRIP_VIEW, buildBase } from './render/base.js';
import { BASE_STATES, BASE_VIEWS } from './render/base/showing.js';
import { LEVEL } from './gen/baseplan.js';
import { ROMAN } from './ui/basemodel.js';
import { createCityView } from './ui/cityview.js';
import { CITY, SKY_ROUND, portRound } from './render/base/orbit.js';
import { createJump } from './render/jump.js';
import { UNSEEN_AT_A_TIME, warmUp, workOn } from './render/warmup.js';
import { burnerRoar } from './render/burners.js';
import { burnsAt } from './sim/spaceevents.js';
import { BREATH } from './sim/maelstromfight.js';
import { ROLE_STATS } from './sim/ai.js';
import { BURST } from './sim/ovarch.js';
import { BOOSTED, THICK, THIN } from './sim/prismfight.js';
import { createSim, simSteps } from './sim/world.js';
import { createTitleScene } from './render/titlescene.js';
import { CRUISER_OF } from './gen/cruiserplan.js';
import { AIRFIELD_BIOMES } from './gen/airfieldplan.js';
import { WALKERS } from './gen/walkerplan.js';
import { GAS } from './gen/terrain.js';
import { planLava } from './gen/places/lava.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS, nextBiome, nextEnvironment, seedFor } from './gen/scene.js';
import { TUNING_DEFAULTS, mergeTuning } from './sim/tuning.js';
import { unveiled } from './ui/mystery.js';
import { filling } from './sim/abilities.js';
import { GIVEN_SHIP, SHIPS, armedLoadout, buy, choosePerk, chooseShip, chooseSide, launchCarry, mergeLoadouts, mergeProgress, resetProgress, shipStats } from './sim/progress.js';
import { CONSUMABLE_IDS, MAX_LEVEL, MIN_LEVEL } from './sim/arsenal.js';
import { broodOf, togglePick } from './sim/brood.js';
import { broodQuote, buyBrood, buySeed } from './sim/broodshop.js';
import { buyOwn, fixCapital, foesOf, homeAfter, improveCapital, shipIn } from './sim/capitalstate.js';
import { underHour } from './sim/basespace.js';
import { BOSS_DRAW, advanceRun, atWarp, attackBeside, bossPool, createRun, crossLeg, endRun, foldLeg, heldToTell, leavingLoses, mergeSummary, onBase, restartSector, routeCards, runSoFar, sectorOptions } from './sim/run.js';
import { buyOffer, pay, spendable, warpShop } from './sim/warpshop.js';
import { bankVoyage, endOf, endsStory, giveShip, lastOfStory, storyWon, voyageAfter, voyageFor } from './sim/voyage.js';
import { boards } from './sim/voyageend.js';
import { createEndingPage } from './ui/endingpage.js';
import { forwardOf, rightOf, speedShare } from './sim/flight.js';
import { standsNow } from './sim/baseboth.js';
import { FIGHT_START } from './sim/basefight.js';
import { POD_TIME } from './sim/podtime.js';
import { HEAVY, TAUGHT, baseAct, brokenIn, sceneOf, thingAt, tookOff } from './sim/base.js';
import { begunAt, knownOf } from './sim/baseattack.js';
import { baseOf, hullQuote, mendAtBase, visitAct } from './sim/visit.js';
import { COMING, SPACE_OVER, createTakeoff, spaceOver } from './sim/takeoff.js';
import { CAPITAL_ARRIVAL } from './sim/capital.js';
import { CAPITALS, RAIDED, raidCapital } from './sim/capitalraid.js';
import { bayModel, fetchAboard, hurryAboard, mendAboard, orderAboard, pendingRefit, rearmAboard, refitAboard, repairAboard, swapAboard } from './sim/landing.js';
import { createMoveLog } from './input/handmoves.js';
import { createInput, controlsFromInput, handsOff } from './input/input.js';
import { keyText, mergeBindings, pressAction, setBindings } from './input/bindings.js';
import { CHEAT_CREDITS, DEBUG_KEYS, debugCommand } from './input/debugkeys.js';
import { createAimFrame } from './input/aimframe.js';
import { createDayClock } from './core/dayclock.js';
import { CRAFT_KINDS } from './sim/citytraffic.js';
import { FIXED_DT, FRAME_RATE, IDLE_RATE, createLoop, frameRateOf } from './platform/loop.js';
import { createStorage, defaultBacking } from './platform/storage.js';
import { AUTOSAVE_ID, AUTOSAVE_NAME, BACKUP_ID, BACKUP_NAME, buildSave, cleanName, readAll, slugify, worthSaving, writeAll } from './platform/savefmt.js';
import { sanitizeSave } from './platform/savemerge.js';
import { createSaveClient } from './platform/saveclient.js';
import { createArrivalEar, createJumpEar } from './audio/arrivals.js';
import { createAudio } from './audio/audio.js';
import { sectorSounds } from './audio/baked/users.js';
import { createConductor } from './audio/conductor.js';
import { soundGains, soundPurchase } from './audio/dock.js';
import { createHearing } from './audio/hearing.js';
import { createLowHull } from './audio/lowhull.js';
import { createSheathEar } from './audio/sheathear.js';
import { createGroaning, lineNear, windOn } from './audio/ambient.js';
import { createGhostEar } from './audio/ghostear.js';
import { createWalkerEar } from './audio/walkerear.js';
import { createDiverEar } from './audio/diverear.js';
import { createFortEar } from './audio/fortear.js';
import { createDevilfishEar } from './audio/devilfishear.js';
import { createGateEar } from './audio/gateear.js';
import { createPackEar } from './audio/packear.js';
import { createCommunionEar } from './audio/communionear.js';
import { createBargeEar } from './audio/bargeear.js';
import { createOrganEar } from './audio/organear.js';
import { createGangEar } from './audio/gangear.js';
import { createRoadEar } from './audio/roadear.js';
import { createTreadEar } from './audio/treadear.js';
import { createDiggerEar } from './audio/diggerear.js';
import { createStormEar } from './audio/stormear.js';
import { createSwarmEar } from './audio/swarmear.js';
import { tellSeconds } from './audio/tells.js';
import { SOUND_OF, yourSounds } from './audio/weapons.js';
import { VOLUME_KEY, mergeVolume, moved, normal, silent, toggled } from './audio/volume.js';
import { BOSS_NAMES, CAPITAL_NAMES, chargeState, createHud, enemyLock, entryLevel, ENTRY_SWAP, ENTRY_TIME, GENERATOR_BLINK, alarming, incomingMissiles } from './ui/hud.js';
import { arrivalMessage, heldMessage, yardMessage, hurtMessage, takeoffMessage, messageFor, slotMessage, swapMessage } from './ui/messages.js';
import { TWIST_IDS } from './sim/twists.js';
import { SIDES, SIDE_IDS } from './sim/sides.js';
import { ROGUE_HELD, alienWorld, bloomHeld, fillTerritory, rogueHeld } from './sim/territory.js';
import { ROGUE_BOSS } from './sim/roguecard.js';
import { SOLO, isSquadron } from './sim/sectormix.js';
import { BATTLE_MIX } from './sim/battleroute.js';
import { canRedraw, fitRelic, redraw } from './sim/storyrelics.js';
import { BEACON_MIX, LAST_BOSS_MIX, STANDOFF_MIX, STARWAKE_MIX, STARWAKE_SEED, WATCH_MIX, WOUND_MIX } from './sim/storycard.js';
import { darkAt } from './sim/starwakeending.js';
import { NEEDLE } from './sim/starwakewreck.js';
import { REMEMBERS, STAIR } from './sim/starwakejumpgreat.js';
import { OBJECTIVES } from './sim/objectives.js';
import { withCapital } from './sim/yourcapital.js';
import { castFor, lineFor, toggleMate } from './sim/campaign.js';
import { pastFor } from './sim/warpast.js';
import { buyMate, hiresFor, mateQuote, squadronFor } from './sim/squadron.js';
import { routeKey, routeMapView, sightingsAfter } from './ui/frontmapmodel.js';
import { createScreens } from './ui/screens.js';
import { createSettingsButton } from './ui/settingsbutton.js';
import { leavesSettings } from './ui/settings.js';
import { createTuningPanel } from './ui/tuning.js';
import { createDock } from './ui/dock.js';
import { createRouteScreen } from './ui/route.js';
import { BASE_CARD, defendCard, warningOf } from './ui/routemodel.js';
import { createBaseVisit } from './ui/basevisit.js';
import { createBay } from './ui/bay.js';
import { createFrameStats, probeText } from './ui/perf.js';
import { scoreText } from './ui/figures.js';
import { LANE_TIME } from './sim/broadside.js';

const AFAR = { least: 0.3 }; // a jump away, or what a boss or a capital does, is heard at least this loud however far
const TELL = { least: 0.5 }; // a creature's warning, at least this
const FULL = { least: 1 }; // at full however far, from its side: a big attack's warning, a capital breaking up or jumping away
const SPAWN_AHEAD = 150;
const RIDER_PREY = 60; // the gunboat Tab+E stages for its rider stands this far beyond it
const BOSS_AHEAD_DEBUG = 350, GATE_AHEAD_DEBUG = 1500; // the Gate is over a thousand across
const CAPITAL_AHEAD_DEBUG = 300; // the debug key's capital ship arrives this far ahead, broadside: too near to fit the view (look along it), its widest flank 100 off
const SHELLED = 1.6, _shell = new Vector3(); // a shell going in between two armies, by its size (wararound.js)
const PIECE_BLAST = 2; // the blast an engine or a gun goes with, less than any ship's own (audio.explosion)
const SUMMARY_DELAY = 2.5; // seconds from the ship's destruction to the run summary
const WING_SHOT = { level: 0.4 }; // a wingman's shot, and a drone's, beside your own
const OPEN_GUNS = 0.3; // how much further levelled your guns sound with a Switchblade's wings open
const POD_HEARD = Object.freeze({ falls: 'podFalls', lands: 'podLands', opens: 'podOpens', out: 'podOut' });
const LANDS = 5, CRASHES = 0.7; // how big a blast is heard as a dropship sets down over your base, and, of a wreck's size, as one falls to the ground
const LOCK_SHAKE = { time: 0.16, amount: 0.5 }; // s, and of a full shake: the view as those wings lock
const CREAK_EVERY = 0.13; // seconds between the creaks of a Grafter's tendril while it pulls
const SKY_UP = new Vector3(0, 1, 0);
const LEAD_RATE = 1.3; // rad/s: the view comes round this fast to the way a ship taking off flies by itself, or round something
const NUDGE = Object.freeze({ kept: 0.95, hand: 0.012 }); // how much of a turn of the aim still counts a step on, and the radians that are a hand on it, not a knock of the table
const CLOUD_SHAKE = 0.12; // of a full shake, in the thick of a cloud
const AIM_LEVEL_RATE = 1.5; // rad/s: on a surface the aim frame rolls back to a level horizon this fast
/** The tuning panel's key list: the debug keys, then the two bound keys it is handy to see there. */
const panelKeys = () => [...DEBUG_KEYS, [keyText('sound'), 'Sound on / off'], [keyText('tuning'), 'Open / close this panel']];

const led = new Vector3();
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
let frameRate = frameRateOf(storage.get('frameRate', null)); // '60' or 'display'
/** The frames a second to draw at: every refresh of the display when asked for, else 60, a screen that waits for you (`idle`) at half that. */
const rate = (idle = false) => (frameRate === 'display' ? Infinity : idle ? IDLE_RATE : FRAME_RATE);
const audio = createAudio(globalThis.AudioContext, { volume: mergeVolume(storage.get(VOLUME_KEY, null), storage.get('muted', true)) }); // 'muted': a save from before the sliders
const heard = createHearing(gfx.camera);
const hearJump = createJumpEar(audio), hearHull = createLowHull(audio), hearArrivals = createArrivalEar(), conduct = createConductor(audio), groans = createGroaning(), hearStorm = createStormEar(audio, heard), hearRoad = createRoadEar(audio, heard), hearPacks = createPackEar(audio, heard), hearTread = createTreadEar(audio, heard), hearDigger = createDiggerEar(audio, heard), hearGangs = createGangEar(audio, heard), hearCommunion = createCommunionEar(audio), hearOrgan = createOrganEar(audio, heard), hearBarge = createBargeEar(audio, heard), hearRay = createDevilfishEar(audio, heard), hearGate = createGateEar(audio, heard), hearFort = createFortEar(audio, heard), hearGhost = createGhostEar(audio, heard), hearSwarm = createSwarmEar(audio, heard), hearWalker = createWalkerEar(audio, heard), hearDiver = createDiverEar(audio, heard), hearSheath = createSheathEar(audio, heard, (id) => sim.cruisers.find((c) => c.id === id && c.design === 'sheath'));
/** The place an event's sound comes from: none for your own, which are here. */
const from = (ev, pos = ev.pos) => (ev.owner === 'player' ? undefined : heard(pos));
/** How far your weapon `id` is levelled, 0 (level 1) to 1 (level 5): what it sounds like. A shade more with a Switchblade's wings open, so its guns are lower and fuller there. */
function gunLevel(id) {
  const { primary, secondaries } = sim.player;
  const { level = MIN_LEVEL } = (primary.id === id ? primary : secondaries.find((s) => s.id === id)) ?? {};
  return (level - MIN_LEVEL) / (MAX_LEVEL - MIN_LEVEL) + OPEN_GUNS * (sim.player.wings?.t ?? 0);
}
const aim = createAimFrame(); // where the player tells the ship to fly; the camera follows it
const input = createInput(canvas, { tuning, aim, onOddMove: createMoveLog(storage) });
const hud = createHud(document.getElementById('hud'));
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
const jump = createJump(gfx, { calm: () => lessMotion.matches });

let sim = null;
let view = null;
let run = null; // the run being flown (or the last one, banked: `run.over`)
let way = []; // where on the war map each sector the run has flown was (see frontmapmodel.js routeMapView)
let sightings = {}; // in which of them the run last met each rival pilot (see frontmapmodel.js sightingsAfter)
let mode;
setMode('title');
let hadLock = false;
let wasBoosting = false;
let shook = 0; // seconds left of the shake as a Switchblade's wings lock
let creakedAt = 0; // when (sim.time) a Grafter's tendril last creaked
let fps = 60;
let probe = null; // the frame probe's state while it is on (debug key P)
let timers = []; // [{ at, fn }]: calls due at a sim time of the current sector
let passage = null; // sim seconds into a passage through a planet's atmosphere (see ENTRY_TIME), or null
let pauseOnArrival = false; // a pause asked for during a jump, which has nothing to pause: it holds as the sector is reached
let domeTaught = false; // the run has shown shieldedText, on your first hit on a shield dome
let wallTaught = false; // …and how to pass a wall of light, on your first hit on one

let takeoff = null; // the flight at your base under way, or null (see takeOff and comeIn)
/**
 * A visit to your base between two sectors (see visitBase), from the first till the next sector: `{ left }`, the sim of the
 * sector left, or null. Your base's own sim is on screen then, but the run is still in the warp out of that one: all that
 * reads or ends the run goes by it (`behind`).
 */
let visit = null;
const behind = () => visit?.left ?? sim;
let dealt = null; // what the warp's screen has up: { cards, more, attack, map } (see deal), kept for after a visit
let cairnTold = false; // the run has been told of the quick way in

/** The page mirrors the mode so CSS can hide the flight-only HUD on the other screens. */
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  document.body.toggleAttribute('data-ashore', takeoff !== null); // the run has not begun: none of its figures show
  input.active = m === 'playing' || m === 'takeoff'; // the mouse only turns the aim while flying
  audio.setPlace(placeNow());
}

/** Where you are round the fights, for the music (audio.js setPlace): told by setMode, and by each frame, as you may fall or shut the story's last page between two modes. */
function placeNow() {
  if (takeoff?.space && (mode === 'takeoff' || mode === 'jump' || mode === 'paused')) return 'launch'; // off your base till the first sector; the way in has no space over it
  if (mode === 'route') return endingPage.shown ? 'won' : 'jump'; // the star map hangs in the tunnel
  if (mode === 'jump' || (mode === 'docked' && defence)) return 'jump'; // and the build map before your base is defended
  if (mode === 'title') return 'title';
  if (mode === 'sides' || mode === 'hangar' || mode === 'cityview' || mode === 'docked') return 'hangar';
  return mode === 'summary' || ((mode === 'playing' || mode === 'paused') && !sim.player.alive) ? 'over' : null;
}

const setMusic = (of) => audio.setMusic(of.seed, of.plan.environment, lastOfStory(of)); // the music of a sector's sim

audio.wakenBy(globalThis);

const liveRun = () => run !== null && !run.over;

const saveClient = createSaveClient(globalThis, (u, o) => fetch(u, o), (u, body) => navigator.sendBeacon(u, new Blob([body], { type: 'text/plain' })));
let leaving = false; // a loaded save is about to reload the page: nothing may write over it

/** The game as it stands in storage, as a save named `name`. */
const currentSave = (name) => buildSave(name, readAll(backing, 'starwake'));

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

/**
 * Put `next` on screen in place of the current sim, in the view made for it (`made`), or one made now. The tuning object
 * is shared, so panel changes carry over. The last view goes only once the next is there: what both draw with is then
 * compiled once. `place`: where it stands, if not in its own sector (see showBackdrop). `other`: the view and sim of the other place of an attack, to be kept as `spare`, undrawn: you will be back where it was.
 */
function show(next, made = null, place = null, other = null) {
  dropCrossing();
  const last = view;
  dropTitle();
  sim = next;
  audio.expect(sectorSounds(...[sim, other?.sim].filter(Boolean))); // (one shown at once, or again after the other place of an attack)
  carried();
  timers = [];
  passage = null; // a new sector ends a passage; only the leg swap carries one on (see crossOver)
  aim.reset(sim.player.flight.quaternion);
  if (made) made.enter();
  else jump.stop(); // shown at once, whatever was under way
  view = made ?? createView(sim, gfx, place);
  dropSpare();
  if (other?.view !== last) last?.dispose();
  spare = other;
  if (!place) { wanted = null; base?.rest(); }
  wasBoosting = false;
  if (mode !== 'takeoff' && !visit) setMusic(sim);
}

let spare = null; // in an attack on your base fought in two places, the sim and the view of the one you are not in, the view for the GPU to keep what that is drawn with
const otherPlace = ({ sim, view }) => ({ sim, view });
function dropSpare() {
  spare?.view.dispose();
  spare = null;
}
let crossing = null; // the steps that make what is beyond a planet's air, under its clouds on the way there (see crossOver), or null
/** Give up a crossing under way: the view half made is made whole, to be freed. Before your base is shown anew. */
function dropCrossing() {
  const steps = crossing;
  crossing = null;
  if (steps) workOn(steps, 0, { hurry: true }).value.view.dispose();
}

const day = createDayClock(); // the hour at your base
let base = null; // your base, made once and kept (see render/base.js): at rest, off the GPU, in a run

const CROSS_MS = 13; // ms of a frame that the next leg of a planet sector, or the other place of an attack on your base, takes to make, nothing else being drawn but cloud
const BACKDROP_BY = 15000; // ms after the page opened the backdrop waits for the GPU no more, whatever it says of its programs
let opening = null; // the steps that make the backdrop behind the title, until it is there

/** The ship you fly, and its loadout as it is armed: the run's, or between runs the hangar's. */
const yourShip = () => {
  const id = liveRun() ? run.ship : progress.ship;
  return { ship: shipStats(progress, id), loadout: armedLoadout(progress, liveRun() ? run.loadouts[id] ?? null : flownLoadout(), id) };
};

/** Your ship on your base's strip. */
function shipAtBase() {
  const at = createSim({ seed: randomSeed(), tuning, ...yourShip() });
  at.player.flight.position.set(...ON_STRIP.position);
  at.player.flight.quaternion.setFromAxisAngle({ x: 0, y: 1, z: 0 }, ON_STRIP.yaw);
  return at;
}

let wanted = null; // how your base is to stand, while it is being stood so
/**
 * Your base stood as `state` has it a part of a frame at a time, and drawn once it is whole: what was just bought, or what is left to lay
 * of what moves there. Wanted while one is under way, it waits its turn: starting at once would finish the other in one go.
 */
function standAs(state) {
  const under = wanted;
  wanted = state;
  if (under) return;
  let of = state, steps = base.showing(of);
  const more = () => {
    if (workOn(steps, 4).done) {
      if (!wanted || of === wanted) {
        wanted = null;
        if (mode === 'hangar') frame(0, 1);
        else redrawIfStill();
        return;
      }
      of = wanted;
      steps = base.showing(of);
    }
    requestAnimationFrame(more);
  };
  requestAnimationFrame(more);
}
/** What waits to be stood there, there now. */
function stoodNow() {
  if (wanted) base.show(wanted);
  wanted = null;
}

/** Your ship there, behind the title and the hangar. */
function showBackdrop(state = withSat(sceneOf(progress.base))) {
  if (opening) raiseBackdrop(true);
  dropCrossing();
  base.show(state);
  base.settle(STRIP_VIEW.eye); // drawn once and left: the land you flew away from is made again now
  show(shipAtBase(), null, base);
  frame(0, 1); // places the camera so the screen sits over the base
  standAs(state); // what moves there is laid behind it
}

/** The first backdrop of the page, made in steps with the title up. */
function* makeBackdrop() {
  base = yield* buildBase(gfx, day);
  yield* base.showing(sceneOf(progress.base));
  const at = shipAtBase(), made = yield* buildView(at, gfx, base);
  yield* warmSpace(gfx);
  yield* warmUp(gfx, made);
  return { sim: at, view: made };
}

let titleScene = null; // behind the title in place of your strip, once the story is won (render/titlescene.js)

/** The Starwake out in the dark, in your side's paint, clear of the title's list of keys. */
function raiseTitle() {
  const { player } = createSim({ seed: 1, tuning, ship: shipStats(progress, GIVEN_SHIP), loadout: armedLoadout(progress, null, GIVEN_SHIP), bare: {} });
  titleScene = createTitleScene(player, gfx);
  drawTitle();
}
function drawTitle() {
  const box = (of) => document.querySelector(of).getBoundingClientRect();
  titleScene.draw({ right: box('#screen .keys').right, bottom: box('#screen-action').bottom });
}
function dropTitle() {
  titleScene?.dispose();
  titleScene = null;
}

/** Go on making it for a part of a frame, or (`hurry`) to the end; it comes into sight whole. */
function raiseBackdrop(hurry = false) {
  if (!opening) return;
  const step = workOn(opening, 10, { hurry });
  if (!step.done) {
    requestAnimationFrame((now) => raiseBackdrop(now > BACKDROP_BY));
    return;
  }
  opening = null;
  show(step.value.sim, step.value.view, base);
  if (mode === 'title' && storyWon(progress.voyage)) raiseTitle();
  else frame(0, 1);
  canvas.classList.add('shown');
}

/** The ship of `r`, a run, and its loadout armed from what you own. */
const runShip = (r) => ({ loadout: armedLoadout(progress, r.loadouts[r.ship] ?? null, r.ship), ship: shipStats(progress, r.ship) });

/**
 * The current sector of `r`, a run (its leg, in a planet sector), in the run's ship with the run's own loadout of it,
 * armed from what you own, carrying what the run carries (see sectorOptions); `biome` replaces the descent planet's
 * `walker` puts that great walker on it, and `airfield` an airfield (debug).
 */
const sectorSim = (r, options) => inOneGo(sectorSteps(r, options));

/** sectorSim in steps (see world.js simSteps). */
function* sectorSteps(r, { biome, walker, airfield } = {}) {
  const options = sectorOptions(r, { biome, walker, airfield });
  if (options.surface?.biome === 'lava') {
    const country = planLava(options.seed);
    yield* country.sheet.fill();
    options.surface = { ...options.surface, country };
  }
  if (r.place && r.leg !== 'surface') options.place = true;
  const own = runShip(r), { front } = options.sector;
  const made = yield* simSteps({ tuning, ...own, ...(r.both && { ship: { ...own.ship, side: r.side } }), ...options, sector: { ...options.sector, ...(front && { front: { ...front, first: !progress.fronts } }), communed: storage.get('communed', false) === true } }); // (who has been through Communion once is taken in sooner)
  return made.baseFight?.inSpace ? underHour(made, day.hour) : made;
}

/** Build the run's current sector and show it at once. */
function buildSector(options) {
  visit = null;
  show(sectorSim(run, options), null, onBase(run) ? base : null); // a fight restarted (debug) is over your base still
  noteFront();
  announceSector();
}

/** The first battle on the ground of a save says how one is won: once over one, it has been said. */
function noteFront() {
  if (progress.fronts || !sim.front || !sim.terrain) return;
  progress = { ...progress, fronts: true };
  saveProgress();
}

/** The next leg, or the other place of an attack on your base, made a part of a frame further, or (`hurry`) to the end: whole, you are in it, out of the clouds. */
function crossOver(hurry = false) {
  const { done, value: made } = workOn(crossing, CROSS_MS, { hurry });
  if (!done) return;
  crossing = null;
  run = made.run;
  show(made.sim, made.view, onBase(run) ? base : null, run.both ? { sim, view } : null);
  if (run.both) {
    hud.blinkTarget(null, 0, 0);
    hud.clear();
  } else {
    noteFront();
    announceSector();
  }
  passage = ENTRY_SWAP;
}

/** The HUD made ready for the sector just shown. The orbit leg arrives unannounced: its boss warning speaks for it. */
function announceSector() {
  hud.blinkTarget(null, 0, 0); // a blink is its sector's: ids and the clock start again in the next
  hud.clear();
  if (sim.terrain || run.leg !== 'orbit') hud.show(arrivalMessage(sim, Boolean(run.battle || run.capital)));
}

/**
 * The current sector of `r`, a run, made ready to be seen in steps while a jump is drawn (see jump.js). Its first step is
 * taken here: what opens with it (a raid's capital ship, a battle's fleets) is made ready with the rest. `known`: its
 * sim, made already, its music to come later. `beside`: the sim of an attack's other place, while this one is made. An attack on your base fought in two places has a view of the `other` with it, to be kept as `spare`: the first way over is then as smooth as the next.
 */
function* makeSector(r, { known = null, beside = null, atATime } = {}) {
  const next = known ?? (yield* sectorSteps(r));
  audio.expect(sectorSounds(...[next, beside].filter(Boolean))); // the jump covers their making
  if (!known && !r.both) setMusic(next); // from here, for the sound starts with the click
  yield;
  if (onBase(r)) {
    yield* base.showing({ ...(r.both && !r.fight ? standsNow(r.both) : sceneOf(r.both ? standsNow(r.both) : r.base)), sat: next.baseFight.satShown, fight: true }); // (the debug key's base is drawn as it is)
    yield* base.settling(FIGHT_START);
  }
  const made = yield* buildView(next, gfx, onBase(r) ? base : null, r.sheath);
  made.beforeStep();
  next.step(FIXED_DT, handsOff(next.player.flight));
  yield;
  yield* warmUp(gfx, made, atATime);
  const other = r.fight?.kind === 'both' && !r.both ? otherPlace(yield* makeSector(crossLeg(r, next, next.baseFight.inSpace ? 'surface' : 'space'), { beside: next })) : null;
  return { run: r, sim: next, view: made, other };
}

/**
 * Off to the current sector of `r` by a jump, out of the tunnel ('leave') or in and through it ('through'). Until it is
 * reached the run and the sim are still those of the sector left, so leaving the page banks that one, whole. `steps`: the
 * sector already being made.
 */
function jumpTo(r, from, steps = makeSector(r)) {
  const torn = from === 'leave' && r.leg === 'trap'; // a jump trap takes you out of the tunnel on the way (see snare.js)
  jumpOff(torn ? 'torn' : from, steps, arrive);
}

/** Into the tunnel, or on out of it, to what `steps` make, which `onArrive` puts on screen (see createJump). */
function jumpOff(from, steps, onArrive) {
  setMode('jump');
  pauseOnArrival = false;
  if (!input.locked) input.requestLock(); // now, while the click counts as the player's asking…
  audio.resume(); // …and a browser lets sound start
  jump.leave(from, steps, onArrive);
  loop.setPaused(false);
  loop.start();
}

/** The next sector is ready behind the light: it takes the screen, and is flown from here. How it comes into sight: see createJump. */
function arrive(made) {
  if (takeoff) {
    takeoff = null;
    progress = { ...progress, base: tookOff(progress.base) }; // the run has started
    saveProgress();
  }
  run = made.run;
  visit = null;
  show(made.sim, made.view, onBase(run) ? base : null, made.other);
  announceSector();
  const held = heldToTell(run, sim);
  if (held) hud.show(heldMessage(held));
  if (run.yardMended && !sim.snare) hud.show(yardMessage(run.yardMended));
  if (onBase(run)) passage = ENTRY_SWAP; // out of the clouds over your base
  if (pauseOnArrival) {
    setMode('playing'); // …for a moment, and not by play(), which would ask for the mouse the player has just let go of
    pause();
    return null;
  }
  play();
  if (sim.snare) audio.snared(sim.snare.side); // its lines bite, and its builder's klaxon
  if (sim.opening) return 'fade'; // a fleet battle opens on its own drop out of warp, and is heard doing it
  return onBase(run) || lessMotion.matches ? 'fade' : 'drop';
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

/** `cleared`: the wave was cleared in the same frame, so a kill of yours in it was its last. `arrivals`: that frame's, as they are heard (see createArrivalEar). */
function route(ev, cleared, arrivals) {
  if (ev.type !== 'domeHit' && ev.type !== 'wallHit') hud.show(messageFor(ev, sim)); // its words, in their homes (a dome's and a wall's once a run, below)
  switch (ev.type) {
    case 'shot':
      if ((ev.friendly && ev.arm !== 'cannon') || ev.owner === 'wing' || ev.owner === 'cover') audio.blaster(0, heard(ev.pos, WING_SHOT)); // an ally's, your fleet's, or your capital's turrets'
      else if (ev.weapon === 'skyslug') audio.guardSlug(heard(ev.pos));
      else if (ev.owner === 'enemy') audio.foe(ev.kind, heard(ev.pos));
      else if (ev.drone) { if (!ev.quiet) audio.blaster(0, heard(ev.pos, WING_SHOT)); } // of a pack, one drone is heard
      else if (ev.twin !== undefined) audio.twinShot(ev.twin);
      else if (ev.stolen) audio.stolenShot(ev.stolen === 'cannon');
      else if (ev.turret) audio.turretShot();
      else if (ev.weapon !== 'beamcarbine') audio[SOUND_OF[ev.weapon]](gunLevel(ev.weapon)); // the carbine's hum says it (see setCarbine)
      break;
    case 'arc': audio.arcLeap(heard(ev.from)); break;
    case 'ricochet': audio.ricochet(heard(ev.pos)); break;
    case 'hit':
      if (ev.targetId === sim.player.id && ev.plate) audio[ev.shot === 'rogueacid' ? 'dropOnPlate' : 'plateHit']();
      else if (ev.targetId === sim.player.id) audio[ev.shot === 'rogueacid' ? 'dropOnYou' : 'hitYou'](ev.shield); // drops come too fast for each to be heard
      else audio.hit(ev.shield ? 'shield' : ev.cls, ev.effect, heard(ev.pos));
      break;
    case 'explode':
      audio.cut(ev.id);
      if (ev.dark) break; // it only goes dark
      if (ev.wreck?.fall && ev.role === 'arsenal') audio.arsenalEnds(heard(ev.pos)); // its magazines, its back, its air
      else if (ev.role === 'greatgate' && ev.id >= 0) hearGate.ends(ev, sim); // it breaks open: no blast of a ship's
      else audio.explosion(ev.torn ? 1 : ev.size, heard(ev.pos)); // a gun torn off a big ship breaks away, no blast
      break;
    case 'kill': if (ev.by === 'player') audio.killed(cleared); break; // its knocks, under its blast
    case 'targetDown': audio.killed(false); break;
    case 'wingDown': case 'freighterLost': case 'convoyLost': case 'shuttleLost': case 'stationLost': case 'nestLost': audio.lost(); break;
    case 'consumableRefused': case 'abilityRefused': case 'bayRefused': audio.refused(); break;
    case 'allyLaunched': case 'allyDocked': audio.order(heard(ev.pos)); break; // out of its bay, or in
    case 'wreckGunWakes': audio.tell(ev.delay, heard(ev.pos)); break; // one of the dead ship's guns turns to someone
    case 'grazerRise': audio.tell(ev.delay, heard(ev.pos)); break; // a grazer pops up, its lamps lit
    case 'airfieldScramble': audio.airfieldScramble(heard(ev.pos)); break; // a planet's airfield sends up two groups at once
    case 'airfieldRun': audio.airfieldRun(heard(ev.pos)); break; // one of its fighters down the strip
    case 'airfieldBurst': audio.explosion(3 * ev.size, heard(ev.pos)); break; // a piece of it going
    case 'strikeCue': if (!ev.friendly && ev.mate === undefined) audio.strikeLine(ev.delay, heard(ev.pos, FULL)); break; // a striker's line, on you
    case 'strike': audio.strikeShot(heard(ev.pos)); break;
    case 'gunnerLamps': if (!ev.friendly && ev.mate === undefined) audio.gunnerLamps(ev.delay, heard(ev.pos)); break; // a gunner is about to open up on you
    case 'shutterFills': audio.shutterFills(ev.load, heard(ev.pos)); break; // a shutter is fuller, whoever filled it
    case 'shutterRuns': if (!ev.friendly) audio.shutterRuns(heard(ev.pos, ev.mate === undefined ? FULL : undefined)); break; // full, it comes at one of you
    case 'shutterOpens': if (!ev.friendly) audio.shutterOpens(ev.delay, heard(ev.pos, ev.mate === undefined ? FULL : undefined)); break;
    case 'throwBack': audio.shutterThrows(heard(ev.pos)); break;
    case 'wardenRises': audio.wardenRises(heard(ev.pos)); break; // a warden comes up off the ground
    case 'wardenLamps': audio.wardenLamps(ev.delay, heard(ev.pos)); break; // its lamps lit, its burst due
    case 'strikeMark': audio.tell(ev.delay, { level: 0.6 }); break; // your own mortars' mark
    case 'asteroidBreak': audio.explosion(Math.min(3, ev.radius / 8), heard(ev.pos)); break;
    case 'traffic': if (ev.what !== 'hit') audio.explosion(CRAFT_KINDS[ev.kind].halves ? 3 : 1, heard(ev.pos)); break; // a craft over a city: it breaks, it lands
    case 'playerHit': hud.hitFlash(ev.fromDir, gfx.camera); break;
    case 'boostRefill': hud.boostRefill(); break;
    case 'closeCall': if (ev.back > 0) hud.boostRefill(); audio.closeCall({ level: 1, near: 1, side: ev.side }); break;
    case 'callout': if (ev.hail) audio.hail(ev.side); break;
    case 'recording': audio.recording(); break;
    case 'shieldDown': audio.shieldDown(); break;
    case 'standDown': audio.explosion(ev.kind === 'wall' ? 4 : 6, heard(ev.pos)); break;
    case 'baseFell':
      timers = [];
      passage = null;
      finishRun();
      break;
    case 'playerDestroyed':
      timers = []; // nothing still waiting (the gate's message, a leg's swap) talks over the death
      passage = null;
      after(SUMMARY_DELAY, finishRun);
      break;
    case 'plateOff': audio.plateOff(); break;
    case 'pieceOff': audio.explosion(PIECE_BLAST, heard(ev.pos)); audio.hit('armoured', 'strong', heard(ev.pos)); break; // an engine or a gun shot off a ship
    case 'stripped': audio.explosion(Math.min(3, ev.radius / 8), heard(ev.pos)); break; // a wreck torn apart
    case 'spawn': case 'warpIn': case 'capitalIn': case 'cruiserIn': case 'bossFuse': { // ships coming in: all at once are heard as one
      const came = arrivals.get(ev);
      if (came && !ev.again) audio.arrival(came.kind, came.side, heard(came.pos, came));
      break;
    }
    case 'wingOut': case 'freighterSafe': case 'convoySafe': case 'courierJump': case 'pilotOut': case 'gangAway': audio.departure('ship', heard(ev.pos, AFAR)); break;
    case 'fleetOut': audio.departure('ship', heard(ev.pos)); break; // a beaten fleet goes ship by ship: those near you are enough
    case 'beaconLit': audio.departure('capital', heard(ev.pos, FULL)); break; // as deep as a capital's leaving, until it has a sound of its own
    case 'standoffWarn': if (ev.share >= 0.75) audio.stand(ev.side); break; // close to firing: its navy's alarm
    case 'standoffLost': audio.lost(); audio.tell(LANE_TIME, { level: 1 }); break; // the peace is gone, and two seconds till the shells
    case 'standoffWon': case 'guardFree': audio.mend(); break;
    case 'thornWind': audio.thornsLit(heard(ev.pos, TELL)); break; // the living hull on him lights to throw its thorns
    case 'starwakeCommunion': case 'starwakeHint': // Communion's: audio/communionear.js
      hearCommunion.told(ev);
      if (ev.what === 'many') storage.set('communed', true);
      break;
    case 'starwakeBoost': if (ev.on) audio.boost(true, heard(ev.pos, FULL)); break; // the Starwake you fight (starwakefight.js)
    case 'starwakeSpent': if (ev.spent) audio.boostBroken(heard(ev.pos, FULL)); break;
    case 'starwakeStops': audio.boostBroken(heard(ev.pos, FULL)); break;
    case 'starwakeArm': audio.armsGear(heard(ev.pos, FULL)); break;
    case 'starwakeWinds': case 'starwakeDash': audio.boostTell(ev.lasts, heard(ev.pos, FULL)); break;
    case 'starwakeGoes': audio.boost(true, heard(ev.pos, FULL)); break;
    case 'starwakeTurns': case 'starwakeJoins': audio.boostTell(ev.lasts, heard(ev.pos, FULL)); break; // the darts about you turn their points in; its stars are joined
    case 'starwakeAgain': // your violet self: a sound of its own
      if (ev.what === 'leaves') audio.phaseblink(); else if (ev.what === 'aims') audio.closeCall(); else if (ev.what === 'gathers') audio.overdrive(); else audio.uncloak();
      break;
    case 'starwakeFalters': audio.shieldTears(heard(ev.pos, FULL)); break;
    case 'starwakeBreath': audio.torpedoRun(heard(ev.pos, FULL)); break;
    case 'starwakeCasts': audio.mineArm(heard(ev.pos, FULL)); break;
    case 'starwakeWindow': case 'starwakeShell': hearRoad.told(ev); break; // a beaten boss fires through its constellation: audio/roadear.js
    case 'starwakeRuns': audio.beam(0, heard(ev.pos, FULL)); break;
    case 'starwakeLoose': audio.seeker(0, heard(ev.pos, FULL)); break;
    case 'starwakeWreck': // the breaking wreck's (starwakewreck.js): its thread, its wound, the jump it tears
      if (ev.what === 'sews') audio.boost(true, heard(ev.pos, FULL));
      else if (ev.what === 'tight') audio.boostTell(NEEDLE.shuts, heard(ev.pos, FULL));
      else if (ev.what === 'cut') audio.mineArm(heard(ev.pos, FULL));
      else if (ev.what === 'shut' || ev.what === 'tears') audio.torpedoRun(heard(ev.pos, FULL));
      else if (ev.what === 'mends') audio.armsGear(heard(ev.pos, FULL));
      else if (ev.what === 'sears') audio.hitYou(true);
      break;
    case 'starwakeJump': // inside the jump (starwakejump.js, starwakejumpgreat.js): the way in and out, the wall, and what it does with the road
      if (ev.what === 'in' || ev.what === 'out') audio.torpedoRun(heard(ev.pos, FULL));
      else if (ev.what === 'wall') audio.hitYou(true);
      else if (ev.what === 'line') audio.boostTell(REMEMBERS.warns, heard(ev.pos, FULL));
      else if (ev.what === 'shaft' || ev.what === 'tears') audio.beam(0, heard(ev.pos, FULL));
      else if (ev.what === 'begins' && ev.kind === 'stair') audio.boostTell(STAIR.sets, heard(ev.pos, FULL));
      else if (ev.what === 'volley' || (ev.what === 'begins' && ev.kind === 'round')) audio.seeker(0, heard(ev.pos, FULL));
      break;
    case 'starwakeRam': audio.hitYou(true); break;
    case 'starwakeLight': audio.uncloak(); break;
    case 'starwakeClamp': if (ev.what === 'reaches') audio.boostTell(ev.lasts, heard(ev.pos, FULL)); else if (ev.what === 'holds') audio.hitYou(true); break;
    case 'starwakeCloak': if (ev.on) audio.cloak(); else audio.uncloak(); break;
    case 'holdPost': audio.bowDraw(heard(ev.pos, FULL)); break; // his blades open to a star
    case 'capitalJumpOut': case 'crescentLeaves': audio.departure('capital', heard(ev.pos, FULL)); break;
    case 'landed': enterBay(); break;
    case 'launch': if (ev.forced) leaveBay(); break; // thrown out by the capital breaking up (see world.js flingOut)
    case 'orderRefunded': run = pay(run, -ev.amount); break; // ships that never left the bay (see bayorders.js)
    case 'repairDone': audio.mend(); break;
    case 'repairLost': case 'repairStopped': run = pay(run, -ev.amount); break; // work never done (see battlerepairs.js)
    case 'bayClear': leaveBay(); break; // its clock ran out (see landing.js BAY_TIME): launched as Launch does, a refit kept
    case 'capitalCrippled': audio.explosion(3, heard(ev.pos)); break;
    case 'finisherOpen': audio.stand(sim.capitals.find((c) => c.id === ev.id)?.side); break; // its core laid open
    case 'shellTorn': audio.explosion(2, heard(ev.pos)); break;
    case 'capitalRaid': if (ev.design === 'hiveark') audio.groan(CAPITAL_ARRIVAL); break; // the Hive-ark groans as it comes
    case 'rootExposed': audio.sacBurst(heard(ev.pos)); break;
    case 'rootBurned': case 'sacRegrown': audio.spray(0, heard(ev.pos, AFAR)); break;
    case 'broadside': { // its guns, from where it lies
      const cap = sim.capitals.find((c) => c.id === ev.id) ?? (sim.waveCruiser?.id === ev.id ? sim.waveCruiser : null);
      if (cap) audio.broadside(heard(cap.flight.position, FULL));
      break;
    }
    case 'decoysOut': case 'flaresOut': audio.swarm(0, heard(ev.pos)); break; // rockets leaving; flares' pops are flares'
    case 'broadsideHit': audio.broadsideHit(heard(ev.pos)); break;
    case 'coreExposed': case 'capitalDown': case 'capitalFinished': audio.section(heard(ev.pos, FULL)); break;
    case 'satSees': audio.armsGear(heard(ev.pos, FULL)); break; // their satellite's dish comes round to you…
    case 'satCalls': audio.siren(heard(ev.pos, FULL)); break; // …and it calls
    case 'satSilenced': case 'satPart': audio.explosion(4, heard(ev.pos, FULL)); break;
    case 'sheath': hearSheath.told(ev, sim.time); break; // the rogues' cruiser (sim/roguecruiser.js)
    case 'lampBurn': hearSheath.burns(ev); break; // its lamp burning a missile; a navy's cruiser's is silent
    case 'cruiserDown': if (ev.design === 'sheath') hearSheath.down(ev.id); // what it was warning of dies with it
      if (ev.design === 'crescent') audio.cut(`${ev.id}:beam`);
      if (ev.design === 'crescent' || ev.design === 'sheath' || ev.leads) audio.section(heard(ev.pos, FULL)); break; // the fleet battle's have no sound yet (their design's build 3)
    case 'cruiserOut': audio.cut(`${ev.id}:beam`); break; // jumped away with it burning
    case 'baseStruck': audio.section(heard(ev.pos, FULL)); break; // a cruiser's shot on Cairn, far below
    case 'cruiserAbove': // their cruiser over your base (sim/cruiserabove.js): it comes, its marker, its gun, the shot that lands; the marker shot down is heard as its kill
      if (ev.what === 'comes') audio.arrival('capital', sim.baseFight.by, heard(ev.pos, FULL));
      else if (ev.what === 'marks' && ev.at !== 'sat') audio.shellWarn(heard(ev.pos, TELL));
      else if (ev.what === 'aims') audio.tell(ev.time, heard(ev.pos, TELL));
      else if (ev.what === 'fires') audio.broadside(heard(ev.pos, TELL));
      else if (ev.what === 'lands' && !ev.dome) { audio.broadsideHit(heard(ev.pos, TELL)); audio.section(heard(ev.pos, TELL)); }
      break;
    case 'satBelow': // their satellite over the ground you are on (sim/satbelow.js), as that cruiser's
      if (ev.what === 'marks') audio.shellWarn(heard(ev.pos, TELL));
      else if (ev.what === 'fires') audio.broadside(heard(ev.pos, TELL));
      else if (ev.what === 'lands') { audio.broadsideHit(heard(ev.pos, TELL)); audio.section(heard(ev.pos, TELL)); }
      else if (ev.what === 'struck') audio.section(heard(ev.pos, FULL));
      break;
    case 'towerDown': audio.section(heard(ev.pos, FULL)); audio.lost(); break;
    case 'baseBlast': case 'capitalBlast': audio.explosion(Math.min(ev.size, 20), heard(ev.pos)); break; // ten of them: none turns the rest down (capitalBreaks does)
    case 'capitalBreak': audio.capitalBreaks(heard(ev.sections[0].position, FULL)); break; // she comes apart
    case 'shellStrike': audio.explosion(1.5); break; // a capital's shell, passing you: on you, so in the middle
    case 'bossWarning': audio.inbound(ev.side); break;
    case 'lastStand': audio.stand(ev.side); break;
    case 'bossSeal': audio.bossSeal(heard(sim.boss?.hidden ? gfx.camera.position : ev.pos, AFAR)); break; // its hull takes nothing for a while: the bar says SEALED and for how long. In the dark it is heard all round you
    case 'beamCharge': case 'gunsLaid': case 'railCharge': case 'railLock':
    case 'jawsOpen': case 'sawRev': // its jaws' tell; a buzzsaw's: its dash comes next
    case 'snipe': case 'flakWall': case 'smokeMark': case 'ramTell':
      if (ev.friendly || ev.mate) break; // your fleet's own Aegis taking aim is no warning of yours, nor a boss's attack on a wingman
      audio.tell(tellSeconds(ev, sim.enemies.find((e) => e.id === ev.id)), heard(ev.pos, FULL)); break;
    case 'bossShatter': audio.explosion(2, heard(ev.pos)); break;
    case 'lockingUp': audio.lockingUp(5, heard(ev.pos, AFAR)); break;
    case 'facets': audio.facets(heard(ev.pos, AFAR)); break; // the Prism's Splinter is about to fire…
    case 'crystals': audio.crystals(heard(ev.pos, AFAR)); break;
    case 'prismLance': { // …and a lance of its is laid, or loosed
      const { follow, hold } = ev.thick ? THICK : THIN;
      if (ev.fires) audio.glassShot(ev.thick, heard(ev.pos, TELL));
      else if (!ev.mate) audio.glassNote(follow + hold, ev.thick, heard(ev.pos, TELL));
      break;
    }
    case 'boost':
      if (ev.stage === 'glow') audio.boostTell(BOOSTED.follow + BOOSTED.hold, heard(ev.pos, FULL));
      else if (ev.stage === 'broken') audio.boostBroken(heard(ev.pos, TELL));
      else audio.glassShot(ev.stage === 'fired', heard(ev.pos, TELL)); // into the Guard, then on from it
      break;
    case 'debrisFling': audio.droneLaunch(heard(ev.pos, AFAR)); break; // a piece of its debris leaves its orbit
    case 'debrisBreak': case 'hulkCrush': audio.explosion(Math.min(3, ev.radius / 8), heard(ev.pos)); break;
    case 'spew': audio.flak(0, heard(ev.pos, AFAR)); break; // an Ironmaw's shrapnel
    case 'spewGather': if (!ev.mate) audio.furnaceRoar(ROLE_STATS.ironmaw.spew.tell, heard(ev.pos)); break; // its spit's tell
    case 'haul': audio.heatRoar(heard(ev.pos, AFAR)); break; // an Ironmaw's engines roar
    case 'bowOpen': audio.bowDraw(heard(ev.pos, FULL)); break; // an Ironmaw's bow parts
    case 'bladeSpin': audio.bladeShriek(heard(ev.pos, AFAR)); break;
    case 'bladeThrow': audio.bladeClack(heard(ev.pos, AFAR)); break;
    case 'gearJam': audio.hit('armoured', null, heard(ev.pos, { level: 0.6 })); break;
    case 'jawsSlam': audio.explosion(1, heard(ev.pos)); break;
    case 'scramble': case 'clutch': audio.droneLaunch(heard(ev.pos, AFAR)); break;
    case 'bayFlare': audio.siren(heard(ev.pos, FULL)); break;
    case 'birth': audio.explosion(0.4, heard(ev.pos)); break; // its sac bursts
    case 'acidVolley': audio.acidGulp(ev.name, heard(ev.pos, TELL)); break; // the Ovarch's, a gulp of its own for each shape
    case 'acidJets': audio.acidJets(heard(ev.pos, TELL)); break;
    case 'maelstrom': // its breath: the arms' gears, the orbs drawn in, its lines and its beams
      if (ev.what === 'draw') audio.orbsDrawn(BREATH.drawn, heard(ev.pos, TELL));
      else if (ev.what === 'volley') audio.beamLines(ev.wild, heard(ev.pos, TELL));
      else if (ev.what === 'beams') audio.beamsHum(heard(ev.pos, TELL));
      else audio.armsGear(heard(ev.pos, AFAR));
      break;
    case 'leechLatch': // a leech on another ship (a rival, a wingman) is no warning of yours
      if (ev.you) audio.hitYou(true);
      break;
    case 'leechShed': if (ev.you) audio.hitYou(false, { level: 0.6 }); break;
    case 'riderLatch': // on you, or on a wingman (lower): a rival's is no warning of yours
      if (ev.you) audio.hitYou(true);
      else if (ev.callsign) audio.hit('shield', null, { level: 0.6 });
      break;
    case 'riderShed': if (ev.you) audio.hitYou(false, { level: 0.6 }); break;
    case 'wakeClaim': audio.breach(0, heard(ev.pos)); break; // the Bloom claiming a wreck
    case 'wakeRise': audio.explosion(0.6, heard(ev.pos)); break;
    case 'cruiserCharge': case 'lampTurns': // a navy's cruiser at the head of a wave, on you: its breech opening, a lamp following
      if ((ev.leads || ev.errand || ev.type === 'lampTurns') && ev.mate === undefined) audio.tell(ev.time, heard(ev.pos, FULL));
      break;
    case 'shotSpoiled': if (ev.leads) audio.explosion(4, heard(ev.pos)); break;
    case 'crescentIn': if (!ev.again) audio.crescentCalls(heard(ev.pos, FULL)); break;
    case 'crescentTurns': audio.crescentTurns(heard(ev.pos, ev.mate === undefined && !ev.sat ? TELL : undefined)); break;
    case 'crescentWinds': audio.crescentWinds(heard(ev.pos, ev.mate === undefined && !ev.sat ? TELL : undefined)); break;
    case 'crescentFires': audio.crescentFires(heard(ev.pos, { ...TELL, of: `${ev.id}:beam` })); break;
    case 'crescentSpent': audio.cut(`${ev.id}:beam`); audio.crescentSpent(heard(ev.pos)); break; // (a horn lost ends its beam early)
    case 'broodStirs': audio.broodStirs(heard(ev.pos, TELL)); break;
    case 'broodOut': audio.broodOut(heard(ev.pos)); break;
    case 'digger': hearDigger.told(ev); break;
    case 'skyguard': if (ev.what === 'lights') audio.guardLights(heard(ev.pos)); break;
    case 'bulwarkMissile': audio.bulwarkMissile(heard(ev.pos)); break;
    case 'bulwarkHit': audio.bulwarkHit(heard(ev.at)); break;
    case 'bulwarkFlares': audio.bulwarkFlares(heard(ev.pos)); break;
    case 'thornsLit': audio.thornsLit(heard(ev.pos, ev.mate === undefined ? TELL : undefined)); break; // yours is heard from as far as it reaches
    case 'thornsThrown': audio.thornsThrown(heard(ev.pos)); break;
    case 'lineThrown': audio.lineThrown(heard(ev.pos)); break;
    case 'lineHeld': audio.lineHeld(heard(ev.pos)); break;
    case 'lineLost': audio.lineLost(heard(ev.pos, AFAR)); break;
    case 'cradleShut': audio.cradleShut(heard(ev.pos, TELL)); break; // the seconds you have to reach its gate
    case 'raiderOut': audio.raiderOut(heard(ev.pos, TELL)); break;
    case 'raiderClear': audio.raiderClear(heard(ev.pos)); break;
    case 'misfire': audio.hit('armoured', 'weak', { level: 0.3 }); break; // a rider on you jammed the shot: a dull clunk where it would have fired
    case 'tractorCue': if (ev.you) audio.tell(tellSeconds(ev), heard(ev.pos, FULL)); break; // a Tether aims its tractor at you
    case 'tractor': if (ev.you) audio.hitYou(true); break; // and takes hold (the HUD's warning says how to break it)
    case 'tractorBreak': if (ev.you) audio.hitYou(false, { level: 0.6 }); break;
    case 'shockRing': audio.explosion(0.25, heard(ev.pos, { level: 0.6 })); break;
    case 'mimicWake': audio.explosion(0.4, heard(ev.pos)); break;
    case 'sacTell': audio.sacTell(BURST.tell, heard(ev.pos, TELL)); break;
    case 'sacBurst': audio.sacBurst(heard(ev.pos, TELL)); break;
    case 'domeHit':
      audio.hit('shield', null, heard(ev.pos, { level: 0.5 }));
      if (ev.owner === 'player' && !domeTaught) { // once a run: the two ways through, and where its generator is
        domeTaught = true;
        const relays = ev.sources.filter((id) => sim.enemies.some((e) => e.id === id && e.relay)).length; // once a run
        hud.show(messageFor({ ...ev, generator: relays < ev.sources.length, relays }, sim));
        hud.blinkTarget(ev.sources, GENERATOR_BLINK, sim.time);
      }
      break;
    case 'wallHit':
      audio.hit('shield', null, heard(ev.pos, { level: ev.owner === 'player' ? 0.5 : 0.25 }));
      if (ev.owner === 'player' && !wallTaught) { wallTaught = true; hud.show(messageFor(ev, sim)); } // once a run: the ways past it
      break;
    case 'wallBreak': audio.shieldTears(heard(ev.pos)); break;
    case 'wallUp': audio.hit('shield', null, heard(ev.pos, { level: 0.6 })); break;
    case 'domeBreak': audio.explosion(1, heard(ev.pos)); break;
    case 'domeBack': audio.hit('shield', null, heard(ev.center)); break;
    case 'yardDown': audio.explosion(1.4, heard(ev.pos)); break; // its reactor, and its guns' power with it
    case 'domeDown': if (!ev.broken) audio.explosion(1.2, heard(ev.center)); break; // a broken one is already gone
    case 'objectiveDone': audio.gateChime(); break;
    case 'dropship': if (!ev.again) audio.dropship(); break;
    case 'pod': if (ev.what === 'sent' && ev.seat !== undefined && sim.baseFight?.inSpace) audio.podLetsGo(heard(ev.pos));
      if (POD_HEARD[ev.what]) audio[POD_HEARD[ev.what]](...(ev.what === 'falls' ? [POD_TIME.falls] : []), heard(ev.pos)); break; // the Bloom's, on your base
    case 'dropshipDown': case 'stalkerLand': audio.explosion(LANDS, heard(ev.pos, { level: 0.6 })); break;
    case 'landerShield': audio.shieldTears(heard(ev.pos)); break;
    case 'stalkerCrouch': audio.jetsTell(ev.seconds, heard(ev.pos, { ...TELL, of: ev.id })); break; // (shot down in it, it is heard no more: see 'explode')
    case 'stalkerJets': case 'stalkerLeap': audio.jetLeap(heard(ev.pos, TELL)); break;
    case 'legTorn': case 'landerTorn': case 'crawlerTorn': audio.explosion(2 * ev.size, heard(ev.pos)); break;
    case 'nestBurning': audio.sacTell(0.8, heard(ev.pos, TELL)); break;
    case 'groundLost': audio.lost(); break;
    case 'placeTaken': audio.horn(ev.by === sim.groundFight.yours); break; // one of two armies' five
    case 'warWave': if (ev.by === sim.groundFight.theirs) audio.waveEngines(); break;
    case 'gustTell': audio.gustTell(tellSeconds(ev)); break; // the wind, all round you
    case 'boltTell': audio.boltTell(tellSeconds(ev), heard(ev.pos)); break;
    case 'tooDeep': audio.tooDeep(); break;
    case 'geyserTell': case 'rockTell': audio.groundTell(tellSeconds(ev), heard(ev.pos)); break; // from where it will open or fall: none far off is a warning of yours
    case 'atmosphere':
      // Heat, shake and cloud, and under full cover the next leg: the surface going down, the orbit coming up.
      passage = 0;
      audio.heatRoar();
      after(ENTRY_SWAP, () => { // on the same clock as the passage, so it is under full cover
        crossing = sim.baseFight // …made a part of a frame at a time, all of it standing still until the clouds clear over it (see crossOver)
          ? makeSector(crossLeg(run, sim, ev.entering ? 'surface' : 'space'), { beside: sim, atATime: UNSEEN_AT_A_TIME }) // over your base in an attack fought above and below at once
          : makeSector(foldLeg(run, sim, ev.entering ? 'surface' : 'orbit'), { atATime: UNSEEN_AT_A_TIME });
      });
      break;
    case 'gateOpen': audio.gateChime(); break;
    case 'warp':
      if (sim.snare) leaveTrap();
      else enterRoute();
      break;
    case 'pickup': audio.pickup(ev.kind); break;
    case 'dronesMended': if (ev.first && !ev.foe) audio.mend(); break;
    case 'sheltered': audio.mend(); break;
    case 'veiled': if (ev.first) audio.cloak(); break; // each after it is seen: its sparks
    case 'falseOrder': audio.swarmOrders(); break; // the ticks of an order, sent by your ark
    case 'pulledBack': audio.phaseblink(); break; // the jump into the bay (see capitalown.js)
    case 'salvaged': audio.pickup('credits'); break;
    case 'supply': case 'postShield': audio.pickup('consumable'); break;
    case 'baseRise': case 'postLift': // one of an outpost's ships, far off
      if (ev.seen) audio.satAlert();
      if (!ev.there) audio.liftOff(heard(ev.pos));
      break;
    case 'yourSat': // your satellite over the fight (sim/satellite.js)
      if (ev.what === 'heard') audio[ev.of === 'broken' ? 'satFalls' : 'section'](heard(ev.pos, FULL)); // (over the ground, some seconds late)
      else if (ev.what === 'saw') audio.satAlert();
      else if (sim.baseFight.sat?.far && ['struck', 'broken'].includes(ev.what)) break;
      else if (ev.what === 'struck') audio.section(heard(ev.pos, FULL));
      else if (ev.what === 'broken') audio.satFalls(heard(ev.pos, FULL));
      else if (ev.what === 'mends') audio.jawsShut(heard(ev.pos));
      else if (ev.what === 'docked') audio.pickup('consumable');
      else if (ev.what === 'ready') audio.tell(1, heard(ev.pos, FULL));
      else if (ev.what === 'fires') audio.greatGun(heard(ev.from, FULL));
      break;
    case 'lock': audio.lockTone(); break;
    case 'paint': audio.paint(); break;
    case 'storm': hearStorm.told(ev, sim.boss?.phase ?? 1); break; // a Storm Fort's: audio/stormear.js
    case 'barge': hearBarge.told(ev); break; // a prison barge's: audio/bargeear.js
    case 'organ': // an Organ's: audio/organear.js
    case 'worksGuard': hearOrgan.told(ev, sim); break; // and the same guards' over a gas giant
    case 'greatgate': hearGate.told(ev, sim); break; // the Gate's: audio/gateear.js
    case 'ray': hearRay.told(ev); break; // a Devilfish's: audio/devilfishear.js
    case 'walker': hearWalker.told(ev); break; // a great walker's: audio/walkerear.js
    case 'diver': hearDiver.told(ev); break; // an ocean's diving warship's: audio/diverear.js
    case 'fort': hearFort.told(ev); break; // a sky fortress's: audio/fortear.js
    case 'ghost': hearGhost.told(ev); break; // a Ghost's: audio/ghostear.js
    case 'swarm': hearSwarm.told(ev); break; // the Swarm's: audio/swarmear.js
    case 'klaxon': audio.doorsOpen(heard(ev.pos)); break; // from the side that opens
    case 'frameBlow': audio.frameBlows(ev.full, heard(ev.pos)); break;
    case 'doorsJammed': audio.doorsJam(heard(ev.pos)); break;
    case 'rocketLane': if (!ev.mate) audio.tell(ev.tell, heard(ev.pos)); break; // ahead of the volley
    case 'missile': // one homing on you is warned of for its whole flight (hud.js)
      if (ev.quiet) break; // one of a rocket carrier's twelve
      if (ev.torpedo) { if (!ev.mate) audio.torpedoRun(heard(ev.pos)); }
      else if (ev.friendly) audio.seeker(0, heard(ev.pos, WING_SHOT)); // your fleet's
      else if (ev.owner === 'enemy') audio.foe('explosive', heard(ev.pos));
      else if (ev.stolen) audio.seeker(0, { level: 0.4 }); // a Grafter's stolen guns sound under its own
      else audio[SOUND_OF[ev.weapon]](ev.owner === 'player' ? gunLevel(ev.weapon) : 0, from(ev));
      break;
    case 'ordnanceHit': audio.explosion(ev.smoke ? 0.3 : 0.8, heard(ev.pos, { what: ev.smoke ? null : 'missile' })); break;
    case 'breach': audio.breach(ev.link, heard(ev.pos)); break;
    case 'flares': audio.flares(from(ev)); break; // another ship's, by how far off it is
    case 'flareOut': if (ev.soaked) audio.explosion(0.2, heard(ev.pos)); break;
    case 'destroyerRail': audio.destroyerWhine(ev.lasts, heard(ev.pos, FULL)); break; // its railgun's warning
    case 'destroyerSlug': audio.destroyerCrack(heard(ev.pos, FULL)); break;
    case 'destroyerCharge': audio.destroyerDrop(ev.lasts, heard(ev.pos, FULL)); break;
    case 'destroyerHush': audio.silence(heard(ev.pos)); break; // (where it is heard at all)
    case 'destroyerRing': audio.destroyerThump(heard(ev.pos, FULL)); break;
    case 'destroyerCradle': audio.tell(ev.lasts, heard(ev.pos, FULL)); break;
    case 'missileOpens': audio.destroyerPops(heard(ev.pos)); break;
    case 'destroyerHatches': audio[ev.attack === 'breach' ? 'destroyerNote' : 'destroyerKnocks'](ev.lasts, heard(ev.pos, FULL)); break;
    case 'missileLeaps': audio.destroyerTick(heard(ev.pos)); break;
    case 'destroyerDish': audio.destroyerHum(ev.lasts, heard(ev.pos, FULL)); break;
    case 'destroyerSnow': if (ev.on) audio.destroyerStatic(); break; // (and again in the frame, as long as it lasts)
    case 'destroyerRack': audio.tell(ev.lasts, heard(ev.pos)); break;
    case 'missileTurned': audio.foe('explosive', heard(ev.pos)); break;
    case 'beam': if (ev.stolen) audio.beam(0, { level: 0.4 }); else audio.beam(ev.owner === 'player' ? gunLevel('lance') : 0, from(ev, ev.from)); break;
    case 'tendril': audio.tendril(); break;
    case 'gunTaken': if (ev.place < 0) audio.gunEaten(); else audio.gunGrown(); break;
    case 'overcharged': audio.overcharged(); break;
    case 'rails': if (ev.what === 'rise') audio.railsRise(ev.delay, heard(ev.pos, { of: ev.id })); else audio.explosion(ev.radius / 15, heard(ev.pos)); break; // great rockets (blown up or shot down as they rise, they are heard no more: see 'explode')
    case 'greatRocket': audio.greatRocket(heard(ev.pos)); break;
    case 'warArc': // an arc gun
      if (ev.what === 'fills') audio.arcFills(ev.delay, heard(ev.pos, { of: ev.id })); else if (ev.what === 'strikes') audio.arcStrikes(heard(ev.pos)); else audio.arcDies(heard(ev.pos));
      break;
    case 'mortarFire': if (ev.turret) audio.turretShot(); else audio.mortar(ev.owner === 'player' ? gunLevel('siegemortar') : 0, from(ev)); break;
    case 'flakFire': if (ev.sap) audio.guardFlak(heard(ev.pos)); else audio.flak(ev.owner === 'player' ? gunLevel('flak') : 0, from(ev)); break;
    case 'smokeFire': audio.mortar(0, heard(ev.pos)); break;
    case 'podFire': audio.pod(ev.owner === 'player' ? gunLevel('sporepod') : 0, from(ev)); break;
    case 'intercept': case 'screenShot': audio.flak(0, heard(ev.from)); break;
    case 'flakMark': audio.shellWarn(heard(ev.pos)); break; // its ring is drawn as it is heard
    case 'spores': case 'sporeBurst': audio.spores(heard(ev.pos)); break;
    case 'ram': audio.explosion(0.5); break; // your ram prow strikes
    case 'barrierStop': audio.hit('shield', null, { level: 0.6 }); break;
    case 'refract': audio.refract(); break;
    case 'burst':
      if (ev.kind === 'nova') audio.nova(from(ev)); // a nova shield breaking
      else if (!ev.quiet) audio.explosion(ev.sap ? 0.3 : ev.radius / (ev.kind === 'smoke' ? 30 : 15), heard(ev.pos, { what: ev.great ? 'great' : ev.kind === 'rocket' ? 'missile' : null }));
      break;
    case 'twinBlast': audio.twinBlast(); break;
    case 'mineDrop': if (ev.owner !== 'enemy') audio.mineDrop(ev.owner === 'player' ? gunLevel('mines') : 0, from(ev)); break; // a minelayer's are seen, not heard
    case 'mineArm': case 'mineWake': audio.mineArm(heard(ev.pos)); break; // one after you is then warned of where a missile is, as MINE
    case 'emp': audio.emp(ev.owner === 'player' ? gunLevel('emp') : 0, from(ev)); break;
    case 'geyser': audio.explosion(0.7, heard(ev.pos)); break;
    case 'bolt': audio.boltStrike(heard(ev.pos)); break;
    case 'rockfall': case 'rockLand': audio.explosion(0.35, heard(ev.pos)); break; // boulders loosed and landing
    case 'wings': // a Switchblade's: folding, opening, and home
      if (ev.move === 'fold') audio.wingsFold();
      else if (ev.move === 'open') audio.wingsOpen();
      else {
        if (ev.open) audio.wingsLock();
        if (!lessMotion.matches) shook = LOCK_SHAKE.time;
      }
      break;
    case 'cloak': if (ev.on) audio.cloak(); else audio.uncloak(); break;
    case 'kitModule': // an elite's repair or overdrive starting, heard by how far off it is
      if (!ev.on) break;
      if (ev.item === 'repair') audio.repair(heard(ev.pos));
      else audio.overdrive(heard(ev.pos));
      break;
    case 'consumable':
      hud.consumableUsed(ev.id);
      if (ev.id === 'repairkit') audio.repair();
      else if (ev.id === 'overcharge') audio.overdrive();
      else audio.pickup(ev.id);
      break;
    case 'ability': // your side ability, its own sound as it starts
      if (ev.on) audio[ev.id]();
      break;
    case 'starfall': audio.starfallGo(); break; // your shots let go, all at once
    case 'module':
      if (!ev.on) break;
      if (ev.id === 'repair') audio.repair();
      else if (ev.id === 'overdrive') audio.overdrive();
      else if (ev.id === 'drone') audio.droneLaunch();
      break;
    default: break;
  }
}

/** What your town is heard to do: its sirens as an attack begins, loud wherever you are, and the rockets of its feast. */
const townSirens = () => audio.townSiren(heard(_shell.set(0, LEVEL, 0), FULL)), townRocket = ([x, y, z]) => audio.rocket(heard(_shell.set(x, y, z)));
/** …and the Garage's vehicles: one waking, and driving, its lift and the gate. */
const garageHeard = { wakes: (at, id) => audio.motorWakes(HEAVY.includes(id), heard(at)), rolls: (at, id) => audio.motorRolls(HEAVY.includes(id), heard(at)), lift: (at) => audio.garageLift(heard(at)), gate: (at) => audio.garageGate(heard(at)) };
/** `interval` is the uncapped seconds since the last frame drawn; frames drawn outside the loop have none. */
function frame(dt, alpha, interval = null) {
  const t0 = probe ? performance.now() : 0;
  if (dt > 0 && mode !== 'route') fps += (1 / dt - fps) * 0.08; // the route's own pace is not the flight's
  if (crossing && mode === 'playing') crossOver();
  jump.update(dt);
  day.pass(dt);
  hearJump(jump.phase, sim.opening !== null);
  if (mode === 'takeoff') makeAhead();
  const wash = takeoff ? takeoff.flown.wash : passage === null ? 0 : entryLevel(passage), rough = takeoff ? wash * CLOUD_SHAKE : wash;
  if (takeoff) takeoff.shut = wash === 1;
  shook = Math.max(0, shook - dt);
  const events = view.frame(dt, alpha, aim.quaternion, Math.max(rough, LOCK_SHAKE.amount * (shook / LOCK_SHAKE.time)), jump.look, input.fire || input.secondary || lessMotion.matches);
  if (mode === 'route') {
    routeScreen.update(dt);
    endingPage.update(dt);
  }
  const cleared = events.some((e) => e.type === 'waveClear'), arrivals = hearArrivals(events, sim);
  for (const ev of events) route(ev, cleared, arrivals);
  for (const { pos, size } of view.struck) audio.explosion(size * CRASHES, heard(pos)); // a wreck comes down on the ground
  view.struck.length = 0; // each heard once, though a frame draws no wreck
  base?.hear(townSirens, townRocket, garageHeard);
  if (view.shelled) {
    for (const { x, y, z, size } of view.shelled) audio.explosion(size * SHELLED, heard(_shell.set(x, y, z)));
    view.shelled.length = 0;
  }
  runTimers();
  const p = sim.player;
  const boosting = p.alive && p.flight.boosting;
  if (boosting !== wasBoosting) audio.boost(boosting);
  wasBoosting = boosting;
  const { cover } = jump.look; // the tunnel shuts your engines and the wind out with the sector
  audio.setEngine(p.alive ? speedShare(p.flight.velocity.length(), sim.playerParams) : 0, boosting, 1 - cover);
  audio.setChord(p.alive && sim.trail && cover < 0.5 ? speedShare(p.flight.velocity.length(), sim.playerParams) : null, boosting);
  audio.setWind(Math.max(windOn(sim), takeoff ? takeoff.flown.wind : 0) * (1 - cover));
  const line = lineNear(sim);
  audio.setGuns(line === null ? 0 : 1 - cover, line ?? 0);
  hearStorm.listen(sim);
  hearOrgan.listen(sim);
  hearCommunion.listen(sim);
  hearRoad.listen(sim);
  hearGangs.listen(sim);
  hearPacks(sim);
  hearTread.listen(view.trodden, sim);
  hearDigger.listen(sim);
  hearGhost.listen(sim);
  hearWalker.listen(sim);
  hearDiver.listen(sim);
  hearSheath.listen(sim);
  if (sim.snow) audio.destroyerStatic();
  hearGate.listen(sim);
  hearSwarm.listen(sim);
  if (groans(sim)) audio.hullGroan(heard(sim.deadShip.flight.position, FULL));
  audio.setBurner(sim.landing ? burnerRoar(sim, p.flight.position) : 0);
  audio.setFlare(mode === 'playing' && p.alive && burnsAt(sim.space, p.flight.position));
  conduct(events, sim);
  audio.setPlace(placeNow());
  const sec = p.alive ? p.secondaries[p.selected] : null;
  const charge = chargeState(sec);
  audio.setCharge(charge ? charge.charge + charge.over : 0, gunLevel('lance'));
  if (sim.rack.prey && Math.abs(sim.time - creakedAt) >= CREAK_EVERY) {
    audio.tendrilCreak(sim.rack.pull);
    creakedAt = sim.time;
  }
  audio.setSnare(mode === 'playing' && p.alive && sim.snare && !sim.gate ? sim.snare.whole : 0);
  audio.setCarbine(mode === 'playing' && p.alive && p.primary.id === 'beamcarbine' && p.primary.held && !filling(p) ? p.primary.ramp : null, gunLevel('beamcarbine'));
  if (sec?.phase === 'locking' && sec.lockTarget) audio.lockTick(sec.lockT / sec.stats.lockTime);
  const lock = p.alive && mode !== 'jump' ? enemyLock(sim) : null; // in the tunnel, what you left behind warns of nothing
  if (lock) audio.lockWarn(lock.progress);
  const incoming = mode !== 'jump' ? incomingMissiles(sim) : [];
  const [alarm] = alarming(incoming);
  if (alarm) audio.missileWarn(alarm.urgent);
  audio.sayWaiting();
  if (mode !== 'paused') hearHull(p, dt, mode === 'playing' && liveRun());
  hud.update(sim, view, gfx.camera, fps, dt, input, { lock, incoming });
  if (mode === 'aboard') {
    const model = bayModel(run, sim, progress);
    bay.update(model);
    if (dock.isOpen) dock.setClock(model.timeLeft);
  }
  hud.setEntry(wash, base?.cloud);
  if (sim.starwake && mode !== 'jump') hud.setJumpLight(Math.max(darkAt(sim.mission.beaten, sim.starwake.ending.goesOn), sim.starwake.dark), true); // you go aboard, and it ends, in the dark
  else hud.setJumpLight(jump.look.light, jump.look.calm);
  if (events.some((e) => e.type === 'starwakeOver')) { hud.setJumpLight(0, true); debugDuel(); } // a debug key's duel is over: its sector as it was
  if (endsStory(sim)) {
    if (events.some((e) => e.type === 'starwakeStops')) keepEnd();
    if (events.some((e) => e.type === 'starwakeAboard')) flyGiven();
  }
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
  if (!gfx.probeGpu(true)) hud.debug('GPU TIMING UNAVAILABLE IN THIS BROWSER');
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
  if (mode === 'route' || mode === 'jump' || mode === 'docked') return; // the sim waits in the warp while the route is chosen and the next sector made, and on your strip
  if (crossing) return;
  const t0 = probe ? performance.now() : 0;
  view.beforeStep();
  if (mode === 'takeoff') {
    stepTakeoff(dt);
    return;
  }
  if (sim.terrain) aim.level(SKY_UP, AIM_LEVEL_RATE, dt);
  if (sim.player.landing) aim.reset(sim.player.flight.quaternion); // the stick is the game's: the view looks where the ship does
  const controls = controlsFromInput(input, aim, sim.player, sim.playerParams, dt);
  if (controls.emptySlot !== null && sim.player.alive) hud.show(slotMessage(controls.emptySlot, sim.loadout, run.ship));
  sim.step(dt, controls);
  if (passage !== null && (passage += dt) >= ENTRY_TIME) passage = null;
  if (probe) probe.simMs += performance.now() - t0;
}

const loop = createLoop({ begin: input.frame, step, frame, rate: () => rate(mode === 'route' && !jump.moving) });

/** Let go of the controls: a lock or charge doesn't carry across a pause or the warp, so letting go of the button there fires nothing. */
function releaseControls() {
  input.fire = false;
  input.secondary = false;
  input.dropPresses();
  sim.cancelHolds();
}

function stopPlaying(hush = audio.suspend) {
  loop.setPaused(true);
  releaseControls();
  hush();
}

/** What ending the run now would lose, for the pause screen: this 'battle', your base's 'tower', or null. */
const losing = () => (leavingLoses(run, behind()) ? (run.fight ? 'tower' : 'battle') : null);

/** Pause, in flight or aboard (the bay panel, or the dock over it, closes under the pause screen; Resume opens the bay panel again). */
function pause() {
  if (mode === 'jump') pauseOnArrival = true;
  if (mode !== 'playing' && mode !== 'aboard' && mode !== 'takeoff') return;
  bay.close();
  if (dock.isOpen) dock.close();
  setMode('paused');
  stopPlaying(audio.pause);
  if (takeoff && !visit) screens.showPause(null);
  else screens.showPause(behind().seed, losing());
  if (document.pointerLockElement) document.exitPointerLock(); // Esc lets go of it itself; a rebound pause key does not
}

/** Whether the player is landed in a bay (aboard, whatever screen is over it); not a fleet battle's opening, which launches you itself. */
const landed = () => sim.player.landing?.phase === 'aboard' && !sim.opening;

/** Fly on: in flight with the mouse locked, or, landed, aboard with the bay panel open. */
function play() {
  const aboard = landed();
  setMode(aboard ? 'aboard' : takeoff ? 'takeoff' : 'playing');
  panel.close();
  screens.hide();
  audio.resume();
  if (aboard) bay.open(bayModel(run, sim, progress));
  else if (!input.locked) input.requestLock();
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
  audio.mend();
  bay.update(bayModel(run, sim, progress));
}

/** Rearm aboard: the run pays and records the restock it took from the stock; the sim refills and carries the restock (see landing.js rearmAboard). */
function rearmInBay() {
  const r = rearmAboard(run, sim, progress);
  if (!r.ok || !sim.rearm(r.consumables)) return;
  run = r.run;
  audio.arm();
  bay.update(bayModel(run, sim, progress));
}

/** The bay panel redrawn as the fight stands. */
const redrawBay = () => bay.update(bayModel(run, sim, progress));

/** Send order `id` out flying `way`, `who` the pilot hired: the run pays (when it banks) and the ships lift off (see landing.js orderAboard). */
function sendInBay(id, way, who) {
  const r = orderAboard(run, sim, progress, id, way, who);
  if (!r.ok) return;
  run = r.run;
  audio.order();
  redrawBay();
}

/** Have your capital's crews repair `id` of it: the run pays (when it banks) and they start (see landing.js mendAboard). */
function mendInBay(id) {
  const r = mendAboard(run, sim, progress, id);
  if (!r.ok) return;
  run = r.run;
  audio.mend();
  redrawBay();
}

/** Send the rescue shuttle for the pod of ship `id`: the run pays (when it banks) and it lifts off (see landing.js fetchAboard). */
function fetchInBay(id) {
  const r = fetchAboard(run, sim, progress, id);
  if (!r.ok) return;
  run = r.run;
  audio.order();
  redrawBay();
}

/** Call wingman `id` home, take it back, or call every hurt one (see world.js callHome): free. */
function callInBay(id) {
  sim.callHome(id);
  redrawBay();
}
function stayInBay(id) {
  sim.stayOut(id);
  redrawBay();
}
function callHurtInBay() {
  sim.callHurt();
  redrawBay();
}

/** Hurry the crews: the run pays (when it banks) and repairs aboard are quicker for this landing (see landing.js hurryAboard). */
function hurryInBay() {
  const r = hurryAboard(run, sim, progress);
  if (!r.ok || !sim.hurryCrews()) return;
  run = r.run;
  audio.mend();
  redrawBay();
}

/** The save as the dock shows it mid-run: with your base as the run has it. */
const asRun = () => ({ ...progress, base: baseOf(run, progress) });

/** Aboard, the bay panel's Loadout: the dock's Loadout tab for the run's ship, over the view out of the bay, the fight going on. */
function openBayLoadout() {
  dock.open({ progress: asRun(), loadouts: run.loadouts, ship: run.ship, midRun: true, aboard: true, maw: Boolean(sim.player.landing?.cap.plan.maw), tab: 'loadout', carrying: sim.player.consumables, run: runSoFar(run, sim) });
  bay.close(); // after the dock opens, so a failed open leaves the bay panel up, not the ship stranded
}

/** From the dock aboard, back to the bay panel. */
function backToBay() {
  dock.close();
  bay.open(bayModel(run, sim, progress));
}

/** The sounds of what your ship now carries, asked for before it is fired. */
function carried() {
  audio.carry(yourSounds(sim.loadout));
}

/**
 * A refit aboard, free and at once: the run's own loadout of its ship becomes `picked` and the sim re-arms (see
 * landing.js refitAboard and world.js refit). Saved loadouts are untouched. Whether it was made (only aboard).
 */
function refit(picked) {
  const r = refitAboard(run, sim, progress, picked);
  if (!sim.refit(r.loadout, r.consumables)) return false;
  run = r.run;
  carried();
  return true;
}

/** A pick in the dock aboard (from the bay panel's Loadout, or the pause screen's while landed): a refit, the dock redrawn. */
function refitInBay(picked) {
  if (refit(picked)) dock.refresh(asRun(), run.loadouts, sim.player.consumables);
}

/** Change ship aboard: the run pays and flies ship `id` from here (see landing.js swapAboard and world.js changeShip). */
function swapInBay(id) {
  const r = swapAboard(run, sim, progress, id);
  if (!r.ok || !sim.changeShip(r.ship, r.loadout, r.consumables)) return;
  run = r.run;
  carried();
  hud.show(swapMessage(id));
  audio.shipBought();
  bay.update(bayModel(run, sim, progress));
}

/** The story has ended (voyageend.js): it is saved at once, with the ship, whatever comes of the run. */
function keepEnd() {
  progress = { ...progress, voyage: bankVoyage(progress.voyage, voyageAfter(run, sim)) };
  saveProgress();
}

/** Aboard the Starwake: the run flies it from here as you own it, and the picks it comes with are kept as its own. */
function flyGiven() {
  const r = boards(run, sim, progress);
  if (!r) return;
  run = r.run;
  sim.armGiven(r.ship, r.loadout, r.consumables);
  carried();
  loadouts = { ...loadouts, [run.ship]: loadouts[run.ship] ?? run.loadouts[run.ship] };
  saveLoadouts();
}

/** Into the dock between runs, on `tab`; a save with no side yet chooses one first (see sides.js). */
function openHangar(tab = 'shop') {
  if (!progress.side) {
    setMode('sides');
    screens.showSides(progress);
    return;
  }
  if (titleScene) showBackdrop(); // your strip again, behind the hangar
  setMode('hangar');
  screens.hide();
  dock.open({ progress, loadouts, midRun: false, tab });
}

/** From the run-over screen into the dock on `tab`: the run is seen, and not shown again. */
function leaveRunOver(tab) {
  storage.set('lastRun', null);
  setMode('hangar');
  showBackdrop();
  openHangar(tab);
}

/** Fly for side `id` (free; the standing of the side you leave stays), saved at once, the backdrop's ship repainted. */
function takeSide(id) {
  progress = chooseSide(progress, id);
  saveProgress();
  showBackdrop();
}

/**
 * Launch a run, carrying what the loadout chose of what you hold (the stock settles when the run banks), with the
 * war's line as it stands from your side's view (null when your side is not at war), fixed for the run, and your
 * squadron as your rank flies it (squadron.js squadronFor) and who may be hired beside it (hiresFor), fixed for the run too, and your capital as it was left.
 */
function launch() {
  dock.close();
  const { campaign } = progress.war, { perks } = shipStats(progress);
  const next = createRun(randomSeed(), launchCarry(progress, flownLoadout()), progress.ship, progress.side, loadouts, lineFor(campaign, progress.side), castFor(campaign, progress.side), squadronFor(campaign, progress.side, perks), progress.heard, pastFor(progress.war, progress.side, perks.squadSlots),
    progress.side === 'bloom' ? { members: broodOf(progress), slots: perks.squadSlots } : null, hiresFor(campaign, progress.side, perks), shipIn(progress.capitals, progress.side), voyageFor(progress), progress.base, foesOf(progress), progress.sheath);
  way = [];
  sightings = {};
  domeTaught = wallTaught = false;
  cairnTold = false;
  takeOff(next);
}

/**
 * The start of `next`, a run just made: your ship flies off the strip it stands on, over your base for as long as you like, and
 * out into space (sim/takeoff.js). Until its first sector takes the screen (arrive) the run is not begun: `run` is still the
 * last one, banked, so leaving the page or turning back loses nothing. With no `next`, off it from a visit: what follows is the
 * warp's screen again (backToRoute).
 */
function takeOff(next) {
  if (opening) raiseBackdrop(true);
  stoodNow(); // what is solid is what was bought
  const { player, playerParams } = sim;
  takeoff = {
    next, solids: null, over: null, // over: space over the base, ready to be flown in
    shut: false, // whether the frame on screen is nothing but cloud
    first: next && sectorSim(next), space: spaceSim(), // the first sector's sim and that space's: each takes a moment, spent while nothing moves yet
    making: 'solids', steps: base.solids(), // what is being made: what stands on the base, then 'space', then the first 'sector'
    flown: createTakeoff({ flight: player.flight, params: playerParams, solids: () => takeoff.solids }),
    aimed: player.flight.quaternion.clone(), nudged: 0, // the aim as it was left; how far a hand has turned it of late
    taught: progress.base.starts < TAUGHT,
  };
  view.fly(lessMotion.matches);
  aim.reset(player.flight.quaternion);
  hud.clear();
  setMode('takeoff');
  audio.resume();
  audio.engineStart();
  if (!input.locked) input.requestLock();
  teach('strip');
  const broken = brokenIn(progress.base);
  if (broken && next) hud.show(hurtMessage(broken));
  loop.setPaused(false);
  loop.start();
}

/** What the comms say of this part of the take-off, in a pilot's first ones. */
const teach = (part) => { if (takeoff.taught) hud.show(takeoffMessage(part)); };

const makeNext = (making, steps) => Object.assign(takeoff, { making, steps });

/** A few ms of a frame of the take-off on what comes next, never more than one view beside the one on screen. */
function makeAhead() {
  const { flown: { phase, late }, making, steps } = takeoff;
  if (!steps) return;
  const step = workOn(steps, phase === 'dash' || phase === 'cloud' ? 8 : 3, { hurry: late, last: takeoff.shut }); // in the cloud nothing is seen to stop
  if (!step.done) return;
  makeNext(null, null);
  if (making === 'space') takeoff.over = step.value;
  else {
    takeoff.solids = step.value;
    view.mind(step.value);
    if (takeoff.space && phase !== 'strip') makeNext('space', makeSpace(takeoff.space)); // not before: from the strip you may yet go straight to the first sector
  }
}

/** Space over your base, with nobody about: its sim, and that made ready to be seen in steps, as a sector is. */
const spaceSim = () => createSim({ seed: SPACE_OVER, tuning, ...yourShip(), bare: { rocks: [] } });
function* makeSpace(over) {
  const made = yield* buildView(spaceOver(over, day.hour, base.state.sat), gfx);
  yield* warmUp(gfx, made);
  return { sim: over, view: made };
}

/** One step of the flight at your base under your hand, or by itself. */
function stepTakeoff(dt) {
  const { flown, aimed } = takeoff;
  let turned = aim.quaternion.angleTo(aimed); // by the mouse, since the last step
  if (['air', 'cloud', 'coming'].includes(flown.phase)) aim.level(SKY_UP, AIM_LEVEL_RATE, dt);
  aimed.copy(aim.quaternion);
  const controls = controlsFromInput(input, aim, sim.player, sim.playerParams, dt);
  turned += aim.quaternion.angleTo(aimed); // by the cursor and the keys
  takeoff.nudged = takeoff.nudged * NUDGE.kept + turned;
  for (const { type } of flown.step(dt, controls, controls.brake || takeoff.nudged > NUDGE.hand)) TAKEOFF_EVENTS[type]();
  if (mode !== 'takeoff') return;
  if (flown.overcast && takeoff.over) enterSpace();
  const { lead } = flown;
  if (flown.swung) aim.reset(sim.player.flight.quaternion);
  else if (lead) aim.leash(lead, Math.max(0, aim.forward(led).angleTo(lead) - LEAD_RATE * dt)); // the view comes round to where the ship is going
  aimed.copy(aim.quaternion);
  jump.gather(flown.gathered);
}

const makeFirst = () => (takeoff.next ? makeNext('sector', makeSector(takeoff.next, { known: takeoff.first })) : makeNext(null, null));

const TAKEOFF_EVENTS = {
  dash: makeFirst, // Boost held on the strip: straight to the first sector, or back to the warp
  rush: () => view.land(),
  glide: () => view.land(),
  landed: dockAtBase,
  lift() {
    audio.liftOff();
    teach('air');
    if (!takeoff.steps) makeNext('space', makeSpace(takeoff.space));
  },
  cloud: () => audio.intoCloud(),
  away: () => (takeoff.next ? startRun() : backToRoute()),
};

/** The cloud leaves you in space, over the planet. */
function enterSpace() {
  const { sim: over, view: made } = takeoff.over;
  takeoff.over = null;
  show(over, made);
  takeoff.flown.rise(over.player.flight, over.satOver?.solid);
  makeFirst();
  teach('space');
}

/** Away to the first sector: what is made of it goes on being made in the tunnel. */
function startRun() {
  if (takeoff.making !== 'sector') scrapAhead();
  const { next, first, steps } = takeoff;
  setMusic(first);
  view.setWarp();
  jumpTo(next, 'through', steps ?? makeSector(next, { known: first }));
}

/** Give up what is being made: a view half made is made whole, to be freed. */
function scrapAhead(of = takeoff) {
  const { steps, making, over } = of;
  if (making === 'space' || making === 'sector') workOn(steps, 0, { hurry: true }).value.view.dispose();
  over?.view.dispose();
  Object.assign(of, { steps: null, making: null, over: null });
}

/** Back to the hangar from the pause screen, with the run not begun. */
function turnBack() {
  scrapAhead();
  takeoff = null;
  jump.stop();
  setMode('hangar');
  audio.finish();
  showBackdrop();
  openHangar();
}

/**
 * Bank the run (once: a banked run gives no second result) and show its summary. The summary is saved until
 * Continue, so a run banked by leaving the page shows it on the next visit.
 */
function finishRun() {
  const r = liveRun() && !leaving ? endRun(run, behind(), progress) : null;
  if (!r) return;
  run = r.run;
  progress = r.progress;
  saveProgress();
  storage.set('lastRun', r.summary);
  autosave();
  const flown = ['playing', 'paused', 'aboard', 'route', 'jump', 'takeoff', 'docked'].includes(mode);
  jump.drop((made) => { made.view.dispose(); made.other?.dispose(); }); // pagehide can come during a jump: the sector it was off to is never reached
  routeScreen.hide(); // …and on the route screen
  endingPage.hide(); // …and on the story's last page before it
  if (takeoff) setTimeout(scrapAhead, 0, takeoff); // …and over your base on a visit
  takeoff = visit = defence = null;
  visitScreen.hide();
  panel.close(); // pagehide can come with the tuning panel or the dock open
  dock.close();
  bay.close();
  setMode('summary');
  if (flown) stopPlaying(audio.finish); // the mode has told the music that the run is over: it is heard out
  screens.showSummary(r.summary);
  soundGains(audio, r.summary);
  if (document.pointerLockElement) document.exitPointerLock();
}

/**
 * Through the gate: the warp tunnel round the ship and the next sector's cards over it. The mode changes before the
 * mouse is let go, so losing the lock pauses nothing. `more`: cards beside those dealt (warpToRoute).
 */
function enterRoute(more = []) {
  const left = behind(), ends = endsStory(left);
  if (ends) endingPage.show(endOf(run.side), showRoute); // before the mode, which tells the music where you are
  setMode('route');
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  view.setWarp();
  jump.enter();
  run = atWarp(run, left);
  sightings = sightingsAfter(sightings, run.war.met ?? {}, left.pilotLog ?? {}, Math.max(1, way.length)); // met in the sector just flown, the last of the way (the first is not on it yet)
  deal(left, more);
  if (!ends) showRoute();
}

/** The next sector's cards as the run has them, `more` beside them, and what else is offered at the warp out of `left`. */
function deal(left, more) {
  const cards = routeCards(run, left.ship.perks, left.pilotLog, homeAfter(run.home, run.battle, left), voyageAfter(run, left));
  dealt = { cards: [...cards, ...more], more, attack: attackBeside(run, cards), map: routeMapView(progress, run, left, sightings, way) };
}

/** The gate key's one use: other cards in place of these. */
function redrawRoute() {
  if (!canRedraw(run)) return;
  run = redraw(run, dealt.cards);
  deal(behind(), dealt.more);
  audio.fit();
  showRoute(true);
}

/** What was dealt at this warp on screen, `again` after a visit. */
function showRoute(again = false) {
  const sector = run.sector + 1, yours = baseOf(run, progress), card = dealt.attack ? defendCard(dealt.attack, yours) : BASE_CARD;
  routeScreen.show(dealt.cards, card, warningOf({ card, base: yours, run, sector }), sector, warpShop(run, behind(), progress), dealt.map, run.ship, again, canRedraw(run));
}

let defence = null; // the attack you are about to meet, `{ card, flown }` (see takeRoute), while the build map is up before it

/** Your base under attack is chosen: its build map first, over the tunnel, with what is known of who comes. Go flies there; Esc leads back to the choices, what was bought kept. */
function readyBase(card, flown) {
  defence = { card, flown };
  routeScreen.hide();
  setMode('docked');
  loop.setPaused(true);
  showVisit();
}

/** From that map to the fight, begun at `first` where it is fought in both places, or back to the choices. */
function goDefend(first) {
  const { card, flown } = defence;
  defence = null;
  visitScreen.hide();
  takeRoute(card.fight.kind === 'both' ? begunAt(card, first) : card, flown);
}
function backToChoices() {
  defence = null;
  visitScreen.hide();
  setMode('route');
  loop.setPaused(false);
  showRoute(true);
}

/**
 * To your base from the warp's screen (the home-planet design's §3): on through the tunnel, down on its strip, the build map paid
 * from the run's wallet, and off again to the same cards and shop. It is no sector, and the run knows of it only what was
 * bought (sim/visit.js).
 */
function visitBase() {
  releaseControls();
  routeScreen.hide();
  visit ??= { left: behind() };
  jumpOff('visit', makeVisit(), comeIn);
}

/** Your base as the run has it, your ship out before its strip, made ready to be seen in steps. */
function* makeVisit() {
  yield* base.showing(withSat(sceneOf(baseOf(run, progress))));
  yield* base.settling(COMING.from);
  const at = shipAtBase(), { flight, radius } = at.player;
  const flown = createTakeoff({ flight, params: at.playerParams, solids: () => takeoff.solids, coming: radius });
  const made = yield* buildView(at, gfx, base);
  made.fly(true);
  yield* warmUp(gfx, made);
  return { sim: at, view: made, flown };
}

/** Your base is ready behind the light: the way in to its strip is flown from here. */
function comeIn({ sim: at, view: made, flown }) {
  show(at, made, base);
  takeoff = { next: null, first: null, space: null, solids: null, over: null, shut: false, making: 'solids', steps: base.solids(), flown, aimed: at.player.flight.quaternion.clone(), nudged: 0, taught: !cairnTold };
  hud.clear();
  teach('coming');
  cairnTold = true;
  if (pauseOnArrival) {
    setMode('takeoff');
    pause();
    return null;
  }
  play();
  return lessMotion.matches ? 'fade' : 'drop';
}

/** Down on the strip: the build map, and nothing behind it moves. */
function dockAtBase() {
  scrapAhead();
  takeoff = null;
  setMode('docked');
  releaseControls();
  loop.setPaused(true);
  audio.setEngine(0, false);
  audio.setChord(null);
  audio.setWind(0);
  audio.setGuns(0, 0);
  hud.clear();
  if (document.pointerLockElement) document.exitPointerLock();
  showVisit();
}

/** The build map as the run has the base and the wallet. */
const showVisit = () => visitScreen.show({ ...progress, base: baseOf(run, progress), credits: spendable(run, behind(), progress) }, hullQuote(run, behind(), progress), defence && knownOf(baseOf(run, progress), defence.card.fight));

/** One act at your base on a visit: the run pays (when it banks). */
function actAtBase(act) {
  const left = behind(), r = act.do === 'mend' ? mendAtBase(run, left, progress) : visitAct(run, left, progress, act);
  if (!r.ok) return;
  run = r.run;
  if (act.do === 'mend') {
    left.player.dmg.hull = r.hull;
    audio.mend();
  } else {
    soundAct(act, run.base);
    if (visit) standAs(withSat(sceneOf(run.base))); // what was built stands there as you take off
  }
  showVisit();
}

/** Off the strip again: flown as at a run's start. */
function leaveBase() {
  visitScreen.hide();
  takeOff(null);
}

/** Away from your base: the tunnel, and the same cards and shop as before the visit. */
function backToRoute() {
  scrapAhead();
  takeoff = null;
  setMode('route');
  releaseControls();
  if (document.pointerLockElement) document.exitPointerLock();
  view.setWarp();
  jump.enter();
  showRoute(true);
}

/** What an act on your base sounds like, `base` as it leaves it. */
function soundAct(act, after) {
  if (act.do === 'fix' || act.do === 'fixAll') audio.mend();
  else if (act.do === 'buy') audio.buy();
  else if (act.do === 'improve') audio.levelUp(thingAt(after, act.at).level + 3); // as a capital's part
  else audio.fit();
}

/**
 * Buy one in the warp shop: the run pays (when it banks) and the carry gains it at once. The run is not yet advanced
 * and the sim is frozen in the warp, so the carry goes on the sim's player, where advanceRun and endRun read it.
 */
function buyInWarp(id) {
  const left = behind(), r = buyOffer(run, left, progress, id);
  if (!r.ok) return;
  run = r.run;
  left.player.consumables = r.consumables;
  audio.buy();
  routeScreen.setShop(warpShop(run, left, progress));
}

/** Out through the Snare's gate: straight on through the tunnel to the sector picked, with no route to choose and no shop. */
function leaveTrap() {
  releaseControls();
  view.setWarp();
  jumpTo(foldLeg(run, sim, 'space'), 'through');
}

/** A card is chosen: the run goes the way it names, `flown` the way with its sector on it. */
function takeRoute(card, flown) {
  way = flown;
  routeScreen.hide();
  jumpTo(advanceRun(run, behind(), card), 'leave');
}

function openTuning() {
  if ((mode !== 'playing' && mode !== 'paused') || takeoff) return; // it tunes a run
  setMode('tuning');
  stopPlaying();
  screens.hide();
  panel.open();
  if (document.pointerLockElement) document.exitPointerLock();
}

/** The window has the focus (`on`) or not: what moves on a screen that waits for you stands still while you are elsewhere. */
function setWatched(on) {
  if (mode === 'route' || mode === 'jump') loop.setPaused(!on || screens.inSettings);
  if (mode === 'jump') audio[on ? 'resume' : 'suspend'](); // the pause that would stop it comes as the sector is reached, once you are back
  dock.setWatched(on && mode !== 'cityview');
  city.setWatched(on);
}

/** Show the frozen frame again after something cleared the canvas or changed what it shows (resize, quality change). */
function redrawIfStill() {
  if (titleScene) drawTitle();
  else if (mode !== 'playing' && mode !== 'takeoff') view?.redraw();
}

/** "Strange sights", full or less, on every screen it changes. */
function showStrange() {
  gfx.lessStrange = storage.get('strange', 'full') === 'less';
  hud.setStrange(gfx.lessStrange);
  screens.setStrange(gfx.lessStrange);
}

/** The player's volume as the settings page or M now has it (see volume.js), kept. */
function setVolume(next) {
  audio.setVolume(next);
  storage.set(VOLUME_KEY, next);
  showVolume();
}
function showVolume() {
  screens.setVolume(audio.volume);
  settingsButton.set(silent(audio.volume));
}
const toggleSound = () => setVolume(toggled(audio.volume));

function spawnAhead(role) {
  const p = sim.player;
  if (!p.alive) return;
  const at = forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(SPAWN_AHEAD).add(p.flight.position);
  if (sim.spawnGroup(role, at).length === 0) hud.debug(`ENEMY LIMIT · ${sim.fieldMax}`);
}

/** Debug (Tab+'): a Reaver and its escorts ahead, a Compact and a Hegemony wreck either side of it to strip. */
function reaverAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const f = p.flight, at = forwardOf(f.quaternion, new Vector3()).multiplyScalar(SPAWN_AHEAD).add(f.position);
  if (sim.spawnGroup('reaver', at).length === 0) {
    hud.debug(`ENEMY LIMIT · ${sim.fieldMax}`);
    return;
  }
  const right = rightOf(f.quaternion, new Vector3());
  sim.addWreck(at.clone().addScaledVector(right, 80), 8, 'compact');
  sim.addWreck(at.clone().addScaledVector(right, -80), 8, 'hegemony');
}

/** Debug (Tab+E): a rider ahead, and a gunboat of the raiders' RIDER_PREY beyond it, for it to take and turn. */
function riderAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const f = p.flight, ahead = forwardOf(f.quaternion, new Vector3());
  const prey = sim.spawnGroup('gunboat', ahead.clone().multiplyScalar(SPAWN_AHEAD + RIDER_PREY).add(f.position));
  if (prey.length === 0 || sim.spawnGroup('rider', ahead.multiplyScalar(SPAWN_AHEAD).add(f.position)).length === 0) hud.debug(`ENEMY LIMIT · ${sim.fieldMax}`);
}

/** Debug (Tab+K): a gunboat and a dart of the raiders ahead, wrecked at once for the Bloom to claim (see wake.js). */
function wakeAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const f = p.flight, ahead = forwardOf(f.quaternion, new Vector3()), right = rightOf(f.quaternion, new Vector3());
  const at = ahead.multiplyScalar(SPAWN_AHEAD).add(f.position);
  const wrecks = [...sim.spawnGroup('gunboat', at.clone().addScaledVector(right, 40), 1), ...sim.spawnGroup('dart', at.clone().addScaledVector(right, -40), 1)];
  if (wrecks.length === 0) hud.debug(`ENEMY LIMIT · ${sim.fieldMax}`);
  for (const e of wrecks) sim.wakeWreck(e);
}

/** Debug: a cruiser jumps in from the way you face, unless one is here: a navy's in its own space, else the Bloom's. */
function callCruiserAhead() {
  const p = sim.player, design = CRUISER_OF[sim.territory?.sides[0]] ?? 'crescent', from = forwardOf(p.flight.quaternion, new Vector3());
  if (!p.alive) return;
  if (design === 'crescent' ? sim.callCrescent(from) : sim.callCruiser(design, from)) hud.debug(`${design.toUpperCase()} INBOUND`);
  else hud.debug(sim.terrain ? 'A CRUISER STAYS IN SPACE' : 'A CRUISER IS HERE ALREADY');
}

/** Debug: the rogues' cruiser comes from behind you, unless a cruiser is here: once it is made ready, a little a frame. */
function callRogueCruiser() {
  if (!sim.player.alive) return;
  if (sim.terrain) return rogueCruiserComes();
  const into = view;
  view.whenReady('sheath', rogueCruiserComes, (more) => requestAnimationFrame(() => { if (view === into) more(); }));
}
function rogueCruiserComes() {
  if (sim.callRogueCruiser(run.sector)) hud.debug("ROGUES' CRUISER INBOUND");
  else hud.debug(sim.terrain ? 'A CRUISER STAYS IN SPACE' : 'A CRUISER IS HERE ALREADY');
}

/** Debug: `side`'s destroyer jumps in 800 ahead of you, its nose your way, once it is made ready. */
function callDestroyer(side) {
  const p = sim.player, into = view;
  if (!p.alive) return;
  if (sim.terrain) return hud.debug('A DESTROYER STAYS IN SPACE');
  view.whenReady(`destroyer${side}`, () => {
    const pos = forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(800).add(p.flight.position);
    sim.warpIn(sim.spawnEnemy(`destroyer${side}`, pos, p.flight.quaternion.clone().multiply(new Quaternion(0, 1, 0, 0)), { side }));
    hud.debug('DESTROYER INBOUND');
  }, (more) => requestAnimationFrame(() => { if (view === into) more(); }));
}

/** Debug: a boss of `role` ahead, unless a boss already flies. */
let swarmsBrought = 0;
function spawnBossAhead(role) {
  if (role === 'droneswarm' && !sim.boss) sim.swarmWay = ['surprise', 'four', 'three'][swarmsBrought++ % 3];
  const p = sim.player;
  if (!p.alive) return;
  const at = forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(role === 'greatgate' ? GATE_AHEAD_DEBUG : BOSS_AHEAD_DEBUG).add(p.flight.position);
  if (sim.spawnBoss(at, role)) return;
  hud.debug(sim.terrain ? 'BOSSES STAY IN SPACE' : sim.boss ? `A ${BOSS_NAMES[sim.boss.role]} ALREADY FLIES` : `ENEMY LIMIT · ${sim.fieldMax}`);
}

/** Debug: the last boss's sector with the Gate ahead, the Starwake to come out of it; with a Gate here already, its hull worn to its next stage's mark. */
function gateAhead() {
  const { boss } = sim;
  if (!sim.player.alive) return;
  if (boss?.role !== 'greatgate') {
    if (!sim.starwake?.waits) lastBoss(LAST_BOSS_MIX);
    spawnBossAhead('greatgate');
    return;
  }
  if (boss.ai.change === null && boss.arrival === 0) sim.wearGate(boss.phase + 1);
}

/**
 * Debug: your side's capital ship (a Bloom pilot's, the Hive-ark; an unaligned pilot's, a Meridian carrier) warps in CAPITAL_AHEAD_DEBUG ahead of the
 * player, broadside (its nose along their right), or as near that as keeps it clear of the bodies (see the sim's
 * capitalSpot), unless one already flies or the player is on a surface.
 */
function warpCapitalAhead() {
  const p = sim.player;
  if (!p.alive) return;
  const design = RAIDED[sim.ship.side] ?? 'meridian', { position, quaternion } = sim.capitalSpot(CAPITAL_AHEAD_DEBUG, design);
  if (!sim.terrain && !sim.capitals.length && sim.warpCapital(position, quaternion, design, { side: sim.ship.side })) { // your side's, so you can land on it
    hud.debug(`${CAPITAL_NAMES[design]} INBOUND`);
    return;
  }
  hud.debug(sim.terrain ? 'CAPITAL SHIPS STAY IN SPACE' : 'A CAPITAL SHIP ALREADY FLIES');
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as a full fleet battle (the fleet battles
 * design) against your first rival, in the battle arena, in that rival's space, with no twist and no planet, as a
 * route card's battle (BATTLE_MIX): it opens with you aboard your side's capital as it jumps in, the rival's beyond
 * it (see the world's openBattle); from one, a plain solo sector again. An unaligned pilot has no capital to fight it
 * with: refused, said so. Once the ship is destroyed it does nothing (see debugRebuild).
 */
function debugBattle() {
  if (!sim.player.alive) return;
  if (!run.battle && !CAPITALS[run.side]) { // unaligned, or the Bloom: no capital to fight it with
    hud.debug(run.side ? `THE ${SIDES[run.side].short.toUpperCase()} HAS NO CAPITAL SHIP` : 'A FLEET BATTLE NEEDS A SIDE TO FLY FOR');
    return;
  }
  if (run.battle) run = restartSector(run, { battle: null, arena: ARENA_RADIUS, mix: SOLO });
  else {
    const territory = fillTerritory('rival1', run.side, {});
    run = restartSector(run, { battle: { rival: territory.sides[0] }, arena: BATTLE_ARENA_RADIUS, capital: null, twist: null, planet: false, mix: BATTLE_MIX, territory });
  }
  buildSector();
  hud.debug(run.battle ? 'FLEET BATTLE' : 'NO FLEET BATTLE');
}

/**
 * Debug: down to this sector's surface leg, making it a planet sector, on its descent planet's biome; on a surface
 * already, the next biome (nextBiome: no city before CITY_FROM). The sector keeps its boss or its lack of one (the boss
 * odds design, §4): with a boss the climb past the ceiling brings it on the orbit leg; without, the surface ends the
 * sector, its gate opening over the ground once its targets are down.
 */
function debugSurface() {
  if (!sim.player.alive) return;
  const biome = sim.terrain ? nextBiome(sim.terrain.plan.biome, run.sector) : null;
  run = foldLeg({ ...run, planet: true, snared: false, deadShip: false, rogue: run.rogue && !biome }, behind(), 'surface');
  buildSector({ biome });
}

/** Debug: this sector's surface leg over a gas giant, whatever its planet is, but where every planet is alien (no run has one there); L goes on to the next kind of ground. */
function debugGasGiant() {
  if (!sim.player.alive || alienWorld(run.territory, run.side)) return;
  run = foldLeg({ ...run, planet: true, snared: false, deadShip: false, rogue: false }, behind(), 'surface');
  buildSector({ biome: GAS });
}

/** Debug: this sector's surface with a mini-boss on it, whatever its lot: on an ocean the diving warship, over a city, lava or a gas giant the sky fortress, else a great walker; with one there already, the next. A ground that has no beat for it gives way to a desert, then to ice. */
function debugWalker() {
  if (!sim.player.alive) return;
  const ids = [...Object.keys(WALKERS), 'diver', 'fort'], skies = ['city', 'lava', GAS], here = behind().terrain?.plan.biome ?? 'rocky';
  const there = sim.walker?.id ?? (sim.diver ? 'diver' : sim.fort ? 'fort' : null), walker = there ? ids[(ids.indexOf(there) + 1) % ids.length] : here === 'ocean' ? 'diver' : skies.includes(here) ? 'fort' : ids[0];
  run = foldLeg({ ...run, planet: true, snared: false, deadShip: false, rogue: false }, behind(), 'surface');
  for (const biome of walker === 'diver' ? ['ocean'] : walker === 'fort' ? [skies.includes(here) ? here : 'city', 'lava'] : [here, 'desert', 'ice']) {
    buildSector({ biome, walker });
    if (sim.walker ?? sim.diver ?? sim.fort) return;
  }
}

/** Debug: this sector's surface with an airfield on it, whatever its lot; with one there already, the next ground that can have one. Before sector 4, and in the Bloom's space, there is none. */
function debugAirfield() {
  if (!sim.player.alive) return;
  const from = AIRFIELD_BIOMES.indexOf(behind().terrain?.plan.biome) + (sim.airfield ? 1 : 0);
  run = foldLeg({ ...run, planet: true, snared: false, deadShip: false, rogue: false }, behind(), 'surface');
  for (let i = 0; i < AIRFIELD_BIOMES.length; i++) {
    buildSector({ biome: AIRFIELD_BIOMES[(Math.max(0, from) + i) % AIRFIELD_BIOMES.length], airfield: true });
    if (sim.airfield) return;
  }
}

/**
 * Debug: an attack on your base on the ground (sim/basefight.js), or with `kind` 'space' over it (basespace.js), as this sector of the run, by a navy against
 * yours, of `size`; the base is a usual one, not yours (`how`, one of BASE_STATES). Nothing of it is kept, and N leaves it.
 */
function debugBaseFight(how = 'fight', who = null, size = 'assault', posts = null, kind = sim.baseFight && !sim.baseFight.inSpace && !sim.baseFight.above ? 'both' : 'ground') {
  if (!sim.player.alive || !base) return;
  dropCrossing();
  run = foldLeg({ ...run, side: who && who === run.side ? SIDE_IDS.find((id) => id !== who && id !== 'bloom') : run.side, planet: true, snared: false, deadShip: false, rogue: false, fight: null, both: null }, behind(), kind === 'space' ? 'space' : 'surface');
  const state = { ...withSat(BASE_STATES[how]), shields: false, fight: true }, by = who ?? (run.side === 'compact' ? 'hegemony' : 'compact');
  const options = sectorOptions({ ...run, fight: { by, size, kind, posts }, base: state });
  visit = null;
  const own = runShip(run);
  const made = createSim({ tuning, ...own, ship: { ...own.ship, side: run.side }, ...options, sector: { ...options.sector, boss: null } });
  if (kind !== 'space') {
    base.show({ ...state, sat: made.baseFight.satShown });
    base.settle(FIGHT_START);
  }
  show(kind === 'space' ? underHour(made, day.hour) : made, null, kind === 'space' ? null : base);
  if (kind === 'both') spare = otherPlace(workOn(makeSector(crossLeg(run, made, 'space'), { beside: made }), 0, { hurry: true }).value); // (the way up is as smooth the first time)
  hud.clear();
  hud.debug('YOUR BASE UNDER ATTACK');
}

const WAR_ROLES = ['push', 'attack', 'defend'];
/**
 * Debug: two armies on a desert under you (or on `biome`'s ground) (sim/groundwar.js), yours and the other navy's, `role` as WAR_ROLES (pressed again there: the next). A pilot of no navy flies for the Compact.
 * A great walker leads theirs from sector 5 (`walker`: false for none, or its shape). It pays and counts in the run as one a run deals, and N leaves it.
 */
function debugGroundWar(role = null, sector = Math.max(run.sector, 5), walker = true, biome = 'desert') {
  if (!sim.player.alive) return;
  const was = sim.groundFight?.role, side = run.side === 'hegemony' ? 'hegemony' : 'compact', on = role ?? (was ? WAR_ROLES[(WAR_ROLES.indexOf(was) + 1) % WAR_ROLES.length] : WAR_ROLES[0]);
  run = foldLeg({ ...run, side, planet: true, snared: false, deadShip: false, rogue: false }, behind(), 'surface');
  const options = sectorOptions(run), own = runShip(run);
  show(createSim({ tuning, ...own, ship: { ...own.ship, side }, ...options, surface: { biome }, sector: { ...options.sector, number: sector, curve: sector, boss: null, front: { theirs: side === 'compact' ? 'hegemony' : 'compact', role: on, walker, first: !progress.fronts } } }), null);
  noteFront();
  hud.clear();
  hud.debug(`GROUND WAR: ${on.toUpperCase()}`);
}

/** Debug: what makes the run's sector an ordinary one again where it is rogue space: nobody's. */
const anyGround = () => (rogueHeld(run.territory) ? { territory: fillTerritory('open', run.side) } : {});

/**
 * A debug jump mid-run: to the next sector (no seed; the sector was not cleared, so it pays no clear credit) or to
 * this one again from `seed`, as the run entered it (see restartSector). Once the ship is
 * destroyed it does nothing, since a new sector would revive the ship and drop the summary. True if it rebuilt.
 */
function debugRebuild(seed) {
  if (!sim.player.alive) return false;
  if (seed === undefined) {
    run = advanceRun(run, behind(), routeCards(run, sim.ship.perks).find((c) => !bloomHeld(c.territory))); // an incursion is only ever picked
    buildSector();
  } else {
    run = restartSector(run, { sectorSeed: seed, ...anyGround() });
    buildSector();
  }
  return true;
}

/** Debug: a nebula laid out by its seed (gen/places/nebula.js), its solids in and its picture still today's; `changes` to the run, as for debugRogueSpace. */
function debugNebula(seed = randomSeed(), changes = {}) {
  run = restartSector(run, { sectorSeed: seedFor('nebula', seed), battle: null, arena: ARENA_RADIUS, capital: null, twist: null, mix: SOLO, place: true, ...changes });
  buildSector();
  return sim.plan.place;
}

/** Debug: this sector again as the rogues' space (gen/roguespace.js) over their shore, from `seed`, else a new one, with `changes` over that (as jumpToSector's). */
function debugRogueSpace(seed = randomSeed(), changes = {}) {
  if (!sim.player.alive) return;
  run = restartSector(run, { sectorSeed: seed, battle: null, arena: ARENA_RADIUS, capital: null, twist: null, planet: true, territory: ROGUE_HELD, mix: SOLO, boss: ROGUE_BOSS, ...changes });
  buildSector();
}

/** Debug (`npm run shot -- lava-country`): down on the lava country `seed` lands on (gen/places/lava.js). */
function debugCountry(seed) {
  run = { ...foldLeg({ ...run, planet: true, snared: false, deadShip: false, rogue: false, fight: null, both: null, front: null }, behind(), 'surface'), sectorSeed: seed };
  buildSector({ biome: 'lava' });
  return sim.terrain.plan.country.region.kind;
}

/**
 * Debug: this sector again from its space leg, as the run entered it, with the next twist in TWIST_IDS order, then
 * none, then the first; says which. Once the ship is destroyed it does nothing (see
 * debugRebuild).
 */
function debugTwist() {
  if (!sim.player.alive) return;
  const order = [...TWIST_IDS, null];
  run = restartSector(run, { twist: order[(order.indexOf(run.twist) + 1) % order.length] });
  buildSector();
  if (!run.twist) hud.debug('NO TWIST');
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as an ordinary solo sector with a dead ship adrift
 * in it (see src/sim/deadship.js), no boss and no twist; or, from one, without it; says which. Once the ship is
 * destroyed it does nothing (see debugRebuild).
 */
function debugDeadShip() {
  if (!sim.player.alive) return;
  run = restartSector(run, run.deadShip ? {} : { ...anyGround(), deadShip: true, boss: null, capital: null, battle: null, arena: ARENA_RADIUS, twist: null, planet: false, mix: SOLO });
  buildSector();
  hud.debug(run.deadShip ? 'DEAD SHIP' : 'NO DEAD SHIP');
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as a capital raid in the run's first rival's
 * space (see capitalraid.js; a solo sector, as a raid always is), or, from one, as a plain sector again; says which.
 * The raid's capital is the one the run's pilot meets there (see capitalraid.js raidCapital): a Compact pilot meets the
 * Bastion, a Hegemony or unaligned pilot the Meridian. Once the ship is destroyed it does
 * nothing (see debugRebuild).
 */
function debugCapitalRaid() {
  if (!sim.player.alive) return;
  const territory = fillTerritory('rival1', run.side);
  run = run.capital
    ? restartSector(run, { capital: null })
    : restartSector(run, { capital: raidCapital(run.side, territory.sides[0]), battle: null, arena: ARENA_RADIUS, twist: null, planet: false, mix: SOLO, territory });
  buildSector();
  hud.debug(run.capital ? 'CAPITAL RAID' : 'NO CAPITAL RAID');
}

/**
 * Debug: this sector again from its space leg, as the run entered it, as an objective sector (no twist, no planet, no
 * capital raid, no fleet battle: an objective card never has them, see objectives.js), in turn: an escort in your
 * first rival's space, then one with its wing, then a defend in your space attacked by that rival (with its wing, as
 * its card always brings one), then an intercept in that rival's space (solo), then the story's first beacon and its living hull, then as it was drawn but solo; says
 * which. A pilot of the Bloom or of no side has the story's alone. Once the ship is destroyed it does nothing (see debugRebuild).
 */
function debugObjective() {
  if (!sim.player.alive) return;
  const kind = run.mix?.kind, rival = SIDE_IDS.find((id) => id !== run.side), all = SIDE_IDS.includes(run.side);
  const next = kind === 'lastwatch' ? null
    : kind === 'standoff' ? { mix: WATCH_MIX, territory: fillTerritory('open', run.side), says: 'THE LAST WATCH' }
    : kind === 'wound' ? { mix: STANDOFF_MIX, territory: fillTerritory('open', run.side), says: 'THE STANDOFF' }
    : kind === 'beacon' ? { mix: WOUND_MIX, territory: fillTerritory('open', run.side), says: 'THE LIVING HULL' }
    : kind === 'intercept' || !all ? { mix: BEACON_MIX, territory: fillTerritory('open', run.side), says: 'THE FIRST BEACON' }
    : kind === 'defend' ? { mix: { kind: 'intercept', wing: 0 }, territory: fillTerritory('rival1', run.side), says: 'INTERCEPT' }
      : kind !== 'escort' ? { mix: { kind: 'escort', wing: 0 }, territory: fillTerritory('rival1', run.side), says: 'ESCORT' }
        : run.mix.wing === 0 ? { mix: { kind: 'escort', wing: OBJECTIVES.escort.wing }, territory: fillTerritory('rival1', run.side), says: 'ESCORT · WITH A WING' }
          : { mix: { kind: 'defend', wing: OBJECTIVES.defend.wing }, territory: fillTerritory('yours', run.side, rival), says: 'DEFEND · WITH A WING' };
  run = next === null
    ? restartSector(run, { mix: SOLO, territory: fillTerritory('rival1', run.side) }) // never a solo sector in your space
    : restartSector(run, { mix: next.mix, twist: null, planet: false, capital: null, battle: null, arena: ARENA_RADIUS, territory: next.territory });
  buildSector();
  hud.debug(next === null ? 'NO OBJECTIVE' : next.says);
}

/** This sector again from its space leg as the last boss's, of `mix` (storycard.js). */
function lastBoss(mix) {
  run = restartSector(run, { sectorSeed: STARWAKE_SEED, mix, twist: null, planet: false, capital: null, battle: null, boss: null, arena: ARENA_RADIUS, territory: fillTerritory('open', run.side) });
  buildSector();
}

/** Debug: this sector again as the last duel, the Starwake against you alone, begun in a dead Gate (starwakefight.js); from it, as a plain sector. */
function debugDuel() {
  if (!sim.player.alive) return;
  const on = run.mix?.kind !== 'starwake';
  if (on) lastBoss(STARWAKE_MIX);
  else {
    run = restartSector(run, { mix: SOLO, territory: fillTerritory('rival1', run.side) });
    buildSector();
  }
  hud.debug(on ? 'THE STARWAKE' : 'NO DUEL');
}

/**
 * The sectors debug key Y cycles through (see debugTerritory), each its label, map slot, mix (see sectormix.js) and
 * whether your side's capital is in it (see yourcapital.js): a squadron's defence and attack (a wing of three) with
 * your capital, then without, then solo in a rival's space, rival 2's (the Bloom's, a navy's incursion; unaligned, the
 * other playable side's), a border and open space. Unaligned, the solo ones only.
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
 * run's side (your space attacked by your first rival; see territory.js); says which. Once
 * the ship is destroyed it does nothing (see debugRebuild).
 */
function debugTerritory() {
  if (!sim.player.alive) return;
  const held = (slot) => fillTerritory(slot, run.side, SIDE_IDS.find((id) => id !== run.side));
  // A Bloom pilot's one squadron sector is its home sector (see sectormix.js homeMix).
  const list = run.side === 'bloom' ? [['HOME DEFENCE · HIVE-ARK', 'yours', { kind: 'squadron', role: 'defence', wing: 0 }, true], ...DEBUG_SECTORS.filter(([, , mix]) => mix === SOLO)]
    : DEBUG_SECTORS.filter(([, , mix]) => SIDE_IDS.includes(run.side) || mix === SOLO);
  const kinds = list.map(([label, slot, mix, yours]) => [label, slot, withCapital(mix, yours ? RAIDED[run.side] : null)]);
  const same = ([, slot, mix]) => JSON.stringify([held(slot), mix]) === JSON.stringify([run.territory, run.mix]);
  const [label, slot, mix] = kinds[(kinds.findIndex(same) + 1) % kinds.length];
  run = restartSector(run, { territory: held(slot), mix, capital: isSquadron(mix) ? null : run.capital }); // a raid is solo
  buildSector();
  hud.debug(slot === 'rival2' && !bloomHeld(run.territory) ? 'RIVAL SPACE' : label); // unaligned, rival 2 is a side
}

/**
 * Debug: this sector again from its space leg, as the run entered it, in a fleet battle's larger arena, or back in
 * the normal one from a larger; says which. Nothing draws a battle sector yet (see the fleet battles design), so
 * this is how it is flown. Once the ship is destroyed it does nothing (see debugRebuild).
 */
function debugArena() {
  if (!sim.player.alive) return;
  const arena = sim.plan.arena === ARENA_RADIUS ? BATTLE_ARENA_RADIUS : ARENA_RADIUS;
  run = restartSector(run, { arena });
  buildSector();
  hud.debug(`${arena === ARENA_RADIUS ? 'NORMAL' : 'BATTLE'} ARENA · ${arena.toLocaleString('en')}`);
}

/** Debug: fill the carry with the first kinds the ship can carry, the most of each, the first selected. */
function debugFill() {
  if (!sim.player.alive) return;
  const { kinds, each } = sim.ship.carry;
  sim.player.consumables = CONSUMABLE_IDS.slice(0, kinds).map((id) => ({ id, count: each }));
  sim.player.pick = 0;
  hud.debug('CONSUMABLES FILLED');
}

/** Debug: more credits, in the dock between runs or in flight. */
function debugCredits() {
  progress = { ...progress, credits: progress.credits + CHEAT_CREDITS };
  saveProgress();
  if (mode === 'hangar') dock.refresh(progress, loadouts);
  else hud.debug(`+${scoreText(CHEAT_CREDITS)} CREDITS`);
}

/** Debug: the Starwake yours, as the end of the story will give it, and flown; again, not yours: in the dock between runs, or in flight with this sector built again. */
function debugGiven() {
  if (mode !== 'hangar' && !sim.player.alive) return;
  const { ship: had, seen, ...voyage } = progress.voyage;
  progress = chooseShip({ ...progress, ship: 'wayfarer', voyage: had ? voyage : giveShip(voyage) }, GIVEN_SHIP);
  saveProgress();
  saveLoadouts();
  if (mode === 'hangar') {
    dock.refresh(progress, loadouts);
    showBackdrop();
    return;
  }
  const { ship } = progress;
  run = restartSector({ ...run, ship, given: run.given || !had, hull: null, loadouts: { ...run.loadouts, [ship]: run.loadouts[ship] ?? loadouts[ship] } }, {});
  buildSector();
  hud.debug(had ? 'THE WAYFARER' : 'THE STARWAKE');
}

/** Debug: a beacon wing called, spending no beacon; its use or refusal shows as a carried one's does. */
function debugBeacon(how) {
  if (sim.player.alive) sim.callBeacon(how);
}

/** Debug: a freighter's distress call at once, or why not. */
function debugDistress() {
  if (!sim.player.alive) return;
  if (!sim.callDistress()) hud.debug(sim.freighters.some((f) => f.alive && f.left !== undefined) ? 'A FREIGHTER IS ALREADY OUT' : 'NO DISTRESS CALL HERE');
}

/** Debug: a space event at once, a corona's flare or a comet, or why not. */
function debugSpaceEvent() {
  if (sim.player.alive && !sim.callSpaceEvent()) hud.debug('NO SPACE EVENT HERE');
}

// The hangar's View city: the dock hidden (by the mode, so it keeps its tab and place) and the camera over your base.
const city = createCityView(document.getElementById('cityview'), {
  places: () => [{ name: 'City', of: CITY }, ...(base.state.port ? [{ name: 'Port', of: portRound(base.state.port.level) }] : []), ...(base.state.sat ? [{ name: 'Satellite', of: SKY_ROUND }] : [])],
  calm: () => lessMotion.matches,
  rate: () => rate(true), // the dock's cap
  draw(seen, dt) {
    base.view = seen;
    frame(dt, 1);
  },
  whole: () => base.whole && !wanted,
  onClose() {
    base.view = STRIP_VIEW;
    base.settle(STRIP_VIEW.eye); // the dock draws it once and leaves it
    setMode('hangar');
    frame(0, 1);
    dock.setWatched(true);
    dock.focusViewCity();
  },
});
function viewCity() {
  if (opening) raiseBackdrop(true);
  stoodNow(); // a purchase still being stood there
  standAs(base.state); // and what moves over it
  setMode('cityview');
  dock.setWatched(false); // its ship stands still while unseen
  city.open(STRIP_VIEW);
}
window.addEventListener('keyup', (e) => city.keyup(e));
window.addEventListener('resize', () => city.redraw());

/** Debug: the base behind the dock at the next point of its life. */
function debugBase() {
  const names = ['start', 'middle', 'full', 'broken'], at = names.findIndex((n) => BASE_STATES[n].lots === base.state.lots && BASE_STATES[n].tower === base.state.tower);
  showBackdrop(withSat(BASE_STATES[names[(at + 1) % names.length]]));
}

let debugSat = null; // the satellite the debug key puts over your base, `{ level, broken }`; it is never saved
/** What is drawn of a base in `state`, that satellite over it. */
function withSat(state) { return debugSat ? { ...state, sat: debugSat } : state; }
const SATS = [null, ...[1, 2, 3, 4].map((level) => ({ level })), ...[1, 2, 3, 4].map((level) => ({ level, broken: true }))];
/** Debug: the next satellite over your base (or `sat`), four levels whole, then broken, then none: in the dock behind it (View city shows it), in flight over an attack on it, begun anew. */
function debugSatellite(sat = SATS[(SATS.findIndex((s) => s?.level === debugSat?.level && Boolean(s?.broken) === Boolean(debugSat?.broken)) + 1) % SATS.length]) {
  debugSat = sat;
  if (mode === 'hangar') return showBackdrop(withSat({ ...base.state, sat: null }));
  debugBaseFight('fight', null, 'assault', null, sim.baseFight && !sim.baseFight.inSpace ? 'ground' : 'space');
  hud.debug(sat ? `SATELLITE ${ROMAN[sat.level]}${sat.broken ? ' BROKEN' : ''}` : 'NO SATELLITE');
}

/** The Bloom's attack on your base: a raid on its ground, or in the `kind` 'space' over it; pressed again there, the next size of it, and after those on the ground alone the two fought above as well. */
function debugBloomAttack(kind = 'ground') {
  const fight = sim.baseFight, all = [['raid', kind], ['assault', kind], ['siege', kind], ...(kind === 'ground' ? [['assault', 'both'], ['siege', 'both']] : [])], is = fight?.handBack ? 'both' : fight?.inSpace ? 'space' : 'ground';
  const at = fight?.by === 'bloom' ? all.findIndex(([size, where]) => size === fight.size && where === is) : -1, [size, where] = all[(at + 1) % all.length];
  debugBaseFight('fight', 'bloom', size, null, where);
}

function debugInvincible() {
  sim.invincible = !sim.invincible;
  hud.debug(sim.invincible ? 'INVINCIBLE' : 'INVINCIBLE OFF');
}

/**
 * What each debug command does (debugkeys.js names them and their keys). A run that used any earns standing, mastery
 * and a best score as any other does (owner, 2026-12-08).
 */
const DEBUG_COMMANDS = {
  invincible: debugInvincible,
  spawn: spawnAhead,
  boss: spawnBossAhead,
  gate: gateAhead,
  duel: debugDuel,
  rider: riderAhead,
  wake: wakeAhead,
  reaver: reaverAhead,
  capital: warpCapitalAhead,
  raid: debugCapitalRaid,
  battle: debugBattle,
  objective: debugObjective,
  deadShip: debugDeadShip,
  cruiser: callCruiserAhead,
  rogueCruiser: callRogueCruiser,
  destroyer: callDestroyer, // ('hegemony' or 'compact')
  killAll: () => sim.killAllEnemies(),
  skipWave: () => sim.skipWave(),
  loseBattle: () => sim.loseBattle(),
  nextSector: () => debugRebuild(),
  rogueSpace: () => debugRogueSpace(),
  environment: () => debugRebuild(seedFor(nextEnvironment(sim.plan.environment), randomSeed())),
  twist: debugTwist,
  territory: debugTerritory,
  arena: debugArena,
  surface: debugSurface,
  gasGiant: debugGasGiant,
  walker: debugWalker,
  airfield: debugAirfield,
  baseFight: debugBaseFight,
  bloomAttack: debugBloomAttack,
  groundWar: () => debugGroundWar(),
  look: () => view.nextLook(),
  credits: debugCredits,
  given: debugGiven,
  base: debugBase,
  satellite: () => debugSatellite(),
  fill: debugFill,
  beacon: debugBeacon,
  distress: debugDistress,
  spaceEvent: debugSpaceEvent,
  probe: toggleProbe,
};

/** What was pressed cannot be had. */
const soundRefused = () => audio.refused();

const bay = createBay(document.getElementById('landing-bay'), {
  onRepair: repairInBay, onRearm: rearmInBay, onLoadout: openBayLoadout, onSwap: swapInBay,
  onRefused: soundRefused, onCall: callInBay, onStay: stayInBay, onCallHurt: callHurtInBay, onHurry: hurryInBay, onSend: sendInBay, onMend: mendInBay, onFetch: fetchInBay, onLaunch: launchFromBay,
});

const endingPage = createEndingPage(document.getElementById('ending'));
const routeScreen = createRouteScreen(document.getElementById('route'), { onChoose: takeRoute, onBuy: buyInWarp, onVisit: visitBase, onDefend: readyBase, onRefused: soundRefused, onRedraw: redrawRoute });

const visitScreen = createBaseVisit(document.getElementById('visit'), { onAct: actAtBase, onRefused: soundRefused, onLeave: () => (defence ? backToChoices() : leaveBase()), onGo: goDefend });

const screens = createScreens(document.getElementById('screen'), {
  onStart: () => openHangar(),
  onResume: play,
  onVolume(id, to) {
    setVolume(moved(audio.volume, id, to));
    audio.sample(id);
  },
  onSound(on) {
    if (on === silent(audio.volume)) toggleSound();
  },
  onNormal: () => setVolume(normal(audio.volume)),
  onSample: (id) => audio.sample(id),
  onQuality(quality) {
    if (quality === gfx.quality) return;
    gfx.setQuality(quality);
    storage.set('quality', gfx.quality);
    screens.setQuality(gfx.quality);
    if (base?.awake) standAs(base.state); // what moves there was not laid on Low
    redrawIfStill();
  },
  onFrameRate(r) {
    frameRate = r;
    storage.set('frameRate', frameRate);
    screens.setFrameRate(frameRate);
  },
  onStrange(strange) {
    storage.set('strange', strange);
    showStrange();
    redrawIfStill();
  },
  onLoadout: openLoadout,
  onEndRun: () => (takeoff && !visit ? turnBack() : finishRun()),
  onContinue: () => leaveRunOver('shop'),
  onCapital: () => leaveRunOver('capital'),
  onBase: () => leaveRunOver('cairn'),
  onChooseSide(id) {
    takeSide(id);
    openHangar();
  },
  onBindings(bindings) {
    storage.set('bindings', bindings);
    showVolume(); // its switch and the corner button name the sound key
  },
  onSettingsOpen() { audio.setPage(true); },
  onSettingsClose() {
    audio.setPage(false);
    if (heldIn === mode) loop.setPaused(false); // unless the game has since gone on to another screen
    heldIn = null;
  },
});
let heldIn = null; // the mode the loop was stopped in for the settings page
// The corner button's page holds whatever runs behind it (aboard, the warp): nothing moves on while it is open.
const settingsButton = createSettingsButton(document.getElementById('btn-corner'), () => {
  heldIn = loop.paused ? null : mode;
  loop.setPaused(true);
  screens.openSettings(); // no opener: left focused, the button would take the next Space and open the page again
});

/**
 * The dock: the screen between runs (Shop, Loadout and Encounters), and over the pause screen mid-run (Loadout and
 * Encounters; the shop is closed). A slot pick is saved at once; mid-flight it waits for the next sector or a landing,
 * so a trip to the pause screen never swaps or refills weapons; landed, it is a refit at once.
 */
const dock = createDock(document.getElementById('dock'), {
  onViewCity: viewCity,
  onUnveiled() { // the ship the story gave has shown itself: once, for good
    progress = unveiled(progress);
    saveProgress();
    saveLoadouts(); // its own loadout, with its ability fitted
    dock.refresh(progress, loadouts);
  },
  tuning,
  saves,
  rate,
  onRefused: soundRefused,
  onBuy(purchase) {
    const r = purchase.kind === 'seed' ? buySeed(progress, purchase.id) : buy(progress, purchase);
    if (!r.ok) return;
    progress = r.progress;
    soundPurchase(audio, purchase, progress);
    saveProgress();
    saveLoadouts();
    dock.refresh(progress, loadouts);
    showBackdrop(); // a bought slot or level can change the hardware
  },
  onChooseShip(id) {
    progress = chooseShip(progress, id);
    audio.fit();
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
    audio.fit();
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onPickMate(id) { // a pilot of your side into or out of your squadron, within your rank's slots
    const slots = shipStats(progress).perks.squadSlots;
    if (progress.side === 'bloom') progress = { ...progress, brood: togglePick(broodOf(progress), id, slots) };
    else progress = { ...progress, war: { ...progress.war, campaign: toggleMate(progress.war.campaign, progress.side, id, slots) } };
    audio.fit();
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onFitRelic(id) {
    progress = fitRelic(progress, id);
    audio.fit();
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onBuyMate(id, track) { // a squadron upgrade for a pilot of your side: between runs only, as the Shop
    if (liveRun()) return;
    const bloom = progress.side === 'bloom', { next } = (bloom ? broodQuote : mateQuote)(progress, id, track);
    const r = (bloom ? buyBrood : buyMate)(progress, id, track);
    if (!r.ok) return;
    audio.levelUp(next);
    progress = r.progress;
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onBase(act) { // your base, from the Cairn tab: between runs only, as the Shop
    if (liveRun()) return;
    const r = baseAct(progress, act);
    if (!r.ok) return;
    progress = r.progress;
    soundAct(act, progress.base);
    saveProgress();
    dock.refresh(progress, loadouts);
    standAs(withSat(sceneOf(progress.base)));
  },
  onFix(part) { // a broken part of your capital, or all of them: between runs only, as the Shop
    if (liveRun()) return;
    const r = fixCapital(progress, part);
    if (!r.ok) return;
    progress = r.progress;
    audio.mend();
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onImprove(part) { // a part of your capital made better, for good: between runs only, as the Shop
    if (liveRun()) return;
    const r = improveCapital(progress, part);
    if (!r.ok) return;
    progress = r.progress;
    soundPurchase(audio, { kind: 'part', id: part }, progress);
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onBuyOwn(id) { // an upgrade only your side's capital has, for good: between runs only, as the Shop
    if (liveRun()) return;
    const r = buyOwn(progress, id);
    if (!r.ok) return;
    progress = r.progress;
    soundPurchase(audio, { kind: 'own', id }, progress);
    saveProgress();
    dock.refresh(progress, loadouts);
  },
  onLoadout(next) {
    audio.fit();
    if (landed()) refitInBay(next);
    else if (liveRun()) run = { ...run, loadouts: { ...run.loadouts, [run.ship]: next } }; // the run's own; it waits for the next sector
    else {
      loadouts = { ...loadouts, [progress.ship]: next };
      storage.set('loadouts', loadouts);
      showBackdrop();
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
  dock.open({ progress: asRun(), loadouts: run.loadouts, ship: run.ship, midRun: true, aboard: landed(), tab: 'loadout', carrying: behind().player.consumables, run: runSoFar(run, behind()) });
  screens.hide(); // after the dock opens, so a failed open leaves the pause screen up
}
screens.setQuality(gfx.quality);
screens.setFrameRate(frameRate);
showStrange();
showVolume();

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
  const tab = input.isDown('Tab'); // the debug layer, in flight only (input.js)
  const debug = typing ? null : debugCommand(e, mode, tab);
  const action = debug || tab ? null : pressAction(e); // a debug key is no action, whatever is bound to it
  const pausing = e.code === 'Escape' || (action === 'pause' && !typing); // Esc always pauses, so no binding can lock a player out
  if (screens.inSettings) { // the page is its own screen: nothing behind it hears a key but the sound's
    if (leavesSettings(e.code, action)) screens.back();
    else if (action === 'sound') toggleSound();
    return;
  }
  if (mode === 'cityview') {
    if (action === 'sound') toggleSound();
    else city.keydown(e);
    return;
  }
  if (mode === 'docked') { // the map has its own keys, wherever the focus went
    if (action === 'sound') toggleSound();
    else visitScreen.focus();
    return;
  }
  if (mode === 'hangar' && e.code === 'KeyV' && !typing && !(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey)) return dock.viewCity();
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
      screens.showPause(sim.seed, losing());
    } else pause();
    return;
  }
  if (typing) return;
  if (mode === 'aboard' && !debug && bay.key(e)) return; // the panel's number keys: the flight's are asleep
  const card = mode === 'route' ? routeKey(e.code) : -1; // the route screen's keys are fixed: 1 to 5
  if (card >= 0) {
    routeScreen.choose(card);
  } else if (action === 'tuning') {
    if (mode === 'tuning') play();
    else openTuning();
  } else if (action === 'sound') {
    toggleSound();
  } else if (debug) {
    const [command, arg] = debug;
    DEBUG_COMMANDS[command](arg);
  }
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (hadLock && !locked && (mode === 'playing' || mode === 'jump' || mode === 'takeoff')) pause(); // aboard, the mouse is let go on purpose
  hadLock = locked;
});
window.addEventListener('blur', () => {
  pause();
  setWatched(false);
});
window.addEventListener('focus', () => setWatched(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  audio.setHidden(document.hidden); // the route's screen plays on through a pause: its sound does not
});
// Closing or leaving the page mid-run banks it, as End run does.
window.addEventListener('pagehide', finishRun);
window.addEventListener('pagehide', () => { if (changedSinceStart) autosave(true); });
window.addEventListener('resize', redrawIfStill);

const lastRun = mergeSummary(storage.get('lastRun', null));
if (lastRun) {
  setMode('summary');
  screens.showSummary(lastRun, { still: true });
} else screens.showTitle(progress.best);
opening = makeBackdrop();
requestAnimationFrame(() => raiseBackdrop()); // with the title up first

/** Run `fn` (a hook's) and leave the loop as it was: reaching a sector starts it, and a tool may be holding it. */
function held(fn) {
  const { paused } = loop;
  fn();
  loop.setPaused(paused);
}

window.starwake = {
  country: debugCountry,
  nebula: debugNebula,
  get sim() { return sim; },
  get view() { return view; },
  get run() { return run; },
  get progress() { return progress; },
  tuning, gfx, input, aim, audio, loop,
  get mode() { return mode; },
  /** The jump between sectors (see render/jump.js). */
  jump,
  /** Debug (the tools): a take-off or a jump under way over at once, the sector it was off to on screen. */
  settleJump: () => held(() => {
    if (takeoff && mode === 'takeoff') TAKEOFF_EVENTS.away();
    jump.finish();
  }),
  get takeoff() { return takeoff?.flown ?? null; },
  /** The hour at your base (core/dayclock.js): `set(hour)` holds it, for the tools' pictures and timings. */
  day,
  /** Debug (the tools): whether all the land behind the hangar is there. */
  get landWhole() { return base.whole; },
  /** Debug (the screenshot tool, gpuframe): your base in one of BASE_STATES, from the strip or one of BASE_VIEWS. */
  showBase(state, from = null) {
    showBackdrop(withSat(BASE_STATES[state]));
    base.view = BASE_VIEWS[from] ?? STRIP_VIEW;
    inOneGo(base.showing(base.state)); // what moves there too
    frame(0, 1);
    return true;
  },
  /** Debug (the same): the attack on your base (Tab+A), from the run, on a base in one of BASE_STATES, by the other navy or `by`, of `size` (an assault), going for the first that is whole of the outposts `posts`. */
  attackBase(how, by, size, posts, kind = 'ground') { debugBaseFight(how, by, size, posts, kind); return Boolean(sim.baseFight); },
  /** Debug (`showBase('garage3')` and the like show a Garage: render/base/showing.js): its vehicles drive out to their posts against the side `side` (gen/baseplan.js LANDINGS); and home, `hulls` by their place in the line the share of its hull each has left (none: whole). Both give the seconds it takes. */
  garageOut: (side = 'west') => base.rollOut(side),
  garageHome: (hulls = []) => base.rollHome(base.state.vehicles?.map((v, i) => (hulls[i] === undefined ? v : { ...v, hull: hulls[i] }))),
  /** Debug (the same): a satellite of `level`, whole or `broken`, over your base from the next `showBase` or `attackBase` on (0: none). */
  satellite(level, broken = false) { debugSat = level ? { level, ...(broken && { broken }) } : null; },
  /** Debug (the same): the two armies (Tab+PgUp), `role` as fronts.js FRONT_PLACES, `walker` a great walker's shape (walkerplan.js), or false for none. */
  groundWar(role, sector, walker, biome) { debugGroundWar(role, sector, walker, biome); return Boolean(sim.groundFight?.places); },
  /** Debug (the same): navy `by` comes for your base at the next warp, as if you had hurt it two sectors ago. */
  anger(by) { run = { ...run, wrath: { by, at: run.sector + 1 }, due: run.sector + 1 }; return Boolean(run.base); },
  /** The frame probe's record (P), with its logged spikes, or null while it is off. */
  get probe() { return probe?.stats ?? null; },
  /** Debug (the screenshot tool): the run-over screen for summary `s`, as a saved one would be read, over this sector. */
  showRunOver(s, how) {
    setMode('summary');
    screens.showSummary(mergeSummary(s), how);
  },
  /** Debug (the screenshot tool): the warp tunnel and this sector's route cards (and `more` of them) at once, as through an open gate. */
  warpToRoute(more = []) {
    if (!liveRun() || (mode !== 'playing' && mode !== 'route')) return false;
    enterRoute(more);
    return true;
  },
  /** Debug (the screenshot tool): Tab+Home's rogues' space, laid out from `seed`, with `changes` over it as jumpToSector takes them. */
  rogueSpace: (seed, changes) => debugRogueSpace(seed, changes),
  /**
   * Debug (the screenshot tool): this sector again as sector `n` of the run (its boss one a run draws there, no twist),
   * with `changes` over that (`{ planet: true, spaceWaves: 0 }` a straight-down planet sector, `{ boss: null }` a
   * boss-less one).
   */
  jumpToSector(n, changes = {}) {
    this.settleJump();
    if (!liveRun() || !sim.player.alive || !Number.isInteger(n) || n < 1) return false;
    const pool = bossPool(n).filter((id) => BOSS_DRAW[id] > 0);
    run = restartSector(run, { sector: n, boss: pool[n % pool.length], twist: null, front: null, ...anyGround(), ...changes });
    buildSector();
    return true;
  },
  /** Debug: run `seconds` of fixed steps and draw one frame, for checks in a tab that gets no animation frames. */
  advance(seconds) {
    const dt = 1 / 60, steps = Math.round(seconds / dt);
    held(() => {
      for (let i = 1; i < steps; i++) { jump.update(dt); day.pass(dt); } // the last with the frame
      if (crossing) crossOver(true); // (nothing is drawn meanwhile for it to wait on)
      for (let i = 0; i < steps; i++) step(dt);
      frame(dt, 1);
    });
  },
};
