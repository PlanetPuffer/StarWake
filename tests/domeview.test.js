// How a dome is drawn: its ripples and its fall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { BACK_SPEED, COLLAPSE, DOME_COLOR, FLOW_SPACING, FLOW_SPEED, MAX_RIPPLES, SHATTER, addRipple, backAt, chargeShows, collapse, createDomes, darkTo, flowPulse, planLines, shatter } from '../src/render/domes.js';
import { LINE_DRAIN, createDome, powerLost, stepDome } from '../src/sim/domes.js';
import { strainStop } from '../src/sim/stops.js';
import { inRun } from './simkit.js';
import { GENERATOR_BLINK } from '../src/ui/hud.js';
import { shieldedText } from '../src/ui/messages.js';
import { newsSaid } from './messagekit.js';
import { messageFor } from '../src/ui/messages.js';

test('a dome keeps up to 8 ripples, a new one taking the oldest one\'s place', () => {
  assert.equal(MAX_RIPPLES, 8);
  const ripples = [];
  for (let i = 0; i < MAX_RIPPLES; i++) {
    addRipple(ripples, new Vector3(i, 0, 0));
    for (const r of ripples) r.age += 0.1;
  }
  assert.equal(ripples.length, MAX_RIPPLES);
  addRipple(ripples, new Vector3(99, 0, 0));
  assert.equal(ripples.length, MAX_RIPPLES);
  assert.equal(ripples[0].pos.x, 99, 'the oldest was not the one replaced');
  assert.equal(ripples[0].age, 0);
});

test('a falling dome flares, then shrinks away over 1.5 s', () => {
  assert.equal(COLLAPSE, 1.5);
  const start = collapse(0), mid = collapse(0.75), end = collapse(1.49);
  assert.ok(start.glow > 3 && start.scale === 1);
  assert.ok(mid.glow < start.glow && mid.scale < 1 && mid.scale > end.scale);
  assert.ok(end.scale < 0.05);
  assert.equal(collapse(1.5), null);
  assert.equal(newsSaid({ type: 'domeDown', guarding: true }), 'SHIELD DOME DOWN · ITS TARGET IS OPEN');
});

// ---- Shields you can trace: the lines, the hit feedback, the break and the return ----

test('a line\'s pulses run toward the dome, FLOW_SPACING apart, the generator beating as each leaves it', () => {
  const peak = (clock) => {
    let best = 0, at = 0;
    for (let a = 0; a < FLOW_SPACING; a += 0.05) if (flowPulse(a, clock) > best) { best = flowPulse(a, clock); at = a; }
    return { best, at };
  };
  const p0 = peak(0), p1 = peak(0.1);
  assert.ok(p0.best > 0.9, 'no pulse');
  const moved = (((p1.at - p0.at) % FLOW_SPACING) + FLOW_SPACING) % FLOW_SPACING; // round the spacing: the next pulse along
  assert.ok(Math.abs(moved - 0.1 * FLOW_SPEED) < 0.2, `a pulse moved ${moved}, not toward the dome`);
  assert.ok(Math.abs(flowPulse(p0.at + FLOW_SPACING, 0) - p0.best) < 1e-6, 'not periodic');
  assert.equal(flowPulse(p0.at + FLOW_SPACING / 2, 0), 0, 'lit between pulses');
  const beats = [];
  for (let t = 0; t < 2; t += 1 / 120) beats.push(flowPulse(0, t) > 0.5 ? 1 : 0);
  const rises = beats.filter((b, i) => i > 0 && b && !beats[i - 1]).length;
  assert.equal(rises, Math.round((2 * FLOW_SPEED) / FLOW_SPACING), 'the generator beats out of time with its line');
});

test('a dead generator\'s line goes dark from it out to the dome over LINE_DRAIN', () => {
  const d = createDome(new Vector3(), 200, [{ id: 1 }]), line = d.sources[0];
  assert.ok(darkTo(line, 80) < -3, 'a powered line is dark at its start');
  powerLost(d, 1);
  assert.ok(darkTo(line, 80) <= 0);
  stepDome(d, LINE_DRAIN / 2, false);
  assert.ok(Math.abs(darkTo(line, 80) - 40) < 1e-6);
  stepDome(d, LINE_DRAIN, false);
  assert.ok(darkTo(line, 80) > 80, 'not dark all the way once fallen');
});

test('a hit on the dome sends a pulse home along its line at BACK_SPEED', () => {
  assert.equal(backAt(0, 85), 85);
  assert.ok(Math.abs(backAt(0.25, 85) - (85 - 0.25 * BACK_SPEED)) < 1e-9);
  assert.equal(backAt(85 / BACK_SPEED + 0.01, 85), -1);
});

test('a broken dome flares and is gone in SHATTER; charging, it flickers back on more and more', () => {
  assert.ok(shatter(0).glow > 3);
  assert.ok(shatter(SHATTER * 0.9).glow < 0.1);
  assert.equal(shatter(SHATTER), null);
  const shown = (charge) => {
    let n = 0;
    for (let t = 0; t < 10; t += 0.01) n += chargeShows(charge, t) ? 1 : 0;
    return n / 1000;
  };
  assert.equal(shown(0), 0, 'it showed before its charge');
  assert.ok(shown(0.2) > 0.1 && shown(0.2) < shown(0.6) && shown(0.6) < shown(1), `${shown(0.2)} ${shown(0.6)} ${shown(1)}`);
  assert.ok(shown(1) > 0.8 && shown(1) < 1, 'waiting charged, it should still flicker');
});

test("each source's line runs on the ground from it to a socket on the dome's edge", () => {
  for (const seed of [1, 2]) {
    const sim = inRun('city', 11, seed), plans = planLines(sim);
    assert.equal(plans.length, sim.domes.reduce((n, d) => n + d.sources.length, 0));
    for (const p of plans.filter((q) => !q.source.roof)) {
      const gen = sim.enemies.find((e) => e.id === p.source.id).flight.position, c = p.dome.center;
      assert.ok(Math.hypot(p.socket.x - c.x, p.socket.z - c.z) - p.dome.radius < 1e-6, 'the socket off the dome\'s edge');
      assert.ok(Math.abs(p.length - (Math.hypot(gen.x - c.x, gen.z - c.z) - p.dome.radius)) < 1e-6);
      for (let v = 0; v < p.positions.length; v += 3) {
        const [x, y, z] = p.positions.slice(v, v + 3);
        assert.ok(Math.abs(y - sim.terrain.surfaceAt(x, z)) < 2, `a line ${(y - sim.terrain.surfaceAt(x, z)).toFixed(1)} off the ground`);
      }
      const first = p.lines.slice(0, 3), last = p.lines.slice(-3);
      assert.equal(first[0], 0);
      assert.ok(Math.abs(last[0] - p.length) < 1e-6);
      const startX = (p.positions[0] + p.positions[3]) / 2, startZ = (p.positions[2] + p.positions[5]) / 2; // its first sample's middle
      assert.ok(Math.hypot(startX - gen.x, startZ - gen.z) < 1e-6, 'the line does not start at its generator');
    }
  }
});

test('the lines are one mesh; the generator wears the dome colour, its line flickers when shot and runs fast while the dome is down', () => {
  const sim = inRun('city', 8, 1), root = new Group(), meshes = new Map();
  const glows = new Map();
  const domes = createDomes(sim, root, (ship) => meshes.get(ship.id) ?? null);
  for (const d of sim.domes) meshes.set(d.sources[0].id, { userData: { setGlow: (v) => glows.set(d.sources[0].id, v) } });
  const lines = root.children.filter((c) => c.name === 'domeLines');
  assert.equal(lines.length, 1, 'not one mesh for every line');
  const flow = lines[0].material.uniforms.uFlow.value, look = lines[0].material.uniforms.uLook.value;
  const dome = sim.domes[0], gen = sim.enemies.find((e) => e.id === dome.sources[0].id);
  assert.equal(domes.palette(gen).glow, DOME_COLOR);
  const guard = sim.enemies.find((e) => e.alive && e.role !== 'generator');
  assert.equal(domes.palette(guard), guard.palette);

  domes.update(0.1, 0);
  assert.equal(flow[0].w, 0);
  assert.ok(glows.has(dome.sources[0].id), 'its generator was not lit with its line');
  domes.struck({ targetId: gen.id });
  domes.update(0.01, 0.01);
  assert.ok(flow[0].w > 0.9, 'a shot generator did not flicker its line');
  domes.hit({ center: dome.center, pos: dome.center.clone().add(new Vector3(0, dome.radius, 0)) });
  domes.update(0.05, 0.06);
  assert.ok(flow[0].z > 0 && flow[0].z < look[0].z, 'no pulse home');

  const clock = flow[0].x;
  strainStop(dome, dome.breakAt);
  domes.broke({ center: dome.center });
  domes.update(0.1, 0.2);
  assert.ok(flow[0].x - clock > 0.15, 'a broken dome\'s line did not run fast');
  domes.update(SHATTER, 1);
  const shell = root.getObjectByName('domes').children.find((c) => c.position.distanceTo(dome.center) < 1e-6);
  assert.equal(shell.visible, false, 'a broken dome still shows');
  domes.dispose();
});

test("a rooftop relay's line runs over its roof to the edge, down its side, then along the street to its own socket", () => {
  const sim = inRun('city', 11, 2), dome = sim.domes.find((d) => d.sources.length > 1);
  assert.ok(dome, 'no network in this city');
  const plans = planLines(sim).filter((p) => p.dome === dome);
  assert.equal(plans.length, dome.sources.length);
  const sockets = plans.map((p) => p.socket);
  assert.ok(sockets.every((a, i) => sockets.every((b, j) => i === j || a.distanceTo(b) > 1)), 'two lines share a socket');
  for (const p of plans.filter((q) => q.source.roof)) {
    const { top, edge } = p.source.roof, from = p.source.from;
    const first = [(p.positions[0] + p.positions[3]) / 2, p.positions[1], (p.positions[2] + p.positions[5]) / 2];
    assert.ok(Math.hypot(first[0] - from.x, first[2] - from.z) < 1e-6 && Math.abs(first[1] - top) < 1, 'it does not start at its relay, on the roof');
    const mids = [];
    for (let v = 0; v < p.positions.length; v += 6) mids.push([(p.positions[v] + p.positions[v + 3]) / 2, p.positions[v + 1], (p.positions[v + 2] + p.positions[v + 5]) / 2]);
    const atEdge = mids.filter(([x, , z]) => Math.hypot(x - edge.x, z - edge.z) < 1e-6);
    assert.ok(atEdge.some(([, y]) => Math.abs(y - top) < 1) && atEdge.some(([x, y, z]) => Math.abs(y - sim.terrain.surfaceAt(x, z)) < 2), 'it does not drop down the roof\'s edge');
    const street = mids.filter(([x, , z]) => Math.hypot(x - from.x, z - from.z) > Math.hypot(edge.x - from.x, edge.z - from.z) + 1);
    assert.ok(street.length > 3 && street.every(([x, y, z]) => Math.abs(y - sim.terrain.surfaceAt(x, z)) < 2), 'it leaves the ground on the street');
  }
});

test('a dome dims a step for each source lost, and stands while any does', () => {
  const sim = inRun('city', 11, 2), root = new Group(), domes = createDomes(sim, root);
  const dome = sim.domes.find((d) => d.sources.length > 1), shell = root.getObjectByName('domes').children.find((c) => c.position.distanceTo(dome.center) < 1e-6);
  domes.update(0.1, 0);
  const full = shell.material.uniforms.uGlow.value;
  powerLost(dome, dome.sources[0].id);
  domes.update(0.1, 0.1);
  const dimmed = shell.material.uniforms.uGlow.value;
  assert.ok(dimmed < full * 0.9 && dimmed > full * 0.3, `${full} → ${dimmed}`);
  assert.ok(shell.visible);
  domes.dispose();
});

test('the HUD teaches both ways through a dome, and says when one breaks and comes back', () => {
  assert.equal(shieldedText({ generator: true, relays: 0 }), 'SHIELDED · FIND ITS GENERATOR');
  assert.equal(shieldedText({ generator: false, relays: 3 }), 'SHIELDED · FIND ITS 3 RELAYS', 'a network names its relays'); // more in domesources.test.js
  const first = messageFor({ type: 'domeHit', owner: 'player', generator: true, relays: 0 }, {});
  assert.deepEqual([first.kit.text, first.kit.seconds, first.news.text], ['SHIELDED · FIND ITS GENERATOR', 4, 'HEAVY FIRE BREAKS THE DOME TOO']);
  assert.ok(GENERATOR_BLINK >= 3 && GENERATOR_BLINK <= 5, 'a few seconds of blinking');
  assert.equal(newsSaid({ type: 'domeBreak' }), 'SHIELD DOME BROKEN · STRIKE BEFORE IT RETURNS');
  assert.equal(newsSaid({ type: 'domeBack', guarding: true }), 'SHIELD DOME BACK UP');
});
