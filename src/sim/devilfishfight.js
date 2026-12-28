// The Devilfish's fight (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md): a great horned ray that wheels round you and
// never stops. Its flight is devilfishflight.js, its attacks devilfishmind.js and devilfishattacks.js; this keeps what its body does (gen/warships/devilfishrig.js) and where
// its horns, outer wings and tail, parts of it that bend, are for a shot to meet. It imports nothing of ai.js, which hands it
// what it flies by.
import { Vector3 } from 'three';
import { EYE, HORN_AT, JOINTS, POINT, REST, UNIT, placeOf, turnedOf } from '../gen/warships/devilfishrig.js';
import { HIT } from '../gen/warships/devilfish.js';
import { createFlight } from './devilfishflight.js';
import { createAttacks, think } from './devilfishmind.js';

/** The share of its full hull each part of it takes with it. */
export const RAY_TEARS = 0.04;
const BODY = Object.keys(REST);
/** How quickly each thing its body does comes to what is asked of it: most of the way in 1 / this seconds. */
const QUICK = { open: 5, openR: 5, openL: 5, bend: 5, bendR: 5, bendL: 5, lift: 4, liftR: 4, liftL: 4, sweep: 4, spread: 6, sway: 2.5, cock: 3 };
const BEATS = [2.1, 4.2]; // radians a second its wings beat, gliding and working hard

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _avoid = new Vector3();

/** Its mind as it arrives: `body` what it does with itself now and `want` what is asked of it, `lost` the parts gone. */
export const createDevilfish = () => ({
  fly: createFlight(), turn: new Vector3(), ...createAttacks(),
  body: { ...REST }, want: { ...REST },
  lost: { hornR: false, hornL: false, wingR: false, wingL: false, tail: false },
  lit: { ports: Array(14).fill(0), edgeR: 0, edgeL: 0, burnR: 0, burnL: 0, eye: 0, joints: 0 }, // its lamps, 0 to 1: its slits (the right wing's seven, then the left's), and the rest as devilfishview.js has them
  did: [], // what it did this step, for the world
});

/** Which of `lost` part `p` of it is. */
const LOST = { 'horn right': 'hornR', 'horn left': 'hornL', 'wing right': 'wingR', 'wing left': 'wingL', tail: 'tail' };

/** Its body a step on: its wings beat, its tail trails its turns, and all else comes to what is asked of it. */
function bend(ship, dt) {
  const { ai } = ship, { body, want, fly } = ai;
  want.sway = ai.sway ?? Math.max(-1, Math.min(1, -1.5 * fly.bank)) * (1 - want.cock);
  for (const k of BODY) if (k !== 'beat') body[k] += (want[k] - body[k]) * Math.min(1, (k === 'sway' && ai.sway !== null ? 14 : (QUICK[k] ?? 3) * ai.quick) * dt);
  body.beat = (body.beat + (BEATS[0] + (BEATS[1] - BEATS[0]) * Math.min(1, 2 * body.flap)) * dt) % (200 * Math.PI);
}

/** Its controls this step: none, as it flies by `ai.fly` (see flyRay); its way round whoever it goes for, clear of what is in it, and its attacks. */
export function devilfish(ship, sim, dt, helm) {
  const { ai } = ship, q = helm.target(sim);
  for (const p of ship.parts) if (!p.alive) ai.lost[LOST[p.mount.joint]] = true;
  helm.readTurn(ai, q, dt);
  think(ship, sim, dt, q, ship.phase ?? 1, helm.visible(sim, ship), helm);
  ai.fly.way.addScaledVector(helm.avoidance(ship, sim, _avoid), 0.6).normalize();
  bend(ship, dt);
  return helm.HOLD;
}

/** `p` of the drawing on side `s`. */
const sided = (s, p, out) => out.set(s * p[0], p[1], p[2]);
/** What a horn or the tail lies along: from its root to its end, a line that turns as it bends. */
const CHORDS = { rayhorn: { from: HORN_AT[0], to: POINT, on: 'fore' }, raytail: { from: JOINTS.tail1.at, to: EYE, on: 'head' } };

/** Its parts where its body has them (their mounts, which the world pins them by): a wing as its middle joint stands, a horn and the tail along the line from root to end, their ends where they are. */
export function standRay(ship) {
  const { body } = ship.ai;
  for (const p of ship.parts) {
    if (!p.alive) continue;
    const m = p.mount, s = m.joint.endsWith('left') ? -1 : 1, { middle } = HIT[p.role], chord = CHORDS[p.role];
    if (!chord) {
      const joint = s > 0 ? 'mid right' : 'mid left';
      placeOf(joint, sided(s, middle, _a), body, m.offset);
      turnedOf(joint, body, m.rest);
      continue;
    }
    sided(s, chord.from, _a);
    sided(s, chord.to, _b).sub(_a).normalize();
    placeOf(chord.on === 'head' ? 'head' : s > 0 ? 'fore right' : 'fore left', sided(s, chord.to, _c), body, m.offset);
    _c.copy(m.offset).addScaledVector(_a, -UNIT).normalize();
    m.rest.setFromUnitVectors(_b, _c);
    m.offset.addScaledVector(sided(s, middle, _a).sub(sided(s, chord.to, _b)).applyQuaternion(m.rest), UNIT); // hung from its end, where it is aimed at
  }
}
