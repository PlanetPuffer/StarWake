// The Bloom's three middle-sized flyers (src/sim/bloomflyers.js): beside a navy gunboat; the striker's line and ring and its shot
// by a ship that dodges; the gunner's lamps, its three guns and its bare left side; the shutter soaking a first gun, a missile,
// its gunner loading it, then closing in, running, throwing, and its bare eye; the three over a planet.
//
//   npm run film -- bloom-flyers <out> --sound [--stills]
//
// Every camera looks away from the sun and the wrecks, so the ships stand against a quiet sky.
import { cam, f, inShip, label, overlay, planet, point, sector, sim, slow, sw, v } from '../kit.js';
import { sunDirection } from '../../../src/render/surface.js';

let O, F, R, U; // where the scene is staged, and its ways: ahead (the camera's), right, up
/** A place of the stage: `r` right, `u` up, `w` ahead. */
const P = (r, u, w) => O.clone().addScaledVector(R, r).addScaledVector(U, u).addScaledVector(F, w);
const facing = (from, to) => f.quaternion.clone().setFromRotationMatrix(new cam.matrix.constructor().lookAt(from, to, v(0, 1, 0)));
/** `e` held at `p`, its nose on `to` (left out: as it turns itself). */
function pin(e, p, to) {
  e.flight.position.copy(p);
  e.flight.velocity.set(0, 0, 0);
  if (to) e.flight.quaternion.copy(facing(p, to));
}
let cast = [];
const only = () => { for (const e of sim.enemies) if (e.alive && !e.mount && !cast.includes(e)) e.alive = false; };
const spawn = (role, p, to, more) => {
  const e = sim.spawnEnemy(role, p, facing(p, to), undefined, more);
  e.dmg.hull = e.dmg.hullMax *= 8;
  cast.push(e);
  return e;
};
/** Your ship at `p`, its nose on `to`. */
function me(p, to, velocity) {
  f.position.copy(p);
  point(to);
  f.velocity.copy(velocity ?? v(0, 0, 0));
  f.throttle = 0;
}
const guns = (primary = false, secondary = false) => { sw.input.fire = primary; sw.input.secondary = secondary; sw.input.boost = false; };
const frames = (n, each) => { for (let i = 0; i < n; i++) { each?.(); only(); sw.advance(1 / 60); } };

function stage() {
  inShip('wayfarer', { primary: 'pulse', secondaries: ['seeker'] });
  sector(6, { sectorSeed: 4242, mix: { kind: 'solo', wing: 0 } });
  const away = v(...sim.plan.star.pos).normalize().multiplyScalar(-1);
  for (const w of sim.plan.wrecks) for (const piece of w.pieces) for (const at of piece.centers) away.addScaledVector(v(...at).normalize(), -0.15);
  begin(f.position.clone().add(v(0, 450, 0)), away.normalize()); // (over the rocks)
}
function ground() {
  inShip('wayfarer', { primary: 'pulse', secondaries: ['seeker'] });
  planet('desert', { n: 6, mix: { kind: 'solo', wing: 0 } });
  const sun = sunDirection(sim.terrain.plan), ahead = v(-sun.x, 0, -sun.z).normalize(), at = f.position.clone();
  at.y = sim.terrain.surfaceAt(at.x, at.z) + 80;
  begin(at, ahead);
}
function begin(at, ahead) {
  O = at; F = ahead;
  R = F.clone().cross(v(0, 1, 0)).normalize();
  U = R.clone().cross(F);
  cast = [];
  sim.killAllEnemies();
  guns();
}
/** Your ship out of the picture, behind the camera. */
const away = () => me(P(0, 40, -900), P(0, 0, 0));

/** The three in a row beside a navy's gunboat. */
function row() {
  const spots = [['gunboat', -25], ['striker', -8], ['gunner', 8], ['shutter', 23]];
  const all = spots.map(([role, r]) => [spawn(role, P(r, 0, 0), P(r - 30, 0, -40), role === 'gunboat' ? { side: 'hegemony' } : undefined), r]);
  return () => { guns(); away(); only(); for (const [e, r] of all) { pin(e, P(r, 0, 0), P(r - 28, -4, -40)); e.ai.timer = 99; e.disarmed = true; } };
}
const NAMES = [['Navy gunboat', -25], ['Striker', -8], ['Gunner', 8], ['Shutter', 23]];

let hold, s, g, x, since;

export const SCENES = {
  size: {
    seconds: 5, words: 'Each a little bigger than a gunboat',
    set() { stage(); hold = row(); frames(30, hold); overlay(() => { for (const [text, r] of NAMES) label(text, P(r, -8, 0).toArray()); }); },
    fly: () => hold(),
    eye: (u) => P(-10 + 16 * u, 11, -50), at: () => P(-1, -2, 0), rigid: true, fov: 42,
  },
  striker: {
    seconds: 5, words: 'Striker: the line shows where it will fire',
    set() {
      stage(); x = 0; since = 0;
      s = spawn('striker', P(-6, 4, 62), P(0, 0, 0));
      hold = () => { guns(); only(); pin(s, P(-6, 4, 62)); if (s.ai.locked || since > 0) { since += 1 / 60; x = Math.min(9, x + 24 / 60); } me(P(x, 0, 0), P(x - 3, 2, 62), R.clone().multiplyScalar(since > 0 && x < 9 ? 24 : 0)); };
      s.ai.timer = 9;
      frames(40, hold);
      s.ai.timer = 0.5;
    },
    fly() { hold(); if (since > 0) slow(0.6); },
    eye: () => P(9, 9, -27), at: () => P(5, -1, 20), rigid: true, fov: 46,
  },
  lamps: {
    seconds: 6.5, words: 'Gunner: lamps, then three guns without a pause',
    set() {
      stage();
      g = spawn('gunner', P(0, 0, 55), P(0, 0, 0));
      hold = () => { guns(); only(); me(P(0, -3, 0), P(0, 0, 55)); pin(g, P(0, 0, 55)); };
      g.ai.timer = 9;
      frames(90, hold);
      g.ai.timer = 0.4;
    },
    fly: () => hold(),
    eye: (u) => P(-13 + 4 * u, 6, 18), at: () => P(1, -2, 48), rigid: true, fov: 40,
  },
  side: {
    seconds: 5, words: 'Its left side is bare: get round there',
    set() {
      stage();
      g = spawn('gunner', P(0, 0, 40), P(0, 0, 0));
      // it faces where you were; you have come round its left, which is your right
      hold = (shoot) => { only(); pin(g, P(0, 0, 40), P(0, 0, 0)); g.ai.quarry = sim.player; me(P(30, 0, 38), P(0, 0, 40)); guns(shoot); };
      g.ai.timer = 9;
      frames(40, () => hold(false));
      g.ai.timer = 0;
    },
    fly: (u) => hold(u > 0.12),
    eye: () => P(24, 17, 6), at: () => P(12, -1, 39), rigid: true, fov: 46,
  },
  soak: {
    seconds: 4.5, words: 'Shutter: shut, your guns barely scratch it',
    set() {
      stage();
      x = spawn('shutter', P(0, 0, 42), P(0, 0, 0));
      hold = (a, b) => { only(); pin(x, P(0, 0, 42), P(0, 0, 0)); me(P(0, -2, 0), P(0, 0, 42)); guns(a, b); };
      frames(40, () => hold());
    },
    fly: (u) => hold(u > 0.1),
    eye: () => P(16, 7, 6), at: () => P(-1, 0, 36), rigid: true, fov: 44,
  },
  seeker: {
    seconds: 4, words: 'A missile hurts it more, and fills it too',
    set() {
      stage();
      x = spawn('shutter', P(0, 0, 55), P(0, 0, 0));
      x.ai.load = 0.3;
      hold = (a, b) => { only(); pin(x, P(0, 0, 55), P(0, 0, 0)); me(P(0, -2, 0), P(0, 0, 55)); guns(a, b); };
      frames(90, () => hold());
    },
    fly: (u) => hold(false, u > 0.08 && u < 0.6),
    eye: () => P(42, 10, 36), at: () => P(0, -1, 38), rigid: true, fov: 46,
  },
  fed: {
    seconds: 7.5, words: 'Hold your fire, and its gunner loads it',
    set() {
      stage();
      x = spawn('shutter', P(10, 0, 44), P(0, 0, 0));
      g = spawn('gunner', P(-15, 2, 52), P(0, 0, 0));
      x.ai.born = x.ai.struckAt = -100;
      x.ai.load = 0.45;
      g.ai.timer = 9;
      hold = () => { only(); guns(); pin(x, P(10, 0, 44), P(0, 0, 0)); pin(g, P(-15, 2, 52)); me(P(0, -30, -60), P(0, 0, 60)); };
      frames(40, hold);
    },
    fly: () => hold(),
    eye: (u) => P(-5 + 8 * u, 11, 6), at: () => P(-2, -1, 48), rigid: true, fov: 46,
  },
  closes: {
    seconds: 3.6, words: 'Full: it closes in, still shut',
    set() {
      stage();
      x = spawn('shutter', P(0, 0, 300), P(0, 0, 0));
      x.ai.load = 1;
      hold = () => { only(); guns(); me(P(0, 0, 0), x.flight.position); };
      frames(20, hold);
    },
    fly: () => hold(),
    eye: () => x.flight.position.clone().addScaledVector(F, -30).addScaledVector(R, 12).addScaledVector(U, 6), at: () => x.flight.position, rigid: true, fov: 44,
  },
  throws: {
    seconds: 5, words: 'Then it runs at you and throws it all back',
    set() {
      stage();
      x = spawn('shutter', P(0, 0, 95), P(0, 0, 0));
      x.ai.load = 1;
      hold = () => { only(); guns(); me(P(0, 0, 0), x.flight.position); };
      frames(20, hold);
    },
    fly() { hold(); slow(x.ai.mode === 'opens' ? 0.7 : x.ai.mode === 'bare' || x.ai.mode === 'shuts' ? 0.35 : 1); },
    eye: () => P(15, 8, -24), at: () => x.flight.position.clone().lerp(f.position, 0.35), fov: 46,
  },
  bare: {
    seconds: 4, words: 'Open, its eye is bare: hit it',
    set() {
      stage(); slow(0.4);
      x = spawn('shutter', P(0, 0, 38), P(0, 0, 0));
      x.ai.load = 1;
      hold = (shoot) => { only(); pin(x, P(0, 0, 38), P(0, 0, 0)); me(P(0, -3, 0), P(0, 0, 38)); guns(shoot); };
      frames(400, () => { if (x.ai.mode !== 'opens') hold(false); });
      x.ai.mode = 'opens'; x.ai.timer = 0.7;
    },
    fly: () => hold(true),
    eye: () => P(-13, 6, 8), at: () => P(1, 0, 33), rigid: true, fov: 44,
  },
  planet: {
    seconds: 5.5, words: 'Over the planets the Bloom holds, too',
    set() {
      ground();
      const at = [['striker', P(-17, 4, 52)], ['gunner', P(1, 0, 42)], ['shutter', P(18, -1, 48)]];
      const all = at.map(([role, p]) => [spawn(role, p, P(0, 0, 0)), p]);
      [s, g, x] = cast;
      s.ai.timer = g.ai.timer = 9;
      hold = () => { only(); guns(); me(P(0, -8, 0), P(0, 0, 42)); for (const [e, p] of all) pin(e, p, e === s ? undefined : P(0, -8, 0)); };
      frames(60, hold);
      s.ai.timer = 0.6; g.ai.timer = 0.2;
    },
    fly: () => hold(),
    eye: (u) => P(-12 + 14 * u, 8, -12), at: () => P(0, -1, 46), rigid: true, fov: 42,
  },
};
