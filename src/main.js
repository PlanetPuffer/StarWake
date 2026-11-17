// Boot: wires the sim, the view, input, HUD and the fixed-step loop together,
// with a launch screen and pause (Esc, losing pointer lock, or leaving the tab).
import { createRenderer } from './render/renderer.js';
import { createView } from './render/view.js';
import { createSim } from './sim/world.js';
import { createInput, controlsFromInput } from './input/input.js';
import { createLoop } from './core/loop.js';
import { createHud } from './ui/hud.js';

const canvas = document.getElementById('game');
const hudRoot = document.getElementById('hud');
const screen = document.getElementById('screen');
const screenTitle = document.getElementById('screen-title');
const screenAction = document.getElementById('screen-action');

const seed = (Math.random() * 2 ** 32) >>> 0;
const gfx = createRenderer(canvas);
const sim = createSim({ seed });
const view = createView(sim, gfx);
const input = createInput(canvas);
const hud = createHud(hudRoot);

let fps = 60;
let started = false;
let hadLock = false;

function frame(dt, alpha) {
  if (dt > 0) fps += (1 / dt - fps) * 0.08;
  for (const ev of view.frame(dt, alpha)) {
    switch (ev.type) {
      case 'playerHit': hud.hitFlash(ev.fromDir, gfx.camera); break;
      case 'shieldDown': hud.message('SHIELDS DOWN', 1.5); break;
      case 'playerDestroyed': hud.message('SHIP DESTROYED', 2); break;
      case 'playerRespawn': hud.message('RELAUNCHED', 1.2); break;
      case 'boundary': hud.message(ev.inside ? 'BACK IN THE SECTOR' : 'LEAVING THE SECTOR — TURNING BACK', 2.5); break;
      default: break;
    }
  }
  hud.update(sim, gfx.camera, input, fps, dt);
}

const loop = createLoop({
  step(dt) {
    view.beforeStep();
    sim.step(dt, controlsFromInput(input, sim.tuning));
  },
  frame,
});

function showScreen(title, action) {
  screenTitle.textContent = title;
  screenAction.textContent = action;
  screen.hidden = false;
}

function pause() {
  if (!started || loop.paused) return;
  loop.setPaused(true);
  input.fire = false;
  showScreen('PAUSED', 'Click to resume');
}

function resume() {
  screen.hidden = true;
  input.requestLock();
  input.recentre();
  if (!started) {
    started = true;
    loop.setPaused(false);
    loop.start();
  } else {
    loop.setPaused(false);
  }
}

screen.addEventListener('click', resume);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') pause();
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
// The canvas clears on resize; redraw the frozen frame so the pause screen keeps its backdrop.
window.addEventListener('resize', () => {
  if (loop.paused || !started) gfx.render();
});

// One frame places the chase camera so the title screen sits over the sector.
frame(0, 1);
window.starwake = { sim, view, gfx, input, loop };
