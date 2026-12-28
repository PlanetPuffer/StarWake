// The Devilfish (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md): its ten attacks by name, each its sign, its fire and the
// way out of it flown as you would fly it, from where its fire between it and you fills the picture; and a wing shot off.
//
//   npm run film -- devilfish <out>
import { RAY } from '../../../src/sim/devilfishattacks.js';
import { boss, f, inShip, key, nose, point, say, sim, steer, sw, v } from '../kit.js';

const SEED = 19; // a belt, its star far off
const SHAPES = ['ripple', 'whip', 'cross', 'shears', 'noose'];
const UP = () => v(0, 1, 0);
let b, t, way, from, axis, sought = null;
const at = () => b.flight.position;
const its = (x, y, z) => v(x, y, z).applyQuaternion(b.flight.quaternion).add(at());
const toIt = () => at().clone().sub(f.position).normalize();
/** A heavy round of yours into `p`, from where you are. */
const heavy = (p, damage) => { const dir = p.clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: p.clone().addScaledVector(dir, -120), vel: dir.multiplyScalar(900).add(b.flight.velocity), damage, owner: 'player', life: 1, radius: 3 }); };
/** Nobody else comes, and it does nothing else. */
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false; };
const only = () => { alone(); Object.assign(b.ai, { last: Object.keys(b.ai.used), rest: Math.max(b.ai.rest, 1), seeks: 1e9 }); };

/** …nothing but what it is at, and the one that is always after it. */
const pairs = () => { alone(); Object.assign(b.ai, { seeks: 1e9, last: ['lance', ...b.ai.last.filter((w) => w !== 'lance')] }); if (!b.ai.act && !b.ai.then) b.ai.rest = 1e9; };

/** It is in, in its stage `phase`, `ahead` of you in open space. */
function meet({ phase = 3, ahead = 420 } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('devilfish', { n: 10, ahead, sectorSeed: SEED });
  b = sim.boss;
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) if (rock.pos.distanceTo(f.position) < 1500) rock.pos.y -= 4000; // nothing between you and it
  for (const e of [b, ...b.parts]) e.arrival = 0;
  alone();
  b.phase = phase;
  b.ai.wrapped = true;
  b.ai.rest = b.ai.seeks = 1e9;
  point(at());
  f.velocity.copy(nose()).multiplyScalar(45);
  key('Space', false); // what the scene before held down, and spent
  f.boost = 100;
  t = 0; way = null; from = null; axis = null;
}
/** Your ship on, its nose easing to `to`. */
function on(to, ease, throttle = 0.6, fires = true) {
  f.throttle = throttle;
  steer(to, ease);
  sw.input.fire = fires && b.alive && nose().angleTo(toIt()) < 0.14;
}
/** The foremost of its missiles about, kept to while it flies. */
function seeker() {
  if (sought?.active) return sought;
  sought = null;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.grown) sought ??= o; });
  return sought;
}
/** Flown on till its warning of `what` begins, or is `later` seconds old: the scene opens there. */
function until(what, more = {}) {
  meet(more);
  const { ai } = b;
  for (let k = 0; k < 900; k++) {
    if (ai.act?.what === what && ai.act.mode !== 'set') {
      more.as?.(ai.act);
      for (let n = 0; n < (more.later ?? 0) * 20; n++) { only(); on(at(), 0.12, 0.1, false); sw.advance(1 / 20); }
      return;
    }
    alone();
    if (what === 'lance') { // you are on its tail
      ai.last = [];
      f.position.copy(its(0, 12, 300));
      f.velocity.copy(b.flight.velocity);
      point(at());
    } else {
      ai.last = ['lance', ...SHAPES.filter((w) => w !== what)];
      if (!ai.act || (ai.act.what !== what && ai.act.mode === 'set')) Object.assign(ai, { act: null, next: what, rest: 0 });
      on(at(), 0.12, 0.3, false);
    }
    sw.advance(1 / 20);
  }
  throw new Error(`no ${what}`);
}
const ahead = (dir, near = 0.9) => toIt().multiplyScalar(near).add(dir).multiplyScalar(300).add(f.position);
/** The ways out: over or under, still half looking at it; and across, to your right or left. */
const climb = (up) => () => ahead(v(0, up, 0));
const aside = (side, near = 1.4) => () => { way ??= toIt().cross(UP()).normalize().multiplyScalar(side); return ahead(way, near); };
const outBack = () => UP().applyQuaternion(b.flight.quaternion).multiplyScalar(300).add(f.position);
/** A camera that shows the fire between you and it: `back` behind you as it first stood to you, `up` over you and `side` to your right, looking `mix` of the way from you to it. */
const beside = (back, up, side, mix) => ({
  eye: () => { axis ??= toIt().setY(0).normalize(); return f.position.clone().addScaledVector(axis, -back).addScaledVector(axis.clone().cross(UP()), side).add(v(0, up, 0)); },
  at: () => f.position.clone().lerp(at(), mix),
});
/** One attack: you keep your nose on it, `sees` seconds in you take `out`, for `lasts` seconds, then turn on it again; seen as `view` (eye, at) has it. */
const attack = (what, words, seconds, out, { sees = 0.5, lasts = 1.1, more, view, then = '', throttle = 0.1, ease = 0.14 } = {}) => ({
  words, seconds, rigid: true, ...view, set: () => until(what, more),
  fly() {
    t += 1 / 60;
    only();
    if (then && t > sees + lasts) say(then);
    if (t > sees && t < sees + lasts) on(out(), ease, 1, false);
    else on(at(), 0.12, throttle);
  },
});
/** The dark gun's lane, beside you. */
const darkLane = () => { const { act } = b.ai; way ??= toIt().cross(UP()).normalize().multiplyScalar(act?.gap?.[0] ?? 1); return ahead(way, 1.4); };

/** To the middle of its drill's turn as it comes to you, and on with it (as the harness's hands do, tests/raykit.js). */
function toMiddle({ ghost, side, mode, t: into }) {
  const { aside: middle, drift, speed } = RAY.drill, came = (mode === 'do' ? into : 0) - at().distanceTo(f.position) / speed;
  const across = ghost.position.clone().sub(at()).cross(UP()).normalize().multiplyScalar(side);
  const short = middle + drift * Math.max(0, came) - f.position.clone().sub(ghost.position).dot(across);
  on(across.multiplyScalar(short > 0 ? 70 : 5).add(ghost.velocity).setLength(300).add(f.position), 0.2, 1, false);
}

/** The ring seen whole: from over and behind where you first looked. */
const over = { eye: () => { way ??= nose().setY(0).normalize(); return f.position.clone().addScaledVector(way, -430).add(v(0, 420, 0)); }, at: () => f.position.clone().addScaledVector(way ?? nose(), 40) };

export const SCENES = {
  comes: {
    words: 'THE DEVILFISH', seconds: 2.4, rigid: true, set: () => { meet({ phase: 1, ahead: 620 }); f.velocity.set(0, 0, 0); from = its(190, 60, -420); },
    fly() { t += 1 / 60; only(); on(at(), 0.1, 0.1, false); },
    eye: () => from, at,
  },
  drill: attack('drill', 'THE DRILL: it rolls as it fires. Go with the middle of the turn', 4, () => aside(b.ai.act?.side ?? 1, 1.6)(), { sees: 0.7, lasts: 2.8, more: { phase: 1, ahead: 700 }, view: beside(110, 45, 30, 0.6) }),
  ripple: attack('ripple', 'THE RIPPLE: its guns light and fire from root to tip. One stays dark: go there', 4, darkLane, { sees: 0.6, lasts: 0.8, more: { phase: 2, as: (act) => { act.twice = true; } }, view: beside(90, 60, 30, 0.45) }),
  horns: attack('horns', 'THE HORNS: they snap shut, and their lights join across: all between burns', 3.6, climb(-1), { sees: 9, more: { phase: 1, as: (act) => { act.holds = false; } }, view: beside(75, 95, 30, 0.45) }),
  again: attack('horns', 'THEY MISS YOU? They open again and come after you, once or twice. Its arrow blinks at the edge: turn back', 6, () => ahead(v(0, b.ai.act?.missed % 2 ? 1 : -1, 0), 0), { sees: 0.1, lasts: 9, ease: 0.2, more: { phase: 1, as: (act) => { Object.assign(act, { holds: false, snaps: 3 }); } }, view: { rigid: false, seat: true } }),
  lance: attack('lance', 'THE TAIL: behind it, the eye finds you. Late in the fight its beam sweeps: go over it', 3.4, climb(1), { sees: 0.8, lasts: 1.7, more: { phase: 3 }, view: beside(60, 26, 0, 0.6), throttle: 0.8 }),
  whip: attack('whip', 'THE WHIP: its tail lashes over its back, and the fire weaves. Go over it', 3.6, climb(1), { sees: 1.3, lasts: 1.4, more: { phase: 1 }, view: beside(80, 60, -40, 0.45) }),
  cross: attack('cross', 'THE CROSS: a wall that lies, one that stands, one that lies, each laid on you afresh', 4.2, climb(1), { sees: 1.2, lasts: 1, more: { phase: 2 }, view: beside(90, 75, 0, 0.35) }),
  breach: attack('breach', 'THE BREACH: a light under you, then a bar of it. Get off it', 4, aside(1, 0), { sees: 1.7, lasts: 1.5, more: { phase: 2 }, view: { eye: () => { axis ??= toIt().setY(0).normalize(); from ??= f.position.clone().addScaledVector(axis, -330).add(v(0, 60, 0)); return from; }, at: () => f.position.clone().lerp(at(), 0.3) } }),
  noose: {
    words: 'THE NOOSE: it races a ring of fire round you, and pulls it tight', seconds: 5.2, rigid: true, set: () => until('noose', { phase: 2 }),
    fly() { t += 1 / 60; only(); on(nose().setY(0).multiplyScalar(300).add(f.position), 0.1, 0.3, false); },
    ...over,
  },
  broken: {
    words: 'Out of it before it shuts, and it breaks off at once and comes on with the next', seconds: 4.6, rigid: true, set: () => until('noose', { phase: 2 }),
    fly() {
      t += 1 / 60;
      if (b.ai.noose?.dies === null || b.ai.act?.what === 'noose') only();
      else { alone(); Object.assign(b.ai, { next: b.ai.act ? null : 'whip', rest: 0, last: ['noose', 'lance'] }); }
      on(t > 1.5 ? ahead(v(0, 1, 0), 0.3) : nose().setY(0).multiplyScalar(300).add(f.position), 0.12, t > 1.5 ? 1 : 0.3, false);
      key('Space', t > 1.5 && t < 3.2);
    },
    eye: over.eye,
    at: () => { if (t < 2.7) return over.at(); return over.at().lerp(at(), Math.min(1, (t - 2.7) / 0.5)); },
  },
  missiles: {
    words: 'NOW AND THEN, MISSILES from its wings: two to four, whatever else it is at', seconds: 3.6, rigid: true, set: () => { meet({ phase: 3, ahead: 460 }); b.ai.seeks = 0; },
    fly() { t += 1 / 60; const { seeks } = b.ai; only(); b.ai.seeks = t < 0.3 ? 0 : seeks; on(at(), 0.1, 0.2, false); },
    eye: () => { const m = seeker(); return m ? m.pos.clone().addScaledVector(toIt(), -60).add(v(0, 16, 0)).addScaledVector(toIt().cross(UP()), 44) : f.position.clone().addScaledVector(toIt(), -60).add(v(0, 24, 0)); },
    at: () => { const m = seeker(); return m ? m.pos.clone().lerp(at(), 0.3) : at(); },
  },
  shears: attack('shears', 'THE SHEARS: a beam from each horn, closing on you. Climb or dive', 3.6, climb(1), { sees: 1.5, lasts: 1.3, more: { phase: 2 }, view: beside(80, 110, 0, 0.4) }),
  wrap: attack('wrap', 'ITS GREAT MOVE: it rolls on its side and shuts round you. Get out over its back', 4.6, outBack, { sees: 1.6, lasts: 1.5, more: { later: 1.1 }, then: 'Then its joints stand open: hit it', view: beside(190, 90, 100, 0.4) }),
  // From your seat, for `--only held,pair,second`: its glow on you, and one attack straight after another.
  held: {
    words: 'HIT: you glow green, and your shield cannot refill till the glow is gone', seconds: 14, rigid: true, seat: true, hud: 'comms', set: () => { until('whip', { phase: 1 }); sim.invincible = false; },
    fly() { t += 1 / 60; only(); on(at(), 0.12, 0.25, t > 3); },
  },
  pair: {
    words: 'ITS ATTACKS COME IN PAIRS: the cross, then the horns', seconds: 11, rigid: true, seat: true, hud: 'comms', set: () => { until('cross', { phase: 2 }); sim.invincible = false; },
    fly() {
      t += 1 / 60;
      pairs();
      const { act } = b.ai, horns = act?.what === 'horns' && act.mode !== 'set';
      key('Space', horns);
      if (horns) on(ahead(v(0, act.missed % 2 ? -1 : 1, 0), 0.1), 0.2, 1, false);
      else on(at(), 0.12, 0.2);
    },
  },
  second: {
    words: 'OR ITS RING, THEN ITS DRILL: get out of both, and no glow', seconds: 10, rigid: true, seat: true, hud: 'comms', set: () => { until('noose', { phase: 2 }); sim.invincible = false; },
    fly() {
      t += 1 / 60;
      pairs();
      const { act, noose } = b.ai, out = noose && noose.dies === null;
      key('Space', Boolean(out));
      if (out) on(ahead(UP(), 0.3), 0.14, 1, false);
      else if (act?.what === 'drill' && act.ghost) toMiddle(act);
      else on(at(), 0.12, 0.3);
    },
  },
  wing: {
    words: 'SHOOT A WING OFF: fewer guns, and it turns wide that way', seconds: 2.7, rigid: true, set: () => { meet({ phase: 2, ahead: 330 }); sw.advance(1); },
    fly() {
      t += 1 / 60; only(); b.ai.rest = 9; on(at(), 0.1, 0.4);
      if (t > 1 && !way) { way = true; const p = b.parts.find((q) => q.mount.joint === 'wing right'); p.dmg.hull = 1; p.dmg.shield = 0; heavy(p.flight.position, 60); }
    },
    eye: () => its(190, 130, -270), at,
  },
};
