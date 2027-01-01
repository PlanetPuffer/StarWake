// The seismic charge drawn (src/render/seismicring.js): its edge where the sim's harm is, its drum and its lamps, and nothing left of it after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { SEISMIC, createCharge, stepCharge } from '../src/sim/seismic.js';
import { BLOOM_THRESHOLD } from '../src/render/highframe.js';
import { DIMMEST, SIDES, blinks, createSeismicRings } from '../src/render/seismicring.js';
import { madeBy } from './madekit.js';
import { DT } from './simkit.js';

test('the edge is drawn within 1 of where it harms, in its plane, all the way out', () => {
  const root = new Group(), rings = createSeismicRings(root), charge = createCharge({ id: 1 }), up = new Vector3(0.3, 0.9, -0.2).normalize(), { edge, body } = rings.pool[0];
  Object.assign(charge, { phase: 'ring' }); charge.up.copy(up); charge.at.set(40, -7, 12);
  const who = { id: 2, flight: { position: new Vector3() } }, out = new Vector3(1, 0, 0).cross(up).normalize();
  let harmed = null;
  const io = { ships: (each) => each(who), rocks() {}, breaks() {}, size: () => 0.01, hurt: (w, amount, at) => { harmed = at.clone(); } };
  for (const far of [20, 100, 250, 400]) {
    charge.met.clear(); harmed = null;
    who.flight.position.copy(charge.at).addScaledVector(out, far);
    while (!harmed) stepCharge(charge, DT, io);
    rings.begin(); rings.add(charge, 0); rings.end(); edge.updateMatrixWorld(true);
    const r = edge.material.uniforms.uR.value, sag = r * (1 - Math.cos(Math.PI / SIDES)), local = edge.worldToLocal(harmed.clone());
    assert.ok(edge.visible && !body.visible);
    assert.ok(Math.abs(local.y) < 0.01 && Math.abs(Math.hypot(local.x, local.z) - r) + sag < 1 + SEISMIC.speed * DT, `${far}: harm at ${Math.hypot(local.x, local.z)}, drawn at ${r}`);
    assert.ok(Math.abs(r - charge.r) + sag < 1);
  }
});
test('a drum whose lamps blink faster, dark in the silence, and nothing once it is over or cleared away', () => {
  const root = new Group(), rings = createSeismicRings(root), charge = createCharge({ id: 1 }), { edge, body } = rings.pool[0], lamp = body.material.uniforms.uLamp;
  const draw = (phase, t) => { Object.assign(charge, { phase, t }); rings.begin(); rings.add(charge, 0); rings.end(); return [body.visible, edge.visible]; };
  assert.deepEqual(draw('roll', SEISMIC.fuse), [true, false]);
  assert.equal(lamp.value, 1);
  const turns = (from, to) => { let n = 0; for (let a = from; a < to; a += 0.005) if (blinks(a) !== blinks(a + 0.005)) n++; return n; };
  assert.ok(turns(0.75, 1.5) > 1.8 * turns(0, 0.75));
  assert.deepEqual(draw('hush', 0.1), [true, true]);
  assert.equal(lamp.value, 0);
  assert.equal(edge.material.uniforms.uLight.value, 0);
  assert.deepEqual(draw(null, 0), [false, false]);
  rings.dispose();
  assert.equal(root.children.length, 0);
});
/** The least width a shader of `mesh` gives on the screen: the number beside its clip depth. */
const least = (mesh) => Number(/max\([^,]+, ([\d.]+) \* -p\.z/.exec(mesh.material.vertexShader)[1]);
test('the edge is never drawn thinner than 4 pixels of 720 lines, and its light is shared out over them', () => {
  const { edge } = createSeismicRings(new Group()).pool[0];
  assert.ok(2 * least(edge) * 360 >= 4, `${2 * least(edge) * 360} pixels`);
  assert.match(edge.material.vertexShader, /vShare = wide \/ drawn/);
  assert.match(edge.material.fragmentShader, /max\(uLight \* vShare/);
});
test('its glow never dashes: at its dimmest the edge passes the bloom\'s threshold wherever it falls on the pixels', () => {
  const half = least(createSeismicRings(new Group()).pool[0].edge) * 360, orange = [0.87, 0.19, 0.01], pale = [1, 0.82, 0.62], weigh = [0.2126, 0.7152, 0.0722];
  for (let off = 0; off <= 1; off += 0.1) { // (the bloom reads two pixels at a time: `off`, from the middle of the nearest two to the line's)
    let light = 0;
    for (let i = 0; i < 40; i++) {
      const soft = 1 - Math.min(1, Math.abs((off - 1 + (i + 0.5) / 20) / half)) ** 4;
      for (const c of [0, 1, 2]) light += weigh[c] * (orange[c] + (pale[c] - orange[c]) * soft) * 2 * soft * DIMMEST / 40;
    }
    assert.ok(light > BLOOM_THRESHOLD + 0.03, `${light.toFixed(2)} at ${off.toFixed(1)}`);
  }
});
test('no number a sliver of it reads from beyond its own ends is used: they made its light a block of colour', () => {
  const shader = createSeismicRings(new Group()).pool[0].edge.material.fragmentShader;
  assert.match(shader, /in_ = clamp\(vIn, -1\.0, 1\.0\)/);
  assert.equal(shader.split('vIn').length, 3, 'its name and the clamp, no more');
});
test('the lamps are seen at any distance: their glow goes out with them, and never under 14 pixels of 720 lines', () => {
  const rings = createSeismicRings(new Group()), charge = createCharge({ id: 1 }), { shine, body } = rings.pool[0];
  const lit = (phase, t) => { Object.assign(charge, { phase, t }); rings.begin(); rings.add(charge, 0); rings.end(); return shine.visible; };
  assert.equal(shine.parent, body);
  assert.ok(2 * least(shine) * 360 >= 14);
  for (let t = SEISMIC.fuse; t > 0; t -= 0.01) assert.equal(lit('roll', t), blinks(SEISMIC.fuse - t));
  assert.equal(lit('hush', 0.2), false);
});
test('the dark line opens all through the silence, and is no more once the ring is out', () => {
  const rings = createSeismicRings(new Group()), charge = createCharge({ id: 1 }), { uSlit } = rings.pool[0].edge.material.uniforms;
  const wide = (phase, t) => { Object.assign(charge, { phase, t }); rings.begin(); rings.add(charge, 0); rings.end(); return uSlit.value; };
  const seen = [0.34, 0.2, 0.05].map((t) => wide('hush', t));
  assert.ok(seen[0] > 0 && seen[1] > 2 * seen[0] && seen[2] > seen[1]);
  assert.equal(wide('ring', 0), 0);
});
test('drawing a drum, its silence or its ring allocates next to nothing', () => {
  const rings = createSeismicRings(new Group());
  const charge = { phase: 'roll', t: 0, r: 0, at: new Vector3(0, 0, -150), up: new Vector3(0.1, 1, 0.2).normalize() };
  for (const phase of ['roll', 'hush', 'ring']) {
    charge.phase = phase;
    const draw = (i) => {
      const part = (i % 200) / 200;
      charge.t = phase === 'roll' ? SEISMIC.fuse * part : SEISMIC.hush * part;
      charge.r = phase === 'ring' ? SEISMIC.reach * part : 0;
      rings.begin(); rings.add(charge, i * DT); rings.end();
    };
    const made = madeBy(draw);
    assert.ok(made < 0.5, `${phase}: ${made} made a frame`);
  }
});
