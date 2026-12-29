// One battle on a front line from the drop to its end (src/sim/groundwar.js, warforces.js, warend.js), flown in the game by a scripted hand (tests/warpilots.js): down to it, the lines meeting, a post's
// guns broken, the way opening and the post falling, their next wave and its dropships, the fight for the sky, the walker, their last post, the gate. In order, from end to end: each scene goes on from the one before it.
// Staged: the moments they begin at, that nothing kills you, the hull of the gun or bunker you go for (a fifth), and at the very end what is left of their army. All they do is the game's own.
//
//   npm run film -- ground-front <out folder> [--stills] [--sound --mb 12.5]
import { HANDS } from '../../../tests/basepilots.js';
import { warrior } from '../../../tests/warpilots.js';
import { engage, f, groundWar, nose, point, sim, steer, sw, v } from '../kit.js';

let g, at, hand, one, post, from, path; // the battle, its ground, the hand, who is followed, the post gone for, what is looked at, the camera's way
const over = (u, w, up = 0) => { const x = at.x(u, w), z = at.z(u, w); return v(x, sim.terrain.surfaceAt(x, z) + up, z); };
const front = () => (g.armies[0].fore + 1200 - g.armies[1].fore) / 2;
const hot = () => g.exchanges[0]?.across ?? 0;
const alive = (list) => list.filter((e) => e.alive);
const [uOf, vOf] = [(p) => at.u(p.x, p.z), (p) => at.v(p.x, p.z)];

/** A frame of the scripted hand, as a player's: where it aims, its throttle and its trigger. */
function fly() {
  const c = hand(sim);
  steer(f.position.clone().addScaledVector(c.aimDir, 100), 1);
  f.throttle = c.throttle; sw.input.fire = c.fire;
}
/** On with it, flown, till `done()`, `most` seconds at the most. */
function on(done, most = 120) { for (let t = 0; t < most && !done() && !g.over; t += 1 / 60) { fly(); sw.advance(1 / 60); } }
/** …with you high over your own end and nothing shot. */
function wait(done, most = 120) { for (let t = 0; t < most && !done() && !g.over; t += 1 / 60) { hang(); sw.advance(1 / 60); } }
const hang = () => { sw.input.fire = false; f.position.copy(over(front() - 420, 0, 260)); f.velocity.set(0, 0, 0); };
/** You at (u, w, up), your nose on `to`, the seat's camera settled behind you. */
function seat(p, to, speed = 60) {
  for (let i = 0; i < 40; i++) { f.position.copy(p); point(to); f.velocity.copy(nose()).multiplyScalar(speed); sw.input.fire = false; sw.advance(1 / 60); }
  f.position.copy(p);
}
const theirs = () => g.places.find((p) => p.side === g.theirs && (p.gun?.alive || p.bunker?.alive));
const guns = (p) => [p.gun, p.bunker].filter((e) => e?.alive);
const worn = new Set();
/** At the post before you, one after the other of what holds it. */
function strike() {
  const e = guns(post)[0];
  if (!e) { sw.input.fire = false; steer(f.position.clone().add(nose().setY(0.25).multiplyScalar(100)), 0.06); return; }
  if (!worn.has(e)) { worn.add(e); e.dmg.hull = Math.min(e.dmg.hull, e.dmg.hullMax * 0.2); }
  engage(e);
}
/** The camera's way over the strip from [u, w, up] to another. */
const pan = (a, b) => (u) => { const k = u * u * (3 - 2 * u); return over(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k).setY(over(a[0], a[1]).y + a[2] + (b[2] - a[2]) * k); };

export const SCENES = {
  drop: {
    words: 'Two armies, five posts. Down to it', seconds: 6, seat: true,
    set: () => { groundWar('attack', { n: 8 }); g = sim.groundFight; ({ at } = g.field); hand = warrior(HANDS.good, 7); seat(over(-60, 20, 300), over(320, 0, 0), 80); },
    fly: (u) => { f.throttle = 0.8; sw.input.fire = false; steer(over(front() + 260 - 120 * u, 0, 40 * u), 0.05); },
  },
  meet: {
    words: 'The lines meet', seconds: 6, fov: 58,
    set: () => { wait(() => g.exchanges.length > 1 && sim.time > 12, 40); const w = hot(); path = pan([front() - 120, w - 70, 46], [front() - 30, w + 60, 26]); from = [front() + 40, w]; },
    fly: hang, eye: (u) => path(u), at: () => over(from[0], from[1], 6),
  },
  tanks: {
    words: 'Your guns, and theirs fire at what you hit', seconds: 6.5, seat: true,
    set: () => { on(() => sim.time > 24); seat(over(front() - 230, hot(), 90), over(front() + 40, hot(), 4)); },
    fly,
  },
  guns: {
    words: 'Break the guns that hold a post', seconds: 7, seat: true,
    set: () => { post = theirs(); const e = guns(post)[0].flight.position; seat(over(uOf(e) - 330, vOf(e) * 0.4, 95), e.clone()); },
    fly: strike,
  },
  opens: {
    words: 'The way is open, and the post is ours', seconds: 7.5, fov: 56,
    set: () => {
      for (const e of guns(post)) { let t = 0; seat(over(uOf(e.flight.position) - 200, vOf(e.flight.position), 80), e.flight.position.clone()); for (; e.alive && t < 25; t += 1 / 60) { strike(); sw.advance(1 / 60); } }
      wait(() => post.by === g.yours && post.held > 0.4, 60);
      const { u } = post, w = vOf(post.mast), s = w > 0 ? -1 : 1; path = pan([u - 105, w + s * 95, 34], [u - 70, w + s * 60, 44]);
    },
    fly: hang, eye: (u) => path(u), at: () => over(post.u, vOf(post.mast), 24),
  },
  wave: {
    words: 'Their next wave lands behind the line', seconds: 6.5, fov: 52,
    set: () => {
      const down = () => g.landings.find((k) => k.ship.alive && !k.ship.friendly && k.ship.flight.position.y - over(uOf(k.ship.flight.position), vOf(k.ship.flight.position)).y < 70)?.ship;
      on(() => Boolean(down()), 120); one = down() ?? g.landings[0]?.ship;
      const q = one.flight.position, u = uOf(q), w = vOf(q), s = w > 0 ? -1 : 1; path = pan([u - 150, w + s * 80, 52], [u - 95, w + s * 60, 34]);
    },
    fly: hang, eye: (u) => path(u), at: () => one.flight.position.clone().add(v(0, 4, 0)),
  },
  sky: {
    words: 'Fliers go for the armour on both sides', seconds: 6, seat: true,
    set: () => {
      const near = () => alive(g.air.theirs).filter((e) => e.role !== 'gunboat' && e.role !== 'frigate' && Math.abs(uOf(e.flight.position) - front()) < 330 && Math.abs(vOf(e.flight.position)) < 230 && e.flight.position.y - over(uOf(e.flight.position), vOf(e.flight.position)).y > 50);
      wait(() => near().length > 1, 90); one = near()[0] ?? g.air.theirs[0];
      const p = one.flight.position, w = one.flight.velocity.clone().setY(0).normalize(); one.dmg.hull = Math.min(one.dmg.hull, one.dmg.hullMax * 0.5); one.dmg.shield = 0;
      seat(p.clone().addScaledVector(w, -150).add(v(0, 14, 0)), p.clone(), 70);
      const q = one.flight.position; f.position.copy(q).addScaledVector(one.flight.velocity.clone().setY(0).normalize(), -95).add(v(0, 14, 0)); point(q);
    },
    fly: () => {
      if (!one.alive) { const p = f.position; one = alive(g.air.theirs).sort((a, b) => a.flight.position.distanceTo(p) - b.flight.position.distanceTo(p))[0] ?? one; }
      engage(one); f.throttle = 0.7;
    },
  },
  walker: {
    words: 'Then their walker comes', seconds: 7, fov: 60,
    set: () => {
      wait(() => sim.walker?.army.out && uOf(sim.walker.body.flight.position) < front() + 520, 200);
      const q = sim.walker.body.flight.position, w = vOf(q), s = w > 0 ? -1 : 1; path = pan([front() - 90, w * 0.4 + s * 60, 30], [front() - 30, w * 0.4 + s * 20, 38]);
    },
    fly: hang, eye: (u) => path(u), at: () => sim.walker.body.flight.position.clone().add(v(0, 10, 0)).lerp(over(front(), 0, 20), 0.25),
  },
  last: {
    words: 'One post after another', seconds: 6, seat: true,
    set: () => { on(() => g.places.filter((p) => p.side === g.theirs).length <= 1, 150); post = theirs() ?? g.places.at(-1); const e = (guns(post)[0] ?? post.bunker).flight.position; seat(over(uOf(e) - 330, vOf(e) * 0.4, 100), e.clone()); },
    fly: strike,
  },
  won: {
    words: 'Hold the line and the gate opens', seconds: 6.5, seat: true,
    set: () => {
      on(() => false, 100);
      if (!g.over) { // (what is left of theirs, broken at once)
        Object.defineProperty(g.armies[1].forces, 'left', { value: 0 });
        for (const p of g.places) for (const e of guns(p)) if (p.side === g.theirs) e.alive = false;
        for (let t = 0; t < 60 && !g.over; t += 1 / 60) { for (const x of g.armies[1].driven.list) x.ship.alive = false; hang(); sw.advance(1 / 60); }
      }
      if (g.over !== 'won') throw new Error(`it ended ${g.over}`);
      for (let t = 0; t < 30 && !sim.gate; t += 1 / 60) { hang(); sw.advance(1 / 60); }
      seat(over(uOf(sim.gate.pos) + 330, 40, 110), sim.gate.pos.clone(), 60);
    },
    fly: () => { f.throttle = 0.6; sw.input.fire = false; steer(sim.gate.pos.clone(), 0.05); },
  },
};
