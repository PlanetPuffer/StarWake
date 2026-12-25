// The Ghost's fight (docs/superpowers/specs/2026-12-24-ghost-boss-design.md, §3): what it does and how it flies while it does
// it. For now it only shows itself: it wheels round you, fades, coasts dark and comes out again, and nothing of it fires.
// What any ship flies by is ai.js's, which hands it in (its HELM): that file imports this one.
import { Vector3 } from 'three';

export const GUN_TELL = 0.8;   // its nose guns glow this long before a burst (s)
export const FADE = 1;         // its veil takes this long to run down it
const STRIKE = 1.2;            // and it is this long coming out of the dark
const SHOWN = 12, HIDDEN = 5;  // it can be seen this long, and is dark this long
const WHEEL = 170;             // it wheels this far off you
const KICK = [0.45, 1.7];      // in the dark it kicks itself round for so long, every so often

const _to = new Vector3(), _way = new Vector3();

/** Its mind as it arrives: the `mode` it is in (hunt, fade, dark or strike) and for how long, `t`; its nose guns warming (`lay`) and firing (`burst`), how long its masts still stand (`up`), its tail gun's light, a kick of its engines in the dark, and when a shot last landed on it. */
export const createGhost = () => ({ mode: 'hunt', t: 0, lay: 0, burst: 0, up: 0, tailLit: 0, kick: 0, struck: -Infinity });

const NEXT = { hunt: ['fade', SHOWN], fade: ['dark', FADE], dark: ['strike', HIDDEN], strike: ['hunt', STRIKE] };

/** Its controls this step. */
export function ghost(ship, sim, dt, { ROLE_STATS, steer, target, throttleFor }) {
  const a = ship.ai, f = ship.flight, [next, lasts] = NEXT[a.mode];
  a.t += dt;
  a.up = a.mode === 'hunt' ? Math.max(0, a.up - dt) : 3;
  if (a.t > lasts) Object.assign(a, { mode: next, t: 0 });
  const dark = a.mode === 'dark';
  if (ship.hidden !== dark) for (const s of [ship, ...ship.parts]) s.hidden = dark;
  a.kick = dark ? Math.max(0, KICK[0] - (a.t % KICK[1])) : 0;
  // Round you, level with you, drawn in or let out to its circle.
  _to.copy(target(sim).position).sub(f.position);
  const far = _to.length();
  _way.set(-_to.z, 0, _to.x).normalize().addScaledVector(_to.divideScalar(far || 1), (far - WHEEL) / WHEEL).normalize();
  return { ...steer(ship, sim, _way, 0.8), throttle: throttleFor(f, ROLE_STATS.ghost.flight, 60), boost: far > 2 * WHEEL, fire: false };
}
