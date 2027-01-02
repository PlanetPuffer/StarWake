// The radar's model: which things show on the HUD's flat disc, where, and as what. The disc is your ship's own
// plane, forward up and turning as you turn; each blip is a thing's offset taken into your ship's frame and laid
// flat, the rim at RADAR_RANGE. A ship wears its side's mark (see sidemarks.js: your side the ally's dot), the boss,
// its parts and ground targets their flame (`palette.glow`), a missile the missile flame, a drop its kind's pickup
// colour, and a missile homing on you the HUD's danger red; a generator powering a shield dome wears the dome's colour,
// and a faint line in it runs from each live one to its dome (see radarLinks). Pure: the drawing is ui/radar.js.
import { Quaternion, Vector3 } from 'three';
import { MISSILE_FLAME } from '../render/ordnance.js';
import { PICKUP_COLORS } from '../render/pickups.js';
import { ALLY_COLOR, violetPalette } from '../gen/palettes.js';
import { friendAt } from './taken.js';
import { DOME_COLOR } from '../render/domes.js';
import { bodily, riding, swarming } from '../sim/boss.js';
import { leftAtTower } from '../sim/basefight.js';
import { comesDown } from '../sim/basepods.js';
import { goneDark } from '../sim/ghostfight.js';
import { arriving } from '../sim/hyperspace.js';
import { drifting } from '../sim/rescue.js';
import { halfWidth, shows } from '../sim/spaceevents.js';
import { SIDE_MARKS, markOf } from './sidemarks.js';

/** The rim's distance: the edge arrows' range, and the furthest any enemy acts from (a hive's reach). */
export const RADAR_RANGE = 800;
/** The most blips drawn: every ship and drop of a full fight, with room for missiles. */
export const RADAR_BLIPS = 48;
/** The most links drawn, generator to dome: a city's domes, with room for relays. */
export const RADAR_LINKS = 16;
const TICK_SLOPE = Math.tan((20 * Math.PI) / 180); // a blip more than 20° off your plane carries a height tick…
const TICK_FLOOR = 25;                              // …once it is this far off it, so a thing beside you can't flicker

const MISSILE_COLOR = MISSILE_FLAME.getHex();
const AFTER_YOU = violetPalette().glow; // your violet self's mark, while it is a light yet (sim/starwakeagain.js)
const DROP_COLORS = Object.fromEntries(Object.entries(PICKUP_COLORS).map(([k, c]) => [k, c.getHex()]));

/**
 * The frame's blip list, filled in place each frame: `x` right and `y` forward on the disc (the rim at 1), its
 * `shape` (a side's: dot, delta, nabla, lozenge, cross; or square, diamond, homing, missile, plus), `ring` (an elite's
 * or an ace's ring round it, or a decoy's), its `color` (a hex number; null for the danger red), its height `tick` (1
 * above, −1 below, 0 none), `pinned` (beyond the range, faded), `hollow` (a hidden thing a scan shows), and `warned` (the one a mate
 * has just warned you of: sim/aid.js; or one left alone at your base's tower: sim/basefight.js).
 */
export function createBlips() {
  return Array.from({ length: RADAR_BLIPS }, () => ({ x: 0, y: 0, shape: 'dot', ring: false, color: null, tick: 0, pinned: false, hollow: false, warned: false }));
}

const _inv = new Quaternion();
const _rel = new Vector3(), _friend = new Vector3();

/**
 * Fill `out` (createBlips') with what the radar shows round `me` (the player's drawn pose: `position`, `quaternion`)
 * and return how many. `incoming` is the HUD's missiles homing on the player and mines hunting them (incomingMissiles' `{ missile }`, the
 * soonest first). Filled by what matters most, so the cap cuts from the least: the boss, a wave's cruiser (a diamond too), missiles homing on you,
 * an intercept's courier (a diamond in its glow, as the boss), every other ship (its side's mark, ringed for a kit; a ground target a square and a boss's free part or ship a dot,
 * in their flame; its riding parts and hidden ones off, unless a scan runs), wingmen (the ally's mark), a distress
 * call's freighter and a defend's station (a square in its ally glow), a thrown decoy (a ring in the ally colour), over your base the outpost its raiders go for (a square in it) and the ground a dropship is told to come down on (a hollow one in theirs), a downed mate's pod (a cross in it), drops, other missiles (no
 * other mines, no flak or eggs). Past the range the boss, the cruiser, the courier, homing missiles, the freighter, the station, the outpost, that ground and the pods stay, faded and held in at the rim;
 * everything else drops off. Last, the friends Communion shows you, whom nobody sees (`taken`, see taken.js). Nothing while the player is destroyed.
 */
export function radarBlips(sim, me, incoming, out, taken = null) {
  if (!sim.player.alive) return 0;
  _inv.copy(me.quaternion).invert();
  let n = 0;
  /**
   * Add a blip at world point `at`; past the range, only when `pin`, then faded and held in at the rim (a thing far
   * overhead stays near the centre rather than swinging round the rim). False once the list is full.
   */
  const add = (at, shape, color, pin, hollow = false, ring = false, warned = false) => {
    if (n >= out.length) return false;
    _rel.copy(at).sub(me.position);
    const far = _rel.length() > RADAR_RANGE;
    if (far && !pin) return true;
    _rel.applyQuaternion(_inv);
    const x = _rel.x, y = -_rel.z, h = _rel.y, flat = Math.hypot(x, y);
    const b = out[n++];
    const k = 1 / Math.max(RADAR_RANGE, flat); // where it lies on your plane, held in at the rim
    b.x = x * k; b.y = y * k;
    b.shape = shape; b.ring = ring; b.color = color; b.pinned = far; b.hollow = hollow; b.warned = warned;
    b.tick = Math.abs(h) > TICK_FLOOR && Math.abs(h) > flat * TICK_SLOPE ? Math.sign(h) : 0;
    return true;
  };

  if (sim.snow) { // jammed: the one that does it, and the missiles on you
    const { shape, color } = markOf(sim.snow, sim);
    add(sim.snow.flight.position, shape, color, true, false, true);
    for (const { missile } of incoming) if (!add(missile.pos, 'homing', null, true)) break;
    return n;
  }
  const scanning = sim.scan > 0;
  const boss = sim.boss?.alive && (bodily(sim.boss) || swarming(sim)) && (!sim.boss.hidden || (scanning && !goneDark(sim.boss))) ? sim.boss : null; // in several ships, they are its marks; a Swarm's is the middle of its drones
  if (boss && !add(boss.flight.position, 'diamond', boss.palette.glow, true, boss.hidden)) return n;
  const cruiser = sim.waveCruiser?.alive && !arriving(sim.waveCruiser) ? sim.waveCruiser : null; // the one that leads the wave, no enemy of the list
  if (cruiser && !add(cruiser.flight.position, 'diamond', cruiser.palette.glow, true)) return n;
  const courier = sim.courier?.alive ? sim.courier : null;
  if (courier && !add(courier.flight.position, 'diamond', courier.palette.glow, true)) return n;
  for (const { missile } of incoming) if (!add(missile.pos, 'homing', null, true)) return n;
  if (sim.starwake?.road.again.hunting && !add(sim.starwake.road.again.position, 'dot', AFTER_YOU, true)) return n; // your violet self, a light yet
  if (sim.baseFight?.packs) for (const k of sim.baseFight.landings) if (comesDown(k) && !add(k.at, 'square', SIDE_MARKS[sim.baseFight.by].color, true, true)) return n; // where one of its pods will come down
  for (const e of sim.enemies) {
    if (!e.alive || e.ofPost || riding(e) || e.role === 'walkerknee' || e.role === 'walkergun' || e.role === 'divergun' || e.role === 'fortfan' || e.role === 'fortgun' || e === sim.boss || e === courier || (e.hidden && !scanning)) continue;
    if (e.falseOf) { // marked as the Ghost it is the image of
      if (!add(e.flight.position, 'diamond', e.palette.glow, true)) return n;
      continue;
    }
    const mark = markOf(e, sim);
    const left = leftAtTower(e, sim.time);
    const own = mark === null; // the boss's part or ship, or a ground target: in its flame (a dome's generator in the dome's colour)
    const shape = e.grounded ? 'square' : own ? 'dot' : mark.shape;
    if (!add(e.flight.position, shape, own ? (powers(sim, e) ? DOME_COLOR : e.palette.glow) : e.violet ? e.palette.glow : mark.color, false, e.hidden, (!own && Boolean(e.kit)) || left, left || e === sim.aid?.warned?.ship)) return n;
  }
  for (const w of sim.wing) {
    if (!w.alive || w.hidden) continue;
    const { shape, color } = markOf(w, sim);
    if (!add(w.flight.position, shape, color, false)) return n;
  }
  for (const f of sim.freighters) if (f.alive && !add(f.flight.position, 'square', f.palette.glow, true)) return n;
  if (sim.station?.alive && !add(sim.station.flight.position, 'square', sim.station.palette.glow, true)) return n; // a defend's, as a freighter
  if (sim.decoy?.alive && !add(sim.decoy.flight.position, 'dot', ALLY_COLOR, false, false, true)) return n;
  if (sim.baseFight) for (const { at, what } of sim.baseFight.posts.marks) if (!add(at, 'square', what === 'post' ? ALLY_COLOR : SIDE_MARKS[sim.baseFight.by].color, true, what === 'landing')) return n;
  const sat = sim.baseFight?.sat; // your satellite over it: a ring, green to amber as it is hurt; and the berth you may dock at
  if (sat?.whole && !sat.far && !add(sat.body.flight.position, 'dot', satColor(sat.dmg), true, false, true)) return n;
  if (sat?.offers && !add(sat.offers.flight.position, 'square', ALLY_COLOR, true)) return n;
  const marked = sim.baseFight?.above?.mark; // what their cruiser's next shot is for, while its marker is out: it pulses in a ring, as one left at the tower does
  if (marked && !marked.sat && sim.baseFight.above.lost === null && !add(marked.pos, 'square', SIDE_MARKS[sim.baseFight.by].color, true, false, true, true)) return n;
  for (const p of sim.pods) if (drifting(p) && !add(p.pos, 'plus', ALLY_COLOR, true)) return n;
  for (const p of sim.pickups) if (p.alive && !add(p.pos, 'plus', DROP_COLORS[p.kind], false)) return n;
  sim.ordnance.forEachActive((o) => {
    if (o.kind === 'missile' && !isIncoming(incoming, o)) add(o.pos, 'missile', MISSILE_COLOR, false);
  });
  for (let i = 0; i < (taken?.friends ?? 0); i++) add(friendAt(i, sim.starwake.road.communion.v, _friend).add(me.position), 'dot', ALLY_COLOR, false);
  return n;
}

const HURT = '#ffb454'; // your satellite with less than half of it left
const satColor = ({ hull, hullMax, shield, shieldMax }) => (hull + shield >= 0.5 * (hullMax + shieldMax) ? ALLY_COLOR : HURT);

/** Whether ship `e` is a generator (or a relay) powering one of `sim`'s domes. */
function powers(sim, e) {
  if (e.role !== 'generator' || !sim.domes) return false;
  for (const d of sim.domes) for (const s of d.sources) if (s.id === e.id) return true;
  return false;
}

/** The links' list, filled in place each frame: each `{ x1, y1, x2, y2 }` on the disc as the blips' (rim at 1), unclamped. */
export function createLinks() {
  return Array.from({ length: RADAR_LINKS }, () => ({ x1: 0, y1: 0, x2: 0, y2: 0 }));
}

/**
 * Fill `out` (createLinks') with a link from each live source (a generator, a relay) to the centre of the dome it
 * powers, round `me` as radarBlips lays the blips, and return how many: none while the player is destroyed, none from
 * a source that is gone. The drawing clips them at the rim.
 */
export function radarLinks(sim, me, out) {
  if (!sim.player.alive || !sim.domes || sim.snow) return 0;
  _inv.copy(me.quaternion).invert();
  let n = 0;
  for (const d of sim.domes) {
    for (const s of d.sources) {
      if (s.lost || !s.from || n >= out.length) continue;
      const l = out[n++];
      _rel.copy(s.from).sub(me.position).applyQuaternion(_inv);
      l.x1 = _rel.x / RADAR_RANGE; l.y1 = -_rel.z / RADAR_RANGE;
      _rel.copy(d.center).sub(me.position).applyQuaternion(_inv);
      l.x2 = _rel.x / RADAR_RANGE; l.y2 = -_rel.z / RADAR_RANGE;
    }
  }
  return n;
}

/**
 * A place in the sector on the disc, filled in place by radarPlace: a band from (`x1`, `y1`) to (`x2`, `y2`), `half1` and
 * `half2` its half-width at each (the rim at 1), the `kind` of event it is, `lit` once it is there.
 */
export const createPlace = () => ({ x1: 0, y1: 0, x2: 0, y2: 0, half1: 0, half2: 0, kind: null, lit: false });

/** `out` (createPlace's) filled with where the sector's space event (sim/spaceevents.js) lies round `me`, at its true size; null with none to show. */
export function radarPlace(sim, me, out) {
  const e = sim.space;
  if (!shows(e) || !sim.player.alive || sim.snow) return null;
  _inv.copy(me.quaternion).invert();
  _rel.copy(e.from).sub(me.position).applyQuaternion(_inv);
  out.x1 = _rel.x / RADAR_RANGE; out.y1 = -_rel.z / RADAR_RANGE;
  _rel.copy(e.from).addScaledVector(e.dir, e.length).sub(me.position).applyQuaternion(_inv);
  out.x2 = _rel.x / RADAR_RANGE; out.y2 = -_rel.z / RADAR_RANGE;
  out.half1 = halfWidth(e, 0) / RADAR_RANGE;
  out.half2 = halfWidth(e, 1) / RADAR_RANGE;
  out.kind = e.kind;
  out.lit = e.phase === 'on';
  return out;
}

/** Where the line between two armies on the ground lies on the disc, filled in place by radarFront: from (`x1`, `y1`) to (`x2`, `y2`) (the rim at 1). */
const ACROSS = 2 * RADAR_RANGE; // so far to either side: across the whole dial, whose rim cuts it off (as wide as the strip it is lost under the vehicles)
export const createFront = () => ({ x1: 0, y1: 0, x2: 0, y2: 0 });

/** `out` (createFront's) filled with the line across the strip of a battle on the ground (sim/groundwar.js `front`) round `me`; null where there is none, or no more. */
export function radarFront(sim, me, out) {
  const g = sim.groundFight;
  if (!g?.places || g.ended || !sim.player.alive || sim.snow) return null;
  const { at } = g.field, u = g.front;
  _inv.copy(me.quaternion).invert();
  _rel.set(at.x(u, -ACROSS), me.position.y, at.z(u, -ACROSS)).sub(me.position).applyQuaternion(_inv);
  out.x1 = _rel.x / RADAR_RANGE; out.y1 = -_rel.z / RADAR_RANGE;
  _rel.set(at.x(u, ACROSS), me.position.y, at.z(u, ACROSS)).sub(me.position).applyQuaternion(_inv);
  out.x2 = _rel.x / RADAR_RANGE; out.y2 = -_rel.z / RADAR_RANGE;
  return out;
}

function isIncoming(incoming, o) {
  for (const i of incoming) if (i.missile === o) return true;
  return false;
}
