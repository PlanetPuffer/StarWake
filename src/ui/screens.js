// Title, side-choice, pause and run-summary screens. The markup lives in the page template so the title
// shows while Three.js is still loading; this wires it up.
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyOf, keyText } from '../input/bindings.js';
import { MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS } from '../sim/loadout.js';
import { standingOf } from '../sim/progress.js';
import { PLAYABLE_SIDES, SIDES, standingText } from '../sim/sides.js';
import { wornPaints } from '../gen/palettes.js';
import { createControls } from './controls.js';
import { createRunOver } from './runover.js';
import { scoreText } from './figures.js';

const keysOf = (...actions) => actions.map(keyText).join(' / ');

/**
 * The bound keys the controls list names, per row: the secondary and module slots a ship can have, the side ability,
 * the consumables' use and switch, throttle, roll, boost, the brake, pause (Esc always pauses, so a rebound pause key shows
 * beside it), sound and the tuning panel.
 */
export function controlKeys() {
  return {
    secondaries: `${keysOf(...SECONDARY_ACTIONS.slice(0, MAX_SECONDARY_SLOTS))} · wheel`,
    modules: keysOf(...MODULE_ACTIONS.slice(0, MAX_MODULE_SLOTS)),
    ability: keysOf('ability'),
    consumables: keysOf('useConsumable', 'nextConsumable'),
    throttle: keysOf('throttleUp', 'throttleDown'),
    roll: keysOf('rollLeft', 'rollRight'),
    boost: keysOf('boost'),
    brake: keysOf('brake'),
    pause: keyOf('pause') === 'Escape' ? 'Esc' : `${keyText('pause')} / Esc`,
    sound: keysOf('sound'),
    tuning: keysOf('tuning'),
  };
}

/** A colour as a number (0xrrggbb) as CSS writes it (#rrggbb). */
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

/**
 * The side-choice screen's cards, one per playable side: its name, who they are, how they fight, its refit, your
 * standing with it, and its look as three swatches of its first paint (hull, trim and lights, as CSS colours).
 */
export function sideCards(progress) {
  return PLAYABLE_SIDES.map((id) => {
    const s = SIDES[id], [paint] = wornPaints(id);
    return {
      id, name: s.name, blurb: s.blurb, fights: s.fights, refit: s.refitLine, standing: standingText(standingOf(progress, id)),
      swatches: [paint.body, paint.accent, paint.glow].map(css),
    };
  });
}

const PAUSE_SUB = 'Loadout changes apply at the next sector, or when you land';
const LOSING_SUB = Object.freeze({ battle: 'Ending the run now loses this battle', tower: 'Leave now and the tower falls' });
const GROUND_SUB = 'The run has not started: nothing is lost';

export function createScreens(root, { onStart, onResume, onQuality, onFrameRate, onStrange, onLoadout, onEndRun, onContinue, onCapital, onBase, onChooseSide, onBindings }) {
  const title = root.querySelector('#screen-title');
  const sub = root.querySelector('.screen-sub');
  const keys = root.querySelector('.keys');
  const fillKeys = () => {
    for (const [group, text] of Object.entries(controlKeys())) keys.querySelector(`[data-keys="${group}"]`).textContent = text;
  };
  fillKeys();
  const action = root.querySelector('#screen-action');
  const buttons = root.querySelector('.screen-buttons');
  const extra = root.querySelector('.screen-extra');
  const summary = root.querySelector('#summary');
  const sides = root.querySelector('#sides');
  const quality = root.querySelector('#btn-quality');
  const frameRate = root.querySelector('#btn-framerate'), strange = root.querySelector('#btn-strange');
  let onTitle = true, seed = null, pauseSub = PAUSE_SUB;
  const pauseFace = () => face('pause', 'PAUSED', seed === null ? pauseSub : `${pauseSub}\nSector seed ${seed}`);
  const endRun = root.querySelector('#btn-endrun'), loadout = root.querySelector('#btn-loadout');
  // The pause screen's Controls section: a rebind refreshes the controls list under it and goes to main.js to be saved.
  const controls = createControls(root.querySelector('#controls'), {
    onChange(bindings) {
      fillKeys();
      onBindings(bindings);
    },
    onClose: pauseFace,
  });

  root.addEventListener('click', () => {
    if (onTitle) onStart();
  });
  root.querySelector('#btn-resume').addEventListener('click', onResume);
  quality.addEventListener('click', onQuality);
  frameRate.addEventListener('click', onFrameRate);
  strange.addEventListener('click', onStrange);
  root.querySelector('#btn-loadout').addEventListener('click', onLoadout);
  root.querySelector('#btn-endrun').addEventListener('click', onEndRun);
  root.querySelector('#btn-controls').addEventListener('click', () => {
    face('controls', 'CONTROLS', 'Click an action, then press its new key');
    controls.open(root.querySelector('#btn-controls'));
  });
  sides.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-side]');
    if (b) onChooseSide(b.dataset.side);
  });
  const runOver = createRunOver(summary, { onContinue, onCapital, onBase });
  const inner = root.querySelector('.screen-inner');

  /** Lay the screen out as one of its five faces. */
  function face(name, heading, subText) {
    onTitle = name === 'title';
    title.textContent = heading;
    sub.textContent = subText;
    keys.hidden = name === 'sides' || name === 'controls';
    if (name !== 'controls') controls.close();
    sides.hidden = name !== 'sides';
    action.hidden = name !== 'title';
    buttons.hidden = name !== 'pause';
    extra.hidden = name !== 'pause';
    summary.hidden = name !== 'summary';
    inner.hidden = name === 'summary'; // the run-over screen lays the whole window out itself
    root.classList.toggle('over', name === 'summary');
    root.classList.toggle('paused', name !== 'title'); // only the title takes a click anywhere
    root.hidden = false;
  }

  return {
    showTitle(best) {
      face('title', 'STARWAKE', `Best ${scoreText(best)}`);
    },
    /** Ask for a side (a save with none: every save from before sides, and a fresh one), a card per playable side. */
    showSides(progress) {
      sides.replaceChildren();
      for (const c of sideCards(progress)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'side-card';
        b.dataset.side = c.id;
        const look = document.createElement('span');
        look.className = 'side-look';
        for (const color of c.swatches) {
          const chip = document.createElement('span');
          chip.className = 'side-swatch';
          chip.style.setProperty('--swatch', color);
          look.append(chip);
        }
        b.append(look);
        for (const [cls, text] of [['side-name', c.name], ['side-blurb', c.blurb], ['side-fights', c.fights], ['side-refit', `Refit: ${c.refit}`], ['side-standing', c.standing]]) {
          const line = document.createElement('span');
          line.className = cls;
          line.textContent = text;
          b.append(line);
        }
        sides.append(b);
      }
      face('sides', 'CHOOSE A SIDE', 'Free to switch in the dock between runs · everything you own is shared');
    },
    /** The pause screen, over a sector of seed `of` (null over your base, before the run has started: the way back is to the hangar); `losing` while ending the run would lose a fleet battle (see run.js leavingLoses). */
    showPause(of, losing = null) {
      seed = of;
      pauseSub = of === null ? GROUND_SUB : LOSING_SUB[losing] ?? PAUSE_SUB;
      endRun.textContent = of === null ? 'Back to the hangar' : 'End run';
      loadout.hidden = of === null;
      pauseFace();
    },
    /** The run-over screen for summary `s`; `how.still` when it is a saved one shown on opening the page. */
    showSummary(s, how) {
      runOver.show(s, how);
      face('summary', 'RUN OVER', '');
      runOver.focus();
    },
    /** Show the screen again as it was, after a panel covered it. */
    show() {
      root.hidden = false;
    },
    hide() {
      root.hidden = true;
      controls.close(); // a rebind waiting for a key is dropped; the pause screen comes back on its own face
      // A button left focused would take Space (boost) as a press.
      if (root.contains(document.activeElement)) document.activeElement.blur();
    },
    setQuality(q) {
      quality.textContent = `Quality: ${q === 'low' ? 'Low' : 'High'}`;
    },
    /** The frame rate setting (see platform/loop.js frameRateOf). */
    setFrameRate(r) {
      frameRate.textContent = `Frame rate: ${r === 'display' ? 'Display' : r}`;
    },
    /** How much of Communion is shown: with `less`, no eyes, no plates, no beams, and your display keeps its words. The fight is the same. */
    setStrange(less) {
      strange.textContent = `Strange sights: ${less ? 'Less' : 'Full'}`;
    },
  };
}
