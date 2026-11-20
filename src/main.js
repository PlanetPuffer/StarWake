// Boot: wires the sim, the view, input, sound, HUD, screens and the tuning
// panel to the fixed-step loop. The game is in one of four modes:
//   title   → the launch screen over a still of the sector
//   playing → the loop runs
//   paused  → Esc, losing pointer lock, or leaving the window/tab
//   tuning  → the tuning panel is open (sim frozen, cursor free)
import { Vector3 } from 'three';
import { createRenderer } from './render/renderer.js';
import { createView } from './render/view.js';
import { createSim, MAX_ENEMIES } from './sim/world.js';
import { ENVIRONMENT_NAMES, nextEnvironment } from './gen/scene.js';
import { TUNING_DEFAULTS, mergeTuning } from './sim/tuning.js';
import { mergeLoadout } from './sim/loadout.js';
import { forwardOf } from './sim/flight.js';
import { createInput, controlsFromInput } from './input/input.js';
import { createAimFrame } from './input/aimframe.js';
import { createLoop } from './platform/loop.js';
import { createStorage } from './platform/storage.js';
import { createAudio } from './audio/audio.js';
import { createHud } from './ui/hud.js';
import { createScreens } from './ui/screens.js';
import { createTuningPanel } from './ui/tuning.js';
import { createLoadoutPanel } from './ui/loadout.js';

const HEARING_RANGE = 650; // units at which distant shots and explosions fade out
const SPAWN_AHEAD = 150;
const DEBUG_KEYS = [
  ['I', 'Invincible on / off'],
  ['Shift+1', 'Spawn a dart pack ahead'],
  ['Shift+2', 'Spawn a strafer ahead'],
  ['Shift+3', 'Spawn a rammer ahead'],
  ['K', 'Destroy all enemies'],
  ['N', 'New sector (random seed)'],
  ['Shift+N', 'New sector of the next environment type'],
  ['M', 'Sound on / off'],
  ['`', 'Open / close this panel'],
];

const canvas = document.getElementById('game');
const storage = createStorage('starwake');
const tuning = mergeTuning(storage.get('tuning', null));
let loadout = mergeLoadout(storage.get('loadout', null));
const gfx = createRenderer(canvas, { quality: storage.get('quality', 'high') === 'low' ? 'low' : 'high' });
const audio = createAudio();
audio.setMuted(storage.get('muted', false) === true);
const aim = createAimFrame(); // where the player tells the ship to fly; the camera follows it
const input = createInput(canvas, { tuning, aim });
const hud = createHud(document.getElementById('hud'));

let sim = null;
let view = null;
let mode;
setMode('title');
let hadLock = false;
let wasBoosting = false;
let fps = 60;

/** The page mirrors the mode so CSS can hide the flight-only HUD on the title, pause and tuning screens. */
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  input.active = m === 'playing'; // the mouse only turns the aim while flying
}

const randomSeed = () => (Math.random() * 2 ** 32) >>> 0;

/** (Re)build the sector; `environment` overrides the seed's pick. The tuning object is shared, so panel changes carry over. */
function build(seed, environment = null) {
  if (view) view.dispose();
  sim = createSim({ seed, tuning, loadout, environment });
  aim.reset(sim.player.flight.quaternion);
  view = createView(sim, gfx);
  wasBoosting = false;
}

function falloff(pos) {
  const t = 1 - pos.distanceTo(gfx.camera.position) / HEARING_RANGE;
  return t > 0 ? t * t : 0;
}

function route(ev) {
  switch (ev.type) {
    case 'shot':
      if (ev.owner !== 'player') audio.enemyBlaster(falloff(ev.pos));
      else if (ev.drone) audio.blaster(0.4);
      else if (ev.weapon === 'scatter') audio.scatter();
      else if (ev.weapon === 'rail') audio.rail();
      else audio.blaster();
      break;
    case 'hit': audio.hit(ev.shield, falloff(ev.pos)); break;
    case 'explode': audio.explosion(ev.size, falloff(ev.pos)); break;
    case 'asteroidBreak': audio.explosion(Math.min(3, ev.radius / 8), falloff(ev.pos)); break;
    case 'playerHit': hud.hitFlash(ev.fromDir, gfx.camera); break;
    case 'shieldDown':
      hud.message('SHIELDS DOWN', 1.5);
      audio.shieldDown();
      break;
    case 'playerDestroyed': hud.message('SHIP DESTROYED', 2); break;
    case 'playerRespawn': hud.message('RELAUNCHED', 1.2); break;
    case 'boundary': hud.message(ev.inside ? 'BACK IN THE SECTOR' : 'LEAVING THE SECTOR — TURNING BACK', 2.5); break;
    case 'lock': audio.lockTone(); break;
    case 'paint': audio.paint(); break;
    case 'missile': audio.missile(ev.count); break;
    case 'ordnanceHit': audio.explosion(0.8, falloff(ev.pos)); break;
    case 'beam': audio.beam(); break;
    case 'flakFire': audio.flak(); break;
    case 'burst':
      audio.explosion(ev.radius / 15, falloff(ev.pos));
      if (ev.kind === 'nova') hud.message('NOVA', 1);
      break;
    case 'mineDrop': audio.mineDrop(); break;
    case 'mineArm': audio.mineArm(falloff(ev.pos)); break;
    case 'emp': audio.emp(); break;
    case 'cloak':
      audio.cloak(ev.on);
      hud.message(ev.on ? 'CLOAKED' : 'VISIBLE', 1.2);
      break;
    case 'module':
      if (!ev.on) break;
      if (ev.id === 'repair') audio.repair();
      else if (ev.id === 'overdrive') audio.overdrive();
      else if (ev.id === 'drone') audio.droneLaunch();
      break;
    default: break;
  }
}

function frame(dt, alpha) {
  if (dt > 0) fps += (1 / dt - fps) * 0.08;
  for (const ev of view.frame(dt, alpha, aim.quaternion)) route(ev);
  const p = sim.player;
  const boosting = p.alive && p.flight.boosting;
  if (boosting !== wasBoosting) audio.boost(boosting);
  wasBoosting = boosting;
  audio.setEngine(p.alive ? p.flight.throttle : 0, boosting);
  const sec = p.alive ? p.secondaries[p.selected] : null;
  audio.setCharge(sec?.phase === 'charging' ? sec.chargeT / sec.stats.chargeTime : 0);
  if (sec?.phase === 'locking' && sec.lockTarget) audio.lockTick(sec.lockT / sec.stats.lockTime);
  hud.update(sim, view, gfx.camera, fps, dt, input);
}

function step(dt) {
  view.beforeStep();
  const wasAlive = sim.player.alive;
  sim.step(dt, controlsFromInput(input, aim, sim.player, sim.tuning, dt));
  // A relaunch starts the aim on the fresh ship, not wherever it pointed at death.
  if (!wasAlive && sim.player.alive) aim.reset(sim.player.flight.quaternion);
}

const loop = createLoop({ step, frame });

function stopPlaying() {
  loop.setPaused(true);
  input.fire = false;
  input.secondary = false;
  sim.cancelHolds(); // a lock or charge doesn't carry across a pause, so letting go of the button there fires nothing
  audio.suspend();
}

function pause() {
  if (mode !== 'playing') return;
  setMode('paused');
  stopPlaying();
  screens.showPause();
}

function play() {
  setMode('playing');
  panel.close();
  screens.hide();
  audio.resume();
  input.requestLock();
  loop.setPaused(false);
  loop.start();
}

function openTuning() {
  if (mode === 'title' || mode === 'tuning') return;
  setMode('tuning');
  stopPlaying();
  screens.hide();
  panel.open();
  if (document.pointerLockElement) document.exitPointerLock();
}

/** Show the frozen frame again after something cleared the canvas (resize, quality change). */
function redrawIfStill() {
  if (mode !== 'playing') gfx.render();
}

function setMuted(m) {
  audio.setMuted(m);
  storage.set('muted', audio.muted);
  screens.setMuted(audio.muted);
}

function spawnAhead(role) {
  const p = sim.player;
  if (!p.alive) return;
  const at = forwardOf(p.flight.quaternion, new Vector3()).multiplyScalar(SPAWN_AHEAD).add(p.flight.position);
  if (sim.spawnGroup(role, at).length === 0) hud.message(`ENEMY LIMIT · ${MAX_ENEMIES}`, 1.5);
}

const SPAWN_KEYS = { Digit1: 'dart', Digit2: 'strafer', Digit3: 'rammer' }; // with Shift; plain 1–3 pick a secondary

function debugKey(e) {
  if (e.shiftKey && SPAWN_KEYS[e.code]) {
    spawnAhead(SPAWN_KEYS[e.code]);
    return;
  }
  switch (e.code) {
    case 'KeyI':
      sim.invincible = !sim.invincible;
      hud.message(sim.invincible ? 'INVINCIBLE' : 'INVINCIBLE OFF', 1.2);
      break;
    case 'KeyK': sim.killAllEnemies(); break;
    case 'KeyN': // with Shift: the next environment type, so every type is easy to visit
      build(randomSeed(), e.shiftKey ? nextEnvironment(sim.plan.environment) : null);
      hud.message(`NEW SECTOR · ${ENVIRONMENT_NAMES[sim.plan.environment].toUpperCase()} · SEED ${sim.seed}`, 2);
      break;
    default: break;
  }
}

const screens = createScreens(document.getElementById('screen'), {
  onLaunch: play,
  onResume: play,
  onQuality() {
    gfx.setQuality(gfx.quality === 'high' ? 'low' : 'high');
    storage.set('quality', gfx.quality);
    screens.setQuality(gfx.quality);
    redrawIfStill();
  },
  onMute: () => setMuted(!audio.muted),
  onLoadout: openLoadout,
});

/**
 * The loadout panel opens over the title or pause screen. Closing it saves the choice. On the title the ship
 * hasn't launched, so it arms at once; mid-flight it waits for the next respawn (or a new sector), so a trip to
 * the pause screen never swaps or refills weapons.
 */
const loadoutPanel = createLoadoutPanel(document.getElementById('loadout'), {
  tuning,
  onClose(next) {
    loadout = next;
    storage.set('loadout', loadout);
    sim.setLoadout(loadout);
    if (mode === 'title') sim.rearm();
    screens.show();
  },
});

function openLoadout() {
  if (mode !== 'title' && mode !== 'paused') return;
  screens.hide();
  loadoutPanel.open(loadout);
}
screens.setQuality(gfx.quality);
screens.setMuted(audio.muted);

const panel = createTuningPanel(document.getElementById('tuning'), {
  tuning,
  defaults: TUNING_DEFAULTS,
  getSeed: () => sim.seed,
  onSeed(seed) {
    build(seed);
    frame(0, 1);
    panel.refresh();
  },
  onChange: () => storage.set('tuning', tuning),
  onClose: play,
  debugKeys: DEBUG_KEYS,
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const typing = e.target instanceof HTMLInputElement && e.target.type !== 'checkbox' && e.target.type !== 'range';
  if (loadoutPanel.isOpen) {
    if (e.code === 'Escape') loadoutPanel.close();
    return; // the panel is its own little screen: no flight, tuning or debug keys behind it
  }
  if (e.code === 'Escape') {
    if (mode === 'tuning') {
      panel.close();
      setMode('paused');
      screens.showPause();
    } else pause();
    return;
  }
  if (typing) return;
  if (e.code === 'Backquote') {
    if (mode === 'tuning') play();
    else openTuning();
  } else if (e.code === 'KeyM') {
    setMuted(!audio.muted);
  } else if (mode === 'playing') {
    debugKey(e);
  }
});
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (hadLock && !locked) pause();
  hadLock = locked;
});
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('resize', redrawIfStill);

build(randomSeed());
// One frame places the chase camera so the title screen sits over the sector.
frame(0, 1);

window.starwake = {
  get sim() { return sim; },
  get view() { return view; },
  tuning, gfx, input, aim, audio, loop,
  get mode() { return mode; },
  /** Debug: run `seconds` of fixed steps and draw one frame, for checks in a tab that gets no animation frames. */
  advance(seconds) {
    const dt = 1 / 60;
    for (let i = 0; i < Math.round(seconds / dt); i++) step(dt);
    frame(dt, 1);
  },
};
