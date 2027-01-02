// The command crawlers of two armies (src/sim/warcrawler.js; the ground war design, section 7c).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CRAWLER, GUARD, QUICK } from '../src/sim/warcrawler.js';
import { FLARES } from '../src/sim/capitalflares.js';
import { FIRE } from '../src/sim/groundwar.js';
import { inSmoke } from '../src/sim/smoke.js';
import { WALL } from '../src/sim/walls.js';
import { APART } from '../src/sim/warwords.js';
import { DT, controls } from './simkit.js';
import { warSim } from './groundwarkit.js';

/** `sim` for `seconds`, `each()` before every step; what happened. */
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) { each(); sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return events;
}
/** A battle at sector 8 with both crawlers in their places, you 900 up and out of everybody's reach. */
function battle({ seed = 5, side = 'compact', seconds = CRAWLER.drives / CRAWLER.speed + 1 } = {}) {
  const sim = warSim({ seed, sector: 8, side });
  sim.invincible = true;
  const [yours, theirs] = sim.groundFight.crawlers, away = () => { sim.player.flight.position.set(0, 900, 0); sim.player.flight.velocity.set(0, 0, 0); };
  run(sim, seconds, away);
  return { sim, yours, theirs, away };
}
/** A place `d` from crawler `c` on its flank `s`, `up` over its middle. */
const beside = (c, s, d, up = 20) => new Vector3(s * d, up, 0).applyQuaternion(c.ship.flight.quaternion).add(c.ship.flight.position);
/** A missile of yours at crawler `c` (or `target`) from `from`. */
const missile = (sim, c, from, { target = c.ship, speed = 90, skin = 0, owner = 'player', side } = {}) => sim.ordnance.spawn({ kind: 'missile', pos: from, vel: c.ship.flight.position.clone().sub(from).normalize().multiplyScalar(speed), life: 8, damage: 60, blast: 0, turnRate: 1, speed, target, targetId: target?.id ?? -1, owner, side, skin });

test('from sector 8 each army has one, with its guard, and none before it', () => {
  assert.equal(warSim({ sector: 7 }).groundFight.crawlers.length, 0);
  for (const side of ['compact', 'hegemony']) {
    const { sim, yours, theirs } = battle({ side }), { at } = sim.groundFight.field;
    assert.deepEqual([yours.ship.friendly, theirs.ship.friendly], [true, false]);
    for (const c of [yours, theirs]) {
      const p = c.ship.flight.position, u = at.u(p.x, p.z), v = at.v(p.x, p.z);
      assert.ok(Math.abs(u - (c === yours ? -CRAWLER.back : 1200 + CRAWLER.back)) < 1, `stands at ${u}`);
      assert.ok(Math.abs(v) >= 300, `off the lanes: ${v}`);
      assert.deepEqual(c.guard.map((g) => g.kind), GUARD.map(([kind]) => kind));
      for (const g of c.guard) assert.ok(g.ship.flight.position.distanceTo(p) <= 90, `${g.kind} ${g.ship.flight.position.distanceTo(p)} off`);
      assert.equal(c.parts.filter((q) => q.role === 'crawlerrack').length, 2);
      assert.equal(c.parts.filter((q) => q.of.startsWith('quick')).length, 2);
      assert.equal(Math.round(c.parts.filter((q) => q.of.startsWith('flak')).reduce((n, q) => n + q.dmg.hullMax, 0) / sim.difficulty.hull), 200);
      assert.equal(sim.groundFight.armies.some((a) => a.driven.list.includes(c.v) || a.marks.some((m) => m.e === c.ship)), false);
    }
  }
});

test('two missiles on their way bring six flares from the side they come from, once in twelve seconds; one brings none', () => {
  const { sim, theirs: c, away } = battle();
  missile(sim, c, beside(c, 1, 215));
  assert.equal(run(sim, 3, away).filter((e) => e.type === 'flaresOut').length, 0, 'one alone');
  for (const up of [50, 70]) missile(sim, c, beside(c, 1, 190, up));
  const thrown = run(sim, 0.1, away).filter((e) => e.type === 'flaresOut');
  assert.equal(thrown.length, 1);
  assert.ok(!thrown[0].first, 'no word of a capital');
  assert.equal(c.ship.crew.length, FLARES);
  assert.ok(thrown[0].pos.distanceTo(beside(c, 1, 60)) < thrown[0].pos.distanceTo(beside(c, -1, 60)));
  run(sim, 5, away);
  for (const up of [50, 70]) missile(sim, c, beside(c, 1, 190, up));
  assert.equal(run(sim, 1, away).filter((e) => e.type === 'flaresOut').length, 0, 'not yet again');
  run(sim, 7, away);
  for (const up of [50, 70]) missile(sim, c, beside(c, 1, 190, up));
  assert.equal(run(sim, 0.5, away).filter((e) => e.type === 'flaresOut').length, 1);
});

test('a rack shot off throws none, and the other flank still does', () => {
  const { sim, theirs: c, away } = battle(), rack = c.parts.find((p) => p.of === 'flares');
  rack.dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: rack.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 });
  run(sim, 0.4, away);
  assert.equal(rack.alive, false);
  assert.ok(c.ship.alive && c.ship.ai.gone.includes('flares'));
  for (const up of [50, 70]) missile(sim, c, beside(c, 1, 190, up));
  assert.equal(run(sim, 0.5, away).filter((e) => e.type === 'flaresOut').length, 0);
  for (const up of [50, 70]) missile(sim, c, beside(c, -1, 190, up));
  assert.equal(run(sim, 0.5, away).filter((e) => e.type === 'flaresOut').length, 1);
});

test('its quick guns shoot down one missile each 0.6 s within 120', () => {
  const { sim, theirs: c, away } = battle();
  missile(sim, c, beside(c, 1, 140), { target: null, speed: 60 });
  assert.ok(run(sim, 2, away).some((e) => e.type === 'intercept' && e.id === c.ship.id));
  assert.equal(c.ship.dmg.hull, c.ship.dmg.hullMax, 'and none came through');
  const many = battle(), { sim: m, theirs: t } = many, fired = [];
  for (let i = 0; i < 8; i++) missile(m, t, beside(t, 1, 100, 10 + 6 * i), { target: null, speed: 1 });
  run(m, 2.5, () => { many.away(); fired.push(t.ship.pivots.map((q) => q.fired)); });
  const [right, left] = t.quick.map((g) => new Set(fired.map((f) => f[g.k]).filter((at) => at > 11.1)).size);
  assert.ok(Math.max(right, left) >= 3 && Math.max(right, left) <= 5, `${right} and ${left} in 2.5 s`);
  assert.equal(Math.min(right, left), 0, 'the other flank cannot turn to them');
});

test('at half its hull it stands in smoke, once, and what was after it has lost it', () => {
  const { sim, theirs: c, away } = battle();
  c.ship.dmg.hull = c.ship.dmg.hullMax * 0.49;
  missile(sim, c, beside(c, 1, 300));
  run(sim, DT, away);
  let after = 0;
  sim.ordnance.forEachActive((o) => { if (o.target === c.ship) after++; });
  assert.equal(after, 0);
  assert.ok(c.ship.hidden && c.v.blind);
  assert.equal(sim.smoke.clouds.length, 2, 'one before its middle and one behind it');
  for (const end of [-0.8, 0.8]) assert.ok(inSmoke(sim.smoke, new Vector3(0, 0, end * c.ship.radius).applyQuaternion(c.ship.flight.quaternion).add(c.ship.flight.position)), 'to its ends');
  run(sim, 10, away);
  assert.ok(!c.ship.hidden && !c.v.blind);
  assert.equal(sim.smoke.clouds.length, 0);
});

test('lost, two of its army\'s squads never set out and its flak and racks rest half as long again', () => {
  const { sim, theirs: c, away } = battle(), { armies } = sim.groundFight;
  c.ship.dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: c.ship.flight.position.clone().add(new Vector3(0, 90, 0)), vel: new Vector3(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 });
  const events = run(sim, 0.6, away);
  assert.equal(c.ship.alive, false);
  assert.ok(c.parts.every((p) => !p.alive));
  assert.ok(events.some((e) => e.type === 'callout' && /crawler/.test(e.text)));
  assert.deepEqual([armies[1].skips, armies[1].slow, armies[0].skips, armies[0].slow], [CRAWLER.squads, CRAWLER.slower, 0, 1]);
  assert.equal(sim.groundFight.over, null);
});

test('the shield of its guard turns to whoever hits it, and the next lot of its fliers comes to it', () => {
  const { sim, theirs: c } = battle(), wall = c.guard.find((g) => g.wall), place = beside(c, 1, 190, 90);
  const stay = () => { sim.player.flight.position.copy(place); sim.player.flight.velocity.set(0, 0, 0); };
  c.ship.dmg.hull = c.ship.dmg.hullMax * 0.7;
  for (const e of sim.groundFight.air.theirs) e.alive = false; // (there is room for one)
  run(sim, 40, () => { stay(); if (Math.round(sim.time * 60) % 60 === 0) c.ship.ai.hitBy = sim.player.id; });
  const p = wall.ship.flight.position, want = Math.atan2(p.x - place.x, p.z - place.z), off = Math.abs(Math.atan2(Math.sin(want - wall.yaw), Math.cos(want - wall.yaw)));
  assert.ok(off < 0.2, `turned to within ${off}`);
  assert.equal(c.foe, sim.player);
  assert.ok(sim.enemies.some((e) => e.lot?.home === c), 'a lot has come');
});

test('their fire has a share of its own for your crawler and its parts, and the usual one for the rest of what is yours', () => {
  const { sim, yours, theirs } = battle(), { groundFight: war } = sim, by = theirs.guard[0].ship.id;
  assert.deepEqual([yours.ship, yours.parts[0], yours.guard[1].ship].map((e) => war.takes(e, by)), [FIRE.crawler, FIRE.crawler, FIRE.theirs]);
});

test('its shield has its wall up toward whoever comes, before anything has hit it, and that wall holds more than another', () => {
  const { sim, theirs: c } = battle(), g = c.guard.find((q) => q.wall), ahead = new Vector3(0, 60, -500).applyQuaternion(c.ship.flight.quaternion).add(c.ship.flight.position);
  assert.equal(g.wall.up, false, 'folded with nobody near');
  run(sim, 6, () => { sim.player.flight.position.copy(ahead); sim.player.flight.velocity.set(0, 0, 0); });
  assert.ok(g.wall.up);
  assert.ok(g.wall.breakAt > 2 * WALL.breaks * sim.difficulty.hull);
  const p = g.ship.flight.position, want = Math.atan2(p.x - ahead.x, p.z - ahead.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(want - g.yaw), Math.cos(want - g.yaw))) < 0.1);
  assert.equal(c.ship.dmg.hull, c.ship.dmg.hullMax);
});

test('parts shot off together come away one after another, and its wreck lies there to the end', () => {
  const { sim, theirs: c, away } = battle();
  for (const p of c.parts) {
    p.dmg.hull = 0.01;
    sim.projectiles.spawn({ pos: p.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 });
  }
  const steps = [];
  run(sim, 4, () => { away(); steps.push(c.ship.ai.gone.length); });
  assert.ok(c.parts.filter((p) => !p.alive).length >= 3);
  assert.equal(c.ship.ai.gone.length, c.parts.filter((p) => !p.alive).length);
  assert.ok(steps.every((n, i) => i < 10 || n - steps[i - 10] <= 1), 'never two in a sixth of a second');
  c.ship.dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: c.ship.flight.position.clone().add(new Vector3(0, 90, 0)), vel: new Vector3(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 });
  const end = run(sim, 0.6, away).find((e) => e.type === 'explode' && e.id === c.ship.id);
  assert.equal(end.wreck.lasting, true);
});

test('a quick gun leaves what is on the other flank to the other one', () => {
  const { sim, theirs: c, away } = battle(), at = [];
  for (let i = 0; i < 4; i++) missile(sim, c, beside(c, -1, 70, 14 + 6 * i), { target: null, speed: 1 });
  missile(sim, c, beside(c, 1, 100, 20), { target: null, speed: 1 });
  run(sim, 1.4, () => { away(); let right = 0; sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.pos.distanceTo(beside(c, 1, 100, 20)) < 10) right++; }); at.push(right); });
  assert.equal(at[0], 1);
  assert.equal(at.at(-1), 0, 'shot down though four are nearer on the left');
});

test('with no missile near its quick guns fire at you within their reach, six shots and a rest', () => {
  const { sim, theirs: c } = battle(), place = beside(c, 1, 130, 60), shots = [];
  run(sim, 8, () => { sim.player.flight.position.copy(place); sim.player.flight.velocity.set(0, 0, 0); for (const g of c.quick) shots.push(g.shots); });
  const most = Math.max(...shots);
  assert.ok(most >= QUICK.shots && most <= 2 * QUICK.shots, `${most} shots in 8 s`);
});

test('its army slower: the flak tank of its own guard too, once it is lost', () => {
  const shots = (slow) => {
    const { sim, theirs: c } = battle(), flak = c.guard.find((g) => g.kind === 'flaktank').ship, place = beside(c, 1, 250, 120);
    c.a.slow = slow;
    run(sim, 40, () => { sim.player.flight.position.copy(place); sim.player.flight.velocity.set(0, 0, 0); });
    return flak.ai.shots;
  };
  const usual = shots(1), slower = shots(CRAWLER.slower);
  assert.ok(usual > 20 && slower < 0.85 * usual, `${slower} shots to ${usual}`);
});

test('a squad that never sets out is one its army sends no vehicle of', () => {
  const { sim, theirs: c, away } = battle(), { armies: [, a] } = sim.groundFight;
  a.skips = CRAWLER.squads;
  let was = a.skips, had = a.driven.list.length, seen = 0;
  run(sim, 90, () => {
    away();
    if (a.skips < was) { seen++; assert.ok(a.driven.list.length <= had, 'nobody came'); }
    [was, had] = [a.skips, a.driven.list.length];
    if (sim.time % 10 < DT) for (const v of a.driven.list) v.ship.dmg.hull = 0.01, sim.projectiles.spawn({ pos: v.ship.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -300, 0), damage: 5, owner: 'player', life: 1, radius: 1 });
  });
  assert.equal(seen, CRAWLER.squads);
  assert.ok(c.ship.alive);
});

test('yours hurt, your control calls you back at half its hull and at a quarter, once each', () => {
  const { sim, yours: c, away } = battle();
  c.ship.dmg.hullMax = 1e6; // (a great rocket at a quarter of its hull would be the end of it, and of the line)
  const said = (share) => run(sim, APART + 1, () => { away(); c.ship.dmg.hull = share * c.ship.dmg.hullMax; }).filter((e) => e.type === 'callout' && /use you back there/.test(e.text));
  assert.equal(said(0.6).length, 0);
  const [half, ...more] = said(0.49), [quarter] = said(0.24);
  assert.match(half.text, /use you back there/);
  assert.match(half.name, /control/);
  assert.equal(more.length, 0);
  assert.notEqual(quarter.text, half.text);
  assert.equal(said(0.2).length, 0);
});

test('their great rockets go for your crawler, from far beyond what they reach else, and in three battles of eight at least one lands in time', () => {
  let missing = 0, landed = 0;
  for (let seed = 5; seed <= 12 && landed < 3; seed++) {
    const { sim, yours: c, away } = battle({ seed }), { armies: [, a] } = sim.groundFight, falls = [];
    c.ship.dmg.hull = c.ship.dmg.hullMax = 1e6;
    for (let t = 0; t < 200 && !falls.length; t += 5) run(sim, 5, () => { away(); for (const v of a.driven.list) if (v.kind === 'greatrockets' && v.salvo.mode !== 'pack' && v.over.distanceTo(c.ship.flight.position) < 40) falls.push(v); });
    if (!falls.length) { missing++; continue; } // (one battle may have no such vehicle near enough so soon)
    let most = 0, last = c.ship.dmg.hull; // (a hit of one is 160 times the sector's damage; no other of theirs comes near that)
    for (let t = 0; t < 120 && most < 160; t += 5) run(sim, 5, () => { away(); most = Math.max(most, last - c.ship.dmg.hull); last = c.ship.dmg.hull; }); // (its quick guns and its flares stop most where few are sent at once: in a quarter of all battles every one)
    if (most > 160) landed++;
  }
  assert.ok(missing <= 2 && landed === 3, `one lands in ${landed}, none is sent at it in ${missing}`); // (in half of all; with rockets that any hit brings down, in one of eight)
});

test('a quick gun fires at whoever its own flank can turn to, though another is nearer on the other', () => {
  const { sim, theirs: c } = battle(), hover = (s, d) => ({ alive: true, flight: { position: beside(c, s, d, 60), velocity: new Vector3() } }), near = [hover(-1, 90), hover(1, 130)], right = c.quick.reduce((g, q) => (c.ship.plan.pivots[g.k].at[0] > c.ship.plan.pivots[q.k].at[0] ? g : q));
  c.a = Object.create(c.a, { prey: { value: near } });
  let most = 0;
  run(sim, 6, () => { sim.player.flight.position.set(0, 900, 0); most = Math.max(most, right.shots); });
  assert.ok(most > 0, 'the right one holds its fire');
});

test('the shield vehicle of its guard drives to its place before it stops to turn to you', () => {
  const { sim, theirs: c } = battle({ seconds: 0.1 }), shield = c.guard.find((g) => g.kind === 'shield').ship;
  run(sim, CRAWLER.drives / CRAWLER.speed + 8, () => { sim.player.flight.position.copy(c.ship.flight.position).add(new Vector3(150, 120, 0)); sim.player.flight.velocity.set(0, 0, 0); });
  const off = shield.flight.position.distanceTo(c.ship.flight.position);
  assert.ok(off > 64, `${off.toFixed(0)} from its crawler, in its way`);
});
