// What the Prism's fittings do in play (gen/warships/prism.js), locked or apart: the light in the Lancer's lance, in the
// Guard's lens and in the Splinter's drum, each as what leaves it nears and dies away, and on the mirrors either side of
// it, which glow white with the shot the Guard is about to send on; and as the three part, the Guard's yoke swings open off the Lancer and shuts behind it, and
// the Lancer unfolds: its radiators, then its engine pods, then its bridge. They fold again before they lock.

import { lanceCharge } from '../sim/prismfight.js';

const IDLE = 0.3;       // how lit a lance at rest is
const FADES = 1.5;      // it dies away at this share a second
const UNFOLDS = 2.4;    // seconds the Lancer takes to unfold, and to fold
const STAGES = Object.entries({ radiators: [0, 0.55], pods: [0.2, 0.8], bridge: [0.45, 1] }); // when in that each part of it moves
const YOKE = { lifts: 0.7, stays: 1.1, shuts: 1.6 }; // seconds the yoke takes to swing open as they part, hangs open, and takes to shut
const LIT = ['lance', 'lens', 'mirror-1', 'mirror-2'], YOKES = ['yoke-1', 'yoke-2'];
const GAP = 0.25;       // seen longer ago than this, it is shown as it stands now, with nothing eased from then

const clamp = (v) => Math.min(1, Math.max(0, v));
const stage = (u, [from, to]) => clamp((u - from) / (to - from));

/** How lit `ship`'s lance is: a little at rest, filling as its line follows and holds, full as it goes. */
export const lanceLit = (ship) => IDLE + (1 - IDLE) * lanceCharge(ship);

/** How far open the yoke stands `age` seconds after they parted. */
export function yokeOpen(age) {
  const { lifts, stays, shuts } = YOKE;
  return age < lifts + stays ? clamp(age / lifts) : clamp(1 - (age - lifts - stays) / shuts);
}

const eased = new WeakMap(); // by ship, what is drawn of it: `{ at, since, lit, drum, out, yoke }`

/** The `fittings` of `host`, the locked Prism or one of its three, at `time` (warshipview.js `pose`). */
export function posePrism(fittings, rows, host, time) {
  const boss = host.mount?.host ?? host, apart = boss !== host, folding = Boolean(boss.split?.fusing);
  let s = eased.get(host);
  if (!s || time - s.at > GAP) eased.set(host, (s = { at: time, since: s ? -Infinity : time, lit: 0, drum: 0, out: s && apart ? 1 : 0, yoke: s && !apart ? 1 : 0 })); // one locked again: its yoke shuts on it
  const dt = Math.max(0, time - s.at);
  s.at = time;
  s.lit = Math.max(lanceLit(host), s.lit - FADES * dt);
  s.drum = host.ai.facets > 0 ? 1 : Math.max(IDLE, s.drum - FADES * dt); // its facets flash as a volley comes
  s.out = clamp(s.out + (apart && !folding ? dt : -dt) / UNFOLDS);
  const yoke = apart ? (folding ? 1 : yokeOpen(time - s.since)) : 0;
  s.yoke += Math.sign(yoke - s.yoke) * Math.min(Math.abs(yoke - s.yoke), dt / YOKE.lifts);
  for (const [name, span] of STAGES) if (fittings[name]) fittings[name].open = stage(s.out, span);
  for (const name of LIT) if (fittings[name]) fittings[name].heat = s.lit;
  if (fittings.drum) fittings.drum.heat = s.drum;
  for (const name of YOKES) if (fittings[name]) fittings[name].open = s.yoke;
}
