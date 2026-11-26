// The detaching part (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), on a host that isn't
// the Ironmaw: a dreadnought whose broadside batteries' mounts are made to detach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { scanMark } from '../src/ui/hud.js';
import { DT, arena, controls, landed } from './simkit.js';

/** A dreadnought 500 ahead whose broadsides ride detaching mounts, each a socket (as the world makes one of a plan's). */
function host() {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'dreadnought'));
  const plans = bossParts(boss.plan, boss.look);
  boss.parts.forEach((p, i) => {
    if (p.role !== 'broadside') return;
    p.mount.detach = true;
    boss.sockets.push({ part: { ...plans[i], mount: { ...plans[i].mount, detach: true } }, ship: p, down: null });
  });
  return { sim, boss, batteries: boss.parts.filter((p) => p.role === 'broadside') };
}
const steps = (sim, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT, controls(sim)); sim.drainEvents(); };
const blipsOf = (sim) => radarBlips(sim, sim.player.flight, [], createBlips());

test('a launched part is free: it leaves along its mount, flies off its socket, and is no longer pinned', () => {
  const { sim, boss, batteries } = host();
  const [b] = batteries;
  const offset = () => b.flight.position.clone().sub(boss.flight.position).applyQuaternion(boss.flight.quaternion.clone().invert());
  const before = offset();
  assert.equal(sim.launchPart(boss), b, 'the first riding');
  assert.equal(b.mount.free, true);
  assert.ok(b.flight.velocity.clone().sub(boss.flight.velocity).normalize().dot(b.mount.up) > 0.99);
  steps(sim, 1);
  assert.ok(offset().distanceTo(before) > 5, 'off its socket');
  assert.equal(batteries.filter((x) => !x.mount.free).length, batteries.length - 1, 'the rest still ride');
});

test('a free part is marked as its own ship: on the radar and in a scan, where a riding one is not', () => {
  const { sim, boss, batteries } = host();
  const riding = blipsOf(sim);
  assert.equal(scanMark(batteries[0]), null, 'riding: its host is marked');
  sim.launchPart(boss);
  assert.equal(blipsOf(sim), riding + 1);
  assert.equal(scanMark(batteries[0]), 'shown');
});

test('a socket whose part has no rebuild stays empty; a free part dies with its host', () => {
  const { sim, boss, batteries } = host();
  assert.equal(ROLE_STATS.broadside.rebuild, undefined);
  const [b, other] = batteries;
  const n = boss.parts.length;
  b.dmg.hull = 0.001;
  b.dmg.shield = 0;
  sim.projectiles.spawn({ pos: b.flight.position.clone().addScaledVector(b.mount.up, 20), vel: b.mount.up.clone().multiplyScalar(-800), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  steps(sim, 0.2);
  assert.equal(b.alive, false);
  steps(sim, 30);
  assert.equal(boss.parts.length, n, 'never rebuilt');
  sim.launchPart(boss);
  assert.equal(other.mount.free, true);
  for (const g of boss.parts) if (g.role === 'vent') { g.dmg.hull = 0.001; g.dmg.shield = 0; }
  boss.dmg.hull = 0.001;
  boss.dmg.shield = 0;
  sim.killAllEnemies();
  assert.equal(boss.alive, false);
  assert.equal(other.alive, false, 'gone with it');
});
