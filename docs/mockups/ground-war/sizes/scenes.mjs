// The seven kinds in one line on the battlefield, seen from 150 up and 250 off and from 60 up, and a loose group of both armies: the same moment
// whichever page of pages.mjs it is filmed on. What fights there goes on fighting; only near the group are its vehicles left out of the picture.
import { eye, groundWar, park, sim, sw, v } from '../../../../scripts/film/kit.js';
import { placeSheet } from '../../../../src/sim/walls.js';

export const KINDS = ['flaktank', 'tank', 'rack', 'siegegun', 'shield', 'greatrockets', 'arcgun'];
export const APART = 46; // units between two in the line
const BEEN = 50, CLEAR = 330; // s the battle has gone on; how near to the middle of the picture none of its own vehicles are left
let mine = [], field, mid;
/** One of `kind` of army `a`, its middle over (x, z), turned to `yaw`, `out` packed (0) to standing as it fires (1). It belongs to no squad: nobody drives it. */
function made(a, kind, x, z, yaw, out = 0) {
  const army = sim.groundFight.armies[a], { driven } = army, was = army.kinds;
  army.kinds = [kind];
  const [one] = driven.place(0, () => 3), { ship, wall } = one, s = globalThis.vehicleSizes?.[army.side][kind] ?? 1;
  army.kinds = was;
  driven.list.pop();
  Object.assign(one, { army: a, yaw });
  Object.assign(ship.ai, { out, charge: kind === 'rack' ? 1 : out }); // (a rack's rockets stand in it by its charge)
  ship.flight.position.set(x, sim.terrain.surfaceAt(x, z) + one.high, z);
  ship.flight.quaternion.setFromAxisAngle(v(0, 1, 0), yaw);
  if (wall) for (const k of ['half', 'high', 'ahead']) wall.sheet[k] *= s;
  return { one, at: ship.flight.position.clone(), turned: ship.flight.quaternion.clone(), out };
}
/** All of mine as I stood them, whole, whatever came down on them. */
function stand() {
  for (const { one: { ship, wall, high, yaw }, at, turned, out } of mine) {
    ship.flight.position.copy(at); ship.flight.quaternion.copy(turned); ship.flight.velocity.set(0, 0, 0);
    ship.dmg.hull = ship.dmg.hullMax; ship.stun = 0;
    if (wall && out) { wall.up = true; wall.strain = 0; placeSheet(wall.sheet, at.x, at.y - high, at.z, yaw); }
  }
  park(v(mid.x, 900, mid.z));
}
/** The battle, `seconds` old, with nobody of it left within 330 of `mid`, for mine. */
function war(at) {
  globalThis.vehicleStands = null;
  groundWar('push', { n: 8 });
  sim.invincible = true;
  field = sim.groundFight.field;
  for (let t = 0; t < BEEN; t += 1 / 60) { park(v(0, 900, 0)); sw.advance(1 / 60); }
  mid = over(...at);
  for (const { driven: { list } } of sim.groundFight.armies) for (let i = list.length - 1; i >= 0; i--) if (list[i].ship.flight.position.distanceTo(mid) < CLEAR) { list[i].ship.flight.position.y -= 400; if (list[i].wall) list[i].wall.up = false; list.splice(i, 1); }
}
/** Mine there, and the air with what has happened since. */
function settle(who) {
  mine = who;
  globalThis.vehicleStands = mine.map(({ one }) => one);
  const { groundFight: g } = sim, was = g.sideOf, sides = new Map(mine.map(({ one }) => [one.ship.id, g.armies[one.army].side]));
  g.sideOf = (id) => sides.get(id) ?? was(id); // (a wall's colour)
  for (let t = 0; t < 1.5; t += 1 / 60) { stand(); sw.advance(1 / 60); }
}
/** The place `u` along the strip and `w` across it. */
const over = (u, w) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z), z); };

const LINE = [150, 0], MEET = [450, 0]; // half way between two places

/** The line of army `a`, from `up` over it and `off` before it, seen across the way they face. */
const line = (a, up, off, fov) => ({
  words: '', seconds: 1, fov, rigid: true,
  set() {
    war(LINE);
    const across = over(LINE[0] + 1, LINE[1]).sub(mid).setY(0).normalize(), to = v(-across.z, 0, across.x); // the line runs along the strip; `to`: toward the eye
    const yaw = Math.atan2(-(across.x * 0.6 + to.x), -(across.z * 0.6 + to.z)) + Math.PI; // three quarters away from you, as they lie before one who flies with them
    settle(KINDS.map((kind, i) => { const d = (i - 3) * APART; return made(a, kind, mid.x + across.x * d, mid.z + across.z * d, yaw); }));
    eye.set(mid.x + to.x * off, mid.y + up, mid.z + to.z * off);
  },
  fly: stand, eye: () => eye, at: () => mid,
});

/** Who stands where in the group: army, kind, along the strip and across it, and how far it is turned off its way. */
const GROUP = [
  [0, 'shield', -52, -8, 0.05, 1], [0, 'tank', -92, 4, 0.2], [0, 'tank', -70, -52, -0.15], [0, 'flaktank', -112, -40, 0.5], [0, 'siegegun', -138, 22, 0.1], [0, 'rack', -128, 66, -0.1], [0, 'tank', -58, 44, 0.3], [0, 'greatrockets', -178, -14, 0.12], [0, 'arcgun', -86, 92, -0.35],
  [1, 'arcgun', 48, 12, -0.1], [1, 'tank', 66, -34, 0.25], [1, 'flaktank', 92, 34, -0.4], [1, 'tank', 84, 74, -0.2], [1, 'rack', 128, -44, 0.15], [1, 'siegegun', 140, 14, -0.1], [1, 'tank', 104, -78, 0.1], [1, 'greatrockets', 172, 52, -0.2],
];
const group = (up, off, fov, turn, who = GROUP) => ({
  words: '', seconds: 1, fov, rigid: true,
  set() {
    war(MEET);
    const along = over(MEET[0] + 1, MEET[1]).sub(mid).setY(0).normalize(), ahead = Math.atan2(-along.x, -along.z);
    settle(who.map(([a, kind, u, w, askew, out]) => { const p = over(MEET[0] + u * 0.8, MEET[1] + w); return made(a, kind, p.x, p.z, ahead + (a ? Math.PI : 0) + askew, out); }));
    const to = ahead + Math.PI + turn;
    eye.set(mid.x - Math.sin(to) * off, mid.y + up, mid.z - Math.cos(to) * off);
  },
  fly: stand, eye: () => eye, at: () => mid,
});

export const SCENES = {
  one: line(0, 150, 250, 37), onelow: line(0, 60, 150, 64), two: line(1, 150, 250, 37), twolow: line(1, 60, 150, 64),
  battle: group(150, 250, 50, 1.1),
};

/** `scene` with the vehicles in the colours `worn` (colours.js), on `biome`'s ground. */
const coloured = (scene, worn, biome) => ({ ...scene, set() {
  Object.assign(globalThis, { vehicleColours: worn, vehicleBiome: biome });
  const { compact, hegemony } = globalThis.vehicleNavy, was = [compact.getHex(), hegemony.getHex()];
  if (worn === 'noshots') for (const c of [compact, hegemony]) c.set(0x808080);
  scene.set();
  compact.set(was[0]); hegemony.set(was[1]);
} });
/** Both armies' vehicles among each other, near together. */
const MIXED = [
  [0, 'tank', -60, -30, 0.2], [1, 'tank', -38, -4, -0.3], [0, 'flaktank', -50, 34, 0.9], [1, 'flaktank', -14, -40, 0.4], [0, 'rack', -8, 28, -0.2], [1, 'rack', 22, 2, 0.5], [1, 'siegegun', 12, 62, -0.6], [0, 'siegegun', 28, -36, 0.3],
  [0, 'greatrockets', 60, 40, 1.2], [1, 'greatrockets', 74, -20, 0.4], [1, 'tank', 48, 84, 0.8], [0, 'tank', 100, 10, -1.0], [0, 'arcgun', -90, 12, 0.6], [1, 'arcgun', -84, 74, -0.2],
];
for (const worn of ['0', '1', '2', '3']) {
  SCENES[`battle${worn}`] = coloured(SCENES.battle, worn);
  SCENES[`far${worn}`] = coloured(group(190, 420, 70, 1.1), worn);
  for (const biome of ['desert', 'rocky', 'forest', 'ice']) SCENES[`mixed${worn}${biome}`] = coloured(group(170, 260, 50, 0.4, MIXED), worn, biome);
  for (const id of ['one', 'two']) SCENES[`${id}${worn}`] = coloured(SCENES[id], worn);
}
for (const less of ['nopools', 'nopaint', 'nolamps', 'noshots', 'nowalls', 'nomasts']) SCENES[less] = coloured(SCENES.battle, less);
