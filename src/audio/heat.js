// How hot an ordinary fight is, for its music (the music design, §7): a number from what the sim shows each frame, and the level 0 to 4 it asks for. It reads the sim and never writes to it.

const PAST = 4, SLOTS = 40;      // s looked back on, in so many parts
export const FULL = { missiles: 1, firing: 3, lost: 0.25, shooting: 0.8, hits: 9 }; // where each part of it counts whole
const WEIGHT = { missiles: 0.45, firing: 0.35, lost: 0.35, shooting: 0.2, hits: 0.15 }; // more than 1 together, so no fight need have them all; 1 is the most there is
const NEAR = 900;                // units: an enemy this far off is near
const FIRED = 2;                 // s an enemy's shot says it is firing
const HELD = 0.3;                // s from one of your shots to the next that your fire goes on; your ship's own turrets count, its drones do not
const RISES = 1.5 / Math.log(3), FALLS = 12 / Math.log(3); // time constants, s: two thirds of the way in 1.5 s, and in 12
const LEAST_LAST = 0.35;         // the last wave never goes under this
const FROM = [0, 0.02, 0.25, 0.5, 0.75], BACK = 0.1; // where each level begins; it is left only so far under. Above nothing at all is level 1, which is not left
/** s without a fight after which it is over: longer than the breather between two waves. */
export const REST = 6;

const whole = (x) => Math.min(1, x);

/** `step(events, sim, fighting, last)` each frame: the level; `fighting`, whether an ordinary fight is on, `last`, its last wave. */
export function createHeat() {
  const lost = new Float32Array(SLOTS), shooting = new Float32Array(SLOTS), hits = new Float32Array(SLOTS);
  const firedAt = new Map(); // by an enemy's id, when it last fired
  const homing = [], seen = { missiles: 0, firing: 0, lost: 0, shooting: 0, hits: 0 }; // each part of it as it stands
  let slot = 0, before = null, left = 0, shotAt = -Infinity, calm = Infinity, rested = false, number = 0, level = 0;

  const sum = (a) => { let all = 0; for (let i = 0; i < SLOTS; i++) all += a[i]; return all; };
  const wholeness = ({ shield, shieldMax, hull, hullMax, flesh = 0, fleshMax = 0 }) => (shield + hull + flesh) / (shieldMax + hullMax + fleshMax);
  function reset() {
    lost.fill(0);
    shooting.fill(0);
    hits.fill(0);
    firedAt.clear();
    shotAt = -Infinity;
    number = level = 0;
  }
  /** The slots gone by since the last frame are emptied for what comes. */
  function turn(time) {
    const now = Math.floor(time / PAST * SLOTS), gone = Math.min(SLOTS, now - slot);
    for (let i = 0; i < gone; i++) { const k = (now - i) % SLOTS; lost[k] = shooting[k] = hits[k] = 0; }
    slot = now;
    return now % SLOTS;
  }
  /** What the music aims for now. */
  function aim({ player, enemies, lockingPlayer, ordnance, time }) {
    const at = player.flight.position;
    let firing = 0, missiles = ordnance.homingOn(player, homing).length;
    for (const e of lockingPlayer) if (e.alive) missiles++;
    for (const e of enemies) if (e.alive && !e.friendly && time - (firedAt.get(e.id) ?? -Infinity) <= FIRED && e.flight.position.distanceTo(at) <= NEAR) firing++;
    seen.missiles = missiles;
    seen.firing = firing;
    seen.lost = sum(lost);
    seen.shooting = sum(shooting) / PAST;
    seen.hits = sum(hits);
    let all = 0;
    for (const part in WEIGHT) all += WEIGHT[part] * whole(seen[part] / FULL[part]);
    return whole(all);
  }

  return {
    step(events, sim, fighting, last) {
      const { time, player } = sim, dt = before === null ? 0 : Math.max(0, time - before);
      if (before === null) left = wholeness(player.dmg);
      before = time;
      calm = fighting ? 0 : calm + dt;
      if (calm >= REST && !rested) reset();
      rested = calm >= REST;
      const k = turn(time), is = wholeness(player.dmg);
      for (const ev of events) {
        if (ev.type === 'shot') {
          if (ev.owner === 'enemy') firedAt.set(ev.id, time);
          else if (ev.owner === 'player' && !ev.drone) shotAt = time;
        } else if (ev.type === 'beam' && ev.owner === 'player') shotAt = time;
        else if (ev.type === 'hit' && ev.yours) hits[k]++;
      }
      if (time - shotAt <= HELD) shooting[k] += dt;
      lost[k] += Math.max(0, left - is);
      left = is;
      if (calm >= REST) return 0;
      let to = player.alive ? aim(sim) : 0;
      if (fighting && last) to = Math.max(to, LEAST_LAST);
      number += (to - number) * (1 - Math.exp(-dt / (to > number ? RISES : FALLS)));
      while (level < FROM.length - 1 && number >= FROM[level + 1]) level++;
      while (level > 1 && number < FROM[level] - BACK) level--;
      return level;
    },
    /** For the tests and the tools. */
    number: () => number,
    seen,
  };
}
