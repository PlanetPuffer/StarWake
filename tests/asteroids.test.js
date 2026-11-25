import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Matrix4, Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { createAsteroids, ROCK_LOOKS } from '../src/render/asteroids.js';
import { ROCK_MATERIALS } from '../src/gen/scene.js';
import { breakRock } from './simkit.js';

/** The instance drawn at `pos` with scale `radius` (instance matrices are 32-bit, hence the 1e-3), found by reading every matrix. */
function instanceAt(view, pos, radius) {
  const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3();
  for (const mesh of view.object.children) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(p, q, s);
      if (p.distanceTo(pos) < 1e-3 && Math.abs(s.x - radius) < 1e-3) return { mesh, slot: i };
    }
  }
  return null;
}

const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

test('every rock mesh has its colour buffer from the start, so the view compiles the shader the first rock draws with', () => {
  const view = createAsteroids(createSim({ seed: 1 }));
  assert.ok(view.object.children.length > 0);
  for (const mesh of view.object.children) assert.ok(mesh.instanceColor, 'a rock mesh gets its colour buffer (a new shader) on first draw');
});

test("a reused slot is drawn at the fragment's position and size", () => {
  const sim = createSim({ seed: 1 });
  sim.player.flight.position.set(0, 1500, 0);
  const view = createAsteroids(sim);
  view.update(0);
  let reused = null;
  for (let n = 0; n < 40 && !reused; n++) {
    const rock = sim.asteroids.find((a) => a.alive && a.radius > 5);
    const before = sim.asteroids.length;
    const pieces = breakRock(sim, rock).filter((e) => e.type === 'asteroidSpawn').map((e) => e.body);
    reused = pieces.find((b) => b.index < before) ?? null;
  }
  assert.ok(reused, 'no fragment reused a slot');
  view.update(1);
  assert.ok(instanceAt(view, reused.pos, reused.radius), 'the reused slot is not drawn at the fragment');
});

test('a damaged rock is drawn darker than a whole one, and leans to charcoal at zero hp', () => {
  const sim = createSim({ seed: 1 });
  const view = createAsteroids(sim);
  view.update(0);
  const rock = sim.asteroids.filter((a) => !a.satellite).reduce((a, b) => (b.radius > a.radius ? b : a)); // a derelict is drawn apart
  const at = instanceAt(view, rock.pos, rock.radius);
  assert.ok(at, 'rock not drawn');
  const whole = new Color(), half = new Color(), spent = new Color();
  at.mesh.getColorAt(at.slot, whole);
  rock.hp = rock.hpMax / 2;
  view.update(0);
  at.mesh.getColorAt(at.slot, half);
  rock.hp = 0;
  view.update(0);
  at.mesh.getColorAt(at.slot, spent);
  assert.ok(luminance(half) < luminance(whole) * 0.8, `half ${luminance(half)} vs whole ${luminance(whole)}`);
  const char = new Color(0x2a1d17);
  const expect = whole.clone().lerp(char, 0.65);
  for (const k of ['r', 'g', 'b']) assert.ok(Math.abs(spent[k] - expect[k]) < 1e-6, `${k}: ${spent[k]} vs ${expect[k]}`);
});

test('every rock material has a look', () => {
  for (const m of ROCK_MATERIALS) {
    assert.equal(ROCK_LOOKS[m].tints.length, 6, m);
    assert.ok(ROCK_LOOKS[m].roughness > 0 && ROCK_LOOKS[m].roughness <= 1, m);
    assert.ok(ROCK_LOOKS[m].metalness >= 0 && ROCK_LOOKS[m].metalness <= 1, m);
  }
});

test("a sector's rocks are drawn in its material", () => {
  const sim = createSim({ seed: 3, environment: 'ringed' });
  const view = createAsteroids(sim);
  const material = view.object.children[0].material;
  assert.equal(material.roughness, ROCK_LOOKS[sim.plan.material].roughness);
  assert.equal(material.metalness, ROCK_LOOKS[sim.plan.material].metalness);
  view.dispose();
});
