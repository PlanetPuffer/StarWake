// The window at the end of the road as it is drawn (src/render/starwakewindow.js): what of it is there when, and that it is ready before it opens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DREADNOUGHTS } from '../src/gen/warships/dreadnought.js';
import { stubCanvas } from './kithull.js';
import { createStarwakeWindow, windowShapes } from '../src/render/starwakewindow.js';
import { WORKS } from '../src/sim/starwakestars.js';
import { BOSSES, LINES, SHELLS, SOUND, WINDOW } from '../src/sim/starwakewindow.js';
import { flown, only, road } from './starwakekit.js';

stubCanvas();
/** The window of a duel with `boss` in it, drawn from your seat as it is flown. */
function drawn(boss) {
  const at = road(), { road: r } = at.star, group = new THREE.Group(), camera = new THREE.PerspectiveCamera(70, 1.7, 0.5, 20000);
  r.windows.splice(0, 2, boss, BOSSES.find((b) => b !== boss));
  for (const _ of windowShapes(r.windows));
  const look = createStarwakeWindow(r, group);
  const frame = () => {
    camera.position.copy(at.you.flight.position);
    camera.quaternion.copy(at.you.flight.quaternion);
    camera.updateMatrixWorld();
    look.update(1 / 60, camera);
  };
  only(at, 'opens', 4);
  return { at, w: r.stars.window, look, camera, frame, fly: (s, fly) => flown(at, s, fly, frame) };
}

test('a wheel, then a hole with its boss in it, then nothing; only the boss whose window it is, and only while the hole is before you', () => {
  for (const boss of BOSSES) {
    const { look, w, fly, frame, camera } = drawn(boss), [sky, glass] = look.root.children, other = [...look.bosses.values()].find((b) => b.boss !== boss), mine = look.bosses.get(boss);
    fly(1);
    assert.ok(look.root.visible && !sky.visible && !mine.group.visible, 'a wheel');
    fly(WORKS - 1 + 0.3);
    assert.ok(sky.visible && glass.visible && mine.group.visible && !other.group.visible, boss);
    assert.ok(sky.scale.x > 0.5 * WINDOW.wide && sky.scale.x < WINDOW.wide, 'on its way open');
    fly(0.4);
    assert.ok(Math.abs(sky.scale.x - WINDOW.wide) < 0.1);
    camera.rotateY(Math.PI);
    camera.updateMatrixWorld();
    look.update(0, camera);
    assert.ok(!mine.group.visible, 'not drawn behind your back');
    frame();
    fly(6);
    assert.ok(!w.on && !look.root.visible && !look.front.visible && !look.lines.visible, 'gone');
  }
});

test('its shots are drawn as the sim has them: the front as wide, the lines laid and then burning, a streak a shell', () => {
  const organ = drawn('organ');
  organ.fly(WORKS + WINDOW.opens + SOUND.warns + 0.6);
  assert.ok(organ.look.front.visible);
  const { uFlown, uWide } = organ.look.front.material.uniforms;
  assert.equal(uFlown.value, organ.w.front.flown);
  assert.ok(uWide.value > SOUND.kind.mouth && uWide.value < SOUND.kind.size + 10);
  const lines = drawn('maelstrom');
  lines.fly(WORKS + WINDOW.opens + 0.5);
  assert.equal(lines.look.lines.geometry.instanceCount, LINES.across * LINES.high);
  lines.fly(LINES.warns);
  const { aTo } = lines.look.lines.geometry.attributes;
  assert.ok(Math.abs(aTo.array[3] - LINES.wide) < 1e-4, 'they burn, as wide as they hit');
  const guns = drawn('dreadnought');
  guns.fly(WORKS + WINDOW.opens + SHELLS.warns + 2.5 * SHELLS.every);
  assert.equal(guns.look.lines.geometry.instanceCount, guns.w.shells.filter((s) => s.state === 'flies').length);
});

test('the guns the Dreadnought lights and kicks are those on the side it shows you, whichever way it is turned', () => {
  for (const side of [1, -1]) {
    const { look, w, fly, camera } = drawn('dreadnought'), { ship } = look.bosses.get('dreadnought');
    fly(WORKS + 0.1);
    w.side = side;
    fly(WINDOW.opens + SHELLS.warns + 0.05);
    look.root.updateMatrixWorld(true);
    const off = ([x, y, z]) => ship.object.localToWorld(new THREE.Vector3(x, y, z)).distanceTo(camera.position);
    const guns = DREADNOUGHTS[3].fittings.filter((f) => f.kind === 'gun'), lit = guns.filter((f) => ship.fittings[f.name].heat > 0);
    assert.ok(lit.length >= 3 && guns.some((f) => ship.fittings[f.name].kick > 0), `${lit.length} lit`);
    for (const { name, at: [x, y, z] } of lit) assert.ok(off([x, y, z]) < off([-x, y, z]), `side ${side}: ${name} is on the far side`);
  }
});

test('everything of it is there for the one frame that makes it ready, and the next has it hidden', () => {
  const { look, camera } = drawn('organ');
  look.ready();
  look.update(0, camera);
  assert.ok(look.front.visible && look.lines.visible && [...look.bosses.values()].every((b) => b.group.visible));
  look.update(0, camera);
  assert.ok(!look.front.visible && !look.lines.visible && [...look.bosses.values()].every((b) => !b.group.visible));
});

test('each pixel of a boss asks whether it is seen through the hole, on top of what its ship asks; it is drawn after the other sky and before the glass', () => {
  const { look } = drawn('dreadnought'), [sky, glass] = look.root.children;
  for (const { group } of look.bosses.values()) group.traverse((m) => {
    if (!m.isMesh) return;
    const shader = { uniforms: {}, vertexShader: 'void main() {}', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' };
    m.material.onBeforeCompile(shader, null);
    assert.match(shader.fragmentShader, /void main\(\) \{ throughHole\(\);/);
    assert.ok(shader.uniforms.uWinR && m.material.customProgramCacheKey().endsWith(' window'));
    assert.ok(m.renderOrder > sky.renderOrder && m.renderOrder < glass.renderOrder && m.material.transparent);
  });
});
