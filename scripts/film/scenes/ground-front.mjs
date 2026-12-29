// One battle on a front line from the drop to its end (src/sim/groundwar.js, warforces.js, warend.js), flown in the game: down to it, the lines meeting, a post's
// guns broken, the way opening and the post falling, their next wave and its dropships, the fight for the sky, the walker, their last post, the gate. Each scene begins the same battle again and goes on to its moment.
// Staged: the moments they begin at, that nothing kills you, the hull of the gun or bunker you go for (a fifth), the posts broken before a scene, by a shot of yours each, and at the very end the last of their army, the same way. All they do is the game's own.
//
//   npm run film -- ground-front <out folder> [--stills] [--sound --mb 12.5]
import { engage, f, groundWar, nose, point, sim, steer, sw, v } from '../kit.js';

let g, at, prey, one, post, from; // the battle, its ground, who you fire at, who is followed, the post gone for, what is looked at
let path; // the camera's way
const over = (u, w, up = 0) => { const x = at.x(u, w), z = at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const front = () => (g.armies[0].fore + 1200 - g.armies[1].fore) / 2;
const hot = () => g.exchanges[0]?.across ?? 0;
const alive = (list) => list.filter((e) => e.alive);
const uOf = (p) => at.u(p.x, p.z), vOf = (p) => at.v(p.x, p.z);

const high = (p) => p.y - sim.terrain.surfaceAt(p.x, p.z);
const ahead = (e) => e.flight.position.clone().sub(f.position).normalize().dot(nose());
const tanks = () => g.armies[1].driven.list.filter((x) => x.ship.alive).map((x) => x.ship);
/** Low over their armour: at the nearest vehicle ahead, on to the next, up from the ground, and round again once past the front. */
function fly() {
  const p = f.position;
  if (uOf(p) > front() + 200 || Math.abs(vOf(p)) > 240) { seat(over(front() - 260, hot() * 0.6, 95), over(front() + 40, hot(), 4), 60, 1); prey = null; }
  if (!prey?.alive || ahead(prey) < 0.5 || prey.flight.position.distanceTo(p) < 85) prey = tanks().filter((e) => ahead(e) > 0.75 && e.flight.position.distanceTo(p) > 110).sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0] ?? null;
  if (prey && high(p) > 28) { engage(prey); f.throttle = 0.4; return; }
  f.throttle = 0.5; sw.input.fire = false;
  steer(p.clone().addScaledVector(nose().setY(0).normalize(), 100).add(v(0, 25, 0)), 0.12);
}
/** The battle from its start. */
function begin() { groundWar('attack', { n: 8 }); g = sim.groundFight; ({ at } = g.field); prey = null; }
/** On till `done()`, `most` seconds at the most, you high over your own end. */
const wait = (done, most = 120) => { for (let t = 0; t < most && !done() && !g.over; t += 0.1) { hang(); sw.advance(0.1); } };
/** …till only `n` posts are theirs: the guns of the next to fall are shot by you as your army has come on. */
function fallen(n) {
  const left = () => g.places.filter((p) => p.side === g.theirs).length;
  let next = 14;
  wait(() => {
    if (sim.time > next && theirs()) { for (const e of guns(theirs())) shoot(e); next = sim.time + 16; }
    return left() <= n;
  }, 420);
  if (left() > n) throw new Error(`${left()} posts are still theirs`);
}
const shoot = (e) => sim.projectiles.spawn({ pos: e.flight.position.clone().add(v(0, 10, 0)), vel: v(0, -900, 0), damage: 1e6, owner: 'player', life: 0.05, radius: 3 });
const hang = () => { sw.input.fire = false; f.position.copy(over(front() - 420, 0, 260)); f.velocity.set(0, 0, 0); };
/** You at (u, w, up), your nose on `to`, the seat's camera settled behind you. */
function seat(p, to, speed = 60, frames = 40) {
  for (let i = 0; i < frames; i++) { f.position.copy(p); point(to); f.velocity.copy(nose()).multiplyScalar(speed); sw.input.fire = false; sw.advance(1 / 60); }
  f.position.copy(p);
}
/** `back` behind flier `e` and a little over it; whether it flies toward the middle of the field. */
const tailOf = (e, back) => { const to = e.flight.position.clone().addScaledVector(e.flight.velocity.clone().setY(0).normalize(), -back).add(v(0, 11, 0)); to.y = Math.max(to.y, sim.terrain.surfaceAt(to.x, to.z) + 28); return to; };
const inward = (e) => e.flight.velocity.dot(over(front(), 0, 60).sub(e.flight.position)) > 0;
const theirs = () => g.places.find((p) => p.side === g.theirs && (p.gun?.alive || p.bunker?.alive));
const guns = (p) => [p.gun, p.bunker].filter((e) => e?.alive);
/** At the post before you, one after the other of what holds it. */
function strike() {
  const e = guns(post)[0];
  if (!e) { sw.input.fire = false; f.throttle = 0.4; steer(over(post.u + 260, vOf(post.mast), 30), 0.05); return; }
  e.dmg.hull = Math.min(e.dmg.hull, e.dmg.hullMax * 0.2);
  engage(e);
}
/** The camera's way over the strip from [u, w, up] to another. */
const pan = (a, b) => (u) => { const k = u * u * (3 - 2 * u); return over(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k).setY(over(a[0], a[1]).y + a[2] + (b[2] - a[2]) * k); };

export const SCENES = {
  drop: {
    words: 'Two armies, five posts. Down to it', seconds: 5.5, seat: true,
    set: () => { begin(); seat(over(-60, 20, 300), over(320, 0, 0), 80); },
    fly: (u) => { f.throttle = 0.8; sw.input.fire = false; steer(over(front() + 260 - 120 * u, 0, 40 * u), 0.05); },
  },
  meet: {
    words: 'The lines meet', seconds: 6, fov: 58,
    set: () => { begin(); wait(() => g.exchanges.length > 1 && sim.time > 12, 40); const w = hot(); path = pan([front() - 120, w - 70, 46], [front() - 30, w + 60, 26]); from = [front() + 40, w]; },
    fly: hang, eye: (u) => path(u), at: () => over(from[0], from[1], 6),
  },
  tanks: {
    words: 'Your army fires at what you hit', seconds: 6.5, seat: true,
    set: () => { begin(); wait(() => sim.time > 24 && g.exchanges.length > 0); seat(over(front() - 230, hot(), 90), over(front() + 40, hot(), 4)); },
    fly,
  },
  guns: {
    words: 'Break the guns that hold a post', seconds: 7, seat: true,
    set: () => { begin(); wait(() => sim.time > 18); post = theirs(); const e = guns(post)[0].flight.position; seat(over(uOf(e) - 420, vOf(e) * 0.4, 110), e.clone()); },
    fly: strike,
  },
  opens: {
    words: 'The way is open, and the post is ours', seconds: 7, fov: 56,
    set: () => {
      begin(); wait(() => sim.time > 16); post = theirs(); for (const e of guns(post)) shoot(e);
      wait(() => post.by === g.yours && post.held > 0.4, 60);
      const { u } = post, w = vOf(post.mast), s = w > 0 ? -1 : 1; path = pan([u - 105, w + s * 95, 34], [u - 70, w + s * 60, 44]);
    },
    fly: hang, eye: (u) => path(u), at: () => over(post.u, vOf(post.mast), 24),
  },
  wave: {
    words: 'Their next wave lands behind the line', seconds: 5, fov: 52,
    set: () => {
      const down = () => g.landings.find((k) => k.ship.alive && !k.ship.friendly && k.ship.flight.position.y - over(uOf(k.ship.flight.position), vOf(k.ship.flight.position)).y < 70)?.ship;
      begin(); wait(() => Boolean(down()), 120); one = down() ?? g.landings[0]?.ship;
      const q = one.flight.position, u = uOf(q), w = vOf(q), s = w > 0 ? -1 : 1; path = pan([u - 240, w + s * 150, 60], [u - 190, w + s * 95, 38]);
    },
    fly: hang, eye: (u) => path(u), at: () => one.flight.position.clone().add(v(0, 4, 0)),
  },
  sky: {
    words: 'Their fliers go for your armour', seconds: 4, seat: true,
    set: () => {
      const inField = (e) => { const p = e.flight.position; return Math.abs(uOf(p) - front()) < 260 && Math.abs(vOf(p)) < 170 && high(p) > 45 && high(p) < 170; };
      // No dropship near: one coming the other way fills the picture.
      const pick = () => (alive(g.air.theirs).length > 2 ? alive(g.air.theirs).find((e) => inField(e) && e.role === 'dart' && inward(e) && g.landings.every((l) => l.ship.flight.position.distanceTo(e.flight.position) > 800)) : null);
      begin(); wait(() => sim.time > 30 && pick(), 150); one = pick(); if (!one) throw new Error('nobody to follow');
      one.dmg.shield = 0;
      seat(tailOf(one, 130), one.flight.position.clone(), 70);
      f.position.copy(tailOf(one, 110)); point(one.flight.position);
    },
    fly: (u) => { // on its tail, drawn after it, till it goes down; then level and on
      if (!one.alive) { sw.input.fire = false; const on = nose().setY(0.05).normalize(); f.velocity.copy(on).multiplyScalar(90); f.position.addScaledVector(on, 1.5); steer(f.position.clone().addScaledVector(on, 200), 0.05); return; }
      const was = f.position.clone();
      f.position.lerp(tailOf(one, 110), 0.05); if (f.position.distanceTo(was) > 3) f.position.copy(was).add(f.position.clone().sub(was).setLength(3));
      f.velocity.copy(f.position).sub(was).multiplyScalar(60).clampLength(0, 120);
      const lead = one.flight.position.clone().addScaledVector(one.flight.velocity.clone().sub(f.velocity), one.flight.position.distanceTo(f.position) / 420);
      steer(lead, 0.14); sw.input.fire = u > 0.15 && nose().angleTo(lead.sub(f.position)) < 0.07;
    },
  },
  walker: {
    words: 'Then their walker comes', seconds: 7, fov: 60,
    set: () => {
      begin(); fallen(2); wait(() => uOf(sim.walker.body.flight.position) < front() + 330, 200);
      const q = sim.walker.body.flight.position, w = vOf(q), s = w > 0 ? -1 : 1; path = pan([front() - 90, w * 0.4 + s * 60, 30], [front() - 30, w * 0.4 + s * 20, 38]);
    },
    fly: hang, eye: (u) => path(u), at: () => sim.walker.body.flight.position.clone().add(v(0, 10, 0)).lerp(over(front(), 0, 20), 0.25),
  },
  last: {
    words: 'One post after another', seconds: 4, seat: true,
    set: () => { begin(); fallen(1); post = theirs() ?? g.places.at(-1); const e = (guns(post)[0] ?? post.bunker).flight.position; seat(over(uOf(e) - 420, vOf(e) * 0.4, 120), e.clone()); },
    fly: strike,
  },
  won: {
    words: 'Their army is broken, and the gate opens', seconds: 5.5, seat: true,
    set: () => {
      begin(); fallen(1);
      Object.defineProperty(g.armies[1].forces, 'left', { value: 0 });
      for (const e of guns(theirs() ?? {})) shoot(e);
      for (let t = 0; t < 90 && !g.over; t += 0.1) { for (const x of tanks()) shoot(x); hang(); sw.advance(0.1); }
      if (g.over !== 'won') throw new Error(`it ended ${g.over}`);
      for (let t = 0; t < 30 && !sim.gate; t += 0.1) { hang(); sw.advance(0.1); }
      seat(over(uOf(sim.gate.pos) + 330, 40, 110), sim.gate.pos.clone(), 60);
    },
    fly: () => { f.throttle = 0.6; sw.input.fire = false; steer(sim.gate.pos.clone(), 0.05); },
  },
};
