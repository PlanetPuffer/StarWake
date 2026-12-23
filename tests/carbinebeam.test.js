// What the Beam carbine is drawn as (src/render/carbinebeam.js): one ribbon from your ship's nose to where its last tick
// stopped, and its two glows, made once; and the HUD's warmth for its bar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Scene, Vector3 } from 'three';
import { createCarbineBeam } from '../src/render/carbinebeam.js';
import { createPrimary, stepPrimary } from '../src/sim/guns.js';
import { warmthOf } from '../src/ui/hud.js';

const NOSE = 3, RANGE = 450, DT = 1 / 60;
const made = () => {
  const scene = new Scene(), beam = createCarbineBeam(scene), gun = createPrimary('beamcarbine', 1);
  const ship = { position: new Vector3(10, 0, 0), quaternion: new Quaternion() };
  const ribbon = scene.getObjectByName('carbineBeam'), glow = scene.getObjectByName('carbineBeamGlow');
  const u = ribbon.material.uniforms;
  const end = () => u.start.value.clone().addScaledVector(u.along.value, u.span.value);
  const fire = () => beam.shot(ship.position.clone(), new Vector3(0, 0, -1), RANGE, ship);
  /** `seconds` of frames with the trigger `held`, a tick fired a tenth of a second. */
  const run = (seconds, held) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) {
      stepPrimary(gun, held, DT);
      if (held) fire();
      beam.update(DT, gun, ship, NOSE);
    }
  };
  return { scene, beam, gun, ship, ribbon, glow, u, end, fire, run };
};

test('nothing shows until the trigger is held; then one beam from the nose to its reach, opening thin and warming wide', () => {
  const { beam, gun, ship, ribbon, glow, u, end, run } = made();
  beam.update(DT, gun, ship, NOSE);
  assert.ok(!ribbon.visible && !glow.visible);
  run(0.1, true);
  assert.ok(ribbon.visible && glow.visible);
  const cold = u.width.value;
  run(1, true);
  assert.ok(u.width.value > 1.8 * cold, `warm ${u.width.value} against cold ${cold}`);
  assert.equal(u.heat.value, 1);
  assert.ok(u.start.value.distanceTo(new Vector3(10, 0, -NOSE)) < 1e-6, 'from the nose');
  assert.ok(end().distanceTo(new Vector3(10, 0, -RANGE)) < 1e-6, 'to its full reach');
});

test("it ends where the last tick stopped, follows the ship's turn between ticks, and drains away once let go", () => {
  const { beam, gun, ship, ribbon, u, end, run } = made();
  run(1, true);
  beam.strike({ to: new Vector3(40, 0, -200), hit: true }, ship);
  beam.update(DT, gun, ship, NOSE);
  assert.ok(end().distanceTo(new Vector3(40, 0, -200)) < 0.5, `ends on the hit: ${end().toArray()}`);
  assert.equal(u.hit.value, 1);
  const long = end().distanceTo(ship.position);
  ship.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), 0.3);
  beam.update(DT, gun, ship, NOSE);
  assert.ok(Math.abs(end().distanceTo(ship.position) - long) < 1, 'the same length');
  assert.ok(end().distanceTo(new Vector3(40, 0, -200)) > 40, 'turned with the ship');
  run(gun.stats.warmDown / 2, false);
  assert.ok(ribbon.visible && u.fade.value > 0.3 && u.fade.value < 0.7, `fading: ${u.fade.value}`);
  run(gun.stats.warmDown, false);
  assert.ok(!ribbon.visible);
  beam.update(DT, null, ship, NOSE);
  assert.ok(!ribbon.visible, 'another gun shows none');
});

test('the HUD reads the warmth of the carbine alone', () => {
  const gun = createPrimary('beamcarbine', 1);
  stepPrimary(gun, true, gun.stats.warmUp / 2);
  assert.equal(warmthOf({ primary: gun }), 0.5);
  assert.equal(warmthOf({ primary: createPrimary('massdriver', 1) }), null);
});
