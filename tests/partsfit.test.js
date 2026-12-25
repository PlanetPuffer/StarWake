// A boss's and a capital's parts fit where they are mounted, at every look (their sizes: src/gen/shipplan.js
// ROLE_RADIUS and the turrets' shares of their hosts): what is hit of one never reaches another, its guns stand clear
// of the hull whichever way they fire, a capital's bay fits its slot, behind its door, and the mounts drawn on
// a capital without parts are the size of the parts that would stand there.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { createMount, hullGap, hullOf, pin } from '../src/sim/boss.js';
import { bossParts, mountOn } from '../src/sim/bossparts.js';

const HIT_SCALE = 0.9; // bolts hit inside 90% of a ship's bounding radius (world HIT_SCALE)
const LOOKS = Array.from({ length: 40 }, (_, i) => i + 1);
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);

/** `role`'s host at look `look` in space, at the origin, with every part seated on it as the sim pins them, its rings (a ringfort's) turned `spin` their ways. */
function seated(role, look, spin = 0) {
  const plan = CAPITAL_PLANS[role] ?? planShip(createRng(look), role);
  const host = { plan, hull: hullOf(plan), radius: plan.radius, flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } };
  const ships = [];
  for (const p of bossParts(plan, look)) {
    const ship = { role: p.role, plan: p.plan, radius: p.plan.radius, hull: hullOf(p.plan), flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } };
    ship.mount = createMount(host, mountOn(p.mount, ships));
    ship.mount.spin += ship.mount.turn * spin;
    pin(ship);
    ships.push(ship);
  }
  return { host, ships };
}

const HOSTS = [...Object.keys(CAPITAL_PLANS), 'carrier', 'dreadnought', 'arsenal', 'ringfort', 'maelstrom'];
const SMALL = new Set(['pdturret', 'terracegun', 'bay', 'engine', 'emitter', 'firenode', 'coolant', 'turret', 'broadside', 'hangar', 'vent', 'pylon', 'clamp', 'hatch', 'rockets']);

for (const role of HOSTS) {
  test(`${role}: no part's hit sphere reaches another's`, () => {
    for (const look of LOOKS) for (const spin of role === 'ringfort' ? [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8] : [0]) {
      const parts = seated(role, look, spin).ships.filter((p) => SMALL.has(p.role));
      assert.ok(parts.length > 4);
      parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
        const gap = a.flight.position.distanceTo(b.flight.position) - HIT_SCALE * (a.radius + b.radius);
        assert.ok(gap > 0, `look ${look}: a ${a.role} and a ${b.role} overlap by ${(-gap).toFixed(1)}`);
      }));
    }
  });
}

test("a ringfort's pylons stand clear of its rings all the way round their turn", () => {
  for (const look of LOOKS) for (let k = 0; k < 48; k++) {
    const { ships } = seated('ringfort', look, (k * Math.PI) / 24), rings = ships.filter((s) => s.role === 'ring');
    assert.equal(rings.length, 2);
    for (const p of ships.filter((s) => s.role === 'pylon')) for (const r of rings) {
      const gap = hullGap(r, p.flight.position) - HIT_SCALE * p.radius;
      assert.ok(gap > 0, `look ${look}: a pylon ${(-gap).toFixed(2)} into a ring`);
    }
  }
});

/** Every muzzle of `ship`'s guns in the world, its mount turned `yaw` and tilted `pitch` from rest. */
function muzzles(ship, yaw, pitch) {
  const m = ship.plan.pivots[0], at = new Vector3(...m.at), turn = new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(X, pitch));
  return ship.plan.guns.map((g) => new Vector3(...g).sub(at).applyQuaternion(turn).add(at).applyQuaternion(ship.flight.quaternion).add(ship.flight.position));
}

for (const role of ['meridian', 'bastion', 'carrier', 'dreadnought', 'ringfort', 'maelstrom']) {
  test(`${role}: its turrets stand on it, their muzzles clear of it whichever way they turn, over all they fire at`, () => {
    for (const look of LOOKS) {
      const { host, ships } = seated(role, look);
      for (const p of ships.filter((s) => ['pdturret', 'terracegun', 'turret'].includes(s.role))) {
        const on = p.mount.on ?? host; // the hull, or the ring it rides
        for (let k = 0; k < 12; k++) for (const pitch of [Math.asin(p.mount.cone), 0.7, 1.2]) for (const at of muzzles(p, (k * Math.PI) / 6, pitch)) {
          const gap = hullGap(on, at);
          assert.ok(gap > 0, `look ${look}: a ${p.role}'s muzzle ${gap.toFixed(2)} in the hull`);
        }
        assert.ok(hullGap(on, p.flight.position) > 0, `look ${look}: a ${p.role} sunk in the hull`);
        const foot = hullGap(on, p.mount.offset.clone().applyQuaternion(on.flight.quaternion).add(on.flight.position)); // the middle of its base
        assert.ok(Math.abs(foot) < 0.5 * p.radius, `look ${look}: a ${p.role} stands ${foot.toFixed(1)} off its mount`);
      }
    }
  });
}

test("a capital's bay fits its slot: inside its mouth all round, and behind its door", () => {
  for (const [name, plan] of Object.entries(CAPITAL_PLANS)) for (const look of LOOKS) {
    for (const p of seated(name, look).ships.filter((s) => s.role === 'bay')) {
      const b = plan.bays[p.mount.bay], depth = plan.doors.length ? 2 * plan.doors[0].half[0] : 0;
      const wide = Math.max(...p.plan.parts.map((q) => Math.abs(q.pos[0]) + q.size[0] / 2)), tall = Math.max(...p.plan.parts.map((q) => Math.abs(q.pos[1]) + q.size[1] / 2));
      assert.ok(wide < b.half[2] && tall < b.half[1], `${name} look ${look}: ${wide.toFixed(1)} by ${tall.toFixed(1)} in ${b.half[2]} by ${b.half[1]}`);
      const reach = Math.max(...p.plan.parts.map((q) => q.size[2] / 2 - q.pos[2])) + Math.abs(p.flight.position.x) - (Math.abs(b.center[0]) - b.half[0]);
      assert.ok(reach < 2 * b.half[0] - depth, `${name} look ${look}: ${reach.toFixed(1)} deep`);
      assert.ok(HIT_SCALE * p.radius <= Math.min(b.half[1], b.half[2]), 'its hit sphere is wider than its mouth');
    }
  }
});

test("a capital's engine fits its nozzle, its emitter its ring, and its guns' mounts are the size of its guns", () => {
  for (const plan of Object.values(CAPITAL_PLANS)) {
    const nozzle = plan.solids.find((s) => s.part === 'nozzle')?.radius; // the Hive-ark's bladders have none
    if (nozzle) assert.ok(ROLE_RADIUS.engine[1] < nozzle);
    for (const r of plan.rings) assert.ok(ROLE_RADIUS.emitter[1] < r.half, 'an emitter wider than its ring');
    for (const [kind, role] of [['pd', 'pdturret'], ['terrace', 'terracegun']]) {
      for (const m of plan.mounts.filter((x) => x.kind === kind)) assert.equal(m.size, ROLE_RADIUS[role][1], `${kind} mount`);
    }
  }
});
