// The airfield at work (src/sim/airfield.js; docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2): its count,
// its scramble, its fighters' way up its strip, and what goes with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { DECK, RUNWAY, SHED, SHEDS, STANDS, reserveAt, spotAt, waits, wayOff } from '../src/gen/airfieldplan.js';
import { onWay } from '../src/gen/baseberths.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { AIRFIELD, FIELD_ROLES, SAID } from '../src/sim/airfield.js';
import { shipHit } from '../src/sim/boss.js';
import { clearSky, farFrom, fieldSim, hold } from './airfieldkit.js';
import { kill } from './groundkit.js';
import { surfaceSim } from './surfacekit.js';

const flown = (sim) => sim.enemies.filter((e) => e.alive && !e.grounded && FIELD_ROLES.includes(e.role));
/** Whether `s` is on its strip, short of the ramp's end. */
const onStrip = (field, s) => [-20, 0, 20].some((z) => spotAt(field.site.at, RUNWAY.x, DECK, z).distanceTo(s.flight.position) < 14);
/** `one`: a field, you far off it, its whole reserve asked up as fast as its strip takes them, each gone as it is off; every event. */
function empty(one, seconds = 260) {
  const all = [];
  hold(one.sim, farFrom(one), seconds, { each: (events) => { all.push(...events); clearSky(one.sim); one.field.send('dart', 2); return one.field.left > 0 || one.field.coming > 0; } });
  return all;
}

test('ten fighters at sector 4, one more each sector, twenty from 14', () => {
  assert.deepEqual([4, 5, 8, 13, 14, 30].map(reserveAt), [10, 11, 14, 19, 20, 20]);
  const { field, sim } = fieldSim({ number: 6 });
  assert.deepEqual([field.full, field.left, field.standing], [12, 12, STANDS.length]);
  assert.ok(sim.enemies.some((e) => e === field.e && e.required && e.objective));
  assert.deepEqual([ROLE_STATS.airfield.hull, field.e.dmg.shieldMax], [320, 0]);
  assert.equal(field.e.dmg.hullMax, sim.enemies.find((e) => e.role === 'generator').dmg.hullMax);
});

test('one off its count each, half and none said once; dry it is a target still, and none of those ships comes from anywhere', () => {
  const one = fieldSim(), { sim, field } = one, events = empty(one);
  const off = events.filter((e) => e.type === 'airfieldLaunch'), said = events.map((e) => e.text ?? e.line).filter((t) => Object.values(SAID).includes(t));
  assert.equal(off.length, field.full);
  assert.deepEqual(off.map((e) => e.left), Array.from({ length: field.full }, (_, i) => field.full - 1 - i));
  assert.deepEqual(said, [SAID.half, SAID.dry]);
  assert.ok(field.left === 0 && field.e.alive && field.e.required && !sim.objective.done);
  const seen = new Set();
  hold(sim, farFrom(one), 90, { comes: true, each: () => { for (const e of sim.enemies) if (e.alive && !e.grounded) seen.add(e.role); clearSky(sim); } });
  assert.deepEqual(FIELD_ROLES.filter((r) => seen.has(r)), []);
});

test('it scrambles once, at a hit or with you within 400, and what it sent is had from the next turns', () => {
  for (const how of ['near', 'hit']) {
    const one = fieldSim({ seed: how === 'near' ? 1 : 4 }), { sim, field } = one, far = farFrom(one);
    let calls = 0;
    const count = (events) => { calls += events.filter((e) => e.type === 'airfieldScramble').length; };
    hold(sim, far, 5, { each: count });
    assert.deepEqual([calls, field.coming, field.left], [0, 0, field.full], how);
    const near = field.e.flight.position.clone().add(new Vector3(0, AIRFIELD.near - 60, 0));
    if (how === 'hit') field.e.dmg.hull -= 5;
    hold(sim, how === 'hit' ? far : near, 0.1, { each: count });
    assert.equal(calls, 1, how);
    const sent = field.coming, owed = field.owed;
    assert.ok(sent >= 2 && owed >= 2, `${how}: ${sent} sent, ${owed} turns`);
    hold(sim, near, 40, { each: (events) => { count(events); clearSky(sim); } });
    assert.deepEqual([calls, field.full - field.left], [1, sent], how);
    while (field.owed > 0) { sim.spawnTimer = 0; hold(sim, far, 0.02, { comes: true }); assert.equal(field.coming, 0); }
  }
});

test('never more ships than the surface has room for, counting those still on its strip', () => {
  const one = fieldSim({ number: 12 }), { sim, field } = one, over = field.e.flight.position.clone().add(new Vector3(0, 300, 0));
  let most = 0, least = 99;
  hold(sim, over, 60, { comes: true, each: () => { const up = sim.enemies.filter((e) => e.alive && !e.grounded && !e.mount && !e.onStrip).length; most = Math.max(most, up + field.coming); least = Math.min(least, field.left); } });
  const none = surfaceSim({ biome: 'desert', number: 12, seed: one.seed, airfield: false });
  let before = 0;
  none.invincible = true;
  hold(none, over, 60, { comes: true, each: () => { before = Math.max(before, none.enemies.filter((e) => e.alive && !e.grounded && !e.mount).length); } });
  assert.ok(least < field.full && most <= Math.max(before, 6), `${most} with it, ${before} without`);
});

test('grazers off it fly as a pair, from either side, as any do; one alone is a strafer', () => {
  const one = fieldSim(), { sim, field } = one, seen = new Set();
  assert.equal(field.send('grazer', 2), 2);
  hold(sim, farFrom(one), 16, { each: () => { for (const e of sim.enemies) if (e.role === 'grazer') seen.add(e); } });
  const [a, b] = [...seen];
  assert.equal(seen.size, 2);
  assert.ok(a.ai.mate === b && b.ai.mate === a);
  field.left = 1;
  assert.equal(field.send('grazer', 2), 1);
  hold(sim, farFrom(one), 12, { each: () => { for (const e of sim.enemies) if (e.role === 'grazer') seen.add(e); } });
  assert.equal(seen.size, 2);
});

test('with the sky full it keeps its scramble for when there is room', () => {
  const one = fieldSim(), { sim, field } = one, near = field.e.flight.position.clone().add(new Vector3(0, 300, 0));
  let calls = 0;
  const count = (events) => { calls += events.filter((e) => e.type === 'airfieldScramble').length; };
  while (sim.spawnEnemy('gunboat', near.clone().add(new Vector3(0, 400, 0))));
  assert.ok(sim.enemies.some((e) => e.role === 'gunboat'));
  hold(sim, near, 3, { each: count });
  assert.deepEqual([calls, field.coming], [0, 0]);
  clearSky(sim);
  hold(sim, near, 0.1, { each: count });
  assert.ok(calls === 1 && field.coming >= 2);
});

test('its fighters roll out, run and climb away, through no hill, wall or ground, and never two together; then they fly', () => {
  for (const [biome, seed] of [['rocky', 1], ['desert', 2], ['ice', 3], ['ice', 4], ['rocky', 9]]) {
    const one = fieldSim({ biome, seed }), { sim, field } = one, { level } = field.site.at, end = spotAt(field.site.at, RUNWAY.x, 0, RUNWAY.lip), along = spotAt({ x: 0, z: 0, level: 0, yaw: field.site.at.yaw }, 0, 0, -1);
    let freed = 0;
    const on = new Set();
    hold(sim, farFrom(one), 45, { each: () => {
      field.send('dart', 2);
      const out = sim.enemies.filter((e) => e.alive && e.onStrip);
      for (const s of out) {
        on.add(s);
        const p = s.flight.position, ground = sim.terrain.surfaceAt(p.x, p.z);
        assert.ok(p.y - ground > 2, `${biome}: ${(p.y - ground).toFixed(1)} over the ground`);
        assert.ok(s.idle, biome);
        if (p.clone().sub(end).dot(along) < 0) assert.ok(p.y > level, `${biome}: ${(p.y - level).toFixed(1)} over its strip`);
        else assert.ok(p.y - ground > 8, `${biome}: ${(p.y - ground).toFixed(1)} over the ground past its strip`); // (there they hug it 13 up, down with it where it falls away: airfieldplan.js LANE)
        const inside = SHEDS.some((z) => spotAt(field.site.at, (SHED.mouth + SHED.back) / 2, DECK, z).setY(p.y).distanceTo(p) < (SHED.mouth - SHED.back) / 2 + 2); // still under its roof
        if (!inside) assert.equal(shipHit(field.body, p, p, 0.5, 1), null, `${biome}: in a wall at ${p.toArray().map(Math.round)}`);
        for (const o of out) if (o !== s) assert.ok(o.flight.position.distanceTo(p) > 9, `${biome}: ${o.flight.position.distanceTo(p).toFixed(1)} apart`);
      }
      for (const s of on) if (s.alive && !s.onStrip && !s.idle) { freed++; on.delete(s); assert.ok(s.flight.velocity.length() > 60, biome); s.alive = false; }
    } });
    assert.ok(freed >= 6, `${biome}: ${freed} off in 45 s`);
  }
});

test('destroyed, what is left goes with it and is said, those on the strip get away, and it bursts in turn', () => {
  const one = fieldSim(), { sim, field } = one, far = farFrom(one), all = [];
  hold(sim, far, 14, { each: (events) => { all.push(...events); field.send('dart', 2); return !sim.enemies.some((e) => e.alive && e.onStrip && onStrip(field, e)); } });
  const rolling = sim.enemies.filter((e) => e.alive && e.onStrip && onStrip(field, e));
  assert.ok(rolling.length > 0);
  all.push(...kill(sim, field.e));
  assert.ok(!field.e.alive);
  hold(sim, far, 5, { each: (events) => all.push(...events) });
  assert.equal(field.left, 0);
  assert.ok(rolling.some((s) => s.alive && !s.onStrip), rolling.map((s) => `${s.alive} ${!!s.onStrip}`).join('; '));
  const bursts = all.filter((e) => e.type === 'airfieldBurst');
  assert.ok(bursts.length >= 7 && bursts.at(-1).last && !bursts.slice(0, -1).some((e) => e.last));
  assert.equal(all.filter((e) => e.type === 'callout' && e.text.startsWith('Strip\'s gone.')).length, 1);
  const pays = all.filter((e) => e.type === 'targetDown').length, after = new Set();
  clearSky(sim);
  hold(sim, far, 60, { comes: true, each: () => { for (const e of flown(sim)) after.add(e.role); clearSky(sim); } });
  assert.deepEqual([pays, after.size], [1, 0], [...after].join());
});

test('while the great walker fights you its count stands still', () => {
  let one = null;
  for (let seed = 1; seed < 30 && !one?.sim.walker; seed++) one = fieldSim({ biome: 'rocky', number: 8, walker: 'siege', seed, tries: 30 });
  const { sim, field } = one, over = field.e.flight.position.clone().add(new Vector3(0, 200, 0));
  sim.walker.mode = 'fight';
  hold(sim, over, 8, { comes: true, each: () => { sim.walker.mode = 'fight'; } });
  assert.deepEqual([field.left, field.coming], [field.full, 0]);
});

test('the wait between any two leaves them clear of each other all the way', () => {
  const { field } = fieldSim(), n = SHEDS.length + STANDS.length, a = new Vector3(), b = new Vector3(), v = new Vector3();
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const w = waits(i, j), [p, q] = [wayOff(field.site, i), wayOff(field.site, j)];
    assert.ok(w >= 0.6 && w < 9, `${i} then ${j}: ${w}`);
    if (i === j && i >= SHEDS.length) continue; // one stand, one ship
    for (let t = w; t < p.at(-1).t; t += 0.1) { onWay(p, t, a, v); onWay(q, t - w, b, v); assert.ok(a.distanceTo(b) > 12, `${i} then ${j} at ${t.toFixed(1)}: ${a.distanceTo(b).toFixed(1)}`); }
  }
});
