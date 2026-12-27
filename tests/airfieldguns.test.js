// An airfield's anti-air guns (src/gen/airfieldplan.js GUNS, src/sim/airfield.js, src/sim/groundguns.js): how many and where, what they
// see and fire past, whom they go for, and their end.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { onWay } from '../src/gen/baseberths.js';
import { DECK, GUNS, GUN_MOUNT, RUNWAY, gunsAt, spotAt } from '../src/gen/airfieldplan.js';
import { shipHit } from '../src/sim/boss.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';
import { stageShow } from '../src/sim/show.js';
import { clearSky, fieldSim, hold } from './airfieldkit.js';
import { kill } from './groundkit.js';
import { DT, controls } from './simkit.js';

/** `[x, y, z]` of the field's frame in the world, `up` over the ground there at the least. */
const spot = ({ sim, field }, [x, y, z], up = 12) => { const p = spotAt(field.site.at, x, y, z); p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z) + up); return p; };
/** Only the field and its guns left to fight. */
const only = ({ sim, field }) => { for (const e of sim.enemies) if (e !== field.e && !field.guns.includes(e)) e.alive = false; };

test('two guns at sector 4, up to four later, on mounts built on to the deck, clear of all that rolls', () => {
  assert.deepEqual([0, 4, 8, 9, 12, 30].map((s) => gunsAt(s).length), [2, 2, 2, 3, 4, 4]);
  for (const g of GUNS) {
    assert.ok(g.x - GUN_MOUNT >= RUNWAY.x + RUNWAY.half, 'off the deck, not on it');
    assert.ok(g.x - GUN_MOUNT < RUNWAY.x + RUNWAY.half + 6 && g.z - GUN_MOUNT > RUNWAY.foot && g.z + GUN_MOUNT < RUNWAY.back, 'joined to it');
  }
  for (const number of [5, 12]) {
    const { field } = fieldSim({ number }), at = new Vector3(), v = new Vector3();
    assert.deepEqual(field.guns.map((g) => g.role), gunsAt(number).map((g) => g.role));
    for (const [k, h] of GUNS.entries()) for (const g of GUNS.slice(k + 1)) assert.ok(Math.abs(g.z - h.z) > 2 * GUN_MOUNT, 'apart');
    for (const [i, g] of field.guns.entries()) {
      assert.ok(g.alive && !g.required && !g.objective && g.grounded);
      assert.ok(Math.abs(g.flight.position.y - (field.site.at.level + DECK) - g.plan.foot) < 1.5, 'on the deck');
      assert.deepEqual(g.palette, field.e.palette, 'in its paint');
      assert.ok(g.radius < GUN_MOUNT + 1.5, `${g.radius} on its mount`);
      for (const way of field.ways) for (let t = 0; t < way.at(-1).t; t += 0.1) {
        onWay(way, t, at, v);
        assert.ok(at.distanceTo(g.flight.position) > g.radius + 7, `gun ${i} at ${t}`);
      }
    }
  }
});

test('they fire at you in the open, each with its warning first, and see nobody low behind the sheds', () => {
  const said = (from) => {
    const one = fieldSim({ number: 12, seed: 3 }), told = [];
    only(one);
    hold(one.sim, spot(one, from), 25, { each: (events) => { told.push(...events.map((e) => e.type).filter((t) => /flakWall|flakFire|[cC]ue/.test(t))); clearSky(one.sim); } });
    return told;
  };
  const open = said([300, 90, 20]);
  assert.ok(open[0] !== 'flakFire' && open.includes('flakWall') && open.filter((t) => t === 'flakFire').length > 3, open.join());
  assert.deepEqual(said([-80, 14, 25]), []);
});

test('no shot of theirs meets their own field or goes by one of their fighters on its way', () => {
  let shots = 0;
  for (const [seed, r, y] of [[1, 220, 60], [3, 140, 25], [6, 320, 120]]) {
    const one = fieldSim({ seed, number: 12 }), { sim, field } = one, theirs = new Map();
    only(one);
    for (let i = 0; i < 70 / DT; i++) {
      const a = i * DT * 0.35;
      sim.player.flight.position.copy(spot(one, [r * Math.cos(a), y, 10 + r * Math.sin(a)], 10));
      sim.player.flight.velocity.set(0, 0, 0);
      sim.spawnTimer = 1e9;
      field.left = field.full;
      field.send('dart', 1);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      clearSky(sim);
      const now = new Map();
      sim.ordnance.forEachActive((o) => {
        if (o.kind !== 'flak') return;
        const was = theirs.get(o);
        if (!was || was.distanceTo(o.pos) > 40) shots++;
        else assert.equal(shipHit(field.body, was, o.pos, 0, 1), null, 'through its own shed');
        now.set(o, o.pos.clone());
        for (const s of sim.enemies) if (s.alive && s.onStrip) assert.ok(s.flight.position.distanceTo(o.pos) > 8, 'by its own fighter');
      });
      theirs.clear();
      for (const [o, at] of now) theirs.set(o, at);
    }
  }
  assert.ok(shots > 40, `${shots} shots`);
});

test('with you far off they go for a wingman near them', () => {
  const one = fieldSim({ number: 8, wing: true }), { sim, field } = one, mate = sim.wing[0];
  only(one);
  mate.dmg.hull = mate.dmg.hullMax = 1e6;
  const near = spot(one, [260, 80, 20]), far = spot(one, [1200, 200, 900]);
  let at = 0;
  for (let i = 0; i < 40 / DT && !at; i++) {
    mate.flight.position.copy(near);
    sim.player.flight.position.copy(far);
    sim.spawnTimer = 1e9;
    sim.step(DT, controls(sim));
    at = sim.drainEvents().filter((e) => e.type === 'flakFire').length;
    clearSky(sim);
  }
  assert.ok(at > 0, 'at a wingman');
});

test('shot off one by one, the field fights on; it going takes those left with it, for no points', () => {
  const { sim, field } = fieldSim({ number: 12 }), [first, ...rest] = field.guns;
  const own = kill(sim, first);
  assert.ok(!first.alive && field.e.alive && rest.every((g) => g.alive));
  assert.ok(own.some((e) => e.type === 'kill'), 'yours');
  const events = kill(sim, field.e);
  assert.ok(!field.e.alive && rest.every((g) => !g.alive));
  assert.equal(events.filter((e) => e.type === 'kill').length, 1, 'the field alone');
});

test('the ground under their mounts is level, on broken ground too, and the encounters show has them', () => {
  for (const [biome, seed] of [['rocky', 11], ['rocky', 34], ['desert', 23]]) {
    const { sim, field } = fieldSim({ biome, seed, tries: 1, number: 12 }), { at } = field.site, p = new Vector3();
    for (const g of GUNS) for (const dx of [-GUN_MOUNT, 0, GUN_MOUNT]) for (const dz of [-GUN_MOUNT, 0, GUN_MOUNT]) {
      spotAt(at, g.x + dx, 0, g.z + dz, p);
      assert.ok(Math.abs(sim.terrain.surfaceAt(p.x, p.z) - at.level) < 2.5, `${biome} ${seed}: ${sim.terrain.surfaceAt(p.x, p.z) - at.level} at ${g.x + dx}, ${g.z + dz}`);
    }
  }
  assert.equal(stageShow({ id: 'airfield', variant: { key: 'rogue', look: null, elite: false, design: 'rogue', holder: 'rogue' }, ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS }).sim.airfield.guns.length, gunsAt(0).length);
});
