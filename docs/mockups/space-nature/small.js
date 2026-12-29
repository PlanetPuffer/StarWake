// What is small round the asteroids, three ways: A, each great rock in its own loose cloud of rubble; B, chips adrift all
// round you wherever there is a field; C, lanes of dust through the field with grit in them.
import * as THREE from 'three';
import { createChips } from './chips.js';
import { createPuffs } from './puff.js';

const about = (r) => { const z = Math.random() * 2 - 1, a = Math.random() * 6.2832, s = Math.sqrt(1 - z * z); return [s * Math.cos(a) * r, z * r, s * Math.sin(a) * r]; };
const DUST = { rock: [0.42, 0.33, 0.25], ice: [0.42, 0.54, 0.64], metal: [0.36, 0.33, 0.31], carbon: [0.26, 0.23, 0.21] };

export function createSmall(sim, choice, gfx) {
  const stuff = sim.plan.material, ship = () => sim.player.flight.position, parts = [], group = new THREE.Group();
  const rocks = sim.asteroids.filter((a) => a.alive && a.satellite === null);
  if (choice === 'A') {
    const great = rocks.filter((a) => a.radius > 9), of = [];
    for (const a of great) { const n = Math.min(130, Math.round(24 + a.radius * 2.6)); for (let i = 0; i < n; i++) of.push(a); }
    parts.push(createChips(of.length, stuff, (i) => { // a flat loose cloud round its waist, thick near it, few of them boulders
      const a = of[i], r = a.radius * (1.1 + 1.3 * Math.random() ** 1.8), [x, y, z] = about(r), ax = new THREE.Vector3(...a.axis), v = new THREE.Vector3(x, y, z);
      v.addScaledVector(ax, -0.72 * v.dot(ax)); if (v.length() < a.radius * 1.1) v.setLength(a.radius * (1.1 + 0.3 * Math.random()));
      return [a.pos.x + v.x, a.pos.y + v.y, a.pos.z + v.z, 0.3 + 2.6 * Math.random() ** 6 + a.radius * 0.016];
    }, { gfx, ship, far: 520 }));
  } else if (choice === 'B') {
    const R = sim.plan.field ?? 900;
    parts.push(createChips(2600, stuff, () => [Math.random() * 300, Math.random() * 300, Math.random() * 300, 0.22 + 1.1 * Math.random() ** 6], { gfx, ship, wrap: 300, far: 150, where: `size *= smoothstep(${(R * 1.15).toFixed(1)}, ${(R * 0.9).toFixed(1)}, length(p));` }));
  } else {
    const cards = [], c = DUST[stuff], big = rocks.filter((a) => a.radius > 14), v = new THREE.Vector3(), grit = [];
    for (let i = 0; i < 70; i++) { // from one great rock toward another, so that a lane goes from rock to rock
      const a = big[i % big.length], b = big.reduce((m, r) => { const d = r.pos.distanceTo(a.pos); return r !== a && d > 60 && d < m[1] ? [r, d] : m; }, [big[(i * 7 + 3) % big.length], 420])[0];
      v.copy(a.pos).lerp(b.pos, Math.random()); const [x, y, z] = about(18 * Math.random());
      cards.push({ pos: [v.x + x, v.y + y, v.z + z], w: 70 + 60 * Math.random(), h: 44 + 34 * Math.random(), roll: Math.random(), alpha: 0.2 + 0.14 * Math.random(), tone: Math.random() * 0.99 });
      for (let k = 0; k < 34; k++) { const [q, w, e] = about(44 * Math.sqrt(Math.random())); grit.push([v.x + q, v.y + w * 0.5, v.z + e, 0.2 + 1.0 * Math.random() ** 5]); }
    }
    gfx.bake((renderer) => parts.push(createPuffs(renderer, cards, { kind: 'dust', dark: c.map((x) => x * 0.12), lit: c.map((x) => x * 0.7), star: sim.plan.star.pos, near: 40 })));
    parts.push(createChips(grit.length, stuff, (i) => grit[i], { gfx, ship, far: 260 }));
  }
  for (const p of parts) group.add(p.object);
  return { object: group, update(time) { for (const p of parts) p.update(time); }, dispose() { for (const p of parts) p.dispose(); } };
}
