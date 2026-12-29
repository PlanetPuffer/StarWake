// The dock: one screen between runs, and over the pause screen mid-run, with a tab per job. Its foot carries the side
// you fly for (its swatches, your title and standing) and, between runs, Switch side: a dialog over the dock with each
// side's card. Shop (amber) sells ships, upgrades, items, consumables and slots by category, one at a time from a rail
// (your side's gear and abilities only: see hangar.js shopCategories), as rows; the row chosen is told in the pane under
// the viewed ship turning: the one you fly, or another chosen in Ships, whose own upgrades and slots the shop then sells.
// Loadout (cyan) draws your ship from above as a blueprint, with a label on each open slot's hardware, the consumable kinds you carry under it
// (fixed from the pause screen, open aboard your capital), and beside them the chosen slot's cards and numbers. Between
// runs its sheet's heading is picked as a slot is, to choose which of your ships you fly: the only place for that (the
// Shop sells). Mid-run it is the run's ship and the run's own loadouts, never the saved ones.
// Encounters (violet) lists every enemy and structure, ??? until you have destroyed one, a page per side (each opening
// with the side, its shared types staged in its look; a side at war's named pilots on a page after it) and then a page
// per kind no side builds. The side pane shows the
// chosen one in action (its show: a tiny fight of the game's own sim against your ship, see render/show.js), arrows
// under it to step through its variants (and a boss's phases), and its card below them: what it is, how to beat it
// and where it is found.
// War (the ally blue) is the one home for the war, its pages on a rail: the Front (the front map at full size, see
// warmap.js, the campaign and the last ones, and both sides' rosters, a pilot's tile opening their dossier) and your
// Squadron (your side's pilots as rows to pick, and the chosen one's detail with the upgrades you can buy them).
// The foot holds your credits and best score, Reset progress (between runs) and Launch, or Resume mid-run. Buying
// and saving go through main.js, which hands the new progress back with `refresh`.
import { BROOD_STAKES, broodFile, broodUpgrades } from './broodmodel.js';
import { CONSUMABLE_IDS, ITEMS, MAX_LEVEL, itemFor } from '../sim/arsenal.js';
import { keyText } from '../input/bindings.js';
import { GIVEN_SHIP, armedLoadout, levelOf, ownedIds, shipStats } from '../sim/progress.js';
import { shipIn } from '../sim/capitalstate.js';
import { SIDES } from '../sim/sides.js';
import { AUTOSAVE_ID, MAX_NAME } from '../platform/savefmt.js';
import { kindOf, matchupLine } from '../sim/matchups.js';
import { addCounts, addSideCounts } from '../sim/encounters.js';
import { CLASS_NAMES, encounterFacts } from '../sim/encounterfacts.js';
import { entrySide, pageOf } from '../sim/encounterpages.js';
import { playerLook } from '../gen/playerlook.js';
import { UNKNOWN, stageOf, toUnveil } from './mystery.js';
import { createPreview } from '../render/preview.js';
import { createShowView } from '../render/show.js';
import { VIEWS, createCapitalView } from '../render/capitalview.js';
import { encounterVariants } from '../sim/encountervariants.js';
import { ownLine, rankTrack, shopCategories, sideBadge, switchCards } from './hangar.js';
import { SLOTTED, consumableSlots, loadoutRows, pickLoadout, row as itemRow } from './loadout.js';
import {
  SLOT_GROUPS, blueprintSlots, bossPhases, clockText, colorChip, damageKinds, destroyedLine, dockTabs, eliteBadge, encounterHeader, encounterPage, encounterRail, focusKey, foundLine, paneCaption,
  masteryPanel, pinLayout, shipChoices, shipSheet, stepVariant, tabStep, timesDefeated, variantBar, viewAfter,
} from './dockmodel.js';
import { capitalTab } from './capitalmodel.js';
import { createBaseMap } from './basemap.js';
import { dossier, pilotShown, pilotTiles, rosterTiles, shownPilot } from './pilotsmodel.js';
import { MATE_STAKES, mateUpgrades, squadPicker, warPages } from './squadmodel.js';
import { warTabView } from './frontmapmodel.js';
import { drawWarMap, mapTitle } from './warmap.js';
import { drawLogTab, logTab } from './log.js';
import { storyNotes, voyageRank } from '../sim/voyage.js';
import { RELICS, relicFitted, relicsOf } from '../sim/storyrelics.js';
import { scoreText } from './figures.js';

const PIN_INSET = 12;  // px from the blueprint's edge to its labels
const UNAVAILABLE = {  // why the preview draws nothing, for each status that draws nothing
  none: 'this browser has no WebGL.',
  lost: 'the graphics context was lost.',
};
const SVG = 'http://www.w3.org/2000/svg';

/** A tab's element id, which the tab panel is labelled by. */
const tabId = (id) => `dock-tab-${id}`;

/** The Encounters page shown's element id, which its page buttons control. */
const PAGE_ID = 'enc-page';

/** A multiplier as the Encounters tab writes it: ×1.5, ×0.75, ×1. */
const times = (m) => `×${m}`;

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

const svg = (tag, parent, attrs) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.appendChild(e);
  return e;
};

function button(parent, cls, text, data, { pressed = null, disabled = false } = {}) {
  const b = el('button', cls, parent, text);
  b.type = 'button';
  Object.assign(b.dataset, data);
  if (pressed !== null) b.setAttribute('aria-pressed', String(pressed));
  b.disabled = disabled;
  return b;
}

/** Button `b` asks more than you have: aria-disabled, not disabled, so it keeps the focus and its press is refused aloud. */
function fallShort(b) {
  b.setAttribute('aria-disabled', 'true');
  b.classList.add('short');
}

/**
 * A ship sheet (see dockmodel.js shipSheet) into `parent`. In full, its slots and carry, its traits as callouts and its
 * signature track over the bars, each with an outline to what level 5 gives; `compact` (the Loadout tab's band), its
 * traits as chips naming their rule on hover and focus, and the bars without outlines; its heading is a button where
 * `pick` (`{ pressed }`) is given, to choose the ship by, as a slot's pin is. Each bar is scaled to the
 * fleet's best, with a tick at the fleet's average base; what a perk takes off the base shows as a cut. A swing-wing ship's
 * two stances stand side by side under its name.
 */
function drawSheet(parent, sheet, compact, pick = null) {
  const head = pick
    ? button(parent, 'sheet-head sheet-pick', '', { act: 'slot', group: 'ship', index: '0' }, { pressed: pick.pressed })
    : el('div', 'sheet-head', parent);
  if (pick) head.setAttribute('aria-label', `${sheet.name}, ${sheet.role}: choose your ship`);
  el('span', 'sheet-name', head, sheet.name);
  el('span', 'sheet-role', head, sheet.role);
  if (!compact) el('span', 'sheet-layout', head, [sheet.layout, sheet.carry].filter(Boolean).join(' · '));
  if (sheet.stances) {
    const table = el('table', 'sheet-stances', parent), names = el('tr', '', table);
    for (const h of ['', 'Folded', 'Open']) el(h ? 'th' : 'td', '', names, h);
    for (const s of sheet.stances) {
      const row = el('tr', '', table);
      el('th', '', row, s.label);
      for (const k of ['folded', 'open']) el('td', s.best === k ? 'best' : '', row, s[k]);
    }
  }
  if (compact) {
    const chips = el('div', 'sheet-chips', parent);
    for (const t of sheet.traits) {
      const chip = el('span', 'sheet-chip', chips, t.name);
      chip.tabIndex = 0;
      chip.dataset.rule = t.rule;
      chip.setAttribute('aria-label', `${t.name}: ${t.rule}`);
    }
  } else {
    for (const t of sheet.traits) {
      const callout = el('div', 'sheet-trait', parent);
      el('span', 'sheet-trait-name', callout, t.name);
      el('span', 'sheet-trait-rule', callout, t.rule);
    }
    if (sheet.signature) el('div', 'sheet-signature', parent, sheet.signature);
  }
  const rows = el('div', 'sheet-rows', parent);
  for (const r of sheet.rows) {
    const row = el('div', `sheet-row${r.above ? ' above' : ''}`, rows);
    row.dataset.stat = r.stat;
    el('span', 'sheet-label', row, r.label);
    const bar = el('span', 'sheet-bar', row);
    bar.setAttribute('aria-hidden', 'true');
    const at = (v) => `${(v / r.scale) * 100}%`;
    if (!compact) el('span', 'bar-most', bar).style.width = at(r.most);
    el('span', 'bar-base', bar).style.width = at(Math.min(r.base, r.now));
    Object.assign(el('span', 'bar-now', bar).style, { left: at(r.base), width: at(Math.max(0, r.now - r.base)) });
    if (r.now < r.base) Object.assign(el('span', 'bar-cut', bar).style, { left: at(r.now), width: at(r.base - r.now) }); // what a perk takes off
    el('span', 'bar-next', bar).style.left = at(r.now);
    el('span', 'bar-mean', bar).style.left = at(r.mean);
    el('span', 'sheet-value', row, r.value);
  }
}
/**
 * Ship `ship`'s mastery panel (see dockmodel.js masteryPanel) into `parent`, its toggles told apart from another
 * copy's by `where`: the bar toward the next rank with its line, then each rank with its two perks as toggles, the
 * chosen one pressed, a rank not reached greyed with the mastery it comes at. Nothing for a ship with none (null).
 */
function drawMastery(parent, panel, ship, where) {
  if (!panel) return;
  const box = el('div', 'mastery', parent);
  el('div', 'mastery-head', box, 'Mastery');
  const bar = el('div', 'mastery-bar', box);
  bar.setAttribute('aria-hidden', 'true');
  el('span', 'mastery-fill', bar).style.width = `${panel.fill * 100}%`;
  el('div', 'mastery-text', box, panel.text);
  for (const r of panel.ranks) {
    const rank = el('div', `mastery-rank${r.reached ? '' : ' unreached'}`, box);
    const name = el('div', 'mastery-rank-name', rank, r.reached ? `Rank ${r.rank}` : `Rank ${r.rank} · At ${r.at} mastery`);
    name.id = `mastery-${where}-${r.rank}`;
    const perks = el('div', 'mastery-perks', rank);
    perks.setAttribute('role', 'group');
    perks.setAttribute('aria-labelledby', name.id);
    for (const p of r.perks) {
      const data = { act: 'perk', key: `perk:${where}:${r.rank}:${p.choice}`, ship, rank: String(r.rank), choice: p.choice };
      const b = button(perks, 'mastery-perk', undefined, data, { pressed: p.chosen, disabled: !r.reached });
      el('span', 'perk-name', b, p.name);
      el('span', 'perk-rule', b, p.rule);
    }
  }
}

/**
 * `tuning` is the live tuning, so the numbers shown are the ones the ship flies with. `onBuy(purchase)`,
 * `onUnveiled()` (the ship the story gave has been unveiled: main.js saves it and redraws the dock), `onChooseShip(id)`, `onChooseSide(id)`, `onChoosePerk(ship, rank, choice)`, `onPickMate(id)` (a pilot of your side into or out of your squadron), `onFitRelic(id)` (a relic in, or out), `onBuyMate(id, track)` (a squadron upgrade
 * for a pilot of your side, see squadron.js buyMate) and `onReset()` (after the player confirms) ask main.js to change the progress; it then calls
 * `refresh`. `onLoadout(loadout)` gets the flown ship's loadout after every slot pick (the saved one between runs, the
 * run's mid-run; main.js keeps it): the pick applied to what it was (see loadout.js pickLoadout), so another side's gear
 * in another slot is kept; `draft` shows it armed. `onLaunch()` starts a run and `onResume()` flies on mid-run (aboard,
 * back to the bay). `rate(idle)` is the frames a second its preview draws at (see preview.js). Esc is main.js's: mid-run it goes back to the pause screen, or aboard to the bay.
 */
export function createDock(root, { tuning, onBuy, onRefused, onChooseShip, onChooseSide, onChoosePerk, onPickMate = () => {}, onFitRelic = () => {}, onBuyMate = () => {}, onFix = () => {}, onImprove = () => {}, onBuyOwn = () => {}, onBase = () => {}, onReset, onLaunch, onResume, onLoadout, onViewCity = () => {}, onUnveiled = () => {}, rate, saves = null }) {
  let progress = null, draft = null, midRun = false, tab = 'shop', confirming = false;
  let aboard = false;    // mid-run, landed on your capital: a pick is a refit at once, and the consumable kinds are open
  let inMaw = false;     // …and that capital the Hive-ark, whose maw the way back is named for
  let flown = null;      // the ship flown: the hangar's selected one between runs, the run's own mid-run
  let loadouts = null;   // every owned ship's loadout (the saved ones between runs, the run's mid-run); `draft` is the flown one's, armed
  let lifting = null;    // while the ship nobody knew is unveiled: `{ done, stop }`
  let viewed = null;     // the ship the Shop shows and sells upgrades for: the flown one until another is picked
  let run = null;  // mid-run, the run so far (run.js runSoFar: { defeated, elites, sideDefeats, battlesWon, voyage }), banked only when it ends
  let seen = null; // what the Encounters and Log tabs count: the banked record, with the run so far mid-run
  let carrying = null; // mid-run, the run's consumables as carried now (see consumables.js)
  let selected = { group: 'primary', index: 0 }; // the Loadout tab's chosen slot (or `ship`, the ships themselves)
  let listed = '';       // what the Loadout's side column last listed, so a redraw of the same keeps its scroll
  let cards = new Map(); // the shop's cards by key, as last drawn (every category's, so the pane's button finds its card)
  let shopCat = null;    // the Shop's category shown (see hangar.js shopCategories); null: the first
  let shopPick = null;   // the key of the Shop row chosen (`rank:<n>` a rank on the track), told in the pane; null: the category's first
  let switching = false; // the Switch side dialog is open
  let savesOpen = false; // the Saves dialog is open (only with `saves`, the save slots the server keeps; see main.js)
  let savesList = null;  // its list as last fetched ({ ok, saves } or { ok: false, message }), null while it loads
  let savesNote = '';    // its one status line: what was just done, or why it was not
  let savesAsk = null;   // a Load or Overwrite waiting for its confirm: { act, id, name }
  let savesName = '';    // what is typed in its New save box
  let savesBusy = false; // a request is in flight: its buttons wait
  let track = null;      // your side's rank track as last drawn (see hangar.js rankTrack), for the pane to tell a rank
  let refocus = null;    // a selector to focus after the next redraw, where the button pressed is gone (a side chosen, the Shop link)
  let shopCats = null;   // the Shop's categories as this redraw has them (see hangar.js shopCategories)
  let preview = null;    // made on first open, so there is a WebGL context only once the dock is used
  let shownKey = '';     // what the preview shows, so a redraw that changes nothing rebuilds nothing
  let look = null;       // { plan, palette } of the ship as it launches
  let pins = [];         // the blueprint's labels: blueprintSlots entries with their buttons
  let page = null;       // the Encounters tab's page shown (see encounterpages.js)
  let entry = null;      // its chosen entry (one you have defeated), or null…
  let entryPage = null;  // …and the page it was chosen on, whose side's look it is staged in
  let variant = 0;      // which of its variants (encounterVariants) the preview shows
  let phase = 1;         // which of a boss's phases its show is staged in
  let cardEntry = null;  // the entry whose card the pane last drew, so a new one's card starts at its top
  let pilotPick = null;  // the Pilots pages' chosen pilot (`pilot:<id>`), or null: the first of the page shown (see pilotOnShow)
  let warPick = null;    // the War tab's chosen pilot (`pilot:<id>`), whose dossier it draws under the rosters, or null
  let warPage = 'front'; // the War tab's page shown (see squadmodel.js warPages)
  let chapterPick = null; // the Log tab's chosen chapter (see log.js logTab), or null: the last reached
  let capital = null;    // the Capital tab as this redraw has it (see capitalmodel.js capitalTab)
  let capitalPick = null; // its chosen part (an id), or null: the first broken
  let capitalShown = null; // the view of the ship it plays (see capitalview.js), while shownKey says it is played
  let squadPick = null;  // the Squadron page's chosen pilot (an id), whose detail it draws beside the rows; null: the first picked

  // The frame is built once; the tabs, body and foot are redrawn on each change, keeping scroll and focus.
  const box = el('div', 'dock-box', root);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Dock');
  const head = el('div', 'dock-head', box);
  el('h2', null, head, 'Dock');
  const clock = el('div', 'bay-clock', head); // aboard: the bay's clock (see main.js), kept by setClock across redraws
  clock.hidden = true;
  const tabBar = el('div', 'dock-tabs', head);
  tabBar.setAttribute('role', 'tablist');
  const main = el('div', 'dock-main', box);
  const body = el('div', 'dock-body', main);
  body.id = 'dock-panel';
  body.setAttribute('role', 'tabpanel');
  const pane = el('div', 'dock-pane', main);
  const stage = el('div', 'dock-stage', pane); // the preview's box on the Shop and Encounters tabs
  const caption = el('div', 'dock-pane-caption', pane);
  const detailBox = el('div', 'shop-detail', pane); // Shop: the row chosen, told in full with the button that buys it
  detailBox.id = 'shop-detail';
  const bar = el('div', 'enc-bar', pane);       // Encounters: the arrows, and the variant shown between them
  const arrow = (text, dir, label) => {
    const b = button(bar, 'enc-step', text, { act: 'variant', dir });
    b.setAttribute('aria-label', label);
    return b;
  };
  const prevArrow = arrow('‹', '-1', 'Previous variant');
  const barLabel = el('span', 'enc-variant', bar); // the one live part: read out as it changes, without the arrows
  barLabel.setAttribute('aria-live', 'polite');
  const nextArrow = arrow('›', '1', 'Next variant');
  const phases = el('div', 'enc-phases', pane); // Encounters: a boss's phase stepper (empty for anything else)
  const cardBox = el('div', 'enc-card', pane);  // Encounters: the chosen entry's card, scrolling on its own
  cardBox.id = 'enc-card';
  const sheetBox = el('div', 'dock-sheet', pane); // Shop: the viewed ship's sheet and mastery, under it
  let paneSheet = null; // the sheet drawn there (see dockmodel.js shipSheet), for lightSheet
  const foot = el('div', 'dock-foot', box);
  const dialog = el('div', 'side-dialog', box); // Switch side: every side's card over the dock
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', 'Switch side');
  dialog.hidden = true;
  const savesDialog = el('div', 'side-dialog saves-dialog', box); // Saves: the slots, with Load, Overwrite and New save
  savesDialog.setAttribute('role', 'dialog');
  savesDialog.setAttribute('aria-modal', 'true');
  savesDialog.setAttribute('aria-label', 'Saves');
  savesDialog.hidden = true;
  const sizes = new ResizeObserver(() => fit());
  let cameFrom = 'shop'; // the tab left for Cairn, where Esc goes back to
  const baseMap = createBaseMap({
    onAct: (act) => onBase(act),
    onRefused,
    onLeave() {
      tab = cameFrom;
      render();
      tabBar.querySelector(`[data-tab="${tab}"]`)?.focus();
    },
  });
  let watched = true; // the window has the focus (see setWatched)

  /** What this tab's preview can't show and why, or null when it can. */
  const unavailable = () => (Object.hasOwn(UNAVAILABLE, preview.status) ? `${TABS[tab].subject} unavailable: ${UNAVAILABLE[preview.status]}` : null);

  /** The preview pane's note, while the ship can't be shown in it. */
  function drawPaneNote() {
    stage.querySelector('.dock-pane-note')?.remove();
    if (unavailable()) el('p', 'dock-pane-note', stage, unavailable());
  }

  /** The tab bar. A closed tab (the shop mid-run) is aria-disabled rather than disabled, so a screen reader still names it. */
  function drawTabs() {
    tabBar.replaceChildren();
    for (const t of dockTabs({ midRun })) {
      const b = button(tabBar, 'dock-tab', t.label, { act: 'tab', tab: t.id });
      b.id = tabId(t.id);
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', body.id);
      b.setAttribute('aria-selected', String(t.id === tab));
      if (t.disabled) b.setAttribute('aria-disabled', 'true');
      b.tabIndex = t.id === tab ? 0 : -1;
    }
    body.setAttribute('aria-labelledby', tabId(tab));
  }

  function drawFoot() {
    foot.replaceChildren();
    const wallet = el('div', 'dock-wallet', foot);
    for (const [label, value] of [['Credits', scoreText(progress.credits)], ['Best', scoreText(progress.best)], ...(progress.bestGiven > 0 ? [['Best in the Starwake', scoreText(progress.bestGiven)]] : [])]) {
      const item = el('span', 'dock-stat', wallet);
      el('span', 'dock-stat-label', item, label);
      el('span', 'dock-stat-value', item, value);
    }
    drawSide(wallet); // your side and title, where the rank was
    const actions = el('div', 'dock-actions', foot);
    if (!midRun && confirming) {
      el('span', 'dock-confirm', actions, "Really reset? Credits, ships, upgrades (your squadron's too) and what you built at Cairn all go. Encounters, the log, mastery, your side and standing, and your pilots' experience, are kept.");
      button(actions, 'dock-yes', 'Yes', { act: 'reset-yes' });
      button(actions, null, 'No', { act: 'reset-no' }).focus();
    } else if (!midRun) {
      const city = button(actions, 'dock-view', 'View city', { act: 'view-city' });
      city.setAttribute('aria-keyshortcuts', 'V');
      city.title = 'View city (V)';
      if (saves) {
        const b = button(actions, 'dock-saves', 'Saves', { act: 'saves' });
        b.setAttribute('aria-haspopup', 'dialog');
        b.setAttribute('aria-expanded', String(savesOpen));
      }
      button(actions, null, 'Reset progress', { act: 'reset' });
    }
    button(foot, 'dock-launch', aboard ? `Back to the ${inMaw ? 'maw' : 'bay'}` : midRun ? 'Resume' : 'Launch', { act: midRun ? 'resume' : 'launch' });
  }

  /**
   * The ship as it would launch, rebuilt in the preview only when it changed: on the Shop the viewed one with its own
   * loadout, on the Loadout tab the flown one.
   */
  function updateLook() {
    const id = tab === 'shop' ? viewed : flown;
    if (id === UNKNOWN) return showUnknown();
    const ship = shipStats(progress, id);
    const loadout = id === flown ? draft : armedLoadout(progress, loadouts[id] ?? null, id);
    const guns = relicFitted(progress) === 'twoguns';
    const key = JSON.stringify(['ship', ship.id, ship.seed, ship.side, ship.perks.dress, ship.turrets?.count, ship.rack?.count, loadout, guns]); // the side and a Colonel's dress are its paint, Twin mounts its sponsons, Fourth slot the knot on its tail
    if (key === shownKey) return;
    shownKey = key;
    look = playerLook(ship, loadout);
    preview.show(look.plan, look.palette, { guns });
  }

  /** The ship nobody knows, all black (render/mysteryship.js), as far out of it as the story has brought it. */
  function showUnknown() {
    const key = JSON.stringify([UNKNOWN, stageOf(progress), progress.side]);
    if (key === shownKey) return;
    shownKey = key;
    const ship = shipStats(progress, GIVEN_SHIP);
    preview.showUnknown(playerLook(ship, armedLoadout(progress, loadouts[GIVEN_SHIP] ?? null, GIVEN_SHIP)), stageOf(progress));
  }

  /**
   * It is won, and the hangar opens for the first time since: the Shop on it, and the black peels away; then, or at any
   * key, its name and numbers stand there (`onUnveiled` saves that they have been).
   */
  function unveil() {
    tab = 'shop';
    shopCat = 'ships';
    viewed = UNKNOWN;
    const done = () => {
      if (!lifting) return;
      document.removeEventListener('keydown', skip, true);
      lifting = null;
      onUnveiled();
    };
    const skip = (e) => {
      e.preventDefault();
      e.stopPropagation();
      preview.settle();
    };
    lifting = { done, stop: () => { document.removeEventListener('keydown', skip, true); lifting = null; } };
    document.addEventListener('keydown', skip, true);
  }

  /** The side whose look the chosen entry is staged in: its page's, where that side builds it (null for none). */
  const entrySideOf = () => (entry ? entrySide(entryPage, entry) : null);

  /** The chosen entry's variants, as its page's side builds it (none with no entry). */
  const variantsOf = () => (entry ? encounterVariants(entry, seen.elites, entrySideOf()) : []);

  /** The pilot a Pilots page shows in the pane, in the entry's place (`pilot:<id>`): null on any other page, or with none. */
  function pilotOnShow() {
    const shown = pageOf(page);
    return shown.kind === 'pilots' ? shownPilot(pilotTiles(progress, shown.side).tiles, pilotPick) : null;
  }

  /**
   * The chosen entry's show at its current variant and phase (or nothing), against your ship as it would launch:
   * staged afresh only when one of those, the ship or the loadout changed.
   */
  function updateShow() {
    const tile = pilotOnShow(), ship = shipStats(progress, flown);
    const pilot = tile && pilotShown(progress, tile).pilot;
    const id = pilot ? null : entry, shown = pilot ? null : variantsOf()[variant];
    const key = JSON.stringify(['show', id, shown?.key ?? null, phase, pilot, ship, draft]);
    if (key === shownKey) return;
    shownKey = key;
    const staging = { id, variant: shown, phase, pilot, ship, loadout: draft, tuning };
    if (pilot || shown) preview.play((compile, bake) => createShowView({ ...staging, compile, bake }));
    else preview.clear();
  }

  /** How many of `id` you have destroyed. */
  const defeatedCount = (id) => timesDefeated(seen.defeated, id);

  /** The Shop pane's ship sheet and mastery panel, for the viewed ship, under the turning ship. */
  function drawPaneSheet() {
    sheetBox.replaceChildren();
    const shown = tab === 'shop' && (shopCat === 'ships' || shopCat === 'upgrades'); // the ship's own numbers, where they are what is sold
    sheetBox.hidden = !shown;
    paneSheet = shown ? shipSheet(progress, viewed) : null;
    if (!paneSheet) return;
    drawSheet(sheetBox, paneSheet, false);
    drawMastery(sheetBox, masteryPanel(progress, viewed), viewed, 'pane');
  }

  /**
   * Light the part of the pane sheet's bars the next level of `track` would add (a track card hovered or focused), or
   * none for null.
   */
  function lightSheet(track) {
    if (!paneSheet) return;
    for (const rowEl of sheetBox.querySelectorAll('.sheet-row')) {
      const r = paneSheet.rows.find((x) => x.stat === rowEl.dataset.stat);
      const next = track ? r.next[track] : undefined;
      const lit = next !== undefined && next > r.now;
      rowEl.classList.toggle('lit', lit);
      rowEl.querySelector('.bar-next').style.width = lit ? `${((next - r.now) / r.scale) * 100}%` : '0';
    }
  }

  /** The variant bar: the chosen entry and the variant shown, with arrows either side when it has several. */
  function drawBar() {
    const tile = pilotOnShow(), variants = tile ? [] : variantsOf();
    prevArrow.hidden = nextArrow.hidden = variants.length < 2;
    const text = tile ? pilotShown(progress, tile).label : entry ? variantBar(encounterFacts(entry).name, variants, variant) : 'Nothing destroyed yet';
    if (barLabel.textContent !== text) barLabel.textContent = text; // written, so read out, only when it changes
  }

  /** Under the bar, for a boss: a button per phase its show can be staged in, the one shown pressed. */
  function drawPhases() {
    phases.replaceChildren();
    const list = entry && !pilotOnShow() ? bossPhases(entry) : [];
    if (!list.length) return;
    el('span', 'enc-phases-label', phases, 'Phase');
    for (const n of list) {
      const b = button(phases, 'enc-phase', String(n), { act: 'phase', phase: String(n) }, { pressed: n === phase });
      b.setAttribute('aria-label', `Phase ${n}`);
    }
  }

  /** The foot's side: its swatches, name, your title and standing toward the next rank; Switch side between runs. */
  function drawSide(parent) {
    const sideBox = el('div', 'dock-side', parent);
    const b = sideBadge(progress);
    const tag = el('div', 'dock-side-tag', sideBox);
    if (b) {
      const sw = el('span', 'dock-side-swatches', tag);
      for (const c of b.swatches) el('span', 'dock-swatch', sw).style.background = c;
      el('span', 'dock-side-name', tag, b.name);
      el('span', 'dock-side-rank', tag, `${b.title} · ${b.points} standing${b.next ? ` · ${b.next}` : ''}`);
    } else el('span', 'dock-side-name', tag, 'No side yet');
    if (!midRun) {
      const sw = button(sideBox, 'dock-switch', b ? 'Switch side' : 'Choose a side', { act: 'switch' });
      sw.setAttribute('aria-haspopup', 'dialog');
      sw.setAttribute('aria-expanded', String(switching));
    }
  }

  /** The Switch side dialog: each side's card (see hangar.js switchCards), the one you fly for marked, and Close. */
  function drawDialog() {
    dialog.hidden = !switching;
    dialog.replaceChildren();
    for (const part of [head, main, foot]) { // the dock behind the dialog takes no focus and no clicks while it is open
      if (switching || savesOpen) part.setAttribute('inert', '');
      else part.removeAttribute('inert');
    }
    if (!switching) return;
    const inner = el('div', 'side-dialog-box', dialog);
    const top = el('div', 'side-dialog-head', inner);
    el('h3', null, top, 'Switch side');
    button(top, 'side-dialog-close', 'Close', { act: 'switch-close' });
    el('p', 'side-dialog-note', inner, 'Free between runs. Everything you own is shared; each side keeps its own standing and ranks.');
    const grid = el('div', 'side-dialog-cards', inner);
    for (const c of switchCards(progress)) {
      const card = el('div', 'hcard switch-card owned', grid); // every side is open to you: none dimmed
      card.classList.toggle('chosen', c.chosen);
      el('span', 'card-name', card, c.name);
      el('span', 'card-blurb', card, c.blurb);
      el('span', 'card-effect', card, c.effect);
      el('span', 'card-level', card, c.standing);
      if (c.war) el('span', 'card-effect card-war', card, c.war);
      if (c.ship) el('span', 'card-effect', card, c.ship);
      const b = button(card, 'hcard-buy', c.label, { act: c.action ?? 'none', key: c.key });
      b.disabled = c.action === null;
    }
  }

  /** A save's date as the player's own clock writes it. */
  const whenText = (ms) => new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  /**
   * The Saves dialog: a New save box and a row per file in the saves folder (name, when, credits, best, side, ships)
   * with Load and Overwrite, each asking first; the Autosave has Load only, and a file that is not a readable save is
   * listed as such with nothing to press. The status line is read out as it changes.
   */
  function drawSaves() {
    savesDialog.hidden = !savesOpen;
    const was = savesDialog.contains(document.activeElement) ? document.activeElement : null; // the redraw must not drop the focus (Esc and the Tab trap live in this dialog)
    const wasKey = was && (was.dataset.act ? `[data-act="${was.dataset.act}"]${was.dataset.id ? `[data-id="${was.dataset.id}"]` : ''}` : was.classList[0] ? `.${was.classList[0]}` : null);
    savesDialog.replaceChildren();
    if (!savesOpen) return;
    const inner = el('div', 'side-dialog-box', savesDialog);
    const top = el('div', 'side-dialog-head', inner);
    el('h3', null, top, 'Saves');
    button(top, 'side-dialog-close saves-close', 'Close', { act: 'saves-close' });
    el('p', 'side-dialog-note', inner, 'Kept in the saves folder beside the game, shared by every port. The game also writes the Autosave after each run. Loading replaces your current game; a copy of it is kept first as “Before last load”.');
    const status = el('p', 'saves-note', inner, savesNote);
    status.setAttribute('role', 'status');
    const form = el('div', 'saves-new', inner);
    const input = el('input', 'saves-name', form);
    input.type = 'text';
    input.maxLength = MAX_NAME;
    input.placeholder = 'Name for a new save';
    input.value = savesName;
    input.setAttribute('aria-label', 'Name for a new save');
    input.addEventListener('input', () => { savesName = input.value; });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      createSave();
    });
    button(form, 'saves-create', 'New save', { act: 'saves-new' }, { disabled: savesBusy });
    const list = el('ul', 'saves-list', inner);
    if (savesList === null) el('li', 'saves-empty', list, 'Looking in the saves folder…');
    else if (!savesList.ok) el('li', 'saves-empty', list, savesList.message);
    else if (savesList.saves.length === 0) el('li', 'saves-empty', list, 'No saves yet. Name one above to keep this game.');
    else {
      for (const sv of savesList.saves) {
        const row = el('li', 'saves-row', list);
        if (sv.unreadable) {
          row.classList.add('unreadable');
          el('span', 'saves-name-text', row, `${sv.id}.json`);
          el('span', 'saves-meta', row, `Unreadable: ${sv.message}`);
          continue;
        }
        const info = el('div', 'saves-info', row);
        el('span', 'saves-name-text', info, sv.name);
        const side = sv.side && Object.hasOwn(SIDES, sv.side) ? SIDES[sv.side].short : 'no side';
        el('span', 'saves-meta', info, `${whenText(sv.savedAt)} · Credits ${scoreText(sv.credits)} · Best ${scoreText(sv.best)} · ${side} · ${sv.ships} ${sv.ships === 1 ? 'ship' : 'ships'}`);
        const acts = el('div', 'saves-actions', row);
        if (savesAsk?.id === sv.id) {
          const load = savesAsk.act === 'load';
          el('span', 'dock-confirm', acts, load ? `Replace your current game with “${sv.name}”?` : `Write your current game over “${sv.name}”?`);
          button(acts, 'dock-yes saves-yes', 'Yes', { act: 'saves-yes' }, { disabled: savesBusy });
          button(acts, 'saves-no', 'No', { act: 'saves-no' });
        } else {
          button(acts, 'saves-load', 'Load', { act: 'saves-load', id: sv.id, name: sv.name }, { disabled: savesBusy });
          if (sv.id !== AUTOSAVE_ID) button(acts, 'saves-over', 'Overwrite', { act: 'saves-over', id: sv.id, name: sv.name }, { disabled: savesBusy });
        }
      }
    }
    if (was) {
      const back = (wasKey && savesDialog.querySelector(wasKey) && !savesDialog.querySelector(wasKey).disabled ? savesDialog.querySelector(wasKey) : null) ?? savesDialog.querySelector('.saves-close');
      back.focus({ preventScroll: true });
      if (back === input) input.setSelectionRange(input.value.length, input.value.length);
    }
  }

  /** Fetch the list again and redraw (kept if the dialog was closed meanwhile). */
  async function loadSaves() {
    const r = await saves.list();
    if (!savesOpen) return;
    savesList = r;
    render();
  }

  /** Run one save action, then say how it went and redraw. */
  async function saveAction(fn, done) {
    savesBusy = true;
    savesAsk = null;
    render();
    const r = await fn();
    savesBusy = false;
    if (!savesOpen) return;
    savesNote = r.ok ? done : r.message;
    if (r.ok) savesName = r.keepName ? savesName : '';
    render();
    if (r.ok) loadSaves();
  }

  function createSave() {
    if (savesBusy) return;
    const name = savesName;
    saveAction(async () => {
      const r = await saves.create(name);
      return r.ok ? { ...r } : { ...r, keepName: true };
    }, 'Saved.');
  }

  /** The Shop's category shown: the one chosen, else the first. */
  const categoryOf = (cats) => cats.find((c) => c.id === shopCat) ?? cats[0];

  /**
   * The Shop: the rail of categories (see hangar.js shopCategories) and the one shown, as rows: a row an item, its
   * name and a line on it (its effect, else its blurb) on the button that chooses it, its level as pips, and the button
   * that buys it. On your side's, the rank track first. A narrow window's ship sheet as a band, the pane being short.
   */
  function drawShop() {
    const cats = shopCats;
    const cat = categoryOf(cats);
    shopCat = cat.id;
    cards = new Map(cats.flatMap((c) => c.sections.flatMap((s) => s.cards.map((x) => [x.key, x]))));
    const rankPicked = cat.id === 'side' && /^rank:\d+$/.test(shopPick ?? '');
    if (cat.id === 'ships') shopPick = `ship:${viewed}`; // the ship row told is always the ship viewed (its sheet, its upgrades)
    else if (!rankPicked && !cat.sections.some((s) => s.cards.some((x) => x.key === shopPick))) shopPick = cat.sections[0]?.cards[0]?.key ?? null;
    const shop = el('div', 'shop', body);
    const rail = el('nav', 'shop-rail', shop);
    rail.setAttribute('aria-label', 'Shop categories');
    let group = null;
    for (const c of cats) {
      if (c.group !== group) el('h4', 'shop-group', rail, (group = c.group));
      const b = button(rail, 'shop-cat', '', { act: 'cat', cat: c.id }, { pressed: c.id === cat.id });
      el('span', 'shop-cat-name', b, c.title);
      el('span', 'shop-cat-count', b, String(c.count));
    }
    const list = el('div', 'shop-list', shop);
    if (cat.id === 'ships' || cat.id === 'upgrades') {
      const band = el('div', 'dock-band shop-band', list); // a narrow window's sheet and mastery, the pane being short
      drawSheet(band, shipSheet(progress, viewed), true);
      drawMastery(band, masteryPanel(progress, viewed), viewed, 'band');
    }
    if (cat.id === 'side') drawTrack(list, rankTrack(progress));
    for (const section of cat.sections) {
      const sectionEl = el('section', 'dock-section', list);
      el('h3', null, sectionEl, section.title);
      const rows = el('div', 'shop-rows', sectionEl);
      for (const c of section.cards) drawRow(rows, c);
    }
  }

  /** A Shop row for card `c`: the button that chooses it (its name and a line on it), its level, the button that buys it. */
  function drawRow(rows, c) {
    const row = el('div', 'shop-row', rows);
    if (c.key.startsWith('track:')) row.dataset.track = c.key.slice('track:'.length); // its hover lights the sheet
    row.classList.toggle('owned', c.owned);
    row.classList.toggle('chosen', c.chosen);
    row.classList.toggle('picked', c.key === shopPick);
    const pick = button(row, 'shop-pick', '', { act: 'card', pick: c.key }, { pressed: c.key === shopPick });
    pick.setAttribute('aria-controls', detailBox.id);
    el('span', 'card-name', pick, c.name);
    el('span', 'shop-row-line', pick, c.effect ?? c.blurb);
    const lv = el('span', 'shop-row-level', row); // an owned item's level as pips; a locked one's button says so
    if (c.maxLevel !== null && c.level !== null && c.owned) {
      lv.setAttribute('aria-label', `Level ${c.level} of ${c.maxLevel}`);
      for (let i = 1; i <= c.maxLevel; i++) el('i', i <= c.level ? 'pip on' : 'pip', lv);
    } else if (c.held !== undefined) lv.textContent = `Held ${c.held}`;
    if (c.label === null) return; // nothing to buy: the ship nobody knows
    const b = button(row, 'hcard-buy', c.label, { act: c.action ?? 'none', key: c.key });
    b.disabled = c.action === null;
    if (c.action === 'buy' && !c.affordable) fallShort(b);
  }

  /**
   * Your side's rank track: a dot a rank, the earned ones filled, each a button that tells its rank in the pane (its
   * perks and what it unlocks), and the next named with what it unlocks.
   */
  function drawTrack(parent, t) {
    if (!t) return;
    track = t;
    const box = el('div', 'rank-track', parent);
    const next = t.next ? `Next: ${t.next.title} at ${t.next.at}${t.next.unlocks.length ? ` · unlocks ${t.next.unlocks.join(', ')}` : ''}` : 'Every rank earned';
    el('span', 'rank-track-next', box, next);
    const dots = el('div', 'rank-track-dots', box);
    for (const r of t.ranks) {
      const key = `rank:${r.rank}`;
      const dot = button(dots, r.earned ? 'rank-dot earned' : 'rank-dot', '', { act: 'card', pick: key }, { pressed: shopPick === key });
      dot.setAttribute('aria-label', `${r.title} at ${r.at}${r.earned ? ', earned' : ''}`);
      dot.setAttribute('aria-controls', detailBox.id);
      el('span', 'rank-dot-label', dot, `${r.title} ${r.at}`);
    }
  }

  /** The pane's detail for rank `r` of the track: its title and standing, earned or not, its perks and its unlocks. */
  function drawRankDetail(r) {
    el('h3', 'shop-detail-name', detailBox, `${r.title} · ${r.at} standing`);
    el('span', 'card-level', detailBox, r.earned ? 'Earned' : 'Not yet');
    for (const text of r.perks) el('p', 'card-blurb', detailBox, text);
    if (r.unlocks.length) el('span', 'card-effect', detailBox, `Unlocks ${r.unlocks.join(', ')}`);
  }

  /** The Shop pane's detail: the row chosen in full (its level, what it is, its effect, matchup and war line) and its button. */
  function drawDetail() {
    detailBox.replaceChildren();
    detailBox.hidden = tab !== 'shop';
    const rank = tab === 'shop' && track && /^rank:\d+$/.test(shopPick ?? '') ? track.ranks.find((r) => `rank:${r.rank}` === shopPick) : null;
    if (rank) {
      drawRankDetail(rank);
      return;
    }
    const c = tab === 'shop' ? cards.get(shopPick) : null;
    if (!c) return;
    el('h3', 'shop-detail-name', detailBox, c.name);
    if (c.maxLevel !== null) el('span', 'card-level', detailBox, c.level === null ? 'Locked' : `Level ${c.level}/${c.maxLevel}`);
    if (c.held !== undefined) el('span', 'card-level', detailBox, `Held: ${c.held}`);
    for (const line of c.lines ?? [c.blurb]) el('p', 'card-blurb', detailBox, line);
    if (c.effect) el('span', 'card-effect', detailBox, c.effect);
    if (c.matchup) el('span', 'card-matchup', detailBox, c.matchup);
    if (c.label === null) return;
    const b = button(detailBox, 'hcard-buy shop-detail-buy', c.label, { act: c.action ?? 'none', key: c.key, at: 'detail' });
    b.disabled = c.action === null;
    if (c.action === 'buy' && !c.affordable) fallShort(b);
  }

  /**
   * The War tab: a rail of its pages (see squadmodel.js warPages) beside the one shown. The Front: the war map
   * (see warmap.js, frontmapmodel.js warTabView), the campaign and the last ones, both sides' rosters as tiles and the
   * chosen pilot's dossier under them. The Squadron: your squadron (see drawSquadron).
   */
  function drawWar() {
    const wrap = el('div', 'war', body);
    const rail = el('nav', 'war-rail', wrap);
    rail.setAttribute('aria-label', 'War pages');
    for (const p of warPages(progress)) {
      const b = button(rail, 'war-page', '', { act: 'war-page', page: p.id }, { pressed: p.id === warPage });
      el('span', 'shop-cat-name', b, p.title);
      if (p.count) el('span', 'shop-cat-count', b, p.count);
    }
    const shown = el('div', 'war-shown', wrap);
    if (warPage === 'squadron') drawSquadron(shown);
    else drawFront(shown);
  }

  /** The Log tab: the Starwake's story as you have found it (see log.js). */
  const drawLog = () => drawLogTab(body, logTab(seen.voyage, voyageRank(progress), chapterPick), { el, button });

  /** The War tab's Front page (see drawWar) into `parent`. */
  function drawFront(parent) {
    const v = warTabView(progress);
    const front = el('section', 'dock-section', parent);
    el('h3', null, front, mapTitle(v));
    drawWarMap(front, v, flown);
    const campaign = el('section', 'dock-section', parent);
    el('h3', null, campaign, 'Campaign');
    el('p', 'war-standing', campaign, v.standing);
    el('p', 'dock-note', campaign, v.blurb);
    el('p', 'dock-note', campaign, v.history.length > 0 ? `Last: ${v.history.join(' · ')}` : 'No campaign finished yet');
    if (v.beaten.length > 0) el('p', 'dock-note', campaign, `Nemeses finished, a bar each on your hull: ${v.beaten.join(' · ')}`);
    for (const r of rosterTiles(progress)) {
      const sectionEl = el('section', 'dock-section war-roster', parent);
      el('h3', null, sectionEl, r.title);
      const grid = el('div', 'enc-tiles', sectionEl);
      for (const t of r.tiles) drawPilotTile(grid, t, 'war-pilot', ' war-pilot', warPick, 'war-dossier');
    }
    const file = warPick ? dossier(progress, warPick) : null;
    if (!file) return;
    const card = el('section', 'dock-section war-dossier', parent);
    card.id = 'war-dossier';
    el('h3', null, card, file.name);
    drawDossierLines(card, file);
  }

  /**
   * The War tab's Squadron page (see squadmodel.js squadPicker) into `parent`: a row a pilot of your side (the button
   * that chooses them, their name, tier and upgrades; whether they fly; the toggle that picks them, one who cannot be
   * picked now disabled, a pick going to main.js, `onPickMate`), and beside the rows the chosen pilot's detail (see
   * drawMateDetail). Flying for no side at war, a note alone.
   */
  function drawSquadron(parent) {
    const v = squadPicker(progress);
    const sectionEl = el('section', 'dock-section war-squadron', parent);
    el('h3', null, sectionEl, v.slots > 0 ? `${v.title ?? 'Squadron'} · ${v.slots} slots` : 'Squadron');
    el('p', 'dock-note', sectionEl, v.note);
    if (v.rows.length === 0) return;
    if (!v.rows.some((r) => r.id === squadPick)) squadPick = (v.rows.find((r) => r.picked) ?? v.rows[0]).id;
    const grid = el('div', 'squad', sectionEl);
    const rows = el('div', 'shop-rows squad-rows', grid);
    for (const r of v.rows) {
      const row = el('div', `shop-row squad-row${r.flies ? ' flies' : ''}`, rows);
      row.classList.toggle('picked', r.id === squadPick);
      const pick = button(row, 'shop-pick squad-pick', '', { act: 'squad-pick', id: r.id }, { pressed: r.id === squadPick });
      pick.setAttribute('aria-controls', 'squad-detail');
      pick.setAttribute('aria-label', r.bought ? `${r.spoken}; ${r.bought}` : r.spoken); // the line's name and tier are in `spoken`
      el('span', 'card-name', pick, r.label);
      el('span', 'shop-row-line', pick, r.line);
      el('span', 'squad-row-state', row, r.note ?? '');
      const b = button(row, `hcard-buy war-mate${r.flies ? ' flies' : ''}`, 'Fly with you', { act: 'mate', id: r.id }, { pressed: r.picked, disabled: r.disabled });
      b.setAttribute('aria-label', `${r.label} flies with you`);
    }
    if (v.brood) drawBroodDetail(grid, squadPick);
    else drawMateDetail(grid, squadPick);
  }

  /**
   * The Squadron page's detail for pilot `id` of your side, in `parent`: their dossier (what they fly with you in it),
   * the upgrades (see squadmodel.js mateUpgrades), each with its level as pips, what it does and its button (a
   * purchase goes to main.js, `onBuyMate`; mid-run they are shown, not sold), and what becomes of them (MATE_STAKES).
   */
  function drawMateDetail(parent, id) {
    const file = dossier(progress, `pilot:${id}`);
    if (!file) return;
    const box = el('section', 'squad-detail', parent);
    box.id = 'squad-detail';
    el('h3', 'shop-detail-name', box, file.name);
    drawDossierLines(box, file);
    drawUpgrades(box, id, mateUpgrades(progress, id, midRun), 'mate-buy', MATE_STAKES);
  }

  /** The upgrade rows `list` of pilot or creature `id` into `box`, each buying as `act`, and what becomes of them (`stakes`). */
  function drawUpgrades(box, id, list, act, stakes) {
    el('h4', 'squad-upgrades', box, 'Upgrades');
    for (const u of list) {
      const row = el('div', 'squad-upgrade', box);
      el('span', 'card-name', row, u.name);
      const lv = el('span', 'shop-row-level squad-upgrade-level', row);
      lv.setAttribute('aria-label', `Level ${u.level} of ${u.max}`);
      for (let i = 1; i <= u.max; i++) el('i', i <= u.level ? 'pip on' : 'pip', lv);
      el('p', 'card-blurb', row, u.why ?? u.blurb);
      // aria-disabled, not disabled: a disabled button drops the focus, as the last level bought or the credits run out
      const b = button(row, 'hcard-buy', u.label, { act, id, track: u.track });
      b.setAttribute('aria-label', u.spoken);
      if (u.action === null) b.setAttribute('aria-disabled', 'true');
      else if (!u.affordable) fallShort(b);
    }
    el('p', 'dock-note squad-stakes', box, stakes);
  }

  /** The Brood page's detail for creature `id` (see broodmodel.js broodFile), in `parent`. */
  function drawBroodDetail(parent, id) {
    const file = broodFile(progress, id);
    if (!file) return;
    const box = el('section', 'squad-detail', parent);
    box.id = 'squad-detail';
    el('h3', 'shop-detail-name', box, file.name);
    drawDossierLines(box, file);
    drawUpgrades(box, id, broodUpgrades(progress, id, midRun), 'brood-buy', BROOD_STAKES);
  }

  /** A dossier's lines (see pilotsmodel.js dossier) into `parent`, a list's values one under another. */
  function drawDossierLines(parent, file) {
    const list = el('dl', 'dossier', parent);
    for (const [label, value] of file.lines) {
      el('dt', null, list, label);
      const dd = el('dd', null, list, Array.isArray(value) ? null : value);
      if (Array.isArray(value)) for (const line of value) el('div', null, dd, line);
    }
  }

  /** The Shop category that sells what fits `group` (see hangar.js shopCategories), and the ships themselves. */
  const SHOP_FOR = { ship: 'ships', primary: 'weapons', secondary: 'weapons', shield: 'defence', module: 'defence', ability: 'side', consumable: 'consumables' };

  /** Under a slot's choices, between runs: the way to the Shop category that sells more for it. */
  function drawShopLink(parent, group, cat = SHOP_FOR[group]) {
    if (midRun) return; // the Shop is closed mid-run
    button(parent, 'loadout-shop', 'Get more in the Shop', { act: 'shop-cat', cat });
  }

  /**
   * The ships you own (`ships`, see dockmodel.js shipChoices), in the side column as a slot's items are: each with its
   * role (and why it may not be flown now), the numbers that differ from the flown one's, the flown one marked; and the
   * way to the Shop's ships.
   */
  function drawShips(parent, ships) {
    const sectionEl = el('section', 'dock-section', parent);
    el('h3', null, sectionEl, 'Your ship');
    const listEl = el('div', 'choices', sectionEl);
    for (const s of ships) {
      const choice = button(listEl, 'choice choice-ship', '', { act: 'ship', id: s.id }, { pressed: s.flying, disabled: s.refused !== null });
      if (s.id === UNKNOWN) choice.classList.add('choice-unknown');
      choice.setAttribute('aria-label', [s.name, s.role, s.refused, s.flying ? 'flying' : null].filter(Boolean).join(', '));
      const top = el('span', 'choice-top', choice);
      const who = el('span', 'choice-who', top); // the role beside the name: a line saved on every ship
      el('span', 'card-name', who, s.name);
      el('span', 'card-blurb', who, s.role);
      if (s.flying) el('span', 'choice-fitted', top, 'Flying');
      if (s.refused) el('span', 'card-blurb choice-refused', choice, s.refused);
      if (!s.differs.length) continue;
      const stats = el('span', 'choice-numbers', choice);
      stats.id = `choice-ship-${s.id}`;
      choice.setAttribute('aria-describedby', stats.id);
      for (const d of s.differs) {
        const stat = el('span', 'choice-stat', stats);
        el('span', 'choice-stat-label', stat, d.label);
        el('span', 'choice-stat-value', stat, d.value);
      }
    }
    drawShopLink(sectionEl, 'ship');
  }

  /**
   * The chosen slot `row`, in the side column: a choice per item you own that fits it, each with its level, what it is
   * (or the slot it is in already, disabled), its matchup and its numbers on your ship, the fitted one marked; Empty
   * where the slot may be; and the way to the Shop.
   */
  function drawSlot(parent, row) {
    const { group, slot } = row;
    const g = SLOT_GROUPS[group];
    const [list, count] = SLOTTED[group] ?? [];
    const others = list ? draft[list].slice(0, draft[count]) : [];
    const sectionEl = el('section', 'dock-section', parent);
    el('h3', null, sectionEl, g.title(slot));
    const listEl = el('div', 'choices', sectionEl);
    const ship = shipStats(progress, flown);
    for (const id of ownedIds(progress, group, flown)) {
      const elsewhere = others.findIndex((s, i) => i !== slot && s?.id === id);
      const fitted = row.id === id;
      const level = levelOf(progress, id), said = level === null ? null : `Level ${level}`;
      const choice = button(listEl, 'choice', '', { act: 'pick', group, slot: String(slot), id }, { pressed: fitted, disabled: elsewhere >= 0 });
      choice.setAttribute('aria-label', [ITEMS[id].name, said?.toLowerCase(), fitted ? 'fitted' : null].filter(Boolean).join(', ')); // short; its numbers describe it
      const top = el('span', 'choice-top', choice);
      el('span', 'card-name', top, ITEMS[id].name);
      el('span', fitted ? 'choice-fitted' : 'card-level', top, [fitted ? 'Fitted' : null, said].filter(Boolean).join(' · '));
      el('span', 'card-blurb', choice, elsewhere >= 0 ? g.taken(elsewhere) : ITEMS[id].blurb);
      if (ITEMS[id].ship && level < MAX_LEVEL) el('span', 'card-effect', choice, ownLine(progress, id)); // (its next level: what the story's prize grows into)
      const line = matchupLine(kindOf(id));
      if (line) el('span', 'card-matchup', choice, line);
      const stats = el('span', 'choice-stats', choice);
      stats.id = `choice-${group}-${slot}-${id}`;
      choice.setAttribute('aria-describedby', stats.id);
      for (const [label, text] of itemRow(group, slot, { id, level }, tuning, ship).stats) {
        const stat = el('span', 'choice-stat', stats);
        el('span', 'choice-stat-label', stat, label);
        el('span', 'choice-stat-value', stat, text);
      }
    }
    if (g.emptyFrom !== undefined && slot >= g.emptyFrom) { // a slotted group's later slots, and the ability's
      const empty = button(listEl, 'choice choice-empty', '', { act: 'pick', group, slot: String(slot), id: '' }, { pressed: row.id === null });
      el('span', 'card-name', empty, 'Empty');
    }
    drawShopLink(sectionEl, group, ITEMS[row.id]?.ship ? 'upgrades' : undefined); // (a ship's own is sold among its upgrades)
  }

  /** A layer-by-layer list of what each kind of damage does to it: green for strong, red for weak. */
  function drawWeaknesses(parent, weaknesses) {
    const kinds = damageKinds();
    const nameOf = (kind) => kinds.find((k) => k.kind === kind).name;
    const list = el('div', 'enc-weak', parent);
    for (const { layer, hits } of weaknesses) {
      const row = el('div', 'enc-layer', list);
      el('span', 'enc-layer-name', row, layer === 'shield' ? 'Shield' : CLASS_NAMES[layer]);
      const kinds = el('span', 'enc-hits', row);
      for (const h of hits) {
        const hit = el('span', `enc-hit${h.effect ? ` ${h.effect}` : ''}`, kinds, `${nameOf(h.kind)} ${times(h.multiplier)}`);
      }
    }
    const legend = el('div', 'enc-kinds', parent);
    for (const k of kinds) {
      const line = el('p', 'enc-kind', legend);
      el('span', 'enc-kind-name', line, k.name);
      el('span', null, line, k.weapons.join(', '));
    }
  }

  /** The chosen entry: what it is, how many you have destroyed, its weaknesses, numbers, where it is found and a tip. */
  function drawEntry(f) {
    const card = el('section', 'enc-entry', cardBox);
    const title = el('div', 'enc-title', card);
    el('h3', null, title, f.name);
    el('span', 'enc-destroyed', title, destroyedLine(seen, f.id, entrySideOf()));
    const traits = el('div', 'enc-traits', card);
    for (const t of f.traits) el('span', 'enc-trait', traits, t);
    const color = colorChip(f);
    if (color) el('span', 'enc-color', traits, color.text).style.setProperty('--type', color.css);
    const elite = eliteBadge(f, seen.elites);
    if (elite) el('span', 'enc-trait enc-elite', traits, elite.badge);
    el('p', 'enc-desc', card, f.description);
    for (const text of storyNotes(f.id, seen.voyage)) el('p', 'enc-desc', card, text);
    el('h4', null, card, 'Weaknesses');
    drawWeaknesses(card, f.weaknesses);
    if (f.staying) {
      el('h4', null, card, 'Hull');
      el('p', 'enc-desc', card, f.staying);
    }
    const stats = el('div', 'enc-stats', card);
    for (const [label, value] of [['Hull (base)', f.hull], ['Shield (base)', f.shield], ['Points', f.points]]) {
      const stat = el('span', 'dock-stat', stats);
      el('span', 'dock-stat-label', stat, label);
      el('span', 'enc-stat-value', stat, String(value));
    }
    el('h4', null, card, 'Found');
    el('p', 'enc-desc', card, foundLine(f));
    el('p', 'enc-tip', card, `Tip: ${f.tip}`);
    if (elite) {
      el('h4', null, card, 'Elites');
      el('p', 'enc-desc', card, elite.carries);
      el('p', 'enc-tip', card, `Tip: ${elite.tip}`);
    }
    if (!f.parts.length) return;
    el('h4', null, card, 'Parts');
    for (const p of f.parts) {
      const part = el('div', 'enc-part', card);
      el('span', 'enc-part-name', part, p.name);
      el('p', 'enc-desc', part, p.description);
      drawWeaknesses(part, p.weaknesses);
    }
  }

  /** A side's page's opening, in `parent`: who they are, how they fight and what beats them. */
  function drawIntro(parent, intro) {
    const box = el('section', 'enc-intro', parent);
    el('h3', null, box, intro.name);
    el('p', 'enc-desc', box, intro.blurb);
    el('p', 'enc-desc', box, intro.fights);
    el('p', 'enc-tip', box, intro.counter);
  }

  /**
   * The Encounters tab: in the body how many you have defeated, a button per page (a side's, then a kind's), and the
   * page shown: its side's opening once you have met anything on it, and a tile for each of its entries (??? until you
   * have defeated it); in the pane the variant bar and the chosen one's card, which keeps its scroll unless the entry
   * changed.
   */
  function drawEncounters() {
    const wrap = el('div', 'enc', body);
    const rail = el('nav', 'enc-rail', wrap); // the pages, grouped by who they are to you (see dockmodel.js encounterRail)
    rail.setAttribute('aria-label', 'Encounter pages');
    for (const g of encounterRail(seen.defeated, progress.side)) {
      el('h4', 'enc-group', rail, g.group);
      for (const p of g.pages) {
        const b = button(rail, 'enc-page-tab', '', { act: 'page', page: p.id }, { pressed: p.id === page });
        b.setAttribute('aria-label', p.spoken);
        b.setAttribute('aria-controls', PAGE_ID);
        el('span', 'enc-page-name', b, p.label);
        if (p.total !== null) el('span', 'enc-page-met', b, `${p.met}/${p.total}`);
      }
    }
    const main = el('div', 'enc-main', wrap);
    const head = el('div', 'enc-head', main);
    el('span', 'enc-count', head, encounterHeader(seen.defeated));
    if (!entry) el('span', 'dock-note', head, 'Destroy an enemy or a structure to add it here.');
    const model = encounterPage(page, seen);
    const pageEl = el('div', 'enc-page', main);
    pageEl.id = PAGE_ID;
    pageEl.setAttribute('role', 'region');
    pageEl.setAttribute('aria-label', model.title);
    const pilots = model.kind === 'pilots' ? pilotTiles(progress, model.side) : null;
    if (pilots) drawPilotTiles(pageEl, pilots);
    if (model.intro) drawIntro(pageEl, model.intro);
    if (model.battles) el('p', 'enc-battles', pageEl, model.battles.text);
    for (const section of model.sections) {
      const sectionEl = el('section', 'dock-section', pageEl);
      el('h3', null, sectionEl, section.title);
      const grid = el('div', 'enc-tiles', sectionEl);
      for (const t of section.tiles) {
        if (t.locked) { // nothing to choose: a symbol, said in words
          const lock = el('span', 'enc-tile locked', grid, t.label);
          lock.setAttribute('role', 'img');
          lock.setAttribute('aria-label', t.spoken);
          continue;
        }
        const b = button(grid, 'enc-tile', '', { act: 'entry', id: t.id, page }, { pressed: t.id === entry && page === entryPage });
        b.setAttribute('aria-label', t.spoken);
        b.setAttribute('aria-controls', cardBox.id);
        el('span', 'enc-tile-name', b, t.label);
        el('span', 'enc-tile-count', b, times(t.count));
        if (t.side) el('span', 'enc-tile-side', b, `${t.side.label} ${times(t.side.count)}`);
      }
    }
    drawBar();
    drawPhases();
    const cardScroll = cardBox.scrollTop;
    cardBox.replaceChildren();
    // A pilot's dossier only while their page is shown: another page, or a side switched, shows the entry.
    const tile = pilotOnShow(), file = tile && dossier(progress, tile);
    const shown = tile ?? entry;
    if (file) drawDossier(file);
    else if (entry) drawEntry(encounterFacts(entry));
    cardBox.scrollTop = shown === cardEntry ? cardScroll : 0;
    cardEntry = shown;
  }

  /**
   * A side's Pilots page of the Encounters tab (`pilots`, from pilotsmodel.js pilotTiles), in `parent`, which is
   * labelled with the page's title: its tiles when it is the side yours is at war with, else a note why not.
   */
  function drawPilotTiles(parent, pilots) {
    if (pilots.note) el('p', 'dock-note', parent, pilots.note);
    if (!pilots.tiles.length) return;
    const grid = el('div', 'enc-tiles', parent);
    const picked = pilotOnShow();
    for (const t of pilots.tiles) {
      const b = drawPilotTile(grid, t, 'pilot', '', picked, cardBox.id);
      el('span', 'enc-tile-ship', b, t.ship);
    }
  }

  /**
   * A pilot's tile (see pilotsmodel.js rosterTiles) in `grid` with the extra class `kind`, acting `act`, pressed when
   * it is `picked`, opening the dossier in `controls`.
   */
  function drawPilotTile(grid, t, act, kind, picked, controls) {
    const b = button(grid, `enc-tile${kind}${t.rival ? ' rival' : ''}`, '', { act, id: t.id }, { pressed: t.id === picked });
    b.setAttribute('aria-label', t.spoken);
    b.setAttribute('aria-controls', controls);
    el('span', 'enc-tile-name', b, t.label);
    if (t.note) el('span', 'enc-tile-count', b, t.note);
    if (t.line) el('span', 'enc-tile-side', b, t.line);
    return b;
  }

  /** A named pilot's dossier (see pilotsmodel.js dossier): their callsign and name, then a line each of the rest. */
  function drawDossier(file) {
    const card = el('section', 'enc-entry', cardBox);
    el('h3', null, el('div', 'enc-title', card), file.name);
    drawDossierLines(card, file);
  }

  /** Whether the consumable kinds can be chosen: between runs, and aboard; from the pause screen they are fixed. */
  const kindsOpen = () => !midRun || aboard;

  /** The Consumables row under the blueprint: a button per kind slot, which from the pause screen only shows what the run carries. */
  function drawKinds(parent, kinds) {
    const sectionEl = el('section', 'dock-section consumable-kinds', parent);
    const title = aboard ? 'Consumables · a kind put in comes aboard empty: Rearm restocks it'
      : midRun ? 'Consumables · carried this run' : `Consumables · ${keyText('useConsumable')} uses, ${keyText('nextConsumable')} switches`;
    el('h3', null, sectionEl, title);
    const grid = el('div', 'dock-cards', sectionEl);
    for (const k of kinds) {
      const on = selected.group === 'consumable' && selected.index === k.slot;
      const b = button(grid, 'card', '', { act: 'slot', group: 'consumable', index: String(k.slot) }, { pressed: on, disabled: !kindsOpen() });
      el('span', 'card-name', b, k.name);
      if (k.note) el('span', 'card-level', b, k.note);
    }
  }

  /** The relics you have, one of them fitted at most: a click fits it, or takes it out. Nothing until you have one; mid-run it is only shown. */
  function drawRelics(parent) {
    const held = relicsOf(progress.voyage), carried = midRun ? run?.voyage?.relic ?? null : relicFitted(progress);
    if (held.length === 0) return;
    const sectionEl = el('section', 'dock-section relics', parent);
    el('h3', null, sectionEl, midRun ? 'Relic · fixed for this run' : 'Relic · one fitted, for any ship');
    const grid = el('div', 'dock-cards', sectionEl);
    for (const id of held) {
      const b = button(grid, 'card', '', { act: 'relic', id }, { pressed: id === carried, disabled: midRun });
      el('span', 'card-name', b, RELICS[id].name);
      el('span', 'card-level', b, RELICS[id].rule);
    }
  }

  /** The chosen kind slot: a card per consumable with how many you hold (one in another kind slot is disabled), and Empty. */
  function drawKind(parent, kind) {
    const sectionEl = el('section', 'dock-section', parent);
    el('h3', null, sectionEl, `Consumable ${kind.slot + 1}`);
    const listEl = el('div', 'choices', sectionEl);
    for (const id of CONSUMABLE_IDS) {
      const elsewhere = draft.consumables.findIndex((c, i) => i !== kind.slot && c === id);
      const card = button(listEl, 'choice', '', { act: 'pick', group: 'consumable', slot: String(kind.slot), id }, { pressed: kind.id === id, disabled: elsewhere >= 0 });
      const top = el('span', 'choice-top', card);
      el('span', 'card-name', top, itemFor(id, progress.side).name);
      el('span', 'card-level', top, `Held: ${progress.stock[id] ?? 0}`);
      el('span', 'card-blurb', card, elsewhere >= 0 ? `In consumable ${elsewhere + 1}` : itemFor(id, progress.side).blurb);
    }
    const empty = button(listEl, 'choice choice-empty', '', { act: 'pick', group: 'consumable', slot: String(kind.slot), id: '' }, { pressed: kind.id === null });
    el('span', 'card-name', empty, 'Empty');
    drawShopLink(sectionEl, 'consumable');
  }

  function drawLoadout() {
    const ship = shipStats(progress, flown);
    const rows = loadoutRows(draft, tuning, ship);
    const kinds = consumableSlots(draft, progress, ship, midRun ? carrying : null, aboard);
    const ships = shipChoices(progress, flown, { midRun });
    const valid = selected.group === 'ship' ? ships !== null
      : selected.group === 'consumable' ? kindsOpen() && selected.index < kinds.length
      : rows.some((r) => r.group === selected.group && r.slot === selected.index);
    if (!valid) selected = { group: 'primary', index: 0 };
    const lay = el('div', 'loadout', body);
    const mainCol = el('div', 'loadout-main', lay); // the ship: its sheet, its blueprint, its consumable kinds
    const sideCol = el('div', 'loadout-side', lay); // the chosen slot's choices, beside it
    el('p', 'dock-note', mainCol, aboard
      ? 'Pick a slot on your ship to refit it, for free, at once: the items you own. What you fit comes aboard empty, and Rearm fills it. A refit is for this run only.'
      : midRun
        ? 'Pick a slot on your ship to change what is in it. Changes are for this run only, and apply at the next sector or when you land.'
        : 'Pick your ship, or a slot on it, to change it. Buy and level up in the Shop.');
    drawSheet(el('div', 'dock-band', mainCol), shipSheet(progress, flown), true, ships && { pressed: selected.group === 'ship' });
    const blueprint = el('div', 'dock-blueprint', mainCol);
    blueprint.dataset.preview = '';
    svg('svg', blueprint, { class: 'dock-leads', 'aria-hidden': 'true' });
    if (unavailable()) el('p', 'dock-blueprint-note', blueprint, unavailable());
    pins = blueprintSlots(draft, look.plan, tuning, ship).map((s) => {
      const on = s.group === selected.group && s.index === selected.index;
      const b = button(blueprint, 'dock-pin', '', { act: 'slot', group: s.group, index: String(s.index) }, { pressed: on });
      el('span', 'pin-title', b, s.title);
      el('span', 'pin-name', b, s.name);
      return { ...s, on, button: b };
    });
    drawKinds(mainCol, kinds);
    drawRelics(mainCol);
    if (selected.group === 'ship') drawShips(sideCol, ships);
    else if (selected.group === 'consumable') drawKind(sideCol, kinds[selected.index]);
    else drawSlot(sideCol, rows.find((r) => r.group === selected.group && r.slot === selected.index));
  }

  /**
   * The Capital tab's ship in the preview, with what is broken of it burning and what is improved built on it: a fix goes
   * out on the ship shown, and anything else is a new view of it.
   */
  function updateCapital() {
    capital = capitalTab(progress, capitalPick);
    const { broken, levels } = shipIn(progress.capitals, progress.side), { design } = capital;
    const key = JSON.stringify(['capital', design, levels]);
    if (key === shownKey && (!design || preview.status !== 'ready' || capitalShown.mend(broken))) return;
    shownKey = key;
    if (design) preview.play((compile) => (capitalShown = createCapitalView({ design, broken, levels, compile })));
    else preview.clear();
  }

  /** A button that does `act` ('fix', 'improve' or 'buy-own') to `part` ('all': everything broken; an upgrade only this ship has) for its price (see capitalTab), called `label`; `locked`, not yet. */
  function capButton(parent, label, act, part, { price, afford, locked = false }) {
    const b = button(parent, 'cap-buy', `${label} ${scoreText(price)}`, { act, part }, { disabled: locked });
    if (!locked && !afford) {
      fallShort(b);
      b.title = 'Not enough credits';
    }
    return b;
  }

  /** The Capital tab: your side's ship filling it, its parts' names round it, the chosen one's line with its fix, and the upgrades only it has. */
  function drawCapital() {
    const lay = el('div', 'cap', body), m = capital;
    if (!m.design) {
      const none = el('div', 'cap-none', lay);
      el('p', null, none, m.note);
      button(none, null, 'Choose a side', { act: 'switch' }).setAttribute('aria-haspopup', 'dialog');
      return;
    }
    const view = el('div', 'cap-stage', lay);
    view.dataset.preview = '';
    svg('svg', view, { class: 'cap-leads', 'aria-hidden': 'true' });
    if (unavailable()) el('p', 'dock-blueprint-note', view, unavailable());
    const title = el('div', 'cap-title', view);
    el('h3', null, title, m.name);
    if (m.sub ?? m.note) el('p', null, title, m.sub ?? m.note);
    if (!m.parts) {
      drawOwn(lay);
      return;
    }
    if (m.fixAll) capButton(view, 'Fix all', 'fix', 'all', m.fixAll).classList.add('all');
    const names = el('div', 'cap-parts', lay);
    for (const p of m.parts) {
      const b = button(names, `cap-part ${p.id}${p.broken ? ' broken' : ''}`, '', { act: 'capital-part', part: p.id }, { pressed: p.id === m.chosen.id });
      el('strong', null, b, p.name);
      el('span', null, b, p.state);
      const bars = el('i', 'cap-levels', b); // the word says it too
      bars.setAttribute('aria-hidden', 'true');
      for (let n = 1; n <= p.most; n++) el('i', n <= p.level ? 'on' : '', bars);
      if (p.id === m.chosen.id) b.setAttribute('aria-describedby', 'cap-line'); // read out with it as the redraw gives it the focus back
    }
    const told = el('div', 'cap-told', lay);
    el('h4', null, told, m.chosen.name);
    const line = el('p', null, told, m.chosen.line);
    line.id = 'cap-line';
    if (m.chosen.then) el('small', null, line, m.chosen.then);
    if (m.chosen.fix) capButton(told, 'Fix', 'fix', m.chosen.id, m.chosen.fix);
    if (m.chosen.improve) capButton(told, 'Improve', 'improve', m.chosen.id, m.chosen.improve);
    drawOwn(lay);
  }

  /** The upgrades only your side's ship has, a row under the rest of the tab (`lay`): each one's words, and its price or that it is yours. */
  function drawOwn(lay) {
    const { name, own } = capital, only = el('div', 'cap-own', lay);
    el('h4', null, only, `Only the ${name} has ${own.length > 1 ? 'these' : 'this'}`);
    for (const up of own) {
      const box = el('div', `cap-up ${up.id}`, only);
      el('strong', null, box, up.name);
      el('p', null, box, up.line).id = `cap-own-${up.id}`;
      if (up.buy) capButton(box, 'Buy', 'buy-own', up.id, up.buy).setAttribute('aria-describedby', `cap-own-${up.id}`);
      else el('span', 'cap-yours', box, 'Yours');
    }
  }

  /** A mark at each part's place on the ship, with a line to it from its name where the names lie round it (a phone has them under it). */
  function placeParts() {
    const lay = body.querySelector('.cap'), leads = lay?.querySelector('.cap-leads');
    if (!leads || !capital.parts) return;
    leads.replaceChildren();
    const { at } = VIEWS[capital.design], frame = leads.getBoundingClientRect();
    preview.project(capital.parts.map((p) => at[p.id])).forEach((to, i) => {
      const p = capital.parts[i], b = lay.querySelector(`.cap-part.${p.id}`).getBoundingClientRect();
      if (!to) return;
      const [x, y] = to, cls = `${p.broken ? 'broken' : ''}${p.id === capital.chosen.id ? ' on' : ''}`;
      svg('circle', leads, { cx: x, cy: y, r: 5, class: cls });
      if (b.top >= frame.bottom) return;
      const above = b.bottom - frame.top < y;
      const x0 = Math.min(Math.max(x, b.left - frame.left + 12), b.right - frame.left - 12), y0 = above ? b.bottom - frame.top : b.top - frame.top;
      const turn = above ? Math.min(y, y0 + 18) : Math.max(y, y0 - 18); // straight off its name, then across to its place
      svg('polyline', leads, { points: `${x0},${y0} ${x0},${turn} ${x},${y}`, class: cls });
    });
  }

  /** Pin the blueprint's labels where pinLayout puts them, with a lead line from each to its hardware. */
  function placePins() {
    const blueprint = body.querySelector('.dock-blueprint');
    if (!blueprint) return;
    const leads = blueprint.querySelector('.dock-leads');
    leads.replaceChildren();
    const w = blueprint.clientWidth;
    const { offsetLeft: ox, offsetTop: oy } = preview.canvas; // the ship is drawn between the label columns
    const at = preview.project(pins.map((p) => p.anchor ?? [0, 0, 0])).map((q, i) => (q && pins[i].anchor ? [q[0] + ox, q[1] + oy] : null));
    pinLayout(at, w, blueprint.clientHeight).forEach(({ side, y }, i) => {
      const p = pins[i];
      p.button.style.top = `${y}px`;
      p.button.classList.toggle('right', side === 'right');
      if (!at[i]) return;
      const [x0, y0] = at[i];
      const edge = side === 'left' ? PIN_INSET + p.button.offsetWidth + 4 : w - PIN_INSET - p.button.offsetWidth - 4;
      const cls = p.on ? 'on' : '';
      svg('polyline', leads, { points: `${edge},${y} ${(edge + x0) / 2},${y} ${x0},${y0}`, class: cls });
      svg('circle', leads, { cx: x0, cy: y0, r: 3, class: cls });
    });
  }

  /** Size the preview to the room its box gives it, then re-pin the labels over it. */
  function fit() {
    if (!preview?.canvas.parentElement || root.hidden) return;
    preview.resize(preview.canvas.clientWidth, preview.canvas.clientHeight);
    if (tab === 'loadout') placePins();
    if (tab === 'capital') placeParts();
  }

  /**
   * Each tab: what it draws in the body, whether the preview is in the side pane (else in the body, where it is marked
   * `data-preview`), how the preview draws, what it shows (your ship, the chosen entry, or your capital), and what it is
   * called when it can't draw.
   */
  const TABS = {
    shop: { draw: drawShop, pane: true, view: 'turn', update: updateLook, subject: 'Ship view' },
    loadout: { draw: drawLoadout, pane: false, view: 'blueprint', update: updateLook, subject: 'Ship view' },
    encounters: { draw: drawEncounters, pane: true, view: 'turn', update: updateShow, subject: 'Encounter view' },
    capital: { draw: drawCapital, pane: false, view: 'turn', update: updateCapital, subject: 'Ship view' },
    cairn: { draw: () => baseMap.show(body, progress, midRun), pane: false, view: null, update: () => {}, subject: 'Build map' },
    war: { draw: drawWar, pane: false, view: null, update: () => {}, subject: 'Front map' }, // its map is SVG: no preview
    log: { draw: drawLog, pane: false, view: null, update: () => {}, subject: 'Log' }, // words alone
  };

  /** The preview running while its tab turns it and the window has the focus; else its picture stands still. */
  function turnPreview() {
    if (TABS[tab].view === 'turn' && watched) preview.start();
    else preview.stop();
  }

  /**
   * Put the preview in this tab's box, in the side pane or in the body; with none (the War or Log tab, or no capital ship) it is
   * taken out and stopped.
   */
  function placePreview() {
    const host = TABS[tab].pane ? stage : body.querySelector('[data-preview]');
    if (!host) {
      sizes.disconnect();
      preview.canvas.remove();
      preview.stop();
      return;
    }
    host.prepend(preview.canvas);
    sizes.disconnect();
    sizes.observe(host);
    fit();
    turnPreview();
  }

  /** The record the Encounters and Log tabs count: the banked one, with the run so far mid-run. */
  const recordSeen = () => (run ? {
    defeated: addCounts(progress.defeated, run.defeated), elites: addCounts(progress.elites, run.elites), sideDefeats: addSideCounts(progress.sideDefeats, run.sideDefeats),
    battlesWon: addCounts(progress.battlesWon, run.battlesWon), voyage: run.voyage ?? progress.voyage,
  } : progress);

  /**
   * The entry the Encounters tab opens on: the one chosen before, while you have defeated it, else the first you have,
   * on the first page it is on; at the variant shown before, while it has one there, else its first. The page shown
   * is the one shown before, else the entry's (the first, with none).
   */
  function chooseEntry() {
    if (!entry || defeatedCount(entry) === 0) {
      const order = encounterRail(seen.defeated, progress.side).flatMap((g) => g.pages.map((p) => p.id)); // the sides you fight first
      const first = order.flatMap((pid) => pageOf(pid).sections.flatMap((s) => s.ids.map((id) => [pid, id]))).find(([, id]) => defeatedCount(id) > 0);
      [entryPage, entry] = first ?? [null, null];
      variant = 0;
      phase = 1;
    }
    page ??= entryPage ?? encounterRail(seen.defeated, progress.side)[0].pages[0].id; // the first side you fight
    if (variant >= variantsOf().length) variant = 0;
  }

  function render() {
    const scroll = body.scrollTop;
    const sideScroll = body.querySelector('.loadout-side')?.scrollTop ?? 0;
    const focused = root.contains(document.activeElement) && document.activeElement.dataset?.act ? focusKey(document.activeElement.dataset) : null;
    const tabChanged = box.dataset.tab !== tab;
    box.dataset.tab = tab;
    const t = TABS[tab];
    if (tab === 'encounters') chooseEntry();
    shopCats = tab === 'shop' ? shopCategories(progress, viewed) : null;
    if (shopCats) shopCat = categoryOf(shopCats).id; // first, so the pane knows it
    pane.hidden = !t.pane;
    caption.textContent = paneCaption(progress, viewed);
    drawPaneNote();
    drawPaneSheet();
    drawTabs();
    if (t.view) preview.setView(t.view);
    t.update();
    baseMap.note();
    body.replaceChildren();
    t.draw();
    drawDetail();
    drawDialog();
    drawSaves();
    drawFoot();
    placePreview();
    body.scrollTop = tabChanged ? 0 : scroll;
    const sideCol = body.querySelector('.loadout-side'); // a new one each redraw, scrolling on its own
    const lists = sideCol ? `${selected.group}:${selected.index}` : '';
    if (sideCol) sideCol.scrollTop = lists === listed ? sideScroll : 0;
    listed = lists;
    if (focused) [...root.querySelectorAll('button')].find((b) => focusKey(b.dataset) === focused && !b.disabled)?.focus({ preventScroll: true });
    if (refocus) {
      root.querySelector(refocus)?.focus({ preventScroll: true });
      refocus = null;
    }
  }

  /** Onto tab `id` from the tab bar; the build map opens with nothing picked. */
  function setTab(id) {
    if (id === 'cairn') {
      cameFrom = tab;
      baseMap.reset();
    }
    tab = id;
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    if (b.getAttribute('aria-disabled') === 'true') {
      if (b.classList.contains('short')) onRefused();
      return;
    }
    const d = b.dataset, chosen = b.getAttribute('aria-pressed') === 'true';
    switch (d.act) {
      case 'tab':
        if (d.tab === tab) break;
        setTab(d.tab);
        confirming = false;
        render();
        break;
      case 'buy': onBuy(cards.get(d.key).purchase); break;
      case 'perk': if (!chosen) onChoosePerk(d.ship, Number(d.rank), d.choice); break;
      case 'side':
        switching = false; // the dialog closes on the side chosen; the refresh that follows redraws, and focuses Switch side
        refocus = '.dock-switch';
        onChooseSide(d.key.slice('side:'.length));
        if (refocus) render(); // no refresh came (nothing changed): close the dialog all the same
        break;
      case 'switch':
        switching = true;
        render();
        dialog.querySelector('.side-dialog-close')?.focus();
        break;
      case 'saves':
        savesOpen = true;
        savesList = null;
        savesNote = '';
        savesAsk = null;
        render();
        savesDialog.querySelector('.saves-close')?.focus();
        loadSaves();
        break;
      case 'saves-close':
        if (savesBusy) break; // a save is being written or loaded: wait for it
        savesOpen = false;
        render();
        foot.querySelector('.dock-saves')?.focus();
        break;
      case 'saves-load':
      case 'saves-over':
        savesAsk = { act: d.act === 'saves-load' ? 'load' : 'over', id: d.id, name: d.name };
        savesNote = '';
        render();
        savesDialog.querySelector('.saves-no')?.focus();
        break;
      case 'saves-no': {
        const id = savesAsk?.id;
        const was = savesAsk?.act;
        savesAsk = null;
        render();
        savesDialog.querySelector(`[data-act="${was === 'load' ? 'saves-load' : 'saves-over'}"][data-id="${id}"]`)?.focus();
        break;
      }
      case 'saves-yes': {
        const ask = savesAsk;
        if (!ask || savesBusy) break;
        if (ask.act === 'load') saveAction(() => saves.load(ask.id), 'Loading…');
        else saveAction(() => saves.overwrite(ask.id, ask.name), `Saved over “${ask.name}”.`);
        break;
      }
      case 'saves-new': createSave(); break;
      case 'switch-close':
        switching = false;
        render();
        foot.querySelector('.dock-switch')?.focus();
        break;
      case 'shop-cat': // from the Loadout: the Shop, on the category that sells for the slot
        tab = 'shop';
        shopCat = d.cat;
        shopPick = null;
        confirming = false;
        refocus = '.shop-cat[aria-pressed="true"]';
        render();
        break;
      case 'cat':
        shopCat = d.cat;
        shopPick = null; // the category's first
        render();
        break;
      case 'card':
        shopPick = d.pick;
        if (d.pick.startsWith('ship:')) viewed = d.pick.slice('ship:'.length); // choosing a ship views it (a rank's is `rank:<n>`)
        render();
        break;
      case 'loadout-ships': { // from the Shop: the Loadout with your ships listed, the one asked for under the focus
        const id = d.key.slice('ship:'.length);
        tab = 'loadout';
        selected = { group: 'ship', index: 0 };
        confirming = false;
        refocus = `.choice[data-id="${id}"]`;
        render();
        root.querySelector(`.choice[data-id="${id}"]`)?.scrollIntoView?.({ block: 'nearest' }); // a narrow window lists them under the ship
        break;
      }
      case 'ship':
        if (d.id === flown) break;
        viewed = d.id; // the Shop views the ship you fly
        onChooseShip(d.id);
        break;
      case 'slot':
        selected = { group: d.group, index: Number(d.index) };
        render();
        break;
      case 'pilot':
        pilotPick = d.id;
        render();
        break;
      case 'war-pilot':
        warPick = d.id;
        render();
        break;
      case 'capital-part':
        capitalPick = d.part;
        render();
        break;
      case 'fix':
        if (d.part !== 'all') capitalPick = d.part; // the one fixed stays chosen, and takes the focus its button had
        refocus = `.cap-part.${d.part === 'all' ? capital.chosen.id : d.part}`;
        onFix(d.part);
        if (refocus) render(); // no refresh came: nothing was fixed
        break;
      case 'improve':
        capitalPick = d.part; // likewise
        refocus = `.cap-part.${d.part}`;
        onImprove(d.part);
        if (refocus) render();
        break;
      case 'buy-own':
        refocus = capital.chosen ? `.cap-part.${capital.chosen.id}` : '#dock-tab-capital'; // its button is gone once it is yours; the Hive-ark's has no parts
        onBuyOwn(d.part);
        if (refocus) render();
        break;
      case 'page':
        page = d.page;
        render(); // the entry chosen stays in the pane, but on a Pilots page, which shows a pilot (see pilotOnShow)
        break;
      case 'mate': onPickMate(d.id); break;
      case 'relic': onFitRelic(d.id); break;
      case 'mate-buy': onBuyMate(d.id, d.track); break;
      case 'brood-buy': onBuyMate(d.id, d.track); break;
      case 'chapter':
        chapterPick = Number(d.chapter);
        render();
        break;
      case 'war-page':
        warPage = d.page;
        render();
        break;
      case 'squad-pick':
        squadPick = d.id;
        render();
        break;
      case 'entry':
        entry = d.id;
        entryPage = d.page;
        variant = 0;
        phase = 1;
        render(); // its card is drawn in the pane, so the tiles stay where they are
        break;
      case 'variant':
        variant = stepVariant(variant, variantsOf().length, Number(d.dir));
        render();
        break;
      case 'phase':
        phase = Number(d.phase);
        render();
        break;
      case 'pick': {
        if (chosen) break; // fitted there already
        const saved = pickLoadout(loadouts[flown] ?? null, { group: d.group, slot: Number(d.slot), id: d.id });
        loadouts = { ...loadouts, [flown]: saved };
        draft = armedLoadout(progress, saved, flown);
        onLoadout(saved);
        render();
        break;
      }
      case 'reset': confirming = true; drawFoot(); break;
      case 'reset-no': confirming = false; drawFoot(); break;
      case 'reset-yes': confirming = false; onReset(); break;
      case 'launch': onLaunch(); break;
      case 'resume': onResume(); break;
      case 'view-city': onViewCity(); break;
    }
  });

  // A track card hovered or focused lights what its next level adds on the sheet; leaving it puts the sheet back.
  const lightFrom = (e) => lightSheet(e.target.closest?.('[data-track]')?.dataset.track ?? null);
  body.addEventListener('pointerover', lightFrom);
  body.addEventListener('focusin', lightFrom);
  body.addEventListener('pointerleave', () => lightSheet(null));
  body.addEventListener('focusout', (e) => { if (!body.contains(e.relatedTarget)) lightSheet(null); });

  // Esc closes the Switch side or Saves dialog, and only it: the dock stays (main.js would close the dock).
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !(switching || savesOpen)) return;
    e.stopPropagation();
    if (savesBusy) return;
    const wasSaves = savesOpen;
    switching = false;
    savesOpen = false;
    render();
    foot.querySelector(wasSaves ? '.dock-saves' : '.dock-switch')?.focus();
  });

  // Tab and Shift+Tab go round the dialog's buttons while it is open (the dock behind it is inert).
  for (const dlg of [dialog, savesDialog]) dlg.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !(switching || savesOpen)) return;
    const live = [...dlg.querySelectorAll('button')].filter((b) => !b.disabled);
    const at = live.indexOf(document.activeElement);
    if (at < 0 && document.activeElement?.tagName === 'INPUT') return; // the name box sits between the buttons: Tab moves on by itself
    const to = e.shiftKey ? (at <= 0 ? live.length - 1 : -1) : at === live.length - 1 ? 0 : -1;
    if (to < 0) return;
    e.preventDefault?.();
    live[to].focus();
  });

  // The arrows, Home and End move between the open tabs, as a tab bar's keys do (see tabStep).
  tabBar.addEventListener('keydown', (e) => {
    const from = document.activeElement?.dataset?.tab;
    const to = from && tabStep(dockTabs({ midRun }), from, e.key);
    if (!to) return;
    e.preventDefault();
    if (to !== tab) {
      setTab(to);
      confirming = false;
      render();
    }
    tabBar.querySelector(`[data-tab="${tab}"]`).focus();
  });

  // Arrow keys step through the variants while the focus is on an arrow (the redraw keeps it there).
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const n = variantsOf().length;
    if (n < 2) return;
    e.preventDefault();
    variant = stepVariant(variant, n, e.key === 'ArrowRight' ? 1 : -1);
    render();
  });

  return {
    get isOpen() { return !root.hidden; },
    /** The View city button, pressed from its key: nothing mid-run, or with a dialog of the dock's open. */
    viewCity() {
      if (!root.hidden && !switching && !savesOpen) foot.querySelector('.dock-view')?.click();
    },
    /** Back from the city: the dock as it was left, the focus on the button that left it. */
    focusViewCity() { foot.querySelector('.dock-view')?.focus(); },
    /**
     * Show the dock on `tab` for `p` (the player's progress) with `l`, every owned ship's loadout, flying `ship` (the
     * hangar's selected one unless given); `midRun` from the pause screen or, `aboard`, landed on your capital, with
     * the run's own loadouts and ship, what the run carries now (`carrying`) and what it has destroyed so far (`run`:
     * `{ defeated, elites, sideDefeats }`, which the Encounters tab counts with the banked record). The Shop opens on the flown ship.
     */
    open({ progress: p, loadouts: l, ship = p.ship, midRun: m, aboard: a = false, maw = false, tab: t, carrying: c = null, run: r = null }) {
      run = r;
      progress = p;
      seen = recordSeen();
      loadouts = l;
      flown = ship;
      viewed = ship;
      draft = armedLoadout(p, l[ship] ?? null, ship);
      midRun = m;
      aboard = a;
      inMaw = maw;
      carrying = c;
      tab = t;
      confirming = false;
      switching = false;
      savesOpen = false;
      savesBusy = false;
      capitalPick = null;
      baseMap.reset();
      selected = { group: 'primary', index: 0 };
      if (!midRun && toUnveil(p)) unveil();
      preview ??= createPreview({ rate, onChange: () => { if (!root.hidden) render(); } }); // a lost or restored context redraws the notes and labels
      root.hidden = false; // shown before drawing, so the preview has a size
      render();
      foot.querySelector('.dock-launch').focus();
      if (lifting) preview.lift(lifting.done);
    },
    /**
     * Redraw for changed progress and loadouts (after a purchase, a ship choice or a reset; see viewAfter), and aboard
     * after a refit, with the carry `c` it leaves.
     */
    refresh(p, l, c = carrying) {
      viewed = viewAfter(viewed, progress, p);
      if (!midRun) flown = p.ship; // between runs the flown ship is the hangar's selected one
      progress = p;
      seen = recordSeen();
      loadouts = l;
      carrying = c;
      draft = armedLoadout(p, l[flown] ?? null, flown);
      const won = !midRun && !lifting && toUnveil(p);
      if (won) unveil();
      render();
      if (won) preview.lift(lifting.done);
    },
    /** Aboard, the bay's clock: `seconds` left on it (landing.js bayModel's timeLeft), or null for none shown. */
    setClock(seconds) {
      clock.hidden = seconds === null;
      const text = seconds === null ? '' : clockText(seconds);
      if (clock.textContent !== text) clock.textContent = text;
    },
    /** The window has the focus (`on`) or not: the preview stands still while nobody is at it. */
    setWatched(on) {
      watched = on;
      if (!root.hidden) turnPreview();
    },
    close() {
      lifting?.stop();
      root.hidden = true;
      clock.hidden = true;
      preview?.stop();
      preview?.clear(); // a show is disposed of, not left waiting; the next open draws afresh
      capitalShown = null;
      shownKey = '';
      sizes.disconnect();
    },
  };
}
