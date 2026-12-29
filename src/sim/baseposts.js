// Your outposts in an attack on Cairn (the port, outposts and life design's §4): from level I each tells of what comes on its
// own side sooner, and once an attack fills the shield of a pilot who flies low along its strip; and one attack in two sends
// a group of raiders at one of them, whose hits break its top level alone. Losing it changes nothing about winning. basefight.js
// asks it; what of an outpost is solid stands with the rest (basestands.js), its guns are in baseguns.js, its ships in baseships.js.
import { Vector3 } from 'three';
import { LANDINGS, OUTPOSTS, POST_FLOOR, POST_STRIP, outpostAt } from '../gen/baseplan.js';
import { postKey, postLeft } from './base.js';
import { postFor } from './baseattack.js';

/** How long before a dropship starts down one is told of it, and before the next raid on the base sets out (s). */
export const SOONER = Object.freeze({ landing: 15, raid: 10 });
/** The raid at an outpost: from how far beyond it and how high over it they come; how many shells they drop between them, each number as likely; and how many of those one takes and stands: it breaks on the next. */
export const POST_RAID = Object.freeze({ from: 740, high: 150, shells: [7, 11], stands: 9 });
/** Where a pilot's shield is filled: so high over the strip's deck, so far off its line and so far along it either way, for so long (s). */
export const POST_SHIELD = Object.freeze({ high: 45, off: 30, along: 62, held: 0.15 });
const NEAR = 90, OVER = 40; // a shell that bursts so near an outpost's middle, and no higher over it, has hit it
const LANDS = 2.5;          // s after the last shell is let go of, by when it is down

/**
 * The outposts of `base` in a fight: `posts`, the order the attack goes for them in (baseattack.js drawPosts), `stands` what stands (createBaseStands), `landings` the fight's, sent in turn, `broken` what has broken in it, `rng` a stream of its own,
 * `down(ship)` the world's, for one that breaks. With none that stands nothing here draws or says anything.
 */
export function createBasePosts({ sim, emit, down }, { base, broken, posts, taken = [], stands, landings, rng }) {
  const mine = OUTPOSTS.filter(({ id }) => postLeft(base, id) > 0), at = (side) => (postLeft(base, side, broken) > 0 ? stands.posts.find((s) => s.stand.at === postKey(side) && s.alive) : null);
  const lamps = Object.fromEntries(mine.filter(({ id }) => !taken.includes(id)).map(({ id }) => [id, 0])); // by side, how long you have been low over its strip; gone once its shield is `taken`
  const target = postFor(base, posts), marks = [], pin = { at: new Vector3(), what: 'post' };
  let phase = target ? 'waits' : 'none', raiders = [], hits = 0, falling = 0, toldLot = -1;
  const mark = (m, on) => { const i = marks.indexOf(m); if (on && i < 0) marks.push(m); else if (!on && i >= 0) marks.splice(i, 1); };
  function ends(as) {
    phase = as;
    mark(pin, false);
    if (as === 'held') emit({ type: 'postHeld', side: target });
  }

  return {
    /** What the radar shows of them: the outpost that is gone for, and the ground a dropship told of comes down on, `{ at, what }`. */
    marks,
    /** The side of the outpost that is or may yet be broken in this attack, or null. */
    get undecided() { return ['waits', 'told', 'on'].includes(phase) ? target : null; },
    /** Whether they have not been sent for yet. */
    get waits() { return phase === 'waits'; },
    /** Whether the outpost on `side` still has a shield to give. */
    lit: (side) => Object.hasOwn(lamps, side),
    /** …and those that have given theirs. */
    get taken() { return mine.filter(({ id }) => !(id in lamps)).map(({ id }) => id); },
    /** Whether `at` is clear of them all, for a glide. */
    clearOf: (p) => mine.every((o) => Math.hypot(p.x - o.x, p.z - o.z) > 140),
    /** Where the group that goes for one of them comes in, and at what, `{ from, to, shells }`, told of as it is asked for; null with none, or no more. */
    raid() {
      if (phase !== 'waits') return null;
      const o = outpostAt(target), far = Math.hypot(o.x, o.z), k = 1 + POST_RAID.from / far, y = Math.max(o.top, sim.terrain.surfaceAt(o.x * k, o.z * k)) + POST_RAID.high;
      phase = 'told';
      pin.at.copy(at(target).flight.position);
      mark(pin, true);
      emit({ type: 'postRaid', side: target });
      return { from: new Vector3(o.x * k, y, o.z * k), to: at(target).flight.position, shells: rng.int(...POST_RAID.shells) };
    },
    /** They are here, some SOONER.raid s after. */
    came(ships) {
      phase = 'on';
      raiders = ships;
    },
    /** What they go for: the outpost while it stands. */
    aim: () => at(target) ?? null,
    /** A shell of `source`'s has burst at `center`. */
    burst(center, source) {
      if (phase !== 'on' || !raiders.some((e) => e.id === source)) return;
      const s = at(target), p = s.flight.position;
      if (Math.hypot(center.x - p.x, center.z - p.z) > NEAR || center.y > p.y + OVER || ++hits <= POST_RAID.stands) return;
      ends('broken');
      for (const e of raiders) e.raid = e.raids = null; // what they have left is for you
      down(s);
    },
    /** The next dropship sets out in `wait` s for landing ground `ground`, the `n`th; `room`: whether it may. */
    next(wait, ground, n, room) {
      if (toldLot >= n || wait > SOONER.landing || !room || !mine.some((o) => o.sees.includes(ground) && at(o.id))) return;
      toldLot = n;
      const { x, z } = LANDINGS.find(({ id }) => id === ground);
      marks.push({ at: new Vector3(x, sim.terrain.surfaceAt(x, z), z), what: 'landing', n });
      emit({ type: 'landingSoon', from: ground });
    },
    /** Whether the raids on the base are told of: while the south one stands. */
    get looksOut() { return Boolean(at('south')); },
    /** The attack is won: what was not broken holds. */
    over() {
      if (phase === 'told' || phase === 'on') ends('held');
      this.fell();
    },
    /** It is over: nothing more comes for them. */
    fell() {
      phase = 'none';
      marks.length = 0;
    },
    step(dt) {
      for (let i = marks.length - 1; i >= 0; i--) {
        const k = landings[marks[i].n];
        if (k && (k.phase !== 'glide' || !k.ship.alive)) marks.splice(i, 1); // it is down there, or shot down
      }
      if (phase === 'on') {
        falling = raiders.some((e) => e.alive && e.raid) ? 0 : falling + dt;
        if (falling > LANDS) ends('held');
      }
      const { player } = sim, { dmg, flight: { position: p } } = player;
      for (const o of mine) {
        if (!(o.id in lamps)) continue;
        const x = p.x - o.x, z = p.z - o.z, c = Math.cos(o.yaw), s = Math.sin(o.yaw), up = p.y - o.top - POST_FLOOR;
        const low = player.alive && up > -2 && up < POST_SHIELD.high && Math.abs(x * s + z * c - POST_STRIP.off) < POST_SHIELD.off && Math.abs(x * c - z * s) < POST_SHIELD.along;
        lamps[o.id] = low ? lamps[o.id] + dt : 0;
        if (lamps[o.id] < POST_SHIELD.held || dmg.shield >= dmg.shieldMax || !at(o.id)) continue;
        dmg.shield = dmg.shieldMax; // (as a shield cell does)
        dmg.regenTimer = 0;
        delete lamps[o.id];
        emit({ type: 'postShield', side: o.id });
      }
    },
  };
}
