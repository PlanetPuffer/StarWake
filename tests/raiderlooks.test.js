// The enemy fighters, common and odd, as the game draws them (docs/superpowers/specs/2026-12-23-enemy-looks-design.md): their
// budgets and spheres, their guns and turrets where the sim fires, their paint and what they are found by far off,
// what their moving parts tell, and their building in the jump.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { anyState, carried } from './kitpose.js';
import { DT, arena } from './simkit.js';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planLander, planShip } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, planSideShip } from '../src/gen/sidekits.js';
import { pickSidePalette } from '../src/gen/sidepaints.js';
import { CAPTURED_PALETTE, capture, lossesFor } from '../src/gen/fusion.js';
import { lossesOf } from '../src/gen/shipkit/captured.js';
import { BLOOM_PAINT, DROPSHIP_PAINTS, oldGuardPalette, pickPalette, wornPalette } from '../src/gen/palettes.js';
import { CARRIED, RAIDER_ROLES, buildersFor, layoutsOf } from '../src/gen/shipkit/raiders.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { barrel, createPivots } from '../src/sim/pivots.js';
import { ROGUE_RINGS, ownSide } from '../src/sim/sides.js';
import { wakeAs } from '../src/sim/wake.js';
import { createActors } from '../src/render/actors.js';
import { buildShipMesh, strobeColor } from '../src/render/ships.js';
import { cutMesh } from '../src/render/wreckage.js';
import { STROBE_EVERY, STROBE_ON } from '../src/render/tells.js';
import { get, isKitPlan, kitScale, middleOf, peek, pending, raiderSpec, specOf } from '../src/render/kitbuild.js';
import { raiderLook, raiderPaints } from '../src/render/raiderlook.js';
import { raidersAhead } from '../src/render/raidersahead.js';
import { raiderTell } from '../src/render/raidertells.js';
import { ROLE_STATS, TENDER_EVERY, TENDER_TELL, rideable } from '../src/sim/ai.js';

stubCanvas();
const drawn = [];
/** buildShipMesh's, let go once the test is over: a ship that is drawn keeps its geometry from being freed. */
const shipOf = (...args) => { drawn.push(buildShipMesh(...args)); return drawn.at(-1); };
afterEach(() => { for (const mesh of drawn.splice(0)) mesh.userData.dispose(); });
const PARTS = Object.values(CARRIED), GROWN = ['striker', 'gunner', 'shutter'], UNPLANNED = ['dropship', 'tender', 'oldguard', 'freighter', ...GROWN, ...PARTS]; // no side's look shapes their plans
const every = function* () { for (const role of RAIDER_ROLES) for (const side of buildersFor(role)) for (const alt of layoutsOf(role)) yield { role, side, alt, name: `${role} ${side}${alt ? ', its other layout' : ''}` }; };
const planOf = (role, side, seed = 3, bounty = 1) => (role === 'lander' ? planLander(createRng(seed), side) : UNPLANNED.includes(role) ? planShip(createRng(seed), role) : planSideShip(createRng(seed), role, side, { bounty }));
const HOST = Object.fromEntries(Object.entries(CARRIED).map(([host, part]) => [part, host]));
/** A paint of `role`'s, a part's its host's. */
const paletteOf = (seed, side, role) => (side === 'bloom' ? pickPalette(createRng(seed), 'creature', role) : role === 'lander' ? DROPSHIP_PAINTS[side] : role === 'freighter' ? wornPalette(createRng(seed), 'compact', true) : role === 'oldguard' ? oldGuardPalette() : role === 'tender' ? pickPalette(createRng(seed), 'raider', role) : pickSidePalette(createRng(seed), side, HOST[role] ?? role));
const triangles = (b) => b.geometry.attributes.position.count / 3 + (b.flames ? b.flames.index.count / 3 : 0);
const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

// The design's triangles for each (its "Cost" table), the dearest builder's, and a twentieth more.
const MOST = {
  aegis: [2592, 1156],
  aegisring: [992, 584],
  buzzblade: [984, 804],
  buzzsaw: [2512, 1088],
  courier: [4544, 2032],
  dart: [2944, 1052],
  dropship: [7962, 3540],
  freighter: [14600, 6500],
  frigate: [4852, 2852],
  grazer: [4634, 2466],
  gunboat: [5132, 2476],
  lander: [11528, 4376],
  minelayer: [3956, 2012],
  oldguard: [18600, 18600],
  pulsedrone: [3054, 1238],
  rammer: [2284, 964],
  reaver: [4146, 2094],
  scavenger: [3820, 1684],
  scrap: [296, 200],
  shielder: [2246, 1246],
  sniper: [1734, 930],
  strafer: [3532, 1580],
  tender: [4288, 1956],
  tether: [2316, 1292],
  tetherarm: [600, 320],
  warden: [11552, 5208],
  striker: [3500, 2400],
  gunner: [6000, 4000],
  shutter: [4550, 2750],
};

test('each is two draws, or one with no engines, inside its triangles, near and far', (t) => {
  for (const { role, side, alt, name } of every()) {
    const n = [true, false].map((fine) => triangles(get(raiderSpec(role, side, { alt }), fine)));
    t.diagnostic(`${name}: ${n[0]} near, ${n[1]} far`);
    n.forEach((v, i) => assert.ok(v <= MOST[role][i] * 1.05, `${name}: ${v} triangles, ${MOST[role][i]} drawn up`));
  }
  for (const role of RAIDER_ROLES) {
    let meshes = 0;
    const side = buildersFor(role).at(-1);
    shipOf(planOf(role, side), paletteOf(1, side, role), { builder: side }).traverse((o) => { if (o.isMesh || o.isSprite) meshes++; });
    assert.equal(meshes, role === 'tender' || PARTS.includes(role) ? 1 : 2, role);
  }
});

const GROWN_LEAST = 20; // triangles a captured ship has at least where the plain one has none: its plates, and what grew
/** Where each of `built`'s triangles is, as words. */
const corners = ({ geometry }) => { const p = geometry.attributes.position.array; return Array.from({ length: p.length / 9 }, (_, i) => p.slice(9 * i, 9 * i + 9).join()); };
test('what the Bloom captures is its builder’s hull still: one part lost and grown again that nothing stands on, no more than 1.3 of its triangles near or far, its guns where they were', (t) => {
  for (const { role, side, alt, name } of every()) {
    const losses = RAIDER_SIDES.includes(side) && lossesFor(role, side, alt);
    if (!losses) continue;
    const free = lossesOf({ role, side, alt });
    for (const captured of losses) {
      assert.ok(captured === 'none' || free.includes(captured), `${name}: ${captured} of ${free}`);
      for (const fine of [true, false]) {
        const bare = get(raiderSpec(role, side, { alt }), fine), taken = get(raiderSpec(role, side, { alt, captured }), fine), share = triangles(taken) / triangles(bare);
        assert.ok(share <= 1.3, `${name} ${captured} ${fine ? 'near' : 'far'}: ${share.toFixed(2)}`);
        const plain = new Set(corners(bare)), grown = corners(taken).filter((c) => !plain.has(c)).length;
        t.diagnostic(`${name} ${captured} ${fine ? 'near' : 'far'}: ${grown} triangles of its own`);
        assert.ok(grown >= GROWN_LEAST, `${name} ${captured} ${fine ? 'near' : 'far'}: ${grown} triangles that the plain one has not, of the shell laid on it and what grew`);
        assert.ok(taken.geometry.attributes.position.array.every(Number.isFinite), name);
        assert.deepEqual(taken.muzzles(), bare.muzzles(), name);
      }
    }
  }
});

test('it stays inside its sphere, captured and all, however its parts stand', () => {
  const rng = createRng(5), v = new THREE.Vector3();
  for (const { role, side, alt, name } of every()) for (const captured of [null, ...lossesFor(role, side, alt) ?? []]) {
    const built = get(raiderSpec(role, side, { alt, captured }), true), { position, part } = built.geometry.attributes, moves = createMoves(built.parts);
    let reach = 0;
    for (let n = 0; n < 14; n++) {
      const turrets = Array.from({ length: 4 }, () => ({ yaw: rng.range(-3, 3), pitch: rng.range(-0.1, 1.2), kick: rng.range(0, 1), load: 0 }));
      moves.set(n ? { ...anyState(rng, n % 3), kick: rng.range(0, 1), spin: rng.range(0, 9), turrets } : restState());
      for (let i = 0; i < position.count; i++) if (!n || part.getX(i) >= 0) reach = Math.max(reach, carried(moves.uniforms, v.fromBufferAttribute(position, i), part.getX(i)).length());
    }
    assert.ok(reach <= built.geometry.boundingSphere.radius, `${name} ${captured}: ${reach.toFixed(2)} past ${built.geometry.boundingSphere.radius.toFixed(2)}`);
  }
});

/** How far `g`'s surface is from `at`. */
function clearOf(g, at) {
  const p = g.attributes.position, tri = new THREE.Triangle(), to = new THREE.Vector3(), point = new THREE.Vector3(...at);
  let least = Infinity;
  for (let i = 0; i < p.count; i += 3) {
    tri.setFromAttributeAndIndices(p, i, i + 1, i + 2);
    least = Math.min(least, tri.closestPointToPoint(point, to).distanceTo(point));
  }
  return least;
}
test('a captured ship’s gun stands in something, on both sides: no muzzle further from what is drawn than an uncaptured ship’s', () => {
  const bare = [], taken = [];
  for (const { role, side, alt, name } of every()) {
    const losses = RAIDER_SIDES.includes(side) && lossesFor(role, side, alt);
    for (const captured of losses ? [null, ...losses] : []) for (const fine of [true, false]) {
      const built = get(raiderSpec(role, side, { alt, captured }), fine);
      for (const at of built.muzzles()) (captured ? taken : bare).push({ off: clearOf(built.geometry, at) / middleOf(role), what: `${name} ${captured} ${fine ? 'near' : 'far'} gun at ${at.map((n) => n.toFixed(2))}` });
    }
  }
  const most = Math.max(...bare.map((b) => b.off));
  assert.deepEqual(taken.filter((t) => t.off > most).map((t) => `${t.what}: ${t.off.toFixed(3)} > ${most.toFixed(3)}`), []);
});

test('its shots are seen at its drawn guns, which stand where the sim fires', () => {
  for (const role of ['dart', 'strafer', 'sniper', 'aegis', 'tether']) for (const side of buildersFor(role)) for (let seed = 0; seed < 4; seed++) {
    const plan = planOf(role, side, seed), mesh = shipOf(plan, pickSidePalette(createRng(1), side, role)), out = new THREE.Vector3();
    for (const [x, y, z] of plan.guns) {
      mesh.userData.muzzle(new THREE.Vector3(x, y, z), out);
      assert.ok(Math.hypot(out.x - x, out.y - y) <= 0.3 * kitScale(plan), `${plan.design} ${seed}: seen at ${out.toArray().map((n) => n.toFixed(2))}, fired at ${[x, y, z].map((n) => n.toFixed(2))}`);
    }
  }
});

test('its turrets point as the sim aims them, on deck and under the belly, and their shots leave by them', () => {
  const rng = createRng(4);
  for (const role of ['gunboat', 'dropship', 'reaver']) for (const side of buildersFor(role)) for (let seed = 0; seed < 6; seed++) {
    const plan = planOf(role, side, seed), built = get(specOf(plan, side), true), mesh = shipOf(plan, pickSidePalette(createRng(1), side, role), { builder: side });
    const ship = { plan, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, pivots: createPivots(plan) }, moves = createMoves(built.parts);
    assert.equal(built.mounts.length, plan.pivots.length, `${role} ${side}`);
    plan.pivots.forEach((spec, k) => {
      const yaw = rng.range(-3, 3), pitch = rng.range(...spec.pitch), state = restState();
      Object.assign(ship.pivots[k], { yaw, pitch });
      Object.assign(state.turrets[k], { yaw, pitch });
      moves.set(state);
      const at = built.parts.findIndex((p) => built.parts[p.on]?.name === `turret${k}`); // its barrels
      assert.ok(at >= 0, `${role} ${side}: no turret${k}`);
      const [from, to] = [0, -1].map((z) => carried(moves.uniforms, new THREE.Vector3(...built.parts[at].at).add(new THREE.Vector3(0, 0, z)), at)), aim = barrel(ship, k, new THREE.Vector3());
      assert.ok(to.sub(from).angleTo(aim) < 1e-3, `${role} ${side} mount ${k}: drawn ${to.toArray().map((n) => n.toFixed(2))}, fires ${aim.toArray().map((n) => n.toFixed(2))}`);
      const local = new THREE.Vector3(...spec.at).addScaledVector(aim, 0.4), seen = mesh.userData.muzzle(local, new THREE.Vector3());
      assert.ok(seen.distanceTo(new THREE.Vector3(...built.mounts[k]).multiplyScalar(kitScale(plan)).addScaledVector(aim, 0.4)) < 1e-6, 'seen as far from the drawn turret as it left the sim’s');
    });
  }
});

test('a rogue wears as many rings as its bounty: one, an elite two, an ace three, one with no bounty none', () => {
  for (const role of RAIDER_ROLES.filter((r) => !UNPLANNED.includes(r) && buildersFor(r).includes('rogue'))) for (const rings of [0, ROGUE_RINGS.plain, ROGUE_RINGS.elite, ROGUE_RINGS.ace]) {
    const mesh = shipOf(planOf(role, 'rogue', 3, rings), pickSidePalette(createRng(1), 'rogue', role)), hull = mesh.children[0].children[0].children[0];
    const { part, position } = hull.geometry.attributes, parts = get(raiderSpec(role, 'rogue'), true).parts, seen = new Set(), color = new THREE.Color();
    for (let i = 0; i < position.count; i += 3) { const p = parts[part.getX(i)]; if (/^bounty/.test(p?.name) && hull.userData.paintOf(i / 3, color)) seen.add(p.name); }
    assert.equal(seen.size, rings, `${role} ${rings}`);
  }
});

test('its paint is its builder’s, its lamps its type’s; a dark one is lifted off the black of space', () => {
  for (const role of RAIDER_ROLES) if (!GROWN.includes(role)) for (const side of buildersFor(role)) for (let seed = 0; seed < 6; seed++) {
    const palette = paletteOf(seed, side, role), { paints, tone } = raiderPaints(palette, role), dark = tone !== 'light';
    assert.equal(paints.lamp.getHex(), new THREE.Color(palette.glow).getHex());
    assert.equal(tone, role === 'tender' ? 'moored' : side === 'compact' || role === 'lander' || role === 'oldguard' || role === 'freighter' ? 'light' : 'dark', `${side} ${role}`);
    if (dark) for (const [slot, least] of [['body', 1.05], ['dark', 1.5]]) assert.ok(luminance(paints[slot]) > luminance(new THREE.Color(palette[slot])) * least, `${side} ${role}: its ${slot} no lighter than its paint`);
    assert.equal(shipOf(planOf(role, side), palette, { builder: side }).children[0].children[0].children[0].material.userData.u.uFill.value, { dark: 0.3, light: 0.12, moored: 0.2 }[tone], 'the share of its paint it gives off');
    if (!dark) assert.deepEqual(paints.accent.toArray(), new THREE.Color(palette.accent).toArray());
    assert.equal(paints.fire.getHex(), new THREE.Color(palette.engine ?? palette.glow).lerp(new THREE.Color(0xffffff), 0.12).getHex(), `${side} ${role}: its engines burn its builder’s colour`);
    if (side === 'rogue' && role !== 'tender') for (const slot of ['mark', 'patch']) assert.equal(paints[slot].getHex(), palette[slot], `${role}: its ${slot}`);
  }
});

test('an elite flashes its wingtip strobes in turn and its edge pulses, or flickers as its nova nears; a plain one has none', () => {
  const plan = planOf('courier', 'hegemony'), palette = pickSidePalette(createRng(1), 'hegemony', 'courier'), strobes = (m) => m.children.filter((c) => c.name === 'strobe');
  assert.equal(strobes(shipOf(plan, palette)).length, 0);
  const mesh = shipOf(plan, palette, { elite: true }), { uRim } = mesh.children[0].children.find((o) => o.visible).children[0].material.userData.u, [left, right] = strobes(mesh);
  const lit = (t) => (mesh.userData.setElite(t), [left.visible, right.visible]);
  assert.deepEqual([STROBE_ON / 2, STROBE_EVERY / 2 + STROBE_ON / 2, STROBE_EVERY / 4, STROBE_EVERY * 3 + STROBE_ON / 2].map(lit), [[true, false], [false, true], [false, false], [true, false]]);
  const edge = (t, flicker) => (mesh.userData.setElite(t, flicker), mesh.userData.setEngines(1), uRim.value.r), over = (flicker) => Array.from({ length: 60 }, (_, i) => edge(i / 30, flicker));
  mesh.userData.setEngines(1);
  const pulse = over(false), flicker = over(true), rest = Math.min(...pulse);
  assert.ok(Math.max(...pulse) > rest * 1.5, 'its edge never brightens');
  assert.ok(Math.min(...flicker) < rest * 0.5, 'a flicker never drops out');
});

test('the Bloom\'s middle-sized flyers wear its bone, plum and acid green, whatever their seed', () => {
  for (const role of GROWN) {
    const { paints, shell } = raiderLook(planOf(role, 'bloom'), paletteOf(3, 'bloom', role), role);
    assert.equal(paints.body.getHex(), BLOOM_PAINT.body);
    assert.equal(paints.vein.getHex(), BLOOM_PAINT.fire);
    assert.equal(shell.inner, BLOOM_PAINT.fire);
  }
});

test('no marking is painted over it: every triangle its own paint', () => {
  for (const { role, side, name } of every()) {
    const palette = paletteOf(1, side, role), hull = shipOf(planOf(role, side), palette, { builder: side }).children[0].children[0].children[0];
    const { slot } = hull.geometry.attributes, u = hull.material.userData.u, color = new THREE.Color();
    assert.deepEqual(u.uBand.value.toArray(), [0, 0, 0, 0], name);
    for (let i = 0; i < slot.count; i += 3) if (hull.userData.paintOf(i / 3, color)) assert.ok(color.equals(u.uPaint.value[slot.getX(i)]), name);
  }
});

test('near, its glow is as its engines burn; far off it stands behind the ship, wider, and its edge and lamps rise', () => {
  const plan = planOf('dart', 'hegemony'), palette = pickSidePalette(createRng(1), 'hegemony', 'dart'), camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000);
  for (const fine of [true, false]) get(specOf(plan), fine);
  const mesh = shipOf(plan, palette, { far: true });
  const at = (away) => {
    camera.position.set(0, 0, away);
    mesh.userData.lod(camera, 1080);
    mesh.userData.setEngines(1);
    const [hull, flame] = mesh.children[0].children.find((o) => o.visible).children;
    return { lamp: hull.material.userData.u.uLamp.value, rim: hull.material.userData.u.uRim.value.r, halo: flame.material.uniforms.uHalo.value, back: flame.material.uniforms.uStand.value.y };
  };
  const near = at(40), far = at(400);
  assert.equal(near.halo, 1);
  assert.equal(Math.abs(near.back), 0);
  assert.ok(far.halo > 2 && far.back < -plan.radius * 0.9 && far.rim > near.rim * 3 && far.lamp > near.lamp * 3, JSON.stringify([near, far]));
  const look = raiderLook(plan, palette);
  assert.ok(look.lamps(1, 1, 0) > look.lamps(0, 1, 0) * 2, 'its tell lights its lamps');
});

test('before gas as warm as its paint a light comes up along a navy raider’s edge, far off only; none on the Bloom’s, nor where nothing asks for it', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000), edge = new THREE.Color(0.2, 1, 3);
  const added = (role, side, away, foes) => {
    const plan = planOf(role, side), mesh = shipOf(plan, pickSidePalette(createRng(1), side, role), { far: true });
    camera.position.set(0, 0, away);
    const rim = () => { mesh.userData.lod(camera, 1080); mesh.userData.setEngines(1); return mesh.children[0].children.find((o) => o.visible).children[0].material.userData.u.uRim.value.b; }, own = rim();
    mesh.userData.setNight(foes);
    return rim() - own;
  };
  for (const fine of [true, false]) get(specOf(planOf('dart', 'hegemony')), fine);
  const foes = { dark: 0, pale: 0, edge };
  assert.deepEqual([150, 500].map((away) => added('dart', 'hegemony', away, foes)), [0, 3]);
  const half = added('dart', 'hegemony', 265, foes);
  assert.ok(half > 1 && half < 2, `${half}`);
  assert.equal(added('dart', 'hegemony', 500, { dark: 0, pale: 0 }), 0);
  assert.equal(raiderLook({ parts: [] }, {}, 'striker').lined, undefined);
});

/** What `ship` shows after `steps` frames, `each` called before each. */
function told(ship, sim, { since = Infinity, steps = 1, each = () => {} } = {}) {
  const entry = { ship, own: {}, mesh: { userData: { raider: ship.plan.role } } }, out = {}, kick = (age) => (age >= 0 && age < 0.2 ? 1 - age * 5 : 0);
  const seen = [];
  for (let i = 0; i < steps; i++) { each(i); Object.assign(out, { act: 0, spin: 0, kick: 0 }); raiderTell(out, entry, sim, since, DT, kick); sim.time += DT; seen.push({ ...out }); }
  return seen;
}
const flying = (role, ai, more = {}) => ({ plan: planOf(role, buildersFor(role)[0]), ai, pivots: [], flight: { position: new THREE.Vector3(0, 0, 0) }, ...more });

test('what its moving parts tell: each by what the sim says it is about to do', () => {
  const sim = { time: 10 };
  const act = (role, ai, o) => told(flying(role, ai), sim, o).at(-1).act;
  assert.deepEqual([act('dart', { mode: 'attack' }), act('dart', { mode: 'break' })], [1, 0]);
  assert.deepEqual([act('strafer', { mode: 'run' }), act('strafer', { mode: 'orbit' })], [1, 0]);
  assert.deepEqual([act('dart', null, { since: 0.1 }), act('dart', null, { since: 5 })], [1, 0], 'one of your wing, by its shots');
  assert.equal(act('rammer', { charge: 0.4 }), 0.4);
  assert.deepEqual([act('frigate', { timer: 4 }), act('frigate', { timer: 0.6 }), act('frigate', { timer: -2 })], [0, 0.5, 1]);
  const sniper = { mode: 'aim', charge: 0.5, locked: false };
  const shots = told(flying('sniper', sniper), sim, { steps: 4, each: (i) => { if (i === 1) Object.assign(sniper, { locked: true, charge: 1 }); if (i === 2) Object.assign(sniper, { mode: 'move', charge: 0, locked: false, timer: ROLE_STATS.sniper.lance.rest[0] - DT }); } });
  assert.deepEqual(shots.map((s) => s.act), [0.5, 1, 0, 0]);
  assert.ok(shots[1].kick === 0 && shots[2].kick === 1 && shots[3].kick > 0, 'thrown back as it looses');
  for (const [why, timer] of [['stunned', -0.1], ['its sight of you lost', 1]]) {
    const ai = { mode: 'aim', charge: 0.9, locked: true, timer: -0.1 };
    assert.equal(told(flying('sniper', ai), sim, { steps: 3, each: (i) => { if (i === 1) Object.assign(ai, { mode: 'move', charge: 0, locked: false, timer }); } }).at(-1).kick, 0, `${why}, it did not shoot`);
  }
  const layer = { mode: 'lay', gap: 0.9 };
  const mines = told(flying('minelayer', layer), sim, { steps: 200, each: (i) => { layer.gap = i < 120 ? 0.9 - ((i * DT) % 0.9) : 0; layer.mode = i < 120 ? 'lay' : 'run'; } });
  for (let i = 1; i < mines.length; i++) assert.ok(mines[i].spin >= mines[i - 1].spin - 1e-9, `its mines run back at ${i}`);
  assert.ok(mines[119].spin > 2 && mines[119].spin < 3, `${mines[119].spin} mines on`);
  assert.equal(mines.at(-1).act, 0);
});

test('a dropship stands its engines on end and lets down its legs and ramp as it nears the ground, never at once', () => {
  const ship = flying('dropship', null, { landing: { phase: 'down' } }), sim = { time: 0, terrain: { surfaceAt: () => 0 } };
  ship.flight.position.y = 400;
  assert.equal(told(ship, sim, { steps: 60 }).at(-1).act, 0);
  ship.flight.position.y = 40;
  const down = told(ship, sim, { steps: 240 });
  for (let i = 1; i < down.length; i++) assert.ok(Math.abs(down[i].act - down[i - 1].act) < 0.02, 'all at once');
  assert.equal(down.at(-1).act, 1);
  assert.equal(told({ ...ship, landing: null }, sim, { steps: 60 }).at(-1).act, 0, 'in space');
});

test('the raiders a sector brings are built before they come: near and far, a gunboat both ways, by whoever built each', () => {
  const sim = arena(), root = new THREE.Group(), actors = createActors(sim, root);
  sim.waves = [[{ role: 'gunboat', side: 'rogue', count: 2 }, { role: 'dart', host: 'compact', count: 3 }, { role: 'buzzsaw', count: 1 }], [{ role: 'rammer', count: 2 }, { role: 'leech', side: 'bloom', count: 1 }, { role: 'reaver', side: 'rogue', count: 1 }]];
  sim.mission = { attacks: [{ groups: [{ role: 'minelayer', side: 'rogue', count: 1 }] }] };
  sim.raiders = 'hegemony';
  for (let i = 0, read = actors.read('high'); i < 5000 && !read.next().done; i++);
  assert.equal(pending(), 0);
  for (const [name, spec] of Object.entries({
    gunboat: raiderSpec('gunboat', 'rogue'), 'gunboat abreast': raiderSpec('gunboat', 'rogue', { alt: true }), 'a fusion’s host': raiderSpec('dart', 'compact', { captured: 'back' }),
    'the holder’s': raiderSpec('rammer', 'hegemony'), 'an escort’s attackers': raiderSpec('minelayer', 'rogue'),
    'a buzzsaw': raiderSpec('buzzsaw', 'hegemony'), 'its saw on edge': raiderSpec('buzzsaw', 'hegemony', { alt: true }), 'its saw': raiderSpec('buzzblade', 'hegemony'), 'a Reaver': raiderSpec('reaver', 'rogue'), 'the plates it will bolt on': raiderSpec('scrap', 'rogue', { alt: true }),
  })) for (const fine of [true, false]) assert.ok(peek(spec, fine), `${name}: not built ${fine ? 'near' : 'far'}`);
});

test('a jump out of time builds what is there, and leaves the raiders on their way to be built in play', () => {
  const sim = arena(), actors = createActors(sim, new THREE.Group()), read = actors.read('high');
  sim.waves = [[{ role: 'dropship', side: 'rogue', count: 1 }]]; // no other test here has its far one built
  sim.spawnEnemy('rammer', new THREE.Vector3(0, 0, -90), undefined, 5, { side: 'compact' });
  let steps = 0;
  for (; steps < 5000 && !read.next(true).done; steps++);
  const here = actors.meshOf(sim.enemies[0]).userData;
  here.lod(new THREE.PerspectiveCamera(), 900); // its first frame, nothing more built
  assert.ok(here.version, 'one that is here can be seen');
  assert.ok(pending() > 0, 'nothing is left for play');
  for (let i = 0; i < 5000 && pending() > 0; i++) actors.draw(DT, new THREE.PerspectiveCamera(), 900);
  assert.equal(pending(), 0);
  actors.dispose();
});

test('a battle’s fleets, a raided capital’s scramble and a boss’s fighters are known from the first step', () => {
  const sim = { waves: [], enemies: [], raiders: 'rogue', ship: { side: 'compact' } }, of = (...events) => raidersAhead(sim, events).map((g) => `${g.host ?? g.side ?? sim.raiders} ${g.role}${g.host ? ' grown' : ''}`);
  assert.deepEqual(of(), ['rogue dart']);
  assert.ok(raidersAhead({ ...sim, home: {} }, []).some((g) => g.role === 'courier' && g.side === 'compact'), 'your capital’s rescue shuttle');
  const battle = of({ type: 'battleOpen' });
  for (const side of ['compact', 'hegemony']) for (const role of ['dart', 'strafer', 'frigate', 'gunboat', side === 'compact' ? 'aegis' : 'tether']) assert.ok(battle.includes(`${side} ${role}`), `${side} ${role}`);
  const raid = of({ type: 'capitalRaid', side: 'hegemony' });
  for (const role of ['strafer', 'dart', 'minelayer', 'sniper', 'shielder', 'tether']) assert.ok(raid.includes(`hegemony ${role}`), role);
  const ark = of({ type: 'capitalRaid', side: 'bloom' });
  for (const role of ['strafer', 'dart']) assert.ok(ark.includes(`hegemony ${role} grown`), `a fusion ${role}`);
});

/** A made-up ship of `role`'s with a mind `ai`, its `host` if it is a part. */
const act = (role, ai, more, o) => told(flying(role, ai, more), { time: 10 }, o).at(-1).act;

test('what an odd ship’s moving parts tell', () => {
  assert.deepEqual([act('shielder', { warding: true }), act('shielder', { warding: false })], [1, 0]);
  const ring = [true, false].map((warding) => told(flying('shielder', { warding }), { time: 10 }, { steps: 60 }).at(-1).spin);
  assert.ok(ring[0] > ring[1] * 3 && ring[1] > 0, `its ring turns ${ring}`);
  const pulse = ROLE_STATS.pulsedrone.pulse;
  const drone = (left, stun = 0) => act('pulsedrone', { pulse: left }, { role: 'pulsedrone', stun });
  assert.deepEqual([drone(pulse.every), drone(pulse.tell / 2), drone(0), drone(0, 1)], [0, 0.5, 1, 0]);
  const spew = ROLE_STATS.scavenger.spew;
  const maw = (ai) => act('scavenger', { hoard: [], chewed: 0, spew: 99, ...ai }, { role: 'scavenger' });
  assert.deepEqual([maw({}), maw({ spew: 0 }), maw({ spew: spew.tell / 2 })], [0, 1, 0.5]);
  const chews = told(flying('scavenger', { hoard: [1], chewed: 0, spew: 99 }, { role: 'scavenger' }), { time: 10 }, { steps: 120 }).map((v) => v.act);
  assert.ok(Math.max(...chews) > 0.15 && Math.max(...chews) < 0.3 && Math.min(...chews) < 0.02, 'it chews on its hoard, its jaws far from a spit’s gape');
  assert.deepEqual(['circle', 'rev', 'dash', 'grind'].map((mode) => act('buzzsaw', { mode }, { role: 'buzzsaw' })), [0, 1, 1, 1]);
  assert.deepEqual([act('aegis', { mode: 'aim', charge: 0.6 }), act('aegis', { mode: 'move', charge: 0.6 })], [0.6, 0]);
  const arm = (ai) => act('tetherarm', null, { mount: { host: { ai } } });
  assert.deepEqual([arm({ mode: 'aim', charge: 0.7 }), arm({ mode: 'hold', charge: 0 }), arm({ mode: 'move', charge: 0 })], [0.7, 0, 0], 'its arms open as it aims, and shut on the pull');
});

test('a Reaver’s cutting arm is out while the sim has it strip a wreck, and only then', () => {
  const { strip } = ROLE_STATS.reaver, at = (d, w = {}, more = {}) => act('reaver', { wreck: { alive: true, stripped: false, radius: 5, pos: new THREE.Vector3(0, 0, -d), ...w } }, { radius: 8, ...more });
  const reach = 5 + 8 + strip.reach;
  assert.deepEqual([at(reach - 1), at(reach + 1), at(20, { stripped: true }), at(20, { alive: false }), at(20, {}, { stun: 1 }), act('reaver', { wreck: null }, { radius: 8 })], [1, 0, 0, 0, 0, 0]);
  assert.equal(at(500, { spheres: [{ pos: new THREE.Vector3(0, 0, -20), radius: 5 }] }), 1, 'a hulk of many spheres, by the nearest');
});

test('a mine tender’s wheel and a courier’s load come round one place for each mine, never back', () => {
  for (const [role, clock, every, over] of [['tender', 'timer', TENDER_EVERY, TENDER_TELL], ['courier', 'gap', ROLE_STATS.courier.mines.gap, 1]]) {
    const ai = { [clock]: every }, n = Math.round(every / DT);
    const spun = told(flying(role, ai), { time: 0 }, { steps: 3 * n, each: (i) => { ai[clock] = every - (i % n) * DT; } }).map((v) => v.spin);
    for (let i = 1; i < spun.length; i++) assert.ok(spun[i] >= spun[i - 1] - 1e-9 && spun[i] - spun[i - 1] < 0.1, `${role}: its mines jump at ${i}`);
    assert.ok(Math.abs(spun[n - 1] - 1) < 0.05 && Math.abs(spun[2 * n - 1] - 2) < 0.05, `${role}: ${spun[n - 1]}, ${spun[2 * n - 1]}`);
    assert.equal(spun[Math.round((every - over) / DT) - 2], 0, `${role}: still until its next is near`);
  }
  assert.equal(told({ ...flying('courier', null) }, { time: 0 }).at(-1).spin, 0, 'a shuttle of yours lays none');
});

test('what the sim breaks off a ship is drawn where it is hit, by its host’s builder, and shows its host’s tell', () => {
  const root = new THREE.Group(), sim = arena(), actors = createActors(sim, root), v = new THREE.Vector3();
  for (const [host, part] of Object.entries(CARRIED)) if (host !== 'reaver') for (const side of buildersFor(host)) for (let seed = 0; seed < 4; seed++) {
    const ship = sim.spawnEnemy(host, new THREE.Vector3(0, 0, -90), undefined, seed, { side });
    actors.sync(DT, 1, 0);
    const parts = sim.enemies.filter((e) => e.mount?.host === ship);
    assert.equal(parts.length, host === 'tether' ? 2 : 1);
    for (const p of parts) {
      const spec = specOf(p.plan, side), built = get(spec, true), { position } = built.geometry.attributes;
      assert.deepEqual([spec.raider, spec.side], [part, side]);
      let inside = 0;
      for (let i = 0; i < position.count; i++) if (v.fromBufferAttribute(position, i).multiplyScalar(kitScale(p.plan)).length() <= p.radius * 1.05) inside++;
      assert.ok(inside > position.count * 0.9, `${side} ${part}: ${inside} of ${position.count} in its sphere`);
      assert.equal(actors.meshOf(p).userData.raider, part);
    }
    assert.equal(specOf(ship.plan).alt, host === 'buzzsaw' && parts[0].mount.normal.x !== 0, 'its fork stands as its saw does');
    sim.enemies.length = 0;
  }
  actors.dispose();
});

test('a Tether’s left arm is its right one’s mirror image, and breaks up as it is drawn', () => {
  const root = new THREE.Group(), sim = arena(), actors = createActors(sim, root);
  sim.spawnEnemy('tether', new THREE.Vector3(0, 0, -90), undefined, 1, { side: 'hegemony' });
  actors.sync(DT, 1, 0);
  const arms = sim.enemies.filter((e) => e.mount), span = (x) => { x.computeBoundingBox?.(); const { min, max } = x.boundingBox; return [min.x, max.x]; };
  const [right, left] = [1, -1].map((hand) => {
    const mesh = actors.meshOf(arms.find((p) => Math.sign(p.mount.offset.x) === hand)), [wreck] = cutMesh(mesh, [{ seed: new THREE.Vector3(), center: new THREE.Vector3() }]);
    const { position, normal } = wreck.attributes, [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), n = new THREE.Vector3();
    let out = 0;
    for (let i = 0; i < position.count; i += 3) {
      for (const [k, at] of [a, b, c].entries()) at.fromBufferAttribute(position, i + k);
      if (b.sub(a).cross(c.sub(a)).dot(n.fromBufferAttribute(normal, i)) >= 0) out++;
    }
    assert.ok(out > (position.count / 3) * 0.99, 'its faces turned inside out');
    return span(wreck);
  });
  assert.ok(Math.abs(right[0] + right[1]) > 0.5, 'an arm has no left or right of its own');
  assert.ok(Math.abs(left[0] + right[1]) < 1e-4 && Math.abs(left[1] + right[0]) < 1e-4, `${left} is not ${right} mirrored`);
  actors.dispose();
});

test('a fusion’s part is its host’s builder’s, not the Bloom’s', () => {
  const root = new THREE.Group(), sim = arena(), actors = createActors(sim, root);
  sim.spawnEnemy('buzzsaw', new THREE.Vector3(0, 0, -90), undefined, 2, { side: 'compact', host: 'compact' });
  for (const fine of [true, false]) get(raiderSpec('buzzblade', 'compact'), fine);
  actors.sync(DT, 1, 0);
  const saw = sim.enemies.find((e) => e.role === 'buzzblade');
  assert.equal(saw.side, 'bloom');
  assert.ok(actors.meshOf(saw).userData.version, 'its saw is the Compact’s, built already');
  actors.dispose();
});

test('a captured rogue wears the bounty rings it has and no more, near and far: none as the Bloom fields it, its own where a rider took it', () => {
  const plan = planOf('dart', 'rogue'), bare = { ...plan, parts: plan.parts.filter((p) => !p.bounty) };
  for (const [host, rings] of [[plan, plan.parts.filter((p) => p.bounty).length], [bare, 0]]) {
    const taken = capture(host, paletteOf(1, 'rogue', 'dart'), 1), hidden = [];
    raiderLook(taken.plan, taken.palette, 'dart').dress({ hull: { material: { userData: { u: { uFill: {}, uShare: {} } } } }, moves: { hide: (name) => hidden.push(name) } });
    assert.deepEqual(hidden, ['bounty1', 'bounty2', 'bounty3'].slice(rings));
  }
});

test('every ship that can wake as the Bloom’s is captured, not left as it was: each role and each side that builds it, in every layout', () => {
  let woken = 0;
  for (const role of Object.keys(ROLE_STATS)) for (const side of RAIDER_SIDES) {
    if (ownSide(role) !== null && ownSide(role) !== side) continue;
    const as = wakeAs({ role, side });
    if (!as) continue;
    woken++;
    for (let look = 1; look <= 12; look++) {
      const { plan, palette } = capture(planSideShip(createRng(look), as.role, as.host, { bounty: 0, radius: null }), paletteOf(look, as.host, as.role), look);
      assert.ok(plan.captured, `${side} ${role}, look ${look}`);
      assert.equal(palette.body, CAPTURED_PALETTE.body, `${side} ${role}`);
      assert.equal(specOf(plan).captured, plan.captured, `${side} ${role} is drawn so`);
    }
  }
  assert.ok(woken >= 42, `${woken} woken`);
});

test('a dropship, a lander, a mine tender and the old guard never wake as the Bloom’s; a rider that took one would leave its look as it is', () => {
  const plans = [planShip(createRng(1), 'dropship'), planLander(createRng(1), 'compact'), planLander(createRng(1), 'hegemony'), planShip(createRng(1), 'tender'), planShip(createRng(4), 'oldguard', null, null, 1, 1)];
  for (const plan of plans) {
    for (const side of RAIDER_SIDES) assert.equal(wakeAs({ role: plan.role, side }), null, `${side} ${plan.design}`);
    const paint = pickPalette(createRng(1), 'raider', plan.role), taken = capture(plan, paint, 1);
    assert.equal(taken.palette, paint, plan.design);
    assert.equal(taken.plan.captured, undefined, plan.design);
    assert.ok(isKitPlan(taken.plan), `${plan.design} is drawn by the kit, with no lumps on it`);
  }
  assert.equal(rideable({ guard: {} }, { enemies: [] }), false, 'the old guard is never ridden');
});

test('a captured elite keeps its wingtip strobes, in the Bloom’s own light', () => {
  const plan = { captured: 'nose' };
  assert.equal(strobeColor({ plan, fusion: 'compact' }), CAPTURED_PALETTE.fire);
  assert.equal(strobeColor({ plan, fusion: 'compact', wing: true }), CAPTURED_PALETTE.fire); // a called raider of yours, lost to it
  assert.equal(strobeColor({ plan: {}, fusion: 'compact' }), 0xffffff);
});

test('only what draws it is new: every raider’s plan is a kit ship’s, and a creature, a carrier or a ground target is not', () => {
  for (const role of RAIDER_ROLES) for (const side of buildersFor(role)) assert.ok(isKitPlan(planOf(role, side)), role);
  for (const role of ['leech', 'jelly', 'carrier', 'turret', 'vent']) assert.equal(isKitPlan(planShip(createRng(1), role)), false, role);
  const plan = planOf('gunboat', 'compact', 2);
  const { plan: taken, palette } = capture(plan, paletteOf(1, 'compact', 'gunboat'), 1);
  assert.equal(specOf(taken).captured, 'back');
  assert.equal(raiderLook(taken, palette, 'gunboat').paints.lamp.getHex(), BLOOM_PAINT.lamp, 'its light the Bloom’s');
  const ally = shipOf(planOf('dart', 'compact'), wornPalette(createRng(1), 'compact', true));
  assert.ok(ally.userData.kit, 'a wing you call flies the same ship, in your colours');
});
