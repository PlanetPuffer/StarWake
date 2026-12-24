// Your ship's hardware: the hull keeps today's look and size, and each equipped item adds its own part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Euler, Matrix4 } from 'three';
import { createRng } from '../src/core/rng.js';
import { designsOf, planShip } from '../src/gen/shipplan.js';
import { planBuilt } from './shipkit.js';
import { isHardware } from '../src/gen/hardware.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';
import { SHIPS as SHIP_DATA, SHIP_IDS, armedLoadout, startingProgress } from '../src/sim/progress.js';

const SHIPS = SHIP_IDS;
const OLD = SHIP_IDS.slice(0, 3); // the three ships from before hardpoints

/** A plan's fingerprint: its parts in any order, its engines' points, guns and radius. */
const hash = (p) => createHash('sha256').update(JSON.stringify({
  parts: p.parts.map((x) => JSON.stringify(x)).sort(), engines: p.engines.map((e) => e.slice(0, 3)), guns: p.guns, radius: p.radius,
})).digest('hex').slice(0, 16);

// Each ship's plan for seeds 0-39 as it was before hardpoints (fingerprints taken from that build).
const TODAY = {
  wayfarer: [
    '47dcee7abb5673ef', 'faf35ec2e711117c', '86fdb67114bd74e0', '3682930cd7f3f0e3', '4406a7a089aa3731',
    'c9d0ebb6256b01b7', '634fa447f462bd5a', 'c43582c09df1b64a', '0cc146c87a8cf7bc', '29300e6e150c086e',
    '3c0c85c6ce3c5904', '02d87b920fc3e7e5', '4562ef6ec59bec7b', 'c281fad13445eb41', 'd9ce605eafb8288b',
    '46831d9ee1fcf708', 'ab4b102da41ca599', '9e7bc988846caf41', '5cd78ccfc0e56fee', '9d754efa20a51778',
    '3b74bbb5052bd767', 'd0e9de7179f5d7e1', 'c57e49b7c4ca9f66', 'd8bf62f0709d55bf', '09f05ecebaec33f5',
    'd658b6be3c182d3e', 'ee37663a76a15d61', '1f3a1a9e320357cb', 'd2a994b7c24cb81b', 'd71e643f78be6fb5',
    'b0dd422a14a80cdb', 'ec7fe70eb1c91b00', 'aa589131403a3db0', '87cb8b52065385fc', '3b2570b4b200ac14',
    '7faf669ae54b04f7', '929704f68dca114a', '272f3dc121171779', '21020c9c06e041b4', '78b7830848c4e601',
  ],
  interceptor: [
    '314eaf0a62be93c1', 'd418c480154fcd59', '390263430b111e1d', '7e76452ead0546b0', '2e69b7ece86c0a6b',
    '57d773c97c8d58e7', '6974b7d3ffc20525', '96efbd2042e6e2fc', '7ced60069178929f', 'eb84841a2bdd0f0c',
    '868ab7a07162b283', '12b46399482de1cb', '23dbe3ac3d8e1fb2', '17e82e5190c336b1', 'c5f7007bf76df455',
    '414b3f88912c3141', '71ea55ec8e8d5559', '4874d39070a0d36f', '60008f3bae535d7a', '821d48d3f632a925',
    '8b2a8ba7a3e37b29', '462764009f32ff4a', '2e44f3d7d09126a2', '5ebe0a6b576674e4', 'e560c94bfe43a2db',
    '9e91a412c50c54e7', '293dc7c78e994f32', '949bde5d894bf1bf', '6d3ed6b495a724aa', 'c828e4b9e9d76b25',
    '41f6ea9be912df1d', '034a0b3d673fa0b0', 'cf0fc3b9e39a2929', '8bdea220cef254af', '2857a0c44379c69e',
    '6a52b5871f744b0e', '21ee940902aa3b06', '58752bf6363ab3ee', '353f1b18c2afff1f', '19147616198195e7',
  ],
  gunship: [
    '91d21a96927ebd99', '541b6ab5b26e63b3', '720d152ede150c00', '631c1443aac4b88d', 'fab5b11d77967290',
    '1f31580806df3a13', '0af93767796a1834', 'e9bcf735e5ca271f', 'd629878d07a14cb6', '178ed262962ea5ad',
    'cae19f6271aff4c8', '90997af148124854', '235c1ab163d5080e', '08e2749131e9b5f7', 'b5331d806bada8ab',
    '4b6588df118ffa57', 'eefda67704f6e555', '2697f8689f929dff', '75e255a23e3794f4', 'c98a5fc815b251c9',
    'ac75d654d108bded', '74d5c89b1cb43473', 'ad004935e598210c', '5832f3ca6b75b3c1', 'eb61abd76aedfab0',
    'a25d0ebbbde67bae', '29eb513e73670030', 'd8d922a28981ed28', 'f2698846e148b8a2', '1eae468f34ab8a17',
    '8081714ab0dac8d7', '27ab07f3fef911ee', '6ac16482d0a04ad8', '7f601cbd0b5359b3', '2a6dd362f759a486',
    '9f284008fb7ffb0b', 'c7bd7b830ebb48a5', '890cdd04428f98ab', 'd3ee8fc8664bf198', '22f34e93ee47ddc3',
  ],
};

test('with no loadout, a player ship plans exactly as it did before hardpoints', () => {
  for (const ship of OLD) for (let seed = 0; seed < 40; seed++) {
    assert.equal(hash(planShip(createRng(seed), ship)), TODAY[ship][seed], `${ship} seed ${seed}`);
  }
});

test('a player design gives its guns as hardpoints and no gun parts', () => {
  const count = { wayfarer: 1, interceptor: 1, gunship: 2, tendership: 1, nightjar: 1, mattock: 1, shepherd: 1, ironclad: 1, grafter: 1 };
  for (const ship of SHIPS) for (let seed = 0; seed < 10; seed++) {
    for (const design of designsOf(ship)) {
      const d = design(createRng(seed));
      assert.equal(d.guns, undefined, ship);
      assert.equal(d.hardpoints.guns.length, count[ship], ship);
      assert.ok(!d.parts.some((p) => p.kind === 'gun'), `${ship} still builds gun parts`);
    }
  }
});

const armedDefault = armedLoadout(startingProgress(1), DEFAULT_LOADOUT);
const kit = (primary) => ({ ...armedDefault, primary: { id: primary, level: 1 } });
const barrels = (plan, kind) => plan.parts.filter((p) => p.kind === kind && p.shape === 'cylinder');

test('the pulse blasters are today\'s guns', () => {
  for (const ship of OLD) for (let seed = 0; seed < 10; seed++) {
    const gunsOnly = { primary: { id: 'pulse', level: 1 } }; // no slots open, no shield: the guns alone
    assert.equal(hash(planShip(createRng(seed), ship, null, gunsOnly)), TODAY[ship][seed], `${ship} seed ${seed}`);
  }
});

test('the scatter gun is short triple barrels and the rail driver one long barrel between rails', () => {
  const pulse = planShip(createRng(3), 'wayfarer', null, kit('pulse'));
  const longest = (plan, kind) => Math.max(...barrels(plan, kind).map((p) => p.size[2]));
  const pulseBarrel = longest(pulse, 'gun') * 0.98; // the shroud is shorter than the barrel
  const scatter = planShip(createRng(3), 'wayfarer', null, kit('scatter'));
  const thin = barrels(scatter, 'hw-gun').filter((p) => p.size[0] < pulse.parts.find((q) => q.kind === 'gun').size[0]);
  assert.equal(thin.length, 3, 'the scatter gun has three barrels a side');
  for (const b of thin) assert.ok(b.size[2] < pulseBarrel, 'a scatter barrel is as long as a pulse barrel');
  const rail = planShip(createRng(3), 'wayfarer', null, kit('rail'));
  const front = (plan, kind) => Math.min(...barrels(plan, kind).map((p) => p.pos[2] - p.size[2] / 2));
  const thinnest = (plan, kind) => Math.min(...barrels(plan, kind).map((p) => p.size[0]));
  assert.ok(thinnest(rail, 'hw-gun') < thinnest(pulse, 'gun'), 'the rail barrel is not thinner');
  assert.ok(front(rail, 'hw-gun') < front(pulse, 'gun'), 'the rail barrel does not reach further forward');
  assert.equal(rail.parts.filter((p) => p.kind === 'hw-gun' && p.material === 'glow').length, 2, 'two glowing rails a side');
});

test('the muzzle is the fitted barrel\'s', () => {
  for (const ship of SHIPS) {
    const [scatter, pulse, rail] = ['scatter', 'pulse', 'rail'].map((id) => planShip(createRng(3), ship, null, kit(id)));
    assert.equal(scatter.guns.length, pulse.guns.length);
    assert.equal(rail.guns.length, pulse.guns.length);
    assert.ok(scatter.guns[0][2] > pulse.guns[0][2], `${ship}: the scatter muzzle is not behind the pulse's`);
    assert.ok(rail.guns[0][2] < pulse.guns[0][2], `${ship}: the rail muzzle is not ahead of the pulse's`);
  }
});

test('hardware never sizes the hull', () => {
  for (const ship of SHIPS) for (let seed = 0; seed < 10; seed++) {
    const hull = (plan) => plan.parts.filter((p) => !isHardware(p));
    const pulse = planShip(createRng(seed), ship, null, kit('pulse'));
    for (const id of ['scatter', 'rail']) {
      const plan = planShip(createRng(seed), ship, null, kit(id));
      assert.equal(plan.radius, pulse.radius, `${ship} ${id}`);
      assert.deepEqual(hull(plan), hull(pulse), `${ship} ${id}: the hull changed`);
    }
  }
});

const SECONDARY_IDS = ['seeker', 'penetrator', 'swarm', 'lance', 'flak', 'mines', 'emp'];
const SHIELD_IDS = ['standard', 'rapid', 'bulwark', 'nova'];
const MODULE_IDS = ['cloak', 'repair', 'overdrive', 'drone', 'flares'];
const item = (id) => ({ id, level: 1 });
const most = (ship, group) => SHIP_DATA[ship].slots[group][1];
/** Every slot `ship` can open, open and filled: pulse, seeker · swarm · flak · mines, standard, cloak · repair · overdrive. */
const fullKit = (ship = 'wayfarer') => ({
  primary: item('pulse'), secondarySlots: most(ship, 'secondary'), secondaries: ['seeker', 'swarm', 'flak', 'mines'].slice(0, most(ship, 'secondary')).map(item),
  shield: item('standard'), moduleSlots: most(ship, 'module'), modules: ['cloak', 'repair', 'overdrive'].slice(0, most(ship, 'module')).map(item),
});
/** `ship`'s full kit with one item swapped in at `group`'s `slot` (0-based). */
function withItem(ship, group, slot, id) {
  const k = fullKit(ship);
  if (group === 'primary') k.primary = item(id);
  else if (group === 'shield') k.shield = item(id);
  else {
    const list = group === 'secondary' ? k.secondaries : k.modules;
    const other = list.findIndex((x) => x?.id === id); // an item sits in one slot only
    if (other >= 0) list[other] = null;
    list[slot] = item(id);
  }
  return k;
}
const upTo = (n) => Array.from({ length: n }, (_, k) => k);
/** Every single-item variation of `ship`'s full kit, in every slot it can open, as [label, loadout]. */
const variants = (ship) => [
  ...['pulse', 'scatter', 'rail'].map((id) => [id, withItem(ship, 'primary', 0, id)]),
  ...SECONDARY_IDS.flatMap((id) => upTo(most(ship, 'secondary')).map((s) => [`${id}@${s + 1}`, withItem(ship, 'secondary', s, id)])),
  ...SHIELD_IDS.map((id) => [id, withItem(ship, 'shield', 0, id)]),
  ...MODULE_IDS.flatMap((id) => upTo(most(ship, 'module')).map((s) => [`${id}@${s + 1}`, withItem(ship, 'module', s, id)])),
];

test('every item puts its part on its slot', () => {
  for (const ship of SHIPS) {
    const pulse = planShip(createRng(4), ship, null, { primary: item('pulse') });
    for (const [label, kit] of variants(ship)) {
      const plan = planShip(createRng(4), ship, null, kit);
      const wanted = [
        ...kit.secondaries.map((x, k) => x && ['hw-secondary', x.id, `secondary-${k + 1}`]),
        ['hw-shield', kit.shield.id, 'shield'],
        ...kit.modules.map((x, k) => x && ['hw-module', x.id, `module-${k + 1}`]),
      ].filter(Boolean);
      for (const [kind, id, slot] of wanted) {
        const mine = plan.parts.filter((p) => p.kind === kind && p.item === id && p.slot === slot);
        assert.ok(mine.length > 0, `${ship} ${label}: no part for ${id} in ${slot}`);
        if (kind === 'hw-module' && slot !== 'module-3') { // module 1 to the left, 2 to the right; a third sits on the centre line
          for (const p of mine) assert.ok(slot === 'module-1' ? p.pos[0] < 0 : p.pos[0] > 0, `${ship} ${label}: ${id} on the wrong side`);
        }
      }
      // Slot 2 sits on top of the ship and slots 1 and 3 hang underneath (the Grafter's 2 too: its stolen guns have its back): compare with the hull's own middle.
      const hullMid = pulse.parts.find((p) => p.kind === 'hull').pos[1];
      for (const [slot, below] of [['secondary-1', true], ['secondary-2', ship === 'grafter'], ['secondary-3', true], ['secondary-4', false]]) {
        const mine = plan.parts.filter((p) => p.slot === slot);
        if (!mine.length) continue;
        const centre = mine.reduce((a, p) => a + p.pos[1], 0) / mine.length;
        assert.ok(below ? centre < hullMid : centre > hullMid, `${ship} ${label}: ${slot} is on the wrong side`);
      }
    }
  }
});

test('an open empty slot shows a bare mount; an unbought slot shows nothing', () => {
  for (const ship of SHIPS) {
    const kit = { ...fullKit(), secondarySlots: 2, secondaries: [item('seeker'), null, null], moduleSlots: 1, modules: [null, null] };
    const plan = planShip(createRng(2), ship, null, kit);
    const mounts = plan.parts.filter((p) => p.kind === 'hw-mount');
    assert.deepEqual(mounts.map((p) => p.slot).sort(), ['module-1', 'secondary-2'], ship);
    assert.ok(!plan.parts.some((p) => p.slot === 'secondary-3' || p.slot === 'module-2'), `${ship}: an unbought slot shows`);
    const starter = planShip(createRng(2), ship, null, armedDefault);
    assert.ok(!starter.parts.some((p) => p.kind === 'hw-mount'), `${ship}: the starter ship carries a bare mount`);
  }
});

/** Distance from point p to the segment a→b. */
function toSegment(p, a, b) {
  const ab = [0, 1, 2].map((k) => b[k] - a[k]), ap = [0, 1, 2].map((k) => p[k] - a[k]);
  const t = Math.max(0, Math.min(1, (ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2)));
  return Math.hypot(...[0, 1, 2].map((k) => ap[k] - ab[k] * t));
}

test('hardware stays on the ship: inside its radius, clear of the exhausts and the lines of fire', () => {
  for (const ship of SHIPS) for (let seed = 0; seed < 6; seed++) for (const [label, kit] of variants(ship)) {
    const plan = planShip(createRng(seed), ship, null, kit);
    const where = `${ship} seed ${seed} ${label}`;
    const sides = (p) => (p.mirror ? [p.pos, [-p.pos[0], p.pos[1], p.pos[2]]] : [p.pos]);
    for (const p of plan.parts.filter(isHardware)) {
      const r = Math.max(...p.size) / 2;
      assert.ok(Math.hypot(...p.pos) + r <= plan.radius + 1e-9, `${where}: ${p.kind} ${p.item ?? ''} reaches past the radius`);
      for (const c of sides(p)) {
        for (const e of plan.engines) {
          assert.ok(toSegment(c, e, [e[0], e[1], e[2] + 3]) > r + 0.1, `${where}: ${p.kind} ${p.item} sits in an exhaust`);
        }
        if (p.kind === 'gun' || p.kind === 'hw-gun') continue;
        for (const g of plan.guns) {
          assert.ok(toSegment(c, g, [g[0], g[1], g[2] - 6]) > r + 0.1, `${where}: ${p.kind} ${p.item} sits in a line of fire`);
        }
      }
    }
  }
});

/** A part's world box (each mirrored copy too), as [[minX, minY, minZ], [maxX, maxY, maxZ]], from its turned size. */
function boxesOf(p) {
  const m = new Matrix4().makeRotationFromEuler(new Euler(...(p.rot ?? [0, 0, 0])));
  const e = m.elements; // column-major
  const half = [0, 1, 2].map((r) => [0, 1, 2].reduce((s, c) => s + Math.abs(e[c * 4 + r]) * p.size[c] / 2, 0));
  const box = (c) => [c.map((v, k) => v - half[k]), c.map((v, k) => v + half[k])];
  return p.mirror ? [box(p.pos), box([-p.pos[0], p.pos[1], p.pos[2]])] : [box(p.pos)];
}
const overlaps = (a, b) => [0, 1, 2].every((k) => a[0][k] < b[1][k] - 1e-6 && b[0][k] < a[1][k] - 1e-6);

test("no slot's hardware cuts into another slot's", () => {
  // Every variation under every shield: a shield reaches round the hull, past the other slots.
  const kits = (ship) => SHIELD_IDS.flatMap((shield) => variants(ship).map(([label, kit]) => [`${label} + ${shield}`, { ...kit, shield: item(shield) }]));
  for (const ship of SHIPS) for (const seed of [0, 3, 7]) for (const [label, kit] of kits(ship)) {
    const parts = planShip(createRng(seed), ship, null, kit).parts.filter((p) => p.slot);
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i], b = parts[j];
      if (a.slot === b.slot) continue;
      const hit = boxesOf(a).some((x) => boxesOf(b).some((y) => overlaps(x, y)));
      assert.ok(!hit, `${ship} seed ${seed} ${label}: ${a.item ?? 'mount'} (${a.slot}) cuts into ${b.item ?? 'mount'} (${b.slot})`);
    }
  }
});

test('no hardware floats: every part touches the ship', async () => {
  const { looseParts } = await import('./shipkit.js');
  for (const ship of SHIPS) for (const seed of [0, 1]) for (const [label, kit] of variants(ship)) {
    const loose = looseParts(planShip(createRng(seed), ship, null, kit));
    assert.deepEqual(loose, [], `${ship} seed ${seed} ${label}: ${[...new Set(loose)]} float free`);
  }
});

test('a garbage loadout builds: unknown items are empty slots, an unknown gun the pulse blasters', () => {
  const garbage = armedLoadout(startingProgress(1), { primary: { id: 'nope' }, secondaries: 'x', modules: [null] });
  for (const ship of SHIPS) {
    const plan = planShip(createRng(1), ship, null, garbage);
    assert.deepEqual(plan.guns, planShip(createRng(1), ship).guns, `${ship}: not the pulse blasters`);
    assert.ok(plan.parts.some((p) => p.kind === 'hw-mount' && p.slot === 'module-1'), `${ship}: the emptied module slot shows no mount`);
    assert.ok(planShip(createRng(1), ship, null, { primary: { id: 'nope' } }).parts.every((p) => !p.kind.startsWith('hw-')), `${ship}: an unknown gun builds hardware`);
    assert.doesNotThrow(() => planShip(createRng(1), ship, null, { primary: 7, secondaries: 'x', secondarySlots: 3, modules: null, moduleSlots: 2 }));
  }
});

test('an id that names a built-in property of every object is unknown, as any other', () => {
  for (const ship of SHIPS) for (const id of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
    const kit = { primary: { id, level: 1 }, secondarySlots: 1, secondaries: [{ id }], shield: { id }, moduleSlots: 1, modules: [{ id }] };
    const plain = { primary: { id: 'pulse', level: 1 }, secondarySlots: 1, secondaries: [null], shield: null, moduleSlots: 1, modules: [null] };
    assert.deepEqual(planShip(createRng(1), ship, null, kit), planShip(createRng(1), ship, null, plain), `${ship} ${id}`);
  }
});

test('hardware is deterministic', () => {
  for (const ship of SHIPS) assert.deepEqual(planShip(createRng(9), ship, null, fullKit(ship)), planShip(createRng(9), ship, null, fullKit(ship)));
});

test('enemies ignore a loadout', () => {
  for (const role of ['carrier', 'dreadnought', 'leviathan', 'jelly', 'mimic', 'generator']) { // (a side's raiders are planned with no loadout at all)
    assert.deepEqual(planShip(createRng(5), role, null, fullKit()), planShip(createRng(5), role), role);
  }
});

test("the player's ship carries what the sim armed", async () => {
  const { arena } = await import('./simkit.js');
  const sim = arena({ secondaries: [item('flak')] });
  assert.ok(sim.player.plan.parts.some((p) => p.item === 'flak' && p.slot === 'secondary-1'), 'no flak on the flown ship');
});

test("a later leg flies the sector's carried loadout, not the one it was given", async () => {
  const { createSim } = await import('../src/sim/world.js');
  const { mergeLoadout } = await import('../src/sim/loadout.js');
  const carry = {
    shield: 10, boost: 5, combo: 1, comboTimer: 0, flawless: true, novaArmed: true, secondaries: [], modules: [],
    loadout: mergeLoadout({ secondaries: [item('swarm')] }),
  };
  const sim = createSim({
    seed: 3, loadout: mergeLoadout({ secondaries: [item('flak')] }),
    sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0, planet: true, stage: 'orbit', carry },
  });
  const flown = sim.player.plan.parts.filter((p) => p.slot === 'secondary-1').map((p) => p.item);
  assert.ok(flown.length > 0 && flown.every((id) => id === 'swarm'), `the flown ship carries ${[...new Set(flown)]}`);
});

test('the docked drone hides while the drone is out, and the overdrive fins glow while it runs', async () => {
  // Enough of a canvas for the engine glow texture: a node test has no DOM.
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const { buildShipMesh } = await import('../src/render/ships.js');
  const { wornPalette } = await import('../src/gen/palettes.js');
  const kit = { ...fullKit(), modules: [item('drone'), item('overdrive')] };
  const plan = planShip(createRng(6), 'interceptor', null, kit);
  const palette = { ...wornPalette(createRng(6), null), finish: 'flesh' }; // flesh: no panel texture to paint
  const mesh = buildShipMesh(plan, palette);
  const drone = mesh.children.filter((m) => m.material?.name === 'droneHull' || m.material?.name === 'droneGlow');
  const heat = mesh.children.find((m) => m.material?.name === 'heat');
  assert.ok(drone.length === 2 && heat, 'no docked drone (its hull and its lights) or heat mesh');
  mesh.userData.setDocked(false);
  assert.ok(drone.every((m) => !m.visible));
  mesh.userData.setDocked(true);
  assert.ok(drone.every((m) => m.visible));
  mesh.userData.setHeat(1);
  assert.equal(heat.material.emissiveIntensity, 2);
  mesh.userData.setHeat(0);
  assert.equal(heat.material.emissiveIntensity, 0);
  mesh.userData.setCloak(0.1);
  for (const m of [...drone, heat]) assert.ok(m.material.transparent && m.material.opacity === 0.1, `${m.material.name} does not cloak`);
  const bare = buildShipMesh(planShip(createRng(6), 'interceptor'), palette);
  assert.doesNotThrow(() => { bare.userData.setDocked(false); bare.userData.setHeat(1); }, 'a ship without the pieces throws');
});

test("a radar's dish turns on its mast while its plinth stands still", async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const { buildShipMesh } = await import('../src/render/ships.js');
  const { wornPalette } = await import('../src/gen/palettes.js');
  const plan = planShip(createRng(3), 'radar');
  assert.ok(plan.parts.some((p) => p.turns) && plan.parts.some((p) => !p.turns), 'nothing turns, or everything does');
  assert.ok(plan.parts.filter((p) => p.kind === 'base').every((p) => !p.turns), 'the plinth turns');
  assert.ok(plan.parts.filter((p) => p.kind === 'dish').every((p) => p.turns), 'the dish stands still');
  const mesh = buildShipMesh(plan, { ...wornPalette(createRng(3), null), finish: 'flesh' });
  const { Box3 } = await import('three');
  const standing = mesh.children.filter((m) => m.isMesh), turner = mesh.children.find((m) => m.isGroup);
  assert.deepEqual(standing.map((m) => m.material.name), ['dark'], 'the plinth and mast are not alone in standing');
  assert.deepEqual(turner.children.map((m) => m.material.name).sort(), ['accent', 'body', 'dark', 'glow']);
  const box = (o) => (mesh.updateMatrixWorld(true), new Box3().setFromObject(o));
  const stand0 = box(standing[0]), head0 = box(turner);
  mesh.userData.setTurn(Math.PI / 2);
  const stand1 = box(standing[0]), head1 = box(turner);
  assert.ok(stand1.equals(stand0), 'a standing part moved');
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  assert.ok(near(head1.max.x - head1.min.x, head0.max.z - head0.min.z) && near(head1.max.z - head1.min.z, head0.max.x - head0.min.x), 'the dish did not turn a quarter about its mast');
  assert.ok(near(head1.max.y, head0.max.y) && near(head1.min.y, head0.min.y), 'the dish tipped');
});

test("an elite's mesh flashes its wingtip strobes in turn and pulses its rim; a plain ship has no strobes", async () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
  const { buildShipMesh, STROBE_EVERY, STROBE_ON } = await import('../src/render/ships.js');
  const { wornPalette } = await import('../src/gen/palettes.js');
  const plan = planBuilt(createRng(4), 'strafer');
  const palette = { ...wornPalette(createRng(4), null), finish: 'flesh', rim: 0x44ff88 };
  const strobes = (m) => m.children.filter((c) => c.name === 'strobe');
  assert.equal(strobes(buildShipMesh(plan, palette)).length, 0, 'a plain ship has strobes');
  const mesh = buildShipMesh(plan, palette, { elite: true });
  const [left, right] = strobes(mesh);
  assert.ok(left && right, 'no strobes');
  const lit = (t) => (mesh.userData.setElite(t), [left.visible, right.visible]);
  assert.deepEqual(lit(STROBE_ON / 2), [true, false]);
  assert.deepEqual(lit(STROBE_EVERY / 2 + STROBE_ON / 2), [false, true]);
  assert.deepEqual(lit(STROBE_EVERY / 4), [false, false]);
  assert.deepEqual(lit(STROBE_EVERY * 3 + STROBE_ON / 2), [true, false], 'it does not repeat');
  const body = mesh.children.find((c) => c.material?.name === 'body').material;
  const rim = () => body.userData.rim.value.g, base = body.userData.rimBase.g;
  const seen = [];
  for (let t = 0; t < 2; t += 0.05) { mesh.userData.setElite(t); seen.push(rim()); }
  assert.ok(Math.max(...seen) > base * 1.5, 'the rim never brightens');
  assert.ok(Math.min(...seen) < base * 1.1 && Math.min(...seen) >= base - 1e-9, 'the rim never comes back to its own');
  const flicker = [];
  for (let t = 0; t < 1; t += 0.01) { mesh.userData.setElite(t, true); flicker.push(rim()); }
  assert.ok(Math.min(...flicker) < base * 0.5, 'a flicker never drops out');
});
