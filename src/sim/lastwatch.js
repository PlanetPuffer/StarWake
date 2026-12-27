// The fourth chapter's sector, "The last watch" (the story design, "The five sectors"; docs/superpowers/specs/2026-12-27-old-guard-design.md):
// the last beacon of the road, dark, and the old guard before it, half grown over by the living hull and still at his post.
// You fight him alone, one on one, in any ship and with any weapon. Beaten, he does not die: he hears her voice from the
// recording you carry, the hull lets go of him, the beacon lights, and he comes in. His ship and what it can do are oldguard.js's; the
// beacon and its gate stand as the first one's do (beacon.js); its card on the route is storycard.js's.
import { Vector3 } from 'three';
import { LIGHT_TIME, beaconPlace } from './beacon.js';
import { NAMES, POST, stepPost } from './oldguard.js';

/** You start this far down the road from the beacon's berth, and he stands this far before it. */
export const ROAD = 900, STANDS = 170;
/** He gives his orders this long into the sector, and fires on nobody until this long into it (s). */
const SPEAKS = 2, FIRES = 6;
/** Beaten: her voice comes this long after, he answers this long after and is let go, he gives you his lamp this long after, and the beacon fires, by which time the gate opens (s). */
export const AFTER = Object.freeze({ voice: 2.5, comes: 6.5, lamp: 10.5, fires: 12, gate: 15 });
/** His kit's level by the sector's place on the difficulty curve, as a bounty ace's is (kits.js ACE_KIT); and how tough he is, his hull and shield so many times a veteran rival's in his ship. */
export const LEVEL = (s) => (s >= 10 ? 5 : 4), TOUGH = 0.85;

/** He holds the post against you when you have hit him within so long (s), this near. */
const HIT_ME = 1.5, NEAR = 700, _to = new Vector3(), _nose = new Vector3();

const line = (who, text) => Object.freeze({ who, text });
/** What is said, as the owner approved it (2026-12-23-starwake-story-words.md); but `lamp`, the build's. */
export const LINES = Object.freeze({
  orders: line('duel', 'Nobody goes past the beacon. Those are my orders.'),
  half: line('duel', 'She said she would call.'),
  voice: line('voice', 'You can come in now.'),
  comes: line('duel', 'Coming in.'),
  lamp: line('known', "I'm Amos Hale. Take my lamp. I'll know where to look."),
});
const WHO = Object.freeze({ ...NAMES, voice: 'The last watch' });

/** The sector's mission: `lit` and `fired` the beacon's, as beacon.js has them; `beaten` the seconds since he was, null before. */
export const watchMission = (route) => ({
  kind: 'lastwatch', total: 1, saved: 0, done: false, won: null, elapsed: 0, route, place: beaconPlace(route), lit: 0, fired: null, beaten: null, freed: false,
});

/** The sector's own part of `sim`, its mission made and `foe`, the old guard, there: `io.emit` an event, `io.free()` the living hull lets go of him and he is yours. */
export function createLastWatch(sim, foe, { emit, free }) {
  const m = sim.mission, said = new Set();
  foe.holdUntil = sim.time + FIRES;
  const say = (what) => {
    if (said.has(what)) return;
    said.add(what);
    const { who, text } = LINES[what];
    emit({ type: 'callout', what: 'lastwatch', name: WHO[who], text, foe: who === 'duel' && !m.done });
  };
  /** Whether his star would stop you: you have hit him in the last HIT_ME seconds, near enough, and you are before him. */
  const meets = () => {
    const { flight } = foe, at = _to.copy(sim.player.flight.position).sub(flight.position);
    return sim.time - foe.hurtAt < HIT_ME && at.length() < NEAR && at.angleTo(_nose.set(0, 0, -1).applyQuaternion(flight.quaternion)) < POST.round;
  };
  return {
    foe,
    /** He is beaten: he fires on nobody again, and nothing hurts him. */
    beaten() {
      if (m.done) return;
      Object.assign(m, { done: true, won: true, saved: 1, beaten: 0 });
      foe.holdUntil = Infinity;
      foe.guarding.left = 0;
      emit({ type: 'guardBeaten', id: foe.id });
    },
    step(dt) {
      m.elapsed += dt;
      if (stepPost(foe.guarding, !m.done && meets(), dt)) emit({ type: 'holdPost', id: foe.id, pos: foe.flight.position.clone() });
      if (m.beaten === null) {
        if (m.elapsed >= SPEAKS) say('orders');
        if (foe.dmg.hull < foe.dmg.hullMax / 2) say('half');
        return;
      }
      m.beaten += dt;
      if (m.beaten >= AFTER.voice) {
        say('voice');
        m.lit = Math.min(LIGHT_TIME, (LIGHT_TIME * (m.beaten - AFTER.voice)) / (AFTER.fires - AFTER.voice));
      }
      if (m.beaten >= AFTER.comes && !m.freed) {
        m.freed = true;
        say('comes');
        free();
      }
      if (m.beaten >= AFTER.lamp) say('lamp');
      if (m.beaten >= AFTER.fires) {
        if (m.fired === null) emit({ type: 'beaconLit', pos: m.place.foot.clone() });
        m.fired = m.beaten - AFTER.fires;
      }
    },
    settles: () => m.done && m.beaten >= AFTER.gate,
  };
}
