// Dead capital ships for the wreck field. A hulk is one piece, or two where it
// broke in half; each piece is a straight chain of overlapping spheres. The
// sim collides with the spheres and the renderer draws a warship inside them (gen/shipkit/deadwarships.js).
import { createRng } from '../core/rng.js';
import { len, dist, add, scale, normalize, unitVector, basis } from './geom.js';
import { FIELD_RADIUS, ROCK_EXTENT } from './field.js';

/** Neighbouring centres along a piece sit this many sphere radii apart. */
export const HULK_SPACING = 0.8;
const HULK_CLEAR = 150; // open space kept around the spawn point
const HULK_GAP = 30; // extra room between hulks, to fly through
const BROKEN_CHANCE = 0.4;
const MAX_BEND = (20 * Math.PI) / 180; // how far a broken-off half turns
const TRIES = 30;

/** Every collision sphere of `wrecks`, flattened: [{ pos, radius }]. */
export const hulkSpheres = (wrecks) => wrecks.flatMap((w) => w.pieces.flatMap((p) => p.centers.map((pos) => ({ pos, radius: p.radius }))));

/** The side whose capital the hulk of `seed` was, drawn evenly between the playable two. */
export const hulkSide = (seed) => (createRng(seed).fork('side').chance(0.5) ? 'compact' : 'hegemony');

const chain = (start, axis, radius, n) => Array.from({ length: n }, (_, i) => add(start, scale(axis, i * HULK_SPACING * radius)));

/** `axis` turned by up to MAX_BEND toward a random side. */
function bend(r, axis) {
  const [u, w] = basis(axis);
  const a = r.range(0, Math.PI * 2), t = r.range(0, MAX_BEND);
  const side = add(scale(u, Math.cos(a)), scale(w, Math.sin(a)));
  return normalize(add(scale(axis, Math.cos(t)), scale(side, Math.sin(t))));
}

/** A level direction: drawn from the sphere, its height squashed by `flat`. */
function levelDirection(r, flat) {
  const d = unitVector(r);
  d[1] *= flat;
  return normalize(d);
}

function planHulk(r, field) {
  const radius = r.range(35, 65);
  const axis = levelDirection(r, 0.4);
  const middle = scale(levelDirection(r, 0.5), r.range((200 * field) / FIELD_RADIUS, (750 * field) / FIELD_RADIUS));
  const step = HULK_SPACING * radius;
  const n1 = r.int(5, 10);
  const broken = r.chance(BROKEN_CHANCE);
  const n2 = broken ? r.int(5, 10) : 0;
  const gap = broken ? r.range(2.6, 3.4) * radius : 0;
  const length = (n1 - 1) * step + (broken ? gap + (n2 - 1) * step : 0);
  const first = chain(add(middle, scale(axis, -length / 2)), axis, radius, n1);
  const pieces = [{ radius, axis, centers: first }];
  if (broken) {
    const turned = bend(r, axis);
    pieces.push({ radius, axis: turned, centers: chain(add(first[n1 - 1], scale(axis, gap)), turned, radius, n2) });
  }
  return { seed: r.int(0, 0x7fffffff), pieces };
}

/** Inside the field (`field` in radius), clear of the spawn, and with room to fly between it and every hulk already placed. */
const fits = (spheres, placed, field) => spheres.every((s) => len(s.pos) <= field && len(s.pos) - s.radius >= HULK_CLEAR
  && placed.every((o) => dist(o.pos, s.pos) >= (o.radius + s.radius) * ROCK_EXTENT + HULK_GAP));

/** Up to `count` hulks in a field `field` in radius; one that finds no room in TRIES layouts is left out. */
export function planHulks(r, count, field = FIELD_RADIUS) {
  const wrecks = [];
  const placed = [];
  for (let i = 0; i < count; i++) {
    for (let t = 0; t < TRIES; t++) {
      const hulk = planHulk(r, field);
      const spheres = hulkSpheres([hulk]);
      if (!fits(spheres, placed, field)) continue;
      wrecks.push(hulk);
      placed.push(...spheres);
      break;
    }
  }
  return wrecks;
}
