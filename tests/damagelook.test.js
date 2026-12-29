// A ship's damage as drawn (src/render/damagelook.js): its state by hull share, the wounds it burns from, and the
// smoke, flame, sparks, pops and loose panels they lay, all within the effects' pools.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { createEffects } from '../src/render/effects.js';
import { BURNING_AT, CRITICAL_AT, SMOKING_AT, createDamageLook, damageState, woundPoints } from '../src/render/damagelook.js';
import { createRng } from '../src/core/rng.js';
import { planBuilt } from './shipkit.js';
import { pickPalette } from '../src/gen/palettes.js';

const camera = new PerspectiveCamera(70, 1.5, 0.5, 2000);

test('the damage state follows the hull share, each threshold inclusive', () => {
  assert.deepEqual([SMOKING_AT, BURNING_AT, CRITICAL_AT], [0.5, 0.25, 0.1]);
  const shares = [1, 0.51, 0.5, 0.26, 0.25, 0.11, 0.1, 0.03, 0];
  assert.deepEqual(shares.map(damageState), [0, 0, 1, 1, 2, 2, 3, 3, 3]);
  assert.equal(damageState(NaN), 0, 'a share that is not a number reads intact');
});

test("a ship's wounds are its own: the same every time, on its hull, as many as asked", () => {
  const plan = planBuilt(createRng(3), 'gunboat');
  const a = woundPoints(plan, 7, 6), b = woundPoints(plan, 7, 6);
  assert.equal(a.length, 6);
  a.forEach((p, k) => assert.ok(p.equals(b[k]), `wound ${k} moved`));
  for (const p of a) assert.ok(p.length() <= plan.radius, `a wound at ${p.length()} is off a hull of radius ${plan.radius}`);
  const other = woundPoints(plan, 8, 6);
  assert.ok(other.some((p, k) => !p.equals(a[k])), 'another ship of the same plan burns from the same places');
});

test('a ship that has stopped for good burns out: nothing more breaks off it, its fires are dead within a second and its smoke gone within two and a half', () => {
  const fx = createEffects(new Group()), look = createDamageLook(fx), e = entryOf('frigate', 0.04), left = [];
  const steps = (seconds) => { for (let k = 0; k < seconds * 60; k++) { look.update(e, 1 / 60); fx.update(1 / 60, 800, camera); } };
  steps(2);
  assert.ok(fx.liveSmoke > 0 && fx.liveParticles > 0 && fx.livePanels > 0);
  const loose = fx.livePanels;
  e.ship.stopped = true;
  for (const seconds of [0.5, 1, 1]) { steps(seconds); left.push([fx.liveSmoke, fx.liveParticles]); assert.ok(fx.livePanels <= loose, 'a panel more'); }
  assert.deepEqual([left[1][1] < 0.1 * left[0][1] + 1, left[2]], [true, [0, 0]], JSON.stringify(left));
});

test('the panel pool never holds more than its bound, and every panel burns out', () => {
  const fx = createEffects(new Group());
  const p = new Vector3();
  for (let i = 0; i < 500; i++) fx.panel(p, new Vector3(1, 2, 3), 0x8899aa, 1);
  assert.equal(fx.livePanels, 48);
  for (let i = 0; i < 400; i++) fx.update(1 / 60, 800, camera);
  assert.equal(fx.livePanels, 0);
});

/** A ship of `role` at `share` of its hull, as the actors hold it: the ship and the mesh it is drawn as. */
function entryOf(role, share, { id = 1, seed = 1, palette = pickPalette(createRng(1), 'raider', role) } = {}) {
  const plan = planBuilt(createRng(seed), role);
  const ship = { id, role, plan, palette, radius: plan.radius, alive: true, arrival: 0, hidden: false, dmg: { hull: share * 100, hullMax: 100 } };
  return { ship, mesh: new Object3D() };
}

/** `seconds` of the look on `entries`, in steps of `dt`, the effects aging with it. */
function play(fx, look, entries, seconds, dt = 1 / 60) {
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    for (const e of entries) look.update(e, dt);
    fx.update(dt, 800, camera);
  }
}

test('an intact ship lays nothing; a smoking one only smoke; a burning one fire too; a critical one sheds panels', () => {
  const at = (share) => {
    const fx = createEffects(new Group()), look = createDamageLook(fx);
    let smoke = 0, light = 0, panels = 0;
    const e = entryOf('frigate', share);
    for (let k = 0; k < 240; k++) {
      look.update(e, 1 / 60);
      smoke = Math.max(smoke, fx.liveSmoke);
      light = Math.max(light, fx.liveParticles);
      panels = Math.max(panels, fx.livePanels);
      fx.update(1 / 60, 800, camera);
    }
    return { smoke, light, panels };
  };
  assert.deepEqual(at(0.6), { smoke: 0, light: 0, panels: 0 });
  const smoking = at(0.5);
  assert.ok(smoking.smoke > 0 && smoking.light === 0 && smoking.panels === 0, JSON.stringify(smoking));
  const burning = at(0.2);
  assert.ok(burning.smoke > smoking.smoke && burning.light > 0 && burning.panels === 0, JSON.stringify(burning));
  const critical = at(0.05);
  assert.ok(critical.smoke > burning.smoke && critical.light > burning.light && critical.panels > 0, JSON.stringify(critical));
});

test('the smoke is laid by time, not by frame: ten short frames lay what one long one does', () => {
  const lay = (dt, frames) => {
    const fx = createEffects(new Group()), look = createDamageLook(fx), e = entryOf('frigate', 0.4);
    for (let k = 0; k < frames; k++) look.update(e, dt);
    return fx.liveSmoke;
  };
  assert.ok(Math.abs(lay(0.01, 100) - lay(0.1, 10)) <= 1, 'more than a rounding apart');
  assert.ok(lay(0.1, 10) > 0);
});

test('a hidden, cloaked, arriving or hull-less ship shows no damage', () => {
  const fx = createEffects(new Group()), look = createDamageLook(fx);
  const hidden = entryOf('dart', 0.05, { id: 1 });
  hidden.ship.hidden = true;
  const cloaked = entryOf('dart', 0.05, { id: 2 });
  cloaked.ship.cloaked = true;
  const arriving = entryOf('dart', 0.05, { id: 3 });
  arriving.ship.arrival = 0.5;
  const bare = entryOf('dart', 0.05, { id: 4 });
  bare.ship.dmg = null;
  play(fx, look, [hidden, cloaked, arriving, bare], 2);
  assert.equal(fx.liveSmoke + fx.liveParticles + fx.livePanels, 0);
});

test('forty burning bosses never overflow a pool, and leave room for the fight', () => {
  const fx = createEffects(new Group()), look = createDamageLook(fx);
  const bosses = Array.from({ length: 40 }, (_, i) => entryOf('dreadnought', 0.05, { id: i, seed: i + 1 }));
  for (let k = 0; k < 600; k++) {
    for (const e of bosses) look.update(e, 1 / 60);
    assert.ok(fx.liveSmoke <= 1500 * 0.7 + 50 && fx.liveParticles <= 3000 * 0.7 + 200 && fx.livePanels <= 48, `frame ${k}: ${fx.liveSmoke} ${fx.liveParticles} ${fx.livePanels}`);
    fx.update(1 / 60, 800, camera);
  }
});

test("a boss's phase mark sheds a ring of its armour", () => {
  const fx = createEffects(new Group()), look = createDamageLook(fx);
  const boss = entryOf('dreadnought', 0.6);
  look.shed(boss);
  assert.equal(fx.livePanels, 8);
  assert.ok(fx.liveParticles > 0, 'no sparks where the panels tore away');
});

test('a moving ship lays its smoke closer, so its trail holds together, up to a cap', () => {
  const lay = (speed) => {
    const fx = createEffects(new Group()), look = createDamageLook(fx), e = entryOf('frigate', 0.4);
    for (let k = 0; k < 60; k++) {
      e.mesh.position.x += speed / 60;
      look.update(e, 1 / 60);
    }
    return fx.liveSmoke;
  };
  const still = lay(0), cruising = lay(60), racing = lay(5000);
  assert.ok(cruising > still * 1.5, `cruising ${cruising} vs still ${still}`);
  assert.ok(racing <= 41, `a racing ship lays ${racing} puffs a second`);
});

test('a boss still arriving, hidden or gone sheds nothing at a phase mark (the show stages a boss straight into a phase)', () => {
  const fx = createEffects(new Group()), look = createDamageLook(fx);
  const arriving = entryOf('dreadnought', 0.6, { id: 1 });
  arriving.ship.arrival = 0.8;
  const hidden = entryOf('dreadnought', 0.6, { id: 2 });
  hidden.ship.hidden = true;
  const gone = entryOf('dreadnought', 0.6, { id: 3 });
  gone.ship.alive = false;
  for (const e of [arriving, hidden, gone]) look.shed(e);
  assert.equal(fx.livePanels + fx.liveParticles + fx.liveSmoke, 0);
});

test("a creature boss's phase mark bleeds ichor: no panels, no sparks", () => {
  const fx = createEffects(new Group()), look = createDamageLook(fx);
  const beast = entryOf('jelly', 0.6, { palette: pickPalette(createRng(1), 'creature', 'jelly') });
  look.shed(beast);
  assert.equal(fx.livePanels, 0);
  assert.equal(fx.liveParticles, 0, 'a creature sparks like a machine');
  assert.ok(fx.liveSmoke > 0, 'no ichor where it tore');
});

test('the panels upload nothing while none is out', () => {
  const scene = new Group(), fx2 = createEffects(scene);
  let mesh = null;
  scene.traverse((o) => { if (o.name === 'panels') mesh = o; });
  const before = mesh.instanceMatrix.version;
  for (let i = 0; i < 10; i++) fx2.update(1 / 60, 800, camera);
  assert.equal(mesh.instanceMatrix.version, before, 'an empty pool uploads every frame');
  fx2.panel(new Vector3(), new Vector3(), 0xffffff, 1);
  fx2.update(1 / 60, 800, camera);
  assert.ok(mesh.instanceMatrix.version > before, 'a live panel is not drawn');
  fx2.dispose();
});
