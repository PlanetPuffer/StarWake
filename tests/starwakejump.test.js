// Inside the jump, the last duel's second place (src/sim/starwakejump.js): the road carries every ship alike and your throttle only shifts you in
// its stretch, only who stops falls into the dark, the wall turns you along it, the Starwake keeps by you ahead, behind and beside, and it ends by its hull alone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { IN, JUMP, OUT, STATIONS, WALL } from '../src/sim/starwakejump.js';
import { TEAR, WRECK } from '../src/sim/starwakewreck.js';
import { DT, controls } from './simkit.js';
import { starwakeSim } from './starwakekit.js';

/** The duel begun in the jump, its guns and answers still, yours at `throttle`. */
function inside({ ship = 'wayfarer', throttle = 0.5, ...of } = {}) {
  const sim = starwakeSim({ dark: false, jump: true, answers: [], ship, ...of }), star = sim.starwake;
  sim.step(DT, controls(sim));
  sim.player.flight.throttle = throttle;
  star.great.nextAt = Infinity;
  return { sim, star, jump: star.jump, you: sim.player, foe: star.foe };
}
/** `seconds` on, `fly(t)` its controls, its guns silent unless `fires`. */
function run(at, seconds, fly = () => ({}), fires = false) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) {
    if (!fires) { at.foe.kit.primary = null; at.foe.kit.secondaries = []; at.star.trail.born.fill(-Infinity); }
    at.sim.step(DT, controls(at.sim, fly(t)));
    events.push(...at.sim.drainEvents());
  }
  return events;
}
const along = ({ jump, you }) => jump.along(you.flight.position), off = ({ jump, you }) => jump.off(you.flight.position, new Vector3());

test('it can begin in the jump, at the hull it has there, and nothing of the sector is in it; open dark is begun in as before', () => {
  const at = inside();
  assert.ok(at.jump, 'in the jump');
  assert.equal(at.star.wreck, null);
  assert.ok(Math.abs(at.foe.dmg.hull / at.foe.dmg.hullMax - WRECK.to) < 0.01);
  assert.equal(at.star.emptied, true);
  assert.ok(!at.sim.asteroids.some((a) => a.alive));
  const dark = starwakeSim({ dark: true });
  dark.step(DT, controls(dark));
  assert.equal(dark.starwake.jump, null);
  assert.equal(dark.starwake.foe.dmg.hull, dark.starwake.foe.dmg.hullMax);
});

test('out of the breaking wreck you are both in the jump', () => {
  const sim = starwakeSim({ dark: false, answers: [] }), { foe } = sim.starwake;
  sim.invincible = true;
  for (let t = 0; t < 6; t += DT) sim.step(DT, controls(sim));
  foe.dmg.hull = (WRECK.to - 0.01) * foe.dmg.hullMax;
  for (let t = 0; t < TEAR.through + 4 && !sim.starwake.jump; t += DT) sim.step(DT, controls(sim));
  const { jump } = sim.starwake;
  assert.ok(jump, 'in it');
  assert.equal(sim.starwake.wreck, null);
  assert.ok(jump.holds(foe.flight.position) && !foe.hidden);
  assert.ok(foe.flight.position.distanceTo(sim.player.flight.position) < 200);
});

for (const ship of ['wayfarer', 'mattock', 'nightjar']) {
  test(`half throttle holds a ${ship}'s place, whichever way it faces, and full and none shift it as they do any other`, () => {
    const at = inside({ ship });
    run(at, 4);
    assert.ok(Math.abs(along(at)) < 8, `ahead: ${along(at).toFixed(1)}`);
    const back = at.jump.way.clone().negate().addScaledVector(at.jump.up, 0.02).normalize();
    run(at, 5, () => ({ aimDir: back }));
    assert.ok(forwardOf(at.you.flight.quaternion, new Vector3()).dot(back) > 0.95, 'turned about');
    assert.ok(Math.abs(along(at)) < 12, `turned about: ${along(at).toFixed(1)}`);
    for (const [throttle, sign] of [[1, 1], [0, -1]]) {
      const now = inside({ ship, throttle });
      run(now, 3);
      const moved = sign * along(now);
      assert.ok(moved > 110 && moved < 200, `throttle ${throttle}: ${moved.toFixed(0)}`);
    }
  });
}

test('it never comes past its stretch ahead, and only who stops for some 5 s is in the dark behind, which costs 5% a second and goes no deeper', () => {
  const fast = inside({ throttle: 1 });
  run(fast, 12, () => ({ boost: true }));
  assert.ok(along(fast) <= JUMP.ahead + 1 && along(fast) > JUMP.ahead - 60, `ahead ${along(fast).toFixed(0)}`);
  const at = inside({ throttle: 0 }), { dmg } = at.you;
  dmg.shield = 0;
  let into = null;
  for (let t = 0; into === null && t < 12; t += DT) { run(at, DT, () => ({ brake: true })); if (at.jump.dark) into = t; }
  assert.ok(into > 4 && into < 6.5, `in the dark after ${into?.toFixed(1)} s`);
  dmg.shield = dmg.regenRate = 0;
  const was = dmg.hull;
  run(at, 4, () => ({ brake: true }));
  const share = (was - dmg.hull) / at.sim.tuning.playerHull / 4;
  assert.ok(Math.abs(share - JUMP.dark) < 0.006, `${(100 * share).toFixed(1)}% a second`);
  assert.ok(along(at) >= -JUMP.back - JUMP.deep - 1);
});

test('steered sideways it goes as in open space, and the wall turns it along the road and costs it 5% once', () => {
  const at = inside({ throttle: 1 }), { dmg, flight } = at.you, out = rightOf(flight.quaternion, new Vector3());
  let far = 0, moved = null;
  run(at, 3); // (just come, nothing hurts you)
  const events = [];
  let had = 0, cost = 0;
  for (let t = 0; t < 6 && !events.some((e) => e.what === 'wall'); t += DT) {
    had = dmg.hull + dmg.shield;
    events.push(...run(at, DT, () => ({ aimDir: out })));
    cost = (had - dmg.hull - dmg.shield) / at.sim.tuning.playerHull;
    far = Math.max(far, off(at));
    if (t > 1 && moved === null) moved = flight.velocity.dot(out);
  }
  assert.ok(moved > 40, `sideways at ${moved?.toFixed(0)}`);
  assert.equal(events.filter((e) => e.what === 'wall').length, 1);
  assert.ok(Math.abs(cost - WALL.harm) < 0.01, `it costs ${cost.toFixed(3)}`);
  assert.equal(run(at, 4).filter((e) => e.what === 'wall').length, 0, 'let go of the stick, it is not touched again');
  const nose = forwardOf(flight.quaternion, new Vector3()).dot(out);
  assert.ok(nose < 0.2, `its nose is turned along: ${nose.toFixed(2)}`);
  assert.ok(far <= JUMP.radius && off(at) < JUMP.radius - 2, 'inside');
});

test('it flies ahead of you, then behind, then beside, each for its time, inside the wall, and near enough for a short gun', () => {
  const at = inside(), seen = {}, order = [], p = new Vector3();
  let near = 0, n = 0, most = 0;
  at.sim.invincible = true;
  run(at, 3 * STATIONS.lasts - 1, () => {
    const z = p.copy(at.foe.flight.position).sub(at.you.flight.position).dot(at.jump.way), { where } = at.jump;
    if (order[order.length - 1] !== where) order.push(where);
    if (at.jump.stationT > 4) (seen[where] ??= []).push(z);
    near += Number(at.foe.flight.position.distanceTo(at.you.flight.position) < 150);
    most = Math.max(most, at.jump.off(at.foe.flight.position, p));
    n++;
    return {};
  }, true);
  assert.deepEqual(order, ['ahead', 'behind', 'beside']);
  const mid = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  assert.ok(mid(seen.ahead) > 50 && mid(seen.behind) < -50 && Math.abs(mid(seen.beside)) < 50, Object.entries(seen).map(([k, l]) => `${k} ${mid(l).toFixed(0)}`).join(', '));
  assert.ok(near / n > 1 / 3, `${((100 * near) / n).toFixed(0)}% of its time within 150`);
  assert.ok(most < JUMP.radius, `${most.toFixed(0)} from the middle`);
});

test('no clock ends it, and it mends nothing; at half its hull it holds its fire, the wall goes dark and you are out in the open dark', () => {
  const at = inside();
  at.sim.invincible = true;
  run(at, 75, () => ({}), true);
  assert.ok(at.star.jump, 'still in it');
  assert.ok(Math.abs(at.foe.dmg.hull / at.foe.dmg.hullMax - WRECK.to) < 0.01, 'as hurt as it was');
  at.foe.dmg.hull = (JUMP.to - 0.001) * at.foe.dmg.hullMax;
  let shots = 0, dimmed = 0;
  for (let t = 0; t < 20 && at.star.jump; t += DT) {
    const leaving = at.jump.leaving !== null, events = run(at, DT, () => ({}), true);
    if (leaving) shots += events.filter((e) => e.type === 'enemyShot' || (e.type === 'fire' && e.owner === 'enemy')).length;
    assert.ok(at.jump.out >= dimmed);
    dimmed = at.jump.out;
  }
  assert.equal(at.star.jump, null);
  assert.equal(shots, 0);
  assert.ok(dimmed > 0.95);
  assert.ok(at.star.dark > 0 && !at.foe.hidden);
  run(at, 6, () => ({}), true);
  assert.ok(at.star.road.on, 'the end of the road');
  assert.ok(OUT.lasts < 4 && IN < 2);
});

test('a shot is gone at the wall, and its wake runs back with the road', () => {
  const at = inside(), out = rightOf(at.you.flight.quaternion, new Vector3());
  run(at, 2, () => ({}), true);
  at.sim.projectiles.spawn({ pos: at.you.flight.position.clone().addScaledVector(out, 20), vel: out.clone().multiplyScalar(400), life: 3, damage: 1, owner: 'player', radius: 1, kind: 'bolt' });
  let most = 0;
  run(at, 1, () => { at.sim.projectiles.forEachActive((b) => { most = Math.max(most, at.jump.off(b.pos, new Vector3())); }); return {}; }, true);
  assert.ok(most > 100 && most < JUMP.radius + 10, `${most.toFixed(0)}`);
  const { trail } = at.star, p = new Vector3();
  let behind = 0;
  for (let i = 0; i < trail.points; i++) if (trail.born[i] > -Infinity) behind = Math.min(behind, p.fromArray(trail.at, i * 6).sub(at.foe.flight.position).dot(at.jump.way));
  assert.ok(behind < -200, `its wake reaches ${behind.toFixed(0)}`);
});
