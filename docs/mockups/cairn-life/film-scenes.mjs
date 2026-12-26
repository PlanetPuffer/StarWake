// The round's film, for the shared film tool, over the page of this round:
//   node docs/mockups/cairn-life/open.mjs && npm run film -- docs/mockups/cairn-life/film-scenes.mjs <out> --html dist/cairn-life.html [--stills]
import { v } from '../../../scripts/film/kit.js';

const POSTS = [['west', 4], ['north', 2], ['east', 3], ['south', 4]], CITY = { level: 5, posts: POSTS }, ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const lerp = (a, b, t) => v(...a.map((q, i) => q + (b[i] - q) * t));
let ship = null;
/** A scene: `what` stood, from `time` on; `way(t)` your ship's place at `t` seconds, if it flies. */
const scene = ({ words, seconds, what = CITY, time = 0, evening = 0, near = null, way = null, id = 'wayfarer', eye, at, fov = 56, then = null }) => ({
  words, seconds, rigid: true, fov,
  set() { life.stage(what); this.fly(0); starwake.gfx.scene.traverse(life.shutters); life.shade(near); },
  fly(u) {
    const t = u * seconds; ship = null; then?.(t);
    if (way) { const p = way(t), q = way(t + 0.1), r = way(t + 0.5), d = q.clone().sub(p).normalize(), e = way(t + 0.6).sub(r).normalize(), was = way(t - 1.3); ship = { p, d }; const bend = d.x * e.z - d.z * e.x; ship.pose = { id, at: p.toArray(), was: was.toArray(), yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y), roll: Math.max(-0.7, Math.min(0.7, -bend * 2.4)) }; }
    life.tick(time + t, { ships: ship ? [ship.pose] : [], evening });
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
  const inward = route([[-560, 372, 1420], [-330, 346, 1130], [-130, 312, 900], [60, 252, 700], [250, 214, 560], [420, 240, 380], [560, 270, 120]], 130), birds = route([[-420, 214, 640], [-250, 196, 560], [-110, 180, 486], [30, 186, 520], [190, 215, 640]], 90), low = route([[330, 236, -190], [268, 224, -120], [246, 221, -20], [236, 222, 80], [170, 226, 160], [70, 232, 176], [-60, 236, 184], [-170, 238, 140], [-250, 246, 30]], 80);
  return {
    arrive: scene({ words: 'Flying in, past the port', seconds: 8.6, time: 20, way: inward, eye: chase(17, 5), at: beyond(60, -6), fov: 66 }),
    portb: scene({ words: 'The new port: a harbour in the rock, and piers', seconds: 7.4, time: 30, near: [[80, 190, 460], 280], eye: (t) => lerp([-60, 212, 640], [190, 196, 690], ease(t / 7.4)), at: (t) => lerp([100, 172, 440], [84, 172, 440], t / 7.4), fov: 52 }),
    porta: scene({ words: 'The port, A: piers over the drop', seconds: 7.4, what: { ...CITY, way: 'A' }, time: 30, near: [[80, 190, 460], 280], eye: (t) => lerp([360, 270, 600], [60, 262, 760], ease(t / 7.4)), at: () => v(76, 190, 455), fov: 52 }),
    birds: scene({ words: 'The lift, the falls, and birds that scatter', seconds: 6.6, time: 52, near: [[-110, 150, 400], 200], way: birds, eye: chase(15, 4), at: beyond(50, -5), fov: 62 }),
    outpost: scene({ words: 'An outpost and its small planes', seconds: 6.6, time: 43.6, near: [[-222, 252, 1004], 140], eye: (t) => lerp([-150, 286, 1110], [-250, 284, 1120], t / 6.6), at: () => v(-215, 254, 1000), fov: 52 }),
    town: scene({ words: 'Low over the town: shuttles, carts, people', seconds: 7.4, time: 24, near: [[60, 200, 40], 300], way: low, eye: chase(15, 4.5), at: beyond(46, -7), fov: 66 }),
    crew: scene({ words: 'A crew round a parked ship', seconds: 4, time: 8, near: [[-40, 200, 310], 110], eye: (t) => lerp([24, 209, 320], [14, 208, 322], t / 4), at: () => v(4, 199, 305), fov: 48 }),
    tug: scene({ words: 'A tug takes one out', seconds: 4.6, time: 18.6, near: [[-110, 196, 280], 70], eye: (t) => lerp([-104, 207, 296], [-84, 206, 290], t / 4.6), at: (t) => lerp([-124, 191, 287], [-104, 191, 269], t / 4.6), fov: 56 }),
    won: scene({ words: 'After a win: fireworks, and the city on the strip', seconds: 6.6, what: { ...CITY, react: 'won' }, time: 21, evening: 1, eye: (t) => lerp([72, 200, 268], [30, 206, 268], t / 6.6), at: () => v(-100, 210, 266), fov: 72 }),
  };
};
