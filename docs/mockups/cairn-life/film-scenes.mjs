// The round's film, for the shared film tool, over the page of this round:
// The new port, a whole day over Cairn sped up, a stretch of it at its real speed, and the attack on it by night.
//   node docs/mockups/cairn-life/open.mjs && npm run film -- docs/mockups/cairn-life/film-scenes.mjs <out> --html dist/cairn-life.html [--stills]
import { attackBase, chase as onto, engage, eye as camera, f, fight, follow, from, tough, until, v } from '../../../scripts/film/kit.js';

const POSTS = [['west', 4], ['north', 2], ['east', 3], ['south', 4]], CITY = { level: 5, posts: POSTS }, ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const lerp = (a, b, t) => v(...a.map((q, i) => q + (b[i] - q) * t));
let ship = null;
/** A scene: `what` stood, from `time` on; `way(t)` your ship's place at `t` seconds, if it flies. */
const scene = ({ words, seconds, what = CITY, time = 0, hour = 11, clock = null, way = null, id = 'wayfarer', eye, at, fov = 56, then = null }) => ({
  words, seconds, rigid: true, fov,
  set() { life.stage(what); this.fly(0); starwake.gfx.scene.traverse(life.shutters); },
  fly(u) {
    const t = u * seconds; ship = null; then?.(t);
    if (way) { const p = way(t), q = way(t + 0.1), r = way(t + 0.5), d = q.clone().sub(p).normalize(), e = way(t + 0.6).sub(r).normalize(), was = way(t - 1.3); ship = { p, d }; const bend = d.x * e.z - d.z * e.x; ship.pose = { id, at: p.toArray(), was: was.toArray(), yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y), roll: Math.max(-0.7, Math.min(0.7, -bend * 2.4)) }; }
    life.tick(time + t, { ships: ship ? [ship.pose] : [], hour, clock: clock?.(t) ?? null });
  },
  eye: (u) => eye(u * seconds, ship), at: (u) => at(u * seconds, ship),
});
/** A smooth way through points at `speed`; worked out when first flown, as `v` is only there in the page. */
const route = (points, speed) => { let at = null; return (t) => (at ??= laid(points, speed))(t); };
function laid(points, speed) {
  const p = points.map((a) => v(...a)), at = (k) => { const i = Math.min(p.length - 2, Math.max(0, Math.floor(k))), f = k - i, [a, b, c, d] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]]; return b.clone().multiplyScalar(2).add(c.clone().sub(a).multiplyScalar(f)).add(a.clone().multiplyScalar(2).addScaledVector(b, -5).addScaledVector(c, 4).sub(d).multiplyScalar(f * f)).add(b.clone().multiplyScalar(3).sub(a).addScaledVector(c, -3).add(d).multiplyScalar(f ** 3)).multiplyScalar(0.5); };
  const legs = [0]; for (let k = 0, q = at(0); k < (p.length - 1) * 40; k++) { const r = at((k + 1) / 40); legs.push(legs.at(-1) + r.distanceTo(q)); q = r; }
  return (t) => { const d = t * speed; if (d <= 0) return at(0).addScaledVector(at(0.02).sub(at(0)).normalize(), d); let i = 0; while (i < legs.length - 2 && legs[i + 1] < d) i++; return at((i + (d - legs[i]) / (legs[i + 1] - legs[i])) / 40); };
}
const chase = (back, up) => (t, s) => s.p.clone().addScaledVector(s.d, -back).add(v(0, up, 0)), beyond = (far, up = 0) => (t, s) => s.p.clone().addScaledVector(s.d, far).add(v(0, up, 0));
export const SCENES = () => {
  const inward = route([[-560, 372, 1420], [-330, 346, 1130], [-130, 312, 900], [60, 252, 700], [250, 214, 560], [420, 240, 380], [560, 270, 120]], 130);
  const DAY = 720, day = (h) => (h / 24) * DAY, NEW = { level: 5, posts: POSTS };
  /** The attack at `hour`: `set` finds the foe, the rest is a pilot's. */
  const war = (words, seconds, hour, find) => { let foe = null; return { words, seconds,
    set() { life.stage({ level: 5, posts: [], town: false, birds: false }); attackBase(); life.lightTo(hour); foe = find(); tough(foe, 5); camera.copy(f.position).add(v(0, 14, 40)); },
    fly() { life.lightTo(hour); engage(foe); f.position.y = Math.max(f.position.y, 238); },
    eye: () => follow(17, 6), at: () => f.position.clone().lerp(foe.flight.position, 0.45) }; };
  const far = (w) => w.lane.left[w.next] > 200;
  return {
    arrive: scene({ words: 'Flying in, past the new port', seconds: 8.4, what: NEW, time: 20, hour: 11, way: inward, eye: chase(17, 5), at: beyond(60, -6), fov: 66 }),
    port: scene({ words: 'Bays in the rock, piers over the drop, ships on their pads', seconds: 7.4, what: NEW, time: 36, hour: 9.5, eye: (t) => lerp([-70, 238, 720], [250, 222, 740], ease(t / 7.4)), at: (t) => lerp([96, 172, 450], [100, 168, 450], t / 7.4), fov: 54 }),
    day: scene({ words: 'A whole day on Cairn, sped up (12 minutes in the game)', seconds: 15, what: NEW, time: 50, clock: (t) => day(5.4 + 24 * (t / 15)), eye: (t) => lerp([330, 300, 900], [-60, 316, 860], ease(t / 15)), at: () => v(40, 226, 250), fov: 48 }),
    real: scene({ words: 'Sunset at its real speed', seconds: 8, what: NEW, time: 90, clock: (t) => day(16.75) + t, eye: (t) => lerp([300, 300, 330], [276, 292, 350], t / 8), at: () => v(60, 226, 20), fov: 58 }),
    ground: war('An attack by night, under the giant\'s light', 7, 23, () => { until(() => fight.vehicles.filter(far).length >= 3, 260); const foe = fight.vehicles.filter(far).at(-1).ship; from(foe.flight.position, 230, 80, 30); return foe; }),
    air: war('Their fighters by night', 6, 22, () => { let foe; until(() => (foe = fight.fliers.find((e) => e.alive && e.flight.position.y > 240 && Math.hypot(e.flight.position.x, e.flight.position.z) < 700)), 260); onto(foe, 90); return foe; }),
  };
};
