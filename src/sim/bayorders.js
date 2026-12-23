// Sending ships out from your capital's bay (the hangar command design, §3 and §4): what may be bought now and why not,
// the lift-off queue and its refunds, and the places a squadron sector answers. The world flies the ships; the price is
// the run's (see landing.js orderAboard).
import { steerToward } from './ai.js';
import { planKit, gunsAtRank } from './kits.js';
import { MAX_WING, planArrival } from './wing.js';
import { wingOf } from './sectormix.js';

/** The orders, in the panel's order. */
export const ORDERS = Object.freeze(['fighters', 'elite', 'bombers']);
/** A ship lifts off this long after its order, and this long after the one before, at the soonest. */
export const LIFT_AFTER = 2;
export const LIFT_EVERY = 5;
/** The rank an order opens at (ranks.js): the elite from Corporal, the bomber flight from Lieutenant. */
const RANK_NEEDED = Object.freeze({ fighters: 0, elite: 1, bombers: 3 });
/** A bomber flight: your fleet's own gunboat and frigate, on a bombing run (see fleetjobs.js). */
const BOMBERS = Object.freeze([{ role: 'gunboat', kind: 'break', flank: -1 }, { role: 'frigate', kind: 'bomb', flank: 1 }]);
/** A lifting ship is free of the bay this far out past its mouth, its own radius more. */
const CLEAR = 12;
/** A wingman's job for a way to fly (wing.js): With me is its own judgement. */
const JOBS = Object.freeze({ with: null, attack: 'strike', cover: 'cover' });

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
 * A sector's orders, `sim`'s, drawing from `rng` alone. `hooks`: `takesIn()` your capital takes ships in; `wingHeld()`
 * the wing's places taken, those still inside included; `taken()` the callsigns and spots held; `bayStanding(bay)`;
 * `holdDoor(bay)`; `launchWing(spec, bay)` and `launchBomber(spec, bay)`, the ship that lifted off, or null; `answer(from, to)`
 * the enemy's answer to a wing grown from `from` places to `to`; `emit`.
 */
export function createOrders(sim, { mix, rng, hooks }) {
  const sent = new Set(); // the orders placed here, each once a sector
  let queue = [];         // the ships still inside: `{ order, spec, bay, share, at }`
  let last = -Infinity;   // when the last of them is due
  let answered = 0;       // the places past the card's wing the sector has answered
  let filled = 0;         // the most places of the wing that stay ever held: past what are held now, a refill

  const waiting = () => queue.filter((q) => q.order.id !== 'bombers');
  /** The places of the wing that stay: none on a timer. */
  const lasting = () => sim.wing.filter((w) => w.alive && !w.beacon && !w.called).length + sim.home.stowed.length + waiting().length;
  /** The places someone has died in. */
  const dead = () => Math.max(0, Math.max(filled, sim.home.count) - lasting());
  const waveToCome = () => !sim.cleared && (sim.phase === 'arrive' ? -1 : sim.waveIndex) < sim.waves.length - 1;

  function status() {
    if (!hooks.takesIn()) return null;
    const battle = sim.home.fleet !== null, rank = sim.ship.perks.rank;
    const free = MAX_WING - hooks.wingHeld();
    // A new place in a squadron sector is sold only while a wave is still to come; a dead one's refill to the end.
    const allowed = battle || waveToCome() ? free : Math.min(free, dead());
    const order = (id, count) => {
      let reason = null;
      if (id === 'bombers' && !battle) reason = 'battle';
      else if (rank < RANK_NEEDED[id]) reason = 'rank';
      else if (sent.has(id)) reason = 'sent';
      else if (sim.battleOver || sim.cleared || (id === 'bombers' && sim.finisher)) reason = 'late'; // a capital already beaten is nothing to bomb
      else if (id !== 'bombers' && allowed <= 0) reason = free <= 0 ? 'full' : 'late';
      return { count, reason };
    };
    return {
      cover: battle, placed: sent.size,
      orders: {
        fighters: order('fighters', Math.max(1, Math.min(2, allowed))), elite: order('elite', 1), bombers: order('bombers', BOMBERS.length),
      },
    };
  }

  /** The ships of order `id`, `count` of them, flying `way`. */
  function specsOf(id, count, way) {
    const r = rng.fork(`${id} ${sim.time}`);
    if (id === 'bombers') return BOMBERS.map((s) => ({ ...s, job: 'bombing', lead: false, elite: false, look: r.int(0, 0xffffffff) }));
    const job = way === 'cover' && sim.home.fleet === null ? null : JOBS[way];
    return planArrival(r, count, hooks.taken()).map((s) => ({
      ...s, bought: true, job, carrier: sim.home.cap.id,
      kit: id === 'elite' ? planKit(r.fork('kit'), 'wingman', null, gunsAtRank(sim.ship.perks.rank)) : null,
    }));
  }

  return {
    status,

    /** Order `id` from the bay you are aboard, its ships flying `way` ('with', 'attack', 'cover'), `price` paid: whether it was. */
    send(id, way, price) {
      const l = sim.player.landing, now = status()?.orders[id];
      if (l?.phase !== 'aboard' || !now || now.reason) return false;
      const bay = sim.home.cap.plan.bays.indexOf(l.bay), stayed = lasting();
      const specs = specsOf(id, now.count, way), order = { id, ships: specs.length, refunded: 0, away: false };
      const share = Math.floor(price / specs.length);
      specs.forEach((spec, i) => {
        last = Math.max(sim.time + LIFT_AFTER, last + LIFT_EVERY);
        queue.push({ order, spec, bay, share: i === specs.length - 1 ? price - share * i : share, at: last });
      });
      sent.add(id);
      if (id !== 'bombers' && sim.home.fleet === null) {
        filled = Math.max(filled, stayed + specs.length);
        const card = wingOf(mix), more = stayed + specs.length - (card + answered);
        if (more > 0) {
          hooks.answer(card + answered, card + answered + more);
          answered += more;
          hooks.emit({ type: 'enemyAnswers' });
        }
      }
      return true;
    },

    /** A step: the ships due lift off; those whose bay, capital or fight has gone are refunded. */
    step() {
      if (queue.length === 0) return;
      const cap = sim.home.cap, gone = !cap.alive || Boolean(cap.core) || Boolean(sim.battleOver) || sim.cleared;
      let refund = 0;
      queue = queue.filter((q) => {
        if (gone || !hooks.bayStanding(q.bay)) {
          refund += q.share;
          if (++q.order.refunded === q.order.ships) sent.delete(q.order.id);
          return false;
        }
        if (!hooks.holdDoor(q.bay) || sim.time < q.at - 1e-9) return true;
        if (q.order.id === 'bombers') hooks.launchBomber(q.spec, q.bay);
        else hooks.launchWing(q.spec, q.bay);
        if (!q.order.away) hooks.emit({ type: 'orderAway', order: q.order.id });
        q.order.away = true;
        return false;
      });
      if (refund > 0) hooks.emit({ type: 'orderRefunded', amount: refund });
    },

    /** The wing's places the ships still inside hold, and their callsigns and spots. */
    waiting: () => waiting().map((q) => q.spec),
  };
}
