// Your base drawn from a state (src/render/base.js, src/render/base/): any mix of what may stand there, only what changed
// drawn again, and the land kept from one view of the hangar to the next.
import { onPier, portAt, portPlan } from '../src/gen/baseport.js';
import { berthOf } from '../src/gen/baseberths.js';
import { atHome, berthsIn, createParked, parkedIn } from '../src/render/base/parked.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installDom } from './domkit.js';
import { BASE_PLAN, LEVEL, LOTS, OUTPOSTS, POST_FLOOR, POST_GUNS, POST_STRIP, SECTIONS, SPOTS, bare, onPost, outpostAt } from '../src/gen/baseplan.js';
import { BUILDINGS, HIGH } from '../src/render/base/buildings.js';
import { drawFar, drawPiece, piecesOf } from '../src/render/base/build.js';
import { padOf } from '../src/sim/baseships.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { FAR_GUNS, createStripLamps } from '../src/render/base/outpost.js';
import { createPlants } from '../src/render/base/plants.js';
import { createTerrain } from '../src/gen/terrain.js';
import { inOneGo } from '../src/core/steps.js';
import { FREE_START, ON_STRIP, STRIP_VIEW, buildBase } from '../src/render/base.js';
import { createView } from '../src/render/view.js';
import { createDayClock } from '../src/core/dayclock.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

installDom();
const ctx = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => {}), set: () => true });
document.createElement = () => ({ getContext: () => ctx, style: {}, width: 300, height: 150 });
const height = (site) => { let y = -Infinity; for (let i = 1; i < site.s.pos.length; i += 3) y = Math.max(y, site.s.pos[i]); return y; };
const drawn = (state, name) => drawPiece(name, piecesOf(state)[name], bare);
const sound = (site) => site.s.pos.length > 0 && [site.s, site.glow, site.vines].every((s) => s.pos.every(Number.isFinite));
/** The page's renderer as far as the base asks of it. */
function stubGfx() {
  const passes = [], baked = new Set();
  const renderer = { capabilities: { maxTextureSize: 4096 }, shadowMap: {}, target: null, domElement: { height: 800 }, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; }, render() { passes.push(this.target); } };
  return { gfx: { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), quality: 'high', renderer, bake(draw) { baked.add(draw); draw(renderer); return () => baked.delete(draw); }, compile() {}, render() {} }, passes, lose() { for (const draw of baked) draw(renderer); } };
}
/** The geometries under `object`, and those of them freed from now on. */
const shapes = (object) => { const all = new Set(); object.traverse((o) => { if (o.geometry) all.add(o.geometry); }); return all; };
const freed = (object) => { const list = new Set(); for (const g of shapes(object)) g.addEventListener('dispose', () => list.add(g)); return list; };

test('every building at every level on any lot, whole, broken and mending', () => {
  for (const id of Object.keys(BUILDINGS)) for (const level of [1, 2, 3]) {
    const on = (lot, how) => drawn({ ...FREE_START, lots: { [lot]: { id, level, ...how } } }, 'yard');
    for (const { id: lot } of LOTS.slice(level - 1, level + 1)) assert.ok(sound(on(lot, {})), `${id} ${level} on ${lot}`);
    const whole = height(on('l5', {})), broken = on('l5', { broken: true });
    assert.ok(whole > LEVEL + 10 && whole < LEVEL + HIGH[id][level - 1] + 30, `${id} ${level} stands ${whole - LEVEL} high`);
    assert.ok(sound(broken) && height(broken) <= whole, `${id} ${level} broken`);
    assert.equal(broken.smoke.length, 1);
    assert.equal(on('l5', { broken: true, mending: true }).smoke.length, 0, 'what is mending no longer smokes');
  }
});

test('every section of the wall: a bank, then higher by the level, then torn down with its gun', () => {
  for (const { id } of SECTIONS) {
    const at = (walls) => drawn({ ...FREE_START, walls, spots: { [`w${id}`]: { id: 'flak', level: 1 } } }, `wall${id}`), high = [1, 2, 3].map((level) => height(at({ [id]: { level } })));
    assert.ok(height(at({})) < high[0] && high[0] < high[1] && high[1] < high[2], `${id}: ${high}`);
    assert.equal(at({ [id]: { level: 2 } }).guns.length, 1);
    const down = at({ [id]: { level: 2, broken: true } });
    assert.equal(down.guns.length, 0);
    assert.ok(down.burns.length > 0);
  }
});

test('the town grows with what is owned, and its terraces are cut with the Homes', () => {
  const lots = (level) => Object.fromEntries(Object.keys(BUILDINGS).slice(0, 8).map((id, i) => [`l${i + 1}`, { id, level }]));
  const size = (state, name) => drawn(state, name).s.pos.length;
  assert.ok(size({ ...FREE_START, lots: lots(3) }, 'yard') > size({ ...FREE_START, lots: lots(1) }, 'yard'));
  const homes = [1, 2, 3].map((level) => size({ ...FREE_START, lots: { l3: { id: 'homes', level } } }, 'town'));
  assert.ok(size(FREE_START, 'town') < homes[0] && homes[0] < homes[1] && homes[1] < homes[2]);
});

test('each thing changes only the piece it is drawn in', () => {
  const was = piecesOf(FREE_START), changed = (state) => Object.keys(was).filter((k) => JSON.stringify(piecesOf(state)[k]) !== JSON.stringify(was[k]));
  assert.deepEqual(changed({ ...FREE_START, walls: { 3: { level: 1 } } }), ['fill', 'wall3'], 'and the town grows with it');
  assert.deepEqual(changed({ ...FREE_START, lots: { l2: { id: 'radar', level: 1 } } }), ['yard', 'fill']);
  assert.deepEqual(changed({ ...FREE_START, spots: { ...FREE_START.spots, o4: { id: 'popup', level: 1 } } }), ['fill', 'outside']);
  assert.deepEqual(changed({ ...FREE_START, tower: { hurt: true } }), ['tower']);
  assert.deepEqual(changed({ ...FREE_START, posts: { north: { level: 1 } } }), ['postnorth']);
  for (const [name, state] of Object.entries(BASE_STATES)) for (const id of Object.keys(state.spots)) assert.ok(SPOTS.some((s) => s.id === id), `${name}: ${id}`);
});

test('a purchase or another ship in the hangar makes no terrain and keeps the land; a run frees it', () => {
  const { gfx, passes, lose } = stubGfx(), base = inOneGo(buildBase(gfx, createDayClock())), once = passes.length; // the clouds' own pictures (skybake.js)
  const hangar = (ship) => { const sim = createSim({ seed: 3, tuning: { ...TUNING_DEFAULTS }, ship }); sim.player.flight.position.set(...ON_STRIP.position); const view = createView(sim, gfx, base); view.frame(0, 1, sim.player.flight.quaternion); return view; };
  base.show(FREE_START);
  const own = new Set(passes.slice(once));
  assert.equal(own.size, 3, "and the base's noise, sky and ground, each a strip at a time");
  const first = hangar(), land = base.object.children.slice(), gone = freed(base.object), asked = passes.length;
  base.show(FREE_START);
  const second = hangar();
  first.dispose();
  assert.deepEqual(base.object.children, land, 'the same things, not others like them');
  assert.equal(base.object.parent?.parent, second.scene, 'and in the view on screen');
  assert.equal(gone.size, 0, 'none freed with the view that went');
  assert.equal(passes.length, asked, 'nothing painted again');
  base.show({ ...FREE_START, walls: { 2: { level: 1 } } });
  assert.equal(land.filter((o) => !base.object.children.includes(o)).length, 3, 'one section of wall drawn again, and the town that grew (in its two quarters)');
  gfx.renderer.shadowMap.needsUpdate = false;
  lose();
  assert.equal(gfx.renderer.shadowMap.needsUpdate, true, 'its shadows too are drawn again after a lost context');
  second.dispose();
  const kept = freed(base.object), all = shapes(base.object);
  const pictures = new Set(passes.filter(Boolean)), away = new Set();
  for (const map of pictures) map.addEventListener('dispose', () => away.add(map));
  base.rest();
  for (const map of own) assert.ok(away.has(map), 'and so are its pictures');
  assert.equal(kept.size, all.size, 'in a run, all of it is off the GPU');
  const before = passes.length;
  base.show(base.state);
  assert.equal(new Set(passes.slice(before).filter(Boolean)).size, new Set(passes.slice(0, once).filter(Boolean)).size + 3, 'and its pictures are painted again after');
  base.dispose();
});

test('the land round a view can be made at once, where View city left it elsewhere', () => {
  const { gfx } = stubGfx(), base = inOneGo(buildBase(gfx, createDayClock())), camera = new THREE.PerspectiveCamera();
  base.show(FREE_START);
  camera.position.set(-1500, 500, -1500);
  base.update(0, camera, 'high');
  assert.equal(base.whole, false);
  base.settle(STRIP_VIEW.eye);
  assert.equal(base.whole, true);
});

test("the picture lost while the base's own are being painted, or the painting left halfway: they are whole after", () => {
  const { gfx, passes, lose } = stubGfx(), base = inOneGo(buildBase(gfx, createDayClock())), once = passes.length;
  const painted = []; // each strip as it was drawn: its picture, how wide, and whether the smaller copies were made
  const { render } = gfx.renderer;
  gfx.renderer.render = function (...a) { render.apply(this, a); const t = this.target; if (t) painted.push({ t, wide: t.scissorTest ? t.scissor.z : t.width, mips: t.texture.generateMipmaps }); };
  const steps = base.showing(FREE_START);
  const halfway = (p) => p && p.wide < p.t.width && p.t.texture.minFilter === THREE.LinearMipmapLinearFilter;
  while (!halfway(painted.at(-1))) assert.ok(!steps.next().done, 'painted in one go');
  const begun = painted.at(-1).t;
  painted.length = 0;
  lose();
  assert.ok(painted.some((p) => p.t === begun && p.wide === begun.width), 'what was painted so far is lost');
  inOneGo(base.showing(FREE_START)); // the first left where it was
  const own = [...new Set(passes.slice(once))].filter((t) => t && t.texture.minFilter === THREE.LinearMipmapLinearFilter && painted.some((p) => p.t === t));
  assert.ok(own.length > 0);
  for (const t of own) assert.equal(painted.filter((p) => p.t === t).at(-1).mips, true, 'its smaller copies are made with its last strip');
});

test('a purchase stood in steps and overtaken by the next, or by a run, is whole all the same', () => {
  const walled = { ...FREE_START, walls: { 2: { level: 1 } } }, more = { ...walled, walls: { 2: { level: 1 }, 5: { level: 2 } } };
  const meshes = (base) => { let n = 0; base.object.traverse((o) => { if (o.isMesh) n++; }); return n; };
  const fresh = (state) => { const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())); base.show(state); return meshes(base); };
  for (const finish of [(base) => base.show(more), (base) => { base.finish(); base.show(more); }]) {
    const base = inOneGo(buildBase(stubGfx().gfx, createDayClock()));
    base.show(FREE_START);
    const steps = base.showing(walled);
    steps.next(); // its new section of wall is not yet there
    finish(base);
    assert.equal(meshes(base), fresh(more));
    assert.ok(steps.next().done, 'the steps overtaken have nothing left to do');
  }
  for (const overtake of [(base) => base.rest(), (base) => base.solids()]) {
    const base = inOneGo(buildBase(stubGfx().gfx, createDayClock()));
    base.show(FREE_START);
    base.showing(walled).next();
    overtake(base);
    assert.equal(base.state, walled);
  }
});

test('the port is solid to a take-off down to its lowest floor and pier, and open in its bays and beside them', () => {
  const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())), up = (p, by) => { const [x, y, z] = portAt(p); return [x, y + by, z]; };
  for (const level of [1, 4, 5]) {
    base.show({ ...FREE_START, port: { level } });
    const { clear } = inOneGo(base.solids()), { bays, piers } = portPlan(level);
    for (const b of bays) {
      const floor = [(b.x0 + b.x1) / 2, b.y0 + 2.4, b.Z], what = `level ${level}, ${b.kind} bay at ${floor.map(Math.round)}`;
      assert.ok(!clear(...up(floor, 1)), `${what}: through its floor`);
      assert.ok(clear(...up(floor, (b.y1 - b.y0) * 0.4)), `${what}: shut`);
    }
    for (const q of piers) for (const t of [0.3, 0.6, 0.9]) assert.ok(!clear(...up(onPier(q, t), 0)), `level ${level}: through a pier at ${t}`);
    assert.ok(clear(...up([0, -60, 330], 0)), 'out over the drop');
  }
  base.show(FREE_START);
  assert.ok(inOneGo(base.solids()).clear(...up([0, -60, 60], 0)), 'nothing there without it');
});

test('an outpost is solid to a take-off where it is drawn, its hill bare without it; its ground is the hill\'s, and it costs one draw', () => {
  const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())), land = createTerrain(BASE_PLAN), at = (o, along, across, up) => { const [x, z] = onPost(o, along, across); return [x, o.top + POST_FLOOR + up, z]; };
  base.show(FREE_START);
  const none = inOneGo(base.solids()), before = base.object.children.length;
  for (const broken of [false, true]) {
    base.show({ ...FREE_START, posts: Object.fromEntries(OUTPOSTS.map(({ id }) => [id, { level: 1, broken }])) });
    assert.equal(base.object.children.length - before, 4);
    const { clear, floor } = inOneGo(base.solids());
    for (const o of OUTPOSTS) {
      assert.ok(!clear(...at(o, -26, -9, 4)), `${o.id}: through its houses`);
      assert.ok(!clear(...at(o, 27, -20, 3)), `${o.id}: through its lookout`);
      assert.ok(none.clear(...at(o, -26, -9, 8)), `${o.id}: something there before it is bought`);
      for (let along = -50; along <= 50; along += 10) assert.ok(clear(...at(o, along, POST_STRIP.off, 7)), `${o.id}: shut over its strip at ${along}`);
      for (let k = 0; k < 40; k++) { const x = o.x - 60 + k * 3, z = o.z + 50 - k * 2.5; assert.ok(Math.abs(floor(x, z) - land.surfaceAt(x, z)) < 3, `${o.id}: its ground ${floor(x, z) - land.surfaceAt(x, z)} off`); }
    }
  }
  for (const part of [1, 2, 3, 4].flatMap((level) => [{ level }, { level, broken: true }, { level, broken: true, mending: true }])) { const c = drawPiece('postwest', part, () => true); drawFar('postwest', part, c.s); assert.ok((c.s.pos.length + c.glow.pos.length) / 9 < 5000, `${JSON.stringify(part)}: ${(c.s.pos.length + c.glow.pos.length) / 9} triangles`); }
});

test('at levels II to IV its guns are the game\'s own from near and plain shapes of its one mesh from far off, its ships stand on their pads, and its guns are solid', () => {
  const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())), o = outpostAt('west'), camera = new THREE.PerspectiveCamera(), dist = (a, m) => Math.hypot(a[0] - m.position.x, a[2] - m.position.z);
  base.show({ ...FREE_START, posts: { west: { level: 4 } } });
  const mesh = base.object.children.find((m) => m.geometry?.boundingSphere && Math.hypot(m.geometry.boundingSphere.center.x - o.x, m.geometry.boundingSphere.center.z - o.z) < 60), all = mesh.geometry.attributes.position.count, guns = [];
  base.object.traverse((m) => { if (m.userData.post === o) guns.push(m); });
  assert.equal(guns.length, 4);
  for (const g of POST_GUNS) { const [x, z] = onPost(o, ...g.at); assert.ok(guns.some((m) => dist([x, 0, z], m) < 0.5), g.id); }
  for (const [far, near] of [[FAR_GUNS - 50, true], [FAR_GUNS + 50, false]]) {
    camera.position.set(o.x + far, o.top, o.z);
    base.update(1, camera, 'high');
    assert.ok(guns.every((g) => g.visible === near));
    assert.equal(mesh.geometry.drawRange.count < all, near);
  }
  const { clear } = inOneGo(base.solids()), over = (at, up) => { const [x, z] = onPost(o, ...at); return clear(x, o.top + POST_FLOOR + up, z); };
  for (const g of POST_GUNS) assert.ok(!over(g.at, g.up + 2), `through its ${g.id}`);
  const posts = Object.fromEntries(OUTPOSTS.map(({ id }, i) => [id, { level: i + 1 }]));
  assert.deepEqual(parkedIn({ ships: [], posts }).map((s) => [s.i, s.ship, s.level]), [[padOf('east', 0), 'interceptor', 1], [padOf('south', 0), 'interceptor', 2], [padOf('south', 1), 'gunship', 2]]);
  const lost = { ships: [], posts: { west: { level: 4, broken: true } } };
  assert.deepEqual(parkedIn(lost), parkedIn({ ships: [], posts: { west: { level: 4 } } }), 'no ship is made anew for a hit');
  assert.deepEqual(atHome(lost), { [padOf('west', 0)]: true, [padOf('west', 1)]: false });
});

test('the lamps of an outpost\'s strip run while its shield is to be had, stand still else, and are out where it is burnt or not there', () => {
  const strips = createStripLamps(), lit = new Set(['west', 'north', 'south']), fight = { over: null, posts: { lit: (id) => lit.has(id) } }, now = (f) => { strips.update(3, f, 0, 900); return strips.points.material.uniforms.uLit.value.toArray(); }; // west, north, east, south
  strips.show({});
  assert.equal(strips.points.visible, false);
  strips.show({ west: { level: 1 }, north: { level: 1, broken: true }, east: { level: 1 } });
  assert.ok(strips.points.visible);
  assert.deepEqual(now(null), [1, 0, 1, 0]);
  strips.show({ west: { level: 1 }, north: { level: 2, broken: true }, east: { level: 1 } });
  assert.deepEqual(now(null), [1, 1, 1, 0], 'its top level burnt, what is under it stands');
  strips.show({ west: { level: 1 }, north: { level: 1, broken: true }, east: { level: 1 } });
  assert.deepEqual(now(fight), [2, 0, 1, 0]);
  lit.delete('west');
  assert.deepEqual(now(fight), [1, 0, 1, 0]);
  lit.add('west'); fight.over = 'won';
  assert.deepEqual(now(fight), [1, 0, 1, 0]);
});

test('the trees on an outpost\'s hill are felled where it stands, and no others', () => {
  const plants = createPlants(createTerrain(BASE_PLAN)), [full, plain] = plants.group.children, m = new THREE.Matrix4(), eye = new THREE.Vector3();
  for (const o of OUTPOSTS) {
    const trees = (posts) => { plants.round(posts); plants.update(eye.set(o.x, o.top + 40, o.z), 'high'); return [full, plain].map((mesh) => Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); return [m.elements[12], m.elements[14]]; })); };
    const [near, far] = trees({}), [left, still] = trees({ [o.id]: { level: 1 } }), on = near.filter(([x, z]) => Math.hypot(x - o.x, z - o.z) < 40);
    assert.ok(near.filter(([x, z]) => Math.hypot(x - o.x, z - o.z) < 170).length > 3, `${o.id}: a hill with no tree`);
    assert.ok(on.length === 0 || left.length < near.length, `${o.id}: none felled`);
    assert.equal(left.filter(([x, z]) => Math.hypot(x - o.x, z - o.z) < 45).length, 0, `${o.id}: a tree in its houses`);
    assert.equal(still.length, far.length);
    assert.equal(trees({})[0].length, near.length, `${o.id}: not there again`);
  }
});

test('what is drawn anew is there all the while, the old till the new is whole', () => {
  const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())), port = { level: 5 }, state = { ...FREE_START, port }, at = new THREE.Box3(), size = new THREE.Vector3();
  /** How many meshes reach out over the drop where the port is. */
  const there = () => base.object.children.filter((o) => { if (!o.isMesh || !o.castShadow) return false; at.setFromObject(o).getSize(size); return at.max.z > 400 && size.y > 30 && size.x < 500 && size.z < 500; }).length;
  base.show(FREE_START);
  const bare = there();
  base.show(state);
  const whole = there();
  assert.ok(whole > bare);
  for (const _ of base.showing({ ...state, port: { ...port, broken: true } })) assert.equal(there(), whole);
});

test('Low or High chosen in a flight over the base hides nothing that is solid, nor shows what is not', () => {
  const { gfx } = stubGfx(), base = inOneGo(buildBase(gfx, createDayClock())), camera = new THREE.PerspectiveCamera();
  const stands = (quality) => { gfx.quality = quality; base.update(0, camera, quality); let n = 0; base.object.traverseVisible((o) => { if (o.isMesh && o.castShadow && o.receiveShadow && !o.isInstancedMesh) n++; }); return n; };
  const moves = () => ['movers', 'water', 'birds'].filter((name) => { let seen = false; base.object.traverseVisible((o) => { seen ||= o.name === name; }); return seen; }).length;
  const taking = (quality) => { gfx.quality = quality; inOneGo(base.solids()); };
  gfx.quality = 'high';
  base.show(FREE_START);
  taking('high');
  const whole = stands('high');
  assert.equal(stands('low'), whole, 'the lift is gone from sight but not from the way');
  taking('low');
  const bared = stands('low');
  assert.ok(bared < whole, 'on Low there is no lift');
  assert.equal(stands('high'), bared, 'a lift that is not solid');
  assert.equal(moves(), 0, 'cars and water without their lift and spout');
  base.show(FREE_START); // back in the hangar
  assert.equal(stands('high'), whole);
  assert.equal(moves(), 3);
  assert.equal(stands('low'), bared, 'chosen there, it is seen at once');
  assert.equal(moves(), 0);
});

test('the light and its shadows go with the hour, and while that stands still nothing is drawn again', () => {
  const { gfx } = stubGfx(), clock = createDayClock(), base = inOneGo(buildBase(gfx, clock)), camera = new THREE.PerspectiveCamera(), { shadowMap } = gfx.renderer;
  const drawn = (hour) => { clock.set(hour); shadowMap.needsUpdate = false; base.update(0, camera, 'high'); return shadowMap.needsUpdate; };
  const sun = () => { let light; base.object.traverse((o) => { if (o.isDirectionalLight) light = o; }); return light; };
  base.show(FREE_START);
  assert.equal(drawn(12), true, 'what casts was just made');
  const noon = [sun().intensity, base.fog.color.getHex()];
  assert.equal(drawn(12), false, 'the hangar: the hour stands still');
  assert.equal(drawn(12.002), true, 'some frames later in play');
  assert.equal(drawn(0), true);
  assert.ok(sun().intensity < noon[0] / 2 && sun().intensity > 0 && base.fog.color.getHex() !== noon[1], 'moonlight');
  assert.deepEqual(base.foes, { dark: 1, pale: 1 });
  assert.ok(base.smoke.tone.r < 0.6 && new THREE.Color(base.cloud).r < 0.6, 'smoke and the cloud you climb into are dark too');
  assert.equal(drawn(0.5), false, 'the moonlight stands still');
  base.show({ ...FREE_START, walls: { 2: { level: 1 } } });
  assert.equal(drawn(0.5), true, 'something new casts a shadow');
  base.topple(0.3);
  assert.equal(drawn(0.5), true, 'and the tower as it falls');
  assert.equal(drawn(12), true);
  assert.deepEqual([sun().intensity, base.fog.color.getHex()], noon, 'and noon is as it was');
  assert.deepEqual(base.foes, { dark: 0, pale: 0 });
  assert.deepEqual([base.smoke.tone.toArray(), base.cloud], [[1, 1, 1], '#ffffff']);
  base.rest(); // in space, while the hour goes on
  base.show(FREE_START);
  assert.equal(drawn(0), true);
  assert.ok(sun().intensity < noon[0] / 2, 'night when you are back');
});

test('every ship bought stands at its berth, all in two draws at most, and one that is up is left out of them', () => {
  const lots = { l5: { id: 'hangar', level: 3 } }, ships = Array.from({ length: 16 }, (_, i) => ({ ship: ['wayfarer', 'gunship', 'interceptor', 'nightjar'][i % 4], level: 1 + (i % 3), look: i, i, berth: i, ...(i % 5 === 0 && { broken: true }) }));
  const none = inOneGo(createParked({ ships: [], lots }));
  assert.equal(none.meshes.length, 0);
  const parked = inOneGo(createParked({ ships, lots })), drawn = () => parked.meshes.reduce((n, m) => n + (m.visible ? m.geometry.drawRange.count === Infinity ? m.geometry.index.count : Math.min(m.geometry.index.count, m.geometry.drawRange.count) : 0), 0);
  assert.equal(parked.meshes.length, 2, 'the whole and the burnt');
  const stands = ships.map(() => true), near = (mesh, [x, y, z]) => { // some of it drawn within a ship's length of that berth
    const p = mesh.geometry.attributes.position, { index, drawRange } = mesh.geometry;
    for (let k = 0; mesh.visible && k < Math.min(index.count, drawRange.count); k += 3) { const v = index.getX(k); if (Math.hypot(p.getX(v) - x, p.getY(v) - y, p.getZ(v) - z) < 4) return true; }
    return false;
  };
  parked.only(stands);
  const all = drawn();
  berthsIn({ ships }).forEach((b, i) => assert.equal(parked.meshes.filter((m) => near(m, b.berth.at)).length, 1, `ship ${i} stands`));
  stands[3] = false;
  parked.only(stands);
  assert.ok(drawn() < all && !parked.meshes.some((m) => near(m, berthOf(3).at)), 'its place is empty');
  stands[3] = true;
  parked.only(stands);
  assert.equal(drawn(), all);
});

test('drawn anew in a fight, as one of them breaks, the ships that fly are at no berth for a frame either, and no step makes more than one of them', () => {
  const lots = { l5: { id: 'hangar', level: 3 } }, state = { ...BASE_STATES.fight, lots, fight: true, ships: Array.from({ length: 12 }, (_, i) => ({ ship: 'wayfarer', level: 1, look: i, i, berth: i })) };
  const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())), stands = state.ships.map((_, i) => i > 7);
  base.show(state);
  const [x, y, z] = berthOf(0).at, shipAt = () => {
    let found = false;
    base.object.traverse((m) => {
      const p = m.geometry?.attributes.position, index = m.geometry?.attributes.slot && m.geometry.index; // (a ship's alone have slots)
      for (let k = 0; index && m.visible && k < Math.min(index.count, m.geometry.drawRange.count); k += 3) { const v = index.getX(k); if (Math.hypot(p.getX(v) - x, p.getY(v) - y, p.getZ(v) - z) < 4) found = true; }
    });
    return found;
  };
  assert.ok(shipAt());
  base.standing(stands);
  assert.ok(!shipAt());
  let steps = 0;
  for (const _ of base.showing({ ...state, ships: state.ships.map((s, i) => (i === 9 ? { ...s, broken: true } : s)) })) { steps++; assert.ok(!shipAt(), `step ${steps}`); }
  assert.ok(steps >= state.ships.length, `${steps} steps`);
});
