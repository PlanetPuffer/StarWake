// The sky fortress in the world (src/sim/fort.js) and in the picture (src/render/fortview.js): how it hangs and sinks, what its view does with its state, and its end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { FORT } = await import('../src/gen/fortplan.js');
const { BURNS, SINKS, createFort, hangs } = await import('../src/sim/fort.js');
const { mouthAt } = await import('../src/gen/diverplan.js');
const { createFortView } = await import('../src/render/fortview.js');
const { createActors } = await import('../src/render/actors.js');
const { hangBeside, openSky, strike } = await import('./fortkit.js');
const { DT, controls } = await import('./simkit.js');

const lost = (...gone) => FORT.fans.map((_, i) => gone.includes(i));
const world = () => { const sim = { time: 0, player: { flight: { position: new Vector3(0, 300, -400) } } }; sim.fort = createFort(sim, 'hegemony', { x: 0, z: 0, y: 400, long: 200, wide: 200, turn: 0, way: 1, from: 0 }); return sim; };
const go = (sim, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 60) { sim.time += 1 / 60; sim.fort.step(1 / 60); each(1 / 60); } };

test('its fans are worth what three engines of the first design were: two of them down, the core bare', () => {
  assert.equal(FORT.fans.length, 4);
  assert.equal(FORT.falls * FORT.fans[0].hull, 3 * 160);
  assert.equal(hangs(lost(0)).falls, false);
  for (const [a, b] of [[0, 1], [0, 2], [0, 3], [1, 2]]) {
    const { roll, pitch, falls } = hangs(lost(a, b));
    assert.ok(falls && Math.abs(roll) + Math.abs(pitch) > 0.05, `fans ${a} and ${b}: it hangs level`);
  }
});

test('it drifts level while they hold, and with two gone lists over them and sinks, and no further', () => {
  const sim = world(), { fort } = sim, { position: p } = fort.body.flight, right = new Vector3();
  const from = p.clone();
  go(sim, 20);
  assert.ok(Math.abs(p.y - 400) < 0.01 && Math.abs(Math.hypot(p.x, p.z) - 200) < 0.01 && Math.abs(from.distanceTo(p) - 118) < 3, 'it does not drift, or climbs');
  fort.lose(0); fort.lose(1); // both on its right
  assert.ok(fort.bare);
  go(sim, 40);
  assert.ok(Math.abs(400 - p.y - SINKS) < 0.01, `${400 - p.y} down`);
  right.set(1, 0, 0).applyQuaternion(fort.body.flight.quaternion);
  assert.ok(right.y < -0.2, `its right side is ${right.y} up`);
});

test('its guns come round to you, and never swing past their arcs, however you go round it', () => {
  const sim = world(), { fort } = sim, you = sim.player.flight.position, off = (i) => { const d = fort.turrets[i].yaw - FORT.turrets[i].rest; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); };
  const at = new Vector3(), way = new Vector3(), to = new Vector3();
  fort.going = 0;
  const lay = () => { FORT.turrets.forEach((g, i) => fort.lay(g, fort.turrets[i], you, 1 / 60)); fort.lay(FORT.flak, fort.flak, you, 1 / 60); };
  const misses = (g, state) => { mouthAt(g, state, 0, at, way); return way.angleTo(to.copy(you).sub(fort.body.flight.position).applyQuaternion(fort.body.flight.quaternion.clone().invert()).sub(at.fromArray(g.at))); };
  you.set(-300, 520, -300);
  go(sim, 6, lay);
  const on = FORT.turrets.filter((g, i) => misses(g, fort.turrets[i]) < 0.03).length;
  assert.ok(on >= 3, `${on} of its turrets bear on you`);
  assert.ok(misses(FORT.flak, fort.flak) < 0.03, 'its flak does not');
  go(sim, 60, () => { const a = sim.time * 0.8, { x, z } = fort.body.flight.position; you.set(x + Math.sin(a) * 500, 450, z + Math.cos(a) * 500); lay(); for (const [i, g] of FORT.turrets.entries()) assert.ok(off(i) <= g.arc + 1e-6, `${g.name} is ${off(i)} off its rest`); });
});

test('drawn: its fans turn, its jaws go dark with none left to launch, what is lost is lost, and its end leaves nothing', () => {
  const sim = world(), { fort } = sim, group = new Scene(), blasts = [], eye = new Vector3(0, 400, -300);
  const view = createFortView(sim, group, new Vector3(300, 800, 200), { explosion: (p, n) => blasts.push([p.y, n]) }), fit = view.ship.fittings, draw = (dt) => view.sync(dt, sim.time, 'high', eye);
  draw(1 / 60);
  const turned = FORT.fans.map((f) => fit[f.name].yaw);
  fort.launching = true; fort.loads = [['dart', 'strafer']];
  go(sim, 2, draw);
  FORT.fans.forEach((f, i) => assert.notEqual(fit[f.name].yaw, turned[i], `${f.name} stands still`));
  assert.ok(fit.jaws.open === 1 && fit.jaws.heat > 0.8, 'its jaws are shut, or dark');
  assert.equal(fit.house.open, 0);
  fort.launching = false; fort.loads = []; fort.lose(1); fort.lose(2); fort.left = 0.4;
  go(sim, 3, draw);
  assert.ok(fit.jaws.heat === 0 && fit['fan-2'].gone && fit['fan-3'].gone && !fit['fan-1'].gone && fit.house.open === 1);
  assert.equal(view.ship.fires.length, 4, 'two fans and two scars burn');
  fort.die();
  let most = 0;
  go(sim, BURNS + 0.5, (dt) => { draw(dt); most = Math.max(most, group.children.filter((o) => o.name.endsWith('piece') && o.visible).length); });
  assert.equal(most, FORT.pieces, 'it came apart into other than its pieces');
  assert.equal(group.children.filter((o) => o.name.endsWith('piece') && o.visible).length, 0, 'pieces of it still hang there');
  assert.ok(fort.settled && blasts.every(([y]) => y > 0) && blasts.length > 12, 'it goes with little said');
  view.dispose();
  assert.equal(group.children.length, 0, 'it leaves something behind');
});

test('its pieces burn out before the ground, low over it, and take their fires with them', () => {
  const sim = world(), { fort } = sim, group = new Scene(), eye = new Vector3(0, 400, -300);
  let ground = 0;
  sim.terrain = { surfaceAt: () => ground };
  const view = createFortView(sim, group, new Vector3(300, 800, 200), { explosion() {} }), draw = (dt) => view.sync(dt, sim.time, 'high', eye), pieces = () => group.children.filter((o) => o.name.endsWith('piece') && o.visible);
  const flames = () => { let n = 0; group.traverse((o) => { if (o.visible && o.geometry?.isInstancedBufferGeometry) n += o.geometry.instanceCount; }); return n; };
  fort.lose(0); fort.lose(1);
  go(sim, 11, draw);
  assert.ok(flames() > 0, 'its fans do not burn');
  ground = fort.body.flight.position.y - 170; // as low as it ever hangs
  fort.die();
  const at = new Vector3(), lowest = (piece) => {
    let y = Infinity;
    piece.updateMatrixWorld(true);
    const [mesh] = piece.children, { index, attributes } = mesh.geometry; // (its own corners, of the points all the pieces share)
    for (let i = 0; i < index.count; i++) y = Math.min(y, at.fromBufferAttribute(attributes.position, index.getX(i)).applyMatrix4(mesh.matrixWorld).y);
    return y;
  };
  let n = 0, seen = 0;
  go(sim, BURNS + 0.2, (dt) => { draw(dt); if (n++ % 6 === 0) for (const p of pieces()) { seen++; assert.ok(lowest(p) > ground, `a piece is ${ground - lowest(p)} into the ground`); } });
  assert.ok(seen > 50, 'no pieces fell');
  assert.equal(pieces().length, 0);
  assert.equal(flames(), 0, 'flames hang where a piece was');
  view.dispose();
});

test('killed by your own shot as its beam burns, its missiles still in the air: the frames after are drawn, and it leaves nothing', () => {
  const sim = openSky(), { fort } = sim, p = sim.player, scene = new Scene(), actors = createActors(sim, scene), view = createFortView(sim, scene, new Vector3(300, 800, 200), actors.effects), eye = new Vector3();
  const pieces = () => scene.children.filter((o) => o.name.endsWith('piece') && o.visible).length;
  const step = (at = null) => {
    if (at) { p.flight.position.copy(at()); p.flight.velocity.set(0, 0, 0); p.dmg.hull = p.dmg.hullMax; }
    sim.step(DT, controls(sim));
    actors.sync(DT, 1, sim.time);
    view.sync(DT, sim.time, 'high', eye.copy(fort.body.flight.position).add(new Vector3(120, -60, 260)));
  };
  const under = hangBeside(sim, 120, 1, -200), till = (done, what) => { for (let t = 0; !done(); t += DT) { assert.ok(t < 60, what); step(under); } };
  for (const fan of fort.fans.slice(0, 2)) { fan.dmg.hull = 1; strike(sim, fan, 60); till(() => !fan.alive, 'a fan still stands'); }
  till(() => fort.open, 'its core never opens');
  till(() => fort.attacks.beam?.burns > 0, 'its beam never burns');
  fort.core.dmg.hull = 1;
  strike(sim, fort.core, 1e5, 'player', [0, -1, 0]);
  till(() => !fort.core.alive, 'its core still stands');
  assert.equal(fort.mode, 'dead');
  let most = 0;
  for (let t = 0; t < BURNS + 0.5; t += DT) { step(under); most = Math.max(most, pieces()); }
  assert.ok(most === FORT.pieces && pieces() === 0 && fort.settled, `${most} pieces, ${pieces()} left`);
  view.dispose();
});
