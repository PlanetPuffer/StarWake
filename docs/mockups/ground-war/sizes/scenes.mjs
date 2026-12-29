// The seven kinds of each navy in one line on the battlefield, seen from 150 up and 250 off and from 60 up; a loose group of both armies, near by and from
// as far as you first see them; and both among each other on four grounds: the same moment whichever build it is filmed on (`--html`). What fights there
// goes on fighting; only near the group are its vehicles left out of the picture.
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
  const [one] = driven.place(0, () => 3), { ship, wall } = one;
  army.kinds = was;
  driven.list.pop();
  if (wall) wall.id = sim.groundFight.places.flatMap((p) => [p.gun, p.bunker]).find((e) => e?.side === army.side)?.id ?? wall.id; // (a wall takes its colour as it is first seen, by an id the battle knows: `settle`)
  Object.assign(one, { army: a, yaw });
  Object.assign(ship.ai, { out, charge: kind === 'rack' ? 1 : out }); // (a rack's rockets stand in it by its charge)
  ship.flight.position.set(x, sim.terrain.surfaceAt(x, z) + one.high, z);
  ship.flight.quaternion.setFromAxisAngle(v(0, 1, 0), yaw);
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
function war(at, biome) {
  mine = [];
  groundWar('push', { n: 8, biome });
  sim.invincible = true;
  field = sim.groundFight.field;
  for (let t = 0; t < BEEN; t += 1 / 60) { park(v(0, 900, 0)); sw.advance(1 / 60); }
  mid = over(...at);
  for (const { driven: { list } } of sim.groundFight.armies) for (let i = list.length - 1; i >= 0; i--) if (list[i].ship.flight.position.distanceTo(mid) < CLEAR) { list[i].ship.flight.position.y -= 400; if (list[i].wall) list[i].wall.up = false; list.splice(i, 1); }
}
/** Mine there, and the air with what has happened since. */
function settle(who) {
  mine = who;
  const { groundFight: g } = sim, was = g.sideOf, sides = new Map(mine.map(({ one }) => [one.ship.id, g.armies[one.army].side]));
  g.sideOf = (id) => sides.get(id) ?? was(id);
  const { step } = sim;
  sim.step = (...of) => { // (its army's as it is drawn, for what is drawn under it, and nobody's as the battle goes on)
    for (const { one } of mine) { const { list } = g.armies[one.army].driven, i = list.indexOf(one); if (i >= 0) list.splice(i, 1); }
    step.apply(sim, of);
    for (const { one } of mine) g.armies[one.army].driven.list.push(one);
  };
  for (let t = 0; t < 1.5; t += 1 / 60) { stand(); sw.advance(1 / 60); for (const { one: { ship, wall } } of mine) if (wall?.up) wall.id = ship.id; }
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
const group = (up, off, fov, turn, who = GROUP, biome) => ({
  words: '', seconds: 1, fov, rigid: true,
  set() {
    war(MEET, biome);
    const along = over(MEET[0] + 1, MEET[1]).sub(mid).setY(0).normalize(), ahead = Math.atan2(-along.x, -along.z);
    settle(who.map(([a, kind, u, w, askew, out]) => { const p = over(MEET[0] + u * 0.8, MEET[1] + w); return made(a, kind, p.x, p.z, ahead + (a ? Math.PI : 0) + askew, out); }));
    const to = ahead + Math.PI + turn;
    eye.set(mid.x - Math.sin(to) * off, mid.y + up, mid.z - Math.cos(to) * off);
  },
  fly: stand, eye: () => eye, at: () => mid,
});

/** Both armies' vehicles among each other, near together. */
const MIXED = [
  [0, 'tank', -60, -30, 0.2], [1, 'tank', -38, -4, -0.3], [0, 'flaktank', -50, 34, 0.9], [1, 'flaktank', -14, -40, 0.4], [0, 'rack', -8, 28, -0.2], [1, 'rack', 22, 2, 0.5], [1, 'siegegun', 12, 62, -0.6], [0, 'siegegun', 28, -36, 0.3],
  [0, 'greatrockets', 60, 40, 1.2], [1, 'greatrockets', 74, -20, 0.4], [1, 'tank', 48, 84, 0.8], [0, 'tank', 100, 10, -1.0], [0, 'arcgun', -90, 12, 0.6], [1, 'arcgun', -84, 74, -0.2],
];
export const SCENES = {
  one: line(0, 150, 250, 37), onelow: line(0, 60, 150, 64), two: line(1, 150, 250, 37), twolow: line(1, 60, 150, 64),
  battle: group(150, 250, 50, 1.1), far: group(190, 420, 70, 1.1),
  ...Object.fromEntries(['desert', 'rocky', 'forest', 'ice'].flatMap((biome) => [[`mixed-${biome}`, group(170, 260, 50, 0.4, MIXED, biome)], [`mixedfar-${biome}`, group(190, 460, 60, 0.4, MIXED, biome)]])),
};
