// The Bastion in a fleet fight (see the fleet battles design's "Built: PR 2" and the capital ships design's "Built:
// PR 3"): it trades broadsides with the Meridian from its own main batteries, its forge core is what lies exposed when
// its bar is down (struck from above, down the canyon it sits in, not from its flank), and it breaks up into sections
// of its own solids.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { BREAKUP_TIME, BROADSIDE_DAMAGE } from '../src/sim/capitalfight.js';
import { hullPoint } from '../src/sim/boss.js';
import { mainGuns } from '../src/sim/mainguns.js';
import { BASTION } from '../src/gen/capitalplan.js';
import { DT, arena, controls, run } from './simkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const ALONG = new Quaternion();
const at = (cap, local) => hullPoint(cap, new Vector3(...local), new Vector3());

/** A Bastion and a Meridian flank to flank, the Bastion's bar on its last broadside, run until its core is exposed. */
function exposedBastion(seed = 5) {
  const sim = arena({}, {}, seed);
  const bastion = sim.warpCapital(new Vector3(-550, 0, -900), ALONG, 'bastion', { hull: BROADSIDE_DAMAGE / 7000 });
  const meridian = sim.warpCapital(new Vector3(550, 0, -900), ALONG, 'meridian', { hull: 1 });
  sim.player.flight.position.set(0, 600, 0);
  for (const c of [bastion, meridian]) c.guns.reload = 8; // fired once they are at their fight's steady turn
  const events = run(sim, CAPITAL_ARRIVAL, () => controls(sim)), poses = new Map(); // each event's Bastion pose, as it came
  for (let i = 0; i < 14 / DT && !bastion.core; i++) {
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) {
      events.push(e);
      poses.set(e, { position: bastion.flight.position.clone(), quaternion: bastion.flight.quaternion.clone() });
    }
  }
  assert.ok(bastion.core, 'its core is exposed');
  return { sim, bastion, meridian, events, poses };
}

test('a Meridian and a Bastion trade broadsides, the Bastion\'s shells leaving from its own main batteries', () => {
  const { bastion, events, poses } = exposedBastion();
  const fired = typed(events, 'broadside').filter((b) => b.id === bastion.id);
  assert.ok(fired.length >= 1, 'it fired');
  const pose = poses.get(fired[0]);
  for (const s of fired[0].shots) {
    const local = s.from.clone().sub(pose.position).applyQuaternion(pose.quaternion.clone().invert());
    assert.ok(mainGuns(BASTION).some((g) => Math.abs(local.distanceTo(g.pivot) - g.length) < 12), `from a muzzle: ${local.toArray().map((v) => v.toFixed(1))}`);
  }
  const exposed = typed(events, 'coreExposed').find((e) => e.id === bastion.id), then = poses.get(exposed);
  const core = new Vector3(...BASTION.core).applyQuaternion(then.quaternion).add(then.position);
  assert.ok(exposed.pos.distanceTo(core) < 1, 'its forge core lies exposed (the pose a step on)');
});

test('finished, it breaks up into sections of its own solids, laid along its length; its doors go with its hull', () => {
  const { sim, bastion } = exposedBastion();
  bastion.fall.finish();
  const events = run(sim, BREAKUP_TIME + 0.1, () => controls(sim));
  assert.equal(typed(events, 'capitalBreak').length, 1);
  assert.ok(!sim.capitals.includes(bastion));
  const sections = sim.capitalWrecks;
  assert.ok(sections.length >= 3, `${sections.length} sections`);
  assert.equal(sections.reduce((n, s) => n + s.solids.length, 0), BASTION.solids.length, 'every solid of its plan in one section, none of its doors');
  const ends = sections.map((s) => s.flight.position.clone().sub(bastion.flight.position).dot(new Vector3(0, 0, 1).applyQuaternion(bastion.flight.quaternion)));
  assert.ok(Math.max(...ends) - Math.min(...ends) > BASTION.length * 0.5, 'laid along its length');
});
