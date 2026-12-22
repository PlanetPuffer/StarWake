// One mind for a side of named pilots (docs/superpowers/specs/2026-12-21-squadron-duel-design.md, §3 and §4.1's nerve):
// a rival flight of two or more, and a duel's squadrons (yours takes its nerve and pulling out alone, stepNerve). Pure: a view of the fight in, orders out, its own clocks
// kept in the side's state. They arrive in formation behind their leader; two at a time pick on one of yours, by turns;
// never more than two come for you; one with a score to settle keeps to whoever they are sworn to, within both counts;
// when one pulls out hurt the nearest turns on whoever is chasing; and nerve, one
// number a side, breaks them off together. It draws nothing. rivalsquad.js builds its view and carries out its orders.
import { TIERS } from './pilots.js';

export const SQUAD = Object.freeze({
  pickers: 2,     // go for one of yours at once…
  focus: 12,      // …for this long before they choose again
  onYou: 2,       // never more than this many come for you
  swap: 4,        // one held off you that you hit takes a place on you, this often at most
  cover: 6,       // a cover lasts this long
  pullAt: 0.25,   // a pilot under this share of their hull pulls out…
  leave: 4,       // …and is gone in this long, as is every pilot of a side that breaks
  loss: 1.5,      // nerve: what a pilot shot down costs…
  leaderLoss: 2,  // …the leader
  pulled: 1,      // …and one who pulls out hurt (shot down on the way, the rest)
  back: 0.5,      // downing one of theirs gives this back
});

/** The leader of `pilots` (campaign.js castOf's): one sworn to you, else your nemesis, else one with a score to settle, else the best; the first of equals. */
export const leaderOf = (pilots) => pilots.reduce((best, p) => (rankOf(p) > rankOf(best) ? p : best));
const rankOf = (p) => TIERS.length * ((p.rival ? 1 : 0) + (p.nemesis ? 2 : 0) + (p.owes === 'you' ? 4 : 0)) + TIERS.indexOf(p.tier);

/** The `i`th of a formation's place off the leader, `[right, up, back]`: a vee, a wing each side in turn. */
export const offsetOf = (i) => {
  const row = Math.ceil(i / 2), side = i % 2 === 0 ? 1 : -1;
  return i === 0 ? [0, 0, 0] : [side * row * 35, side * 6, row * 30];
};

/** A side of the pilots `ids`, the leader first: its nerve (its count of ships), and what it is doing. */
export const createSide = (ids) => ({
  size: ids.length, leader: ids[0], nerve: ids.length, broken: false, t: 0,
  focus: null, until: 0, pickers: [], picked: new Map(), // whom they pick on, when they choose again, who is on them, and when each was last picked
  drawn: new Set(),                                      // those you have hit off them, onto you, till they choose again
  onYou: new Map(), swapAt: 0,                           // who may come for you, each since when
  cover: null,                                           // `{ by, chaser, until }`
  leaving: new Map(), paid: new Map(), out: new Set(),   // seconds left to each pulling out, the nerve each has cost, and who is gone
});

/** `side` has lost `total` of its nerve to pilot `id`, less what they have already cost it. */
function charge(side, id, total) {
  const paid = side.paid.get(id) ?? 0;
  side.nerve -= Math.max(0, total - paid);
  side.paid.set(id, Math.max(paid, total));
}

/** Pilot `id` of `side` is shot down. */
export function lose(side, id) {
  if (side.out.has(id)) return;
  side.out.add(id);
  side.leaving.delete(id);
  charge(side, id, id === side.leader ? SQUAD.leaderLoss : SQUAD.loss);
}

/** `side` has downed one of the other's. */
export function gain(side) {
  side.nerve = Math.min(side.size, side.nerve + SQUAD.back);
}

/** Whether a side of `size` at `nerve` breaks: at half, a side of two under half (so not for one hurt pilot). */
export const breaks = (nerve, size) => (size === 2 ? nerve < size / 2 : nerve <= size / 2);

const gap = (a, b) => a.pos.distanceTo(b.pos);
const nearest = (list, to) => list.reduce((best, m) => (!best || gap(m, to) < gap(best, to) ? m : best), null);

/**
 * The nerve of `side` a step on, for any side of named pilots (yours in a duel too): those pulling out run their time
 * down, one under its `pullAt` of hull (SQUAD.pullAt unless it says) begins to, unless stubborn, and at half the rest
 * break off with them. `members`: those of it flying and still its own, each `{ id, hull (share), stubborn, pullAt? }`.
 * Returns `{ here (those not gone), pulled, broke (it breaks this step), gone (who jumps away now) }`.
 */
export function stepNerve(side, members, dt) {
  const out = { here: [], pulled: [], broke: false, gone: [] };
  const own = members.filter((m) => !side.out.has(m.id));
  for (const m of own) {
    const left = side.leaving.get(m.id);
    if (left === undefined) continue;
    if (left - dt > 0) side.leaving.set(m.id, left - dt);
    else {
      side.leaving.delete(m.id);
      side.out.add(m.id);
      out.gone.push(m.id);
    }
  }
  out.here = own.filter((m) => !side.out.has(m.id));
  if (!side.broken) {
    for (const m of out.here) {
      if (m.stubborn || m.hull >= (m.pullAt ?? SQUAD.pullAt) || side.leaving.has(m.id)) continue;
      side.leaving.set(m.id, SQUAD.leave);
      charge(side, m.id, SQUAD.pulled);
      out.pulled.push(m.id);
    }
    if (breaks(side.nerve, side.size)) side.broken = out.broke = true;
  }
  // Every one of a broken side leaves, one back from a rider's hold after it broke too.
  if (side.broken) for (const m of out.here) if (!side.leaving.has(m.id)) side.leaving.set(m.id, SQUAD.leave);
  return out;
}

/** `side` breaks off now, whatever its nerve (a duel's time up, or its other side gone): as it steps, all of it leaves. */
export function rout(side) {
  side.broken = true;
}

/**
 * `side` a step on. `view`: `members`, those of it flying and still its own, each `{ id, pos, hull (share), stubborn,
 * pullAt?, hunter, sworn? (the id of the ship they are sworn to, see story.js: they go for no other), hitByYou, chaser
 * (the id of who last hit them, -1 none) }`; `yours`, the ships that fly with you, each
 * `{ id, pos, health (share) }`; and `you`, `{ id, pos, seen }`. Returns `{ orders, focus, pulled, broke, gone }`:
 * `orders` by member id, each `{ leave }` (pull out, that long left), `{ quarry }` (go for that ship), `{ spare: true }`
 * (anything but you) or `{}` (fly by their habit); `focus`, the one of yours they pick on; `pulled`, `broke` and `gone`
 * as stepNerve's.
 */
export function stepSide(side, view, dt) {
  side.t += dt;
  const { here, pulled, broke, gone } = stepNerve(side, view.members, dt);
  const out = { orders: new Map(), focus: null, pulled, broke, gone };
  const fit = here.filter((m) => !side.leaving.has(m.id));
  for (const m of here) if (side.leaving.has(m.id)) out.orders.set(m.id, { leave: side.leaving.get(m.id) });
  if (fit.length === 0) return out;

  const ship = (id) => (id === view.you.id ? (view.you.seen ? view.you : null) : view.yours.find((y) => y.id === id) ?? null);
  cover(side, fit, here, pulled, ship);
  const covering = side.cover?.by ?? null;
  const bound = fit.filter((m) => m.sworn !== undefined && view.yours.some((y) => y.id === m.sworn)); // to a mate of yours
  out.focus = focus(side, fit, view.yours, covering, view.you, bound);
  const onYou = places(side, fit.filter((m) => !bound.includes(m)), view.you, covering);
  for (const m of fit) {
    if (bound.includes(m)) out.orders.set(m.id, { quarry: m.sworn });
    else if (m.id === covering) out.orders.set(m.id, { quarry: side.cover.chaser });
    else if (side.drawn.has(m.id) && onYou.has(m.id) && view.you.seen) out.orders.set(m.id, { quarry: view.you.id });
    else if (side.pickers.includes(m.id)) out.orders.set(m.id, { quarry: side.focus });
    else out.orders.set(m.id, onYou.has(m.id) ? {} : { spare: true });
  }
  return out;
}

/** The nearest of the fit, none sworn to someone, turns on whoever is chasing one who has just pulled out, for SQUAD.cover. */
function cover(side, fit, here, pulled, ship) {
  const c = side.cover;
  if (c && (side.t >= c.until || !ship(c.chaser) || !fit.some((m) => m.id === c.by))) side.cover = null;
  for (const id of pulled) {
    const hurt = here.find((m) => m.id === id), chaser = ship(hurt.chaser);
    const by = chaser && nearest(fit.filter((m) => m.sworn === undefined), chaser);
    if (by) side.cover = { by: by.id, chaser: hurt.chaser, until: side.t + SQUAD.cover };
  }
}

/**
 * Whom of `yours` the side picks on, and who of the `fit` go for them (`side.pickers`): the worst hurt, by turns. Never
 * one sworn to you; one `bound` to a mate of yours is one of the pickers on yours, whoever that mate is.
 */
function focus(side, fit, yours, covering, you, bound) {
  if (yours.length === 0) {
    side.focus = null;
    side.pickers = [];
    return null;
  }
  let cur = yours.find((y) => y.id === side.focus);
  if (!cur || side.t >= side.until) {
    const last = (y) => side.picked.get(y.id) ?? -1;
    cur = yours.reduce((best, y) => (y.health < best.health || (y.health === best.health && last(y) < last(best)) ? y : best));
    side.focus = cur.id;
    side.until = side.t + SQUAD.focus;
    side.pickers = [];
    side.drawn.clear();
    side.picked.set(cur.id, side.t);
  }
  for (const m of fit) if (m.hitByYou && side.pickers.includes(m.id)) side.drawn.add(m.id);
  const free = fit.filter((m) => m.id !== covering && !side.drawn.has(m.id) && m.sworn !== you.id && !bound.includes(m));
  const want = Math.min(SQUAD.pickers, fit.length - 1) - fit.filter((m) => side.drawn.has(m.id)).length - bound.length;
  side.pickers = side.pickers.filter((id) => free.some((m) => m.id === id)).slice(0, Math.max(0, want));
  while (side.pickers.length < want) {
    const rest = free.filter((m) => !side.pickers.includes(m.id));
    const others = rest.filter((m) => m.id !== side.leader);
    const next = nearest(others.length > 0 ? others : rest, cur);
    if (!next) break;
    side.pickers.push(next.id);
  }
  return side.focus;
}

/**
 * Who of the `fit` may come for you (SQUAD.onYou at most, never one picking on a mate): one sworn to you, who never
 * gives up their place, a cover whose chaser you are,
 * those you have hit off a mate, then those who had a place, then the hunters and the nearest you. One held off that you hit takes the place of the
 * one longest on you, every SQUAD.swap at most.
 */
function places(side, fit, you, covering) {
  const free = fit.filter((m) => !side.pickers.includes(m.id) && (m.id !== covering || side.cover.chaser === you.id));
  for (const id of side.onYou.keys()) if (!free.some((m) => m.id === id)) side.onYou.delete(id);
  const take = (m) => side.onYou.set(m.id, side.t);
  const sworn = free.filter((m) => m.sworn === you.id), keeps = (id) => id === covering || sworn.some((m) => m.id === id);
  /** Room for one more on you, the longest there but those who keep their place giving way; false with none. */
  const make = () => {
    if (side.onYou.size < SQUAD.onYou) return true;
    const [first] = [...side.onYou].filter(([id]) => !keeps(id)).sort((a, b) => a[1] - b[1]);
    return first !== undefined && side.onYou.delete(first[0]);
  };
  for (const m of [...sworn, ...free.filter((x) => x.id === covering || side.drawn.has(x.id))]) if (!side.onYou.has(m.id) && make()) take(m);
  while (side.onYou.size < SQUAD.onYou) {
    const rest = free.filter((m) => !side.onYou.has(m.id));
    const hunters = rest.filter((m) => m.hunter);
    const next = nearest(hunters.length > 0 ? hunters : rest, you);
    if (!next) break;
    take(next);
  }
  const hit = free.find((m) => m.hitByYou && !side.onYou.has(m.id));
  if (hit && side.t >= side.swapAt && make()) {
    take(hit);
    side.swapAt = side.t + SQUAD.swap;
  }
  return side.onYou;
}
