// Title, side-choice, pause and run-summary screens. The markup lives in the page template so the title
// shows while Three.js is still loading; this wires it up.
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyOf, keyText } from '../input/bindings.js';
import { MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS } from '../sim/loadout.js';
import { standingOf } from '../sim/progress.js';
import { PLAYABLE_SIDES, SIDES, standingText } from '../sim/sides.js';
import { wornPaints } from '../gen/palettes.js';
import { createSettings } from './settings.js';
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

export function createScreens(root, { onStart, onResume, onLoadout, onEndRun, onContinue, onCapital, onBase, onChooseSide, onVolume, onSound, onNormal, onSample, onQuality, onFrameRate, onStrange, onBindings, onSettingsOpen, onSettingsClose }) {
  const title = root.querySelector('#screen-title');
  const sub = root.querySelector('.screen-sub');
  const keys = root.querySelector('.keys');
  const fillKeys = () => {
    for (const [group, text] of Object.entries(controlKeys())) keys.querySelector(`[data-keys="${group}"]`).textContent = text;
  };
  fillKeys();
  const action = root.querySelector('#screen-action');
  const buttons = root.querySelector('.screen-buttons');
  const summary = root.querySelector('#summary');
  const sides = root.querySelector('#sides');
  const settingsButton = root.querySelector('#btn-settings');
  let from = null; // what the settings page was opened over: what Back goes to
  let shown = 'title'; // the face the screen has
  let onTitle = true, seed = null, pauseSub = PAUSE_SUB;
  const pauseFace = () => face('pause', 'PAUSED', seed === null ? pauseSub : `${pauseSub}\nSector seed ${seed}`);
  const endRun = root.querySelector('#btn-endrun'), loadout = root.querySelector('#btn-loadout');
  const settings = createSettings(root.querySelector('#settings'), {
    onVolume, onSound, onNormal, onSample, onQuality, onFrameRate, onStrange,
    onBindings(bindings) {
      fillKeys();
      onBindings(bindings);
    },
    onBack: () => back(),
  });

  root.addEventListener('click', (e) => {
    if (onTitle && !e.target.closest('button')) onStart(); // a button on the title does its own thing
  });
  root.querySelector('#btn-resume').addEventListener('click', onResume);
  root.querySelector('#btn-loadout').addEventListener('click', onLoadout);
  root.querySelector('#btn-endrun').addEventListener('click', onEndRun);
  settingsButton.addEventListener('click', () => openSettings(settingsButton));
  sides.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-side]');
    if (b) onChooseSide(b.dataset.side);
  });
  const runOver = createRunOver(summary, { onContinue, onCapital, onBase });
  const inner = root.querySelector('.screen-inner');

  /** The settings page over the screen as it is, or over whatever covers it; `opener` takes the focus on the way back,
   *  and with none it is left nowhere. */
  function openSettings(opener) {
    if (settings.isOpen) return;
    from = { name: shown, heading: title.textContent, sub: sub.textContent, hidden: root.hidden, scroll: root.scrollTop, opener };
    face('settings', from.heading, from.sub);
    settings.open();
    onSettingsOpen?.();
  }

  /** From the settings page back to where it was opened from; false when it was not open. */
  function back() {
    if (!settings.isOpen) return false;
    face(from.name, from.heading, from.sub);
    root.hidden = from.hidden;
    root.scrollTop = from.scroll;
    if (from.opener) from.opener.focus();
    else document.activeElement?.blur();
    return true;
  }

  /** Lay the screen out as one of its faces. */
  function face(name, heading, subText) {
    const closing = settings.isOpen && name !== 'settings';
    shown = name;
    onTitle = name === 'title';
    title.textContent = heading;
    sub.textContent = subText;
    keys.hidden = name !== 'title' && name !== 'summary';
    if (closing) {
      settings.close();
      onSettingsClose?.();
    }
    sides.hidden = name !== 'sides';
    action.hidden = name !== 'title';
    buttons.hidden = name !== 'title' && name !== 'pause';
    for (const b of buttons.children) b.hidden = name === 'title' && b !== settingsButton;
    loadout.hidden ||= seed === null;
    summary.hidden = name !== 'summary';
    inner.hidden = name === 'summary' || name === 'settings'; // these lay the whole window out themselves
    root.classList.toggle('over', name === 'summary');
    root.classList.toggle('paused', name !== 'title'); // only the title takes a click anywhere
    root.hidden = false;
  }

  return {
    back,
    openSettings,
    setVolume: settings.setVolume,
    setQuality: settings.setQuality,
    /** The frame rate setting (see platform/loop.js frameRateOf). */
    setFrameRate: settings.setFrameRate,
    /** How much of Communion is shown: with `less`, no eyes, no plates, no beams, and your display keeps its words. The fight is the same. */
    setStrange: settings.setStrange,
    get inSettings() { return settings.isOpen; },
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
      back(); // the screen comes back on its own face, and a waiting rebind is dropped
      root.hidden = true;
      // A button left focused would take Space (boost) as a press.
      if (root.contains(document.activeElement)) document.activeElement.blur();
    },
  };
}
