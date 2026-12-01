// Title, side-choice, pause and run-summary screens. The markup lives in the page template so the title
// shows while Three.js is still loading; this wires it up.
import { scoreText, signedText } from './hud.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, keyOf, keyText } from '../input/bindings.js';
import { MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS } from '../sim/loadout.js';
import { SHIPS, standingOf } from '../sim/progress.js';
import { RANK_TITLES, SIDES, SIDE_IDS, standingText } from '../sim/sides.js';
import { wornPaints } from '../gen/palettes.js';
import { createControls } from './controls.js';
import { warRows } from './warmodel.js';
import { summaryMaps } from './frontmapmodel.js';
import { drawFrontMap, mapTitle } from './frontmap.js';

const keysOf = (...actions) => actions.map(keyText).join(' / ');

/**
 * The bound keys the controls list names, per row: the secondary and module slots a ship can have, the side ability,
 * the consumables' use and switch, throttle, roll, boost, pause (Esc always pauses, so a rebound pause key shows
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
    pause: keyOf('pause') === 'Escape' ? 'Esc' : `${keyText('pause')} / Esc`,
    sound: keysOf('sound'),
    tuning: keysOf('tuning'),
  };
}

/**
 * The run summary's rows, label and value, in the order the screen lists them: the credits are the net, what the run
 * earned less what the warp shop was paid, so they may be below 0, with what the war paid; last, the mastery it earned
 * each ship it flew (in the order they earned it), the standing it earned its side, if any, with your title or the
 * rank this run promoted you to, and what it did to the war (see warmodel.js warRows).
 */
export function summaryRows(s) {
  const rows = [
    ['Score', s.newBest ? `${scoreText(s.score)} · NEW BEST` : scoreText(s.score)],
    ['Best', scoreText(s.best)],
    ['Sectors cleared', String(s.sectorsCleared)],
    ['Kills', String(s.kills)],
    ['Credits earned', signedText(s.credits)],
    ['From score', signedText(s.fromScore)],
    ['From sectors', signedText(s.fromSectors)],
    ['From chips', signedText(s.fromChips)],
  ];
  if (s.fromTwists > 0) rows.push(['From twists and bounties', signedText(s.fromTwists)]);
  if (s.fromRescues > 0) rows.push(['From rescues', signedText(s.fromRescues)]);
  if (s.fromWar > 0) rows.push(['From the war', signedText(s.fromWar)]);
  if (s.spent > 0) rows.push(['Warp shop', signedText(-s.spent)]);
  if (s.assisted) rows.push(['Assisted run', 'no best score']);
  for (const m of s.mastery) rows.push([`Mastery · ${SHIPS[m.ship].name}`, `+${m.gained} · ${m.reached ? `rank ${m.rank} reached` : `${m.points} points`}`]);
  const st = s.standing;
  if (st) rows.push([`Standing · ${SIDES[st.side].name}`, `+${st.gained} · ${st.reached ? `Promoted to ${RANK_TITLES[st.rank]} · ${st.points} standing` : standingText(st.points)}`]);
  rows.push(...warRows(s.war));
  return rows;
}

/** A colour as a number (0xrrggbb) as CSS writes it (#rrggbb). */
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

/**
 * The side-choice screen's cards, one per playable side: its name, who they are, how they fight, its refit, your
 * standing with it, and its look as three swatches of its first paint (hull, trim and lights, as CSS colours).
 */
export function sideCards(progress) {
  return SIDE_IDS.map((id) => {
    const s = SIDES[id], [paint] = wornPaints(id);
    return {
      id, name: s.name, blurb: s.blurb, fights: s.fights, refit: s.refitLine, standing: standingText(standingOf(progress, id)),
      swatches: [paint.body, paint.accent, paint.glow].map(css),
    };
  });
}

const PAUSE_SUB = 'Loadout changes apply at the next sector, or when you land';

export function createScreens(root, { onStart, onResume, onQuality, onLoadout, onEndRun, onContinue, onChooseSide, onBindings }) {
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
  const summaryList = summary.querySelector('dl');
  const summaryFront = summary.querySelector('.summary-front');
  const sides = root.querySelector('#sides');
  const quality = root.querySelector('#btn-quality');
  let onTitle = true;
  // The pause screen's Controls section: a rebind refreshes the controls list under it and goes to main.js to be saved.
  const controls = createControls(root.querySelector('#controls'), {
    onChange(bindings) {
      fillKeys();
      onBindings(bindings);
    },
    onClose: () => face('pause', 'PAUSED', PAUSE_SUB),
  });

  root.addEventListener('click', () => {
    if (onTitle) onStart();
  });
  root.querySelector('#btn-resume').addEventListener('click', onResume);
  quality.addEventListener('click', onQuality);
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
  root.querySelector('#btn-continue').addEventListener('click', (e) => {
    e.stopPropagation(); // what Continue opens may put the title up before this click reaches the screen
    onContinue();
  });

  /** Lay the screen out as one of its five faces. */
  function face(name, heading, subText) {
    onTitle = name === 'title';
    title.textContent = heading;
    sub.textContent = subText;
    keys.hidden = name === 'summary' || name === 'sides' || name === 'controls';
    if (name !== 'controls') controls.close();
    sides.hidden = name !== 'sides';
    action.hidden = name !== 'title';
    buttons.hidden = name !== 'pause';
    extra.hidden = name !== 'pause';
    summary.hidden = name !== 'summary';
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
    showPause() {
      face('pause', 'PAUSED', PAUSE_SUB);
    },
    showSummary(s) {
      summaryFront.replaceChildren();
      for (const map of summaryMaps(s.war)) { // the line moving to where this run left it; a war's end and the next front
        const figure = document.createElement('figure');
        figure.className = 'summary-map';
        const caption = document.createElement('figcaption');
        caption.textContent = mapTitle(map);
        figure.append(caption);
        drawFrontMap(figure, map, 'summary-front-map');
        summaryFront.append(figure);
      }
      summaryList.replaceChildren();
      for (const [label, value] of summaryRows(s)) {
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        summaryList.append(dt, dd);
      }
      summary.classList.toggle('best', s.newBest);
      face('summary', 'RUN OVER', `Reached sector ${s.sector}`);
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
  };
}
