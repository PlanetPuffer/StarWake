// The two guns, the Starwake's third relic (docs/superpowers/specs/2026-12-27-standoff-design.md): a half from each navy's
// warship, beside your ship wherever it goes. Here is how they fly, fire and set off their blast, `sim.twoGuns`; there is none of
// it without the relic, and nothing can hit or aim at one. They keep their places by springs in your ship's own frame, so they go
// with it whatever its speed, and swing by how it turns. Nothing here draws from any stream, and flying them allocates nothing.
// Each of `guns` (0 on your left, 1 on your right) has its middle at `pos`, turned `quat`, and the step before's `prev` and
// `prevQuat`; and what its parts do, for the view (0 to 1): `act` its bow out, `kick`, `recoil` its split thrown open, `charge` its
// heat let out, `feed` its light along the coils. `joined`: how far the halves are one gun over your tail.
import { Euler, Quaternion, Vector3 } from 'three';
import { MOUTH } from '../gen/shipkit/twoguns.js';

export const TWO_GUNS = Object.freeze({
  every: 0.5,    // seconds between their shots, taken in turn
  reach: 450,    // the furthest they fire at anything
  shot: 0.005,   // a shot's harm, as a share of what your main gun does in a second if every shot lands
  blast: 0.045,  // …and a blast's
  marked: 3,     // seconds a hit marks what it hit
  wait: 4,       // seconds from one blast to the next at the least
  wide: 10,      // how far from its middle a blast reaches
});

/** A spring `quick` (radians a second) and `loose` (0 rings for ever, 1 never swings past): the same whatever the step. */
function spring(quick, loose) {
  const s = { dt: 0, a: 1, b: 0, c: 0, d: 1 };
  return (dt) => {
    if (dt === s.dt) return s;
    const w = quick * Math.sqrt(1 - loose * loose), e = Math.exp(-loose * quick * dt), cos = e * Math.cos(w * dt), sin = (e * Math.sin(w * dt)) / w;
    s.dt = dt;
    s.a = cos + loose * quick * sin;
    s.b = sin;
    s.c = -quick * quick * sin;
    s.d = cos - loose * quick * sin;
    return s;
  };
}
/** `o[at]`, moving at `o[by]`, on toward `to`. */
function pulled(o, at, by, to, { a, b, c, d }) {
  const off = o[at] - to, v = o[by];
  o[at] = to + a * off + b * v;
  o[by] = c * off + d * v;
}
const PLACE = spring(8, 0.5), TURN = spring(9, 0.55); // how a gun swings about its place, and about its heading

// How it answers your ship, by the ship's own turning (radians a second).
const LATE = 0.13;                 // seconds it is late in a turn, a lean or a climb…
const FAR = [0.5, 1.2, 1];         // …and the most that takes it off its place: out or in, up or down, along
const WIDE = 0.42, TUCK = 0.26;    // a turn throws the outer gun this far out for each radian a second, and tucks the inner in so far…
const WIDE_MOST = 0.8, TUCK_MOST = 0.28; // …and no more
const BANK = 0.15, LEAN = 0.16;     // it banks into a turn, and follows a lean late
const SIDEWAYS = 1.05, INWARD = 0.34, UPWARD = 0.55; // how far its barrel may turn from straight ahead: out, in over your bow, and up or down…
const LEADS = 0.15;                // …and only so far out with nobody to look at, following your stick into a turn
const STEADY = 0.12;               // it fires only with its barrel this near its aim
// A shot.
const KICK = 5.2, FLIP = 1.6;      // how hard it is thrown back, and its muzzle up
const OPENS = 0.05, SHUTS = 0.34;  // its split thrown open and drawn shut…
const RUNS = 0.3;                  // …its light down the coils…
const VENTS = [0.12, 0.62];        // …and its heat let out, from then to then
// Its life of its own.
const OUT_FOR = 3.5;               // seconds its bow stays out after a shot…
const NEAR = 420;                  // …or while an enemy is this near
const GLANCE = 170, GLANCE_FOR = 1.3, GLANCE_REST = 5; // a foe come so near is looked at for so long, and then no other for so long
const CHECK_EVERY = 11, CHECK_FOR = 1.7; // each looks itself over now and then
const FLOURISH = 1.5, QUIET = 1;   // a roll as a fight ends, once it has been over this long
const LAUNCH = 1.1;                // they come out this long after a sector begins

const clamp = (v, most) => Math.min(most, Math.max(-most, v)), ease = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** `v` held softly under `most`. */
const soft = (v, most) => v / (1 + Math.abs(v) / most);
const toward = (v, to, dt, time) => v + (to - v) * (1 - Math.exp(-dt / time));
const mix = (a, b, t) => a + (b - a) * t;

const _q = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ'), _v = new Vector3(), _dir = new Vector3(), _aim = new Vector3(), _to = new Vector3();

const newGun = (i) => ({
  i, side: i ? 1 : -1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0, vyaw: 0, vpitch: 0, vroll: 0,
  pos: new Vector3(), prev: new Vector3(), quat: new Quaternion(), prevQuat: new Quaternion(),
  act: 0, kick: 0, recoil: 0, charge: 0, feed: 0, fired: -Infinity, looks: null, until: 0, rests: 0,
});

/**
 * The pair about `sim`'s player, their places as `berth` has them (gen/shipkit/gunberth.js). `io`: `lead(from, ship, speed, out)` where to aim
 * to meet it, `fire(gun, from, dir, damage)` a shot away (false if there is no room for one), `blast(at, wide, damage)`, `fair(ship)` whether they may
 * fire on it, `foe(ship)` whether it is an enemy about, `floor(x, z)` the ground or null, `apart` how far off your guns meet with no target.
 */
export function createTwoGuns(sim, berth, io) {
  const { player } = sim, guns = [newGun(0), newGun(1)], was = new Quaternion().copy(player.flight.quaternion), marks = [];
  let next = 0, cool = 0, folded = 1, shed = 0, fought = -Infinity, over = -Infinity, look = 0, ready = 0, power = 0; // (`power`: what your main gun does in a second if every shot lands)
  const pair = {
    guns, marks,
    /** How far they are joined over your tail, 0 to 1. */
    joined: 1,
    /** Its own clock: seconds stepped. It goes on through a jump, when the sim stands still and the view alone steps the pair (render/twoguns.js `tow`). */
    time: 0,
    /** Whether your ship is being taken into a jump: they join. */
    towed: false,
    /** Your ship has changed (aboard a capital): `places` beside the one you have now. */
    beside(places) { berth = places; },
    /** The mouth of gun `i` in the world, into `out`. */
    mouth: (i, out) => out.set(guns[i].side * MOUTH[0], MOUTH[1], MOUTH[2]).applyQuaternion(guns[i].quat).add(guns[i].pos),
    /** One of gun `i`'s shots has hit `ship` at `at`: marked by both, it sets off the blast. */
    struck(i, ship, at) {
      let mine = null, other = null;
      for (const m of marks) if (m.ship === ship && m.until > pair.time) m.i === i ? (mine = m) : (other = m);
      if (other && ship.alive && pair.time < ready) other.until = pair.time + TWO_GUNS.marked; // (held while the blast is not ready)
      else if (other && pair.time >= ready) {
        ready = pair.time + TWO_GUNS.wait;
        for (const m of marks) if (m.ship === ship) m.until = 0;
        io.blast(at, TWO_GUNS.wide, power * TWO_GUNS.blast);
        return;
      }
      if (!ship.alive) return;
      mine ??= marks.find((m) => m.until <= pair.time) ?? (marks.push({ i, ship, since: 0, until: 0 }), marks.at(-1));
      if (mine.until <= pair.time) mine.since = pair.time;
      Object.assign(mine, { i, ship, until: pair.time + TWO_GUNS.marked });
    },
    /** One step: `controls` yours, `shot` your main gun's as it is now (guns.js primaryShot). */
    step(dt, controls, shot) {
      const f = player.flight;
      pair.time += dt;
      power = (shot.damage * shot.pellets) / shot.period;
      // How your ship turned, in its own frame.
      _q.copy(was).invert().multiply(f.quaternion);
      was.copy(f.quaternion);
      const k = (2 * Math.sign(_q.w || 1)) / dt, nose = clamp(_q.x * k, 4), turn = clamp(_q.y * k, 4), lean = clamp(_q.z * k, 5);
      const flies = player.alive && !player.landing && !pair.towed && pair.time > LAUNCH;
      pair.joined = Math.min(1, Math.max(0, pair.joined + (flies ? -dt : dt) / 0.9));
      shed = toward(shed, flies && f.boosting ? 1 : 0, dt, 0.16);
      folded = toward(folded, player.wings && !player.wings.open ? 1 - player.wings.t : 0, dt, 0.07); // (out of a blade's way as it starts to open, in only as it folds)
      const close = player.wings ? Math.min(shed, folded) : shed; // (never in under blades still open)
      const j = ease(pair.joined), free = 1 - j, fires = flies && pair.joined < 0.05 && controls.fire && !player.cloaked;

      // Whom they see: an enemy near keeps them open, and one that comes close is glanced at.
      look -= dt;
      if (look <= 0) {
        look = 0.25;
        for (const e of sim.enemies) {
          if (!io.foe(e)) continue;
          const far = e.flight.position.distanceTo(f.position);
          if (far > NEAR + e.radius) continue;
          fought = pair.time;
          if (far > GLANCE + e.radius || e === player.target || free < 1) continue;
          _v.copy(e.flight.position).sub(f.position).applyQuaternion(_q.copy(f.quaternion).invert());
          const g = guns[_v.x < 0 ? 0 : 1];
          if (_v.z > 0.6 * far || g.rests > pair.time || g.looks === e) continue; // (behind you it cannot turn to it)
          g.looks = e;
          g.until = pair.time + GLANCE_FOR;
          g.rests = g.until + GLANCE_REST;
        }
      }
      if (fought > over && pair.time - fought > QUIET) over = pair.time;

      // What they aim at: your target, led, while it is in reach; else where your own guns point (and with those at rest, where you steer).
      const t = player.target, held = t?.alive && io.fair(t) && !player.cloaked && t.flight.position.distanceTo(f.position) - t.radius <= Math.min(TWO_GUNS.reach, shot.speed * shot.life);
      _aim.set(0, 0, -1).applyQuaternion(f.quaternion);

      cool = Math.max(0, cool - dt);
      let away = null;
      for (let n = 0; n < 2; n++) {
        const g = guns[n], s = g.side, wide = 1 - 0.7 * shed;
        const rolls = Math.min(1, Math.max(0, (pair.time - over - 0.25 * n) / FLOURISH)); // the fight over, one after the other
        g.prev.copy(g.pos);
        g.prevQuat.copy(g.quat);
        // Its place, and what your flying does to it: late by as far as you have turned, the outer one thrown wide.
        let x = s * mix(mix(berth.out[0], berth.folded[0], folded), berth.stream[0], close), y = mix(mix(berth.out[1], berth.folded[1], folded), berth.stream[1], close), z = mix(mix(berth.out[2], berth.folded[2], folded), berth.stream[2], close);
        const outer = s * turn > 0, swing = outer ? Math.min(WIDE_MOST, WIDE * Math.abs(turn)) : -Math.min(TUCK_MOST, TUCK * Math.abs(turn));
        const lateX = soft((y * lean - z * turn) * LATE, FAR[0]), lateY = soft((z * nose - x * lean) * LATE - 0.5 * nose * free, FAR[1]), lateZ = soft((x * turn - y * nose) * LATE, FAR[2]);
        const inward = s * lateX < 0 ? 0.3 : 1; // (what would bring it in on your hull is let through less)
        const aside = -s * g.yaw * (g.yaw * s < 0 ? 1.8 : -0.9) + 0.9 * Math.max(0, Math.abs(g.roll) - 0.25); // turned aside or rolled, it moves out for its tail, its barrel or its bow, which come in
        const at = pair.time + 40 * n, idle = free * (1 - shed);
        x += (s * (swing * wide + aside) + lateX * inward) * free + s * idle * (0.05 + 0.05 * Math.sin(0.71 * at));
        y += lateY * free + idle * (0.12 * Math.sin(0.93 * at) + 0.05 * Math.sin(2.3 * at));
        z += lateZ * free + idle * 0.12 * Math.sin(0.57 * at + 1);
        // Joining, they rise first and then come in over the tail.
        const up = Math.sin((Math.PI / 2) * j);
        x = mix(x, s * berth.joined[0], j * j);
        y = mix(y, berth.joined[1], up) + berth.arch * Math.sin(Math.PI * j);
        z = mix(z, berth.joined[2], up);
        // Where it looks.
        let yaw = 0, pitch = 0, roll = (BANK * turn - LEAN * lean) * (free * 0.85 + 0.15), sure = false;
        if (free > 0) {
          pair.mouth(n, _v);
          const glance = g.looks && pair.time < g.until && g.looks.alive && !fires;
          if (glance) _dir.copy(g.looks.flight.position).sub(g.pos);
          else if (held && io.lead(_v, t, shot.speed, _to)) _dir.copy(_to).sub(_v);
          else _dir.copy(fires || controls.aimDir.lengthSq() < 1e-9 ? _aim : controls.aimDir).multiplyScalar(io.apart).add(f.position).sub(_v);
          _to.copy(_dir).applyQuaternion(_q.copy(f.quaternion).invert());
          const wantYaw = Math.atan2(-_to.x, -_to.z), wantPitch = Math.atan2(_to.y, Math.hypot(_to.x, _to.z));
          yaw = s * Math.min(INWARD, Math.max(glance || held ? -SIDEWAYS : -LEADS, s * wantYaw)); // (to the left is over your bow for the right one)
          pitch = clamp(wantPitch, UPWARD);
          sure = !glance && Math.abs(yaw - wantYaw) < 1e-6 && Math.abs(pitch - wantPitch) < 1e-6;
          yaw = (yaw - turn * 0.1) * free * (1 - 0.8 * shed);
          pitch = (pitch - nose * 0.1) * free * (1 - 0.8 * shed);
        }
        // Left alone it looks itself over: out to its side and back, its breech let open and shut.
        const calm = idle > 0.9 && pair.time - fought > OUT_FOR && rolls === 1, turnOf = (pair.time + n * (CHECK_EVERY / 2)) % CHECK_EVERY / CHECK_FOR;
        const check = calm && turnOf < 1 ? Math.sin(Math.PI * turnOf) : 0;
        if (check > 0) { yaw -= s * 0.5 * check * Math.sin(Math.PI * turnOf); roll -= s * 0.5 * check; }

        const place = PLACE(dt), heading = TURN(dt);
        pulled(g, 'x', 'vx', x, place);
        pulled(g, 'y', 'vy', y, place);
        pulled(g, 'z', 'vz', z, place);
        pulled(g, 'yaw', 'vyaw', yaw, heading);
        pulled(g, 'pitch', 'vpitch', pitch, heading);
        pulled(g, 'roll', 'vroll', roll, heading);
        // The fight over, once round about its own middle, swung wide for it.
        const spun = rolls < 1 ? ease(rolls) : 0, clear = rolls < 1 ? Math.sin(Math.PI * rolls) * free : 0;
        g.quat.copy(f.quaternion).multiply(_q.setFromEuler(_e.set(g.pitch, g.yaw, g.roll - s * 2 * Math.PI * spun * free)));
        g.pos.set(g.x + s * 0.9 * clear, g.y + 0.35 * clear, g.z).applyQuaternion(f.quaternion).add(f.position);
        const ground = io.floor?.(g.pos.x, g.pos.z);
        if (ground !== undefined && ground !== null && g.pos.y < ground + 1.6) { // over ground its side would dip it into, it rises
          g.pos.y = ground + 1.6;
          _v.copy(g.pos).sub(f.position).applyQuaternion(_q.copy(f.quaternion).invert());
          g.x = _v.x;
          g.y = _v.y;
          g.z = _v.z;
        }

        const since = pair.time - g.fired;
        g.act = toward(g.act, j > 0.5 || since < OUT_FOR || (pair.time - fought < OUT_FOR && shed < 0.5) || rolls < 1 ? 1 : 0, dt, 0.13);
        g.kick = since < 0.03 ? since / 0.03 : Math.exp(-(since - 0.03) / 0.13);
        g.recoil = since < OPENS ? since / OPENS : 1 - ease((since - OPENS) / SHUTS);
        g.feed = since < RUNS ? 0.9 * Math.sin((Math.PI * since) / RUNS) : 0;
        g.charge = Math.max(0.6 * check, since > VENTS[0] && since < VENTS[1] ? Math.sin((Math.PI * (since - VENTS[0])) / (VENTS[1] - VENTS[0])) : 0);
        if (n === next && fires && sure && cool === 0 && Math.abs(g.yaw - yaw) < STEADY && Math.abs(g.pitch - pitch) < STEADY) away = g;
      }
      if (!away) return;
      pair.mouth(away.i, _v);
      if (held && io.lead(_v, t, shot.speed, _to)) _dir.copy(_to).sub(_v).normalize();
      else _dir.copy(_aim).multiplyScalar(io.apart).add(f.position).sub(_v).normalize();
      if (!io.fire(away.i, _v, _dir, power * TWO_GUNS.shot)) return;
      away.fired = pair.time;
      away.vz += KICK;
      away.vpitch += FLIP;
      away.vyaw -= away.side * 0.5 * FLIP;
      next = 1 - next;
      cool = TWO_GUNS.every;
    },
  };
  for (const g of guns) {
    [g.x, g.y, g.z] = [g.side * berth.joined[0], berth.joined[1], berth.joined[2]];
    g.quat.copy(player.flight.quaternion);
    g.prevQuat.copy(g.quat);
    g.pos.set(g.x, g.y, g.z).applyQuaternion(g.quat).add(player.flight.position); // (a sector is drawn, in the tunnel, before its first step)
    g.prev.copy(g.pos);
  }
  return pair;
}
