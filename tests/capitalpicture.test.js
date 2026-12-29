// Your capital ship as the hangar's Capital tab draws it (src/render/capitalview.js; the capital tab's design, §8): the
// whole ship in view with each part's place on it, what is broken gone and burning on the side seen, a fix worked on and
// its fire out, and nothing left once it is disposed. Node has no WebGL, so the scene is checked, not a picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { VIEWS, createCapitalView } = await import('../src/render/capitalview.js');
const { createPreview } = await import('../src/render/preview.js');
const { CAPITAL_PLANS } = await import('../src/gen/capitalplan.js');
const { CAPITAL_PARTS } = await import('../src/sim/capitalparts.js');
const { partOf } = await import('../src/sim/capitalstate.js');
const { hullGap, hullOf } = await import('../src/sim/boss.js');

const NAVY = ['meridian', 'bastion'];
const [W, H] = [1180, 520];
/** How many of `design`'s working parts of each kind its view draws now. */
function standing(view) {
  let n = 0;
  view.model.traverse((o) => { if (o.userData.setEngines && o.visible) n++; });
  return n;
}
const partsOf = (design, kinds) => CAPITAL_PLANS[design].partMounts.filter((m) => kinds.includes(partOf({ role: m.kind }))).length;
const fires = (view) => {
  const { uBreach } = view.model.children.find((o) => o.userData.uniforms).userData.uniforms;
  return uBreach.value.filter((b) => b.w > 0);
};
const run = (view, seconds, w = W, h = H) => { for (let i = 0; i < seconds * 10; i++) view.frame(0.1, w, h); };

test('the whole ship is in view, on a wide pane and a phone, its nose to the left, and each part has a place on its hull', () => {
  for (const design of NAVY) {
    const view = createCapitalView({ design, broken: [] });
    for (const [w, h] of [[W, H], [390, 300], [700, 180]]) {
      view.frame(0, w, h);
      view.camera.updateMatrixWorld();
      const hull = hullOf(CAPITAL_PLANS[design]), seen = (x, y, z) => new THREE.Vector3(x, y, z).project(view.camera);
      for (const z of [hull.min.z, hull.max.z]) assert.ok(Math.abs(seen(0, 0, z).x) < 1 && Math.abs(seen(0, 0, z).y) < 1, `${design} at ${w}x${h}: its end is out of view`);
      assert.ok(seen(0, 0, hull.min.z).x < seen(0, 0, hull.max.z).x, 'its nose is on the right');
    }
    const ship = { hull: hullOf(CAPITAL_PLANS[design]), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
    assert.deepEqual(Object.keys(VIEWS[design].at), [...CAPITAL_PARTS]);
    for (const [id, at] of Object.entries(VIEWS[design].at)) assert.ok(hullGap(ship, new THREE.Vector3(...at)) < 40, `${design}: the ${id}' place is off the ship`);
    for (const [pos] of Object.values(VIEWS[design].fires).flat().filter(Array.isArray)) assert.ok(Math.abs(hullGap(ship, new THREE.Vector3(...pos))) < 12, `${design}: a fire at ${pos} is off its hull, ${hullGap(ship, new THREE.Vector3(...pos))}`);
    view.dispose();
  }
});

test('whole, every part stands and nothing burns; broken, its parts are gone and it burns, each broken part before one burns twice', () => {
  for (const design of NAVY) {
    const all = partsOf(design, CAPITAL_PARTS);
    const whole = createCapitalView({ design, broken: [] });
    run(whole, 1);
    assert.deepEqual([standing(whole), fires(whole).length], [all, 0], design);
    whole.dispose();
    for (const broken of [...CAPITAL_PARTS.map((id) => [id]), ['bays', 'defences'], [...CAPITAL_PARTS]]) {
      const view = createCapitalView({ design, broken });
      run(view, 0.1);
      assert.equal(standing(view), all - partsOf(design, broken), `${design} with ${broken} broken`);
      assert.ok(fires(view).length >= broken.length && fires(view).length <= 5, `${design} with ${broken} broken burns in ${fires(view).length} places`);
      assert.ok(fires(view).every((b) => b.w === 1), 'it opens with its fires caught');
      view.dispose();
    }
  }
});

test('its tug and its drones are seen once bought, near the ship and clear of what else is out, and not while their part is broken', () => {
  const counts = (design, levels, broken = []) => {
    const view = createCapitalView({ design, broken, levels });
    run(view, 0.1);
    const out = (kind) => view.model.children.filter((o) => o.name.endsWith(` ${kind}`)), seen = [out('tug'), out('drone')];
    for (const craft of seen.flat()) for (const o of [...out('plate'), ...out('platform')]) assert.ok(o.position.distanceTo(craft.position) > 90, `${design}: ${craft.name} is by ${o.name}`);
    view.dispose();
    return seen.map((list) => list.length);
  };
  for (const design of NAVY) {
    assert.deepEqual(counts(design, { decks: 2, engines: 2 }), [0, 0], design);
    assert.deepEqual(counts(design, { decks: 3, defences: 3 }), [1, 0]);
    assert.deepEqual(counts(design, { engines: 3 }), [0, 3]);
    assert.deepEqual(counts(design, { decks: 3, engines: 3 }, ['decks', 'engines']), [0, 0]);
    const ship = { hull: hullOf(CAPITAL_PLANS[design]), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
    const { tug, drones } = VIEWS[design].crew;
    assert.ok(hullGap(ship, new THREE.Vector3(...tug)) > 25, `${design}: its tug is in its hull`);
    for (const at of drones) assert.ok(Math.abs(hullGap(ship, new THREE.Vector3(...at))) < 3, `${design}: a drone at ${at} stands off its hull by ${hullGap(ship, new THREE.Vector3(...at)).toFixed(1)}`);
  }
});

test('a part fixed stands again, its fire damped while its crew is at it, then out; the rest burn on', () => {
  const view = createCapitalView({ design: 'meridian', broken: ['bays', 'defences'] });
  run(view, 0.1);
  assert.equal(view.mend(['defences']), true);
  run(view, 1);
  assert.equal(standing(view), partsOf('meridian', ['bays', 'engines']), 'its bays are back');
  assert.ok(fires(view).some((b) => b.w > 0 && b.w < 1), 'no fire is damped');
  run(view, 5);
  assert.ok(fires(view).length > 0 && fires(view).every((b) => b.w === 1), 'only the defences burn');
  assert.equal(view.mend([]), true);
  run(view, 6);
  assert.deepEqual([standing(view), fires(view).length], [partsOf('meridian', CAPITAL_PARTS), 0]);
  assert.equal(view.mend(['decks']), false, 'a part newly broken is another view');
  view.dispose();
});

test('improved in every part it is still wholly in view, on a wide pane and a phone; an improvement of a broken part is dark until its fix is done', async () => {
  const { lookOf } = await import('../src/render/capitallook.js');
  const levels = { bays: 2, defences: 2, engines: 2, decks: 2 };
  for (const design of NAVY) {
    const view = createCapitalView({ design, broken: [], levels }), { hull } = lookOf(design, levels);
    for (const [w, h] of [[W, H], [390, 300], [700, 180]]) {
      view.frame(0, w, h);
      view.camera.updateMatrixWorld();
      for (const at of hull.map((p) => p.at)) {
        const p = new THREE.Vector3(...at).project(view.camera);
        assert.ok(Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.97, `${design} at ${w}x${h}: ${at} is at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`);
      }
    }
    view.dispose();
  }
  const view = createCapitalView({ design: 'meridian', broken: ['engines', 'decks'], levels });
  /** Which parts' improvements are unlit: their lights a twentieth of what they are lit. */
  const dark = () => {
    const { added, lit } = view.model.children.find((o) => o.userData.uniforms).userData, { array } = lit.geometry.attributes.color;
    return [...new Set(added.filter(({ start, own }) => own.every((v, i) => array[start + i] <= 0.06 * v)).map((a) => a.of))];
  };
  run(view, 0.1);
  assert.deepEqual(dark(), ['engines', 'decks']);
  view.mend(['decks']);
  run(view, 1);
  assert.deepEqual(dark(), ['engines', 'decks'], 'its crew is still at it');
  run(view, 5);
  assert.deepEqual(dark(), ['decks']);
  view.dispose();
});

test("the Hive-ark's broken sacs, bladders and gut burn on the side seen, and what is healed goes out", () => {
  const view = createCapitalView({ design: 'hiveark', broken: ['sacs', 'bladders', 'gut'], levels: { sacs: 2, bladders: 1, gut: 2 } });
  run(view, 0.2);
  assert.ok(fires(view).length >= 3, `${fires(view).length} fires`);
  assert.equal(view.mend(['gut']), true);
  run(view, 2);
  const { uCrew } = view.model.children.find((o) => o.userData.uniforms).userData.uniforms;
  assert.ok(uCrew.value.every((c) => c.w === 0), 'it heals: no crew welds at it');
  run(view, 6);
  assert.ok(fires(view).length > 0 && fires(view).length <= 2, `${fires(view).length} still burn`);
  view.dispose();
});

test("the Hive-ark is drawn too, whole; a view disposed of leaves nothing held", () => {
  const view = createCapitalView({ design: 'hiveark', broken: [] });
  run(view, 0.2);
  assert.equal(fires(view).length, 0);
  const held = new Set();
  view.model.traverse((o) => { if (o.isMesh || o.isPoints) held.add(o.geometry); });
  for (const g of held) g.addEventListener('dispose', () => held.delete(g));
  view.dispose();
  assert.equal(held.size, 0, `${held.size} shapes were left`);
});

test("the preview places a show's model's points on its canvas, for the names round it; a show with none has no places", () => {
  const renderer = { setClearColor() {}, getContext: () => ({ blendFunc() {} }), setPixelRatio() {}, setSize() {}, render() {}, compile() {} };
  globalThis.window ??= { devicePixelRatio: 1 };
  const preview = createPreview({ makeRenderer: () => renderer });
  preview.resize(W, H);
  preview.play((compile) => createCapitalView({ design: 'meridian', broken: [], compile }));
  const [nose, stern] = preview.project([[0, 0, -450], [0, 0, 450]]);
  assert.ok(nose[0] > 0 && nose[0] < stern[0] && stern[0] < W, `${nose} ${stern}`);
  preview.play(() => ({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), frame() {}, dispose() {} }));
  assert.deepEqual(preview.project([[0, 0, 0]]), [null]);
});
