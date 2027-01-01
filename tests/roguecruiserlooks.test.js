// How the rogues' cruiser looks when it comes back (gen/shipkit/roguecruiserback.js), by what it remembers of you (sim/roguecruiserback.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ENGINES, FINS, UNIT } from '../src/gen/roguecruiserplan.js';
import { drawn, fine, stood } from './roguecruiserlook.js';
import { WEAPON_KINDS } from '../src/sim/matchups.js';

const { ROGUE_CRUISER, createRogueCruiser, looksBy } = await import('../src/render/roguecruiser.js');
const { createCruisers } = await import('../src/render/cruiser.js');
const V = (...p) => new THREE.Vector3(...p), STATES = [1, 2, 3].flatMap((escapes) => WEAPON_KINDS.map((plated) => ({ escapes, plated })));
/** The paints of a part's triangles and how many of each. */
const paints = (tris, part) => { const out = {}; for (const t of tris) if (t.part === part) out[t.slot] = (out[t.slot] ?? 0) + 1; return out; };

test('however it comes back it is drawn in her budget, near and far off', () => {
  for (const back of STATES) for (const [is, most] of [[true, 18000], [false, 4000]]) {
    const size = drawn(is, back).k.size();
    assert.ok(size <= most, `${looksBy(back)}: ${size}${is ? '' : ' far off'}`);
  }
});

test('a stripe on each fin for each escape, on both its broad faces, wide enough to count', () => {
  for (const is of [true, false]) for (const escapes of [1, 2, 3]) {
    const tris = stood({ act: 0 }, { of: drawn(is, { escapes, plated: 'kinetic' }) });
    for (const f of FINS) {
      const on = tris.filter((t) => t.part === f.name && t.slot === 'iron'), at = new Map();
      for (const t of on) { const z = t.p.map((c) => c.z), key = Math.round((Math.max(...z) + Math.min(...z)) * 5); at.set(key, { n: (at.get(key)?.n ?? 0) + 1, wide: (Math.max(...z) - Math.min(...z)) * UNIT }); }
      assert.equal(on.length, escapes * 4, `${f.name}, ${escapes}`);
      assert.ok([...at.values()].every((s) => s.wide > 4), `${[...at.values()].map((s) => s.wide)}`);
    }
  }
});

test('scars are the same ones each time and more with each escape', () => {
  const at = [0, 1, 2, 3].map((escapes) => stood({ act: 0 }, { of: drawn(true, escapes ? { escapes, plated: 'acid' } : undefined) }).filter((t) => t.part === 'skin' && t.slot === 'primer').map((t) => t.p.map((c) => c.toArray().map((v) => v.toFixed(2))).join()));
  for (let n = 2; n <= 3; n++) {
    assert.ok(at[n].length > at[n - 1].length);
    for (const t of at[n - 1]) assert.ok(at[n].includes(t), t);
  }
});

test('its plates tell the weapon they are against', () => {
  const skins = WEAPON_KINDS.map((plated) => paints(stood({ act: 0 }, { of: drawn(true, { escapes: 1, plated }) }), 'skin')), bare = paints(stood({ act: 0 }), 'skin');
  assert.equal(new Set(skins.map((p) => JSON.stringify(p))).size, WEAPON_KINDS.length);
  WEAPON_KINDS.forEach((kind, i) => assert.equal(Boolean(skins[i].glass), kind === 'energy', `${kind}: only against energy is it a mirror`));
  assert.ok(!bare.glass);
});

test('its mirrors face out of the hull', () => {
  for (const is of [true, false]) {
    const all = stood({ act: 0 }, { of: drawn(is, { escapes: 1, plated: 'energy' }) }).filter((t) => t.slot === 'glass');
    assert.ok(all.length >= 14, `${all.length}`);
    for (const { p: [a, b, c] } of all) {
      const way = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), at = a.clone().add(b).add(c).setZ(0).normalize();
      assert.ok(way.dot(at) > 0.3, `${way.dot(at)}`);
    }
  }
});

test('a cage round each engine, that goes with it, and none on a new one', () => {
  const back = drawn(true, { escapes: 1, plated: 'energy' }), tris = stood({ act: 1 }, { of: back });
  const wide = (all, { name, at: [x, y], r }) => Math.max(...all.filter((t) => t.part === name).flatMap((t) => t.p.map((c) => Math.hypot(c.x - x, c.y - y)))) / r;
  const hull = (all) => all.filter((t) => t.part === 'hull').length;
  assert.equal(hull(tris), hull(stood({ act: 1 })), 'nothing of it is left on the hull');
  for (const e of ENGINES) {
    assert.ok(wide(tris, e) > 1.2 && wide(stood({ act: 1 }), e) < 1.16, e.name);
    assert.ok(!stood({ act: 1 }, { of: back, gone: [e.name] }).some((t) => t.part === e.name));
  }
});

test('the cruiser that comes is drawn by its own memory, whatever was made ready', () => {
  const cruisers = createCruisers(new THREE.Group(), { explosion() {} }, V(1, 0, 0)), flight = { position: V(), quaternion: new THREE.Quaternion() }, size = (s) => s.hull.geometry.attributes.position.count / 3;
  const back = { escapes: 2, plated: 'acid' }, run = (steps) => { for (const _ of steps); };
  run(cruisers.prepare(ROGUE_CRUISER, back));
  const first = cruisers.add(ROGUE_CRUISER, flight, back);
  assert.equal(first.looks, looksBy(back));
  assert.equal(size(first), drawn(true, back).k.size());
  run(cruisers.prepare(ROGUE_CRUISER, back));
  const other = cruisers.add(ROGUE_CRUISER, flight); // (a new one came all the same)
  assert.equal(size(other), fine.k.size());
  const one = createRogueCruiser(back);
  one.hurt('engine 1', V());
  one.update(0.1, V(0, 0, 200), () => {});
  one.dispose();
  cruisers.dispose();
});
