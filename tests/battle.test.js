// The fleet battle's rules (the fleet battles design, §3 and §4, "Built: PR 3"): the fleets' complement, the tug of
// war's gun scale, the rank perks on your side's ships and a bomber's mark. Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {
  BOMBER_ROLES, DEFENCE_GAIN, ENGINE_LOSS, FLEET_ROUNDS, LEADER_HULL, SQUAD, TIER_HULL, bombTarget, defencesDown, fleetGroups, gunScale, isDefence, perkHull,
} from '../src/sim/battle.js';
import { GUN_FLOOR } from '../src/sim/capitalfight.js';
import { rankPerks } from '../src/sim/ranks.js';

const whole = { silent: new Set(), fallen: new Set() }; // a capital with no section silenced or fallen
const part = (role, hull, alive = true, at = [0, 0, 0]) => ({ role, mount: { section: 0, host: whole, up: new Vector3() }, alive, hidden: false, dmg: { hullMax: hull }, flight: { position: new Vector3(...at) } });

test('a fleet carries about thirty ships, a fifth of them bombers, the same for both sides', () => {
  const groups = fleetGroups();
  const ships = groups.reduce((n, g) => n + g.count, 0), bombers = groups.filter((g) => BOMBER_ROLES.includes(g.role)).reduce((n, g) => n + g.count, 0);
  assert.equal(ships, 30);
  assert.equal(bombers, 2 * FLEET_ROUNDS);
  assert.deepEqual(fleetGroups(), groups, 'one plan, whichever side');
  const more = fleetGroups(1);
  assert.equal(more.reduce((n, g) => n + g.count, 0), 30 + SQUAD.count, "a General's extra squad");
});

test('the defences are every part but bays and engines, counted down by their hull', () => {
  assert.ok(isDefence({ role: 'pdturret' }) && isDefence({ role: 'emitter' }) && isDefence({ role: 'battery' }));
  assert.ok(!isDefence({ role: 'bay' }) && !isDefence({ role: 'engine' }));
  const cap = { parts: [part('pdturret', 50, false), part('pdturret', 50), part('emitter', 100), part('bay', 140, false), part('engine', 260, false)] };
  assert.equal(defencesDown(cap), 50 / 200);
});

test("a capital's guns scale up with its foe's defences down and down with its own engines lost, never below the floor; crippled at the floor", () => {
  const foe = { parts: [part('pdturret', 50, false), part('pdturret', 50)] };
  const cap = { crippled: false, drive: 1, parts: [] };
  assert.equal(gunScale(cap, { parts: [part('pdturret', 50)] }), 1);
  assert.equal(gunScale(cap, foe), 1 + DEFENCE_GAIN * 0.5);
  assert.equal(gunScale({ ...cap, drive: 0 }, { parts: [part('pdturret', 50)] }), Math.max(GUN_FLOOR, 1 - ENGINE_LOSS));
  assert.equal(gunScale({ ...cap, crippled: true }, foe), GUN_FLOOR);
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

test('a bomber marks the nearest part it can hurt', () => {
  const near = part('emitter', 100, true, [10, 0, 0]), shut = part('bay', 140, true, [5, 0, 0]), far = part('emitter', 100, true, [90, 0, 0]);
  const cap = { parts: [part('pdturret', 50, false, [1, 0, 0]), shut, near, far] };
  assert.equal(bombTarget(cap, new Vector3(), (p) => p !== shut), near);
  assert.equal(bombTarget({ parts: [] }, new Vector3(), () => true), null);
});

test('a bomber goes for the defences first, then the bays, its engines last, whatever is nearer', () => {
  const engine = part('engine', 260, true, [1, 0, 0]), bay = part('bay', 140, true, [5, 0, 0]), turret = part('pdturret', 50, true, [50, 0, 0]);
  const open = () => true;
  assert.equal(bombTarget({ parts: [engine, bay, turret] }, new Vector3(), open), turret);
  turret.alive = false;
  assert.equal(bombTarget({ parts: [engine, bay, turret] }, new Vector3(), open), bay);
  bay.alive = false;
  assert.equal(bombTarget({ parts: [engine, bay, turret] }, new Vector3(), open), engine);
});
