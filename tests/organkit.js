// Out of an Organ's sound, as a pilot flies who reads it (not a test file itself): read by fightkit.js's ace and by
// bosstimekit.js's scripted hand.
import { Vector3 } from 'three';
import { wayOutOf } from '../src/sim/organfront.js';

const _way = new Vector3();
/**
 * Where the player turns, flat out, to be out of the way of `boss`'s sound once they have heard it coming for `hears` seconds; null with none to
 * leave. They hold that till it has gone by, or `stays` seconds at a time while it would still strike them as they fly. `misses`: the share of its
 * sounds they never notice, others by `seed`. `mind`: the pilot's, kept between steps.
 */
export function offTheSound(sim, boss, mind, dt, { hears, stays = null, misses = 0, seed = 0 }) {
  const { song, solo, fronts } = boss.ai, noticed = (s) => ((s.serial + seed / 2) * 0.618034) % 1 >= misses;
  const left = wayOutOf({ ai: { song: song && noticed(song) ? song : null, solo: solo && noticed(solo) ? solo : null, fronts: fronts.filter(noticed) } }, sim.player, _way);
  mind.heard = left > 0 ? (mind.heard ?? 0) + dt : sim.time < mind.until ? mind.heard : 0;
  if (left > 0 && mind.heard >= hears) Object.assign(mind, { jink: _way.clone(), until: sim.time + (stays ?? left) });
  return sim.time < (mind.until ?? -Infinity) ? mind.jink.clone() : null;
}
