// The prison barge's lines of fire (sim/bargebeam.js, sim/bargefight.js): that all she fires leaves its own mouth, as she stands and
// turns, and meets nothing of her, by the solids the sim has and by every triangle she is drawn with; and that she brings her
// emitter round to one behind her own hull. Flown all round her, near and far, above and below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BARGE } from '../src/gen/warships/barge.js';
import { BANKS, BARRELS, CATCH, DRUM, DRUMS, UNIT, mouthAt } from '../src/gen/warships/bargelayout.js';
import { get } from '../src/render/kitbuild.js';
import { bears, clearLine, mouthOf } from '../src/sim/bargebeam.js';
import { HOLD_BEAM, SCRAP, barrelMouth, emitterOf, scrapWay } from '../src/sim/bargefight.js';
import { barrel, pivotPoint, turnPivot } from '../src/sim/pivots.js';
import { DT, arena, controls } from './simkit.js';

const V = (...p) => new THREE.Vector3(...p);
/** A barge at rest in the middle, you at `me`, any wingmen beside you. */
export function meet(me, { wing = 0, seed = 3 } = {}) {
  const sim = arena({}, wing ? { wing } : {}, seed);
  sim.player.flight.position.copy(me);
  sim.player.flight.velocity.set(0, 0, 0);
  const boss = sim.spawnBoss(V(), 'barge');
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
  return { sim, boss };
}
/** Places all round her: every 15 degrees about, at eleven heights, at four distances. */
const ROUND = [200, 320, 600, 950].flatMap((d) => Array.from({ length: 11 }, (_, i) => (i - 5) * 16 * (Math.PI / 180)).flatMap((e) =>
  Array.from({ length: 24 }, (_, i) => i * (Math.PI / 12)).map((a) => V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(d))));

test('her swivels stand where they are drawn, and their mouths where the layout says, however they are turned', () => {
  const { boss } = meet(V(0, 0, -600)), out = V();
  boss.flight.quaternion.setFromEuler(new THREE.Euler(0.2, 1.1, -0.3));
  boss.flight.position.set(40, -20, 7);
  const swivels = [...boss.parts.filter((p) => p.role === 'rocketdrum').map((p, i) => [p, { ...DRUM, ...DRUMS[i] }]), [emitterOf(boss), CATCH]];
  assert.equal(swivels.length, 4);
  for (const [p, plan] of swivels) {
    for (const [yaw, pitch] of [[0, 0], [1.2, 0.5], [-2.6, -0.2]]) {
      Object.assign(p.pivots[0], { yaw, pitch });
      p.flight.position.fromArray(plan.pivot).multiplyScalar(UNIT).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
      p.flight.quaternion.copy(boss.flight.quaternion);
      if (plan.frame[1][1] < 0) p.flight.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI));
      const want = mouthAt(plan, yaw, pitch, V()).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
      assert.ok(mouthOf(p, out).distanceTo(want) < 1e-6, `${p.role} at ${yaw}, ${pitch}: ${out.distanceTo(want).toFixed(1)} off`);
    }
  }
});

test('all round her, whatever her emitter and her drums say they bear on, a line from the mouth meets nothing of her; and the emitter sees most of what is not under her', () => {
  const { boss } = meet(V(0, 0, -900)), way = V(), mouth = V();
  const seen = [...boss.parts.filter((p) => p.role === 'rocketdrum'), emitterOf(boss)].map((p, i) => {
    let n = 0;
    for (const at of ROUND) {
      if (!bears(boss, p, at, HOLD_BEAM.pad, i < 3 ? i : -1)) continue;
      n++;
      for (let k = 0; k < 40; k++) turnPivot(p, 0, way.copy(at).sub(pivotPoint(p, 0, mouth)).normalize(), 1);
      mouthOf(p, mouth);
      assert.ok(clearLine(boss, mouth, at, HOLD_BEAM.pad - 0.5, i < 3 ? i : -1), `${p.role} ${i} at ${at.toArray().map(Math.round)}`);
      assert.ok(barrel(p, 0, way).angleTo(at.clone().sub(mouth)) < 0.01 + Math.asin((DRUM.mouth[1] * DRUM.s * UNIT) / (at.distanceTo(p.flight.position) - 13.1 * UNIT)) * (i < 3), 'and along its barrel');
    }
    return n / ROUND.length;
  });
  assert.ok(seen[3] > 0.35, `the emitter sees ${seen[3].toFixed(2)} of it`);
  seen.slice(0, 3).forEach((s, i) => assert.ok(s > 0.25, `drum ${i} sees ${s.toFixed(2)}`));
});

test('nor does it meet any triangle of the hull she is drawn with', () => {
  const { boss } = meet(V(0, 0, -900)), part = emitterOf(boss), { position, act } = get({ warship: BARGE }, true).geometry.attributes, hull = [];
  for (let v = 0; v < position.count; v += 3) if (act.getX(v) < 0) hull.push([0, 1, 2].map((i) => V().fromBufferAttribute(position, v + i).multiplyScalar(UNIT)));
  assert.ok(hull.length > 40000, `${hull.length}`);
  const ray = new THREE.Ray(), way = V(), mouth = V(), hit = V();
  let n = 0;
  for (const at of ROUND.filter((_, i) => i % 5 === 0)) {
    if (!bears(boss, part, at, HOLD_BEAM.pad)) continue;
    n++;
    for (let k = 0; k < 40; k++) turnPivot(part, 0, way.copy(at).sub(pivotPoint(part, 0, mouth)).normalize(), 1);
    mouthOf(part, mouth);
    ray.set(mouth, way.copy(at).sub(mouth).normalize());
    const far = at.distanceTo(mouth);
    for (const [a, b, c] of hull) if (ray.intersectTriangle(a, b, c, false, hit)) assert.ok(hit.distanceTo(mouth) > far, `at ${at.toArray().map(Math.round)} it goes through her at ${hit.toArray().map(Math.round)}`);
  }
  assert.ok(n > 60, `${n} of them`);
});

test('ridden beside for a minute at each of fifteen places about her, every line, beam, hold and dying light starts at the mouth, runs clear of her, and she leans till her line finds you from nearly all of them', () => {
  const places = [[0, 60, -600], [450, 40, -300], [-450, 40, -300], [600, 0, 100], [-600, 0, 100], [0, 60, 650], [0, 500, 0], [0, -500, 0], [420, -300, 200], [-420, -300, 200], [300, 330, -200], [0, -330, -420], [380, -30, 0], [0, 900, 100], [0, 30, 1000]];
  const mouth = V(), nose = V(), blind = [];
  for (const place of places) {
    const { sim, boss } = meet(V(...place)), { grip: beam } = boss.ai, part = emitterOf(boss);
    let found = 0;
    sim.invincible = true;
    for (let t = 0; t < 60; t += DT) {
      nose.set(0, 0, -1).applyQuaternion(boss.flight.quaternion);
      sim.player.flight.position.set(...place).applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(-nose.x, -nose.z)).add(boss.flight.position);
      sim.player.flight.velocity.copy(boss.flight.velocity);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'barge' && e.what === 'finds') found++;
      if (beam.mode === 'rest' && beam.fade <= 0) continue;
      assert.ok(beam.from.distanceTo(mouthOf(part, mouth)) < 1e-6, 'from the mouth');
      assert.ok(clearLine(boss, beam.from, beam.to, HOLD_BEAM.pad - 0.01), `${place}: ${beam.mode} through her, ${t.toFixed(1)} s in`);
      assert.ok(barrel(part, 0, V()).angleTo(beam.to.clone().sub(beam.from)) <= HOLD_BEAM.off + 0.02, 'the way the emitter points');
      assert.ok(Math.abs(boss.ai.lean) < 0.85, `${boss.ai.lean}`);
    }
    if (!found) blind.push(place);
  }
  assert.ok(blind.every(([, y]) => y <= -300), `only from right under her does her line not find you: ${blind.join(' | ')}`);
});

test('every piece of scrap starts at its own barrel and flies out of her bow clear of her', () => {
  const { boss } = meet(V(0, 0, -600)), way = V(), from = V();
  for (let serial = 1; serial < 8; serial++) for (const { barrels } of BANKS) for (let i = 0; i < SCRAP.each; i++) {
    const b = barrels[i % barrels.length];
    barrelMouth(b, from);
    scrapWay(serial, b, i, way);
    assert.ok(clearLine(boss, from, way.multiplyScalar(900).add(from), SCRAP.wide[1] * 0.6), `barrel ${b}, piece ${i}`);
    assert.ok(from.z > -480 && from.z < -300);
  }
});

test('the breech of every scrap barrel faces out of it, so that its heat is seen from before her', () => {
  const { act, position } = get({ warship: BARGE }, true).geometry.attributes, first = BARGE.fittings.findIndex((f) => f.name === 'bank-1'), z = BARRELS.map((b) => b[2] + 2.4);
  let faces = 0;
  for (let v = 0; v < position.count; v += 3) {
    const bank = act.getX(v) - first;
    if (bank < 0 || bank > 2 || act.getY(v) !== act.getY(v + 1) || !z.some((at) => [0, 1, 2].every((i) => Math.abs(position.getZ(v + i) - at) < 0.02))) continue;
    const [a, b, c] = [0, 1, 2].map((i) => V().fromBufferAttribute(position, v + i));
    assert.ok(b.sub(a).cross(c.sub(a)).z < 0, 'it faces ahead');
    faces++;
  }
  assert.ok(faces >= 9 * 20, `${faces}`);
});
