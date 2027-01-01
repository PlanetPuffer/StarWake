// The rogues' cruiser as the game flies it (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md), in three parts: it comes with a
// rogue raid, opens and glides round you with single attacks; under 40% it attacks in pairs, and at 15% it runs; back after three escapes,
// it wears its stripes, plates and cages and pairs its attacks from the start. You weave and shoot, as a player does. The sim flies and
// fights: only where you start, how much hull it has left and where the camera stands are set here.
//
//   npm run film -- rogue-cruiser <out> [--stills] --sound --ratio 1.5
import { f, sector, sim, steer, sw, v } from '../kit.js';

const HUD_WORDS = 84, ROAM_OFF = 250;
let c, t, done, words, eye, at, off, shot, UP, mates;

const once = (what) => !done.has(what) && Boolean(done.add(what));
const nose = () => v(0, 0, -1).applyQuaternion(c.flight.quaternion);

/** A sector's empty space, you in it with nothing to lose, and the cruiser come: `raid` rogue ships with it; `sheath` what it remembers of you. */
function begin({ raid = 0, sheath } = {}) {
  sector(9, { sectorSeed: 7, mix: { kind: 'solo', wing: 0 }, ...(sheath && { sheath }) });
  sim.spawnTimer = Infinity;
  sim.killAllEnemies();
  sim.invincible = true;
  let from;
  mates = [];
  if (raid) {
    const ahead = v(0, 0, -700).applyQuaternion(f.quaternion).add(f.position);
    mates = Array.from({ length: raid }, () => sim.spawnGroup('gunboat', ahead, 1, undefined, undefined, { side: 'rogue' })[0]);
    from = mates[0].flight.position;
  }
  c = sim.callRogueCruiser(9, from ? { from } : {});
  if (!c) throw new Error('the cruiser did not come');
  t = 0; done = new Set(); UP = v(0, 1, 0); eye = v(0, 0, 0); at = v(0, 0, 0); off = null; shot = 'side';
  words = [...document.body.children].find((e) => e.style.zIndex === '99');
}

/** The raid's ships in company beside it, going its way. */
function company() {
  const places = [[-140, 240, -5], [-250, 180, 55], [-150, 150, -15], [-270, 250, 10]]; // between it and the camera
  mates.slice(0, places.length).forEach((mate, i) => {
    const [ahead, aside, up] = places[i];
    const ship = mate.flight, n = nose(), across = n.clone().cross(UP).normalize();
    ship.position.copy(c.flight.position).addScaledVector(n, ahead).addScaledVector(across, aside).addScaledVector(UP, up);
    ship.quaternion.copy(c.flight.quaternion);
    ship.velocity.copy(c.flight.velocity);
  });
}
/** You, as a player flies: your nose on it a little ahead of where it is, weaving, about `ROAM_OFF` from it, firing in bursts. */
function play(shooting = true) {
  const p = c.flight.position, lead = p.clone().addScaledVector(c.flight.velocity, p.distanceTo(f.position) / 420);
  const to = lead.sub(f.position), away = to.length();
  to.normalize().applyAxisAngle(UP, 0.14 * Math.sin((2 * Math.PI * t) / 4.3));
  to.y += 0.07 * Math.sin((2 * Math.PI * t) / 2.9);
  steer(to.add(f.position), 0.12);
  f.throttle = Math.max(0.1, Math.min(1, 0.5 + (away - ROAM_OFF) / 200));
  sw.input.fire = shooting && away < 600 && t % 2.6 < 1.7;
}
/** Its hull held between the two shares, and no part shot off it. */
function held(low, high) {
  const m = c.dmg.hullMax;
  c.dmg.hull = Math.min(high * m, Math.max(low * m, c.dmg.hull));
  for (const p of c.parts) if (p.alive) p.dmg.hull = Math.max(p.dmg.hull, 0.5 * p.dmg.hullMax);
}
/** On, played and unfilmed, till `until()`; it throws if that never comes. */
function warm(until, low, high) {
  for (let i = 0; !until(); i++) {
    if (i === 3600) throw new Error(`it never did that: ${c.fly.state}`);
    held(low, high); play(false); sw.advance(1 / 60); t += 1 / 60;
  }
  t = 0;
}

/**
 * Where the camera stands, from now: `seat`, your own; `side`, off to one side of you and it, both in view; `close`, so far from it
 * (`out` of its nose, side and up), turning slowly round it. Never farther than keeps it large.
 */
const views = {
  side() {
    const line = f.position.clone().sub(c.flight.position), near = Math.min(line.length(), 320);
    line.normalize();
    const mid = c.flight.position.clone().addScaledVector(line, 0.3 * near);
    const across = line.clone().cross(UP).normalize();
    return { at: mid, off: across.multiplyScalar(330 + 0.35 * near).addScaledVector(UP, 110) };
  },
  close({ out: [ahead, aside, up], turn }) {
    const n = nose(), across = n.clone().cross(UP).normalize();
    const way = n.multiplyScalar(ahead).addScaledVector(across, aside).addScaledVector(UP, up);
    return { at: c.flight.position.clone(), off: way.applyAxisAngle(UP, turn) };
  },
};
function look(how, how2) {
  if (how === 'seat') return;
  const got = views[how](how2);
  off = off ? off.lerp(got.off, 0.04) : got.off;
  at.copy(got.at); eye.copy(got.at).add(off);
}
/** From now on seen as `how` (see views), with `say` on the picture. */
function view(scene, how, say, more) {
  shot = how; scene.more = more; off = null;
  scene.seat = how === 'seat';
  document.body.dataset.film = scene.seat ? 'on' : '';
  Object.assign(words.style, scene.seat ? { top: `${HUD_WORDS}px`, bottom: 'auto' } : { top: 'auto', bottom: '40px' });
  words.textContent = say;
}
/** A part of `seconds`: `set` first, then `list`, [from what second, what is done once then]; `each` frame, then the camera. */
const part = (seconds, set, list, each) => ({
  seconds, fov: 50, rigid: true, seat: false,
  set() { set(); this.list = list; },
  fly() {
    this.list.forEach(([from, does], i) => { if (t >= from && once(i)) does(this); });
    each.call(this);
    look(shot, this.more);
    t += 1 / 60;
  },
  eye: () => eye, at: () => at,
});

export const SCENES = {
  raid: part(26, () => {
    begin({ raid: 4 });
    warm(() => c.flight.position.distanceTo(f.position) < 1500, 0.9, 1);
    company();
  }, [
    [0, (s) => view(s, 'close', 'It joins a rogue raid', { out: [-330, 330, 110], turn: 0 })],
    [5, (s) => view(s, 'side', 'It opens, and glides round you on the jets of its fins')],
    [11, (s) => view(s, 'seat', 'Its nose stays on you')],
    [17, (s) => view(s, 'side', 'One attack at a time')],
    [22, (s) => view(s, 'seat', 'One attack at a time')],
  ], function () { held(0.85, 1); play(); if (t < 5) company(); }),
  pairs: part(24, () => {
    begin();
    warm(() => c.fly.state === 'glide' && c.fly.act === 1, 0.36, 0.38);
  }, [
    [0, (s) => view(s, 'seat', 'Under 40% hull: only in pairs')],
    [7, (s) => view(s, 'side', 'Under 40% hull: only in pairs')],
    [12, (s) => view(s, 'seat', 'Two attacks together')],
    [17, (s) => view(s, 'close', 'At 15% it runs', { out: [-120, 400, 120], turn: 0 })],
  ], function () {
    if (t < 17) held(0.3, 0.38); else held(0.13, 0.14);
    play();
    if (t < 16) c.fly.since = Math.min(c.fly.since, 6);
    if (t > 20 && once('left') && !c.fly.leaving) throw new Error(`it did not leave: ${c.fly.state}`);
  }),
  back: part(20, () => {
    begin({ sheath: { escapes: 3, plated: 'energy' } });
    warm(() => c.fly.state === 'glide' && c.fly.act === 1, 0.9, 1);
  }, [
    [0, (s) => view(s, 'close', 'Back after three escapes: a stripe for each', { out: [40, 330, 150], turn: 0 })],
    [4.5, (s) => view(s, 'close', 'Plates against what hurt it most, cages round its engines', { out: [-300, 210, 110], turn: 0 })],
    [9, (s) => view(s, 'seat', 'Paired attacks from the start')],
    [15, (s) => view(s, 'side', 'Paired attacks from the start')],
  ], function () { held(0.75, 1); play(); c.fly.since = Math.min(c.fly.since, 6); }),
};
