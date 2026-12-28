// The system your home, Cairn, lies in: the one place it is written down. Read by the sky over the base (render/base/sky.js), by its light
// at each hour (render/base/hours.js) and by the space over it (sim/takeoff.js). Plain numbers and no Three.js, so the sim may read it too.
//
// Cairn goes round a ringed giant and always turns the same face to it: from the base the giant stands still, low in the north, while
// the sun and the stars go by. The hour (core/dayclock.js) is for drawing alone: nothing the sim steps reads it.
const DEG = Math.PI / 180;
const freeze = (o) => { for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v); return Object.freeze(o); };
const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };

export const HOME = freeze({
  /** Its star: `noon`, where it stands highest from the base (+x is where the strip leads, +y up); `pole`, how high the pole its round goes about stands; `slow`, how much slower it goes round at noon, and faster at midnight, than on the whole: that makes the day longer than the night, and leaves every hour's light as it looks. */
  star: { color: 0xffdcb0, noon: { azimuth: -8 * DEG, elevation: 36 * DEG }, pole: 40 * DEG, slow: 0.49 },
  day: 720, // seconds from noon to noon, the sun up for seven minutes of the twelve
  /** The giant from the base, `far` units off in the space over it: the way to it, half its width in radians, how its rings lie (`turn` round the way to it, `flat`, from and to in its own half widths), its colours. */
  giant: { way: unit([-0.16, 0.098, -0.98]), size: 0.075, far: 4500, rings: { turn: 0.347, flat: 4.6, from: 1.36, to: 2.08 }, colors: [0xb8957c, 0x86696c, 0xd6bb9c], ring: 0xcbb3ac },
  /** Cairn itself from space. */
  cairn: { type: 'ocean', colors: [0x2f5f86, 0x75803f, 0xf1e6da], axis: [0.2, 0.97, 0.1] },
});

/** Which way the giant's rings face from the base, a unit way: their nearer side passes below its middle. */
export const RINGS = freeze((() => {
  const { way: [x, , z], way, rings: { turn, flat } } = HOME.giant, l = Math.hypot(x, z), right = [-z / l, 0, x / l];
  const over = [right[1] * way[2] - right[2] * way[1], right[2] * way[0] - right[0] * way[2], right[0] * way[1] - right[1] * way[0]], s = Math.sqrt(1 - 1 / flat ** 2);
  return right.map((v, i) => (v * Math.sin(turn) + over[i] * Math.cos(turn)) * s - way[i] / flat);
})());

/** The hour, 0 to 24 with noon at 12, `seconds` after some midnight. */
export const hourAt = (seconds) => ((((seconds / HOME.day) * 24) % 24) + 24) % 24;

const { noon, pole } = HOME.star, lean = noon.elevation + pole - Math.PI / 2; // how far from the middle of its round to the pole it keeps
const SOUTH = [Math.sin(noon.azimuth), 0, Math.cos(noon.azimuth)], EAST = [SOUTH[2], 0, -SOUTH[0]];
/** The way to the pole the sun and the stars go round, a unit [x, y, z]. */
export const AXIS = Object.freeze([-SOUTH[0] * Math.cos(pole), Math.sin(pole), -SOUTH[2] * Math.cos(pole)]);
const HIGH = [SOUTH[0] * Math.sin(pole), Math.cos(pole), SOUTH[2] * Math.sin(pole)];
/** How far round its circle the sun has gone at `hour`, in radians from where it stands at noon, and the stars with it. */
export function turnAt(hour) {
  const t = ((hour - 12) / 12) * Math.PI;
  return t - HOME.star.slow * Math.sin(t);
}
/** The way to the sun from the base at `hour`, a unit [x, y, z] into `out`: up over where the strip leads, highest over the port, down behind the tower. */
export function sunAt(hour, out = [0, 0, 0]) {
  const a = turnAt(hour), c = Math.cos(lean) * Math.cos(a), s = -Math.cos(lean) * Math.sin(a), k = Math.sin(lean);
  for (let i = 0; i < 3; i++) out[i] = AXIS[i] * k + HIGH[i] * c + EAST[i] * s;
  return out;
}
/** Where a way seen from the base ([x, y, z], +y up) points in the space over Cairn, whose middle lies at `below` from there. */
export function fromBase([x, y, z], below) {
  const [a, b, c] = unit(below.map((v) => -v)), k = 1 / (1 + b); // up there, and the shortest turn that brings +y to it
  return [x * (1 - a * a * k) + y * a - z * a * c * k, y * b - x * a - z * c, z * (1 - c * c * k) + y * c - x * a * c * k];
}

/** The way from the base down to Cairn's middle, in the space over it: as you come out of its clouds, below and before you. */
export const CAIRN_WAY = Object.freeze(unit([-700, -2250, -1300]));
const STAR_FAR = 16000, STAR_NEAR = Math.hypot(6000, 2300, 2600); // how far off the star is drawn there, as wide as at STAR_NEAR: well past the giant, so both planets show the same light
/** A sector's `plan` (scene.js) with the system Cairn lies in for its bodies: Cairn at `below`, `radius` wide, the giant that goes round with it, and the sun where it stands at `hour`. */
export function homePlan(plan, below, radius, hour = 12) {
  const { cairn, giant, star } = HOME, seen = (way, far) => fromBase(way, below).map((v) => v * far);
  const planet = { ...cairn, pos: [...below], radius, rings: null, moon: false, ground: null };
  const ringed = { type: 'gas', pos: seen(giant.way, giant.far), radius: giant.far * Math.sin(giant.size), colors: giant.colors, axis: fromBase(RINGS, below), rings: true, moon: false, ground: null };
  return { ...plan, planets: [planet, ringed], star: { ...plan.star, pos: seen(sunAt(hour), STAR_FAR), radius: (plan.star.radius * STAR_FAR) / STAR_NEAR, color: star.color }, nebula: { colors: [0x1b2a6b, 0x9a5cff], density: 0.5 } };
}
