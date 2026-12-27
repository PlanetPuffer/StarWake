// The Keep's own attacks (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1). It has no front: wherever you are two
// of its five guns bear on you, its flak bursts where you are going, and missiles from its crown come round after you. Its guns can
// be shot out. They find the marks of all of it: where none of them bears, its flak and its crown are blind too, until it has turned
// its good ones to you, slowly. What is gone of them is a gap in its wheel of fire, and each goes up with its store, which breaks half
// of each knee beside it (walkerfight.js). What it has besides is every walker's: walkerattacks.js, which works this.
import { Vector3 } from 'three';
import { onBody } from '../gen/walkergait.js';
import { hypot3 } from './hypot.js';

const SWINGS = 3;       // its flak is laid this fast (radians a second)
const LOW = -0.4;       // it goes for nobody seen further under it than this (radians)
const MINDS = 5;        // so long with fewer than two of its guns on you, and it begins to turn
const HURRY = 15;       // …and this long after that to hurry: by its own pace again every FASTER seconds, FASTEST times it at the most, so that it finds all but one who keeps exact pace ahead of it, close in
const FASTER = 4, FASTEST = 6;
const LOOK = 0.05;      // it feels round itself in steps of this
const OUT = 0.75;       // its missiles leave its crown leaning out this much
const around = (a) => a - 2 * Math.PI * Math.floor(a / (2 * Math.PI)); // 0 up to a whole turn
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * - `flak`: `lays` before it fires a ring stands where its mark will be if it flies on as it does, and shells burst there `blast` wide as it closes; once `twice` knees are gone a
 *   second stands where it would be if it flew straight.
 * - `salvo`: `count` missiles from its crown, one more for each knee gone, `most` at the most, one every `every`; no quicker to turn (`turn`) than a ship flown hard, as fast as brings them there `within` so long,
 *   and then no wider in their turn than `tight`.
 * - `wheel`, once a knee is gone: its guns lit and laid as high as its mark, a red line from each, their height stopped for the last `hold`; then every one it still has fires as it
 *   swings, `sweep` round in `lasts`, one way or the other, so that the five between them go right round. They rise and dip after you, but only `climbs` a second (radians):
 *   get over or under them, or be where a gun is gone.
 */
export const KEEP = {
  guns: { to: 650, rest: 2.4, warn: 0.5, shots: 5, every: 0.14, speed: 260, spread: 1, damage: 9, reads: true },
  flak: { to: 1500, rest: 4.2, warn: 1.3, lays: 1.2, speed: 620, size: 1.7, blast: 30, damage: 30, twice: 2 },
  salvo: { to: 1500, rest: 9, warn: 1.5, damage: 25, turn: 0.6, tight: 140, count: 3, most: 5, every: 0.14, within: 4.5 },
  wheel: { to: 520, rest: 6, warn: 1.7, hold: 0.5, sweep: 1.32, lasts: 3.2, every: 0.045, climbs: 0.3, speed: 320, size: 1.6, spread: 0.6, damage: 40 },
};

/** What works them for walker `w`, of walkerattacks.js createAttacks' `kit`. `attacks.salvo` is the share of its missiles gone, `attacks.wheel` its fire under way: `{ t, way }`, `attacks.blind()` whether it has a side with no gun. */
export function keepsOwn({ w, io, attacks, table, lit, MAY, turrets, begins, meant, done, lay, mouth, soon, round, steep, off, bears, from: _from, way: _way, to: _to }) {
  const { plan, gait } = w, gun = plan.guns.findIndex((g) => g.kind === 'flak'), marks = [new Vector3(), new Vector3()], up = [0, 0, 0], high = new Vector3(), then = { position: null };
  const beams = turrets.map(() => ({ from: new Vector3(), to: new Vector3(), t: 0, stopped: false }));
  const rack = { left: 0, next: 0, who: null, sent: 0 };
  let bursts = 0, tubes = 0, due = 0, shots = 0, side = 1, pitch = 0, quiet = 0, heads = 0; // `heads`: the way it is turning, 1 left
  attacks.salvo = 0;
  attacks.wheel = null;
  /** Whether there is a way round it now where no gun of its bears. */
  attacks.blind = () => { for (let a = 0; a < 2 * Math.PI; a += LOOK) if (bears(a) === 0) return true; return false; };
  /** Whether any of its guns bears on `f`: they find its crown's and its flak's marks, but with none left its flak looks out for itself. */
  const finds = (f) => bears(round(f)) > 0;
  MAY.flak = (f) => off(f) <= table.flak.to && steep(f) >= LOW && (finds(f) || standing() === 0);
  MAY.salvo = (f) => off(f) <= table.salvo.to && finds(f);
  MAY.wheel = (f) => off(f) <= table.wheel.to;
  /** Whether fewer of its guns bear on `f` than could. */
  const short = (f) => bears(round(f)) < Math.min(2, standing());
  const standing = () => { let n = 0; for (const i of turrets) if (w.guns[i].alive) n++; return n; };

  function flak(dt) {
    const F = table.flak;
    if (lit.flak < 0) {
      bursts = 0;
      return void begins('flak', dt);
    }
    const who = meant('flak');
    lit.flak += dt;
    if (bursts === 0) {
      if (lit.flak < F.warn - F.lays) return;
      if (!who) return done('flak');
      const t = F.lays + off(who.flight) / F.speed;
      marks[0].copy(soon(who, t));
      marks[1].copy(who.flight.position).addScaledVector(who.flight.velocity, t);
      bursts = gait.broken >= F.twice ? 2 : 1;
      for (let k = 0; k < bursts; k++) {
        marks[k].y = Math.max(marks[k].y, io.ground(marks[k].x, marks[k].z) + 4);
        mouth(gun, k * 2);
        io.ring(marks[k], F.blast, F.lays + _from.distanceTo(marks[k]) / F.speed);
      }
    }
    lay(gun, marks[0], SWINGS, dt);
    if (lit.flak < F.warn) return;
    for (let k = 0; k < bursts; k++) {
      mouth(gun, k * 2);
      const far = _from.distanceTo(marks[k]);
      io.shell(_from, _way.copy(marks[k]).sub(_from).divideScalar(far), F, far / F.speed);
      io.tell('fired', _from, null, { gun: 'flak', way: _way.clone() });
    }
    w.kicked = io.now();
    done('flak', off({ position: marks[0] }) / F.speed);
  }

  /** The next of its missiles, out of the tube after the last one's. */
  function launch(who, S) {
    const [x, y, z] = onBody(gait, plan.missiles[tubes], up), { m } = gait, a = plan.missiles[tubes], l = hypot3(a[0], 0, a[2]);
    tubes = (tubes + 1) % plan.missiles.length;
    const u = (a[0] / l) * OUT, v = (a[2] / l) * OUT;
    _way.set(m[0] * u + m[1] + m[2] * v, m[3] * u + m[4] + m[5] * v, m[6] * u + m[7] + m[8] * v).normalize();
    io.missile(_from.set(x, y, z).addScaledVector(_way, 6), _way, S.damage, who, off(who.flight) / S.within, Math.max(S.turn, off(who.flight) / S.within / S.tight));
    io.tell('fired', _from, null, { gun: 'salvo', way: _way.clone() });
  }
  function salvo(dt) {
    const S = table.salvo;
    if (rack.left > 0) { // on its way out, whatever becomes of the rest
      rack.next -= dt;
      if (rack.next > 0) return;
      if (rack.who.alive) launch(rack.who, S);
      rack.next += S.every;
      attacks.salvo = 1 - --rack.left / rack.sent;
      return;
    }
    if (lit.salvo < 0) return void begins('salvo', dt);
    const who = meant('salvo');
    lit.salvo += dt;
    attacks.salvo = 0;
    if (lit.salvo < S.warn) return;
    if (who) Object.assign(rack, { who, next: 0, left: Math.min(S.most, S.count + gait.broken), sent: Math.min(S.most, S.count + gait.broken) });
    done('salvo', 6);
  }

  function wheel(dt) {
    const S = table.wheel, going = attacks.wheel;
    if (!going && lit.wheel < 0) {
      if (gait.broken === 0 || !begins('wheel', dt, lit.guns < 0 && standing() > 0)) return;
      side = -side;
      return;
    }
    if (!going) {
      const who = meant('wheel');
      if (standing() === 0) { // the last of them shot out as they wound up
        attacks.lines.length = 0;
        return void done('wheel');
      }
      lit.wheel += dt;
      if (who && lit.wheel < S.warn - S.hold) pitch = over(who, 0);
      swing(-S.sweep / 2, dt, SWINGS);
      attacks.lines.length = 0;
      if (lit.wheel < S.warn) {
        turrets.forEach((i, k) => { // where each will begin, and how high
          if (!w.guns[i].alive) return;
          mouth(i, 0);
          beams[k].from.copy(_from);
          beams[k].to.copy(_from).addScaledVector(_way, S.to);
          beams[k].stopped = lit.wheel >= S.warn - S.hold;
          attacks.lines.push(beams[k]);
        });
        return;
      }
      attacks.wheel = { t: 0, way: side };
      due = 0;
      return;
    }
    going.t += dt;
    const who = meant('wheel'); // whom it warned: its mark is theirs till it stops
    if (who) pitch += clamp(over(who, off(who.flight) / S.speed) - pitch, -S.climbs * dt, S.climbs * dt);
    swing(S.sweep * (going.t / S.lasts - 0.5), dt, Infinity);
    for (; due <= going.t && due < S.lasts; due += S.every) {
      for (const i of turrets) if (w.guns[i].alive) { // a mouth at a time
        mouth(i, shots % 2);
        io.bolt(_from, io.spread(_way, S.spread, _to), S);
      }
      if (shots++ % 2 === 0 && standing() > 0) io.tell('fired', _from, null, { gun: 'wheel', way: _way.clone() });
    }
    if (going.t < S.lasts && standing() > 0) return;
    attacks.wheel = null;
    done('wheel');
  }
  /** How steeply over it `who` will be in `t` seconds (radians). */
  const over = (who, t) => (t > 0 ? steep(((then.position = soon(who, t)), then)) : steep(who.flight));
  /** Every gun it has turned `by` from its rest, the way the wheel goes, and as high as it is to fire. */
  function swing(by, dt, fast) {
    for (const i of turrets) {
      const g = plan.guns[i], dial = w.aim[i], most = fast === Infinity ? Infinity : fast * dt;
      dial.yaw += clamp(g.rest + side * by - dial.yaw, -most, most);
      dial.pitch += clamp(clamp(pitch, -g.dip, g.lift) - dial.pitch, -SWINGS * dt, SWINGS * dt);
    }
  }

  return {
    step(dt) {
      flak(dt);
      salvo(dt);
      wheel(dt);
    },
    follow(dt) {
      const { prey } = attacks;
      quiet = prey && short(prey.flight) ? quiet + dt : 0;
      if (quiet === 0) heads = 0;
      if (prey && lit.flak < 0) lay(gun, high.copy(prey.flight.position), SWINGS / 3, dt);
      const dial = w.aim[gun];
      if (Math.abs(dial.yaw) > Math.PI) dial.yaw -= 2 * Math.PI * Math.sign(dial.yaw); // it turns right round
    },
    mark: () => null,
    /** Nothing to turn for while `f` is under its guns, and a while after: then round to where two of them bear, or as many as it has, the shorter way as it begins and that way till it is there. */
    off(f) {
      if (quiet < MINDS) return 0;
      const at = round(f), most = Math.min(2, standing());
      let least = Infinity, way = 0;
      for (const i of turrets) if (w.guns[i].alive) for (let s = -1; s < 2; s += 2) { // the first of its guns to come round with which there are enough
        if (heads === -s) continue;
        const d = around(s * (at - plan.guns[i].rest) - plan.guns[i].arc) + LOOK;
        if (d < least && bears(at - s * d) >= most) [least, way] = [d, s];
      }
      if (way !== 0) return (heads = way) * least;
      return 0;
    },
    haste: () => clamp(1 + (quiet - MINDS - HURRY) / FASTER, 1, FASTEST),
    still: () => lit.wheel >= 0 || attacks.wheel !== null,
    busy: () => lit.wheel >= 0 || attacks.wheel !== null,
    end() {
      rack.left = attacks.salvo = attacks.lines.length = quiet = heads = 0;
      attacks.wheel = null;
    },
  };
}
