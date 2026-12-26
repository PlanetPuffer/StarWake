import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RADAR_RANGE, RADAR_BLIPS, createBlips, createLinks, radarBlips, radarLinks } from '../src/ui/radarmodel.js';
import { DOME_COLOR } from '../src/render/domes.js';
import { MISSILE_FLAME } from '../src/render/ordnance.js';
import { PICKUP_COLORS } from '../src/render/pickups.js';
import { createSim } from '../src/sim/world.js';
import { ALLY_COLOR } from '../src/gen/palettes.js';
import { incomingMissiles } from '../src/ui/hud.js';
import { SIDE_MARKS } from '../src/ui/sidemarks.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

/** A rogue's ship of the field at (x, y, z) with flame `glow`, and whatever else `over` says. */
const ship = (x, y, z, over = {}) => ({
  alive: true, hidden: false, mount: null, grounded: false, kit: null, side: 'rogue', palette: { glow: 0x123456 },
  flight: { position: new Vector3(x, y, z) }, ...over,
});
const missile = (x, y, z, over = {}) => ({ active: true, kind: 'missile', owner: 'player', target: null, pos: new Vector3(x, y, z), ...over });
const pickup = (kind, x, y, z) => ({ alive: true, kind, pos: new Vector3(x, y, z) });

/** A sim-shaped field: its enemies, boss, drops and ordnance (active or not, as given). */
function field({ enemies = [], wing = [], boss = null, pickups = [], ordnance = [], scan = 0, alive = true, side = null } = {}) {
  return {
    player: { alive, side }, enemies, wing, freighters: [], pods: [], boss, pickups, scan,
    ordnance: { forEachActive: (fn) => ordnance.filter((o) => o.active).forEach(fn) },
  };
}

const level = { position: new Vector3(), quaternion: new Quaternion() }; // at the origin, nose along −z
const blips = (sim, me = level, homing = []) => {
  const out = createBlips();
  return out.slice(0, radarBlips(sim, me, homing, out));
};

test('the disc: ahead is up, right is right, linear to the rim at the range', () => {
  const [ahead, right, behind] = blips(field({ enemies: [ship(0, 0, -400), ship(200, 0, 0), ship(0, 0, RADAR_RANGE)] }));
  near(ahead.x, 0); near(ahead.y, 0.5);
  near(right.x, 0.25); near(right.y, 0);
  near(behind.x, 0); near(behind.y, -1);
  assert.equal(RADAR_RANGE, 800);
});

test('the disc turns with the ship: yawed a quarter left, a thing ahead in the world sits to the right', () => {
  const me = { position: new Vector3(100, 50, 0), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2) };
  const [b] = blips(field({ enemies: [ship(100, 50, -400)] }), me);
  near(b.x, 0.5); near(b.y, 0, 1e-9);
});

test('rolled on its side, a thing above in the world lies flat off the wing, not on the disc’s centre', () => {
  const me = { position: new Vector3(), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2) };
  const [b] = blips(field({ enemies: [ship(0, 400, 0)] }), me);
  near(b.x, -0.5); near(b.y, 0, 1e-9);
  assert.equal(b.tick, 0);
});

test('pitched nose up a quarter, a thing above in the world is ahead, and a thing ahead in the world is below you', () => {
  const me = { position: new Vector3(), quaternion: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2) };
  const [above, ahead] = blips(field({ enemies: [ship(0, 400, 0), ship(0, 0, -400)] }), me);
  near(above.x, 0); near(above.y, 0.5);
  assert.equal(above.tick, 0);
  near(ahead.x, 0); near(ahead.y, 0, 1e-9);
  assert.equal(ahead.tick, -1);
});

test('a ground target with a kit is still a square', () => {
  assert.equal(blips(field({ enemies: [ship(0, 0, -100, { grounded: true, kit: {} })] }))[0].shape, 'square');
});

test('each kind of ship: its side’s mark, ringed for a kit; a square in its flame on the ground, a diamond in its flame for the boss', () => {
  const boss = ship(0, 0, -300, { palette: { glow: 0xffe6a0 } });
  const sim = field({
    boss,
    enemies: [
      boss,
      ship(10, 0, 0, { palette: { glow: 0xff3a3a } }),
      ship(20, 0, 0, { kit: {} }),
      ship(30, 0, 0, { kit: {}, ace: 'VOSS' }),
      ship(40, 0, 0, { grounded: true }),
    ],
  });
  const got = blips(sim).map((b) => [b.shape, b.color, b.ring]);
  const { shape, color } = SIDE_MARKS.rogue;
  assert.deepEqual(got, [['diamond', 0xffe6a0, false], [shape, color, false], [shape, color, true], [shape, color, true], ['square', 0x123456, false]]);
});

test('whose it is: each side its own mark, your own side the ally’s dot, whichever side you fly for', () => {
  const sides = ['compact', 'hegemony', 'bloom', 'rogue'];
  const enemies = sides.map((side, i) => ship(i * 10, 0, -100, { side }));
  const marks = (yours) => blips(field({ enemies, side: yours })).map((b) => [b.shape, b.color]);
  const own = (k) => [SIDE_MARKS[k].shape, SIDE_MARKS[k].color];
  assert.deepEqual(marks(null), sides.map(own), 'unaligned: every side its own');
  assert.deepEqual(marks('compact'), ['ally', 'hegemony', 'bloom', 'rogue'].map(own));
  assert.deepEqual(marks('hegemony'), ['compact', 'ally', 'bloom', 'rogue'].map(own));
  assert.deepEqual(own('ally'), ['dot', ALLY_COLOR]);
});

test('a boss’s part flying free, or one of a split boss’s ships, is a dot in the boss’s flame', () => {
  const boss = ship(0, 0, -300, { palette: { glow: 0xffe6a0 } });
  const free = ship(50, 0, -300, { palette: { glow: 0xffe6a0 }, mount: { host: boss, free: true } });
  assert.deepEqual(blips(field({ boss, enemies: [boss, free] })).map((b) => [b.shape, b.color]), [['diamond', 0xffe6a0], ['dot', 0xffe6a0]]);
  boss.split = { bodies: [free] }; // split: its body is out of the fight, its ships are its marks
  assert.deepEqual(blips(field({ boss, enemies: [free] })).map((b) => [b.shape, b.color]), [['dot', 0xffe6a0]]);
});

test('a Swarm is a diamond at the middle of its drones, its command drones dark or lit', () => {
  const boss = ship(0, 0, -300, { palette: { glow: 0xffe6a0 } }), dark = ship(50, 0, -300, { hidden: true, palette: { glow: 0xffe6a0 }, mount: { host: boss, free: true } });
  boss.split = { bodies: [dark] };
  assert.deepEqual(blips({ ...field({ boss, enemies: [dark] }), swarm: { boss } }).map((b) => b.shape), ['diamond']);
  dark.hidden = false;
  assert.deepEqual(blips({ ...field({ boss, enemies: [dark] }), swarm: { boss } }).map((b) => b.shape), ['diamond', 'dot']);
});

test('a boss’s parts, the dead and the hidden stay off; a scan shows the hidden, hollow', () => {
  const host = ship(0, 0, -300);
  const enemies = [host, ship(5, 0, -300, { mount: {} }), ship(50, 0, 0, { alive: false }), ship(60, 0, 0, { hidden: true })];
  assert.deepEqual(blips(field({ boss: host, enemies })).map((b) => b.shape), ['diamond']);
  const scanned = blips(field({ boss: host, enemies, scan: 3 }));
  assert.equal(scanned.length, 2);
  assert.deepEqual([scanned[0].hollow, scanned[1].hollow], [false, true]);
});

test('missiles: one homing on you a red blip (no flame colour: the HUD’s danger red), any other a small dot in the missile flame; no mines, flak or eggs', () => {
  const hunting = missile(0, 0, -100, { owner: 'enemy' });
  const ordnance = [
    hunting, missile(0, 0, -200), missile(0, 0, -50, { active: false }),
    missile(0, 0, -60, { kind: 'mine' }), missile(0, 0, -70, { kind: 'flak' }), missile(0, 0, -80, { kind: 'egg' }),
  ];
  const got = blips(field({ ordnance }), level, [{ missile: hunting }]).map((b) => [b.shape, b.color]);
  assert.deepEqual(got, [['homing', null], ['missile', MISSILE_FLAME.getHex()]]);
});

test('wingmen: a dot in the ally colour; a downed one or one past the range off', () => {
  const wing = [ship(0, 0, -100, { side: null }), ship(0, 0, -150, { side: null, alive: false }), ship(0, 0, -900, { side: null })];
  assert.deepEqual(blips(field({ wing })).map((b) => [b.shape, b.color]), [['dot', ALLY_COLOR]]);
});

test('a real wing reads from the sim: the beacon’s wingmen in the ally colour', () => {
  const sim = createSim({ seed: 5 });
  const me = { position: sim.player.flight.position.clone(), quaternion: sim.player.flight.quaternion.clone() };
  sim.callWing();
  const out = createBlips();
  const n = radarBlips(sim, me, [], out);
  assert.ok(sim.wing.length > 0);
  assert.equal(n, sim.wing.length);
  for (const b of out.slice(0, n)) assert.equal(b.color, ALLY_COLOR);
});

test('the Wingman drone module’s drone is not a wingman: it stays off', () => {
  const sim = createSim({ seed: 5 });
  const me = { position: sim.player.flight.position.clone(), quaternion: sim.player.flight.quaternion.clone() };
  sim.drone.active = true;
  sim.drone.pos.copy(me.position).add(new Vector3(0, 0, -200));
  assert.equal(radarBlips(sim, me, [], createBlips()), 0);
});

test('drops: a + in its kind’s pickup colour, for every kind', () => {
  const pickups = ['hull', 'credits', 'consumable'].map((k, i) => pickup(k, i * 10, 0, -50));
  pickups.push({ ...pickup('hull', 0, 0, 0), alive: false });
  const got = blips(field({ pickups })).map((b) => [b.shape, b.color]);
  assert.deepEqual(got, ['hull', 'credits', 'consumable'].map((k) => ['plus', PICKUP_COLORS[k].getHex()]));
});

test('past the range: the boss and a missile homing on you pin to the rim, faded; everything else drops off', () => {
  const boss = ship(0, 0, 2000);
  const hunting = missile(3000, 0, 0, { owner: 'enemy' });
  const sim = field({ boss, enemies: [boss, ship(0, 0, -900)], pickups: [pickup('hull', 0, 0, -900)], ordnance: [hunting, missile(900, 0, 0)] });
  const got = blips(sim, level, [{ missile: hunting }]);
  assert.deepEqual(got.map((b) => [b.shape, b.pinned]), [['diamond', true], ['homing', true]]);
  near(got[0].x, 0); near(got[0].y, -1);
  near(got[1].x, 1); near(got[1].y, 0);
});

test('in or out is by true distance: a thing within the range on the disc but far above it is off', () => {
  assert.equal(blips(field({ enemies: [ship(0, 790, -200)] })).length, 0);
  assert.equal(blips(field({ enemies: [ship(0, 500, -200)] })).length, 1);
});

test('a pinned thing lies where it is on your plane, held in at the rim: far overhead it stays near the centre, not flung round the rim', () => {
  const at = (x, y, z) => {
    const boss = ship(x, y, z);
    return blips(field({ boss, enemies: [boss] }))[0];
  };
  const over = at(0.001, 2000, 0);
  near(over.x, 0.001 / RADAR_RANGE); near(over.y, 0);
  assert.deepEqual([over.pinned, over.tick], [true, 1]);
  const high = at(300, 2000, 0);
  near(high.x, 300 / RADAR_RANGE);
  assert.equal(high.pinned, true);
  const wide = at(0, 1000, 1200);
  near(wide.x, 0); near(wide.y, -1);
});

test('the height tick: past 20° off your plane and 25 units off it, up or down', () => {
  const tick = (y, z) => blips(field({ enemies: [ship(0, y, z)] }))[0].tick;
  assert.equal(tick(80, -200), 1);   // 21.8°
  assert.equal(tick(-80, -200), -1);
  assert.equal(tick(70, -200), 0);   // 19.3°
  assert.equal(tick(20, -10), 0);    // steep, but only 20 off the plane
  assert.equal(tick(30, -10), 1);
});

test('nothing shows while your ship is destroyed', () => {
  assert.equal(blips(field({ enemies: [ship(0, 0, -100)], alive: false })).length, 0);
});

test('the cap: at most RADAR_BLIPS, filled boss first, then homing missiles, enemy ships, wingmen, drops and other missiles', () => {
  const boss = ship(0, 0, -500);
  const hunting = missile(0, 0, -100, { owner: 'enemy' });
  const crowd = Array.from({ length: RADAR_BLIPS }, (_, i) => ship(i, 0, -10));
  const sim = field({ boss, enemies: [...crowd, boss], pickups: [pickup('hull', 0, 0, -10)], ordnance: [missile(0, 0, -20), hunting] });
  const got = blips(sim, level, [{ missile: hunting }]);
  assert.equal(RADAR_BLIPS, 48);
  assert.equal(got.length, RADAR_BLIPS);
  assert.deepEqual(got.slice(0, 3).map((b) => b.shape), ['diamond', 'homing', 'cross']);
  assert.equal(got.filter((b) => b.shape === 'cross').length, RADAR_BLIPS - 2);

  const few = blips(field({ enemies: [ship(0, 0, -10, { kit: {} })], wing: [ship(0, 0, -30, { side: null })], pickups: [pickup('hull', 0, 0, -10)], ordnance: [missile(0, 0, -20)] }));
  assert.deepEqual(few.map((b) => [b.shape, b.ring]), [['cross', true], ['dot', false], ['plus', false], ['missile', false]]);
});

test('the blips are filled in place: the same objects, frame after frame', () => {
  const out = createBlips();
  assert.equal(out.length, RADAR_BLIPS);
  const first = out[0];
  radarBlips(field({ enemies: [ship(0, 0, -100)] }), level, [], out);
  radarBlips(field({ enemies: [ship(0, 0, -200)] }), level, [], out);
  assert.equal(out[0], first);
  near(out[0].y, 0.25);
});

test('a real sim reads: its player, its enemies, its drops and its ordnance pool', () => {
  const sim = createSim({ seed: 5 });
  const me = { position: sim.player.flight.position.clone(), quaternion: sim.player.flight.quaternion.clone() };
  const e = sim.spawnEnemy('dart', me.position.clone().add(new Vector3(0, 0, -300)));
  const out = createBlips();
  const n = radarBlips(sim, me, [], out);
  assert.equal(n, 1);
  assert.deepEqual([out[0].shape, out[0].color], [SIDE_MARKS.rogue.shape, SIDE_MARKS.rogue.color], 'a rogue’s, the holder of no one’s space');
  near(out[0].y, 300 / RADAR_RANGE, 1e-6);
});

test('the red blip is the HUD’s own incoming missiles: an enemy missile homing on you, and not one homing on another ship', () => {
  const sim = createSim({ seed: 5 });
  const p = sim.player;
  const me = { position: p.flight.position.clone(), quaternion: p.flight.quaternion.clone() };
  const e = sim.spawnEnemy('dart', me.position.clone().add(new Vector3(0, 0, -600)));
  const at = me.position.clone().add(new Vector3(0, 0, -300));
  sim.ordnance.spawn({ kind: 'missile', pos: at, vel: new Vector3(0, 0, 100), life: 6, owner: 'enemy', target: p, targetId: p.id });
  sim.ordnance.spawn({ kind: 'missile', pos: at, vel: new Vector3(0, 0, -100), life: 6, owner: 'player', target: e, targetId: e.id });
  const out = createBlips();
  const n = radarBlips(sim, me, incomingMissiles(sim), out);
  assert.deepEqual(out.slice(0, n).map((b) => b.shape), ['homing', 'cross', 'missile']);
});

test('a thrown decoy shows as a ring in the ally colour, after the ships, and drops off past the range', () => {
  const sim = field({ enemies: [ship(0, 0, -100)] });
  sim.decoy = { alive: true, flight: { position: new Vector3(0, 0, 200) } };
  const out = blips(sim);
  assert.equal(out.length, 2);
  assert.deepEqual([out[1].shape, out[1].ring, out[1].color, out[1].pinned], ['dot', true, ALLY_COLOR, false]);
  near(out[1].y, -0.25);
  sim.decoy.flight.position.set(0, 0, RADAR_RANGE + 100);
  assert.equal(blips(sim).length, 1);
});

test("a dome's generator is a square in the dome's colour, with a faint link to its dome while it lives", () => {
  const gen = ship(0, 0, -400, { id: 7, role: 'generator', grounded: true, palette: { glow: 0x123456 } });
  const other = ship(100, 0, -100, { id: 8, role: 'generator', grounded: true, palette: { glow: 0x123456 } });
  const sim = { ...field({ enemies: [gen, other] }), domes: [{ sources: [{ id: 7, lost: false, from: new Vector3(0, 0, -400) }], lost: false, center: new Vector3(0, 0, -800), radius: 200 }] };
  const out = createBlips();
  const n = radarBlips(sim, level, [], out);
  assert.equal(n, 2);
  assert.equal(out[0].color, DOME_COLOR);
  assert.equal(out[1].color, 0x123456, 'a generator powering no dome wears its own flame');
  const links = createLinks();
  assert.equal(radarLinks(sim, level, links), 1);
  near(links[0].x1, 0); near(links[0].y1, 0.5); near(links[0].x2, 0); near(links[0].y2, 1);
  sim.domes[0].sources[0].lost = true;
  assert.equal(radarLinks(sim, level, links), 0, 'a dead generator still linked');
  assert.equal(radarLinks(field(), level, links), 0, 'a field with no domes');
});

test("each of a dome's relays is a square in its colour, linked to it while it lives", () => {
  const a = ship(0, 0, -400, { id: 7, role: 'generator', grounded: true, palette: { glow: 0x123456 } });
  const b = ship(-200, 0, -600, { id: 9, role: 'generator', grounded: true, palette: { glow: 0x123456 } });
  const sim = { ...field({ enemies: [a, b] }), domes: [{ sources: [{ id: 7, lost: false, from: new Vector3(0, 0, -400) }, { id: 9, lost: false, from: new Vector3(-200, 0, -600) }], lost: false, center: new Vector3(0, 0, -700), radius: 100 }] };
  const out = createBlips();
  radarBlips(sim, level, [], out);
  assert.deepEqual([out[0].color, out[1].color], [DOME_COLOR, DOME_COLOR]);
  const links = createLinks();
  assert.equal(radarLinks(sim, level, links), 2);
  near(links[1].x1, -0.25); near(links[1].y1, 0.75);
  sim.domes[0].sources[0].lost = true;
  assert.equal(radarLinks(sim, level, links), 1, 'a lost relay still linked');
  near(links[0].x1, -0.25);
});
