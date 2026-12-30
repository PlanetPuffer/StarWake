import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Mesh, PerspectiveCamera, RingGeometry, Vector3, WebGLCoordinateSystem } from 'three';
import { STAR_COLORS } from '../src/gen/scene.js';
import { starLight, createPlanet } from '../src/render/bodies.js';
import { createRings } from '../src/render/rings.js';

const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

test('every star colour gives off the same light, keeping its hue', () => {
  const reference = luminance(new Color(0xffa552));
  for (const hex of STAR_COLORS) {
    const raw = new Color(hex), lit = starLight(hex);
    assert.ok(Math.abs(luminance(lit) / reference - 1) < 0.01, `${hex.toString(16)}: ${luminance(lit)} vs ${reference}`);
    const k = lit.r / raw.r;
    assert.ok(Math.abs(lit.g - raw.g * k) < 1e-9 && Math.abs(lit.b - raw.b * k) < 1e-9, `${hex.toString(16)} changed hue`);
  }
});

test("a planet's surface and rings turn to its axis", () => {
  const axis = new Vector3(0.3, 1, 0.2).normalize();
  const planet = { type: 'gas', radius: 500, pos: [2000, 0, 0], colors: [0xd9a066, 0xa8623a, 0xf2d6a2], rings: true, axis: axis.toArray() };
  const { object: group, colors } = createPlanet(planet, [0, 0, 3000]), surface = group.children.find((c) => c instanceof Mesh);
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(surface.quaternion).dot(axis) > 0.9999, 'bands off the axis');
  const rings = createRings(planet, colors, [0, 0, 3000], 0xffffff), sheet = rings.object.children.find((m) => m.geometry instanceof RingGeometry);
  assert.ok(new Vector3(0, 0, 1).applyQuaternion(sheet.quaternion).dot(axis) > 0.9999, 'rings off the axis');
  assert.deepEqual(sheet.position.toArray(), planet.pos);
});

test('the rocks of the rings are drawn only from by the rings, and once as the sector is made ready', () => {
  const planet = { type: 'gas', radius: 500, pos: [2000, 0, 0], colors: [1, 2, 3], rings: true, axis: [0, 1, 0] };
  const rings = createRings(planet, [new Color(1), new Color(2)], [0, 0, 3000], 0xffffff), rocks = rings.object.children.find((m) => m.geometry.isInstancedBufferGeometry);
  const seen = (x, y) => { const c = new PerspectiveCamera(); c.position.set(x, y, 0); rings.update(1, c, new Vector3()); return rocks.visible; };
  assert.equal(seen(0, 0), true, 'its program is not there when you come to them');
  assert.equal(seen(0, 0), false, 'drawn from the field');
  assert.equal(seen(2000 - 500 * 1.8, 60), true);
  assert.equal(seen(2000 - 500 * 1.8, 900), false, 'drawn from high over them');
});

test("a planet's baked noise and the noise drawn over it come from one list, for its own type and seed", () => {
  const planet = { type: 'lava', radius: 420, pos: [2000, 0, 0], colors: [0xd9a066, 0xa8623a, 0xf2d6a2], rings: false, axis: [0, 1, 0] };
  const { object, bake } = createPlanet(planet, [0, 0, 3000]);
  const draws = [];
  let target = null;
  bake({
    xr: { enabled: false }, coordinateSystem: WebGLCoordinateSystem, getRenderTarget: () => null, getActiveCubeFace: () => 0, getActiveMipmapLevel: () => 0,
    setRenderTarget(t) { target = t; }, render(what) { draws.push({ target, material: what.material }); },
  });
  const drawn = object.children[0].material, baked = draws[0].material;
  assert.equal(drawn.uniforms.uBroad.value, draws[0].target.texture, 'the planet does not read its own map');
  assert.deepEqual([baked.uniforms.uType.value, baked.uniforms.uSeed.value], [drawn.uniforms.uType.value, drawn.uniforms.uSeed.value]);
  const list = (fs) => fs.slice(fs.indexOf('uniform int uType;'), fs.indexOf('void main'));
  assert.equal(list(baked.fragmentShader), list(drawn.fragmentShader));
  assert.ok(baked.fragmentShader.includes('#define PLANET_BAKE') && !drawn.fragmentShader.includes('#define PLANET_BAKE'));
  // Every FIELD bakes at least one octave and never more than it has: baking none would leave its cost, more would add noise.
  const fields = [...list(drawn.fragmentShader).matchAll(/FIELD\(\w, .*, (\d), (\d)\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(fields.length >= 11, `${fields.length} fields`);
  for (const [count, part] of fields) assert.ok(part >= 1 && part <= count, `${part} of ${count} octaves baked`);
  assert.ok(!drawn.fragmentShader.slice(drawn.fragmentShader.indexOf('void main')).includes('fbm('), 'the surface works out a whole fbm again');
});
