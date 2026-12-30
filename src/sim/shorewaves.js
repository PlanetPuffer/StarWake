// How the rogues come to the fights on their Breaking Shore (gen/shore.js `comes`): along the row from either end, over the hulls' backs
// or out over the water, and from inside the open hull out at its mouths. Each sets out where you cannot see it, or far off, flies
// its way in at speed, and fights as any of them does once it is near one of you, or is shot at. With one yard left they send
// all they have at once, and those go for whoever of you is over the sea.
import { Quaternion, Vector3 } from 'three';

const FAR = 1100;      // one may set out in plain sight this far from you, no nearer
const NEAR = 480;      // it breaks off its way this near to one of you
const RUSH = 1.75;     // on its way it flies this many times its best speed
const APART = 26;      // two of a group are this far apart
const HOLDS = 14;      // the last wave stays on whoever is over the sea for so long (s), and then fights as the rest do
/** What the last wave is of, a group a way: the heavier from the sector given. */
const LAST = Object.freeze([['dart', 0], ['strafer', 0], ['gunboat', 7]]);

/**
 * The waves in by the ways `comes`. `world`: `{ sim, edge(z) (where the sea begins), hidden(from, to), room() (how many more may fly), packOf(role),
 * ship(role, at, facing, look) (one made there), say(text), rng }`. `coming`: how many are on their way in.
 */
export function createShoreWaves({ sim, edge, hidden, room, packOf, ship, say, rng }, comes, sector) {
  const ways = comes.map(({ from, way }) => {
    const points = way.map((p) => new Vector3(...p)), at = [0];
    points.forEach((p, i) => { if (i) at.push(at[i - 1] + p.distanceTo(points[i - 1])); });
    return { from, points, at, long: at.at(-1) };
  });
  const out = [], _p = new Vector3(), _dir = new Vector3(), _side = new Vector3(), _q = new Quaternion(), AHEAD = new Vector3(0, 0, -1), UP = new Vector3(0, 1, 0);
  let last = null, sent = false;

  /** Where `d` along `way` is, into `p`, and which way it goes there, into `dir`. */
  function on({ points, at }, d, p, dir) {
    let i = 1;
    while (i < at.length - 1 && at[i] < d) i++;
    dir.subVectors(points[i], points[i - 1]).normalize();
    return p.copy(points[i - 1]).addScaledVector(dir, d - at[i - 1]);
  }
  /** Whether nobody sees one set out on `way`. */
  function unseen(way) {
    const you = sim.player.flight.position;
    return way.points[0].distanceTo(you) > FAR || [[0, 0], [0, 1.5], [0, -1.5], [2, 0]].every(([d, side]) => { // the whole group, and as it first moves
      on(way, d * APART, _p, _dir);
      return hidden(you, _p.addScaledVector(_side.crossVectors(_dir, UP).normalize(), side * APART));
    });
  }
  /** Who of you is over the sea: you first, else the nearest to `p` of your wing, or null. */
  function overSea(p) {
    const over = (s) => s.alive && s.flight.position.x > edge(s.flight.position.z);
    if (over(sim.player) && !sim.player.unseen) return sim.player;
    return sim.wing.filter((w) => over(w) && !w.hidden).sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0] ?? null;
  }
  /** A group of `count` `role`s sets out by `way`, side by side along the row and one behind another out of the hull; how many. */
  function setOut(role, count, way, seaward = false) {
    const look = rng.int(0, 0xffffffff), n = Math.min(count, Math.floor(room() - out.length));
    let made = 0;
    for (let k = 0; k < n; k++) {
      const file = way.from === 'hull', side = file ? 0 : (k - (n - 1) / 2) * APART, d = file ? k * APART : 0;
      on(way, d, _p, _dir);
      const s = ship(role, _p.clone().addScaledVector(_side.crossVectors(_dir, UP).normalize(), side), _q.setFromUnitVectors(AHEAD, _dir).clone(), look);
      if (!s) break;
      Object.assign(s, { idle: true, onStrip: { host: null } });
      out.push({ ship: s, way, d, side, seaward, hull: s.dmg.hull + s.dmg.shield, speed: s.params.maxSpeed * RUSH });
      made++;
    }
    return made;
  }
  /** One on its way, `dt` on; whether it still is. */
  function lead(o, dt) {
    const { ship: s, way } = o, f = s.flight;
    if (!s.alive) return false;
    o.d = Math.min(way.long, o.d + o.speed * dt);
    on(way, o.d, f.position, _dir).addScaledVector(_side.crossVectors(_dir, UP).normalize(), o.side);
    f.velocity.copy(_dir).multiplyScalar(o.speed);
    f.quaternion.rotateTowards(_q.setFromUnitVectors(AHEAD, _dir), 2 * dt);
    f.throttle = 1;
    const inside = way.from === 'hull' && o.d < way.long - 40; // (it turns nowhere till it is out at the mouth)
    const met = [sim.player, ...sim.wing].some((t) => t.alive && t.flight.position.distanceTo(f.position) < NEAR);
    if (o.d < way.long && (inside || !(met || s.dmg.hull + s.dmg.shield < o.hull))) return true;
    f.velocity.copy(_dir).multiplyScalar(s.params.maxSpeed);
    Object.assign(s, { idle: false, onStrip: undefined });
    const prey = o.seaward ? overSea(f.position) : null;
    if (prey) Object.assign(s.ai, { quarry: prey, quarryT: HOLDS });
    return false;
  }

  return {
    get coming() { return out.length; },
    /** Whether the last wave has set out. */
    get last() { return sent; },
    /** A group of `count` `role`s sent by one of the ways nobody would see them set out on, never the last again; how many. */
    send(role, count) {
      const open = ways.filter((w) => w !== last && unseen(w));
      if (!open.length) return 0;
      last = rng.pick(open);
      return setOut(role, count, last);
    },
    /** With one yard left, once: a group by each of three ways; how many groups (0: not now). */
    sendLast(left, of) {
      if (sent || left !== 1 || of < 2 || room() - out.length < packOf('dart') + 1) return 0;
      const open = ways.filter(unseen), roles = LAST.filter(([, from]) => sector >= from);
      let groups = 0;
      for (const [role] of roles) {
        if (!open.length) break;
        const [way] = open.splice(rng.int(0, open.length - 1), 1);
        if (setOut(role, packOf(role), way, true)) groups++;
      }
      sent = groups > 0;
      if (sent) say('One yard left. Everything they have is coming, out over the sea.');
      return groups;
    },
    step(dt) {
      for (let i = out.length - 1; i >= 0; i--) if (!lead(out[i], dt)) out.splice(i, 1);
    },
  };
}
