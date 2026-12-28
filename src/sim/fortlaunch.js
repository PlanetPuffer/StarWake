// What the sky fortress launches (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "Built: what the sky fortress launches"):
// ships of its navy's small and middle kinds, 2 to 6 in each of its first eight launches, then twos and threes for as long as it may launch. They run out of the hangar behind its jaws down two rails, one or two abreast, flown by the fortress till they are clear of its bow, as an
// airfield's are down its strip.
import { Vector3 } from 'three';
import { FORT } from '../gen/fortplan.js';

/**
 * The first launch `first` seconds after it wakes, then one `every` so long (the opening of its jaws to the next), and past its first eight one so much `later`, each once there is room for all of it: never more than `up` of its own in the air at once (`late`, from sector 10), and never past the game's own limit.
 * Its jaws are open `opens` seconds before the first leaves, the rows come `apart`, and it holds them `holds` after the last is out. Of each launch the first `each` pay, up to `pays` in a fight.
 */
export const LAUNCH = { first: 3, every: 8, later: 12, opens: 1.3, apart: 0.8, holds: 0.5, up: 6, late: 7, each: 2, pays: 8 };
/** How many launches it makes at its full size and pace. */
export const LAUNCHES = 8;
/**
 * What it carries: how often each kind is drawn, the `most` of it in a launch, the sector it comes `from`; of the `odd` ones, which hurt four times what a dart does, a launch has one at the most. The smaller first, as they leave.
 * None a minelayer or a frigate: a minelayer's mines and a frigate's missiles took more of you than all the rest it launched. No shield drone: it would shelter the fans.
 */
export const CARRIES = Object.freeze({
  dart: { often: 5, most: 3 }, rammer: { often: 1.5, most: 1, odd: true }, pulsedrone: { often: 1.5, most: 1, odd: true, from: 9 }, buzzsaw: { often: 1.5, most: 1, odd: true, from: 6 },
  sniper: { often: 3, most: 2 }, strafer: { often: 4, most: 2 },
});
const LATE = 10; // the sector its largest launches come from
/** The fewest and the most ships of a launch in sector `s`. */
export const sizesAt = (s) => [s < 9 ? 2 : 3, s < 7 ? 4 : s < LATE ? 5 : 6];
const RUNS = Object.freeze({ from: 14, to: 70 }); // units a second along its rail as it is seen first, and as it leaves
const KINDS = Object.keys(CARRIES);

/** The kinds it may launch in sector `s`. */
export const kindsAt = (s) => KINDS.filter((k) => s >= (CARRIES[k].from ?? 0));

/** What its launches in sector `s` bring, from `rng`: a call for each, first to last and without an end, a list of roles, never the one before it over again. */
export function launchesFrom(rng, s) {
  const kinds = kindsAt(s), [least, most] = sizesAt(s);
  let drawn = 0, last = '';
  /** `n` roles, the smaller first. */
  const draw = (n) => {
    const load = [];
    while (load.length < n) {
      const may = kinds.filter((k) => load.filter((r) => r === k).length < CARRIES[k].most && !(CARRIES[k].odd && load.some((r) => CARRIES[r].odd)) && !(load.length === 2 && load[0] === k && load[1] === k));
      let at = rng.range(0, may.reduce((sum, k) => sum + CARRIES[k].often, 0));
      load.push(may.find((k) => (at -= CARRIES[k].often) < 0) ?? may.at(-1));
    }
    return load.sort((a, b) => KINDS.indexOf(a) - KINDS.indexOf(b));
  };
  return () => {
    const [from, to] = drawn++ < LAUNCHES ? [least, most] : [2, least];
    let load;
    do load = draw(rng.int(from, to)); while (load.join() === last);
    last = load.join();
    return load;
  };
}

const _at = new Vector3(), _way = new Vector3(), _p = [0, 0, 0], AHEAD = new Vector3(0, 0, -1);
const RAIL = FORT.jaws.rails, DOWN = new Vector3(...RAIL.to).sub(new Vector3(...RAIL.from)), LONG = DOWN.length(), GAINS = (RUNS.to ** 2 - RUNS.from ** 2) / (2 * LONG);
DOWN.normalize();

/** The launching deck of fortress `w`. `io` is the world's: `sector`, this one's number; `room()`, how many more may fly; `launch(role, at, way, pays)`, one made there, or null; `strain`; `tell`. */
export function createDeck(w, io) {
  const out = [], ships = []; // on their rails; in the air
  let wait = LAUNCH.first, open = 0, load = null, side = 1, paid = 0, shuts = 0, sent = 0, warned = false; // (`sent`: launches wholly out)
  const { body } = w;
  /** Where on the rail to its `s` a ship is `t` seconds in, into `_at`, and the way it looks, into `_way`; how far along that is. */
  function onRail(s, t) {
    const far = Math.min(1, (RUNS.from * t + (GAINS * t * t) / 2) / LONG);
    for (let k = 0; k < 3; k++) _p[k] = (RAIL.from[k] + (RAIL.to[k] - RAIL.from[k]) * far) * (k ? 1 : s);
    w.out(_p, _at);
    _way.set(s * DOWN.x, DOWN.y, DOWN.z).applyQuaternion(body.flight.quaternion);
    return far;
  }
  /** Along its rail with the fortress, till it is clear of its bow and flies on its own. */
  function runs(o, dt) {
    const { ship } = o, f = ship.flight;
    if (!ship.alive) return false;
    o.t += dt;
    const far = onRail(o.side, o.t);
    f.position.copy(_at);
    f.quaternion.setFromUnitVectors(AHEAD, _way);
    f.velocity.copy(_way).multiplyScalar(RUNS.from + GAINS * o.t).add(body.flight.velocity);
    f.throttle = 1;
    if (far < 1) return true;
    Object.assign(ship, { idle: false, onStrip: undefined });
    ships.push(ship);
    return false;
  }
  /** One or two of what is left of this launch set out, abreast: none while the sky has no room, and none lost by it. */
  function setOut() {
    for (let k = Math.min(2, load.length); k > 0; k--) {
      const pays = load.fresh < LAUNCH.each && paid < LAUNCH.pays;
      onRail(side, 0);
      const ship = io.room() > 0 ? io.launch(load[0], _at, _way, pays) : null;
      if (!ship) return;
      open = LAUNCH.opens - LAUNCH.apart; // (the next row, or the rest of this one, comes behind it)
      load.shift();
      load.fresh++;
      if (pays) paid++;
      Object.assign(ship, { idle: true, onStrip: { host: body } });
      out.push({ ship, side, t: 0 });
      side = -side;
      io.tell('launched', _at, null, { ship: ship.id });
    }
  }
  return {
    ships,
    /** It is woken. */
    begin() { wait = LAUNCH.first; },
    /** `dt` of its fight: its next launch begun once its pause is over and there is room for it. */
    step(dt) {
      for (let i = ships.length - 1; i >= 0; i--) if (!ships[i].alive) ships.splice(i, 1);
      wait -= dt;
      if (w.bare || w.launching || wait > 0) return;
      [load] = w.loads;
      if (ships.length + load.length > (io.sector < LATE ? LAUNCH.up : LAUNCH.late) || io.room() < load.length) return void (load = null);
      load.fresh ??= 0;
      wait = sent < LAUNCHES - 1 ? LAUNCH.every : LAUNCH.later;
      open = shuts = 0;
      w.launching = true;
      const endless = sent >= LAUNCHES && !warned; // the first past its eight
      warned ||= endless;
      io.tell('jaws', w.out(FORT.jaws.at, _at), null, { warn: LAUNCH.opens, count: load.length, ...(endless && { endless }) });
    },
    /** `dt` of what is under way, whatever it is at: what is on its rails goes on out, the next row follows unless it lists or has gone back to its work, and its jaws shut after the last. */
    runs(dt, more) {
      if (!w.launching) return;
      for (let i = 0; i < out.length;) if (runs(out[i], dt)) i++; else out.splice(i, 1);
      open += dt;
      if (load && (w.bare || !more)) load = null; // (the rest of it stays aboard)
      if (load && open >= LAUNCH.opens) setOut();
      if (load && !load.length) {
        w.loads.shift();
        if (!w.loads.length) w.loads.push(w.more());
        sent++;
        load = null;
      }
      if (load || out.length) return;
      shuts += dt;
      if (shuts >= LAUNCH.holds) w.launching = false;
    },
    /** The fortress is gone, and what is still on its rails with it. */
    burns() { for (const o of out.splice(0)) if (o.ship.alive) io.strain(o.ship, Infinity, null); w.launching = false; },
  };
}
