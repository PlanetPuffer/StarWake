import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { WALKERS, planWalker, legRadii, OWN_WALKER } from '../src/gen/walkerplan.js';
import { FALL, GROAN, aimAt, breakKnee, createGait, fell, lies, mouthOf, onBody, placeGait, raiseFoot, stepGait } from '../src/gen/walkergait.js';
import { makeSolid, solidGap } from '../src/sim/solids.js';

const DT = 1 / 30, DEG = Math.PI / 180;
/** Rolling ground, nowhere steeper than `steep` degrees, with a crack across it if asked. */
const hills = (steep, crack = false) => {
  const k = Math.tan(steep * DEG) / Math.SQRT2 / (0.02 * 26 + 0.07 * 5);
  return (x, z) => k * (26 * Math.sin(x * 0.02 + 1) + 5 * Math.sin(x * 0.07) + 26 * Math.sin(z * 0.02) + 5 * Math.cos(z * 0.07)) - (crack && Math.abs(x - 30 * Math.sin(z * 0.02)) < 9 ? 60 : 0);
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const every = Object.values(WALKERS);
/** Walks `w` for `seconds`, `each(g, t)` after every step. */
function walk(w, ground, { seconds = 60, speed = 9, turn = () => 0, each = () => {} } = {}) {
  const g = placeGait(createGait(w), ground, 0, 0, 0.4);
  for (let t = 0; t < seconds; t += DT) { stepGait(g, DT, ground, typeof speed === 'function' ? speed(t) : speed, turn(t)); each(g, t); }
  return g;
}

for (const w of every) {
  test(`${w.id}: a foot that is down stays where it is, on the ground, over uneven ground and through turns`, () => {
    const ground = hills(w.slope), was = w.legs.hips.map(() => null);
    let steps = 0;
    walk(w, ground, {
      seconds: 90, turn: (t) => (t > 40 && t < 60 ? 0.12 : 0), each: (g) => g.legs.forEach((l, i) => {
        if (l.t < 1) { was[i] = null; assert.ok(l.foot[1] >= ground(l.foot[0], l.foot[2]) - 1e-9, 'a foot in the air is over the ground'); return; }
        assert.ok(Math.abs(l.foot[1] - ground(l.foot[0], l.foot[2])) < 1e-9, 'a foot that is down is on the ground');
        if (was[i]) assert.ok(dist(was[i], l.foot) < 1e-9, 'it has slid'); else steps++;
        was[i] = [...l.foot];
      }),
    });
    assert.ok(steps > w.legs.hips.length * 10, `it takes steps (${steps})`);
  });

  test(`${w.id}: enough feet are down to hold it, and its middle is between them`, () => {
    let least = 9;
    walk(w, hills(5), { each: (g) => {
      least = Math.min(least, g.legs.filter((l) => l.t >= 1).length);
      const mid = [0, 2].map((k) => g.legs.reduce((s, l) => s + l.foot[k], 0) / g.legs.length);
      assert.ok(Math.hypot(mid[0] - g.pos[0], mid[1] - g.pos[2]) < w.gait.stride * 0.5, 'its feet are left behind');
    } });
    assert.ok(least >= 3 && least >= w.legs.hips.length - 2, `${least} feet down`);
  });

  test(`${w.id}: its thighs and shins keep their lengths but for the strut, and its knees stand over its guns`, () => {
    let low = 0, all = 0;
    walk(w, hills(w.slope), { turn: (t) => (t > 20 ? 0.1 : 0), each: (g) => g.legs.forEach((l) => {
      assert.ok(Math.abs(dist(l.hip, l.knee) - w.legs.thigh) < 1e-6);
      assert.ok(Math.abs(dist(l.knee, l.ankle) - w.legs.shin - l.strut) < 1e-6);
      assert.ok(Math.abs(l.strut) <= w.legs.strut, `its strut runs ${l.strut.toFixed(1)}`);
    }) });
    walk(w, hills(w.slope * 0.7), { each: (g) => g.legs.forEach((l) => { all++; if (l.knee[1] < onBody(g, w.guns[0].at, [0, 0, 0])[1]) low++; }) }); // downhill of it, now and then
    assert.ok(low < all * 0.05, `its knees hang under its first gun ${((100 * low) / all).toFixed(1)}% of the time`);
  });

  test(`${w.id}: it moves without a jolt`, () => {
    let was = null, most = 0, tilt = 0;
    walk(w, hills(w.slope), { turn: (t) => (t > 30 ? 0.1 : 0), each: (g) => {
      if (was) { most = Math.max(most, Math.abs(g.pos[1] - was[0]) / DT); tilt = Math.max(tilt, Math.abs(g.pitch - was[1]) / DT, Math.abs(g.roll - was[2]) / DT); }
      was = [g.pos[1], g.pitch, g.roll];
    } });
    assert.ok(most < 26 && tilt < 0.35, `it rises ${most.toFixed(1)} and tips ${tilt.toFixed(2)} a second`);
  });

  test(`${w.id}: it turns on the spot by stepping, and stops with every foot down at its place`, () => {
    const ground = hills(8);
    const g = walk(w, ground, { seconds: 40, speed: (t) => (t < 10 ? 9 : 0), turn: (t) => (t > 12 && t < 20 ? 0.35 : 0) });
    assert.ok(g.legs.every((l) => l.t >= 1));
    g.legs.forEach((l, i) => {
      const [x, z] = w.legs.feet[i], c = Math.cos(g.yaw), s = Math.sin(g.yaw);
      assert.ok(Math.hypot(l.foot[0] - g.pos[0] - c * x - s * z, l.foot[2] - g.pos[2] + s * x - c * z) < 3, 'its feet have come home');
    });
    const still = JSON.stringify(g);
    for (let k = 0; k < 60; k++) stepGait(g, DT, ground, 0, 0);
    assert.equal(JSON.stringify(g), still, 'it stands still');
  });

  test(`${w.id}: it never puts a foot in a crack`, () => {
    const ground = hills(4, true), over = hills(4);
    let near = 0;
    const g = placeGait(createGait(w), ground, 0, 60, Math.PI / 2); // across the crack
    for (let t = 0; t < 40; t += DT) {
      stepGait(g, DT, ground, 9, 0);
      for (const l of g.legs) if (l.t >= 1) { assert.ok(over(l.foot[0], l.foot[2]) - l.foot[1] < 1, 'a foot in the crack'); if (Math.abs(l.foot[0] - 30 * Math.sin(l.foot[2] * 0.02)) < 30) near++; }
    }
    assert.ok(near > 0, 'the crack is on its way');
  });

  test(`${w.id}: three knees gone, it is down on its knees, off the ground and still; the gone ones lie on the ground`, () => {
    const ground = hills(w.slope * 0.5), g = placeGait(createGait(w), ground, 0, 0, 0);
    let was = g.pos[1];
    const high = [];
    for (const i of [0, 2, 3]) {
      breakKnee(g, i); breakKnee(g, i);
      for (let t = 0; t < 8; t += DT) { stepGait(g, DT, ground, 9, 0); assert.ok(Math.abs(g.pos[1] - was) < 80 * DT, `it drops ${(Math.abs(g.pos[1] - was) / DT).toFixed(0)} a second`); was = g.pos[1]; }
      high.push(g.pos[1] - ground(g.pos[0], g.pos[2]));
    }
    assert.ok(high[0] > high[1] && high[1] > high[2], `lower with each: ${high.map(Math.round)}`);
    const at = [...g.pos];
    for (let t = 0; t < 2; t += DT) stepGait(g, DT, ground, 9, 0);
    assert.ok(dist(at, g.pos) < 0.5, 'it walks on no more');
    for (const i of [0, 2, 3]) { const { knee, ankle } = g.legs[i], low = knee[1] - ground(knee[0], knee[2]); assert.ok(low > -2 && low < w.legs.knee * 2.6, `its broken knee ${low.toFixed(1)} over the ground`); assert.ok(Math.abs(ankle[1] - ground(ankle[0], ankle[2])) < 12); }
    assert.ok(g.pos[1] - ground(g.pos[0], g.pos[2]) > w.belly, 'its belly clears the ground');
  });

  test(`${w.id}: dying, it groans, then falls and lies still`, () => {
    const ground = hills(5), g = placeGait(createGait(w), ground, 0, 0, 0);
    for (const i of [0, 1, 2]) breakKnee(g, i);
    for (let t = 0; t < 6; t += DT) stepGait(g, DT, ground);
    const before = g.pos[1];
    fell(g);
    for (let t = 0; t < GROAN - DT; t += DT) stepGait(g, DT, ground);
    assert.ok(Math.abs(g.pos[1] - before) < 3 && !lies(g), 'it holds as it groans');
    for (let t = 0; t < FALL + 2; t += DT) stepGait(g, DT, ground);
    assert.ok(lies(g) && g.pos[1] < before - 8);
    const still = JSON.stringify([g.pos, g.pitch, g.roll, g.legs]);
    stepGait(g, DT, ground, 9, 1);
    assert.equal(JSON.stringify([g.pos, g.pitch, g.roll, g.legs]), still);
  });

  test(`${w.id}: its stamp lifts one foot high over its place`, () => {
    const ground = hills(3), g = placeGait(createGait(w), ground, 0, 0, 0), was = g.legs[1].ankle[1];
    raiseFoot(g, 1, 1); stepGait(g, DT, ground);
    assert.ok(g.legs[1].ankle[1] > was + 30);
    raiseFoot(g, 1, 0); stepGait(g, DT, ground);
    assert.ok(Math.abs(g.legs[1].ankle[1] - was) < 0.5);
  });

  test(`${w.id}: walking, its legs keep clear of its body and barrel`, () => {
    const p = planWalker(w.id), solids = p.solids.map(makeSolid), r = legRadii(w.legs), q = new Vector3();
    let least = Infinity;
    walk(w, hills(w.slope * 0.8), { seconds: 40, turn: (t) => (t > 20 ? 0.1 : 0), each: (g) => g.legs.forEach((l) => {
      for (let k = 1; k <= 8; k++) { // down its shin, in the body's frame
        const d = [0, 1, 2].map((j) => l.knee[j] + ((l.ankle[j] - l.knee[j]) * k) / 8 - g.pos[j]), { m } = g;
        q.set(m[0] * d[0] + m[3] * d[1] + m[6] * d[2], m[1] * d[0] + m[4] * d[1] + m[7] * d[2], m[2] * d[0] + m[5] * d[1] + m[8] * d[2]);
        for (const s of solids) least = Math.min(least, solidGap(s, q) - r.shin);
        if (p.barrel) { const gun = w.guns[0].at, z = q.z - gun[2]; if (z < p.barrel.from && z > p.barrel.to) least = Math.min(least, Math.hypot(q.x - Math.max(-0.24 * -z, Math.min(0.24 * -z, q.x)), q.y - gun[1]) - p.barrel.radius - r.shin); }
      }
    }) });
    assert.ok(least > 0, `a shin comes ${(-least).toFixed(1)} into it`);
  });
}

test('a knee shot out, or a walker killed, with a foot in the air: the step ends, and nothing jumps', () => {
  for (const w of every) for (let i = 0; i < w.legs.hips.length; i++) for (const kill of [false, true]) {
    const g = placeGait(createGait(w), hills(8), 30, -20, 1.1);
    for (let s = 0; s < 2000 && !(g.legs[i].t > 0.3 && g.legs[i].t < 0.7); s++) stepGait(g, 1 / 60, hills(8), 9);
    assert.ok(g.legs[i].t < 1, `${w.id} never lifts foot ${i}`);
    if (kill) fell(g); else breakKnee(g, i);
    let most = 0;
    for (let s = 0; s < 300; s++) { const was = [...g.legs[i].ankle]; stepGait(g, 1 / 60, hills(8), 0); most = Math.max(most, Math.hypot(...was.map((v, k) => v - g.legs[i].ankle[k]))); }
    assert.ok(g.legs.every((l) => l.t >= 1), `${w.id} leg ${i} still in the air`);
    assert.ok(most < 6, `${w.id} leg ${i} jumps ${most.toFixed(1)} in a frame`);
  }
});

test('a gun turned at a target looks at it from its mouth, or as near as it can turn', () => {
  for (const w of every) for (const gun of w.guns) {
    const g = placeGait(createGait(w), hills(8), 30, -20, 1.1), aim = { yaw: 0, pitch: 0, run: 0 }, at = [0, 0, 0], way = [0, 0, 0];
    let straight = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, target = [g.pos[0] + Math.sin(a) * 600, g.pos[1] + 90, g.pos[2] + Math.cos(a) * 600], on = aimAt(g, gun, target, aim);
      mouthOf(g, gun, aim, 0, at, way);
      assert.ok(Math.abs(Math.hypot(...way) - 1) < 1e-9);
      const d = target.map((v, k) => v - at[k]), l = Math.hypot(...d), dot = d.reduce((s, v, k) => s + (v / l) * way[k], 0);
      if (on) { straight++; assert.ok(dot > 0.998, `${w.id} ${gun.name} looks ${((Math.acos(dot) * 180) / Math.PI).toFixed(1)} degrees off`); }
    }
    assert.ok(straight > 0, `${w.id} ${gun.name} bears on nothing`);
  }
});

test('each side has a walker of its own, and each plan holds what the sim needs', () => {
  assert.deepEqual(OWN_WALKER, { hegemony: 'siege', rogue: 'keep', compact: 'gantry' });
  for (const w of every) {
    const p = planWalker(w.id);
    assert.equal(p.targets.length, w.legs.hips.length + 1 + ({ keep: 5, gantry: 3 }[w.id] ?? 0));
    assert.equal(p.targets.at(-1).hull, 720);
    for (const t of p.targets) assert.equal(t.hull, ROLE_STATS[t.role].hull);
    assert.ok(p.solids.every((s) => makeSolid(s).extent > 0));
    const g = placeGait(createGait(w), () => 0, 0, 0, 0), top = Math.max(...g.legs.map((l) => l.knee[1]));
    assert.ok(top > 85 && top < 175, `${w.id} knees stand ${top.toFixed(0)} high`);
    assert.deepEqual(onBody(g, [0, 0, 0], [0, 0, 0]), g.pos);
  }
});
