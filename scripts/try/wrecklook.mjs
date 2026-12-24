import { fillTerritory } from '../../src/sim/territory.js';
import { seedFor } from '../../src/gen/scene.js';
export default async ({ page, launch, shot, want }) => {
  await launch('compact', 8, `{ planet: false, battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, twist: 'ambush', territory: ${JSON.stringify(fillTerritory('rival1', 'compact', 'hegemony'))}, sectorSeed: ${seedFor(process.env.ENVI ?? 'belt', +(process.env.SEED ?? 4242))} }`);
  console.log(await page.evaluate(`(() => {
    const sw = starwake, { THREE, createDeadShip } = sw.mock; document.getElementById('hud').style.visibility = 'hidden';
    window.V = (...a) => new THREE.Vector3(...a); const scene = window.scene = sw.gfx.scene;
    window.look = (o, t) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, V(0, 1, 0)));
    const sun = scene.getObjectByProperty('isDirectionalLight', true); window.sunDir = sun.position.clone().normalize();
    // laid so the sun comes in over its broken side
    // laid so the sun comes in through its broken roof, a little from ahead and one side
    const want2 = V(0.45, 0.78, -0.42).normalize(), q = new THREE.Quaternion().setFromUnitVectors(want2, sunDir);
    const s = window.ship = createDeadShip(${+(process.env.WRECK ?? 5)}, sunDir.clone().applyQuaternion(q.clone().invert())); s.quaternion.copy(q); s.position.set(0, 100, 0); scene.add(s); s.updateMatrixWorld(true);
    for (const e of sw.sim.asteroids) if (e.pos.distanceTo(s.position) < 520) e.alive = false; for (const h of sw.sim.hulks) h.pos.y -= 5000;
    window.stage = (p, t, foes = []) => { const U = V(0, 1, 0).applyQuaternion(ship.quaternion); look = (o, t2) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t2, U)); const f = sw.sim.player.flight; for (let k = 0; k < 30; k++) { f.position.copy(p); f.quaternion.copy(look(p, t)); f.velocity.set(0, 0, -50).applyQuaternion(f.quaternion); sw.aim.reset(f.quaternion); f.throttle = 0.4;
      sw.sim.enemies.filter((e) => e.alive).sort((x, y) => (x.role === 'dart' ? 0 : 1) - (y.role === 'dart' ? 0 : 1)).forEach((e, i) => { const w = foes[i]; e.flight.position.copy(w ? w[0] : V(0, -3000, 0)); if (w) { e.flight.quaternion.copy(look(w[0], w[1])); e.flight.velocity.set(0, 0, -50).applyQuaternion(e.flight.quaternion); } }); sw.advance(1 / 60); } };
    sw.advance(3);
    window.at = (v) => v.clone().applyMatrix4(s.matrixWorld);
    const u = s.userData; return JSON.stringify([u.triangles, u.solids, Math.round(u.ms) + ' ms (shape ' + Math.round(u.built) + ')', u.rays + ' rays', u.plan.rooms.map((r) => r.kind).join(' ')]); })()`));
  if (want('outside')) { await page.evaluate(`(() => { const o = at(V(${process.env.FROM ?? '420, 250, -150'})); stage(o, at(V(${process.env.TO ?? '0, -70, 0'}))); })()`); await shot('outside'); }
  if (want('inside')) { for (const [i, back] of (process.env.ROOMS ?? '1,3,5').split(',').map((x) => [+x, 0])) { await page.evaluate(`(() => { const L = ship.userData.plan.rooms; const a = at(L[${i}].through[0]), b = at(L[${i} + 1].through[0]); const o = a.clone().add(a.clone().sub(b).normalize().multiplyScalar(20)), Q = look(o, b), w = (x, y, z) => V(x, y, -z).applyQuaternion(Q).add(o); const aimAt = ${i} === 3 ? at(ship.userData.plan.rooms[4].center.clone().add(V(ship.userData.plan.rooms[4].flip * 22, 14, 0).applyQuaternion(ship.userData.plan.rooms[4].turn ?? new starwake.mock.THREE.Quaternion()))) : b; const Q2 = look(o, aimAt), w2 = (x, y, z) => V(x, y, -z).applyQuaternion(Q2).add(o); stage(o, aimAt, [[w2(-9, 6, 21), w2(4, 0, 0)], [w2(-3, 11, 38), o]]); })()`); await shot('inside-' + i); } }
};
