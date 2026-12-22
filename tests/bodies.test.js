import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Mesh, RingGeometry, Vector3, WebGLCoordinateSystem } from 'three';
import { STAR_COLORS } from '../src/gen/scene.js';
import { starLight, createPlanet } from '../src/render/bodies.js';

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
  const { object: group } = createPlanet(planet, [0, 0, 3000]);
  const meshes = group.children.filter((c) => c instanceof Mesh);
  const ring = meshes.find((m) => m.geometry instanceof RingGeometry);
  const surface = meshes[0];
  assert.ok(new Vector3(0, 0, 1).applyQuaternion(ring.quaternion).dot(axis) > 0.9999, 'rings off the axis');
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(surface.quaternion).dot(axis) > 0.9999, 'bands off the axis');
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
