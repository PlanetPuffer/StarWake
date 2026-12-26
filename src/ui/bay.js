// The bay panel: the dock aboard your side's capital (see the landing and hangar command designs), in the dock's look,
// set to one side so the view out of the bay shows behind it while the fight goes on. Top to bottom: the bay's clock and
// the fight (the enemies left and your allies out, or in a fleet battle both capitals' hull bars); your ship (Repair,
// Rearm, Loadout for the dock's Loadout tab, and Change ship, which opens a card per other ship you own); Send out (the
// way the next ships fly, a button per order, and a named pilot to hire with the next of them; from the Hive-ark's maw, a fallen
// creature regrown and no more: see sim/bayorders.js); in a fleet battle, once something of your capital is broken, one repair of
// it with the next of them (sim/battlerepairs.js); Call home (a
// row per wingman, with the shuttle for a downed one's pod, the call for every hurt one, a battle's fleet in a line, and hurrying the crews); the credits and
// Launch. Closing it launches too, and so does its clock running out (landing.js BAY_TIME). It is built once and updated
// in place every frame from landing.js bayModel, so a button keeps its focus. Its number keys are read only while it is
// up (see `key`); Launch keeps the focus, so Enter or Space goes at any moment. Esc is main.js's: it pauses, as it does
// in flight.
import { clock } from './messages.js';
import { SIDES } from '../sim/sides.js';
import { REPAIR_TIME, RETREAT_AT } from '../sim/capitalraid.js';
import { HURRIED_REPAIR } from '../sim/yourcapital.js';
import { RECOVERY } from '../sim/pilots.js';
import { scoreText } from './figures.js';

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

function button(parent, cls, text, act) {
  const b = el('button', cls, parent, text);
  b.type = 'button';
  b.dataset.act = act;
  return b;
}

/** Whether button `b` is not to be had now. */
const isOff = (b) => b.getAttribute('aria-disabled') === 'true';
/** Mark it so, or not: aria-disabled, not disabled, so its press is refused aloud. */
const setOff = (b, off) => { if (isOff(b) !== off) b.setAttribute('aria-disabled', String(off)); };

/** Write `text` to `node` only when it says something else (a live region is read out on every write). */
const say = (node, text) => { if (node.textContent !== text) node.textContent = text; };

/** A job's button: its key, its name and a word beside it (`job.name` and `job.tier`, where it changes them), what goes in its price's place and a note under it. */
function jobButton(parent, key, act, name) {
  const b = button(parent, 'bay-job', undefined, act);
  el('kbd', null, b, key);
  const called = el('span', 'bay-name', b, name), word = el('small', null, b), price = el('em', null, b), note = el('span', 'bay-note', b);
  return { b, show(job) {
    if (job.name !== undefined) say(called, job.name);
    say(word, capitalised(job.tier ?? ''));
    say(price, job.price);
    say(note, job.note ?? '');
    note.hidden = !job.note;
    setOff(b, job.disabled);
  } };
}

/** `n` of a thing, in words: "5 enemies", "1 enemy", "no enemies". */
const count = (n, one, many) => (n === 0 ? `no ${many}` : `${n} ${n === 1 ? one : many}`);

/** A hull bar's share as a percent, never 0 while the bar stands. */
const percent = (hull) => Math.max(hull > 0 ? 1 : 0, Math.round(100 * hull));

const ORDER_KEYS = Object.freeze({ fighters: '4', elite: '5', bombers: '7', regrow: '7' });
/** The keys, by what they press (of two on one key, the one the panel shows): read only while the panel is up, when the flight's number keys are asleep. */
const KEYS = Object.freeze(Object.entries({ repair: '1', rearm: '2', all: '3', ...ORDER_KEYS, pilot: '6', next: '8', way: '9', mend: '0' })
  .reduce((keys, [act, n]) => {
    for (const code of [`Digit${n}`, `Numpad${n}`]) keys[code] = [...(keys[code] ?? []), act];
    return keys;
  }, { Minus: ['other'], NumpadSubtract: ['other'] }));
/** The ways the next ships sent out may fly (the last only in a capital fight). */
const WAYS = Object.freeze([['with', 'With me'], ['attack', 'Attack'], ['cover', 'Cover the capital']]);
/** What a pilot's hiring risks (sim/pilots.js RECOVERY). */
const RISK = `Shot down, they may die or miss ${RECOVERY[0]} to ${RECOVERY[1]} runs`;
const LAUNCH_KEYS = new Set(['Enter', 'NumpadEnter', 'Space']);
/** The clock is marked over its last seconds. */
const LATE = 8;

const capitalised = (word) => (word ? word[0].toUpperCase() + word.slice(1) : '');
const stateText = ({ state, seconds }) => (state === 'aboard' ? `aboard ${seconds} s` : state);

/**
 * `onSend(id, way, who)` sends order `id` out flying `way` (`who` the named pilot's id, for 'pilot'); `onMend(id)` has your capital's crews on repair `id`; `onFetch(id)` the
 * shuttle for the pod of ship `id`; `onRepair()`, `onRearm()`, `onSwap(id)` (change to ship `id`), `onCall(id)` and `onStay(id)` (call wingman `id` home,
 * or take it back), `onCallHurt()`, `onHurry()` and `onLaunch()` ask main.js to act; it then hands the panel the new
 * model with `update`. `onRefused()` says a button not to be had now was pressed. `onLoadout()` asks for the dock's Loadout tab, where a refit is made.
 */
export function createBay(root, { onRepair, onRearm, onLoadout, onSwap, onSend, onMend, onFetch, onCall, onStay, onCallHurt, onHurry, onLaunch, onRefused }) {
  const box = el('div', 'dock-box bay-box', root);
  box.dataset.tab = 'bay';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Hangar bay');
  const head = el('div', 'dock-head', box);
  const title = el('h2', null, head, 'Hangar bay');
  const time = el('div', 'bay-clock', head); // the bay's clock: the time before it launches you (not read out each second)
  const close = button(head, 'bay-close', '×', 'close');
  close.setAttribute('aria-label', 'Close the dock and launch');
  const strip = el('div', 'bay-strip', box);
  strip.setAttribute('aria-live', 'polite');
  const body = el('div', 'bay-body', box);

  el('h3', 'bay-h', body, 'Your ship');
  const two = el('div', 'bay-two', body);
  const repair = jobButton(two, '1', 'repair', 'Repair'), rearm = jobButton(two, '2', 'rearm', 'Rearm');
  const plain = el('div', 'bay-plain', body);
  button(plain, 'bay-small', 'Loadout', 'loadout').setAttribute('title', 'Refit for free: what you fit comes aboard empty, and Rearm fills it');
  const change = button(plain, 'bay-small', 'Change ship', 'ships');
  const ships = el('div', 'bay-ships', body); // a card per other ship you own, made as the model first names them

  const send = el('div', 'bay-send', body);
  const sendHead = el('div', 'bay-head', send);
  el('h3', 'bay-h', sendHead, 'Send out');
  const ways = el('div', 'bay-ways', sendHead);
  ways.setAttribute('role', 'group');
  ways.setAttribute('aria-label', 'How they fly');
  el('kbd', null, ways, '9');
  const wayButtons = WAYS.map(([id, name]) => {
    const b = button(ways, 'bay-way', name, 'way');
    b.dataset.way = id;
    return b;
  });
  const orderRow = el('div', 'bay-orders', send);
  const orders = Object.fromEntries(Object.entries(ORDER_KEYS).map(([id, key]) => [id, jobButton(orderRow, key, id, '')]));
  const hireRow = el('div', 'bay-hire', send);
  const hire = jobButton(hireRow, '6', 'pilot', '');
  const next = button(hireRow, 'bay-small', undefined, 'next');
  el('kbd', null, next, '8');
  el('span', null, next, '›');
  next.setAttribute('aria-label', 'Next pilot');
  let shown = null, pilots = []; // the pilot on the card, by id, and all who may be asked
  /** The pilot on the card: the one shown last while they may be asked, else the first; no card where none are for hire. */
  function showPilot() {
    hireRow.hidden = hire.b.hidden = pilots.length === 0;
    next.hidden = pilots.length < 2;
    if (hireRow.hidden) return;
    const p = pilots.find((x) => x.who === shown) ?? pilots[0];
    shown = p.who;
    hire.show({ ...p, note: p.who ? RISK : '' });
    hire.b.title = p.who ? RISK : '';
  }
  function nextPilot() {
    shown = pilots[(pilots.findIndex((p) => p.who === shown) + 1) % pilots.length].who;
    showPilot();
  }
  let way = 'with';
  /** Choose way `id` for what is sent next. */
  function choose(id) {
    way = id;
    for (const b of wayButtons) b.setAttribute('aria-pressed', String(b.dataset.way === way));
  }
  choose(way);

  /** What can be sent out, or nothing with no capital to send from. */
  function showSend(model) {
    send.hidden = !model;
    if (!model) return;
    ways.hidden = !model.ways;
    wayButtons[2].hidden = !model.cover;
    if (!model.cover && way === 'cover') choose('with');
    for (const [id, o] of Object.entries(orders)) {
      const sold = model.orders.find((x) => x.id === id);
      o.b.hidden = !sold;
      if (sold) o.show(sold);
    }
    orderRow.classList.toggle('one', model.orders.length === 1); // a lone order takes the row, its words on one line
    pilots = model.pilots;
    showPilot();
  }

  const mend = el('div', 'bay-mend', body);
  el('h3', 'bay-h', mend, 'Your capital');
  const mendRow = el('div', 'bay-hire', mend);
  const mending = jobButton(mendRow, '0', 'mend', '');
  const other = button(mendRow, 'bay-small', undefined, 'other');
  el('kbd', null, other, '-');
  el('span', null, other, '›');
  other.setAttribute('aria-label', 'Next repair');
  let picked = null, jobs = [], best = null; // the repair stepped to, by id, while it can be had; those there are, and the one put forward
  const onCard = () => jobs.find((j) => j.id === picked) ?? jobs.find((j) => j.id === best) ?? jobs[0];
  /** The repair on the card: the one stepped to, else the one worth most now. */
  function showMend(model) {
    mend.hidden = !model;
    jobs = model?.jobs ?? [];
    best = model?.best ?? null;
    if (!jobs.some((j) => j.id === picked)) picked = null;
    other.hidden = jobs.length < 2;
    if (model) mending.show(onCard());
  }
  function nextMend() {
    picked = jobs[(jobs.indexOf(onCard()) + 1) % jobs.length].id;
    mending.show(onCard());
  }

  const home = el('div', 'bay-home', body);
  const homeHead = el('div', 'bay-head', home);
  el('h3', 'bay-h', homeHead, 'Call home');
  const all = button(homeHead, 'bay-all', undefined, 'all');
  el('kbd', null, all, '3');
  el('span', null, all, 'All hurt');
  const rows = el('div', 'bay-rows', home);
  const fleet = el('div', 'bay-fleet', home);
  const crews = el('div', 'bay-crews', home);
  const crewLine = el('span', 'bay-crew-line', crews);
  const hurry = button(crews, 'bay-small', undefined, 'hurry');

  const foot = el('div', 'dock-foot', box);
  const wallet = el('div', 'dock-wallet bay-wallet', foot);
  const launch = button(foot, 'dock-launch', 'Launch', 'launch');

  /** Show or hide the other ships' cards. */
  function openShips(open) {
    ships.hidden = !open;
    change.setAttribute('aria-expanded', String(open));
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b)) return;
    if (e.detail > 0) launch.focus(); // a mouse's click: Launch keeps the focus (a key's stays where it was)
    if (isOff(b)) {
      onRefused();
      return;
    }
    const act = b.dataset.act;
    if (act === 'repair') onRepair();
    else if (act === 'rearm') onRearm();
    else if (act === 'loadout') onLoadout();
    else if (act === 'ships') openShips(ships.hidden);
    else if (act === 'swap') onSwap(b.dataset.ship);
    else if (act === 'way') {
      choose(b.dataset.way);
    } else if (ORDER_KEYS[act]) onSend(act, way);
    else if (act === 'pilot') onSend(act, way, shown);
    else if (act === 'next') nextPilot();
    else if (act === 'mend') {
      const { id } = onCard();
      picked = null; // the next one put forward is the one worth most then
      onMend(id);
    } else if (act === 'other') nextMend();
    else if (act === 'fetch') onFetch(Number(b.dataset.id));
    else if (act === 'call') onCall(Number(b.dataset.id));
    else if (act === 'stay') onStay(Number(b.dataset.id));
    else if (act === 'all') onCallHurt();
    else if (act === 'hurry') onHurry();
    else onLaunch(); // Launch, or closing the dock
  });

  /** The fight's line: a battle's two bars, else the counts. Written only when it changes. */
  let said = null;
  function showStrip({ enemies, allies, battle }) {
    const bars = battle ? [['Ours', battle.ours], ['Theirs', battle.theirs]] : null;
    const line = bars ? bars.map(([name, c]) => `${name} ${c.side} ${percent(c.hull)}`).join() : `${count(enemies, 'enemy', 'enemies')} left · ${count(allies, 'ally', 'allies')} out`;
    if (line === said) return;
    said = line;
    if (!bars) {
      strip.textContent = line;
      return;
    }
    strip.replaceChildren();
    for (const [name, c] of bars) {
      const bar = el('div', name === 'Ours' ? 'bay-hull' : 'bay-hull theirs', strip);
      bar.setAttribute('title', `${SIDES[c.side]?.short ?? c.side} capital`);
      el('span', null, bar, name);
      el('i', null, el('span', 'bay-track', bar)).style.width = `${percent(c.hull)}%`;
      el('span', null, bar, `${percent(c.hull)}%`);
    }
  }

  /** One wingman's row, built once. */
  function newRow(key) {
    const r = el('div', 'bay-row', rows);
    r.dataset.key = String(key);
    const who = el('b', null, r), name = el('span', null, who), tier = el('small', null, who);
    const bar = el('i', null, el('div', 'bay-bar', r));
    const state = el('span', 'bay-state', r);
    const b = button(r, 'bay-small', undefined, 'call');
    return (row) => {
      say(name, row.callsign);
      say(tier, capitalised(row.tier));
      bar.style.width = `${Math.round(100 * row.hull)}%`;
      bar.classList.toggle('low', row.hull <= RETREAT_AT);
      say(state, stateText(row));
      b.dataset.id = String(row.id);
      if (row.act) b.dataset.act = row.act;
      say(b, { stay: 'Stay out', call: 'Call', fetch: row.disabled ? row.price : `Fetch ${row.price}` }[row.act] ?? ''); // short of it, the price says so
      setOff(b, !row.act || row.disabled === true);
      b.classList.toggle('none', !row.act);
    };
  }

  let drawn = [], keys = '';
  /** Your wing and fleet, or nothing with no capital to take them. */
  function showHome(model, maw) {
    home.hidden = !model;
    if (!model) return;
    const now = model.rows.map((r) => r.key).join();
    if (now !== keys) {
      keys = now;
      rows.replaceChildren();
      drawn = model.rows.map((r) => newRow(r.key));
    }
    model.rows.forEach((r, i) => drawn[i](r));
    setOff(all, model.hurt === 0);
    const f = model.fleet;
    fleet.hidden = !f;
    if (f) say(fleet, `Fleet: ${f.out} out, ${f.repair} in repair, ${f.aboard} aboard`);
    const { done, price, disabled } = model.crews;
    say(crewLine, done ? `${maw ? 'Quick mending' : 'Fast crews'}: repairs take ${HURRIED_REPAIR} s, not ${REPAIR_TIME}` : `Repairs aboard take ${REPAIR_TIME} s`);
    hurry.hidden = done;
    setOff(hurry, disabled);
    say(hurry, disabled ? price : `Hurry ${price}`); // disabled and not done: short of it, and the price says so
  }

  /**
   * Put `model` (landing.js bayModel) on the panel, in place. The ship cards and the wing's rows are made again only when
   * the ships or places named change, so a button keeps its focus; a focus on one made again, hidden or just gone off goes to
   * Launch.
   */
  function update(model) {
    const held = box.contains(document.activeElement) ? document.activeElement : null, wasOff = held !== null && isOff(held);
    const name = model.maw ? 'The maw' : 'Hangar bay';
    say(title, name);
    time.title = `The ${model.maw ? 'maw' : 'bay'} launches you at 0:00`;
    if (box.getAttribute('aria-label') !== name) box.setAttribute('aria-label', name);
    say(time, clock(model.timeLeft));
    time.classList.toggle('low', model.timeLeft <= LATE);
    showStrip(model.strip);
    repair.show(model.repair);
    rearm.show(model.rearm);
    change.hidden = model.ships.length === 0;
    if ([...ships.children].map((c) => c.dataset.ship).join() !== model.ships.map((s) => s.id).join()) {
      ships.replaceChildren();
      for (const s of model.ships) {
        const b = button(ships, 'bay-job bay-ship', undefined, 'swap');
        b.dataset.ship = s.id;
        el('span', 'bay-name', b);
        el('em', null, b);
      }
    }
    const cards = [...ships.children];
    model.ships.forEach((s, i) => {
      const [name, price] = cards[i].children;
      say(name, s.name);
      say(price, s.price);
      setOff(cards[i], s.disabled);
    });
    showSend(model.send);
    showMend(model.mend);
    showHome(model.home, model.maw);
    if (held && (!box.contains(held) || held.hidden || (isOff(held) && !wasOff))) launch.focus();
    say(wallet, `${scoreText(model.wallet)} credits`);
  }

  return {
    get isOpen() { return !root.hidden; },
    /** Show the panel with `model`, Launch focused, the other ships' cards closed. */
    open(model) {
      openShips(false);
      picked = null;
      update(model);
      root.hidden = false;
      launch.focus();
    },
    update,
    /** Key press `e`: whether it was one of the panel's, pressing its button if that takes a press. */
    key(e) {
      if (root.hidden || e.ctrlKey || e.metaKey || e.altKey) return false;
      // Launch keeps Enter and Space: a click on the view or on nothing leaves no button the focus, and they launch still.
      if (LAUNCH_KEYS.has(e.code) && !e.repeat && (!document.activeElement || document.activeElement === document.body)) {
        onLaunch();
        return true;
      }
      const acts = KEYS[e.code];
      if (!acts) return false;
      if (acts[0] === 'way') {
        const open = wayButtons.filter((x) => !x.hidden);
        if (!send.hidden && !ways.hidden) open[(open.findIndex((x) => x.dataset.way === way) + 1) % open.length].click();
        return true;
      }
      const b = acts.map((act) => box.querySelector(`[data-act="${act}"]`)).find((x) => x && !x.hidden);
      if (b && ![home, send, mend].some((part) => part.hidden && part.contains(b))) b.click();
      return true;
    },
    close() {
      root.hidden = true;
    },
  };
}
