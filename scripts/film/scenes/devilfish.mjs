// The Devilfish (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md): it comes in, most of its attacks from the pilot's
// seat, each with its warning and the way out flown as you would fly it (no boost), its parts shot off, and its end.
//
//   npm run film -- devilfish <out>
import { boss, f, inShip, nose, point, sim, steer, sw, v } from '../kit.js';

const SHORT = ['ripple', 'whip', 'cross', 'shears'];
let b, t, way, from;
const at = () => b.flight.position;
const its = (x, y, z) => v(x, y, z).applyQuaternion(b.flight.quaternion).add(at());
/** A heavy round of yours into `p`, from where you are. */
const heavy = (p, damage) => { const dir = p.clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: p.clone().addScaledVector(dir, -120), vel: dir.multiplyScalar(900).add(b.flight.velocity), damage, owner: 'player', life: 1, radius: 3 }); };
/** Nobody else comes. */
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false; };

/** It is in, in its stage `phase`, `ahead` of you in open space. */
function meet({ phase = 3, ahead = 420 } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('devilfish', { n: 10, ahead, sectorSeed: 77 });
  b = sim.boss;
  sim.waveIndex = sim.waveTotal;
  for (const e of [b, ...b.parts]) e.arrival = 0;
  alone();
  b.phase = phase;
  b.ai.wrapped = true;
  Object.assign(b.ai, { rest: 1e9 });
  point(at());
  f.velocity.copy(nose()).multiplyScalar(45);
  t = 0; way = null; from = null;
}
/** Your ship on, its nose easing to `to`. */
function on(to, ease, throttle = 0.6, fires = true) {
  f.throttle = throttle;
  steer(to, ease);
  sw.input.fire = fires && b.alive && nose().angleTo(at().clone().sub(f.position)) < 0.14;
}
/** Flown on till its warning of `what` begins: the scene opens as it does. */
function until(what, more) {
  meet(more);
  const { ai } = b;
  for (let k = 0; k < 900; k++) {
    if (ai.act?.what === what && ai.act.mode !== 'set') return;
    alone();
    if (what === 'lance') { // you are on its tail
      ai.last = [];
      f.position.copy(its(0, 12, 260));
      f.velocity.copy(b.flight.velocity);
      point(at());
    } else {
      ai.last = ['lance', ...SHORT.filter((w) => w !== what)];
      if (!ai.act || (ai.act.what !== what && ai.act.mode === 'set')) Object.assign(ai, { act: null, next: what, rest: 0 });
      on(at(), 0.12, 0.5);
    }
    sw.advance(1 / 20);
  }
  throw new Error(`no ${what}`);
}
/** Over or under its fire: `up` 1 or -1, still half looking at it. */
const climb = (up) => () => at().clone().sub(f.position).normalize().multiplyScalar(0.55).add(v(0, up, 0)).multiplyScalar(300).add(f.position);
/** One attack from the seat: you keep your nose on it, `sees` seconds in you take `out`, for `for` seconds, then turn on it again. */
const seat = (what, words, seconds, out, { sees = 0.4, lasts = 1.8, more } = {}) => ({
  words, seconds, seat: true, set: () => until(what, more),
  fly() {
    t += 1 / 60;
    alone();
    Object.assign(b.ai, { last: Object.keys(b.ai.used), rest: Math.max(b.ai.rest, 1) });
    if (t > sees && t < sees + lasts) on(out(), 0.16, 1, false);
    else on(at(), t < sees ? 0.1 : 0.05, 0.6);
  },
});
/** Out through its back, or across `side` of the way to it. */
const across = (side) => () => { way ??= at().clone().sub(f.position).normalize().cross(v(0, 1, 0)).multiplyScalar(side); return way.clone().multiplyScalar(260).add(at().clone().sub(f.position).normalize().multiplyScalar(150)).add(f.position); };
const outBack = () => v(0, 1, 0).applyQuaternion(b.flight.quaternion).multiplyScalar(300).add(f.position);

export const SCENES = {
  comes: {
    words: 'THE DEVILFISH', seconds: 5, rigid: true, set: () => { meet({ phase: 1, ahead: 620 }); f.velocity.set(0, 0, 0); from = its(190, 60, -420); },
    fly() { t += 1 / 60; alone(); on(at(), 0.1, 0.1, false); },
    eye: () => from, at,
  },
  ripple: seat('ripple', 'Its guns light one by one. One stays dark: climb, or fly its lane', 4.6, climb(1), { more: { phase: 1 } }),
  horns: seat('horns', 'Horns wide: get over or under before they shut', 3.6, climb(-1), { sees: 0.3, lasts: 1.2, more: { phase: 1 } }),
  lance: seat('lance', 'Sit on its tail, and its tail finds you. Break when the line stops', 4.4, climb(1), { sees: 0.85, lasts: 1.6, more: { phase: 2 } }),
  cross: seat('cross', 'Both wings at once: three walls, with holes in them', 5, climb(1), { more: { phase: 2 } }),
  breach: {
    words: 'It dives under you. The bar of light is where it comes up: cross it', seconds: 5.6, rigid: true, set: () => until('breach', { phase: 2 }),
    fly() { t += 1 / 60; alone(); b.ai.rest = 1; on(t > 1.7 ? across(1)() : nose().multiplyScalar(300).add(f.position), 0.1, 1, false); },
    eye: () => { from ??= f.position.clone().add(v(230, 60, 190)); return from.clone().addScaledVector(f.velocity, 0.4); }, at: () => f.position.clone().add(v(0, -20, 0)),
  },
  noose: {
    words: 'A wing tip burns a ring round you, and it draws tight: climb out of it', seconds: 7.5, rigid: true, set: () => until('noose', { phase: 2 }),
    fly() { t += 1 / 60; alone(); b.ai.rest = 1; on(t > 5 ? climb(1)() : nose().setY(0).multiplyScalar(300).add(f.position), 0.1, t > 5 ? 1 : 0.4, false); },
    eye: () => f.position.clone().add(v(120, 330, 330)), at: () => f.position,
  },
  parts: {
    words: 'Horns, wings and tail come off, in any order, and take their attacks with them', seconds: 5.4, rigid: true, set: () => { meet({ phase: 2, ahead: 330 }); sw.advance(1); },
    fly() {
      t += 1 / 60; alone(); b.ai.rest = 9; on(at(), 0.1, 0.4);
      const order = ['wing right', 'horn left', 'tail'], n = Math.floor((t - 0.8) / 1.4);
      if (n >= 0 && n < 3 && way !== n) { way = n; const p = b.parts.find((q) => q.mount.joint === order[n]); p.dmg.hull = 1; p.dmg.shield = 0; heavy(p.flight.position, 60); }
    },
    eye: () => its(190, 130, -270), at,
  },
  shears: seat('shears', 'Nearly broken: a beam from each horn, shutting on you', 4.4, climb(1), { sees: 0.45, lasts: 2 }),
  wrap: seat('wrap', 'All of it lit: it means to shut on you whole. Out over its back', 6.4, outBack, { sees: 2.75, lasts: 1.5 }),
  ends: {
    words: 'And its end', seconds: 6.5, rigid: true, set: () => { meet({ phase: 3, ahead: 330 }); sw.advance(1); },
    fly() {
      t += 1 / 60; alone();
      if (b.alive) b.ai.rest = 9;
      on(at(), 0.1, 0.2);
      if (t > 1 && !way) { way = true; b.dmg.hull = 1; b.dmg.shield = 0; heavy(at(), 400); }
    },
    eye: () => { from ??= its(250, 130, -280); return from.lerp(at().clone().add(v(260, 130, 260)), 0.004); }, at,
  },
};
