// A drawing stood up as a thing that moves: its pieces (bloom.js, defences.js) baked once a side and hung on each
// other, `set(state)` handing them to the drawing's own `pose`. Today's own models beside them.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { CONVOY_PAINTS, convoyPaint, pickPalette } from '../../../src/gen/palettes.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { sitesGeometry } from '../../../src/render/sites.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';

const c = (hex) => new THREE.Color(hex), COMMON = { glass: c(0x0a1118), soot: c(0x0b0c0f), mark: c(0x888888), bar: c(0x888888), heat: c(0x3a4048), lamp: c(0xffdba0) };
export const PAINTS = {
  // The Ovarch's own: bone in two tones over plum, magenta sinew; brood light orange, acid green.
  bloom: { ...COMMON, body: c(0xada28a), patch: c(0xc4bba4), metal: c(0x8c7f66), accent: c(0x4e3048), dark: c(0x241829), flesh: c(0x7a3158), vein: c(0xff7428), fire: c(0x86e010), lamp: c(0x86e010) },
  // Whoever holds the ground paints its defences: the approved guns' own paints (DEFENCE_PAINTS). What warns is the same orange on all.
  hegemony: { ...COMMON, body: c(0x666e79), patch: c(0x8a8f95), dark: c(0x363c46), metal: c(0x808791), accent: c(0xba6426), flesh: c(0x8a857b), fire: c(0xff5c12), vein: c(0xff6416) },
  compact: { ...COMMON, body: c(0x8496ad), patch: c(0xc3c9cc), dark: c(0x3c4858), metal: c(0x8f99a6), accent: c(0x2f6db5), flesh: c(0x99988f), fire: c(0xff7a24), vein: c(0xff6416) },
  rogue: { ...COMMON, body: c(0x5a5c63), patch: c(0xa8a496), dark: c(0x303238), metal: c(0x7d8088), accent: c(0xd8b032), flesh: c(0x8a857b), fire: c(0xff5c12), vein: c(0xff6416) },
};
/** A mender's torches and charges, the same whoever's it is: mint, since a pale blue sinks into the Compact's own. */
const MENDS = { fire: c(0xa8ffd8), vein: c(0x48d2a2) };
/** A convoy wears its holder's own paint (gen/palettes.js CONVOY_PAINTS), as the approved drawings mix it. */
const convoyWear = (side) => { const { body, accent, dark } = CONVOY_PAINTS[side][0]; return { ...PAINTS[side], body: c(body), patch: c(body).lerp(c(0x8a857b), 0.55), accent: c(accent), dark: c(dark).lerp(c(0x2c3036), 0.5) }; };
const NOMINAL = 3, baked = new Map();
function piece(def, key, side) {
  const name = `${def.name}:${key}:${side}`;
  if (!baked.has(name)) {
    const k = createKit({ fine: true });
    k.grain = def.world ? 0.3 : 1;
    def.pieces[key].draw(k);
    const g = bake(k.finish(), def.convoy ? convoyWear(side) : def.mends ? { ...PAINTS[side], ...MENDS } : PAINTS[side], def.world ? 1 : NOMINAL), glow = g.attributes.glow, pos = g.attributes.position, col = g.attributes.color, lit = g.attributes.lit;
    for (let t = 0; t < glow.count; t++) {
      const kind = glow.getX(t);
      if (kind === 1) lit.setX(t, side === 'bloom' ? 0.82 : 0.3); // what warns burns as bright in a mouth as on a back; a machine's keeps its orange
      if (side !== 'bloom' || kind < 2) continue;
      // What glows is a skin over something: mottled from corner to corner, never one flat colour.
      const [x, y, z] = [pos.getX(t), pos.getY(t), pos.getZ(t)].map((v) => Math.round(v * 40)), h = Math.abs(Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453) % 1, q = 0.3 + 0.95 * h * h;
      col.array[t * 3] *= Math.min(1.1, q + 0.12); col.array[t * 3 + 1] *= q; col.array[t * 3 + 2] *= q;
    }
    if (g.attributes.position.array.some(Number.isNaN)) throw new Error(`no numbers: ${name}`);
    baked.set(name, { g, triangles: k.size() });
  }
  return baked.get(name);
}
/** `def` as `side` builds it, `s` the world's units to one of its drawing's, its foot at the group's origin. */
export function rig(def, side = 'bloom', s = 1) {
  const group = new THREE.Group(), paint = () => { const m = hullMaterial({ fill: 0.5, rim: side === 'bloom' ? 0x3a2f45 : 0x2c3442 }); for (const w of m.userData.u.uWound.value) w.set(0, 0, 0, 0); return m; }, material = paint(), u = material.userData.u, parts = {}, own = {}, hot = side === 'bloom' ? 1 : 2.4;
  let triangles = 0;
  for (const [key, p] of Object.entries(def.pieces)) {
    const { g, triangles: n } = piece(def, key, side), m = new THREE.Mesh(g, p.own ? paint() : material), stood = new THREE.Group(), hinge = new THREE.Group();
    m.scale.setScalar(def.world ? 1 : 1 / NOMINAL);
    if (p.at) stood.position.fromArray(p.at);
    if (p.stood) stood.rotation.set(...p.stood, 'YXZ');
    hinge.add(m); stood.add(hinge); (p.on ? parts[p.on] : group).add(stood);
    if (p.own) own[key] = m.material.userData.u; // a piece with a light of its own
    parts[key] = hinge; triangles += n;
  }
  group.scale.setScalar(s);
  const set = (state = {}) => { const l = def.pose(state, parts); u.uFire.value = (l.fire ?? 0.3) * hot; u.uWindow.value = l.glow; u.uLamp.value = l.lamp; for (const [k, v] of Object.entries(l.own ?? {})) { own[k].uFire.value = v.fire * hot; own[k].uWindow.value = v.glow; if (v.lamp !== undefined) own[k].uLamp.value = v.lamp; }
    if (l.dead !== undefined) for (const q of [u, ...Object.values(own)]) q.uDead.value = l.dead; };
  set();
  return { def, group, set, parts, triangles, draws: Object.keys(def.pieces).length, s };
}
const old = new THREE.MeshLambertMaterial({ vertexColors: true });
/** Today's `def` (`id` its role or structure): { group, plan, s }, grown as a site's guard or target is. */
export function today(id, def, grow = 1.15) {
  const group = new THREE.Group(), role = def.role ?? id;
  if (def.world) { group.add(new THREE.Mesh(sitesGeometry({ kind: id, x: 0, y: 0, z: 0, yaw: 0 }), old)); return { group, s: 1, wide: def.world }; }
  for (let seed = 1; ; seed++) {
    const plan = planShip(createRng(seed), role, null, null, grow);
    if (def.design && plan.design !== def.design) continue;
    const mesh = buildShipMesh(plan, role === 'crawler' ? convoyPaint(createRng(2), 'bloom', 'alien') : pickPalette(createRng(2), 'raider', role), { ground: true });
    mesh.position.y = plan.foot; mesh.userData.setGlow(0.2); group.add(mesh);
    return { group, mesh, plan, s: plan.foot / def.foot, wide: plan.radius };
  }
}
export function count(o) {
  let triangles = 0, draws = 0;
  o.traverse((m) => { if (m.isMesh) { const g = m.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3; draws++; } });
  return { triangles: Math.round(triangles), draws };
}
