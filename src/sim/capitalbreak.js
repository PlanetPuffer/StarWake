// A capital ship breaking up (see capitalfight.js and the fleet battles design, PR 2): a set piece at its scale, on
// the wreck system. Over BREAKUP_TIME a chain of blasts runs from its core out toward both ends, or down
// its length after its finisher (chaseBlasts); then its hull splits into the pieces its plan's solids name: the hulls the
// Hive-ark was bound of, a navy's ship at its joints. Each section keeps its solids, so it is solid
// as it is drawn: ships are pushed out of it, shots stop on it and NPCs steer round it, as a capital's hull. Sections
// drift apart and tumble slowly, and are gone after a capital hulk's life (HULK_LIFE.capital), no longer solid over
// its last HULK_FADE while the view shrinks them away. Every draw is from the stream it is handed, so it is the same
// every run of a seed and shifts no other draw.
import { Quaternion, Vector3 } from 'three';
import { hullOf, hullPoint } from './boss.js';
import { HULK_FADE, HULK_LIFE, HULK_MOMENTUM, driftLeft } from './wreck.js';
import { CAPITAL_KEEP, bodiesNear, bodyClearance, holdClear } from './bodyclear.js';

export const BREAKUP_TIME = 5;      // seconds of blasts before it splits
export const BREAKUP_BLASTS = 10;   // the blasts, the first at its core
export const SECTION_KICK = 6;      // u/s a section flies off at, away from the ship's middle (plus its momentum)…
export const SECTION_DRAG = 0.03;   // …slowing by this (per second): a few hundred apart by the time they go
export const SECTION_SPIN = [0.01, 0.04]; // rad/s a section tumbles at

const _p = new Vector3();
const _turn = new Quaternion();
const _was = new Vector3();
const _wasTurn = new Quaternion();
const _near = [];
const NO_BODIES = Object.freeze([]);
/** The pieces at the middle of a ship (see splitCapital). */
const HEART = new Set(['core', 'furnace', 'middle']);

/** A way at random, evenly over the sphere, from `rng`, into `out` (as world.js's and ai.js's). */
function randomUnit(rng, out) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  return out.set(s * Math.cos(a), s * Math.sin(a), z);
}

/**
 * The blasts of `cap`'s break-up, from `rng`: `{ at (s into it), local (in its frame), size }`, the first at its core
 * and the biggest, the rest stepping out from it toward one end and the other in turn, over all but its last half second.
 */
export function planBlasts(cap, rng) {
  const { core, length } = cap.plan, pairs = Math.ceil((BREAKUP_BLASTS - 1) / 2);
  return Array.from({ length: BREAKUP_BLASTS }, (_, k) => {
    const at = (k * (BREAKUP_TIME - 0.5)) / (BREAKUP_BLASTS - 1);
    if (k === 0) return { at, local: new Vector3(...core), size: 40 };
    const out = (Math.ceil(k / 2) / pairs) * length * 0.45 * (k % 2 ? -1 : 1);
    const local = new Vector3(core[0] + rng.range(-35, 35), core[1] + rng.range(-20, 20), core[2] + out);
    return { at, local, size: rng.range(18, 30) };
  });
}

/**
 * A capital's blasts after its finisher (the capital raid design, §4), from `rng`: from end `from` (-1 the bow, 1 the stern) one
 * after another toward the other as far as `to` along the ship: where you were, chasing you out, or the whole way behind its foe's guns; shaped as
 * planBlasts's.
 */
export function chaseBlasts(cap, rng, from, to) {
  const { core, length } = cap.plan, start = from * length * 0.45;
  return Array.from({ length: BREAKUP_BLASTS }, (_, k) => {
    const out = start + ((to - start) * k) / (BREAKUP_BLASTS - 1);
    const local = new Vector3(core[0] + rng.range(-35, 35), core[1] + rng.range(-20, 20), out);
    return { at: (k * (BREAKUP_TIME - 0.5)) / (BREAKUP_BLASTS - 1), local, size: k === 0 ? 40 : rng.range(18, 30) };
  });
}

/** The solids `cell` (specs, in the ship's frame) about their own middle, `mid` (a Vector3, in the ship's frame). */
function aboutMiddle(cell) {
  const mid = cell.reduce((m, s) => m.add(_p.fromArray(s.center)), new Vector3()).divideScalar(cell.length);
  return { mid, solids: cell.map((s) => ({ ...s, center: [s.center[0] - mid.x, s.center[1] - mid.y, s.center[2] - mid.z] })) };
}

/**
 * A section of `cap` cut from it: the solids `cell` (specs, in the ship's frame) about their own middle where they are
 * on it now, with id `id`, moving at `velocity` and tumbling by `spin` (`{ axis, rate }`), or, unless `velocity` is
 * given, flying off from the ship's middle. It is `{ id, design, colors, solids, mid (where its middle sat on the
 * ship), hull, radius, flight, spin, life, solid, arrival }`.
 */
export function cutSection(cap, cell, id, velocity, spin) {
  const f = cap.flight, { mid, solids: specs } = aboutMiddle(cell);
  const hull = hullOf({ solids: specs });
  const position = hullPoint(cap, mid, new Vector3());
  if (!velocity) {
    const away = position.clone().sub(f.position);
    velocity = f.velocity.clone().multiplyScalar(HULK_MOMENTUM).addScaledVector(away.lengthSq() > 1e-9 ? away.normalize() : away, SECTION_KICK);
  }
  return {
    id, design: cap.design, colors: cap.colors, solids: specs, mid: mid.toArray(), hull, radius: hull.reach,
    flight: { position, quaternion: f.quaternion.clone(), velocity },
    spin, life: HULK_LIFE.capital, solid: true, arrival: 0,
  };
}

/** The solids of the pieces `cap` is made of (what is left of it), a list each: its solids name them. */
function cellsOf(cap) {
  const solids = cap.solids ?? cap.plan.solids;
  return [...new Set(solids.map((s) => s.piece))].map((piece) => solids.filter((s) => s.piece === piece));
}

/** What `cap` will come apart into, as its sections' `{ solids, mid }`: the view draws them ahead. */
export const piecesOf = (cap) => cellsOf(cap).map((cell) => { const { mid, solids } = aboutMiddle(cell); return { solids, mid: mid.toArray() }; });

/**
 * `cap`'s hull (what is left of it) split into sections, from `rng` (see the header), each with id from `newId()` (see
 * cutSection), flying off from the ship's middle; what is at its heart (the Hive-ark's `core`, what grew between its hulls; the Bastion's `furnace`, the Meridian's `middle`) is left
 * drifting where it was, and the others leave it.
 */
export function splitCapital(cap, rng, newId) {
  return cellsOf(cap).map((cell) => {
    const id = newId();
    const drift = HEART.has(cell[0].piece) ? cap.flight.velocity.clone().multiplyScalar(HULK_MOMENTUM) : null;
    return cutSection(cap, cell, id, drift, { axis: randomUnit(rng, new Vector3()), rate: rng.range(SECTION_SPIN[0], SECTION_SPIN[1]) });
  });
}

/**
 * How far past its reach capital `cap`, breaking up, may yet spread: its own way over the rest of its break-up, then
 * a section's at most (SECTION_KICK plus HULK_MOMENTUM of that way) spent against SECTION_DRAG over its life. A shell
 * torn loose first (see finisher.js) lifts as fast and slides along the hull, and ends no farther past it.
 */
export function breakupDrift(cap) {
  const speed = cap.flight.velocity.length();
  return speed * Math.max(0, BREAKUP_TIME - (cap.breakup?.t ?? 0)) + driftLeft(SECTION_KICK + HULK_MOMENTUM * speed, SECTION_DRAG, HULK_LIFE.capital);
}

/** How far section `s` may yet drift past its reach, its way spent against SECTION_DRAG over the life it has left. */
export const sectionDrift = (s) => driftLeft(s.flight.velocity.length(), SECTION_DRAG, s.life);

/**
 * The sections a step on: drifting, slowing, tumbling; no longer solid over their last HULK_FADE, then gone. None
 * drifts or tumbles nearer than CAPITAL_KEEP to a body's harm among `bodies` (see bodyclear.js holdClear): its drift
 * stops short of it.
 */
export function stepSections(sections, dt, emit, bodies = NO_BODIES) {
  const drag = Math.exp(-SECTION_DRAG * dt);
  for (let i = sections.length - 1; i >= 0; i--) {
    const s = sections[i], f = s.flight;
    s.life -= dt;
    if (s.life <= 1e-9) {
      sections.splice(i, 1);
      emit({ type: 'sectionGone', id: s.id });
      continue;
    }
    s.solid = s.life > HULK_FADE;
    const near = bodiesNear(s.hull, f.position, bodies, 2 * CAPITAL_KEEP, _near); // a step drifts it far less than that
    const before = near.length ? bodyClearance(s.hull, f.position, f.quaternion, near, CAPITAL_KEEP) : Infinity;
    _was.copy(f.position);
    _wasTurn.copy(f.quaternion);
    f.position.addScaledVector(f.velocity, dt);
    f.velocity.multiplyScalar(drag);
    f.quaternion.premultiply(_turn.setFromAxisAngle(s.spin.axis, s.spin.rate * dt));
    holdClear(s, _was, _wasTurn, before, near);
  }
}
