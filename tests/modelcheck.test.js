// The check for drawing mistakes (scripts/studio/check.js), proved on mistakes planted on purpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MODELS } from '../scripts/studio/kitmodels.js';
import { checkModel, report } from '../scripts/studio/check.js';

const box = (k, size, at, o) => k.box(size, at, { both: false, cut: 0, ...o });
const body = (k) => box(k, [2, 1, 4], [0, 0, 0]);
const kinds = (r) => r.findings.map((f) => `${f.kind} ${f.part}`);
const only = (r, kind, part) => {
  assert.deepEqual(kinds(r), [`${kind} ${part}`], report(r));
  return r.findings[0];
};

test('a model with nothing wrong is clean, moving parts and all', () => {
  const r = checkModel({ name: 'ship', draw: (k) => {
    body(k);
    k.box([0.4, 0.2, 1], [1.15, 0, 0], {}); // a pod up against each side
    k.move([0, 0.5, 0], (s) => ({ turn: [0, s.yaw, 0] }), () => box(k, [0.5, 0.4, 0.5], [0, 0.65, 0]), { far: true });
  } });
  assert.deepEqual(r.findings, [], report(r));
});

test('a lump joined to nothing is found, and how far off it is', () => {
  const f = only(checkModel({ name: 'ship', draw: (k) => { body(k); box(k, [0.5, 0.5, 0.5], [2, 0, 0]); } }), 'loose', 'the hull');
  assert.ok(Math.abs(f.by - 0.75) < 0.02, `${f.by}`);
  assert.equal(f.when, 'at rest');
  assert.match(f.says, /joined to nothing/);
});

test('two shapes that only pass through each other are joined', () => {
  const r = checkModel({ name: 'cross', draw: (k) => { box(k, [4, 0.2, 0.2], [0, 0, 0]); box(k, [0.2, 4, 0.2], [0, 0, 0]); box(k, [0.05, 0.05, 0.05], [0, 0, 0]); } });
  assert.deepEqual(r.findings, [], report(r));
});

test('a moving part that slides off what carries it is found, and when', () => {
  const r = checkModel({ name: 'ship', draw: (k) => {
    body(k);
    k.move([1, 0, 0], (s) => ({ slide: [s.act, 0, 0] }), () => box(k, [0.4, 0.4, 1], [1.2, 0, 0]), { name: 'pod' });
  } });
  const f = only(r, 'carried', 'pod');
  assert.ok(Math.abs(f.by - 1) < 0.05, `${f.by}`);
  assert.match(f.when, /act 1/);
});

test('a jointed model whose pose moves its pieces twice over is found: the rocket truck\'s side racks', () => {
  const r = checkModel({
    name: 'truck',
    pieces: {
      bed: { draw: (k) => box(k, [4.1, 0.3, 3], [0, 0, 0]) },
      ...Object.fromEntries([0, 1, 2].map((i) => [`rack${i}`, { draw: (k) => box(k, [1.2, 0.6, 3], [0, 0, 0]), on: 'bed', at: [(i - 1) * 1.3, 0.4, 0] }])),
    },
    // The mistake: a place given to what already stands there, so the side racks stand twice as far out.
    pose({ fan = 0 }, p) { for (let i = 0; i < 3; i++) p[`rack${i}`].position.set((i - 1) * (1.3 + 0.3 * fan), 0, 0); },
    travel: { fan: [0, 1] },
  });
  assert.deepEqual(r.findings.map((f) => f.part).sort(), ['rack0', 'rack2'], report(r));
  assert.ok(r.findings.every((f) => /comes away from what carries it \(bed\)|joined to nothing/.test(f.says)), report(r));
});

test('a part that swings deep into another it should clear is found', () => {
  const r = checkModel({ name: 'ship', draw: (k) => {
    body(k);
    box(k, [0.6, 0.8, 0.6], [0, 0.9, -1.2]); // a mast ahead of the gun
    k.move([0, 0.55, 0.5], (s) => ({ turn: [0, s.act * Math.PI, 0] }), () => { box(k, [0.6, 0.3, 0.6], [0, 0.65, 0.5]); box(k, [0.15, 0.15, 1.9], [0, 0.7, 1.5]); }, { name: 'gun' });
  } });
  const f = only(r, 'cuts', 'gun');
  assert.ok(f.by > 0.05, `${f.by}`);
  assert.match(f.says, /gun and the hull cut into each other/);
});

test('faces turned inside out are found, a few or all of them', () => {
  const geometry = (turn) => {
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position.array;
    for (let t = 0; t < p.length; t += 9) if (turn(t / 9)) for (let k = 0; k < 3; k++) [p[t + 3 + k], p[t + 6 + k]] = [p[t + 6 + k], p[t + 3 + k]];
    return g;
  };
  for (const [turn, words] of [[(i) => i < 2, /of its skin is turned inside out/], [() => true, /turned inside out/]]) {
    const f = only(checkModel({ name: 'box', draw: (k) => k.other(geometry(turn), 'metal') }), 'inside-out', 'the hull');
    assert.match(f.says, words);
  }
});

test('a shape with no area or no thickness is found', () => {
  const nothing = checkModel({ name: 'line', draw: (k) => { body(k); k.sheet([[0, 0], [1, 0], [2, 0]], 0, 0); } });
  assert.match(only(nothing, 'flat', 'sheet').says, /drew nothing/);
  const paper = checkModel({ name: 'paper', draw: (k) => { body(k); k.sheet([[0, -1], [2, -1], [2, 1], [0, 1]], 0.2, 0); } });
  assert.match(only(paper, 'flat', 'the hull').says, /no thickness/);
});

test('points that are no numbers are found, drawn or only as its part stands, and the rest is still looked at', () => {
  // Its hull's stations are not all as long: the short ones say nothing of where the middle lies.
  const keys = [[-2, 0.5, 0.5, 0.5, 0, 0], [0, 1, 1, 1], [2, 0.5, 0.5, 0.5, 0, 0]];
  const f = only(checkModel({ name: 'ship', draw: (k) => { body(k); k.hull(keys, { paint: 'patch' }); } }), 'broken', 'the hull');
  assert.match(f.says, /^\d+ of its triangles \(patch\) have points that are no numbers/);
  const r = checkModel({ name: 'ship', draw: (k) => { body(k); k.hull(keys); box(k, [0.5, 0.5, 0.5], [2, 0, 0]); } });
  assert.deepEqual(kinds(r), ['broken the hull', 'loose the hull'], report(r));
  only(checkModel({ name: 'ship', draw: (k) => { body(k); k.move([0, 0, 0], (s) => ({ turn: [0, s.none * 2, 0] }), () => box(k, [0.5, 0.5, 0.5], [0, 0.6, 0]), { name: 'mast' }); } }), 'broken', 'mast');
});

test('what is meant to float is declared by name with a reason, and a declaration of nothing is told', () => {
  const draw = (k) => { body(k); box(k, [0.5, 0.5, 0.5], [2, 0, 0]); };
  const r = checkModel({ name: 'ship', draw, allow: [{ kind: 'loose', part: 'the hull', why: 'it hovers' }, { kind: 'cuts', part: 'gun', why: 'gone' }] });
  assert.deepEqual(r.findings, []);
  assert.equal(r.declared[0].why, 'it hovers');
  assert.match(report(r), /meant: .*it hovers[\s\S]*declared and not found: cuts of gun/);
});

test('a declaration may pick one lump by where it is', () => {
  const draw = (k) => { body(k); box(k, [0.5, 0.5, 0.5], [2, 0, 0]); box(k, [0.5, 0.5, 0.5], [-3, 0, 0]); };
  const r = checkModel({ name: 'ship', draw, allow: [{ kind: 'loose', part: 'the hull', at: [2, 0, 0], why: 'it hovers' }] });
  assert.equal(r.declared.length, 1);
  assert.equal(r.findings.length, 1);
});

test('a warship\'s fitting that opens away from its hull is found', () => {
  const design = {
    fittings: [{ name: 'door' }], scars: [],
    draw(k, rig) {
      body(k);
      rig.act('door', { when: 'always', how: 'slide', way: [0, 1, 0] }, () => box(k, [1, 0.2, 1], [0, 0.55, 0]));
    },
  };
  const f = only(checkModel({ name: 'warship', warship: design }), 'loose', 'door');
  assert.match(f.when, /open (0\.5|0\.75|1)/);
});

test('what stands on the ground is held by it', () => {
  const draw = (k) => { k.box([4, 1, 4], [0, 3, 0], { both: false }); k.box([1, 2, 1], [6, 1, 0], { both: false }); };
  assert.equal(checkModel({ name: 'standing', draw }).findings.length, 1);
  assert.deepEqual(checkModel({ name: 'standing', draw, ground: 0 }).findings, []);
});

test('a finding can be pictured: the model as it stood, the fault marked', () => {
  const [f] = checkModel({ name: 'adrift', draw: (k) => { k.box([2, 2, 2], [0, 0, 0], { both: false }); k.box([1, 1, 1], [4, 0, 0], { both: false }); } }).findings;
  const { at, tones } = f.picture();
  assert.equal(at.length, tones.length * 9);
  assert.ok(tones.some((t) => t === 1) && tones.some((t) => t === 0));
});

test('the mistakes the check found in shipped models and that were put right stay right', () => {
  const found = (name, kind, part) => checkModel(MODELS.find((m) => m.name === name)).findings.filter((f) => f.kind === kind && (!part || f.says.startsWith(part)));
  assert.deepEqual(found('arsenal', 'inside-out'), [], 'torn plating');
  assert.deepEqual(found('switchblade', 'loose', 'the hull'), [], 'its antenna');
  assert.deepEqual(found('guard hegemony platform', 'loose', 'the hull'), [], 'its lamps');
  assert.deepEqual(found('dropship compact', 'carried'), [], 'its legs');
  assert.deepEqual(checkModel(MODELS.find((m) => m.name === 'shielder hegemony')).findings, [], 'its frame');
  for (const side of ['compact', 'hegemony']) assert.deepEqual(checkModel(MODELS.find((m) => m.name === `attacker ${side} bunker`)).findings, [], 'drawn once, its guns over its roof');
});

test('a part is found cutting however much of it was drawn first', () => {
  const draw = (k) => {
    k.box([0.4, 2, 0.4], [0, 1, -1.5], { both: false });
    k.box([2, 0.4, 3], [0, -0.2, 0], { both: false });
    k.move([0, 1, 0], (s) => ({ turn: [0, Math.PI * s.act, 0] }), () => {
      k.other(new THREE.SphereGeometry(0.3, 48, 32).translate(0, 1, 0.3), 'metal');
      k.box([0.2, 0.2, 1.8], [0, 1, 1], { both: false });
    });
  };
  assert.ok(checkModel({ name: 'gun', draw, travel: {} }).findings.some((f) => f.kind === 'cuts'));
});

test('an inside-out box touching a good one at a corner is found', () => {
  const inside = () => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) [p[i + 3 + k], p[i + 6 + k]] = [p[i + 6 + k], p[i + 3 + k]]; return g.translate(1.5, 1.5, 1.5); };
  const found = checkModel({ name: 'two', draw: (k) => { k.other(new THREE.BoxGeometry(2, 2, 2), 'metal'); k.other(inside(), 'metal'); } }).findings;
  assert.ok(found.some((f) => f.kind === 'inside-out'));
});

test('a loose part is told at its worst, and a piece may be listed before what carries it', () => {
  const [f] = checkModel({ name: 'pod', draw: (k) => { k.box([2, 2, 2], [0, 0, 0], { both: false }); k.move([0, 0, 0], (s) => ({ slide: [5 * s.act, 0, 0] }), () => k.box([1, 1, 1], [1.7, 0, 0], { both: false })); } }).findings.filter((x) => x.kind !== 'cuts');
  assert.ok(f.by > 4, f.says);
  const pieces = { arm: { on: 'bed', draw: (k) => k.box([1, 1, 1], [0, 1, 0], { both: false }) }, bed: { draw: (k) => k.box([2, 1, 2], [0, 0, 0], { both: false }) } };
  assert.deepEqual(checkModel({ name: 'order', pieces, pose() {}, travel: {} }).findings, []);
});
