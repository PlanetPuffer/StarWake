// Each side's look (sides spec §4): the shared raider roles in the Compact's, the Hegemony's and the rogues' kits,
// each keeping what its role works by, and each side's paint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, halfAt, planShip } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, SIDE_ROLES, buildersOf, planRole, planSideShip } from '../src/gen/sidekits.js';
import { pickSidePalette } from '../src/gen/sidepaints.js';
import { RAIDER_FINISH, typeColor, wornPaints } from '../src/gen/palettes.js';

const ROLES = [
  'buzzsaw',
  'courier',
  'dart',
  'frigate',
  'grazer',
  'gunboat',
  'minelayer',
  'pulsedrone',
  'rammer',
  'scavenger',
  'shielder',
  'sniper',
  'strafer',
  'warden',
];
const SHAPES = new Set(['box', 'cone', 'cylinder', 'sphere', 'chamfer', 'plate', 'ring', 'disc']);
const MATERIALS = new Set(['body', 'accent', 'dark', 'patch', 'scrap', 'glow', 'heat', 'engine', 'mark']);
/** Every side's plan of every shared role over `n` seeds, with where it came from. */
const each = (n, f) => { for (const side of RAIDER_SIDES) for (const role of ROLES) for (let seed = 0; seed < n; seed++) f(planSideShip(createRng(seed), role, side), `${side} ${role} ${seed}`, side, role, seed); };

test('the sides are the Compact, the Hegemony and the rogues, and they build the shared raider roles', () => {
  assert.deepEqual([...RAIDER_SIDES], ['compact', 'hegemony', 'rogue']);
  assert.deepEqual([...SIDE_ROLES].sort(), [...ROLES].sort());
  assert.throws(() => planSideShip(createRng(1), 'jelly', 'compact'), /no side builds a jelly/);
  assert.throws(() => planSideShip(createRng(1), 'dart', 'bloom'), /no side bloom/);
});

test('who builds a role in its look: a shared role every raider side, a side-unique role its own side, the rest none', () => {
  for (const role of ROLES) assert.deepEqual(buildersOf(role), RAIDER_SIDES, role);
  assert.deepEqual(buildersOf('aegis'), ['compact']);
  assert.deepEqual(buildersOf('tether'), ['hegemony']);
  assert.deepEqual(buildersOf('reaver'), ['rogue']);
  for (const role of ['jelly', 'carrier', 'flak', 'relay', 'hive', 'buzzblade']) assert.deepEqual(buildersOf(role), [], role);
});

test('planRole plans a shared role as the side it is given builds it, a side-unique role as its own, any other its own way', () => {
  for (const side of RAIDER_SIDES) assert.deepEqual(planRole(createRng(4), 'gunboat', side), planSideShip(createRng(4), 'gunboat', side));
  assert.deepEqual(planRole(createRng(4), 'aegis'), planSideShip(createRng(4), 'aegis', 'compact'));
  assert.deepEqual(planRole(createRng(4), 'reaver').design, 'rogue-reaver');
  assert.deepEqual(planRole(createRng(4), 'jelly'), planShip(createRng(4), 'jelly'));
  assert.throws(() => planRole(createRng(4), 'aegis', 'hegemony'), /the compact alone builds the aegis/);
});

test("a side's plan is deterministic per seed, named for its side, and not another side's look", () => {
  each(3, (p, at, side, role, seed) => {
    assert.deepEqual(p, planSideShip(createRng(seed), role, side), at);
    assert.equal(p.design, `${side}-${role}`, at);
    for (const other of RAIDER_SIDES) if (other !== side) assert.notDeepEqual(p.parts, planSideShip(createRng(seed), role, other).parts, `${at} looks like the ${other}'s`);
  });
});

test('a shared role has no look of its own: only a side builds it', () => {
  for (const role of [...ROLES, 'aegis', 'tether', 'reaver']) assert.throws(() => planShip(createRng(1), role), new RegExp(`a ${role} has no design of its own`), role);
});

test("a side's ship lands in its role's radius, every part inside it, of a shape and material the renderer knows", () => {
  each(15, (p, at, side, role) => {
    const [lo, hi] = ROLE_RADIUS[role];
    assert.ok(p.radius >= lo && p.radius <= hi, `${at}: radius ${p.radius}`);
    for (const x of p.parts) {
      assert.ok(Math.hypot(...x.pos) + Math.max(...x.size) / 2 <= p.radius + 1e-9, `${at}: its ${x.kind} reaches past its radius`);
      assert.ok(SHAPES.has(x.shape) && MATERIALS.has(x.material), `${at}: ${x.shape} in ${x.material}`);
      if (x.mirror) assert.ok(x.pos[0] > 0, `${at}: a mirrored ${x.kind} at x=${x.pos[0]}`);
      for (const v of [...x.size, ...x.pos, ...x.rot]) assert.ok(Number.isFinite(v), `${at}: ${x.kind} ${v}`);
    }
  });
});

test("every side's plate outline is a simple polygon inside its size", async () => {
  const { isSimplePolygon } = await import('./shipkit.js');
  each(10, (p, at) => {
    for (const x of p.parts) if (x.shape === 'plate') {
      assert.ok(isSimplePolygon(x.outline), `${at} ${x.kind}: its outline crosses itself`);
      for (const [px, pz] of x.outline) assert.ok(Math.abs(px) <= x.size[0] / 2 + 1e-9 && Math.abs(pz) <= x.size[2] / 2 + 1e-9, `${at} ${x.kind}`);
    }
  });
});

// What each shared role works by, in every side's look: its guns, the guns on each turning mount, its mounted parts, a maw.
const WORKS_BY = {
  dart: { guns: 2 }, strafer: { guns: 2 }, grazer: { guns: 2, pivots: [[0, 1]] }, rammer: {}, sniper: { guns: 1 }, minelayer: {}, courier: {}, frigate: { guns: 2, pivots: [[0, 1]] },
  shielder: {}, gunboat: { guns: 6, pivots: [[0, 1], [2, 3], [4, 5]] }, warden: { guns: 2, pivots: [[0, 1]] }, pulsedrone: {}, scavenger: { maw: true }, buzzsaw: { mounts: ['buzzblade'] },
};

test("a side's ship keeps what its role works by: its guns and mounts, an eye, its engines lit in the side's colour", () => {
  assert.deepEqual(Object.keys(WORKS_BY).sort(), [...ROLES].sort());
  each(15, (p, at, side, role) => {
    const { guns = 0, pivots = [], mounts = [], maw = false } = WORKS_BY[role];
    assert.equal(p.guns.length, guns, `${at}: guns`);
    assert.ok(p.engines.length > 0, `${at}: engines`);
    assert.deepEqual((p.pivots ?? []).map((v) => v.guns), pivots, `${at}: gun mounts`);
    assert.deepEqual((p.mounts ?? []).map((m) => m.kind), mounts, `${at}: mounts`);
    assert.equal(Boolean(p.maw), maw, `${at}: maw`);
    assert.ok(p.parts.some((x) => (x.kind === 'eye' || x.kind === 'core') && x.material === 'glow'), `${at}: no eye`);
    if (p.engines.length) assert.ok(p.parts.some((x) => x.kind === 'nozzle' && x.material === 'engine'), `${at}: no nozzle in the engine colour`);
    if (side !== 'rogue') assert.ok(!p.parts.some((x) => ['patch', 'scrap', 'mark'].includes(x.material)), `${at}: patched`);
  });
});

test("a side's rammer has a spike and a glowing core; its gunboat two deck domes and a belly dome; its frigate's pods launch from one mount", () => {
  for (const side of RAIDER_SIDES) for (let seed = 0; seed < 15; seed++) {
    const at = `${side} ${seed}`;
    const rammer = planSideShip(createRng(seed), 'rammer', side);
    assert.ok(rammer.parts.some((x) => x.kind === 'spike') && rammer.parts.some((x) => x.kind === 'core' && x.material === 'glow'), at);
    const gunboat = planSideShip(createRng(seed), 'gunboat', side);
    assert.equal(gunboat.guns.length, 6, at);
    assert.deepEqual(gunboat.pivots.map((v) => v.up?.[1] === -1), [false, false, true], at);
    const sniper = planSideShip(createRng(seed), 'sniper', side);
    assert.equal(sniper.guns[0][0], 0, `${at}: the sniper's barrel on its centre line`);
    assert.ok(sniper.guns[0][2] < -sniper.radius * 0.8, `${at}: at the end of a long nose`);
    const frigate = planSideShip(createRng(seed), 'frigate', side);
    assert.equal(frigate.pivots.length, 1, at);
    assert.ok(frigate.parts.filter((x) => x.kind === 'pod').every((x) => x.pivot === 0 && x.elevates), at);
  }
});

test("a side's gunned ships point their noses forward (-Z), their guns ahead of their engines", () => {
  for (const side of RAIDER_SIDES) for (const role of ['dart', 'strafer']) for (let seed = 0; seed < 20; seed++) {
    const p = planSideShip(createRng(seed), role, side);
    assert.ok(Math.min(...p.guns.map((g) => g[2])) < Math.max(...p.engines.map((e) => e[2])), `${side} ${role} ${seed}: guns behind engines`);
  }
});

test("a side's darts vary: 50 seeds give at least 40 distinct ships", () => {
  for (const side of RAIDER_SIDES) {
    const ships = new Set(Array.from({ length: 50 }, (_, seed) => JSON.stringify(planSideShip(createRng(seed), 'dart', side).parts)));
    assert.ok(ships.size >= 40, `${side}: only ${ships.size} distinct`);
  }
});

test("the Compact's and the Hegemony's ships are built clean: every part mirrored, on the centre line or listed with its twin", () => {
  for (const side of ['compact', 'hegemony']) for (const role of ROLES) for (let seed = 0; seed < 20; seed++) {
    const p = planSideShip(createRng(seed), role, side);
    for (const x of p.parts) if (!x.mirror) assert.ok(Math.abs(x.pos[0]) < 1e-9 || twinned(x, p.parts), `${side} ${role} ${seed}: one-sided ${x.kind} at x=${x.pos[0]}`);
  }
});

/** Whether part `x` is one only the Compact's kit makes, or only the Hegemony's (a rogue's own rings and bars are neither). */
const compactPart = (x) => ((x.kind === 'nose' || x.kind === 'stripe') && x.material !== 'mark') || (x.kind === 'emitter' && x.shape === 'ring') || (x.kind === 'nozzle' && x.shape === 'disc');
const hegemonyPart = (x) => ['prong', 'deck', 'armour'].includes(x.kind) || (x.kind === 'emitter' && x.shape === 'chamfer') || (x.kind === 'nozzle' && x.shape === 'box');
const HEGEMONY_KINDS = ['prong', 'deck', 'armour'];

test('each side reads in its shape: the Compact ringed and striped, its wings swept back; the Hegemony pronged, armoured and terraced', () => {
  for (let seed = 0; seed < 10; seed++) {
    const c = planSideShip(createRng(seed), 'dart', 'compact'), h = planSideShip(createRng(seed), 'dart', 'hegemony');
    for (const k of ['nose', 'emitter', 'stripe']) assert.ok(c.parts.some((x) => x.kind === k), `compact ${seed}: ${k}`);
    for (const k of HEGEMONY_KINDS) assert.ok(!c.parts.some((x) => x.kind === k), `compact ${seed}: a ${k}`);
    const [wing] = c.parts.filter((x) => x.kind === 'wing'), tip = Math.max(...wing.outline.map(([x]) => x));
    const tipZ = wing.outline.filter(([x]) => x === tip).map(([, z]) => z), rootZ = wing.outline.filter(([x]) => x !== tip).map(([, z]) => z);
    assert.ok(Math.min(...tipZ) > Math.min(...rootZ), `compact ${seed}: its wings swept back`);
    for (const k of HEGEMONY_KINDS) assert.ok(h.parts.some((x) => x.kind === k), `hegemony ${seed}: ${k}`);
    for (const k of ['nose', 'emitter']) assert.ok(!h.parts.some((x) => x.kind === k), `hegemony ${seed}: a ${k}`);
  }
});

/** Whether `x` has a twin at -x in `parts` (a gunboat's two domes are listed side by side). */
const twinned = (x, parts) => parts.some((y) => y !== x && y.kind === x.kind && y.shape === x.shape && Math.abs(y.pos[0] + x.pos[0]) < 1e-9
  && Math.abs(y.pos[1] - x.pos[1]) < 1e-9 && Math.abs(y.pos[2] - x.pos[2]) < 1e-9);
/** Whether two parts' boxes (unrotated, as laid out) intersect. */
const overlaps = (a, b) => [0, 1, 2].every((k) => Math.abs(a.pos[k] - b.pos[k]) < (a.size[k] + b.size[k]) / 2);
const PATCHES = new Set(['patch', 'scrap']); // a rogue's replaced panels and bolted-on plates: paint, not airframe
const WINGED = ['dart', 'strafer', 'grazer', 'rammer', 'sniper', 'frigate', 'gunboat', 'pulsedrone'];

test('a rogue flies a sound airframe of one kit, symmetrical, its patching in panels and paint, its bounty ringed', () => {
  const kits = new Set();
  for (const role of ROLES) for (let seed = 0; seed < 20; seed++) {
    const p = planSideShip(createRng(seed), role, 'rogue'), at = `${role} ${seed}`;
    const frame = p.parts.filter((x) => !PATCHES.has(x.material));
    // A Hegemony hull is always armoured; a buzzsaw's fork is its saw's mount, in every kit, not a Hegemony prong.
    const hegemonyBuilt = frame.some((x) => x.kind === 'armour');
    const foreign = hegemonyBuilt ? compactPart : (x) => hegemonyPart(x) && !(role === 'buzzsaw' && x.kind === 'prong');
    assert.ok(!frame.some(foreign), `${at}: an airframe of both kits`);
    for (const x of frame) if (!x.mirror) assert.ok(Math.abs(x.pos[0]) < 1e-9 || twinned(x, frame), `${at}: a one-sided ${x.kind} at x=${x.pos[0]}`);
    assert.ok(p.parts.some((x) => x.material === 'patch'), `${at}: no panel in Compact ivory`);
    assert.ok(p.parts.some((x) => x.material === 'scrap'), `${at}: no plate in Hegemony graphite`);
    assert.ok(p.parts.filter((x) => PATCHES.has(x.material)).every((x) => !x.mirror), `${at}: a patch on both sides`);
    if (WINGED.includes(role)) {
      const wing = frame.find((x) => x.kind === 'wing'), hw = frame.find((x) => x.kind === 'hull').size[0] / 2;
      const panel = p.parts.find((x) => x.material === 'patch' && Math.abs(x.pos[0]) > hw && Math.abs(x.pos[1] - wing.pos[1]) < wing.size[1] * 2);
      assert.ok(panel, `${at}: no wing panel`);
      const reach = Math.abs(panel.pos[0]) + panel.size[0] / 2; // nothing hung on the wing (a frigate's pods) hides it
      for (const pod of frame.filter((x) => x.kind === 'pod')) assert.ok(reach < pod.pos[0] - pod.size[0] / 2, `${at}: its wing panel under a pod`);
      assert.ok(panel.size[1] - wing.size[1] >= wing.size[1] * 0.25, `${at}: its wing panel all but flush with the wing (it would flicker)`);
    }
    const [ivory, graphite] = ['patch', 'scrap'].map((m) => p.parts.find((x) => x.material === m));
    assert.ok(Math.sign(ivory.pos[0]) === -Math.sign(graphite.pos[0]) && ivory.pos[0] !== 0, `${at}: its patches on one side`);
    for (const x of [ivory, graphite]) for (const y of frame) if (y.kind !== 'hull' && y.kind !== 'wing' && y.shape !== 'plate') {
      assert.ok(!(overlaps(x, y) || (y.mirror && overlaps(x, { ...y, pos: [-y.pos[0], y.pos[1], y.pos[2]] }))), `${at}: its ${x.material} buried under its ${y.kind}`);
    }
    assert.equal(p.parts.filter((x) => x.material === 'mark' && x.shape === 'ring').length, 1, `${at}: one bounty ring`);
    const hull = frame.find((x) => x.kind === 'hull'), [, , hz] = hull.pos, hl = hull.size[2];
    for (const k of [0.42, 0.35]) {
      assert.ok(frame.some((x) => x.kind === 'panel' && x.material === 'accent' && x.pos[0] === 0 && Math.abs(x.pos[2] - (hz - hl * k)) < 1e-9), `${at}: no hazard bar across its nose`);
    }
    kits.add(hegemonyBuilt);
  }
  assert.equal(kits.size, 2, 'either kit gives the airframe');
  const three = planSideShip(createRng(3), 'dart', 'rogue', { bounty: 3 });
  assert.equal(three.parts.filter((x) => x.material === 'mark').length, 3, 'a ring per bounty');
});

test("a rogue's graphite plate lies along its flank, fore and aft, turned to the hull's taper", () => {
  let turned = 0;
  for (const role of ROLES) for (let seed = 0; seed < 20; seed++) {
    const p = planSideShip(createRng(seed), role, 'rogue'), at = `${role} ${seed}`;
    const hull = p.parts.find((x) => x.kind === 'hull'), plate = p.parts.find((x) => x.material === 'scrap');
    const side = Math.sign(plate.pos[0]), yaw = plate.rot[1], half = plate.size[2] / 2;
    for (const end of [-1, 1]) { // each end of its length, turned by its yaw, against the flank there
      const x = plate.pos[0] + end * half * Math.sin(yaw), z = plate.pos[2] + end * half * Math.cos(yaw);
      const off = Math.abs(x) - halfAt(hull, z)[0];
      assert.ok(Math.abs(off) < 0.02, `${at}: its ${end < 0 ? 'fore' : 'aft'} end ${off.toFixed(3)} off the flank`);
    }
    assert.ok(Math.sign(yaw) === side || yaw === 0, `${at}: turned the wrong way`);
    if (yaw !== 0) turned++;
  }
  assert.ok(turned > 0, 'no hull tapers under a plate');
});

test("each side's paint: its own hull, trim and engines; its lights and rim its role's type colour", () => {
  const paints = {
    compact: { body: [0xdcd8cc], accent: [0x2f6db5] },
    hegemony: { body: wornPaints('hegemony').map((p) => p.body), accent: wornPaints('hegemony').map((p) => p.accent) }, // as your own
    rogue: { body: [0x1c1d21], accent: [0xffd23a] },
  };
  for (const side of RAIDER_SIDES) for (const role of ROLES) for (let seed = 0; seed < 8; seed++) {
    const p = pickSidePalette(createRng(seed), side, role), at = `${side} ${role} ${seed}`;
    assert.ok(paints[side].body.includes(p.body), `${at}: body ${p.body.toString(16)}`);
    assert.ok(paints[side].accent.includes(p.accent), at);
    assert.equal(p.glow, typeColor(role).hex, at);
    assert.equal(p.rim, typeColor(role).hex, at);
    assert.equal(p.finish, 'clean', at);
    assert.ok(Number.isInteger(p.dark), at);
  }
  assert.equal(pickSidePalette(createRng(0), 'compact', 'dart').engine, 0x9fd8ff, 'pale blue engines, as your Compact paint');
  assert.equal(pickSidePalette(createRng(0), 'hegemony', 'dart').engine, 0xffc860, 'amber engines, as your Hegemony paint: clear of the amber type colour');
  const rogue = pickSidePalette(createRng(0), 'rogue', 'dart');
  assert.equal(rogue.mark, 0xe0242c, 'red bounty rings');
  assert.equal(rogue.patch, 0xdcd8cc, 'its replaced panels in Compact ivory');
  const hue = (hex) => { const [r, g, b] = [hex >> 16, (hex >> 8) & 255, hex & 255], most = Math.max(r, g, b); return (60 * (g - b)) / (most - Math.min(r, g, b)); }; // of a warm colour, in degrees
  for (const accent of paints.hegemony.accent) for (const lamp of ['dart', 'rammer']) assert.ok(Math.abs(hue(accent) - hue(typeColor(lamp).hex)) > 9, `its orange ${accent.toString(16)} reads as a ${lamp}'s lamps`);
  const hues = new Set(Array.from({ length: 20 }, (_, s) => pickSidePalette(createRng(s), 'hegemony', 'dart').body));
  assert.equal(hues.size, 2, 'both graphites');
});

test("a side's raiders wear a raider's finish", () => {
  for (const side of RAIDER_SIDES) {
    const { finish, glare } = pickSidePalette(createRng(1), side, 'dart');
    assert.deepEqual({ finish, glare }, RAIDER_FINISH, side);
  }
});
