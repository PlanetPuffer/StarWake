// The Gate's signs are seen (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Warnings"): in fights flown by hands that know
// only what they see, the whole of every sign at you is on the screen, or the HUD's arrow to it blinks at the edge, on its side.
import { test } from 'node:test';
import { BOSS_PHASES } from '../src/sim/boss.js';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { ATTACKS } from '../src/sim/gateattacks.js';
import { BASE_FOV, createChaseRig, updateChaseCamera } from '../src/render/camera.js';
import { projectToScreen } from '../src/ui/aim.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { flyBoss } from './bossquarrykit.js';
import { heeder } from './gateways.js';
import { DT } from './simkit.js';

const inView = (s) => s.inFront && s.x >= 0 && s.x <= WIDE && s.y >= 0 && s.y <= HIGH;
const WIDE = 1280, HIGH = 720, EVERY = 3; // steps from one look to the next

/** The game's own HUD: `(sim, camera)` draws a frame of it: whether an arrow to the boss blinks in it, on the side it is on. */
async function drawnHud() {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {};
  Object.assign(globalThis.window, { innerWidth: WIDE, innerHeight: HIGH });
  const { createHud } = await import('../src/ui/hud.js'), root = document.createElement('div'), hud = createHud(root), view = { poseOf: (x) => x.flight };
  return (sim, camera) => {
    hud.update(sim, view, camera, 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [], tell: null, seconds: 0 });
    const [arrow] = root.querySelectorAll('.arrow-tail').filter((e) => e.classList.contains('arrow-boss') && e.style.display !== 'none');
    if (!arrow) return false;
    const s = projectToScreen(sim.boss.flight.position, camera, WIDE, HIGH), [x, y] = arrow.getAttribute('transform').match(/-?[\d.]+/g).map(Number);
    return ((s.x - WIDE / 2) * (x - WIDE / 2) + (s.y - HIGH / 2) * (y - HIGH / 2)) * (s.inFront ? 1 : -1) > 0;
  };
}

test('the whole of every sign of its at you is on the screen, or its arrow blinks at the edge on its side', async () => {
  const blinks = await drawnHud(), came = {}, unseen = [];
  let looks = 0, off = 0;
  for (const stage of [1, 2, 3, 4, 5]) for (const hands of ['average', 'good']) for (const seed of [1, 2, 3]) {
    const camera = new PerspectiveCamera(BASE_FOV, WIDE / HIGH, 0.1, 1e5), rig = createChaseRig(), seen = new Set();
    let k = 0;
    flyBoss({ boss: 'greatgate', arena: BATTLE_ARENA_RADIUS, number: 12, wing: 0, mates: 0, tier: 'regular', hands: heeder(hands), seed, roster: seed, seconds: 70, level: 5, watch(sim) {
      const { boss, player } = sim, { flight } = player;
      if (!boss?.alive) return;
      if (k === 0 && stage > 1) sim.wearGate(stage, true);
      boss.dmg.hull = Math.max(boss.dmg.hull, (stage < 5 ? BOSS_PHASES.greatgate[stage].at + 0.02 : boss.ai.whole === null && k > 2400 ? 0 : 0.1) * boss.dmg.hullMax);
      updateChaseCamera(camera, rig, flight.position, flight.quaternion, DT, 0, 0);
      const { act } = boss.ai;
      if (k++ % EVERY || act?.mode !== 'tell' || act.who !== player) return;
      if (!seen.has(act.fire)) { seen.add(act.fire); came[act.fire.kind] = (came[act.fire.kind] ?? 0) + 1; }
      camera.updateMatrixWorld();
      const there = inView(projectToScreen(boss.flight.position, camera, WIDE, HIGH)), marked = blinks(sim, camera);
      looks++;
      if (!there) off++;
      if (there === marked) unseen.push(`the ${act.what} ${act.t.toFixed(1)} s in, stage ${stage}, ${hands}, seed ${seed}`);
    } });
  }
  assert.deepEqual(unseen, [], 'on the screen, or marked');
  assert.ok(off > 0.1 * looks, `out of view in ${off} of ${looks} looks: there is something to mark`);
  assert.equal(Object.keys(came).length, Object.keys(ATTACKS).length + 1, `each came: ${JSON.stringify(came)}`); // (the barrel has two)
});
