// What the Ovarch's fittings (gen/warships/ovarch.js) do in play: its belly doors part and its sacs swell before each
// birth, its sacs stand out acid green before each burst, its maw and the veins that feed it flare before each lob and
// stream, and each gland beats while it lives. Opened at once and shut in its own time.
import { BURST } from '../sim/ovarch.js';
import { ACID_LOB, ACID_TELL, SAC_TELL } from '../sim/ai.js';
import { phaseOf } from '../sim/boss.js';

const SHUT_RATE = 2.5; // its doors and sacs close at this share of their travel a second
const BREATH = 0.45;   // how far its sacs come out before a birth, and as far as they go before a burst

/** How full an ovarch's sacs are for its next birth, 0 to 1: filling over the SAC_TELL before it. */
export const sacSwell = (ship) => Math.min(1, Math.max(0, 1 - ship.ai.brood / SAC_TELL));

/** How full they are for its burst, 0 to 1: rising through its tell (see sim/ovarch.js). */
export const burstSwell = (ship) => Math.min(1, Math.max(0, 1 - ship.ai.burst / BURST.tell));

/** What is drawn of them, in `shown` (`{ at, swell, burst }`), a moment on at `time`: each opens as far as it is asked at once, and closes no faster than SHUT_RATE. */
export function easeShut(shown, time, swell, burst) {
  const fall = SHUT_RATE * Math.max(0, time - shown.at);
  shown.at = time;
  shown.swell = Math.max(swell, shown.swell - fall);
  shown.burst = Math.max(burst, shown.burst - fall);
  return shown;
}

/** Whether an ovarch's maw is lit: over the ACID_LOB.tell before a lob, and in the phase that streams, over the ACID_TELL before a stream and through it. */
export const mawLit = (ship) => ship.ai.lob < ACID_LOB.tell || ship.ai.stream > 0 || (Number.isFinite(phaseOf(ship).spray) && ship.ai.spray < ACID_TELL);

const eased = new WeakMap(); // what is drawn of each ovarch

/** The Ovarch `host`'s `fittings` (warship.js, by name) at `time`, and those of its parts, `rows` (warshipview.js). */
export function poseOvarch(fittings, rows, host, time) {
  let shown = eased.get(host);
  if (!shown) eased.set(host, (shown = { at: time, swell: 0, burst: 0 }));
  const { swell, burst } = easeShut(shown, time, sacSwell(host), burstSwell(host));
  fittings.doors.open = Math.max(swell, burst * 0.6);
  fittings.bays.open = Math.max(swell * BREATH, burst);
  fittings.bays.heat = Math.max(swell * 0.35, burst * (0.85 + 0.15 * Math.sin(time * 18)));
  fittings.maw.heat = mawLit(host) ? 0.8 + 0.2 * Math.sin(time * 22) : 0.14 + 0.06 * Math.sin(time * 1.8);
  let k = 0;
  for (const { part, state } of rows) if (part.role === 'gland') state.heat = part.alive ? 0.65 + 0.3 * Math.sin(time * 2.4 + k++ * 1.6) : 0;
}
