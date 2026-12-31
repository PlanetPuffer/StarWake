// What the rogues' cruiser fights with (src/sim/roguecruiserguns.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 4).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { FINS, GUNS, NOSE_BORE, PRONGS, UNIT, clear, finFrame, noseAt, noseClear, prongEnd } from '../src/gen/roguecruiserplan.js';
import { createRng } from '../src/core/rng.js';
import { toLocal } from '../src/sim/boss.js';
import { BOLT, LIGHT, SHOCK, SHOOTS_DOWN, STAGES } from '../src/sim/roguecruiserguns.js';
import { squadronSim } from './handskit.js';
import { DT, arena, controls } from './simkit.js';

const V = (...p) => new Vector3(...p);
/** Hard round to your right, at full speed. */
const TURNS = (sim) => ({ throttle: 1, aimDir: V(1, 0, 0).applyQuaternion(sim.player.flight.quaternion) });
/** Part `name` of it shot off, open as it is, from right by it. */
function knock(sim, c, name) {
  const p = c.parts.find((q) => q.of === name), at = p.flight.position, nose = V(0, 0, -1).applyQuaternion(c.flight.quaternion);
  const out = name === 'prow' ? nose : at.clone().sub(c.flight.position).projectOnPlane(nose).normalize(), far = p.plate.kind === 'fin' ? 60 : 16;
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(out, far), vel: out.multiplyScalar(-400).add(c.flight.velocity), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 20 && p.alive; i++) sim.step(DT, controls(sim));
  assert.equal(p.alive, false, name);
}
/** It gliding open round you, `left` of its hull, `off` shot off it; `each(events, t)` after every step for `s` seconds. */
function fight({ seed = 5, wing = 0, left = 1, off = [], s = 60, extra = {}, each = () => {}, hurt = false }) {
  const sim = wing ? squadronSim({ wing, seed }) : arena({}, {}, seed);
  sim.invincible = !hurt;
  const c = sim.callRogueCruiser();
  sim.step(DT, controls(sim, typeof extra === 'function' ? extra(sim) : extra));
  const seen = [];
  let open = 0;
  for (let t = 0; t < s + open && t < 200; t += DT) {
    c.dmg.hull = left * c.dmg.hullMax;
    sim.step(DT, controls(sim, typeof extra === 'function' ? extra(sim) : extra));
    const evs = sim.drainEvents();
    if (!open && c.fly.state === 'glide') { open = t; for (const name of off) knock(sim, c, name); }
    for (const e of evs) if (e.type === 'sheath' || e.type === 'lampBurn') seen.push({ ...e, t });
    each({ sim, c, evs, t });
  }
  return { sim, c, seen, warns: seen.filter((e) => e.what === 'warns') };
}

test('nothing it fires crosses its nose, its guns or its fins, however it lies and whatever is off it', () => {
  let shots = 0;
  const off = [[], ['fin 1'], ['fin 2', 'gun 2'], ['fin 3', 'gun 1'], ['prow']];
  off.forEach((gone, k) => fight({ seed: 11 + k, left: k % 2 ? 0.35 : 0.6, off: gone, s: 45, extra: k % 2 ? TURNS : {}, each({ sim, c }) {
    for (const l of sim.lines) {
      if (l.ship.mount?.host !== c) continue;
      shots++;
      const from = toLocal(c, l.from, V()).divideScalar(UNIT), to = toLocal(c, l.to, V()).divideScalar(UNIT), i = GUNS.findIndex((g) => g.name === l.ship.of);
      const pose = c.arms.pose;
      assert.ok(i < 0 ? noseClear(to, pose) : clear(i, to, pose), `${l.ship.of} at ${to.toArray().map(Math.round)}`);
      const far = to.clone().sub(from).setLength(400).add(from);
      for (let f = 0; f < 3; f++) { // every fin stands behind where it leaves from, and it goes ahead
        if (c.gone.has(FINS[f].name)) continue;
        assert.ok(far.z < from.z && c.parts[f].mount.offset.z / UNIT > from.z, 'ahead of the fins');
      }
      assert.ok(l.spec.width <= (i < 0 ? NOSE_BORE : 0.6) * UNIT + 1e-9);
    }
  } }));
  assert.ok(shots > 500, `${shots}`);
});

test('the nose lets its lightning out between its parted prongs, no wider than the gap, and at nobody beside or behind it', () => {
  const at = noseAt(1, V()), ends = PRONGS.map((p) => prongEnd(p, 1, V()));
  assert.ok(NOSE_BORE > 0.2);
  for (const e of ends) assert.ok(Math.hypot(e.x - at.x, e.y - at.y) >= NOSE_BORE * 0.95, 'within them');
  assert.ok(noseClear(V(0, 0, -300)) && noseClear(V(60, 40, -300)) && !noseClear(V(300, 0, -60)) && !noseClear(V(0, 0, 200)));
  assert.ok(!noseClear(V(0, 0, -300), { act: 0.6, gone: [] }) && !noseClear(V(0, 0, -300), { act: 1, gone: ['prow'] }));
});

test('with most of its hull it does one thing at a time, with five seconds between; then oftener and in twos; last only in twos', () => {
  for (const [left, stage] of [[1, 0], [0.6, 1], [0.3, 2]]) {
    const { warns } = fight({ seed: 7, left, s: 90 }), rounds = [];
    for (const w of warns) { if (rounds.length && w.t - rounds.at(-1).t < 1.2) rounds.at(-1).of.push(w.attack); else rounds.push({ t: w.t, of: [w.attack] }); }
    const twos = rounds.filter((r) => r.of.length === 2).length;
  
    assert.ok(rounds.length >= 5, `${rounds.length} rounds`);
    if (stage === 0) assert.equal(twos, 0);
    if (stage === 1) assert.ok(twos >= rounds.length * 0.3 && twos <= rounds.length * 0.6, `${twos} of ${rounds.length}`);
    if (stage === 2) assert.equal(twos, rounds.length);
    const least = Math.min(...rounds.slice(1).map((r, i) => r.t - rounds[i].t));
    assert.ok(least >= STAGES[stage].rest[0] + 2, `${least} between two`);
    if (stage === 0) for (let i = 1; i < rounds.length; i++) assert.notEqual(rounds[i].of[0], rounds[i - 1].of[0], 'never twice running');
  }
});

test('two together end their warnings together, neither sooner than alone', () => {
  let burns = 0;
  const was = new Map();
  fight({ seed: 3, left: 0.3, s: 40, each({ sim, c, t }) {
    const mine = sim.lines.filter((l) => l.ship.mount?.host === c), fresh = mine.filter((l) => l.phase === 'burn' && !was.has(l));
    for (const l of fresh) was.set(l, t);
    if (fresh.length && mine.some((l) => l.spec.storm) && mine.some((l) => !l.spec.storm)) burns++;
    for (const l of fresh) assert.ok(mine.every((o) => o.phase === 'burn' || o.t < 0.45), 'together');
  } });
  assert.ok(burns > 1, `${burns}`);
});

test('each line follows, lies still where it was laid, and only then hurts: whoever flies on straight is hit, whoever turns is not', () => {
  const hits = (extra) => {
    let harm = 0, last = null;
    const { warns } = fight({ seed: 9, s: 60, hurt: true, extra, each({ sim }) {
      const { dmg } = sim.player, now = dmg.hull + dmg.shield;
      if (last !== null && now < last - 1e-6) harm += last - now;
      dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
      last = dmg.hull + dmg.shield;
    } });
    return { harm, n: warns.length };
  };
  const straight = hits({}), turns = hits(TURNS);

  assert.ok(straight.harm > 40 && turns.harm < straight.harm * 0.25);
});

test('the lightning shocks whom it hits: two every half second for three seconds, and a second hit only starts it again', () => {
  let at = null, bites = 0;
  const { seen } = fight({ seed: 9, s: 60, hurt: true, each({ sim, evs, t }) {
    if (evs.some((e) => e.what === 'shocks')) { at = t; bites = 0; }
    assert.ok(sim.shocks.length <= 1);
    if (sim.shocks.length) assert.ok(sim.shocks[0].left <= SHOCK.time + 1e-9);
    const { dmg } = sim.player;
    if (at !== null && t > at && dmg.hull + dmg.shield < dmg.hullMax + dmg.shieldMax - 1e-6 && t < at + SHOCK.time + 0.1) bites++;
    dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
    if (at !== null && t > at + SHOCK.time + 0.1) { assert.ok(bites >= 6 && bites <= 8, `${bites}`); at = null; }
  } });
  assert.ok(seen.some((e) => e.what === 'shocks'));
});

test('its lamps burn missiles fired at it, one a lamp every three seconds, and with both off none', () => {
  const burnt = (off) => {
    let fired = 0;
    const { seen } = fight({ seed: 5, s: 24, off, each({ sim, c, t }) {
      if (c.fly.state !== 'glide' || Math.floor(t) === fired) return;
      fired = Math.floor(t);
      const aim = c.parts.find((q) => q.of === 'prow'), { position: p } = sim.player.flight, to = c.flight.position.clone().sub(p).normalize();
      sim.ordnance.spawn({ kind: 'missile', owner: 'player', pos: p.clone().addScaledVector(to, 30), vel: to.multiplyScalar(90), target: aim, targetId: aim.id, damage: 1, life: 9, speed: 90, turnRate: 2 });
    } });
    return seen.filter((e) => e.type === 'lampBurn');
  };
  const both = burnt([]), none = burnt(['gun 1', 'gun 3']);
  assert.ok(both.length >= 3, `${both.length}`);
  for (let i = 2; i < both.length; i++) assert.ok(both[i].t - both[i - 2].t >= SHOOTS_DOWN.every - 0.1);
  assert.equal(none.length, 0);
});

test('with the point off there is no lightning, with one lamp one line, and with all of it off it only flies', () => {
  const names = (off) => new Set(fight({ seed: 4, off, s: 40 }).warns.map((w) => w.attack));
  assert.deepEqual([...names(['prow'])], ['lamps']);
  assert.deepEqual([...names(['gun 1', 'gun 3'])], ['lightning']);
  assert.equal(names(['prow', 'gun 1', 'gun 3']).size, 0);
  let most = 0;
  fight({ seed: 4, off: ['prow', 'gun 1'], s: 30, each: ({ sim }) => { most = Math.max(most, sim.lines.length); } });
  assert.equal(most, 1);
});

test('about a quarter of its attacks are at your squadmates, and every ship not its own is hurt by its lines', () => {
  let mates = 0, all = 0;
  for (const seed of [1, 2, 3]) for (const w of fight({ seed, wing: 3, s: 90 }).warns) { all++; if (w.mate !== undefined) mates++; }

  assert.ok(mates / all > 0.1 && mates / all < 0.55, `${mates} of ${all}`);
});

test('the same seed fights the same', () => {
  const run = () => fight({ seed: 6, left: 0.6, s: 40 }).seen.map((e) => `${e.what}${e.attack ?? ''}${e.t.toFixed(3)}`).join();
  assert.equal(run(), run());
});
