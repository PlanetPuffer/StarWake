// Two armies over a strip of ground (the ground war design, §2 and §3): five places, each held by a side, squads of three that
// drive up between them, fire, are hit and burn, and take a place once its guns are gone.
// The ground itself is gen/battlefield.js; how a squad moves is warsquads.js, who fires when warexchange.js; how a vehicle drives, aims and fires is vehicles.js, handed here what a battle asks
// of it. When squads come is warforces.js, how it ends warend.js. Dealt into runs by fronts.js.
import { createRng } from '../core/rng.js';
import { APART, PLACES, STRIP } from '../gen/battlefield.js';
import { hostile } from './sides.js';
import { SPOTTED_FOR, gunFire } from './spotted.js';
import { gunPoint, pivotPoint, turnPivot } from './pivots.js';
import { onField } from '../gen/shipkit/vehicles.js';
import { BURSTS, MISSED, SMALLER, sharedOf, warShareOf, warSquadOf } from './smallforce.js';
import { PLACES_OF, createVehicles, roomOf, thirdsAt } from './vehicles.js';
import { createWarAir } from './warair.js';
import { createWarDrops } from './wardrops.js';
import { createForces, forcesOf, stageOf } from './warforces.js';
import { createLastFliers } from './lastfliers.js';
import { createReckoning, worthOf } from './warend.js';
import { GUARD, CRAWLER, createWarCrawlers } from './warcrawler.js';
import { ARMS, YOUR_ARMS, createExchanges } from './warexchange.js';
import { WAR_WALKER, createWarWalker } from './warwalker.js';
import { createSquads } from './warsquads.js';
import { APART as APART_BY, SAID, createWords, waveLine } from './warwords.js';
import { FRONT_PLACES, frontGoal } from './fronts.js';
import { Vector3 } from 'three';

/** A battle's dropships and command crawlers, with who guards those, are this much larger than as built: from 150 up they looked small. */
export const LARGER = 1.25;
/** …and how large the vehicles of its squads are, drawn, hit and driven: as much smaller than their dropships as Cairn's are. */
export const WAR_SIZE = LARGER * SMALLER;
/** How large a `kind` is made there: a bunker as built. */
export const sizeOf = (kind) => ({ bunker: 1, crawler: LARGER })[kind] ?? WAR_SIZE;
/** How large what a `kind` built at `size` fires is drawn, and how it bursts, LARGER being full: as it is built, but a bunker full. */
export const shownAt = (kind, size) => (kind === 'bunker' ? LARGER : size);
/** The most of a side that drive at once, in places: what each counts for (smallforce.js warShareOf, vehicles.js PLACES_OF). */
export const ARMY = 12;
/** A bunker: its hull, and its two guns, which fire in turn at whoever is before them, a flier of the other side first. */
export const BUNKER = Object.freeze({ hull: 260, reach: 300, every: 0.4, damage: 3, shot: 260, spread: 1.4 });
/** The flak gun of a post of yours fires a few shots at theirs within its `reach` and rests, as the ships do (warair.js SALVOS); one of theirs fires at you as anywhere. */
export const POST_GUN = Object.freeze({ shots: 3, rest: 2.6, hits: 2.6, lives: 1.6, reach: 420 });
/** …and what a bunker fires at whoever is on the ground: the same, drawn as its own (render/warshots.js). */
const RATTLE = Object.freeze({ ...BUNKER, arm: 'rattle' });
/** How much of its damage a gun does (they fire less than half the time, so it may be more than the whole): yours at what you hit a moment ago, at anyone while the place before them stands open by your hand (`opened`), and at the rest (`air`: at whoever flies, or your flak would win the sky for you); theirs at what is yours. Your command crawler takes the whole of it, or their few lots never bring it down; what stands in a scrape takes this much of either's. */
export const FIRE = Object.freeze({ air: Object.freeze({ spotted: 1.9, yours: 0.45 }), spotted: 2, opened: 4.5, yours: 1.5, theirs: 1.6, crawler: 2, dugIn: 0.6 });
/** With nobody to come on either side every hit of one army on the other counts so many times: the last few of each are soon done with one another, whoever wins it. */
export const LAST_ONES = 3;
/** From sector 3, 5, 8 and 12 on: how many times its hull each vehicle of a squad has, of either army… */
export const TOUGH = Object.freeze([3, 2.2, 1.4, 1.2]);
/** …and each gun and bunker of a post… */
export const POSTS = Object.freeze([2.5, 1.9, 1.4, 1.2]);
/** …and how much of a hit you and your wing take, whoever of theirs it is from. */
export const HITS_YOU = Object.freeze([1, 0.6, 0.5, 0.45]);
/** A place falls with its guns gone and a vehicle of the other side within `near` of its mast along the strip, none of its own there, for `for` seconds. */
export const TAKES = Object.freeze({ near: 60, for: 4 });
/** The battle won with their army spent, or lost, the places left with no gun or bunker standing turn to whoever has it, one so long after another (s): four at the most. */
export const TURNS = 1;

/** The post that keeps the next place from your army has no gun left, one of them at least broken by you, your wing or a bombing run you earned: whoever of theirs is on the ground gives ground for so long (s), and yours pushes on without a halt till it has it (warsquads.js `presses`). The same as the one before it falls, if you had broken it already. */
export const OPENED = 22;
/** …and for each post of theirs broken so, wherever it is, so many squads more of yours come than the waves have, as there is room. */
export const MORE = 2;

const PAST = 24;                 // they go this far past the mast of the place they are to take
const LINES = [16, 52, 105, 180], DEEP = 28; // so far behind its first line the squads that stand there as it begins do, and up to so much more
const SETS_OUT = 60;             // a squad's foremost sets out this far into the strip
const BROAD = Object.freeze({ room: 3, ahead: 0 }); // …and the more where one is heavy: how long it is they go by (vehicles.js `roomOf`)
const BESIDE = 20;               // the room each leaves to either side of it, at Cairn's size
const GATE_UP = 170;             // the way out opens so far over your first place
const LOOK = 0.5;                // s between a bunker's looks for a foe
const AIM_UP = 2.5;              // a shot at a vehicle is laid this far over its middle: at its turret, which shows over a scrape's lip
const KINDS = Object.freeze(['stand', 'vehicle']);
const JOBS = Object.freeze({ tank: ['vehicle', 'stand'], shield: [], siegegun: KINDS, rack: ['vehicle', 'stand'], greatrockets: [], arcgun: [], flaktank: [] });

const _from = new Vector3(), _way = new Vector3();

/** What their army is made of for a battle's reckoning (warend.js): `counts` their squads and dropships by wave (forcesOf), `posts` the places they hold as it begins; a command crawler and its guard come from CRAWLER.from. */
export function theirForce(counts, posts, sector) {
  const { theirs, drops } = counts;
  return {
    squads: theirs.reduce((a, b) => a + b, 0),
    ships: theirs.reduce((n, squads, w) => n + (w > 0 ? Math.min(squads, drops?.theirs ?? 0) : 0), 0),
    stands: posts * (worthOf('gun') + worthOf('bunker')),
    others: sector >= CRAWLER.from ? GUARD.reduce((n, [kind]) => n + worthOf(kind), worthOf('crawler')) : 0,
  };
}

/**
 * The battle over `field` (gen/battlefield.js): `yours` and `theirs` the two navies, `role` one of FRONT_PLACES. A great walker leads theirs where the field has a road for one. `world`: `{ sim, emit, spent, clear, arms, drawn(side, kind), vehicle(side, hull, x, z, yaw, body, paint), gun(side, x, z, yaw) (a post's flak gun) }` and what createWarAir asks for (its `sector` the place on the curve),
 * as createBaseFight has them. `forces`: `{ yours, theirs (the squads of each wave), drops, pace, comesIn }` in place of what the role and the sector give (warforces.js). `first`: the pilot's first such battle, of which the comms say a little more. What a ground fight is asked it answers as that does (`sim.groundFight`).
 */
export function createGroundWar(outside, { seed, sector, yours, theirs, role = 'push', field, forces: given = null, first = false }) {
  const words = createWords(outside.say, () => outside.sim.time), world = { ...outside, say: words.say }; // (its walker's and crawlers' lines wait their turn with the rest)
  const { sim, emit } = world, rng = createRng(seed).fork('ground war'), { at } = field, [mine, open] = FRONT_PLACES[role], thirds = thirdsAt(sector), stage = stageOf(sector);
  const along = (ship) => at.u(ship.flight.position.x, ship.flight.position.z);
  const places = field.places.map((p, i) => ({ ...p, n: i, side: i < mine ? yours : i < mine + open ? null : theirs, held: 0, by: null, gun: null, bunker: null, opened: false, spot: p.mast, from: { gun: p.gun, bunker: p.bunker } }));
  const armies = [yours, theirs].map((side, k) => ({ side, way: k ? -1 : 1, fore: -Infinity, kinds: null, marks: [], prey: null, foe: null, driven: null, squads: [], paths: null, forces: null, skips: 0, alone: false, lasts: false, bar: null, slow: 1, shaken: 0, presses: false, ways: [{ from: 'end', points: null, breach: 0 }] }));
  armies[0].foe = armies[1];
  armies[1].foe = armies[0];
  armies[0].prey = []; // (theirs go for you and your wing, as at Cairn, and their flak tanks, with neither in reach, for your navy's fliers)
  const flying = []; // …these
  const bunkers = [];
  let walker = null; // the great walker at the head of theirs (warwalker.js), where there is one
  let drops = null; // the dropships of both (wardrops.js)
  let crawlers = null; // each army's command crawler (warcrawler.js), where the sector has them

  /** How far along its own way what stands at `u` is, for army `a`. */
  const on = (a, u) => (a.way > 0 ? u : (PLACES - 1) * APART - u);

  const squads = createSquads({ field, armies, rng: rng.fork('squads'), on, passed, walked: field.road !== null }), exchanges = createExchanges({ armies, rng: rng.fork('exchanges'), now: () => sim.time });

  // ---------- the two armies ----------

  for (const a of armies) {
    const weapons = a.prey ? YOUR_ARMS : ARMS, sharing = (n, kind) => ({ st: sharedOf(weapons[kind], warShareOf(kind), { harder: MISSED, bursts: BURSTS }), counts: warShareOf(kind) * (PLACES_OF[kind] ?? 1), share: warShareOf(kind) });
    a.driven = createVehicles({ sim, emit, spent: world.spent, drawn: (kind) => world.drawn(a.side, kind), vehicle: (hull, ...of) => world.vehicle(a.side, hull * TOUGH[stage], ...of), arms: world.arms, clear: world.clear }, {
      ground: {
        ways: a.ways, lane: (w, kind, i) => a.paths[i], closes: () => null, route: () => null, tall: () => false,
        marks: a.marks, jobOf: (kind) => JOBS[kind], atGoal: KINDS, reached() {},
        prey: a.prey, also: a.prey ? null : flying, pace: (v, dt) => squads.pace(a, v, dt), weapons, sharing, bears: (v, e) => squads.bears(a, v, e), fires: exchanges.fires, begins: exchanges.begins, slow: () => a.slow, mute: () => a.shaken > 0, spares: a.prey ? null : kept, wants: a.prey ? null : () => { const c = crawlers?.of(armies[0]); return c && !c.v.blind ? c.ship : null; } /* (none at one in its smoke) */, aimUp: AIM_UP, leans: true, size: WAR_SIZE, beside: BESIDE, wide: BROAD,
      }, rng: rng.fork(`${a.side} drives`), squad: () => a.kinds,
    });
  }
  /** Whether `a` has one of `kind`, a heavy one, already: of each it has one at a time. */
  const has = (a, kind) => { for (const v of a.driven.list) if (v.kind === kind && v.ship.alive) return true; return false; };
  /** The places `a`'s vehicles take. */
  const taken = (a) => { let n = 0; for (const v of a.driven.list) n += v.counts; return n; };
  /** A squad for `a` of whoever drives for the `few` (warSquadOf), its foremost `lead` along its way; whether there was room for it. */
  function send(a, few, lead) {
    const kinds = a.kinds = warSquadOf(few);
    const squad = squads.muster(a, lead, kinds, kinds.map((kind) => roomOf(`${a.side} ${onField(a.side, kind)}`, WAR_SIZE)));
    if (squad) musters(a, squad.all);
    return squad !== null;
  }
  /** `all` are of army `a` from now on. */
  function musters(a, all) {
    for (const v of all) {
      a.foe.marks.push({ e: v.ship, kind: 'vehicle' });
      known(v.ship, a.side, v.kind, v.counts);
    }
  }
  /** …and one that comes by dropship; with no ground for that anywhere it drives in as the others do, its foremost `lead` along its way. */
  function flyIn(a, few, lead) {
    if (!drops.room(a)) return false;
    a.kinds = warSquadOf(few);
    return drops.send(a, (all) => musters(a, all)) || send(a, few, lead);
  }
  /** Its squads, in waves: the first stands on the ground as it begins, one behind the other from where the two meet, the rest drive in from the haze. One a lost crawler would have called never sets out. */
  function muster(a, counts, flown = 0) {
    const stand = LINES.values(), from = (a.way > 0 ? STRIP.from : (PLACES - 1) * APART - STRIP.to) + SETS_OUT;
    a.forces = createForces(counts, {
      thirds, rng: rng.fork(`${a.side} waves`), pace: given?.pace, comesIn: given?.comesIn, drops: flown, has: (kind) => has(a, kind), told(w) {
        emit({ type: 'warWave', by: a.side, wave: w });
        if (!a.prey) words.say(waveLine(w, Math.min(counts[w], flown)));
      },
      send(kinds, w, down) {
        if (w > 0) return a.skips > 0 ? (a.skips--, true) : (down ? flyIn : send)(a, kinds, from + rng.range(0, SETS_OUT));
        const { value: back } = stand.next();
        for (let more = 0; more < 200; more += 20) if (send(a, kinds, a.line - back - rng.range(0, DEEP) - more)) return true;
        return true; // (no ground for it anywhere: it is not missed)
      },
    });
  }
  /** Whether `a` has no squad to come, by the road or in the air. */
  const last = (a) => a.forces.left === 0 && drops.aboard(a) === 0;
  /** With nobody to come on either side, the nearest of the other army's that has got by whoever of `a` is `u` along its way, or null: or the last of each could take the same place from one another for good. */
  function passed(a, u) {
    if (!a.lasts) return null;
    let best = null, most = -Infinity;
    for (const v of a.foe.driven.list) { const w = on(a, along(v.ship)); if (v.ship.alive && w < u && w > most) [best, most] = [v.ship, w]; }
    return best;
  }
  /** …and no vehicle left that can break a post: a flak tank or a heavy one by itself takes nothing, nor does a crawler with its guard. */
  const spent = (a) => last(a) && !a.driven.list.some((v) => v.ship.alive && JOBS[v.kind].length > 0);

  // ---------- the places ----------

  /** The first place along `a`'s way that is not `a`'s: the one it may take, for a place can fall only once the one before it has. */
  function goal(a) {
    for (let k = 0; k < PLACES; k++) { const p = places[a.way > 0 ? k : PLACES - 1 - k]; if (p.side !== a.side) return p; }
    return null;
  }
  /** Whether whoever of theirs shoots from the ground at `ship`'s spot leaves you be: their walker is at you near it (warwalker.js). */
  function kept(ship) { return walker !== null && walker.busy(ship); }
  /** The place whose gun or bunker `ship` is, if it is one. */
  const postOf = (ship) => places.find((p) => p.gun === ship || p.bunker === ship);
  const guarded = (p) => Boolean(p.gun?.alive || p.bunker?.alive);
  /** Gun and bunker of place `p`, as it begins. */
  function fortify(p) {
    const a = armies.find(({ side }) => side === p.side);
    if (!a) return;
    const yaw = Math.atan2(-Math.sin(field.heading) * a.way, Math.cos(field.heading) * a.way);
    p.gun = world.gun(a.side, p.from.gun.x, p.from.gun.z, yaw);
    p.gun.dmg.hull = p.gun.dmg.hullMax *= POSTS[stage];
    if (a.prey) p.gun.salvo = POST_GUN;
    const { plan, paint } = world.drawn(a.side, 'bunker');
    p.bunker = world.vehicle(a.side, BUNKER.hull * POSTS[stage], p.from.bunker.x, p.from.bunker.z, yaw, plan, paint);
    Object.assign(p.bunker.ai, { hitBy: -1, out: 1, charge: 0, shots: 0 });
    bunkers.push({ ship: p.bunker, a, look: rng.range(0, LOOK), wait: rng.range(0, 1), foe: null });
    for (const [kind, e] of [['gun', p.gun], ['bunker', p.bunker]]) { known(e, a.side, kind); a.foe.marks.push({ e, kind: 'stand' }); }
  }
  /** Whether any vehicle of `a` is at place `p`. */
  function standsAt({ driven: { list } }, p) {
    for (let i = 0; i < list.length; i++) if (list[i].ship.alive && Math.abs(along(list[i].ship) - p.u) < TAKES.near) return true;
    return false;
  }
  /** Whoever stands at the places over `dt`, and any that falls to them. */
  function hold(dt) {
    for (const a of armies) {
      const p = goal(a);
      for (let i = 0; i < PLACES; i++) if (places[i] !== p && places[i].by === a.side) Object.assign(places[i], { by: null, held: 0 }); // (half taken, and out of reach again)
      if (!p) continue;
      const here = !(a.shaken > 0) && !guarded(p) && standsAt(a, p) && !standsAt(a.foe, p); // (a shaken army is giving ground: it takes none)
      p.by = here ? a.side : p.by === a.side ? null : p.by;
      if (p.by !== a.side) { if (p.by === null) p.held = 0; continue; }
      p.held += dt;
      if (p.held < TAKES.for) continue;
      falls(p, a);
    }
  }
  /** Place `p` is taken by `a`. */
  function falls(p, a) {
    words.say(a.prey ? SAID.taken : SAID.lost);
    turns(p, a);
    if (!a.prey) return;
    const next = goal(a);
    gives(next);
    if (next === places[PLACES - 1]) armies[1].forces.waves.hurry(); // (only their last is left: they do not wait to send whoever is next)
  }
  /** The post of theirs that keeps place `p` from your army: its own, or, where theirs only stand (nobody's as it began, or one of yours they took), the first behind it. */
  function postAt(p) {
    for (let n = p.n; n < PLACES; n++) if (places[n].gun && sideOf(places[n].gun.id) === theirs) return places[n];
    return null;
  }
  /** Whether you have opened the way to `p`: that post is broken, by your hand. (By the place's own guns alone, whoever broke their posts first did nothing for an army held up before a place that has none.) */
  const opened = (p) => { const post = postAt(p); return Boolean(post?.opened) && !guarded(post) && !guarded(p); };
  /** `p` is the next before your army: with the way to it open, theirs falls back from it. */
  function gives(p) {
    if (!p || !opened(p) || p === places[PLACES - 1]) return; // (behind the last there is nowhere to fall back to)
    squads.yields(armies[1], OPENED);
  }
  /** Place `p` is `a`'s from now on. */
  function turns(p, a) {
    const was = p.side;
    Object.assign(p, { side: a.side, held: 0, by: null });
    reckoning.stirs(sim.time);
    emit({ type: 'placeTaken', n: p.n, by: a.side, from: was, pos: new Vector3(p.mast.x, sim.terrain.surfaceAt(p.mast.x, p.mast.z), p.mast.z) });
  }
  /** Their walker is down: they hold their fire and give ground for a while, and the next place before your army is yours, its guns blown up. */
  function breaks([mine, theirs]) {
    theirs.shaken = WAR_WALKER.shaken;
    squads.yields(theirs, WAR_WALKER.shaken);
    const p = goal(mine);
    if (!p) return;
    for (const e of [p.gun, p.bunker]) if (e?.alive) world.spent(e, null);
    falls(p, mine);
  }
  /** How far each army has come, and how far it may go: past the mast of the place it is to take. */
  function lines() {
    for (const a of armies) {
      a.fore = -Infinity;
      const { list } = a.driven;
      for (let i = 0; i < list.length; i++) if (list[i].kind === 'tank' && list[i].ship.alive) a.fore = Math.max(a.fore, on(a, along(list[i].ship)));
      a.alone = a.fore === -Infinity && a.forces !== null && last(a);
      a.lasts = a.forces !== null && a.foe.forces !== null && last(a) && last(a.foe);
      if (a.fore === -Infinity) a.fore = 0;
      const p = goal(a);
      a.limit = (p ? on(a, p.u) : (PLACES - 1) * APART) + PAST;
      a.presses = Boolean(a.prey && p && opened(p));
      a.bar = p?.gun?.alive ? p.gun : p?.bunker?.alive ? p.bunker : null;
    }
  }

  // ---------- the bunkers ----------

  const seen = (e, from) => e.alive && !e.unseen && !(e.arrival > 0) && e.flight.position.distanceTo(from) <= BUNKER.reach;
  /** Whom bunker `b` fires at: a flier of the other side, you or yours if it is theirs, else the nearest on the ground. */
  function foeOf(b) {
    const { ship, a } = b, from = pivotPoint(ship, 0, _from);
    let best = null, least = Infinity;
    const look = (e, near = 1) => {
      if (!seen(e, from)) return;
      const d = e.flight.position.distanceTo(from) * near;
      if (d < least && inFront(ship, e) && (!e.grounded || exchanges.answers(e)) && world.clear(from, e.flight.position, e)) [best, least] = [e, d];
    };
    if (a.prey) for (const e of a.prey) look(e);
    else { if (!kept(ship)) look(sim.player, 0.6); for (const w of sim.wing) if (w.side === sim.player.side) look(w); }
    if (!best) for (const m of a.marks) if (m.kind === 'vehicle') look(m.e);
    return best;
  }
  const inFront = (ship, e) => { _way.set(0, 0, -1).applyQuaternion(ship.flight.quaternion); const p = ship.flight.position, q = e.flight.position; return (q.x - p.x) * _way.x + (q.z - p.z) * _way.z > (e.grounded ? 0.52 : 0.35) * Math.hypot(q.x - p.x, q.z - p.z); };
  function fireBunker(b, dt) {
    const { ship } = b;
    b.look -= dt;
    b.wait -= dt;
    if (b.look <= 0) { b.look += LOOK; b.foe = foeOf(b); }
    if (!b.foe?.alive || ship.stun > 0 || b.a.shaken > 0) return;
    const off = turnPivot(ship, 0, world.arms.lead(pivotPoint(ship, 0, _from), b.foe, BUNKER, _way), dt);
    if (b.wait > 0 || off > 0.15) return;
    const g = ship.ai.shots++ % 2;
    b.wait = ship.ai.shots % 6 === 0 ? BUNKER.every * 4 : BUNKER.every; // in bursts, with gaps
    ship.pivots[0].fired = sim.time;
    world.arms.light(ship, gunPoint(ship, g, _from), world.arms.lead(_from, b.foe, BUNKER, _way), b.foe.grounded ? RATTLE : BUNKER);
  }

  // ---------- the whole of it ----------

  const sideOf = (id) => sides.get(id);
  /** Whether `ship` is your command crawler or a part of it. */
  const ofCrawler = (ship) => crawlers !== null && (ship.mount?.host ?? ship) === crawlers.list[0].ship;
  const sides = new Map(); // by id, the dead too: a shot outlives who fired it
  let shot = null;
  /** Dropship `ship` is gone with what it carried (`drops.fell`): its side's line, each once a battle, before what waits. */
  const tells = (ship, { vehicles }) => { if (vehicles) words.say(sideOf(ship.id) === theirs ? (shot ??= SAID.ferryShot(vehicles)) : SAID.ferryLost, true); };
  const worths = new Map(); // by id, what breaking one of theirs is worth
  const known = (e, side, kind = null, worth = worthOf(kind)) => { sides.set(e.id, side); if (kind && side === theirs) { worths.set(e.id, worth); e.byShare = true; } return e; };
  let paid = 0;
  /** The share of their force that you and your wing have broken since it was last asked: what is to be paid for it. */
  const earned = () => { const due = Math.min(1, reckoning.share) - paid; paid += due; return due; };
  let looked = 0;
  const lent = []; // what you hit a moment ago, which your wing may go for besides whoever flies (`forWing`: wing.js, and world.js for their shots)
  const gone = (list, dead) => { let n = 0; for (let i = 0; i < list.length; i++) if (!dead(list[i])) list[n++] = list[i]; list.length = n; };
  const isGone = (m) => !m.e.alive, isDown = (b) => !b.ship.alive;

  places.forEach(fortify);
  lines();
  { // each army's first line, half way to the place it is to take; where no place lies between, the one with more room behind it stands further back
    for (const a of armies) a.line = a.limit - PAST - APART / 2;
    const back = armies[0].line > armies[1].line ? armies[0] : armies[1], gap = (PLACES - 1) * APART - armies[0].line - armies[1].line;
    back.line -= Math.max(0, APART / 2 - gap);
  }
  const counts = given ?? forcesOf(role, sector);
  muster(armies[0], counts.yours, counts.drops?.yours);
  muster(armies[1], counts.theirs, counts.drops?.theirs);
  for (const a of armies) a.forces.begin();
  if (sector >= CRAWLER.from) crawlers = createWarCrawlers(world, { armies, field, rng: rng.fork('crawlers'), call: (a, c) => air.call(a, c), ground: { weapons: (a) => (a.prey ? YOUR_ARMS : ARMS), also: (a) => (a.prey ? null : flying), spares: kept, aimUp: AIM_UP, size: LARGER, beside: BESIDE, wide: BROAD, known } });
  walker = field.road ? createWarWalker(world, { armies, places, field, rng: rng.fork('walker'), tough: TOUGH[stage], called: () => { const { waves } = armies[1].forces; return waves.wave >= WAR_WALKER.wave && !waves.breath; }, alone: () => spent(armies[1]) }) : null;
  const air = createWarAir({ ...world, fly: (side, ...of) => world.fly(side, ...of).map((e) => known(e, side)) }, { armies, places, field, crawlers, walker, quiet: () => armies[1].forces.waves.breath, landed: () => drops.down(armies[0]) }, { rng: rng.fork('air'), sector });
  drops = createWarDrops(world, { armies, places, field, squads, crawlers: () => crawlers?.list ?? [], walker: () => walker?.body ?? null, size: LARGER }, {
    rng: rng.fork('drops'),
    came(ship, a) {
      known(ship, a.side, 'dropship');
      if (a.prey) { air.lures(); words.say(SAID.ferry); } else air.guards(ship);
    },
  });
  const reckoning = createReckoning({ yours, theirs, ...theirForce(counts, places.filter((p) => p.side === theirs).length, sector) });
  const sky = createLastFliers({ sim, emit, ships(out) { for (const e of air.theirs) if (e.alive) out.push(e); for (const { a, ship } of drops.landings) if (a === armies[1] && ship.alive) out.push(ship); }, leave: world.leave, unhand: world.unhand, ground: true });
  let ended = null, over = null; // how it went on the ground, and, once nobody of theirs flies any more if that is won, the battle
  words.say(SAID[role]);
  if (first) for (const line of SAID.first) words.say(line, false, 4 * APART_BY);
  const asked = { held: (side) => { let n = 0; for (const p of places) if (p.side === side) n++; return n; }, spent: (side) => spent(side === yours ? armies[0] : armies[1]), guarded: false, home: null, next: null, lasts: false };
  /** Whether it has just ended on the ground: then nobody on the ground fires any more or can be shot, and who lost drives back to its end. */
  function ends() {
    asked.guarded = places.some((p) => p.side === theirs && guarded(p));
    asked.home = places[0].side;
    asked.next = goal(armies[0]);
    asked.lasts = armies[0].lasts;
    ended = reckoning.settle(sim.time, asked);
    if (!ended) return;
    for (const a of armies) {
      a.shaken = Infinity;
      a.marks.length = 0;
      for (const v of a.driven.list) v.ship.beaten = true;
    }
    for (const p of places) for (const e of [p.gun, p.bunker]) if (e) e.beaten = true;
    for (const c of crawlers?.list ?? []) for (const e of [c.ship, ...c.parts, ...c.guard.map((v) => v.ship)]) e.beaten = true;
    squads.yields(armies[ended === 'won' ? 1 : 0], Infinity);
    walker?.ends();
    air.ends(ended);
    drops.ends();
    after = TURNS;
  }
  /** The ground is decided: lost, it is over; won, once the last of theirs in the air are shot down or away (lastfliers.js). */
  function clears(dt) {
    if (ended === 'won' && !sky.step(dt)) return;
    over = ended;
    emit({ type: 'warOver', how: over, share: reckoning.share, broken: { ...reckoning.broken }, force: reckoning.force });
  }

  let after = Infinity; // s since the last place turned, the ground decided, till the last line is said
  let turning = true; // whether a place is still to turn then
  const nextTurn = () => { const p = reckoning.dry ? null : goal(armies[ended === 'won' ? 0 : 1]); return p && !guarded(p) ? p : null; };
  /** The ground decided: the places that nobody holds any more turn to whoever has it, one after another from their side of the line, and the last line is said after the last, once it is over. With both armies spent there is nobody to go there. */
  function settles(dt) {
    if (after === Infinity || (after += dt) < TURNS) return;
    if (turning) {
      const p = nextTurn();
      if (p) { turns(p, armies[ended === 'won' ? 0 : 1]); after = 0; }
      turning = nextTurn() !== null;
    }
    if (turning || !over) return;
    words.last(reckoning.dry ? (over === 'won' ? SAID.dryWon : SAID.dryLost) : over === 'won' ? SAID.won : SAID.lostAll);
    after = Infinity;
  }

  return {
    /** The places, from your end: `{ n, u, mast, side (who holds it, or null), held (s someone else has stood there), by }`. */
    places, field, yours, theirs, role,
    /** Whose ship, vehicle or gun `id` is or was, a navy; undefined for you, your wing and whatever is neither army's. */
    sideOf,
    /** Who fights over it (warair.js). */
    air,
    /** The dropships that are here, of both armies (wardrops.js). */
    get landings() { return drops.landings; },
    /** Both command crawlers, yours first (warcrawler.js `list`): none before CRAWLER.from. */
    crawlers: crawlers?.list ?? [],
    /** The great walker at the head of theirs (warwalker.js), or null. */
    walker,
    /** Both armies: `{ side, way, driven, marks }`, yours first. */
    armies,
    /** Where they fire now (warexchange.js `list`). */
    exchanges: exchanges.list,
    by: theirs,
    get vehicles() { return armies[1].driven.list; },
    brings: [...armies.flatMap(({ side }) => ['tank', ...thirds, 'bunker', ...(crawlers ? ['crawler'] : [])].map((vehicle) => ({ vehicle, side }))), ...[yours, theirs].map((side) => ({ role: 'lander', side })), ...air.brings],
    /** 'won' or 'lost' once it has ended, else null; and what became of their force (warend.js). */
    get over() { return over; },
    /** The same of the ground alone: from then on nothing on it fires or breaks, though the last of theirs may still fly. */
    get ended() { return ended; },
    reckoning,
    /** Where the way out opens: over your end. */
    get wayOut() { const x = at.x(0, 0), z = at.z(0, 0); return new Vector3(x, sim.terrain.surfaceAt(x, z) + GATE_UP, z); },
    dropsLeft: () => 0,
    solid: [],
    /** What the goal line says; who holds what stands under it (ui/hud.js). */
    get goal() { return ended === 'won' && !over ? `CLEAR THE SKY · ${sky.up} STILL FLYING` : frontGoal(role); },
    /** How far along the strip the line between the two armies runs: half way between their foremost tanks, and never past the foremost place of either. */
    get front() {
      const [a, b] = armies, long = (PLACES - 1) * APART;
      let from = 0, to = long;
      for (const p of places) { if (p.side === yours) from = Math.max(from, p.u); if (p.side === theirs) to = Math.min(to, p.u); }
      return Math.min(to, Math.max(from, (a.fore + long - b.fore) / 2));
    },
    holds: (ship) => ship.grounded && sides.has(ship.id),
    mark(ship) {
      ship.spottedAt = sim.time;
      air.mark(ship);
      if (!ship.grounded || ship.forWing || !sides.has(ship.id)) return;
      ship.forWing = true;
      lent.push(ship);
    },
    /** What a hit on `ship` by gun `source` of either army is worth: the whole of it on you, your wing and your navy's fliers, and of what a bombing run of yours drops. */
    takes(ship, source) {
      const by = sideOf(source);
      if (air.bombs(source)) { ship.bombedAt = sim.time; return !ship.grounded ? 1 : (postOf(ship) ? POSTS : TOUGH)[stage]; } // (it breaks as much from any sector on)
      if (ship === sim.player || ship.wing) return HITS_YOU[stage]; // (their walker's too)
      if (by === undefined) return 1;
      if (!ship.grounded) {
        if (by !== yours) return 1;
        air.sting(ship, source);
        return gunFire(ship, sim.time, FIRE.air.spotted, FIRE.air.yours);
      }
      return (by === yours ? gunFire(ship, sim.time, FIRE.spotted, armies[0].presses ? FIRE.opened : FIRE.yours) : ofCrawler(ship) ? FIRE.crawler : FIRE.theirs) * (ship.ai?.war?.dug ? FIRE.dugIn : 1) * (armies[0].lasts ? LAST_ONES : 1);
    },
    /** The share of their force to pay for, asked as anything is destroyed. */
    worth: earned,
    /** The deck of dropship `ship` is shot off it by `by`, and its load with it: the share of their force to pay for. */
    spill(ship, by) {
      const lost = drops.fell(ship, true);
      if (sideOf(ship.id) === theirs) reckoning.fell(lost.places, by, sim.time);
      tells(ship, lost);
      return earned();
    },
    fell(ship, by) {
      air.fell(ship, by);
      if (ship.grounded && sides.has(ship.id)) reckoning.stirs(sim.time);
      const aboard = drops.fell(ship);
      tells(ship, aboard);
      const yours = by ?? (ship.bombedAt === sim.time ? 'wing' : null), p = postOf(ship); // (what a bombing run you earned breaks is yours)
      if (p?.side === theirs) {
        p.opened ||= yours === 'player' || yours === 'wing';
        if (!guarded(p)) { // (its last gun: this can be so only once)
          if (p.opened) armies[0].forces.more(MORE);
          if (asked.next && postAt(asked.next) === p) { words.say(SAID.open); gives(asked.next); }
        }
      }
      if (worths.has(ship.id)) reckoning.fell(worths.get(ship.id) + aboard.places, yours, sim.time);
    },
    step(dt) {
      words.step();
      looked -= dt;
      if (looked <= 0) { // whom your armour's light guns and flak are for
        looked += LOOK;
        for (let i = lent.length - 1; i >= 0; i--) if (!lent[i].alive || sim.time - lent[i].spottedAt > SPOTTED_FOR) { lent[i].forWing = false; lent.splice(i, 1); }
        const { prey } = armies[0];
        prey.length = 0;
        for (const e of sim.enemies) if (e.alive && !e.grounded && !e.mount && hostile(yours, e.side)) prey.push(e);
        flying.length = 0;
        for (const e of air.ours) if (e.alive) flying.push(e);
        for (const b of air.bombers) if (b.ship.alive) flying.push(b.ship);
        for (const { a, ship } of drops.landings) if (a.prey && ship.alive) flying.push(ship);
        for (const p of places) {
          if (!p.gun?.alive) continue;
          if (p.gun.friendly) p.gun.ai.quarry = ended ? null : nearestOf(prey, p.gun, POST_GUN.reach);
          else { // theirs: held while their army is shaken, and with their walker at you by it, at your fliers and not at you
            const shaken = armies[1].shaken > 0, holds = shaken || kept(p.gun);
            if (holds || p.gun.ai.waits) p.gun.ai.quarry = holds && !shaken ? nearestOf(flying, p.gun, POST_GUN.reach) : null;
            p.gun.ai.waits = holds;
          }
        }
      }
      lines();
      if (walker?.step(dt)) breaks(armies);
      for (const a of armies) a.shaken -= dt;
      squads.step(dt);
      exchanges.step(dt);
      for (const a of armies) {
        a.driven.step(dt);
        gone(a.marks, isGone);
      }
      crawlers?.step(dt);
      for (const b of bunkers) if (b.ship.alive) fireBunker(b, dt);
      gone(bunkers, isDown);
      air.step(dt);
      drops.step(dt);
      if (ended) {
        settles(dt);
        if (!over && sim.player.alive) clears(dt);
        return;
      }
      hold(dt);
      for (const a of armies) { const n = taken(a) + drops.aboard(a); a.forces.step(dt, n, ARMY - n); }
      if (!sim.player.alive) return; // (nothing is decided once you are down)
      ends();
      if (ended) clears(0);
    },
  };
}

/** The nearest of `list` to `ship` within `reach`, or null. */
function nearestOf(list, ship, reach) {
  let best = null, least = reach;
  for (const e of list) { const d = e.flight.position.distanceTo(ship.flight.position); if (d < least) [best, least] = [e, d]; }
  return best;
}

