// The airfield at work (the planet fights design, §2): the fighters it has in reserve, sent up its strip one after another. On a
// surface that has one every dart, strafer and grazer comes from it, one off its count each; with none left, or once it is
// destroyed, none comes from anywhere. Shot at, or come within `near` of, it scrambles once: two groups at once, the next two
// turns of the surface's fliers passing empty for them. It never sends a ship more than the surface would have had. Its anti-air guns
// (gen/airfieldplan.js GUNS) are the game's own ground guns (groundguns.js): for you, and at times for one of your wing. They see and fire
// past nothing of its own, hold their fire where one of its fighters is on its way, can be shot off one by one, and go with it.
import { Quaternion, Vector3 } from 'three';
import { onWay } from '../gen/baseberths.js';
import { MIDDLE, RUINED, RUNWAY, SHED, SHEDS, STANDING, STANDS, TANKS, TOWER, DECK, mountsAt, reserveAt, spotAt, waits, wayOff } from '../gen/airfieldplan.js';
import { hullOf, shipHit } from './boss.js';
import { segmentSphereHit } from './collision.js';

export const FIELD_ROLES = Object.freeze(['dart', 'strafer', 'grazer']);
export const AIRFIELD = Object.freeze({ near: 400, groups: 2, first: 3, least: 3 }); // `least`: it scrambles once so many more may fly; `first`: s before anything leaves it, its doors still shut
const SKIN = 0.6;       // what shots meet of it stands this far out of what ships do, so that a shot at it is its to take
const DOOR = Object.freeze({ up: 1.6, holds: 2.4, ajar: 0.55 }); // a shed's door takes so long to go up, before one rolls, and stands so long after; `ajar`: how far up it stands else, till the field is dry
const TURN = 3.2;       // rad/s at most, on its way
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
export const SAID = Object.freeze({
  half: 'Field\'s half empty.', dry: 'That\'s the last of them. Field\'s dry.', gone: (n) => `Strip's gone. ${COUNT[n]} still on it.`,
});

const seated = (boxes, skin = 0) => hullOf({ boxes: boxes.map(([x, y, z, hx, hy, hz]) => [x - MIDDLE[0], y - MIDDLE[1], z - MIDDLE[2], hx + skin, hy + skin, hz + skin]) });
/** What shots, blasts and beams meet of it, at `sector`. */
export const fieldHull = (sector) => seated([...STANDING, ...mountsAt(sector)], SKIN);
const BERTH = 3;        // its guns see and fire past nothing of it by less than this…
const CLEAR = 13;       // …nor past one of its fighters nearer than this to the shot's way
const SOON = Object.freeze([0, 0.6, 1.2, 1.8]); // …looked for so many seconds on

/** What bursts as it goes, in turn: seconds after, where in its frame and how big. */
const BURSTS = Object.freeze([
  [0, [SHED.mouth - 8, DECK + 8, SHEDS[1]], 2.6], [0.35, [TANKS[0][0], DECK + 6, TANKS[0][1]], 2.2], [0.6, [TANKS[1][0], DECK + 6, TANKS[1][1]], 2.6],
  [0.95, [SHED.mouth - 10, DECK + 8, SHEDS[0]], 3.2], [1.4, [RUNWAY.x, DECK + 3, RUNWAY.foot], 1.8], [1.7, [SHED.mouth - 10, DECK + 9, SHEDS[2]], 3.4],
  [2.2, [TOWER.x, DECK + 24, TOWER.z], 2.4], [2.6, [RUNWAY.x, DECK + 3, 40], 2], [3.1, [SHED.mouth - 14, DECK + 6, SHEDS[1]], 2.6],
].map(Object.freeze));

/**
 * The airfield standing at `site` (gen/airfieldplan.js) as ground target `e`, at `sector` of the difficulty curve. `world`: `{ sim, emit,
 * ship(role, at, q, look) (one of its fighters, made there), room() (how many more may fly), draw() (a fighter's role as this surface's
 * mix has them), say(text), drop(ship) (one lost inside it, or one of its guns), pair(a, b) (two grazers flying together), rng }`; `guns`, its
 * anti-air guns, stood there.
 */
export function createAirfield({ sim, emit, ship, room, draw, packOf, pair, say, drop, rng }, site, e, sector, guns = []) {
  const full = reserveAt(sector), ways = Array.from({ length: SHEDS.length + STANDS.length }, (_, i) => wayOff(site, i)), queue = [], out = [], bursts = [], opening = SHEDS.map(() => 0); // (s each door is held open)
  const _q = new Quaternion(), _turn = new Quaternion(), _axis = new Vector3(), _at = new Vector3(), _by = new Vector3();
  let last = null, turn = 0, wait = AIRFIELD.first, scrambled = false, halved = false, down = -1;
  const body = { id: e.id, role: 'airfield', flight: e.flight, radius: e.radius, hull: seated([...STANDING, ...mountsAt(sector)]) }, cover = { ...body, hull: seated(STANDING, BERTH) };
  const field = {
    e, site, body, full, left: full, guns, ways,
    /** Whether something of it stands between `from` and `to`. */
    hides: (from, to) => shipHit(cover, from, to, 0, 1) !== null,
    /** Whether a shot from `from` to `to` would meet something of it, or go by one of its fighters on their way, now or soon. */
    inWay: (from, to) => field.hides(from, to) || out.some((o) => SOON.some((s) => {
      onWay(o.way, Math.min(o.way.at(-1).t, o.t + s), _by, _axis);
      return segmentSphereHit(from, to, _by, CLEAR) !== null;
    })),
    /** How many stand on the apron (they are of the count), and how far each shed's door is up (0 to 1). */
    standing: Math.min(STANDS.length, full), doors: SHEDS.map(() => DOOR.ajar),
    /** The look of the strafer on each of its stands. */
    looks: STANDS.map(() => rng.int(0, 0xffffffff)),
    /** Once destroyed: seconds since, or -1; and how many of its bursts have come. */
    get down() { return down; },
    get burst() { return down < 0 ? 0 : BURSTS.length - bursts.length; },
    /** How many turns of the surface's fliers pass empty for what a scramble sent. */
    owed: 0,
    /** How many it is still to send up, or are on their way to the air. */
    get coming() { return queue.length + out.length; },
    /** How many it may yet send. */
    get ready() { return e.alive ? field.left - queue.length : 0; },
    /** A group of `count` `role`s sent up, no more than it has and there is room for; how many. Grazers fly in pairs: with only one to send, it is a strafer. */
    send(role, count) {
      const n = Math.max(0, Math.min(count, field.ready, Math.floor(room())));
      const group = { look: rng.int(0, 0xffffffff), ships: [] };
      for (let k = 0; k < n; k++) queue.push({ role: role === 'grazer' && n < 2 ? 'strafer' : role, group });
      return n;
    },
    step,
    /** It is destroyed: what is left goes with it, those already on the strip get away. */
    fell() {
      let lost = field.left;
      for (let i = out.length - 1; i >= 0; i--) if (out[i].t < out[i].way[1].t && out[i].ship.alive) { // still under its roof
        lost++;
        drop(out[i].ship);
        out.splice(i, 1);
      }
      queue.length = 0;
      field.left = field.standing = 0;
      down = 0;
      body.hull = seated([...RUINED, ...mountsAt(sector)]);
      for (const g of guns) if (g.alive) drop(g);
      bursts.push(...BURSTS);
      if (lost > 0) say(SAID.gone(Math.min(lost, full)));
    },
  };

  /** Two groups at once; with no room in the air for the least of them, not yet. */
  function scramble() {
    if (room() < Math.min(AIRFIELD.least, field.ready)) return;
    let sent = 0;
    for (let k = 0; k < AIRFIELD.groups; k++) {
      const role = draw();
      if (!role || !field.send(role, packOf(role))) break;
      sent++;
      field.owed += role === 'grazer' ? 2 : 1; // (a pair stands for two groups of one)
    }
    scrambled = sent > 0;
    if (sent) emit({ type: 'airfieldScramble', id: e.id, pos: e.flight.position.clone() });
  }

  /** The next in the queue sets out: from the apron if a strafer stands there, else from the sheds in turn. */
  function setOut() {
    const { role, group } = queue[0], stood = role === 'strafer' && field.standing > 0, i = stood ? SHEDS.length + field.standing - 1 : turn % SHEDS.length;
    if (last && last.since < waits(last.i, i)) return;
    const way = ways[i];
    if (!stood) opening[i] = DOOR.holds;
    if (!stood && field.doors[i] < 1) return; // once its door is up
    onWay(way, 0, _at, _axis);
    const s = ship(role, _at.clone(), _q.setFromAxisAngle(_axis.set(0, 1, 0), way[0].yaw + Math.PI).clone(), stood ? field.looks[field.standing - 1] : group.look);
    if (!s) return;
    queue.shift();
    const mate = role === 'grazer' && group.ships.find((o) => o.alive);
    if (mate) pair(mate, s);
    group.ships.push(s);
    if (!stood) turn++;
    field.left--;
    field.standing = Math.min(stood ? field.standing - 1 : field.standing, field.left);
    Object.assign(s, { idle: true, onStrip: { host: e } });
    s.flight.velocity.set(0, 0, 0);
    out.push({ ship: s, way, t: 0, i, ran: false });
    last = { i, since: 0 };
    emit({ type: 'airfieldLaunch', id: e.id, ship: s.id, left: field.left, pos: _at.clone() });
    if (field.left === 0) say(SAID.dry);
    else if (!halved && field.left <= full / 2) {
      halved = true;
      say(SAID.half);
    }
  }

  /** `o`'s ship, `dt` further along its way; whether it is still on it. */
  function lead(o, dt) {
    const s = o.ship, f = s.flight, ends = o.way.at(-1).t;
    if (!s.alive) return false;
    o.t = Math.min(ends, o.t + dt);
    const yaw = onWay(o.way, o.t, f.position, f.velocity), flat = Math.hypot(f.velocity.x, f.velocity.z);
    _q.setFromAxisAngle(_axis.set(0, 1, 0), yaw + Math.PI).multiply(_turn.setFromAxisAngle(_axis.set(1, 0, 0), flat > 30 ? Math.atan2(f.velocity.y, flat) : 0));
    f.quaternion.rotateTowards(_q, TURN * dt);
    f.throttle = o.t > o.way[1].t ? 1 : 0.3;
    if (!o.ran && o.t > o.way[2].t) {
      o.ran = true;
      emit({ type: 'airfieldRun', id: s.id, pos: f.position.clone() });
    }
    if (o.t < ends) return true;
    Object.assign(s, { idle: false, onStrip: undefined });
    return false;
  }

  function step(dt) {
    if (down >= 0) {
      down += dt;
      while (bursts.length && bursts[0][0] <= down) {
        const [, p, size] = bursts.shift();
        emit({ type: 'airfieldBurst', id: e.id, pos: spotAt(site.at, ...p), size, last: bursts.length === 0 });
      }
    }
    for (let i = out.length - 1; i >= 0; i--) if (!lead(out[i], dt)) out.splice(i, 1);
    if (!e.alive) return;
    if (last) last.since += dt;
    for (let i = 0; i < opening.length; i++) {
      opening[i] = Math.max(0, opening[i] - dt);
      const to = opening[i] > 0 ? 1 : field.left > 0 ? DOOR.ajar : 0, by = dt / DOOR.up;
      field.doors[i] += Math.max(-by, Math.min(by, to - field.doors[i]));
    }
    if (sim.walker?.mode === 'fight') return; // its count stands still while the great walker fights you
    if (!scrambled && field.left > 0 && (e.dmg.hull < e.dmg.hullMax || (sim.player.alive && sim.player.flight.position.distanceTo(e.flight.position) < AIRFIELD.near))) scramble();
    wait = Math.max(0, wait - dt);
    if (queue.length && wait === 0) setOut();
  }
  for (const g of guns) g.field = field;
  return field;
}
