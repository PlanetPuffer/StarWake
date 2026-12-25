// The Ghost for the studio (docs/drawing.md): its pieces as the kit's moving parts, each riding on the one it is hung from.
//   node tests/tools/modelcheck.mjs --from docs/mockups/ghost-dogfight/design.js
import { Euler, Quaternion } from 'three';
import { createTags } from '../arsenal-ghost/fittings.js';
import { UNIT, ghostShip } from './ghost.js';

/** A piece's pose ([x, y, z] radians, yaw first) as the kit's turn: one axis, as long as the angle. */
const turned = (pose) => (s) => {
  const q = new Quaternion().setFromEuler(new Euler(...pose(s), 'YXZ')), sin = Math.hypot(q.x, q.y, q.z);
  return { turn: [q.x, q.y, q.z].map((v) => (sin ? (v / sin) * 2 * Math.atan2(sin, q.w) : 0)) };
};
function draw(k) {
  const { pieces } = ghostShip(), tags = createTags();
  const hang = (on) => { for (const p of pieces.filter((p) => p.on === on)) k.move(p.at, turned(p.pose), () => { p.draw(k, tags); hang(p.name); }, { name: p.name }); };
  const [hull] = pieces;
  hull.draw(k, tags);
  for (const p of pieces) p.pose ??= () => [0, 0, 0];
  pieces.shift();
  hang(null);
}
const PAINTS = { body: 0x606b78, accent: 0x8f9aa8, patch: 0x4e5864, dark: 0x232930, metal: 0x6b7580, glass: 0x0a1118, soot: 0x08090b, fire: 0xe0936a, lamp: 0xffa060, flesh: 0xb9bdc4, vein: 0x8f97cc, mark: 0x8f9aa8, bar: 0x4e5864, heat: 0xffa060 };
export const MODELS = [{ name: 'ghost', title: 'The Ghost', draw, unit: UNIT, paints: PAINTS }];
