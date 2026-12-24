// The weapons seen on a kit ship (gen/shipkit/arsenal.js): every primary and secondary the game sells has a model, it
// sits in any seat, its rack shows its charges, and it keeps the triangles the design gives it (the Cost and Weapons
// on the ship sections of docs/superpowers/specs/2026-12-23-ship-looks-design.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKit } from '../src/gen/shipkit/kit.js';
import { arm, PRIMARIES, SECONDARIES, SEATS, WELL } from '../src/gen/shipkit/arsenal.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { ITEMS, statsFor, MAX_LEVEL } from '../src/sim/arsenal.js';
import { SHIPS } from '../src/sim/progress.js';
import { testHull } from './kithull.js';

const ids = (kind) => Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind);
/** The most charges `id` can hold: at its top level, on a ship whose trait adds to them. */
const most = (id) => statsFor(id, MAX_LEVEL).charges + Math.max(0, ...Object.values(SHIPS).flatMap((s) => (s.traits ?? []).map((t) => t.charges ?? 0)));
const values = (g, name) => [...new Set(g.attributes[name].array)].sort((a, b) => a - b);
const tris = (g) => g.attributes.position.count / 3;

/** One seat on an otherwise empty ship, armed. */
function mount({ gun, slot, charges, primary = 'pulse', fine = true }) {
  const k = createKit({ fine });
  arm(k, { guns: gun ? [{ at: [0, 0, 0], u: 1, ...gun }] : [], secondary: slot ? [{ at: [0, 0, 0], u: 1, ...slot.seat }] : [] },
    { primary, secondaries: slot ? [slot.id ? { id: slot.id, charges } : null] : [] });
  return { k, g: k.finish({ shade: false }) };
}

test('every primary and secondary the game sells has a model and a seat', () => {
  assert.deepEqual(Object.keys(PRIMARIES).sort(), ids('primary').sort());
  assert.deepEqual(Object.keys(SECONDARIES).sort(), ids('secondary').sort());
  assert.deepEqual(Object.keys(WELL).filter((id) => id !== 'bare').sort(), ids('secondary').sort());
});

test('every weapon sits in every kind of seat', () => {
  const seats = [{}, { seat: 'none' }, { seat: 'well', pair: true }, { dir: -1 }, { foot: 0.1, flare: 0, low: 0.5, run: 0.2 }];
  for (const primary of ids('primary')) for (const gun of [{}, { seat: 'none' }, { foot: 0.1 }]) assert.ok(tris(mount({ gun, primary }).g) > 0, primary);
  for (const id of [...ids('secondary'), null]) for (const seat of seats) {
    const { g } = mount({ slot: { seat, id }, charges: id ? most(id) : 0 });
    assert.ok(g.attributes.position.array.every(Number.isFinite), `${id} ${JSON.stringify(seat)}`);
  }
});

test('a seat on a moving part carries its weapon, and the left hand\'s on its mirror image', () => {
  const k = createKit();
  let part;
  k.move([1, 0, 0], () => ({}), (on) => { part = on; });
  arm(k, { guns: [{ at: [1, 0, 0], u: 0.5, on: part, seat: 'none' }], secondary: [] }, { primary: 'rail', secondaries: [] });
  const g = k.finish({ shade: false }), x = g.attributes.position, p = g.attributes.part;
  // The rail driver's rails recoil on a part of their own, riding on the seat's; the rest is on the seat's.
  for (let v = 0; v < x.count; v++) {
    let at = p.getX(v);
    while (k.parts[at].on >= 0) at = k.parts[at].on;
    assert.equal(Math.sign(k.parts[at].at[0]), Math.sign(x.getX(v)));
  }
});

test('at rest nothing on a weapon moves', () => {
  for (const primary of ids('primary')) {
    const { k } = mount({ gun: {}, primary }), moves = createMoves(k.parts);
    moves.set(restState());
    for (let i = 0; i < k.parts.length; i++) {
      assert.deepEqual(moves.uniforms.uTurn.value[i].toArray().map(Math.abs), [0, 0, 0, 1], primary);
      assert.deepEqual(moves.uniforms.uSlide.value[i].toArray().map(Math.abs), [0, 0, 0, 0], primary);
    }
  }
});

test('a rack shows each charge it holds, up to the most a ship can carry', () => {
  for (const id of ids('secondary')) for (let charges = 1; charges <= most(id); charges++) for (const pair of [false, true]) {
    const slot = { id, seat: { pair } }, shown = values(mount({ slot, charges }).g, 'round').filter((r) => r > 0);
    const where = `${id}, ${charges} charges${pair ? ', a pair' : ''}`;
    // The lance's bar and the EMP's light are one each side, lit while there is a charge; each side of a pair has its
    // own charges, or the one both show.
    if (id === 'lance' || id === 'emp') assert.deepEqual(shown, pair && charges > 1 ? [1, 2] : [1], where);
    // The pod's tubes go out in shares: as many shares as the side has charges.
    else assert.deepEqual(shown, Array.from({ length: charges }, (_, n) => n + 1), where);
  }
});

test('the second slot\'s rounds are its own', () => {
  const k = createKit();
  arm(k, testHull(k), { primary: 'pulse', secondaries: [{ id: 'seeker', charges: 2 }, { id: 'mines', charges: 3 }] });
  assert.deepEqual(values(k.finish({ shade: false }), 'round'), [0, 1, 2, 17, 18, 19]);
});

// The design's triangles for one mount with its seat, its rack loaded: four seekers, two penetrators, five mines, three
// of the others that count.
const LOADED = { seeker: 4, penetrator: 2, mines: 5, flak: 3, siegemortar: 3, sporepod: 3, swarm: 2, lance: 1, emp: 1 };
const DESIGN = { pulse: 1100, scatter: 1150, rail: 900, needlegun: 750, arccaster: 1400, ricochet: 600, beamcarbine: 650, massdriver: 950, acidsprayer: 1450, seeker: 1450, penetrator: 700, swarm: 1300, lance: 1150, flak: 450, mines: 2300, emp: 1200, siegemortar: 650, sporepod: 1600 };

test('each mount keeps the triangles the design gives it, and fewer far off', () => {
  for (const [id, budget] of Object.entries(DESIGN)) {
    const gun = ITEMS[id].kind === 'primary';
    // A gun seat is drawn on both sides of the ship: one mount is half.
    const count = (fine) => tris(mount(gun ? { gun: { at: [1, 0, 0] }, primary: id, fine } : { slot: { seat: {}, id }, charges: LOADED[id], fine }).g) / (gun ? 2 : 1);
    const near = count(true), far = count(false);
    assert.ok(near <= budget + 50, `${id}: ${near} triangles, the design's ${budget}`);
    assert.ok(near >= budget * 0.8, `${id}: ${near} triangles, so the design's ${budget} is stale`);
    assert.ok(far < near * 0.8, `${id} far off: ${far} of ${near}`);
  }
});
