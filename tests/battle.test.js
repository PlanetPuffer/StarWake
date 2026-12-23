// The fleet battle's rules (the fleet battles design, §3 and §4, "Built: PR 3"): the tug of war's gun scale and the
// rank perks on your side's ships (the fleets themselves: fleetjobs.test.js). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {
  DEFENCE_GAIN, ENGINE_LOSS, LEADER_HULL, TIER_HULL, defencesDown, gunScale, isDefence, perkHull,
} from '../src/sim/battle.js';
import { GUN_FLOOR } from '../src/sim/capitalfight.js';
import { rankPerks } from '../src/sim/ranks.js';

const whole = { silent: new Set(), fallen: new Set() }; // a capital with no section silenced or fallen
const part = (role, hull, alive = true, at = [0, 0, 0]) => ({ role, mount: { section: 0, host: whole, up: new Vector3() }, alive, hidden: false, dmg: { hullMax: hull }, flight: { position: new Vector3(...at) } });

test('the defences are every part but bays and engines, counted down by their hull', () => {
  assert.ok(isDefence({ role: 'pdturret' }) && isDefence({ role: 'emitter' }) && isDefence({ role: 'battery' }));
  assert.ok(!isDefence({ role: 'bay' }) && !isDefence({ role: 'engine' }));
  const cap = { parts: [part('pdturret', 50, false), part('pdturret', 50), part('emitter', 100), part('bay', 140, false), part('engine', 260, false)] };
  assert.equal(defencesDown(cap), 50 / 200);
});

test("a capital's guns scale up with its foe's defences down and down with its own engines lost, never below the floor, crippled or not", () => {
  const foe = { parts: [part('pdturret', 50, false), part('pdturret', 50)] };
  const cap = { crippled: false, drive: 1, parts: [] };
  assert.equal(gunScale(cap, { parts: [part('pdturret', 50)] }), 1);
  assert.equal(gunScale(cap, foe), 1 + DEFENCE_GAIN * 0.5);
  assert.equal(gunScale({ ...cap, drive: 0 }, { parts: [part('pdturret', 50)] }), Math.max(GUN_FLOOR, 1 - ENGINE_LOSS));
  assert.equal(gunScale({ ...cap, crippled: true }, foe), gunScale(cap, foe), 'its engines and its foe count, crippled or not');
});

test("the rank perks make your side's fleet ships tougher: a tier, the bombers, an elite leader; a rival's none", () => {
  assert.equal(perkHull('dart', null, true), 1);
  assert.equal(perkHull('dart', rankPerks(0), true), 1);
  const gm = rankPerks(10);
  assert.equal(perkHull('dart', gm, false), TIER_HULL.regular);
  assert.equal(perkHull('dart', gm, true), TIER_HULL.regular * LEADER_HULL);
  assert.equal(perkHull('frigate', gm, false), TIER_HULL.regular * gm.bomberHull);
  assert.equal(perkHull('frigate', gm, true, true), TIER_HULL.regular, 'an escort is no bomber and leads no squad');
});
