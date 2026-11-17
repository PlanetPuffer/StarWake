import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { planShip, ROLE_RADIUS } from '../src/gen/shipplan.js';
import { pickPalette } from '../src/gen/palettes.js';

const ROLES = ['player', 'dart', 'strafer', 'rammer'];

test('planShip is deterministic per seed', () => {
  for (const role of ROLES) assert.deepEqual(planShip(createRng(5), role), planShip(createRng(5), role));
});

test('radius stays inside the role range', () => {
  assert.deepEqual(ROLE_RADIUS, { player: [2.6, 3.2], dart: [1.5, 2.5], strafer: [3, 4.5], rammer: [2, 3] });
  for (const role of ROLES) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role);
    const [lo, hi] = ROLE_RADIUS[role];
    assert.ok(p.radius >= lo && p.radius <= hi, `${role} radius ${p.radius}`);
  }
});

test('every part fits inside the stated radius', () => {
  for (const role of ROLES) for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), role);
    for (const part of p.parts) {
      const reach = Math.hypot(...part.pos) + Math.max(...part.size) / 2;
      assert.ok(reach <= p.radius + 1e-9, `${role} part ${part.kind} reaches ${reach} > ${p.radius}`);
    }
  }
});

test('gunned roles have engines and at least two guns', () => {
  for (const role of ['player', 'dart', 'strafer']) for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), role);
    assert.ok(p.engines.length >= 1, `${role} has no engine`);
    assert.ok(p.guns.length >= 2, `${role} has ${p.guns.length} guns`);
  }
});

test('rammers have no guns, a spike and a glowing core', () => {
  for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), 'rammer');
    assert.equal(p.guns.length, 0);
    assert.ok(p.parts.some((x) => x.kind === 'spike'));
    assert.ok(p.parts.some((x) => x.kind === 'core' && x.material === 'glow'));
    assert.ok(p.engines.length >= 1);
  }
});

test('mirrored parts sit off the centre line', () => {
  for (const role of ROLES) for (let seed = 0; seed < 20; seed++) {
    for (const part of planShip(createRng(seed), role).parts) {
      if (part.mirror) assert.ok(part.pos[0] > 0, `${role} mirrored ${part.kind} at x=${part.pos[0]}`);
    }
  }
});

test('noses point forward (-Z): guns sit ahead of engines', () => {
  for (const role of ['player', 'dart', 'strafer']) for (let seed = 0; seed < 20; seed++) {
    const p = planShip(createRng(seed), role);
    const gunZ = Math.min(...p.guns.map((g) => g[2]));
    const engineZ = Math.max(...p.engines.map((e) => e[2]));
    assert.ok(gunZ < engineZ, `${role} guns behind engines`);
  }
});

test('darts vary: 50 seeds give at least 40 distinct designs', () => {
  const designs = new Set();
  for (let seed = 0; seed < 50; seed++) designs.add(JSON.stringify(planShip(createRng(seed), 'dart').parts));
  assert.ok(designs.size >= 40, `only ${designs.size} distinct`);
});

test('pickPalette returns four colours per faction', () => {
  for (const faction of ['player', 'raider']) {
    const pal = pickPalette(createRng(1), faction);
    for (const k of ['body', 'accent', 'glow', 'dark']) {
      assert.ok(Number.isInteger(pal[k]) && pal[k] >= 0 && pal[k] <= 0xffffff, `${faction}.${k}`);
    }
  }
});
