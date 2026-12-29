// Sending ships out from your capital (the hangar command design, §3 and §4; the brood shop design for the Hive-ark's maw):
// what each side's sells, what may be bought now and why not, the pilots who may be asked for, the lift-off queue and
// its refunds (the rescue shuttle lifts off by it too, see rescue.js), and the places a squadron sector answers. The
// world flies the ships; the price is the run's (see landing.js orderAboard).
import { steerToward } from './ai.js';
import { planKit, gunsAtRank } from './kits.js';
import { MAX_WING, planArrival } from './wing.js';
import { mateSpec } from './squadron.js';
import { SQUADRON_WING, wingOf } from './sectormix.js';
import { ORDERS } from './capitalstate.js';

/** A ship lifts off this long after its order, and this long after the one before, at the soonest. */
export const LIFT_AFTER = 2;
export const LIFT_EVERY = 5;
/** A bomber flight: your fleet's own gunboat and frigate, on a bombing run (see fleetjobs.js). */
const BOMBERS = Object.freeze([{ role: 'gunboat', kind: 'break', flank: -1 }, { role: 'frigate', kind: 'bomb', flank: 1 }]);
/** A lifting ship is free of the bay this far out past its mouth, its own radius more. */
const CLEAR = 12;
/** A wingman's job for a way to fly (wing.js): With me is its own judgement. */
const JOBS = Object.freeze({ with: null, attack: 'strike', cover: 'cover' });

/** `count` wingmen for an order placed `at` (see SOLD), `kitted` each with a full kit. */
const wingmen = (at, count, kitted) => planArrival(at.rng, count, at.taken()).map((s) => ({
  ...s, ...at.marks, kit: kitted ? planKit(at.rng.fork('kit'), 'wingman', null, gunsAtRank(at.rank)) : null,
}));

/**
 * What each side's capital sells, an entry an order in the panel's order: a navy's `bay`, and the Hive-ark's `maw`.
 * - What it costs: `price`, before the scaling (landing.js orderPrice); null for one priced by who is asked for.
 * - What it needs: the `rank` it opens at (ranks.js); a `battle`; `wing`, places in your wing; `not`, the order it may not
 *   go beside in a squadron sector (a band's rule: the hangar command design, §4.2); and `refused(now)`, a reason of its own or null.
 * - What it sends: `count(now)` ships, `ships(at, count)` their specs, and `lift`, the hook that sends one off. `named`: it
 *   goes by the name of the one it sends.
 * `now` is what the sector offers (see createOrders `offers`) and `at` one order as it is placed (see its `specsOf`).
 */
export const SOLD = Object.freeze({
  bay: Object.freeze({
    fighters: Object.freeze({ price: 250, rank: 0, wing: true, count: (now) => Math.max(1, Math.min(2, now.allowed)), ships: (at, count) => wingmen(at, count, false), lift: 'launchWing' }),
    elite: Object.freeze({ price: 250, rank: 1, wing: true, not: 'pilot', count: () => 1, ships: (at, count) => wingmen(at, count, true), lift: 'launchWing' }), // from Corporal
    pilot: Object.freeze({ // from Sergeant
      price: null, rank: 2, wing: true, not: 'elite', named: true, refused: (now) => (now.pilots.length === 0 ? 'none' : null),
      count: () => 1, ships: (at) => [{ ...mateSpec(at.mate), ...at.marks }], lift: 'launchWing',
    }),
    bombers: Object.freeze({ // from Lieutenant
      price: 400, rank: 3, battle: true, count: () => BOMBERS.length, lift: 'launchBomber',
      ships: (at) => BOMBERS.map((s) => ({ ...s, job: 'bombing', lead: false, elite: false, look: at.rng.int(0, 0xffffffff) })),
    }),
  }),
  maw: Object.freeze({
    /** The first of your brood to fall in this sector, back at once: the same creature, a hatchling (see broodwing.js regrow). */
    regrow: Object.freeze({
      price: 300, rank: 0, named: true, refused: (now) => (now.fallen ? null : 'fallen'),
      count: () => 1, ships: (at) => [{ id: at.fallen.id, callsign: at.fallen.name }], lift: 'launchBrood',
    }),
  }),
});

/** A lifting ship's controls: straight out of the bay, no gun; `lift.mouth` is the bay's mouth now, `lift.out` the way it opens. */
export function liftControls(ship) {
  const { out, mouth } = ship.lift, p = ship.flight.position;
  const past = (p.x - mouth.x) * out.x + (p.y - mouth.y) * out.y + (p.z - mouth.z) * out.z;
  const c = { ...steerToward(ship.flight, out), throttle: 1, boost: false, fire: false, aim: null };
  if (past > ship.radius + CLEAR) ship.lift = null;
  return c;
}

/**
 * The ships each wave of `grown` has over the same wave of `base` (two plans of one sector's waves, see run.js
 * planWaves): plain groups only (never an ace, a lead or the raid), never more than the wave grew by.
 */
export function extraShips(base, grown) {
  const key = (g) => `${g.role} ${g.side} ${g.host ?? ''}`;
  const plain = (g) => (g.ace || g.raid ? 0 : g.count - (g.lead ? 1 : 0)); // the ships of a group that are no one's leader
  const total = (wave) => wave.reduce((n, g) => n + g.count, 0);
  return grown.map((wave, i) => {
    let room = total(wave) - total(base[i]);
    const had = new Map();
    for (const g of base[i]) had.set(key(g), (had.get(key(g)) ?? 0) + plain(g));
    const extra = [];
    for (const g of wave) {
      const size = plain(g), already = had.get(key(g)) ?? 0, more = Math.min(room, size - already);
      had.set(key(g), Math.max(0, already - size));
      if (more <= 0) continue;
      const { lead: _lead, finale: _finale, ...rest } = g;
      extra.push({ ...rest, count: more });
      room -= more;
    }
    return extra;
  });
}

/**
 * The room a squadron sector's field gains over its card's `card` places once they are grown to `to`, `roomOf(places)`
 * what a card of that many has: one for each place bought, and with the last place of the wing all that such a card has
 * more. (A card's third place brings two at once: for a wave sized for two, that is over a band's ceiling. See
 * tests/squadbands.js midwayBands.)
 */
export function answeredRoom(roomOf, card, to) {
  const more = roomOf(to) - roomOf(card);
  return to < SQUADRON_WING[1] ? Math.min(more, to - card) : more;
}

/**
 * A sector's orders, `sim`'s, drawing from `rng` alone; `hires`, the named pilots who may be asked for (squadron.js
 * hiresFor's, less those hired this run). `hooks`: `sells()` whether your capital sells anything now; `dock()` which of its
 * mouths you are aboard at; `wingHeld()` the wing's places taken, those still inside included; `taken()` the callsigns and
 * spots held; `fallen()` the first of your brood to fall here, or null; `bayStanding(bay)`; `holdDoor(bay)`;
 * `launchWing(spec, bay)`, `launchBomber(spec, bay)`, `launchBrood(spec, bay)` and `launchShuttle(pod, bay)`, which lift one off;
 * `answer(from, to, mate)` the enemy's answer to a wing grown from `from` places to `to`, by `mate` when a named pilot
 * takes the last; `shuttleBack(pod)`, a shuttle that never left; `emit`.
 */
export function createOrders(sim, { mix, rng, hires = [], hooks }) {
  const sent = new Set(); // the orders placed here, each once a sector
  let queue = [];         // the ships still inside: `{ order, spec, bay, share, at }`
  let last = -Infinity;   // when the last of them is due
  let answered = 0;       // the places past the card's wing the sector has answered
  let filled = 0;         // the most places of the wing that stay ever held: past what are held now, a refill

  const waiting = () => queue.filter((q) => q.order.wing);
  /** Who may still be asked for: whoever has not lifted off here (their log says so for the rest of the run, see step). */
  const free = () => hires.filter((m) => !sim.pilotLog[m.id]?.hired);
  /** The places of the wing that stay: none on a timer, nor the old guard. */
  const lasting = () => sim.wing.filter((w) => w.alive && !w.beacon && !w.called && !w.guard).length + sim.home.stowed.length + waiting().length;
  /** The places someone has died in. */
  const dead = () => Math.max(0, Math.max(filled, sim.home.count) - lasting());
  const waveToCome = () => !sim.cleared && (sim.phase === 'arrive' ? -1 : sim.waveIndex) < sim.waves.length - 1;
  /** Your capital's side of SOLD. */
  const shop = () => (sim.home.cap.plan.maw ? SOLD.maw : SOLD.bay);

  /** What the sector offers an order now: whether it is a `battle`, the wing's `room`, the places of it `allowed`, the `pilots` free and the brood's `fallen`. */
  function offers() {
    const battle = sim.home.fleet !== null, room = MAX_WING - hooks.wingHeld();
    // A new place in a squadron sector is sold only while a wave is still to come; a dead one's refill to the end.
    return { battle, room, allowed: battle || waveToCome() ? room : Math.min(room, dead()), pilots: free(), fallen: hooks.fallen() };
  }

  /** Why order `id`, `o` of SOLD, is refused `now`, or null. */
  function refusal(id, o, now) {
    if (o.battle && !now.battle) return 'battle';
    if (sim.ship.perks.rank < o.rank) return 'rank';
    if (sent.has(id)) return 'sent';
    if (sim.battleOver || sim.cleared || (o.battle && sim.finisher)) return 'late'; // a capital already beaten is nothing to bomb
    // Orders are counted over all your landings in a sector; neither the shuttle nor hurrying the crews is one.
    const where = now.battle ? 'battle' : 'sector', most = sim.yours.orders[where];
    if (sent.size >= most) return most >= ORDERS.built[where] ? 'limit' : shop() === SOLD.maw ? 'sacs' : 'bays'; // fewer: those are broken
    if (!now.battle && sent.has(o.not)) return 'other';
    if (o.wing && now.allowed <= 0) return now.room <= 0 ? 'full' : 'late';
    return o.refused?.(now) ?? null;
  }

  function status() {
    if (!hooks.sells()) return null;
    const now = offers(), sold = shop();
    return {
      cover: now.battle, maw: sold === SOLD.maw, placed: sent.size, hires: now.pilots, fallen: now.fallen,
      orders: Object.fromEntries(Object.entries(sold).map(([id, o]) => [id, { price: o.price, count: o.count(now), reason: refusal(id, o, now) }])),
    };
  }

  /** The ships of order `id`, `count` of them, flying `way`; `mate` the named pilot asked for. */
  function specsOf(id, count, way, mate) {
    const job = way === 'cover' && sim.home.fleet === null ? null : JOBS[way];
    return shop()[id].ships({
      rng: rng.fork(`${id} ${sim.time}`), marks: { bought: true, job, carrier: sim.home.cap.id }, rank: sim.ship.perks.rank, taken: hooks.taken, mate, fallen: hooks.fallen(),
    }, count);
  }

  /** When the next ship ordered lifts off. */
  const due = () => (last = Math.max(sim.time + LIFT_AFTER, last + LIFT_EVERY));

  return {
    status,

    /**
     * Order `id` from the bay you are aboard, its ships flying `way` ('with', 'attack', 'cover'), `price` paid; `who` the
     * id of the named pilot asked for ('pilot'): whether it was.
     */
    send(id, way, price, who = null) {
      const l = sim.player.landing, now = status()?.orders[id], mate = id === 'pilot' ? free().find((m) => m.id === who) : null;
      if (l?.phase !== 'aboard' || !now || now.reason || mate === undefined) return false;
      const { wing = false, lift, named = false } = shop()[id], bay = hooks.dock(), stayed = lasting();
      const specs = specsOf(id, now.count, way, mate), order = { id, wing, lift, named, ships: specs.length, refunded: 0, away: false };
      const share = Math.floor(price / specs.length);
      specs.forEach((spec, i) => {
        queue.push({ order, spec, bay, share: i === specs.length - 1 ? price - share * i : share, at: due() });
      });
      sent.add(id);
      if (wing && sim.home.fleet === null) {
        filled = Math.max(filled, stayed + specs.length);
        const card = wingOf(mix), more = stayed + specs.length - (card + answered);
        if (more > 0) {
          hooks.answer(card + answered, card + answered + more, mate);
          answered += more;
          hooks.emit({ type: 'enemyAnswers' });
        }
      }
      return true;
    },

    /** The rescue shuttle for `pod` (see rescue.js), `price` paid, lifts off from the bay you are aboard in its turn: whether it will. */
    sendShuttle(pod, price) {
      if (sim.player.landing?.phase !== 'aboard' || !hooks.sells()) return false;
      queue.push({ order: { id: 'shuttle', lift: 'launchShuttle', ships: 1, refunded: 0, away: false }, spec: pod, bay: hooks.dock(), share: price, at: due() });
      return true;
    },

    /** A step: the ships due lift off; those whose bay, capital or fight has gone are refunded (a fight won or lost holds no shuttle back). */
    step() {
      if (queue.length === 0) return;
      const cap = sim.home.cap, gone = !cap.alive || Boolean(cap.core), over = Boolean(sim.battleOver) || sim.cleared;
      let refund = 0, stayed = false;
      queue = queue.filter((q) => {
        const { id, lift, named } = q.order;
        if (gone || (over && id !== 'shuttle') || !hooks.bayStanding(q.bay)) {
          refund += q.share;
          stayed = true;
          if (++q.order.refunded === q.order.ships) sent.delete(id);
          if (id === 'shuttle') hooks.shuttleBack(q.spec);
          return false;
        }
        if (!hooks.holdDoor(q.bay) || sim.time < q.at - 1e-9) return true;
        hooks[lift](q.spec, q.bay);
        if (id === 'pilot') sim.pilotLog[q.spec.pilot.id].hired = true; // for the run: never asked again, and the bank's to settle
        if (!q.order.away) hooks.emit({ type: 'orderAway', order: id, ...(named ? { callsign: q.spec.callsign } : {}) });
        q.order.away = true;
        return false;
      });
      if (stayed) hooks.emit({ type: 'orderRefunded', amount: refund });
    },

    /** What was paid for the ships still inside, owed back should the run end now (a won fight's shuttle has still done its work: see rescue.js). */
    owed: () => queue.reduce((n, q) => n + (sim.cleared && q.order.id === 'shuttle' ? 0 : q.share), 0),

    /** The wing's places the ships still inside hold, and their callsigns and spots. */
    waiting: () => waiting().map((q) => q.spec),
  };
}
