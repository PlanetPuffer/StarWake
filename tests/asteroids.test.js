import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { createAsteroids } from '../src/render/asteroids.js';
import { createRubble } from '../src/render/rubble.js';
import { STONES, takeStones } from '../src/render/stones.js';
import { ROCK_MATERIALS } from '../src/gen/scene.js';
import { breakRock } from './simkit.js';

/** The instance drawn at `pos` with scale `radius` (instance matrices are 32-bit, hence the 1e-3), found by reading every matrix. */
function instanceAt(view, pos, radius) {
  const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3();
  for (const mesh of rocksOf(view)) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(p, q, s);
      if (p.distanceTo(pos) < 1e-3 && Math.abs(s.x - radius) < 1e-3) return { mesh, slot: i };
    }
  }
  return null;
}

const bake = () => () => {}, camera = new PerspectiveCamera(); // no GPU here: the stones stay balls
const rocksOf = (view) => view.object.children.filter((o) => o.isInstancedMesh);

test('every rock mesh has its colour buffer from the start, so the view compiles the shader the first rock draws with', () => {
  const view = createAsteroids(createSim({ seed: 1 }), bake);
  assert.ok(rocksOf(view).length > 0);
  for (const mesh of rocksOf(view)) assert.ok(mesh.instanceColor, 'a rock mesh gets its colour buffer (a new shader) on first draw');
});

test("a reused slot is drawn at the fragment's position and size", () => {
  const sim = createSim({ seed: 1 });
  sim.player.flight.position.set(0, 1500, 0);
  const view = createAsteroids(sim, bake);
  view.update(0, camera);
  let reused = null;
  for (let n = 0; n < 40 && !reused; n++) {
    const rock = sim.asteroids.find((a) => a.alive && a.radius > 5);
    const before = sim.asteroids.length;
    const pieces = breakRock(sim, rock).filter((e) => e.type === 'asteroidSpawn').map((e) => e.body);
    reused = pieces.find((b) => b.index < before) ?? null;
  }
  assert.ok(reused, 'no fragment reused a slot');
  view.update(1, camera);
  assert.ok(instanceAt(view, reused.pos, reused.radius), 'the reused slot is not drawn at the fragment');
});

test('a rock is told how worn it is, 0 whole to 1 spent, for its stone to shed its crust by', () => {
  const sim = createSim({ seed: 1 }), view = createAsteroids(sim, bake);
  const rock = sim.asteroids.filter((a) => !a.satellite).reduce((a, b) => (b.radius > a.radius ? b : a)); // a derelict is drawn apart
  for (const left of [1, 0.5, 0]) {
    rock.hp = rock.hpMax * left;
    view.update(0, camera);
    const at = instanceAt(view, rock.pos, rock.radius);
    assert.ok(at, 'rock not drawn');
    assert.ok(Math.abs(at.mesh.instanceColor.getY(at.slot) - (1 - left)) < 1e-6);
  }
});

test('a rock near the camera is drawn fine, one far off plain', () => {
  const sim = createSim({ seed: 1 }), view = createAsteroids(sim, bake), rock = sim.asteroids.find((a) => a.satellite === null);
  const triangles = (away) => {
    const eye = new PerspectiveCamera();
    eye.position.copy(rock.pos).add(new Vector3(away, 0, 0));
    view.update(0, eye);
    return instanceAt(view, rock.pos, rock.radius).mesh.geometry.index.count / 3;
  };
  assert.ok(triangles(rock.radius * 3) > triangles(rock.radius * 40) * 4);
});

test("a stuff's stones are made once: every field of it draws the same ones", () => {
  for (const stuff of ROCK_MATERIALS) {
    const one = takeStones(stuff), two = takeStones(stuff);
    assert.equal(one.stones.length, STONES);
    one.stones.forEach((s, i) => assert.equal(s, two.stones[i]));
    one.release();
    two.release();
  }
});

test("a rock that breaks throws pieces out from where it was, though a piece of it has taken its slot", () => {
  const sim = createSim({ seed: 1 });
  sim.player.flight.position.set(0, 1500, 0);
  const view = createAsteroids(sim, bake), rubble = view.object.getObjectByName('rubble');
  view.update(3, camera);
  const rock = sim.asteroids.find((a) => a.alive && a.satellite === null && a.radius > 9), was = rock.pos.clone();
  breakRock(sim, rock);
  view.update(4, camera);
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '' };
  rubble.material.onBeforeCompile(shader);
  const { data, width } = shader.uniforms.uRocks.value.image, at = (i) => data.slice(i * 4, i * 4 + 4), broke = (i) => data[(width + i) * 4];
  const thrown = Array.from({ length: width }, (_, i) => i).filter((i) => broke(i) === 4);
  assert.equal(thrown.length, 2, 'the cloud it had, drifting apart, and the pieces it throws');
  for (const i of thrown) {
    assert.ok(new Vector3(...at(i)).distanceTo(was) < 1e-3);
    assert.ok(Math.abs(at(i)[3] - rock.radius) < 1e-4);
  }
});

test('rubble keeps clear of its own rock, and no field is without the pieces a burst needs', () => {
  const sim = createSim({ seed: 1 }), { object, rocks, dispose } = createRubble(sim), at = object.geometry.attributes.aAt, of = object.geometry.attributes.aRock;
  const clouds = sim.asteroids.filter((a) => a.satellite === null && a.radius > 9).length;
  let thrown = 0;
  for (let i = 0; i < at.count; i++) {
    if (of.getX(i) >= clouds) { thrown++; continue; }
    assert.ok(Math.hypot(at.getX(i), at.getY(i), at.getZ(i)) >= 1.0999, 'a piece inside its rock');
  }
  assert.ok(thrown > 0 && rocks.image.width > clouds);
  dispose();
});

test('rubble is little, close by its rock and unevenly shared', () => {
  const sim = createSim({ seed: 1 }), { object, dispose } = createRubble(sim), at = object.geometry.attributes.aAt, of = object.geometry.attributes.aRock;
  const great = sim.asteroids.filter((a) => a.satellite === null && a.radius > 9), each = great.map(() => []);
  for (let i = 0; i < at.count; i++) if (of.getX(i) < great.length) each[of.getX(i)].push({ reach: Math.hypot(at.getX(i), at.getY(i), at.getZ(i)), size: at.getW(i) });
  great.forEach((a, i) => assert.ok(each[i].length <= Math.min(32, 6 + a.radius), `${each[i].length} pieces about a rock of ${a.radius.toFixed(0)}`));
  const all = each.flat(), sizes = all.map((p) => p.size).sort((a, b) => a - b);
  assert.ok(all.every((p) => p.reach < 2), 'none strays far');
  assert.ok(sizes[Math.floor(sizes.length * 0.95)] > 3 * sizes[Math.floor(sizes.length * 0.2)], 'of many sizes');
  assert.ok(new Set(each.map((list, i) => Math.round((list.length / great[i].radius) * 4))).size > 2, 'some rocks shed more than others');
  dispose();
});

test("a rock that is dragged takes its rubble with it, and nothing is sent to the GPU for one that is not", () => {
  const sim = createSim({ seed: 1 }), rubble = createRubble(sim), rock = sim.asteroids.find((a) => a.satellite === null && a.radius > 9);
  rubble.update(1);
  const sent = rubble.rocks.version;
  rubble.update(2);
  assert.equal(rubble.rocks.version, sent);
  rock.pos.x += 100;
  rubble.update(3);
  assert.ok(Math.abs(rubble.rocks.image.data[0] - rock.pos.x) < 1e-3);
  assert.ok(rubble.rocks.version > sent);
  rubble.dispose();
});
