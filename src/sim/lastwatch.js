// The fourth chapter's sector, "The last watch" (the story design, "The five sectors"; docs/superpowers/specs/2026-12-27-old-guard-design.md):
// the last beacon of the road, dark, and the old guard before it, half grown over by the living hull and still at his post.
// You fight him alone, one on one, in any ship and with any weapon. Beaten, he does not die: he hears her voice from the
// recording you carry, the hull lets go of him, the beacon lights, and he comes in. His ship and what it can do are oldguard.js's; the
// beacon and its gate stand as the first one's do (beacon.js); its card on the route is storycard.js's.
import { Vector3 } from 'three';
import { LIGHT_TIME, beaconPlace } from './beacon.js';
import { NAMES, POST, stepPost } from './oldguard.js';
import { createStaying, stepStaying } from './staying.js';

/** You start this far down the road from the beacon's berth, and he stands this far before it. */
export const ROAD = 900, STANDS = 170;
/** He gives his orders this long into the sector, and fires on nobody until this long into it (s). */
const SPEAKS = 2, FIRES = 6;
/** Beaten: her voice comes this long after, he answers this long after and is let go, he gives you his lamp this long after, and the beacon fires, by which time the gate opens (s). */
export const AFTER = Object.freeze({ voice: 2.5, comes: 6.5, lamp: 10.5, fires: 12, gate: 15 });
/** His kit's level by the sector's place on the difficulty curve, as a bounty ace's is (kits.js ACE_KIT); and how tough he is, his hull and shield so many times a veteran rival's in his ship. */
export const LEVEL = 4, TOUGH = 0.9;

/**
 * He fights harder as he is hurt: by the share left of his hull and shield under `wakes` the half still grown over wakes, and under `presses` he
 * comes on: a second slug on the heels of each, `again` seconds after it, its rails alight between, and his star again after `rests`.
 */
export const STAGES = Object.freeze({ wakes: 0.8, presses: 0.45, again: 0.4, rests: 8 });
/** A shot of yours that meets his star he answers with a slug, his rails alight for `light` seconds first, and the next not before `every` (s): it is better flown round than shot at. */
export const ANSWERS = Object.freeze({ light: 0.5, every: 2 });
/** The living hull on his left: with you within `near` of him it glows for `wind` seconds and throws `count` thorns at where you will be, fanned `fan` radians apart, `speed` fast and each hurting for `harm` (times the damage scale); again after `every`. */
export const THORNS = Object.freeze({ near: 260, wind: 0.8, count: 7, fan: 0.07, speed: 230, harm: 12, every: 4 });

/** His hull hardens under heavy fire as a boss's does (staying.js), so that a gun made for crowds is not a hopeless way to fight him and a great one no short one. */
export const HARDENS = Object.freeze({ knee: 0.024, free: 0.01 });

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

/** The sector's own part of `sim`, its mission made and `foe`, the old guard, there: `io.emit` an event, `io.light(left)` lights his rails, his slug to follow, `io.thorns()` the hull on him throws its thorns, `io.free()` it lets go of him and he is yours. */
export function createLastWatch(sim, foe, { emit, free, light, thorns }) {
  const m = sim.mission, said = new Set();
  foe.holdUntil = sim.time + FIRES;
  foe.dmg.staying = createStaying(foe.dmg.hullMax, HARDENS.knee, [], HARDENS.free);
  const say = (what) => {
    if (said.has(what)) return;
    said.add(what);
    const { who, text } = LINES[what];
    emit({ type: 'callout', what: 'lastwatch', name: WHO[who], text, foe: who === 'duel' && !m.done });
  };
  let wind = 0, rest = THORNS.every / 2, glint = 0, again = false, answered = -Infinity;
  /** How far on he is: 0, 1 with the living hull awake, 2 as he presses you. */
  const stage = () => {
    const d = foe.dmg, left = (d.hull + d.shield) / (d.hullMax + d.shieldMax);
    return left < STAGES.presses ? 2 : left < STAGES.wakes ? 1 : 0;
  };
  /** The living hull on him a step on (see THORNS): a stun or his star stops nothing of it. */
  function stepThorns(dt) {
    foe.guarding.glows = wind > 0 ? 1 - wind / THORNS.wind : 0;
    if (wind > 0) {
      if ((wind -= dt) <= 0) {
        rest = THORNS.every;
        thorns();
      }
    } else if ((rest = Math.max(0, rest - dt)) === 0 && sim.player.alive && !sim.player.unseen && sim.player.flight.position.distanceTo(foe.flight.position) < THORNS.near) {
      wind = THORNS.wind;
      emit({ type: 'thornWind', id: foe.id, pos: foe.flight.position.clone(), wind });
    }
  }
  /** Pressing you, he sends a second slug after each: his gun's glint begun again as its first is spent. */
  function stepAgain() {
    const { kit } = foe, fired = glint > 0 && kit.glint <= 0 && !(foe.stun > 0);
    if (fired && !again) light(STAGES.again);
    if (fired) again = !again;
    glint = kit.glint;
  }
  /** Whether his star would stop you: you have hit him in the last HIT_ME seconds, near enough, and you are before him. */
  const meets = () => {
    const { flight } = foe, at = _to.copy(sim.player.flight.position).sub(flight.position);
    return sim.time - foe.hurtAt < HIT_ME && at.length() < NEAR && at.angleTo(_nose.set(0, 0, -1).applyQuaternion(flight.quaternion)) < POST.round;
  };
  return {
    foe,
    /** His star has taken a shot of yours. */
    met() {
      if (m.done || foe.stun > 0 || foe.kit.glint > 0 || sim.time - answered < ANSWERS.every || sim.time < foe.holdUntil) return;
      answered = sim.time;
      light(ANSWERS.light);
    },
    /** He is beaten: he fires on nobody again, and nothing hurts him. */
    beaten() {
      if (m.done) return;
      Object.assign(m, { done: true, won: true, saved: 1, beaten: 0 });
      foe.holdUntil = Infinity;
      foe.kit.glint = 0; // the slug on its way is not fired, and with nobody to go for his missiles let go
      foe.mind.foe = null;
      foe.guarding.left = foe.guarding.glows = 0;
      emit({ type: 'guardBeaten', id: foe.id });
    },
    step(dt) {
      m.elapsed += dt;
      if (stepPost(foe.guarding, !m.done && meets(), dt)) emit({ type: 'holdPost', id: foe.id, pos: foe.flight.position.clone() });
      if (m.beaten === null) {
        const now = stage();
        stepStaying(foe.dmg.staying, dt);
        foe.guarding.wait = now === 2 ? Math.min(foe.guarding.wait, STAGES.rests) : foe.guarding.wait;
        if (now >= 1) stepThorns(dt);
        if (now === 2) stepAgain();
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
