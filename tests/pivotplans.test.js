// The gun mounts the plans declare (see src/sim/pivots.js): the bosses' turrets and batteries, the ringfort's cannons, the
// ground guns, the gunboat's domes, and the fixed launchers of the frigate and the dreadnought.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, planSideShip } from '../src/gen/sidekits.js';
import { barrel, createPivots, gunLocal, pivotPoint } from '../src/sim/pivots.js';
import { PIVOT_ROLES as ROLES, fixedMount } from './pivotkit.js';

/** The height of a box or chamfer part's top over ship z (its taper narrowing it toward the front). */
function deckAt(p, z) {
  const t = Math.min(1, Math.max(0, (z - p.pos[2]) / p.size[2] + 0.5)), [fx, fy] = p.taper ?? [1, 1];
  return [p.pos[1] + (p.size[1] / 2) * (fy + (1 - fy) * t), (p.size[0] / 2) * (fx + (1 - fx) * t)];
}

/** The nearest point to `c` on the segment from `a` to `b`. */
const nearest = (a, b, c) => {
  const ab = b.clone().sub(a), t = Math.min(1, Math.max(0, c.clone().sub(a).dot(ab) / ab.lengthSq()));
  return a.clone().addScaledVector(ab, t);
};

/** Whether a gunboat's mount sits under its belly (it yaws about -Y). */
const belly = (v) => v.up?.[1] === -1;

/** A gunboat of `seed`'s plan, its own or `side`'s, posed at the origin, its mounts at rest. */
function boatAt(seed, side = null) {
  const plan = side ? planSideShip(createRng(seed), 'gunboat', side) : planShip(createRng(seed), 'gunboat');
  return { plan, at: `gunboat seed ${seed} (${plan.design})`, ship: { plan, pivots: createPivots(plan), flight: { position: new Vector3(), quaternion: new Quaternion() } } };
}

/** Forty gunboats of each look: their own and each side's. */
const boats = () => [null, ...RAIDER_SIDES].flatMap((side) => Array.from({ length: 40 }, (_, seed) => boatAt(seed, side)));

test("each of a gunboat's domes sits on its hull: its ring on the deck (the belly's under the belly), its dome and mount standing out of it", () => {
  for (const { plan, at } of boats()) {
    const hull = plan.parts.find((x) => x.kind === 'hull');
    plan.pivots.forEach((v, k) => {
      const out = belly(v) ? -1 : 1, [x, , z] = v.at;
      const surface = out > 0 ? deckAt(hull, z)[0] : 2 * hull.pos[1] - deckAt(hull, z)[0]; // its deck, or its underside
      const ring = plan.parts.find((p) => p.kind === 'turret' && p.shape === 'ring' && p.pos[0] === x && p.pos[2] === z);
      const dome = plan.parts.find((p) => p.kind === 'turret' && p.shape === 'sphere' && p.pivot === k);
      const where = `${at}, dome ${k}`;
      assert.ok(ring && dome, `${where}: its ring and dome`);
      const u = ring.size[0]; // the design's unit as planned (its ring is 1 across)
      assert.ok(Math.abs(ring.pos[1] - (surface + 0.02 * u * out)) < 1e-9, `${where}: its ring ${(ring.pos[1] - surface).toFixed(3)} off the hull`);
      assert.ok(Math.abs(dome.pos[1] - (surface + 0.1 * u * out)) < 1e-9, `${where}: its dome ${(dome.pos[1] - surface).toFixed(3)} off the hull`);
      assert.ok(Math.abs(v.at[1] - (surface + 0.35 * u * out)) < 1e-9, `${where}: its mount ${(v.at[1] - surface).toFixed(3)} off the hull`);
      assert.deepEqual([dome.pos[0], dome.pos[2]], [x, z], `${where}: its dome over its mount`);
    });
  }
});

test("a gunboat's barrels clear its deck, its other dome and its bridge at every turn its domes can take", () => {
  for (const { plan, at, ship } of boats()) {
    const hull = plan.parts.find((x) => x.kind === 'hull'), bridge = plan.parts.find((x) => x.kind === 'bridge');
    const domes = plan.parts.filter((x) => x.kind === 'turret' && x.shape === 'sphere' && !belly(plan.pivots[x.pivot])); // the belly's is a hull's depth away
    plan.pivots.forEach((v, k) => {
      if (belly(v)) return; // its own test, below
      const [lo, hi] = v.pitch;
      const clear = Math.max(...plan.parts.filter((x) => x.kind === 'gun' && x.pivot === k).map((x) => x.size[0])) / 2; // its widest gun part
      for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 18) for (const pitch of [lo, lo / 2, 0, 0.5, hi]) {
        Object.assign(ship.pivots[k], { yaw, pitch });
        const from = pivotPoint(ship, k, new Vector3());
        for (const g of v.guns) {
          const tip = gunLocal(ship, g, new Vector3()), where = `${at}, dome ${k} at ${(yaw * 57.3).toFixed(0)}°, ${(pitch * 57.3).toFixed(0)}° up`;
          const [deck, half] = deckAt(hull, tip.z);
          if (Math.abs(tip.z - hull.pos[2]) < hull.size[2] / 2 && Math.abs(tip.x) < half) assert.ok(tip.y - deck >= clear, `${where}: its muzzle ${(deck - tip.y).toFixed(3)} into the deck`);
          for (const d of domes) {
            if (d.pivot === k) continue;
            const c = new Vector3(...d.pos);
            assert.ok(nearest(from, tip, c).distanceTo(c) >= d.size[0] / 2 + clear, `${where}: its barrel into the other dome`);
          }
          for (let i = 0; i <= 10; i++) {
            const q = from.clone().lerp(tip, i / 10);
            const inside = [0, 1, 2].every((j) => Math.abs(q.getComponent(j) - bridge.pos[j]) < bridge.size[j] / 2 + clear);
            assert.ok(!inside, `${where}: its barrel into the bridge`);
          }
        }
      }
    });
  }
});

/** Whether ship point `q` lies in part `p`: its box (a tapered part's narrowed along it, a ring laid flat turned), either side if mirrored. */
function inside(p, q) {
  const flat = Math.abs(p.rot?.[0] ?? 0) > 1, size = flat ? [p.size[0], p.size[2], p.size[1]] : p.size;
  const t = Math.min(1, Math.max(0, (q.z - p.pos[2]) / size[2] + 0.5)), [fx, fy] = p.taper ?? [1, 1];
  const hw = (size[0] / 2) * (fx + (1 - fx) * t), hh = (size[1] / 2) * (fy + (1 - fy) * t), x = p.mirror ? Math.abs(q.x) : q.x;
  return Math.abs(x - p.pos[0]) < hw && Math.abs(q.y - p.pos[1]) < hh && Math.abs(q.z - p.pos[2]) < size[2] / 2;
}

test("a gunboat's belly dome clears its belly at every turn, and fires through no part of its ship", () => {
  for (const { plan, at, ship } of boats()) {
    const k = plan.pivots.findIndex(belly), v = plan.pivots[k];
    assert.ok(k >= 0, `${at}: a belly dome`);
    assert.deepEqual(v.pitch, [0, Math.PI / 2], `${at}: from level with its belly to straight down`);
    const hull = plan.parts.find((x) => x.kind === 'hull');
    const bottom = (z) => 2 * hull.pos[1] - deckAt(hull, z)[0]; // the hull's underside at ship z
    assert.ok(v.at[1] < bottom(v.at[2]), `${at}: under the hull`);
    const clear = Math.max(...plan.parts.filter((x) => x.kind === 'gun' && x.pivot === k).map((x) => x.size[0])) / 2; // its widest gun part
    const others = plan.parts.filter((x) => x.pivot !== k && x.kind !== 'eye' && x.kind !== 'gun'); // what its shots could pass through
    const [lo, hi] = v.pitch, pitches = Array.from({ length: 19 }, (_, i) => lo + ((hi - lo) * i) / 18); // its limits, and every 5° between
    for (let yaw = -Math.PI; yaw < Math.PI; yaw += Math.PI / 18) for (const pitch of pitches) {
      Object.assign(ship.pivots[k], { yaw, pitch });
      const dir = barrel(ship, k, new Vector3()), where = `${at}, belly dome at ${(yaw * 57.3).toFixed(0)}°, ${(pitch * 57.3).toFixed(0)}° down`;
      for (const g of v.guns) {
        const tip = gunLocal(ship, g, new Vector3()), under = bottom(tip.z);
        if (Math.abs(tip.z - hull.pos[2]) < hull.size[2] / 2) assert.ok(under - tip.y >= clear, `${where}: its muzzle ${(tip.y - under).toFixed(3)} into the belly`);
        for (let s = 0; s <= plan.radius * 2; s += 0.1) {
          const hit = others.find((p) => inside(p, tip.clone().addScaledVector(dir, s)));
          assert.ok(!hit, `${where}: its shot through its ${hit?.kind}`);
        }
      }
    }
  }
});

test("turrets, batteries, the ringfort's cannons and the ground guns each carry pivots whose guns are their barrels' muzzles", () => {
  for (const role of ROLES) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role), at = `${role} seed ${seed}`;
    assert.ok(p.pivots?.length > 0, at);
    const carried = p.pivots.flatMap((v) => v.guns).sort((a, b) => a - b);
    assert.deepEqual(carried, p.guns.map((_, k) => k), `${at}: every gun on exactly one pivot`);
    for (const x of p.parts) if (x.elevates) assert.ok(Number.isInteger(x.pivot), `${at}: its ${x.kind} elevates on a pivot`);
    p.pivots.forEach((v, k) => {
      const own = p.parts.filter((x) => x.pivot === k);
      assert.ok(own.some((x) => x.elevates), `${at}: pivot ${k} has barrels`);
      if (!fixedMount(v)) assert.ok(own.some((x) => !x.elevates), `${at}: pivot ${k} turns a body under its barrels`);
      for (const x of own) assert.ok(new Vector3(...x.pos).distanceTo(new Vector3(...v.at)) < p.radius * 1.5, `${at}: its ${x.kind} about its pivot`);
      for (const g of v.guns) {
        const muzzle = new Vector3(...p.guns[g]);
        const ends = own.filter((x) => x.elevates).flatMap((x) => (x.mirror ? [x, { ...x, pos: [-x.pos[0], x.pos[1], x.pos[2]] }] : [x]));
        const reach = (x) => Math.max(...x.size) / 2 + p.radius * 0.2; // a cannon's tip, or the far end of a rail
        assert.ok(ends.some((x) => new Vector3(...x.pos).distanceTo(muzzle) < reach(x)), `${at}: gun ${g} at the end of a barrel`);
      }
    });
    for (const x of p.parts) if (x.kind === 'base' || x.kind === 'collar') assert.equal(x.pivot, undefined, `${at}: its ${x.kind} stays on the hull`);
  }
  const fort = planShip(createRng(3), 'ringfort');
  assert.deepEqual(fort.pivots.map((v) => v.up), [[0, 1, 0], [0, -1, 0]], 'the upper cannon yaws about +Y, the lower about -Y');
  for (let seed = 0; seed < 10; seed++) {
    const boat = planShip(createRng(seed), 'gunboat');
    assert.equal(boat.pivots.length, 3, `gunboat seed ${seed}: a mount per dome, two on its deck and one under its belly`);
    assert.ok(boat.pivots.every((v) => v.guns.length === 2), `gunboat seed ${seed}: twin barrels on each`);
    assert.deepEqual(boat.pivots.map(belly), [false, false, true], `gunboat seed ${seed}: its belly dome last`);
  }
  assert.deepEqual(planShip(createRng(3), 'dreadnought').pivots.map((v) => [v.face, v.kick < 0]), [[[0, 1, 0], true]], "the dreadnought's hatches face up and pop out");
  const mortar = planShip(createRng(3), 'mortar').pivots[0];
  assert.deepEqual([mortar.face, mortar.yaw, mortar.pitch], [[0, 1, 0], [0, 0], [0, 0]], "the mortar's tube stands up and never turns");
  for (let seed = 0; seed < 10; seed++) {
    const battery = planShip(createRng(seed), 'battery').pivots[0];
    assert.ok(battery.stow >= battery.pitch[0] && battery.stow <= battery.pitch[1], `battery seed ${seed}: its rails stowed at ${battery.stow} inside its limits`);
  }
});

/** A radius drawn in a role's old range `[lo, hi]`, where the same draw lands in its range now. */
const rescaled = (role, lo, hi) => (was) => ROLE_RADIUS[role][0] + ((was - lo) / (hi - lo)) * (ROLE_RADIUS[role][1] - ROLE_RADIUS[role][0]);
/** The roles resized since their pins were taken (the old bosses resize design). */
const RESIZED = { broadside: rescaled('broadside', 3.2, 3.6), dreadnought: rescaled('dreadnought', 44, 50) };

test('planning pivots draws nothing: each seed keeps its design, its radius and the stream after it', () => {
  const before = { // at origin/main d0b17e2: [design, radius, the next draw]
    turret: [['twin', 2.489308811, 0.146202147938], ['twin', 2.610978816, 0.981050967472], ['twin', 2.514118422, 0.537955157459], ['twin', 2.582476877, 0.07492800965], ['twin', 2.48866716, 0.081841019914], ['quad', 2.487905204, 0.623178822221], ['twin', 2.665268569, 0.202162700938], ['twin', 2.790763053, 0.699028705712], ['quad', 2.520265833, 0.695954287192], ['quad', 2.456706443, 0.821671717335]],
    broadside: [['casemate', 3.289308811, 0.146202147938], ['casemate', 3.410978816, 0.981050967472], ['casemate', 3.314118422, 0.537955157459], ['casemate', 3.382476877, 0.07492800965], ['casemate', 3.28866716, 0.081841019914], ['sponson', 3.287905204, 0.623178822221], ['casemate', 3.465268569, 0.202162700938], ['casemate', 3.590763053, 0.699028705712], ['sponson', 3.320265833, 0.695954287192], ['sponson', 3.256706443, 0.821671717335]],
    // the gunboat, the frigate and the dreadnought at origin/main 0abf48d
    gunboat: [['monitor', 5.467327823, 0.545049082721], ['bastion', 5.968377898, 0.281103502959], ['bastion', 5.875287947, 0.630833341973], ['monitor', 5.76300539, 0.481180417817], ['monitor', 5.233997243, 0.508496854221], ['bastion', 5.085137201, 0.592164940201], ['monitor', 5.542119591, 0.070763868513], ['bastion', 5.521445269, 0.405521688052], ['bastion', 5.585009101, 0.449399001896], ['bastion', 5.723804401, 0.688861610135]],
    frigate: [['broadside', 4.146202148, 0.467327822931], ['outrigger', 4.968377898, 0.281103502959], ['broadside', 4.537955157, 0.875287947012], ['broadside', 4.07492801, 0.763005389832], ['broadside', 4.08184102, 0.233997242758], ['broadside', 4.623178822, 0.08513720124], ['outrigger', 4.542119591, 0.070763868513], ['outrigger', 4.521445269, 0.405521688052], ['broadside', 4.695954287, 0.58500910108], ['broadside', 4.821671717, 0.723804400535]],
    dreadnought: [['monitor', 48.900473878, 0.43362422986], ['trident', 46.479181851, 0.249212658964], ['monitor', 44.435110687, 0.972373037599], ['monitor', 47.506160941, 0.581770142308], ['monitor', 45.669775091, 0.556824691128], ['monitor', 47.069317451, 0.805068621179], ['trident', 47.427568771, 0.875436852453], ['trident', 46.551894347, 0.020176114282], ['monitor', 45.660045663, 0.104088928318], ['monitor', 47.320102292, 0.957069191849]],
    // the ground guns at origin/main 5cd0197
    flak: [['twin', 7.219303222, 0.467327822931], ['twin', 8.471576451, 0.968377898214], ['twin', 7.806932736, 0.875287947012], ['twin', 7.112392014, 0.763005389832], ['twin', 7.12276153, 0.233997242758], ['quad', 7.934768233, 0.08513720124], ['twin', 7.303244051, 0.542119591031], ['twin', 8.048543059, 0.521445268532], ['quad', 8.043931431, 0.58500910108], ['quad', 8.232507576, 0.723804400535]],
    battery: [['battery', 7.334908041, 0.146202147938], ['battery', 7.79117056, 0.981050967472], ['battery', 7.427944083, 0.537955157459], ['battery', 7.684288289, 0.07492800965], ['battery', 7.332501851, 0.081841019914], ['battery', 7.329644515, 0.623178822221], ['battery', 7.994757132, 0.202162700938], ['battery', 8.465361449, 0.699028705712], ['battery', 7.450996873, 0.695954287192], ['battery', 7.21264916, 0.821671717335]],
    beamtower: [['tower', 8.334908041, 0.146202147938], ['tower', 8.79117056, 0.981050967472], ['tower', 8.427944083, 0.537955157459], ['tower', 8.684288289, 0.07492800965], ['tower', 8.332501851, 0.081841019914], ['tower', 8.329644515, 0.623178822221], ['tower', 8.994757132, 0.202162700938], ['tower', 9.465361449, 0.699028705712], ['tower', 8.450996873, 0.695954287192], ['tower', 8.21264916, 0.821671717335]],
    pointdef: [['pointdef', 5.723272027, 0.146202147938], ['pointdef', 6.02744704, 0.981050967472], ['pointdef', 5.785296055, 0.537955157459], ['pointdef', 5.956192193, 0.07492800965], ['pointdef', 5.721667901, 0.081841019914], ['pointdef', 5.71976301, 0.623178822221], ['pointdef', 6.163171422, 0.202162700938], ['pointdef', 6.476907633, 0.699028705712], ['pointdef', 5.800664582, 0.695954287192], ['pointdef', 5.641766107, 0.821671717335]],
    mortar: [['mortar', 6.834908041, 0.146202147938], ['mortar', 7.29117056, 0.981050967472], ['mortar', 6.927944083, 0.537955157459], ['mortar', 7.184288289, 0.07492800965], ['mortar', 6.832501851, 0.081841019914], ['mortar', 6.829644515, 0.623178822221], ['mortar', 7.494757132, 0.202162700938], ['mortar', 7.965361449, 0.699028705712], ['mortar', 6.950996873, 0.695954287192], ['mortar', 6.71264916, 0.821671717335]],
    ringfort: [['crossed', 56.462021479, 0.467327822931], ['crossed', 64.810509675, 0.968377898214], ['crossed', 60.379551575, 0.875287947012], ['crossed', 55.749280096, 0.763005389832], ['crossed', 55.818410199, 0.233997242758], ['flat', 61.231788222, 0.08513720124], ['crossed', 57.021627009, 0.542119591031], ['crossed', 61.990287057, 0.521445268532], ['flat', 61.959542872, 0.58500910108], ['flat', 63.216717173, 0.723804400535]],
  };
  for (const role of ROLES) for (let seed = 0; seed < 10; seed++) {
    const r = createRng(seed), p = planShip(r, role), [design, radius, next] = before[role][seed];
    const drawn = RESIZED[role] ? RESIZED[role](radius) : radius;
    assert.deepEqual([p.design, +r.next().toFixed(12)], [design, next], `${role} seed ${seed}`);
    assert.ok(Math.abs(p.radius - drawn) < 1e-8, `${role} seed ${seed}: radius ${p.radius}, not ${drawn}`);
  }
});
