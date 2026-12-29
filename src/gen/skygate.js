// Where in a sector's sky the broken Gate hangs once the story is won, and how much of the sky it takes: a place well clear
// of the sector's planets and star, picked by a draw of its own, so that nothing else is dealt differently.

/** Its width, in tangents at the middle of the picture (0.22 of a 16:9 window, as drawn: about 31 degrees), and its lean. */
export const SKY_GATE = Object.freeze({ wide: 0.548, turn: 0.15 });
const HALF = Math.atan(SKY_GATE.wide / 2); // half of it, in radians
const HIGH = 0.4;    // as far above or below the sector's level, at most, so that it is met in level flight
const ROUND = 800;   // how far from the sector's middle it is still clear of them: a planet shifts against the sky as you fly
const TRIES = 40;
const STAR_GLARE = 1.8, RINGS_WIDE = 2.4; // their glow and a planet's rings, in their radii

const between = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** A unit direction for it in `plan`'s sky (`planets` and `star`), drawn by `rng`, or null where they leave no room. */
export function placeSkyGate(rng, { planets, star }) {
  const bodies = [...planets.map((p) => [p.pos, p.radius * (p.rings ? RINGS_WIDE : 1)]), [star.pos, star.radius * STAR_GLARE]]
    .map(([pos, radius]) => { const far = Math.hypot(...pos); return { far, radius, way: pos.map((v) => v / far) }; });
  const tries = Array.from({ length: TRIES }, () => {
    const about = rng.range(0, 2 * Math.PI), up = rng.range(-HIGH, HIGH);
    return [Math.cos(up) * Math.sin(about), Math.sin(up), -Math.cos(up) * Math.cos(about)];
  });
  const clear = (way, round) => bodies.every((b) => between(way, b.way) > HALF + Math.asin(Math.min(1, b.radius / Math.max(1, b.far - round))) + Math.asin(Math.min(1, round / b.far)));
  return tries.find((way) => clear(way, ROUND)) ?? tries.find((way) => clear(way, 0)) ?? null;
}
