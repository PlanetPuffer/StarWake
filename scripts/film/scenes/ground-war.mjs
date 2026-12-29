// Two armies over a strip of desert (src/sim/groundwar.js) and the war round them (src/render/wararound.js): out of the haze over the front at 150,
// down to 60 along it, among the tanks, you on a column of theirs, a pass with the HUD, and a post that falls and the front that goes on.
// One battle from end to end, every frame of it drawn (what lies burnt out was seen to burn), so its scenes come in this order.
//
//   npm run film -- ground-war <out folder> [--stills]
import { engage, eye, f, groundWar, nose, point, ride, sim, steer, sw, tough, v } from '../kit.js';

const BEFORE = 50; // s they have been at it
export let fight, field, front;
let post, prey, ground = null;
/** Over (u, w) of the strip, `up` over the ground. */
export const over = (u, w, up = 0) => { const x = field.at.x(u, w), z = field.at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
/** Across, where they are at it: the exchange nearest to `v`, or `v`. */
export const hot = (w = 0) => [...fight.exchanges].sort((a, b) => Math.abs(a.across - w) - Math.abs(b.across - w))[0]?.across ?? w;
const middle = () => (fight.armies[0].fore + 1200 - fight.armies[1].fore) / 2;
/** On till `done()` or for `most` seconds, every frame drawn, you high over your own end of it. */
function on(most, done = () => false) {
  for (let t = 0; t < most && !done(); t += 1 / 60) { f.position.copy(over(middle() - 420, 0, 300)); f.velocity.set(0, 0, 0); sw.input.fire = false; sw.advance(1 / 60); }
  front = middle();
}
/** The battle on `biome`, begun if this is the first scene of it (ground-lands.mjs has one on each of three). */
export function war(biome = 'desert') {
  if (!sim?.groundFight?.places || ground !== biome) { groundWar('push', { biome }); ground = biome; prey = null; fight = sim.groundFight; field = fight.field; on(BEFORE); }
  front = middle();
}
/** The way over the strip from (u, w, up) to another, eased at both ends, at `t` of `all` seconds. */
export const along = (a, b, all) => (t) => { const k = t / all; return over(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k).setY(over(front, 0).y + a[2] + (b[2] - a[2]) * k * k * (3 - 2 * k)); };
const theirs = () => fight.armies[1].driven.list.filter((x) => x.ship.alive && x.kind !== 'flaktank').map((x) => x.ship);
/** The seat's camera behind you again, wherever you were put, before the scene begins. */
export function settle() {
  const p = f.position.clone(), way = nose().multiplyScalar(55);
  for (let i = 0; i < 40; i++) { f.position.copy(p); f.velocity.copy(way); sw.advance(1 / 60); }
  f.position.copy(p);
}
/** At the nearest of them ahead of you, and on to the next; up and over when there is none, or the ground is near. */
export function strafe() {
  const ahead = (e) => e.flight.position.clone().sub(f.position).normalize().dot(nose()), p = f.position;
  if (!prey?.alive || ahead(prey) < 0.5 || prey.flight.position.distanceTo(p) < 85) prey = theirs().filter((e) => ahead(e) > 0.75 && e.flight.position.distanceTo(p) > 120).sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0] ?? null;
  if (prey && !worn.has(prey)) { worn.add(prey); tough(prey, 0.25); } // (it has been in the fight a while: a film is short)
  if (prey && p.y - sim.terrain.surfaceAt(p.x, p.z) > 30) { engage(prey); f.throttle = 0.4; return; }
  sw.input.fire = false; f.throttle = 0.4;
  steer(p.clone().addScaledVector(nose().setY(0).normalize(), 100).add(v(0, 25, 0)), 0.12);
}
/** The post's guns and whoever of theirs is at it go at the next hit: a post is taken once it is quiet there, and a film cannot wait for that. */
function gives() {
  const near = theirs().filter((e) => Math.abs(field.at.u(e.flight.position.x, e.flight.position.z) - post.u) < 190);
  for (const e of [post.gun, post.bunker, ...near]) if (e?.alive) e.dmg.hull = Math.min(e.dmg.hull, 1);
}
let path = null, aside = 0;
const worn = new Set();
/** On the way `to` from now on, at its start. */
export function begin(to) { path = to; ride(path, 0); settle(); }
/** Nobody chosen to go for yet. */
export function fresh() { prey = null; }
export const flown = (seconds) => (u) => ride(path, u * seconds);

export const SCENES = {
  haze: {
    words: 'Two armies, and a front between them', seconds: 10, seat: true, hud: false,
    set: () => { war(); begin(along([front - 640, hot() - 90, 215], [front - 170, hot() - 10, 150], 10)); }, fly: flown(10),
  },
  down: {
    words: 'Down to it. Blue is yours, orange theirs', seconds: 10, seat: true, hud: false,
    set: () => { war(); begin(along([front - 380, hot() - 100, 140], [front - 60, hot(), 55], 10)); }, fly: flown(10),
  },
  among: {
    words: 'Among the tanks', seconds: 6.5, fov: 55, rigid: true,
    set: () => { war(); aside = hot(); path = along([front - 420, 40, 150], [front - 330, 30, 170], 6.5); ride(path, 0); eye.copy(over(front - 100, aside + 30, 13)); },
    fly: flown(6.5), eye: (u) => over(front - 105 + 40 * u, aside + 32 - 14 * u, 14 + 5 * u), at: () => over(front + 70, aside - 5, 10),
  },
  column: {
    words: 'You, on a column of theirs', seconds: 8, seat: true, hud: false,
    set: () => { war(); prey = null; f.position.copy(over(front - 330, hot() - 60, 120)); point(over(front + 40, hot(), 5)); settle(); },
    fly: () => strafe(),
  },
  seat: {
    words: '', seconds: 9, seat: true,
    set: () => { war(); prey = null; f.position.copy(over(front - 300, hot(60) + 40, 100)); point(over(front + 60, hot(60), 5)); settle(); sim.invincible = true; },
    fly: () => strafe(),
  },
  post: {
    words: 'A post falls: its mast lights in your colour, and the front goes on', seconds: 9, fov: 52, rigid: true,
    set: () => {
      war();
      post = fight.places.find((p) => p.side !== fight.armies[0].side);
      on(260, () => { gives(); return post.held > 2.4 && post.by === fight.armies[0].side; });
      path = along([post.u - 420, 60, 160], [post.u - 300, 90, 170], 9); ride(path, 0);
    },
    fly: (u) => { gives(); flown(9)(u); }, eye: (u) => over(post.u - 85 + 20 * u, field.at.v(post.mast.x, post.mast.z) - 50 - 40 * u, 34 + 18 * u), at: () => over(post.u + 10, field.at.v(post.mast.x, post.mast.z), 24),
  },
};
