// A prison barge's rocket as it flies: the very one that lay in her drum (gen/warships/bargelayout.js ROCKET), its fins folded out.
// Along +z, as render/ordnance.js stands what it draws, about the point the sim has it by: its head.
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { BARGE } from '../gen/warships/barge.js';
import { DRUM, LIES, ROCKET, UNIT } from '../gen/warships/bargelayout.js';

const SIZE = DRUM.s * UNIT, HEAD = DRUM.rests - LIES[0], SIDES = 12;
/** How far behind that point its fire comes out. */
export const ROCKET_TAIL = (ROCKET.at(-1)[0] - HEAD) * SIZE;
/** …and how far ahead of it its nose is. */
export const ROCKET_NOSE = (HEAD - ROCKET[0][0]) * SIZE;
/**
 * Its ribbon beside an Arsenal's missile's, and the lights at its tail and nose, across: all narrower than its tube. It is seen far off by how bright
 * the lamp at its nose is, which its body cannot hide as it comes at you, and which is never less than `FAR` of its distance across.
 */
export const DRUM_TRAIL = 0.39 * SIZE, FLAME = 1.46 * SIZE, FAR = 0.008;
const LIT = 5; // its nozzle glows by so much
const FIN = [[1.8, 0.7], [3.65, 0.7], [4.2, 1.6], [3.3, 1.6]], THICK = 0.08; // one of four: how far along, how far out

export function rocketGeometry() {
  const at = [], tone = [], paint = (name) => new Color(BARGE.look.paints[name]).multiplyScalar(name === 'lamp' ? LIT : 1);
  /** A flat four-sided piece facing the side its corners go round against the clock from. */
  const face = (a, b, c, d, color) => { for (const p of [a, b, c, a, c, d]) { at.push(-p[0] * SIZE, p[1] * SIZE, (HEAD - p[2]) * SIZE); tone.push(color.r, color.g, color.b); } };
  const round = (i, r, z) => { const a = (i / SIDES) * 2 * Math.PI; return [Math.sin(a) * r, Math.cos(a) * r, z]; };
  for (let j = 0; j < ROCKET.length - 1; j++) {
    const [z0, r0, name] = ROCKET[j], [z1, r1] = ROCKET[j + 1], color = paint(name);
    for (let i = 0; i < SIDES; i++) face(round(i, r0, z0), round(i, r1, z1), round(i + 1, r1, z1), round(i + 1, r0, z0), color);
  }
  for (let f = 0; f < 4; f++) {
    const a = (f / 4) * 2 * Math.PI + Math.PI / 4, c = Math.cos(a), s = Math.sin(a), put = ([z, r], side) => [s * r + c * side * THICK, c * r - s * side * THICK, z], color = paint(f % 2 ? 'accent' : 'patch');
    const [near, far] = [1, -1].map((side) => FIN.map((p) => put(p, side)));
    face(near[0], near[1], near[2], near[3], color);
    face(far[3], far[2], far[1], far[0], color);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; face(near[n], near[i], far[i], far[n], color); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(tone, 3));
  geometry.computeVertexNormals();
  return geometry;
}
