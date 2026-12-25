// The small craft a navy's capital sends out (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "A third improvement for
// each part"): the drones that mend it and its salvage tug, each
// `draw(k)` put into a kit (kit.js) at CREW_UNIT world units to one of the kit's: fewer than
// what its defences put out (guards.js), so that the kit's panels and worn edges are in scale. Drawn here in world units, both
// facing -Z, up +Y: a drone stands on the hull at y 0, its torch ahead; the tug holds a wreck ahead of it, in its claws.
const TAU = Math.PI * 2;
export const CREW_UNIT = 3;
/** Where a drone's torch burns (world units). */
export const TORCH = Object.freeze([0, 1.1, -8.2]);

const sized = (draw) => (k) => k.place([0, 0, 0], 1 / CREW_UNIT, () => draw(k));

/** The Compact's mender: a round ivory shell with an azure band on four bent legs, its torch on a jointed arm. */
function roundDrone(k) {
  k.drum([0, 0], [[1.3, 0.01, 0.01, 'dark'], [1.3, 2.5, 2.5, 'dark'], [1.8, 3.3, 3.3, 'body'], [2.6, 3.4, 3.4, 'accent'], [3.1, 3.2, 3.2, 'body'], [4.2, 2.0, 2.0, 'body'], [4.6, 0.9, 0.9, 'patch'], [4.7, 0.01, 0.01, 'patch']], { stand: [0, 0], seg: 22, both: false });
  for (let i = 0; i < 4; i++) {
    const a = TAU * (i / 4 + 0.125), at = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    k.rod(at(2.8, 2.2), at(5.0, 3.3), 0.42, { seg: 6, paint: 'metal' });
    k.rod(at(5.0, 3.4), at(5.9, 0.4), 0.38, { r1: 0.28, seg: 6, paint: 'body' });
    k.drum([at(5.9, 0)[0], 0], [[0, 0.01, 0.01, 'dark'], [0, 1.0, 1.0, 'dark'], [0.5, 0.7, 0.7, 'accent'], [0.5, 0.01, 0.01, 'accent']], { stand: [0, at(5.9, 0)[2]], seg: 10, both: false });
  }
  k.rod([0, 3.0, -2.8], [0, 4.4, -5.6], 0.45, { seg: 8, paint: 'metal' });
  k.rod([0, 4.4, -5.6], [0, 1.9, -7.7], 0.36, { r1: 0.22, seg: 8, paint: 'body' });
  k.box([1.0, 0.7, 0.4], [0, 3.6, -2.9], { paint: 'lamp', both: false, cut: 0.05 });
}

/** The Hegemony's: a graphite block with an orange stripe on two crawler tracks, its torch on a square arm. */
function blockDrone(k) {
  k.box([4.6, 2.4, 6.2], [0, 2.5, 0.3], { paint: 'body', both: false, nose: [0.8, 0.7], cut: 0.5 });
  k.box([4.7, 2.5, 0.9], [0, 2.5, 1.4], { paint: 'accent', both: false, cut: 0.2 });
  k.box([2.6, 1.0, 2.8], [0, 4.1, 0.7], { paint: 'patch', both: false, cut: 0.25 });
  for (const s of [-1, 1]) {
    k.box([1.7, 1.9, 7.4], [s * 3.2, 1.0, 0.2], { paint: 'dark', both: false, nose: [1, 0.6], tail: [1, 0.6], cut: 0.35 });
    k.box([1.9, 0.5, 6.0], [s * 3.2, 2.1, 0.2], { paint: 'patch', both: false, cut: 0.12 });
  }
  k.box([1.1, 1.1, 3.6], [0, 3.9, -3.6], { paint: 'metal', both: false, cut: 0.15, rot: [0.25, 0, 0] });
  k.rod([0, 4.2, -5.2], [0, 1.9, -7.7], 0.5, { r1: 0.25, seg: 6, paint: 'body' });
  k.box([1.6, 0.5, 0.3], [0, 3.0, -2.9], { paint: 'lamp', both: false, cut: 0.05 });
}

/** Three jointed fingers of `paint` round what it holds, `reach` out of the bow. */
function claws(k, paint, thick, seg) {
  for (let i = 0; i < 3; i++) {
    const a = TAU * (i / 3) + TAU / 4, at = (r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
    k.rod(at(1.3, -5.6), at(4.3, -8.4), thick, { seg, paint: 'metal' });
    k.rod(at(4.3, -8.4), at(3.6, -12.6), thick * 0.9, { r1: thick * 0.4, seg, paint });
  }
}

/** The Compact's tug: a stubby ivory cab with an azure band, a drive pod out on a strut either side. */
function roundTug(k) {
  k.hull([[-5.8, 1.4, 1.3, 1.3], [-4.6, 2.2, 2.0, 2.0], [-1, 2.6, 2.4, 2.3], [3.2, 2.3, 2.0, 2.0], [5, 1.5, 1.4, 1.4]], { section: 'round', smooth: true, steps: 3, cuts: [0.2, 1.8], paint: (z) => (z > 0.2 && z < 1.8 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.box([2.6, 0.9, 1.8], [0, 1.9, -3.2], { paint: 'glass', both: false, nose: [0.7, 0.5], cut: 0.2 });
  for (const s of [-1, 1]) {
    k.box([3.4, 0.6, 1.8], [s * 3.6, 0, 1.6], { paint: 'patch', both: false, cut: 0.15 });
    k.drum([s * 5.6, 0], [[-1.4, 0.01, 0.01, 'accent'], [-1.4, 0.9, 0.9, 'accent'], [-0.8, 1.35, 1.35, 'body'], [3.4, 1.3, 1.3, 'body'], [4.0, 1.0, 1.0, 'dark'], [4.0, 0.01, 0.01, 'dark']], { seg: 14, both: false });
    k.bell([s * 5.6, 0, 5.2], 1.05, 1.05, { seg: 12, both: false });
    k.box([0.5, 0.5, 0.3], [s * 1.6, -1.2, -5.0], { paint: 'lamp', both: false, cut: 0 });
  }
  claws(k, 'accent', 0.42, 7);
}

/** The Hegemony's: a graphite block with an orange bow, two square drives behind it. */
function blockTug(k) {
  k.box([5.0, 4.2, 9.2], [0, 0, -0.6], { paint: 'body', both: false, nose: [0.72, 0.72], cut: 0.7 });
  k.box([5.2, 4.4, 1.3], [0, 0, 0.6], { paint: 'accent', both: false, cut: 0.3 });
  k.box([2.8, 1.2, 2.2], [0, 2.3, -2.2], { paint: 'glass', both: false, nose: [0.8, 0.5], cut: 0.2 });
  for (const s of [-1, 1]) {
    k.box([2.4, 3.0, 5.4], [s * 3.9, 0, 1.6], { paint: 'patch', both: false, nose: [0.7, 0.7], cut: 0.4 });
    k.bell([s * 3.9, 0, 5.6], 1.05, 1.2, { ring: 'square', both: false });
    k.box([0.6, 0.6, 0.3], [s * 1.5, -1.3, -5.1], { paint: 'lamp', both: false, cut: 0 });
  }
  claws(k, 'accent', 0.55, 5);
}

/** Every drawing by navy and kind. */
export const DRAW_CREW = {
  compact: { drone: sized(roundDrone), tug: sized(roundTug) },
  hegemony: { drone: sized(blockDrone), tug: sized(blockTug) },
};
