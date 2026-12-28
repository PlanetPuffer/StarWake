// Inside the jump, the last duel's second place (src/sim/starwakejump.js): the road carries every ship alike and your throttle only shifts you in
// its stretch, only who stops falls into the dark, the wall turns you along it, the Starwake keeps by you ahead, behind and beside, and it ends by its hull alone.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { IN, JUMP, OUT, STATIONS, WALL } from '../src/sim/starwakejump.js';
import { TEAR, WRECK } from '../src/sim/starwakewreck.js';
import { REMEMBERS, ROUND, STAIR } from '../src/sim/starwakejumpgreat.js';
import { DT, controls } from './simkit.js';
import { JUMP_WAYS } from './jumpways.js';
import { starwakeSim } from './starwakekit.js';

/** The duel begun in the jump, its guns and answers still, yours at `throttle`. */
function inside({ ship = 'wayfarer', throttle = 0.5, ...of } = {}) {
  const sim = starwakeSim({ dark: false, jump: true, answers: [], ship, ...of }), star = sim.starwake;
  sim.step(DT, controls(sim));
  sim.player.flight.throttle = throttle;
  star.great.nextAt = star.ways.nextAt = Infinity;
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

/** `kind` of what it does with the road, begun 2 s in, you flying by `fly(ways, jump, f)`; what it cost you, in shares of a stock hull, and what was told. */
function does(kind, fly = () => null, { ship = 'wayfarer', seed = 7, each = () => {} } = {}) {
  const at = inside({ ship, seed }), { ways } = at.star, { dmg, flight } = at.you, told = [];
  run(at, 2);
  dmg.regenRate = 0;
  const was = dmg.hull + dmg.shield, level = at.jump.way.clone();
  at.star.wayBegins(kind);
  for (let t = 0; ways.busy && t < 20; t += DT) {
    told.push(...run(at, DT, () => { const out = fly(ways, at.jump, flight); return { aimDir: level, throttle: 5 * (0.5 - flight.throttle), ...(out && { ...out, throttle: 1 }) }; }).map((e) => ({ ...e, t })));
    ways.nextAt = Infinity;
    each(at, t);
  }
  assert.ok(!ways.busy, 'it ends');
  return { ...at, cost: (was - dmg.hull - dmg.shield) / at.sim.tuning.playerHull, told };
}
const noBoost = (kind) => (w, j, f) => { const out = JUMP_WAYS[kind](w, j, f); return out && { aimDir: out.aimDir }; };

for (const [kind, harm] of [['round', ROUND.harm], ['stair', STAIR.harm], ['remembers', REMEMBERS.harm]]) {
  test(`${kind}: who flies on is struck, and every ship has a way out of it without its boost`, () => {
    let struck = 0;
    for (let seed = 1; seed <= 6; seed++) struck += Number(does(kind, undefined, { seed }).cost > harm - 0.02);
    assert.ok(struck >= 5, `struck in ${struck} of 6`);
    for (const ship of ['wayfarer', 'mattock', 'nightjar', 'tendership']) {
      let cost = 0;
      for (let seed = 1; seed <= 5; seed++) cost += does(kind, noBoost(kind), { ship, seed }).cost;
      assert.ok(cost < 1.01 * harm, `${ship}: ${(100 * cost).toFixed(0)}% in five`); // (once in five at the most)
    }
  });
}

test('the long way round: six lanes 30 and more apart leave each their thread, and come back behind you when their time is up', () => {
  let lanes = [];
  const { told } = does('round', undefined, { each: ({ star }) => { if (star.ways.lanes.length > lanes.length) lanes = star.ways.lanes.map((l) => ({ ...l })); } });
  assert.equal(lanes.length, ROUND.lanes * ROUND.volleys);
  for (const a of lanes) for (const b of lanes) if (a !== b && a.volley === b.volley) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 30);
  const hit = told.find((e) => e.type === 'starwakeRam');
  assert.ok(hit.t > ROUND.back && hit.t < ROUND.back + 1, `struck after ${hit.t.toFixed(1)} s`);
});

test('the winding stair is seen before it reaches you, it fires nothing else, and it turns a turn and a half', () => {
  let laid = null, reached = null, turned = 0, was = null;
  const { told } = does('stair', undefined, { each: (at, t) => {
    const { ways } = at.star, z = at.jump.local(at.you.flight.position, new Vector3()).z;
    if (ways.laying) laid ??= t;
    const a = ways.stands(z);
    if (a !== null) { reached ??= t; if (was !== null) turned += a - was; was = a; }
    if (ways.laying && t > laid + 0.5) assert.ok(Math.abs(at.jump.off(at.foe.flight.position, new Vector3()) - STAIR.wall) < 12, 'at the wall');
  } });
  assert.ok(reached - laid >= 0.5, `${(reached - laid).toFixed(2)} s before`);
  assert.ok(Math.abs(Math.abs(turned) / (2 * Math.PI) - STAIR.turns) < 0.1);
  assert.ok(!told.some((e) => e.type === 'shot'));
});

test('the road remembers: two rents from two sides, each a line across your way before the shaft stands there', () => {
  const rents = [], { told } = does('remembers', undefined, { each: ({ star }) => { for (const r of star.ways.rents) if (!rents.includes(r)) rents.push(r); } }), when = (what) => told.filter((e) => e.type === 'starwakeJump' && e.what === what).map((e) => e.t);
  assert.equal(rents.length, REMEMBERS.lots);
  assert.ok(Math.cos(rents[0].angle - rents[1].angle) < -0.5, 'from two sides');
  assert.deepEqual([...rents.map((r) => r.boss)], [0, 1]);
  const [tears, line, shaft] = ['tears', 'line', 'shaft'].map(when);
  for (const k of [0, 1]) {
    assert.ok(Math.abs(line[k] - tears[k] - REMEMBERS.opens) < 0.05 && Math.abs(shaft[k] - line[k] - REMEMBERS.warns) < 0.05);
    assert.ok(told.filter((e) => e.type === 'starwakeRam')[k].t > shaft[k] + 0.4, 'the shaft stands before you come to it');
  }
});

test('left alone it does all three, never the same twice running, and never two at once with a dash', () => {
  const at = inside();
  at.sim.invincible = true;
  at.star.ways.nextAt = 3;
  at.star.great.nextAt = 0;
  const kinds = run(at, 90, () => { assert.ok(!(at.star.great.busy && at.star.ways.busy)); return {}; }, true).filter((e) => e.type === 'starwakeJump' && e.what === 'begins').map((e) => e.kind);
  assert.ok(kinds.length >= 5, kinds.join(', '));
  assert.equal(new Set(kinds).size, 3);
  assert.ok(kinds.every((k, i) => k !== kinds[i - 1]));
});

test('a blink out past its stretch is no way out of the road: it brings you back', () => {
  const at = inside({ throttle: 1 });
  run(at, 2);
  at.you.flight.position.addScaledVector(at.jump.way, 500);
  run(at, 5);
  assert.ok(along(at) <= JUMP.ahead + 10, `${along(at).toFixed(0)} along`);
});

test('wherever in its stretch you fly it still dashes at you, and lays the stair itself', () => {
  const at = inside({ throttle: 1 });
  run(at, 5);
  assert.ok(along(at) > JUMP.ahead - 60);
  at.star.great.nextAt = 0;
  assert.ok(run(at, 9).some((e) => e.type === 'starwakeDash'), 'it gives its sign');
  for (let t = 0; t < 12 && at.star.great.busy; t += DT) run(at, DT);
  at.star.wayBegins('stair');
  const p = new Vector3();
  let gap = 0;
  run(at, STAIR.sets + 4, () => { if (at.star.ways.laying && at.star.ways.t > STAIR.sets + 0.5) gap = Math.max(gap, at.star.ways.winding(p).distanceTo(at.foe.flight.position)); return {}; });
  assert.ok(gap > 0 && gap < 15, `${gap.toFixed(0)} from its fire`);
});

test('stunned as it winds, it lays no more of its stair', () => {
  const at = inside();
  run(at, 2);
  at.star.wayBegins('stair');
  run(at, STAIR.sets + 1);
  at.foe.stun = 2;
  run(at, 0.1);
  assert.equal(at.star.ways.busy, false);
});

test('unseen, it goes by where it last saw you', () => {
  const at = inside({ throttle: 1, module: 'cloak' });
  run(at, 5);
  at.you.flight.throttle = 0;
  const seen = at.sim.lastSeen, was = at.you.flight.position.clone();
  for (let t = 0; t < 4; t += DT) { run(at, DT, () => ({ brake: true, modules: [t < DT] })); assert.ok(at.you.unseen, 'cloaked'); }
  assert.ok(at.you.flight.position.distanceTo(was) > 120);
  assert.ok(seen.distanceTo(was) < 10);
  const [off_, near] = [at.you.flight.position, was].map((p) => at.foe.flight.position.distanceTo(p));
  assert.ok(near < 170 && off_ > near, `${near.toFixed(0)} from where it saw you, ${off_.toFixed(0)} from you`);
});

test('cloaked as it comes to half its hull, it is seen again before the road ends, and is no longer cloaked after', () => {
  const at = inside();
  at.sim.invincible = true;
  run(at, 3, undefined, true);
  at.foe.dmg.hull = (JUMP.to - 0.001) * at.foe.dmg.hullMax;
  at.foe.cloaked = at.foe.hidden = true;
  for (let t = 0; t < 10 && at.star.jump; t += DT) { run(at, DT, undefined, true); if (at.jump.leaving !== null) assert.ok(!at.foe.cloaked && !at.foe.hidden, 'seen'); }
  assert.equal(at.star.jump, null);
});

test('what falls in from outside the wall is not stopped by it: a mortar strike lands', () => {
  const at = inside(), { up } = at.jump;
  run(at, 2);
  const shell = at.sim.ordnance.spawn({ kind: 'shell', pos: at.you.flight.position.clone().addScaledVector(up, 240), vel: up.clone().multiplyScalar(-300), life: 2, damage: 0, blast: 5, fuse: 0, owner: 'player' });
  let least = Infinity;
  run(at, 0.7, () => { if (shell?.active) least = Math.min(least, at.jump.off(shell.pos, new Vector3())); return {}; });
  assert.ok(least < 60, `it came to ${least.toFixed(0)}`);
});

test('its spores are blown back along the road, and yours are not', () => {
  const at = inside(), z = (p) => at.jump.along(p.pos);
  run(at, 2);
  const [its, yours] = [true, false].map((theirs) => Object.assign(at.sim.spores.lay(at.jump.at, 20, 5), { theirs, damage: 0 }));
  run(at, 1);
  assert.ok(z(its) < -JUMP.blows + 10 && Math.abs(z(yours)) < 1);
});

test('entered far out in the sector, the road is laid in its middle: its end is no edge', () => {
  const sim = starwakeSim({ dark: false, jump: true, answers: [] });
  sim.player.flight.position.set(1500, 0, 0);
  sim.step(DT, controls(sim));
  assert.ok(sim.player.flight.position.length() < 50);
  assert.ok(sim.starwake.foe.flight.position.length() < 200);
});

test('drawn into it from past the sector\'s edge, you are not turned for home: you fly on in it', () => {
  const sim = starwakeSim({ dark: false, jump: true, answers: [] });
  sim.player.flight.position.set(5000, 0, 0);
  sim.player.outside = true; // (as the step before had you)
  for (let i = 0; i < 60; i++) sim.step(DT, controls(sim));
  const { position, quaternion } = sim.player.flight;
  assert.ok(position.length() < 200 && Number.isFinite(quaternion.w), `${position.toArray()}`);
});

test('ended in it, by your death or by the end of the duel, nothing of the road is left', () => {
  const dies = inside();
  run(dies, 2);
  dies.star.wayBegins('remembers');
  run(dies, 1);
  dies.you.dmg.hull = dies.you.dmg.shield = 0.001;
  for (let t = 0; t < 6 && dies.you.alive; t += DT) { dies.you.flight.throttle = 0; dies.you.dmg.hull = Math.min(dies.you.dmg.hull, 0.001); dies.you.dmg.shield = 0; run(dies, DT, () => ({ brake: true })); }
  run(dies, 5);
  const won = inside();
  run(won, 2);
  won.star.wayBegins('stair');
  run(won, 2);
  won.star.beaten();
  run(won, 3);
  assert.equal(won.star.jump, null);
  assert.equal(won.star.ways, null);
});

test('whoever flies straight on in it is never answered with a mortar strike: there is no sky for one to fall from', () => {
  const at = inside({ answers: null });
  at.sim.invincible = true;
  run(at, 50, () => ({}), true);
  assert.ok(Object.keys(at.star.answers.used).length > 0, 'it answers');
  assert.ok(!at.star.answers.used.mortarstrike);
});

test('facing back down the road, it dashes at you from there; flown across it, it does not fall silent to look for a place it cannot have', () => {
  const back = inside({ throttle: 0.25 }), level = back.jump.way.clone().negate().addScaledVector(back.jump.up, 0.02).normalize();
  run(back, 7, () => ({ aimDir: level }));
  assert.ok(along(back) < -100, along(back).toFixed(0));
  back.you.flight.throttle = 0.5;
  Object.assign(back.jump, { station: 1, stationT: 0 }); // (it comes from where you look, so it is behind you on the road)
  back.star.great.nextAt = 0;
  assert.ok(run(back, 12, () => ({ aimDir: level })).some((e) => e.type === 'starwakeDash'), 'from behind');
  const over = inside();
  let sets = 0;
  over.sim.invincible = true;
  over.star.great.nextAt = 3;
  run(over, 30, () => { sets += Number(over.star.great.mode === 'sets') * DT; return { aimDir: over.jump.side.clone().multiplyScalar(Math.sin(over.jump.t * 1.2) < 0 ? -1 : 1) }; }, true);
  assert.ok(sets < 1.5, `${sets.toFixed(1)} s of 30 on its way to one`);
});

test('with the wall before your nose no dash is even begun, so none is put off by it: it comes as soon as there is room', () => {
  const at = inside(), { star, jump, you, foe } = at, { great } = star;
  run(at, 5);
  const faces = (way) => { // you in the middle, turned `way`, and it before you
    you.flight.position.copy(jump.at);
    you.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), way);
    foe.flight.position.copy(jump.at).addScaledVector(way, 100);
    great.nextAt = 0;
    star.controls(DT);
    return great.mode;
  };
  assert.equal(faces(jump.side), 'none');
  assert.equal(great.nextAt, 0, 'nor is the next one put off');
  assert.equal(faces(jump.way), 'sets');
});

test('a siege lock held as you are taken in holds you there, not where it was dropped', () => {
  const sim = starwakeSim({ dark: false, answers: [], side: 'hegemony', ability: 'siegelock' }), { foe } = sim.starwake;
  sim.invincible = true;
  const go = (seconds, c = {}) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim, c)); sim.drainEvents(); } };
  go(6);
  foe.dmg.hull = (WRECK.to - 0.01) * foe.dmg.hullMax;
  for (let t = 0; t < 8 && !(sim.starwake.wreck?.leaving > TEAR.draws - 0.4); t += DT) go(DT);
  go(DT, { ability: true });
  assert.ok(sim.player.ability.active > 0, 'locked');
  for (let t = 0; t < 8 && !sim.starwake.jump; t += DT) go(DT);
  go(0.5);
  assert.ok(sim.starwake.jump.holds(sim.player.flight.position) && Math.abs(sim.starwake.jump.along(sim.player.flight.position)) < 100);
});
