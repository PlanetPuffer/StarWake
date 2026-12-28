// Starfall, the Starwake's own ability (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md): while it runs
// your main gun fires by itself and its shots hang in a loose shell about you; then all of them fall on your target at
// once. Here is the shell: where each shot hangs and what it will be when it leaves. The world lays the shots in it as
// the gun fires and lets them go (world.js firePrimary, stepStarfall, starfall). Nothing is allocated once it is made.
import { Vector3 } from 'three';

/**
 * The guns that throw no shot that could hang (a beam, an arc, a stream), and the mote each lays in the shell instead: a
 * pull's harm in one shot of its own colour.
 */
export const MOTES = Object.freeze({ beamcarbine: 'beammote', arccaster: 'arcmote', acidsprayer: 'acidmote' });
/** How fast a mote falls. It lives as long as its gun's reach takes it. */
export const MOTE_SPEED = 700;

/** How hard a falling shot bends (radians a second): enough to follow a ship flying straight, not one that breaks hard. A Needle dart bends as it always does. */
export const FALL_TURN = 0.25;
/** One whose target is gone before it gets there bends this hard to the next foe before it (within AGAIN_WIDE of its flight, as a cosine). */
export const AGAIN_TURN = 1.2, AGAIN_WIDE = 0.8;

/** The shell: how far out its shots hang (beyond the hull's radius, the nearest and the farthest), and how long a shot takes to settle in its place. */
const NEAR = 5, FAR = 13, SETTLE = 0.16;
/** It breathes: this share out and in, a breath each this many seconds. */
const BREATH = 0.09, BREATH_TIME = 1.5;
/** No shot hangs within this of the line of your nose, before or behind (the cosine): your sights and the camera's view stay clear. */
const CLEAR = 0.78;

/** Where shot `k` of a shell hangs, as a unit vector in the ship's frame and how far out it is (0 nearest, 1 farthest): spread evenly at any count, never in rows. */
function spotOf(k) {
  const u = ((k + 0.5) * 0.7548776662) % 1, v = ((k + 0.5) * 0.5698402910) % 1, w = ((k + 0.5) * 0.3247179572) % 1;
  const z = (2 * u - 1) * CLEAR, round = Math.sqrt(1 - z * z), a = 2 * Math.PI * v;
  return { out: new Vector3(round * Math.cos(a), round * Math.sin(a), z), far: w };
}

/** An empty shell of at most `most` shots. `at` is the point its shots turn to; each slot's `off` where it hangs, from your middle; `aged` how long it has. */
export const createShell = (most) => ({
  count: 0, laid: 0, age: 0, at: new Vector3(),
  shots: Array.from({ length: most }, (_, k) => ({
    ...spotOf(k), off: new Vector3(), aged: 0, wide: false, x: 0, y: 0, damage: 0, speed: 0, life: 0, kind: 'bolt', damageKind: null, pierce: 1, turn: 0, seek: 0,
    leaps: 0, leap: 0, falloff: 0, bounces: 0, bounce: null, taper: null,
  })),
});

export function emptyShell(shell) {
  shell.count = shell.laid = shell.age = 0;
}

/**
 * One of the gun's shots stops in `shell`, having left the ship at `off` from its middle: `shot` as guns.js primaryShot
 * has it, doing `damage`, or with `mote` a mote of that kind; `wide` is where it lies in its gun's cone (guns.js
 * scatterPattern: a pellet's), which it keeps as it falls, or null for the middle. A full shell takes the shot's harm into those there, in turn.
 */
export function layShot(shell, off, shot, damage, mote = null, wide = null) {
  const s = shell.shots[shell.laid++ % shell.shots.length];
  if (shell.laid > shell.shots.length) {
    s.damage += damage;
    return;
  }
  shell.count++;
  s.off.copy(off);
  s.aged = 0;
  s.damage = damage;
  s.speed = mote ? MOTE_SPEED : shot.speed;
  s.life = (shot.life * shot.speed) / s.speed;
  s.kind = mote ?? shot.kind;
  s.wide = wide !== null;
  s.x = wide ? wide.x : 0;
  s.y = wide ? wide.y : 0;
  s.damageKind = shot.damageKind;
  s.pierce = shot.pierce;
  s.turn = shot.turn;
  s.seek = shot.seek;
  s.leaps = shot.leaps;
  s.leap = shot.leap;
  s.falloff = shot.falloff;
  s.bounces = shot.bounces;
  s.bounce = shot.bounce;
  s.taper = mote ? null : shot.taper;
}

const _spot = new Vector3();
/** The shell a step on about `ship`: each shot eases to its place, which turns with the ship a little behind it. */
export function stepShell(shell, ship, dt) {
  shell.age += dt;
  const share = 1 - Math.exp(-dt / SETTLE), breath = 1 + BREATH * Math.sin((2 * Math.PI * shell.age) / BREATH_TIME);
  for (let k = 0; k < shell.count; k++) {
    const s = shell.shots[k];
    s.aged += dt;
    _spot.copy(s.out).applyQuaternion(ship.flight.quaternion).multiplyScalar((ship.radius + NEAR + (FAR - NEAR) * s.far) * breath);
    s.off.lerp(_spot, share);
  }
}
