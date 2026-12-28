// The air over two armies (the ground war design, §3b): their ships, a lot at a time, one lot in two for your armour and the rest
// for you and your wing; four of your navy's own, who go for whoever flies at your armour; the big ones of both, high up; and, for the
// lots of theirs that you break, two strafers of yours that come in low from behind you and bomb their foremost post.
// How a lot comes and how a raid drops its shells is groundfliers.js, as over your base. groundwar.js runs it and says what a hit is worth.
import { Vector3 } from 'three';
import { APART, PLACES } from '../gen/battlefield.js';
import { markFor } from './bossquarry.js';
import { RAIDS } from './basefight.js';
import { createFlierLots } from './groundfliers.js';
import { roleMix } from './run.js';
import { hostile } from './sides.js';
import { SPOTTED_FOR } from './spotted.js';
import { SAID } from './warwords.js';
import { CROWD, nearestFoe } from './wing.js';

/** The most of theirs at once, and of yours; a lot of theirs comes this often (s), the first as you arrive. */
export const THEIRS = 8, YOURS = 4, EVERY = Object.freeze([20, 30]);
/** Yours: what flies from which sector on; one shot down is replaced so long after (s), so many in all, and one more for each lot of theirs you break. */
export const OURS = Object.freeze({ flies: [['dart', 1], ['strafer', 1], ['dart', 1], ['gunboat', 5]], back: 25, all: 6 });
/** They are drawn, hit and flown this much larger than the largest of their kind elsewhere, as the vehicles under them are (groundwar.js LARGER). */
export const WIDER = 1.6;
/** What yours does, of a wingman's fire. */
export const OURS_FIRE = 0.5;
/** How much hull they have, of theirs of the same kind: left to themselves they are worn down (see baseships.js BASE_SHIP_HULL). */
export const OURS_HULL = 0.28;
/**
 * Over a battle they fire a few shots and stop, so that each can be followed from who fires it to whom it is meant for: so many `shots` at a time, then so long a `rest` (s), each of
 * them doing `hits` times what one does elsewhere, a little less in all, and one that has missed `lives` no longer than so many s. A dart snaps three off, a strafer rakes, a gunboat's guns speak one after another; a frigate has its missiles and a sniper its beam.
 */
export const SALVOS = Object.freeze({ dart: Object.freeze({ shots: 3, rest: 1, hits: 2, lives: 1.3 }), strafer: Object.freeze({ shots: 6, rest: 0.7, hits: 1.8, lives: 1.3 }), gunboat: Object.freeze({ shots: 3, rest: 2.8, hits: 3, lives: 1.7 }) });
/** A raid of theirs drops so many shells, each doing what those that fall on your base do, but dark, and let go of without a flash: they fall from a ship you can see. */
export const LOAD = 8, BOMB = Object.freeze({ ...RAIDS.bomb, falls: true });
/** A bombing run of yours: how many strafers, how many shells each and what one does (OURS_FIRE of it), how low they come (over the ground), from how far behind you, and the most and least they fly to it. */
export const RUN = Object.freeze({ ships: 2, shells: 5, low: 46, behind: 300, way: [520, 1000], drops: 120, apart: 7, aside: 13, bomb: { damage: 80, blast: 16, flies: 1.1, lob: 4, falls: true }, leaves: 9 });
/** Every second lot of theirs that you broke brings one, one run at a time: half of it at least shot down by you or your wing, or by anyone just after you hit it, and you had a hand in it. */
export const WINS = 2;
/** Their dropships have so many darts with them from this sector on, that fly so far ahead. */
export const GUARD = Object.freeze({ from: 5, ships: 2, ahead: 90 });
/** The most ships that are up in all, beside your wing. */
export const AIR_MOST = THEIRS + YOURS + RUN.ships;

const HIGH = Object.freeze({ gunboat: [210, 260], frigate: [230, 300], sniper: [260, 340], aegis: [230, 300] }); // these stay so far over the ground…
const DEEP = 90, UNDER = 230; // …and no more than this above that; the rest fight under this
const TO_CRAWLER = 3, HOME = Object.freeze({ behind: [100, 420], aside: 200 }); // one lot of theirs in three goes for your command crawler; and where a lot that a crawler calls for comes from, behind it and to either side
const COMES = Object.freeze({ light: [70, 190], ahead: [560, 760], ours: [240, 420], aside: 270, clear: 380 }); // over the ground, how far behind its own front a lot begins, how far aside, and no nearer to you than this
const OUT = [0.3, 1.2];  // the battle won, theirs jump out one so long after another (s)
const LOOK = 0.5;        // s between two looks for whom to fight
const TURNS = 6;         // s one of theirs that one of your navy's has hit goes for that one
const ON_YOU = 4;        // …and one you hit, for you
const IDLE = 20;         // s after your last hit on anyone half of those that came for you turn to whoever does fight them: sitting out does not pay
const BOMBERS = 0.6;     // to yours, one on its way to bomb your armour counts as this near
const FOREMOST = 5;      // a raid picks among so many of your foremost vehicles

const _way = new Vector3(), _at = new Vector3(), _to = new Vector3();

/**
 * `war`: `{ armies (yours first), places, field, crawlers, walker, quiet() (whether it is the breath between two waves of theirs), landed() (your dropship while it is on the ground or just off it, or null) }` as groundwar.js has them. `world`: `{ sim, emit, say(text) (a line in the comms), lob, open(p) (is there room at p), fly(side, role, count, at, to) (a lot made at `at`, its nose to `to`), leave(ship), flee(ship) (it jumps out) }`.
 */
export function createWarAir({ sim, emit, say, lob, open, fly, leave, flee }, { armies, places, field, crawlers = null, walker = null, quiet = () => false, landed = () => null }, { rng, sector }) {
  const { at } = field, [mine, foe] = armies, ground = (x, z) => sim.terrain.surfaceAt(x, z), p = sim.player;
  const along = (a, u) => (a.way > 0 ? u : (PLACES - 1) * APART - u); // (each army counts from its own end)
  const lots = [], bombers = [], bombing = new Set(), mix = roleMix(sector, null, 1, { [foe.side]: 1 });
  const calls = new Map(), called = (a) => { const c = calls.get(a); return c?.ship.alive ? c : null; }; // by army, the crawler that has asked for its next lot
  let look = 0, broken = 0, hitAt = 0, came = 0;

  /** A place for a ship of `role` of army `a` to begin, some way behind its front and off to a side: into `_at`, or null with no room this step. */
  function begins(a, role, ahead, home) {
    const u = home ? home.site.u - a.way * rng.range(...HOME.behind) : along(a, a.fore - rng.range(...ahead)), v = home ? home.site.v + rng.range(-HOME.aside, HOME.aside) : rng.range(-COMES.aside, COMES.aside), x = at.x(u, v), z = at.z(u, v);
    _at.set(x, ground(x, z) + rng.range(...(HIGH[role] ?? COMES.light)), z);
    return open(_at) && _at.distanceTo(p.flight.position) > COMES.clear ? _at : null;
  }
  /** `ships` keep to their layer: the big ones high, the rest under them. */
  function stays(ships) {
    for (const e of ships) {
      const y = ground(e.flight.position.x, e.flight.position.z), from = HIGH[e.role] ? y + rng.range(...HIGH[e.role]) : -Infinity;
      e.band = { from, to: HIGH[e.role] ? from + DEEP : y + UNDER };
    }
    return ships;
  }
  /** `count` of `role` for army `a`, out of the haze on its side. */
  function come(a, role, count, ahead, home = null) {
    const from = begins(a, role, ahead, home);
    if (!from) return [];
    const u = along(a, a.fore);
    _to.set(at.x(u, 0), from.y, at.z(u, 0));
    const ships = fly(a.side, role, count, from, _to);
    return stays(ships);
  }

  // ---------- theirs ----------

  /** What raider `e` goes for: your dropship while it is down; else one of your foremost vehicles, or, one raid in three, a gun or bunker of your foremost post; whichever is nearest. */
  function aim(e) {
    const ferry = landed();
    if (ferry) return ferry;
    if (e.lot?.crawls) { const c = crawlers.of(mine); if (c) return c.ship; }
    const posts = e.raid.job % 3 === 2;
    let best = null, least = Infinity;
    for (const from of posts ? [stood, driven] : [driven, stood]) {
      for (const t of from()) {
        const d = t.flight.position.distanceTo(e.flight.position);
        if (d < least) [best, least] = [t, d];
      }
      if (best) return best;
    }
    return null;
  }
  const u = (e) => at.u(e.flight.position.x, e.flight.position.z);
  const driven = () => mine.driven.list.map((v) => v.ship).filter((e) => e.alive).sort((a, b) => u(b) - u(a)).slice(0, FOREMOST);
  const stood = () => [...places].reverse().map((q) => (q.side === mine.side ? [q.gun, q.bunker].filter((e) => e?.alive) : [])).find((l) => l.length) ?? [];

  const theirs = createFlierLots({
    sim, rng, mix, most: THEIRS, first: 0, every: EVERY, lob,
    fly: (role, count, far, raids) => come(foe, role, count, COMES.ahead, raids ? null : called(foe)),
    raid: { roles: RAIDS.roles, load: LOAD, bomb: BOMB, aim, hidden: () => false, waits: () => called(foe) !== null },
    came(ships, raid) {
      const home = raid ? null : called(foe), lot = { ships, downed: 0, yours: false, home, crawls: Boolean(crawlers) && !home && ++came % TO_CRAWLER === 0 }; // `home`: the crawler that called for it; `crawls`: it goes for yours
      if (home) calls.delete(foe);
      lots.push(lot);
      ships.forEach((e, i) => { e.lot = lot; e.loose = (i + theirs.fliers.length) % 2 === 0; });
      if (raid) { emit({ type: 'armourRaid' }); say(SAID.raid); }
      else if (!home) theirs.owe(1); // one in two
    },
  });
  /** Whom each of theirs that is no raider goes for: you, or one in four one of your wing; one of your navy's that has just hit it; and while you hit nobody, half of them your navy's, or your armour with none of those up. */
  function marks() {
    const idle = sim.time - hitAt > IDLE;
    const ferry = landed();
    armoured.length = 0;
    if (ferry) for (const e of theirs.fliers) if (e.raid) e.raids = ferry;
    if (idle) for (const v of mine.driven.list) armoured.push(v.ship);
    for (const e of theirs.fliers) {
      if (e.raid || !e.alive) continue;
      const { home, crawls } = e.lot;
      if (home?.ship.alive && home.foe?.alive && !home.foe.unseen) e.raids = home.foe;
      else if (crawls && crawlers.of(mine)) e.raids = crawlers.of(mine).ship;
      else if (e.stungBy?.alive && sim.time - e.stungAt <= TURNS) e.raids = e.stungBy;
      else if (idle && e.loose) e.raids = nearestFoe(e.raids, up, e, near) ?? nearestFoe(null, armoured, e, near);
      else e.raids = markFor(e, sim, 'flier', { seen: p.alive && !p.unseen, may: anywhere, squad: true });
    }
  }
  const armoured = [], anywhere = () => true, near = (w, e) => (e.alive && (up.includes(e) || armoured.includes(e)) ? e.flight.position.distanceTo(w.flight.position) : Infinity); // (never you or your wing)

  // ---------- yours ----------

  const ours = OURS.flies.filter(([, from]) => sector >= from).map(([role]) => ({ role, ship: null, wait: 0 })), up = [];
  let spare = OURS.all;
  const atCrawler = []; // those of theirs that go for your crawler
  /** How far enemy `e` counts as for `w` of yours: nearer on its way to your armour, farther with another of yours on it. */
  function far(w, e) {
    if (!e.alive || e.hidden || e.arrival > 0 || (!e.grounded && (e.mount || !hostile(mine.side, e.side)))) return Infinity;
    const d = e.flight.position.distanceTo(w.flight.position) * (e.raid ? BOMBERS : 1);
    for (const o of up) if (o !== w && o.ai.quarry === e) return d * CROWD;
    return d;
  }
  const armour = foe.driven.list, tanks = [];
  /** Those of yours that are up take whom they fight: the strafer their armour, the others whoever flies, and their armour with nobody there. */
  function hunts() {
    up.length = tanks.length = 0;
    for (const s of ours) if (s.ship?.alive) up.push(s.ship);
    for (const v of armour) tanks.push(v.ship);
    if (crawlers) { atCrawler.length = 0; for (const e of theirs.fliers) if (e.lot.crawls) atCrawler.push(e); }
    for (const w of up) {
      if (w.home?.ship.alive && (w.ai.quarry = nearestFoe(w.ai.quarry, atCrawler, w, far))) { w.ai.quarryT = Infinity; continue; }
      const first = w.role === 'strafer' ? tanks : theirs.fliers;
      w.ai.quarry = nearestFoe(w.ai.quarry, first, w, far) ?? nearestFoe(null, first === tanks ? theirs.fliers : tanks, w, far);
      w.ai.quarryT = Infinity; // (theirs to say: see ai.js stepQuarry)
    }
  }
  function send(dt) {
    for (const s of ours) {
      if (s.ship?.alive) continue;
      if (s.ship) Object.assign(s, { ship: null, wait: OURS.back });
      s.wait -= dt;
      if (s.wait > 0 || spare === 0) continue;
      const home = called(mine), [ship] = come(mine, s.role, 1, sim.time < 1 ? COMES.ours : COMES.ahead, home);
      if (!ship) continue;
      ship.home = home; // (called to your crawler: see hunts)
      calls.delete(mine);
      s.ship = ship;
      spare--;
    }
  }

  // ---------- your bombing runs ----------

  /** What a run goes for: a gun or bunker of their foremost post that still has one. */
  function foremost() {
    for (const q of places) if (q.side === foe.side) for (const e of [q.gun, q.bunker]) if (e?.alive) return e;
    return null;
  }
  let owed = 0, over = null, outs = 1;
  /** Those of theirs that are left jump out, one after another. */
  function goHome(dt) {
    if ((outs -= dt) > 0) return;
    outs = rng.range(...OUT);
    const e = theirs.fliers.find((o) => o.alive);
    if (e) flee(e);
  }
  /** Two strafers set out from behind you for `on`, low. */
  function set(on) {
    const to = on.flight.position, dir = _way.copy(to).sub(p.flight.position).setY(0), off = dir.length();
    if (off < 1) dir.set(1, 0, 0);
    else dir.divideScalar(off);
    const long = Math.min(RUN.way[1], Math.max(RUN.way[0], off + RUN.behind)), way = dir.clone(), ships = [];
    for (let i = 0; i < RUN.ships; i++) {
      const k = (i - (RUN.ships - 1) / 2) * 2 * RUN.aside, x = to.x - way.x * (long + 26 * i) - way.z * k, z = to.z - way.z * (long + 26 * i) + way.x * k;
      _at.set(x, ground(x, z) + RUN.low + 6, z);
      const [ship] = fly(mine.side, 'strafer', 1, _at, _to.set(to.x, _at.y, to.z));
      if (!ship) continue;
      ship.bound = new Vector3();
      ships.push(ship);
      bombing.add(ship.id);
      bombers.push({ ship, way, k, spot: to.clone(), left: RUN.shells, past: 0 });
    }
    if (ships.length) { emit({ type: 'bombRun' }); say(SAID.bombers); }
    return ships.length > 0;
  }
  function bombs(dt) {
    for (let i = bombers.length - 1; i >= 0; i--) {
      const b = bombers[i], { ship, way, spot } = b, q = ship.flight.position;
      if (!ship.alive) { bombers.splice(i, 1); continue; }
      const to = (spot.x - q.x) * way.x + (spot.z - q.z) * way.z; // how far it still is
      let y = -Infinity;
      for (let d = 0; d <= 160; d += 40) y = Math.max(y, ground(q.x + way.x * d, q.z + way.z * d));
      if (b.left > 0) { // (onto its line, by what it is off it)
        const side = (spot.x - q.x) * -way.z + (spot.z - q.z) * way.x + b.k;
        ship.bound.set(q.x + way.x * 120 - way.z * side, y + RUN.low, q.z + way.z * 120 + way.x * side);
        const n = RUN.shells - b.left, drop = (n - (RUN.shells - 1) / 2) * RUN.apart;
        if (to + drop > RUN.drops) continue;
        const x = spot.x + way.x * drop - way.z * b.k * 0.3, z = spot.z + way.z * drop + way.x * b.k * 0.3;
        lob(ship, q.clone(), _at.set(x, spot.y, z).clone(), RUN.bomb.flies, RUN.bomb);
        b.left--;
        continue;
      }
      b.past += dt; // up and away over them, and round for home
      const k = Math.min(1, b.past / RUN.leaves), s = b.k > 0 ? 1 : -1;
      ship.bound.set(q.x + way.x * 120 * (1 - 2 * k) - way.z * s * 90, y + RUN.low + 160 * k, q.z + way.z * 120 * (1 - 2 * k) + way.x * s * 90);
      if (b.past < RUN.leaves || q.distanceTo(p.flight.position) < COMES.clear) continue;
      leave(ship);
      bombers.splice(i, 1);
    }
  }

  return {
    /** Theirs that fly, and yours; and your bombers. */
    get theirs() { return theirs.fliers; },
    ours: up, bombers,
    /** The lots of theirs you have broken. */
    get broken() { return broken; },
    /** Of what your side has to come. */
    get spare() { return spare; },
    /** All that comes, for it to be drawn ahead. */
    brings: [...mix.map(([role]) => ({ role, side: foe.side })), ...['strafer', ...ours.map(({ role }) => role)].map((role) => ({ role, side: mine.side }))],
    /** Whether ship `id` is, or was, one of your bombers. */
    bombs: (id) => bombing.has(id),
    /** Dropship `ship` of theirs has set out: it has its darts with it, where there is room for them. */
    guards(ship) {
      if (sector < GUARD.from || theirs.fliers.length + GUARD.ships > THEIRS) return;
      _at.copy(ship.flight.position).addScaledVector(_way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion), GUARD.ahead);
      _at.y = Math.min(_at.y, ground(_at.x, _at.z) + UNDER);
      if (!open(_at)) return;
      const lot = { ships: stays(fly(foe.side, 'dart', GUARD.ships, _at, _to.copy(p.flight.position).setY(_at.y))), guard: true, downed: 0, yours: false, home: null, crawls: false }; // (`guard`: breaking it wins no bombing run)
      for (const e of lot.ships) e.lot = lot;
      theirs.fliers.push(...lot.ships);
    },
    /** Your dropship has set out: one of their next lots is a raid. */
    lures() { theirs.owe(1); },
    /** Crawler `c` (warcrawler.js) of army `a` asks for the next of its fliers. */
    call(a, c) { calls.set(a, c); },
    /** `ship` was hit by you. */
    mark(ship) {
      hitAt = sim.time;
      if (!ship.lot) return;
      ship.lot.yours = true;
      Object.assign(ship.ai, { quarry: p, quarryT: ON_YOU }); // it turns on you
    },
    /** `ship` of theirs was hit by `by`, the id of one of your navy's. */
    sting(ship, by) { for (const e of up) if (e.id === by) Object.assign(ship, { stungBy: e, stungAt: sim.time }); },
    /** `ship` is shot down, `by` 'player', 'wing' or anyone else. */
    fell(ship, by) {
      const { lot } = ship;
      if (!lot || lot.guard) return;
      if (by === 'player') lot.yours = true;
      if (by === 'player' || by === 'wing' || sim.time - ship.spottedAt <= SPOTTED_FOR) lot.downed++;
      if (lot.ships.some((e) => e !== ship && e.alive)) return;
      lots.splice(lots.indexOf(lot), 1);
      if (!lot.yours || lot.downed * 2 < lot.ships.length) return;
      spare++;
      if (++broken % WINS === 0) owed++;
    },
    /** The battle is over: no more come, nobody bombs anything, and theirs go home if they lost it. */
    ends(how) {
      over = how;
      theirs.leaveOff();
      owed = 0;
    },
    step(dt) {
      theirs.step(dt);
      if (over) { if (over === 'won') goHome(dt); return void bombs(dt); }
      if (!walker?.busy() && !quiet()) theirs.next(dt); // (while their walker is at you no more of them come, nor in the breath between two waves)
      send(dt);
      if (owed > 0 && !bombers.length) { const on = foremost(); if (on && set(on)) owed--; }
      bombs(dt);
      look -= dt;
      if (look > 0) return;
      look += LOOK;
      marks();
      hunts();
    },
  };
}
