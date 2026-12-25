// The ground guns on their mounts (see the aimed guns design): the flak gun, the missile battery, the beam tower,
// point defense and the mortar. Each turns at its rate (the tower's head is set on its lagging aim), fires only once
// on its aim, from its turned muzzle along its barrel, and stamps its mount as it fires (its kick).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { PD_TURN, createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { ON_AIM, barrel, gunPoint, pivotPoint } from '../src/sim/pivots.js';
import { aiControls } from '../src/sim/ai.js';
import { DT, controls } from './simkit.js';

const DEG = Math.PI / 180;

/** A quiet surface (nothing spawns), the player invincible, ground guns' shots unspread; and one `role` on dry ground. */
function ground(role, seed = 3) {
  const sim = createSim({ seed, surface: { biome: 'ice' }, tuning: { ...TUNING_DEFAULTS, enemySpread: 0 } });
  sim.invincible = true;
  let x = 0;
  while (sim.terrain.liquidAt(x, 0)) x += 25;
  const gun = sim.spawnGround(role, x, 0);
  /** The world point `[right, up, back]` of the gun's own frame from its foot. */
  const local = (v) => new Vector3(...v).applyQuaternion(gun.flight.quaternion).add(gun.flight.position);
  return { sim, gun, local };
}

/** Step `seconds` with the player held still at `where()`; `each(events, i)` sees every step's events. */
function steps(sim, where, seconds, each = () => {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.position.copy(where());
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    each(sim.drainEvents(), i);
  }
}

const toward = (from, at) => at.clone().sub(from).normalize();

test("a flak gun's shot leaves its turned muzzle along its barrel, stamping its mount's fired time", () => {
  const { sim, gun, local } = ground('flak');
  const where = () => local([150, 250, 80]);
  let shots = 0;
  steps(sim, where, 5, (events) => {
    for (const ev of events) {
      if (ev.type !== 'shot' || ev.id !== gun.id) continue;
      shots++;
      const g = (gun.gunIndex - 1) % gun.plan.guns.length;
      assert.ok(ev.pos.distanceTo(gunPoint(gun, g, new Vector3())) < 1e-9, 'from its muzzle as it stands');
      assert.ok(ev.dir.angleTo(barrel(gun, 0, new Vector3())) < 1e-9, 'along its barrel');
      assert.equal(gun.pivots[0].fired, sim.time, 'its kick stamped');
    }
  });
  assert.ok(shots >= 4, `${shots} shots`);
});

test('a flak gun turns toward the player at its rate, and holds fire until its barrel is on them', () => {
  const { sim, gun, local } = ground('flak');
  const where = () => local([300, 200, 150]); // off its side and behind: a long way round from its rest
  const { rate } = gun.plan.pivots[0];
  const centre = pivotPoint(gun, 0, new Vector3());
  const start = barrel(gun, 0, new Vector3()).angleTo(toward(centre, where()));
  assert.ok(start > 60 * DEG, `it starts ${(start / DEG).toFixed(0)}° off`);
  assert.ok(Math.abs(gun.pivots[0].pitch - 15 * DEG) < 1e-12, 'it starts on its 15° floor');
  let first = null, was = { ...gun.pivots[0] };
  steps(sim, where, 4, (events, i) => {
    const p = gun.pivots[0];
    const dy = Math.abs(Math.atan2(Math.sin(p.yaw - was.yaw), Math.cos(p.yaw - was.yaw)));
    assert.ok(dy <= rate[0] * DT + 1e-12 && Math.abs(p.pitch - was.pitch) <= rate[1] * DT + 1e-12, 'no faster than its rates');
    assert.ok(p.pitch >= 15 * DEG - 1e-12 && p.pitch <= 90 * DEG + 1e-12, 'inside its limits');
    was = { ...p };
    if (first === null && events.some((e) => e.type === 'shot' && e.id === gun.id)) first = (i + 1) * DT;
  });
  const soonest = (start - ON_AIM) / Math.hypot(...rate);
  assert.ok(first !== null && first >= soonest, `first shot at ${first}, the turn takes at least ${soonest.toFixed(2)}`);
  assert.ok(barrel(gun, 0, new Vector3()).angleTo(toward(centre, where())) < ON_AIM, 'and it is on them');
});

test('a flak gun with the player straight overhead holds its yaw, and fires up at them', () => {
  const { sim, gun, local } = ground('flak');
  const where = () => local([0, 300, 0]);
  steps(sim, where, 2);
  let travel = 0, was = gun.pivots[0].yaw, shots = 0;
  steps(sim, where, 4, (events) => {
    travel += Math.abs(gun.pivots[0].yaw - was);
    was = gun.pivots[0].yaw;
    for (const ev of events) {
      if (ev.type !== 'shot' || ev.id !== gun.id) continue;
      shots++;
      assert.ok(ev.dir.angleTo(toward(ev.pos, where())) < ON_AIM + 0.01, `${(ev.dir.angleTo(toward(ev.pos, where())) / DEG).toFixed(2)}° off them`);
    }
  });
  assert.ok(travel < 0.5, `its yaw travelled ${travel.toFixed(2)} rad`);
  assert.ok(gun.pivots[0].pitch > 84 * DEG, `its barrels up at ${(gun.pivots[0].pitch / DEG).toFixed(1)}°`);
  assert.ok(shots >= 3, `${shots} shots`);
});

const SALVO_AIM = 6 * DEG; // a battery's due salvo waits until its rails are this near the player

test('a due salvo waits, its rails lit, until its launcher has come round onto the player', () => {
  const { sim, gun: battery, local } = ground('battery');
  const where = () => local([0, 250, 350]); // behind it: a half turn from its rest
  const { rate } = battery.plan.pivots[0];
  const centre = pivotPoint(battery, 0, new Vector3());
  const start = barrel(battery, 0, new Vector3()).angleTo(toward(centre, where()));
  assert.ok(start > 100 * DEG, `it starts ${(start / DEG).toFixed(0)}° off`);
  battery.ai.timer = 0.01; // its salvo all but due
  let first = null;
  steps(sim, where, 6, (events, i) => {
    if (first !== null) return;
    if (events.some((e) => e.type === 'missile' && e.owner === 'enemy')) {
      first = (i + 1) * DT;
      assert.ok(barrel(battery, 0, new Vector3()).angleTo(toward(centre, where())) < SALVO_AIM, 'it fired on the player');
    } else if (i > 0) assert.equal(battery.ai.timer, 0, 'it waits due, its rails fully lit');
  });
  const soonest = (start - SALVO_AIM) / Math.hypot(...rate);
  assert.ok(first !== null && first >= soonest, `first salvo at ${first}, the turn takes at least ${soonest.toFixed(2)}`);
});

test("a battery's missiles leave each rail's mouth along the rails, flashing at each mouth, and its rails kick", () => {
  const { sim, gun: battery, local } = ground('battery');
  const where = () => local([120, 300, -250]);
  battery.ai.timer = 1e9;
  steps(sim, where, 4); // onto them, holding its salvo
  battery.ai.timer = 0;
  let launch = null;
  steps(sim, where, 0.5, (events) => {
    launch ??= events.find((e) => e.type === 'missile' && e.owner === 'enemy') ?? null;
    if (launch && launch.mouths && !launch.seen) {
      launch.seen = true;
      assert.equal(battery.pivots[0].fired, sim.time, 'its kick stamped');
      assert.equal(launch.mouths.length, 3);
      launch.mouths.forEach((m, g) => assert.ok(m.distanceTo(gunPoint(battery, g, new Vector3())) < 1e-9, `rail ${g}'s mouth`));
      const rail = barrel(battery, 0, new Vector3());
      const missiles = [];
      sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === battery.id) missiles.push(o); });
      assert.equal(missiles.length, 3);
      for (const o of missiles) assert.ok(o.vel.angleTo(rail) < 4 * DEG + 1.2 * DT + 1e-6, `${(o.vel.angleTo(rail) / DEG).toFixed(1)}° off its rail`);
    }
  });
  assert.ok(launch?.seen, 'it never fired');
});

test('a battery still fires on a player low on the horizon, under its rails\' 20° floor', () => {
  const { sim, gun: battery, local } = ground('battery');
  const where = () => local([380, 35, 0]); // about 5° up
  let salvos = 0;
  steps(sim, where, 10, (events) => { salvos += events.filter((e) => e.type === 'missile' && e.owner === 'enemy').length; });
  assert.ok(salvos >= 1, 'it never fired');
  assert.ok(Math.abs(battery.pivots[0].pitch - 20 * DEG) < 1e-9, 'its rails on their floor');
});

test("a beam tower's lens turns with its aim, and its beam leaves the turned lens along it", () => {
  const { sim, gun: tower, local } = ground('beamtower');
  const where = () => local([220, 90, -260]);
  tower.ai.timer = 0.1;
  let beam = null;
  steps(sim, where, 3, (events) => {
    if (tower.ai.mode !== 'idle') assert.ok(barrel(tower, 0, new Vector3()).angleTo(tower.ai.aim) < 1e-9, 'its lens along its aim');
    beam ??= events.find((e) => e.type === 'beam' && e.owner === 'enemy') ?? null;
  });
  assert.ok(beam, 'it never fired');
  const lens = gunPoint(tower, 0, new Vector3());
  assert.ok(beam.from.distanceTo(lens) < 1e-9, 'from its lens as it stands');
  assert.ok(beam.to.clone().sub(beam.from).angleTo(barrel(tower, 0, new Vector3())) < 1e-6, 'along it');
  assert.ok(lens.distanceTo(gunPoint({ ...tower, pivots: [{ yaw: 0, pitch: 0 }] }, 0, new Vector3())) > 0.1, 'the lens has moved from its rest');
});

test("a beam tower's aim below its lens's floor is held to it: its beam goes only where its lens points", () => {
  const { sim, gun: tower } = ground('beamtower');
  tower.ai.mode = 'aim';
  tower.ai.charge = 0;
  const head = pivotPoint(tower, 0, new Vector3());
  sim.player.flight.position.copy(head).add(new Vector3(6, -14, 0).applyQuaternion(tower.flight.quaternion)); // 67° under it
  sim.player.flight.velocity.set(0, 0, 0);
  for (let i = 0; i < 60; i++) aiControls(tower, sim, DT);
  assert.ok(Math.abs(tower.pivots[0].pitch + 30 * DEG) < 1e-9, `its lens at ${(tower.pivots[0].pitch / DEG).toFixed(1)}°`);
  assert.ok(tower.ai.aim.angleTo(barrel(tower, 0, new Vector3())) < 1e-9, 'its aim along its lens');
});

test("point defense's dwell starts only once its barrel is on the shot; its line leaves its turned muzzle, and it kicks", () => {
  const { sim, gun: pd, local } = ground('pointdef');
  const shot = sim.ordnance.spawn({ kind: 'missile', pos: local([40, 110, 140]), vel: new Vector3(), life: 20, owner: 'player' }); // behind it
  const where = () => local([0, 400, -600]);
  const { rate } = pd.plan.pivots[0];
  const start = barrel(pd, 0, new Vector3()).angleTo(toward(pivotPoint(pd, 0, new Vector3()), shot.pos));
  assert.ok(start > 100 * DEG, `it starts ${(start / DEG).toFixed(0)}° off`);
  let onAim = null, hit = null;
  steps(sim, where, 2, (events, i) => {
    const t = (i + 1) * DT;
    const ev = events.find((e) => e.type === 'intercept' && e.id === pd.id);
    if (ev && hit === null) {
      hit = t;
      assert.ok(ev.from.distanceTo(gunPoint(pd, 0, new Vector3())) < 1e-9, 'from its muzzle as it stands');
      assert.ok(ev.to.clone().sub(ev.from).angleTo(barrel(pd, 0, new Vector3())) < ON_AIM, 'along its barrel');
      assert.equal(pd.pivots[0].fired, sim.time, 'its kick stamped');
    }
    if (onAim === null && shot.active && barrel(pd, 0, new Vector3()).angleTo(toward(pivotPoint(pd, 0, new Vector3()), shot.pos)) < ON_AIM) onAim = t;
  });
  assert.ok(onAim !== null && onAim >= (start - ON_AIM) / Math.hypot(...rate), `on aim at ${onAim}`);
  assert.ok(hit !== null && hit - onAim >= PD_TURN - 1e-9, `brought down ${hit} s in, on aim at ${onAim}: under its ${PD_TURN} s tell`);
});

test('point defense switching to a nearer shot starts its dwell again', () => {
  const { sim, gun: pd, local } = ground('pointdef');
  const where = () => local([0, 400, -600]);
  const first = sim.ordnance.spawn({ kind: 'missile', pos: local([0, 100, -150]), vel: new Vector3(), life: 20, owner: 'player' });
  steps(sim, where, PD_TURN - 0.05); // on it, its dwell nearly over
  assert.ok(first.active);
  const second = sim.ordnance.spawn({ kind: 'mine', pos: local([120, 40, 60]), vel: new Vector3(), life: 20, owner: 'player' }); // nearer, well off its barrel
  const at = second.pos.clone();
  let hit = null, to = null;
  steps(sim, where, 1, (events, i) => {
    const ev = events.find((e) => e.type === 'intercept');
    if (hit === null && ev) { hit = (i + 1) * DT; to = ev.to; }
  });
  assert.ok(to && to.distanceTo(at) < 1e-9, 'the nearer one first');
  assert.ok(hit >= PD_TURN, `brought down ${hit} s after it came: its tell started again`);
});

test("a mortar's tube lays itself toward you and kicks as each mine leaves its mouth", () => {
  const { sim, gun: mortar, local } = ground('mortar');
  const where = () => local([150, 200, -200]);
  let lobs = 0;
  steps(sim, where, 5, (events) => {
    for (const ev of events) {
      if (ev.type !== 'mineDrop' || ev.owner !== 'enemy') continue;
      lobs++;
      assert.equal(mortar.pivots[0].fired, sim.time, 'its kick stamped');
      assert.ok(ev.pos.distanceTo(gunPoint(mortar, 0, new Vector3())) < 1e-9, 'from its mouth');
      const tube = barrel(mortar, 0, new Vector3()), flat = (v) => v.addScaledVector(mortar.up, -v.dot(mortar.up));
      assert.ok(Math.abs(tube.angleTo(mortar.up) - 32 * Math.PI / 180) < 1e-9, 'its tube at its angle');
      assert.ok(flat(tube).angleTo(flat(where().sub(mortar.flight.position))) < 0.05, 'laid toward you');
    }
  });
  assert.ok(lobs >= 1, 'it never lobbed');
});

test('two runs of a seed agree, the ground guns turning and firing alike', () => {
  const run = () => {
    const { sim, gun, local } = ground('flak', 7);
    const roles = ['battery', 'beamtower', 'pointdef', 'mortar'];
    const guns = [gun, ...roles.map((role, k) => sim.spawnGround(role, gun.flight.position.x + 60 * (k + 1), 0))];
    sim.ordnance.spawn({ kind: 'missile', pos: local([90, 140, 40]), vel: new Vector3(0, 0, -20), life: 20, owner: 'player' });
    const seen = [];
    let t = 0;
    steps(sim, () => local([200 * Math.sin(t), 260, -300 + 120 * Math.cos((t += DT) * 0.7)]), 8, (events) => {
      for (const ev of events) if (['shot', 'missile', 'beam', 'intercept', 'mineDrop'].includes(ev.type)) seen.push([ev.type, +(ev.pos ?? ev.from).x.toFixed(9)]);
    });
    return { seen, mounts: guns.map((g) => g.pivots.map((p) => [+p.yaw.toFixed(12), +p.pitch.toFixed(12), p.fired])) };
  };
  const a = run(), b = run();
  assert.ok(a.seen.length > 10, `${a.seen.length} shots`);
  assert.deepEqual(a, b);
});

test("a beam tower's head turns at its rate, never snapping onto a new aim at its cue", () => {
  const { sim, gun: tower, local } = ground('beamtower');
  const { rate } = tower.plan.pivots[0];
  let t = 0, cues = 0, worst = 0, was = { ...tower.pivots[0] };
  steps(sim, () => local([250 * Math.cos(t), 120, 250 * Math.sin((t += DT * 0.4))]), 16, (events) => {
    const p = tower.pivots[0];
    const dy = Math.abs(Math.atan2(Math.sin(p.yaw - was.yaw), Math.cos(p.yaw - was.yaw)));
    worst = Math.max(worst, dy / (rate[0] * DT), Math.abs(p.pitch - was.pitch) / (rate[1] * DT));
    was = { ...p };
    cues += events.filter((e) => e.type === 'snipe' && e.id === tower.id).length;
  });
  assert.ok(cues >= 2, `${cues} cues`);
  assert.ok(worst <= 1 + 1e-9, `it turned ${worst.toFixed(1)} times its rate in a step`);
});

test("point defense's tell starts again if the shot it is on gets off its barrel", () => {
  const { sim, gun: pd, local } = ground('pointdef');
  const where = () => local([0, 400, -600]);
  const shot = sim.ordnance.spawn({ kind: 'missile', pos: local([0, 100, -150]), vel: new Vector3(), life: 20, owner: 'player' });
  const on = () => barrel(pd, 0, new Vector3()).angleTo(toward(pivotPoint(pd, 0, new Vector3()), shot.pos)) < ON_AIM;
  let i = 0;
  while (!on() && i++ < 120) steps(sim, where, DT);
  steps(sim, where, PD_TURN - 0.1); // on it, most of its tell gone
  assert.ok(shot.active && on());
  shot.pos.copy(local([110, 60, 90])); // it jinks well off the barrel
  let back = null, hit = null;
  steps(sim, where, 1.5, (events, k) => {
    const t = (k + 1) * DT;
    if (back === null && shot.active && on()) back = t;
    if (hit === null && events.some((e) => e.type === 'intercept')) hit = t;
  });
  assert.ok(back !== null && hit !== null, `back on it at ${back}, brought down at ${hit}`);
  assert.ok(hit - back >= PD_TURN - DT - 1e-9, `brought down ${(hit - back).toFixed(3)} s after it came back on: its tell carried over`);
});
