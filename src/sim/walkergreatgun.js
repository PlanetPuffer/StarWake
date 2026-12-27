// The siege gun's own attacks (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 1), all from its one great
// gun, which it turns its whole body to lay: a shell from far off, a cone of small rounds near by. What it has besides is every
// walker's: walkerattacks.js, which works this.
import { Vector3 } from 'three';

const AIMS = 1.5;     // it is laid this fast (radians a second)
const PULLED = 0.35;  // one of its is begun with its mark this much further round than it reaches: it turns onto it…
const HIGHER = 0.05;  // …and this much higher
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * - `shell`: a line follows its mark and stops for the last `hold` of the warning, then one shell down it, to burst `blast` wide where
 *   its mark will be. Once `twice` knees are gone a second comes `again` later, its own line stopping for the last `stops`.
 * - `cone`: `to` off its mouth, `rounds` of the same barrel's, spread `spread` degrees each way, thickest in the middle.
 */
export const GREAT_GUN = {
  shell: { from: 150, to: 1500, rest: 4.4, warn: 2.6, hold: 0.7, speed: 600, blast: 30, damage: 44, twice: 2, again: 0.9, stops: 0.4 },
  cone: { from: 0, to: 260, rest: 4, warn: 1.1, rounds: 16, spread: 9, speed: 320, size: 1.4, damage: 9 },
  guns: { to: 500, rest: 3, warn: 0.5, shots: 4, every: 0.14, speed: 240, spread: 1, damage: 6 },
};

/** What works them for walker `w`, of walkerattacks.js createAttacks' `kit`. `attacks.lines` are its red lines. */
export function greatGun({ w, io, attacks, table, lit, MAY, great, begins, meant, done, lay, mouth, soon, round, steep, off, from: _from, way: _way, to: _to }) {
  const { plan, gait } = w, gun = plan.guns[great];
  /** Whether its great gun can be brought onto `f`, or nearly: before it, and no higher than its barrel lifts. */
  const ahead = (f) => Math.abs(round(f)) < gun.arc + PULLED && steep(f) < gun.lift + HIGHER;
  MAY.shell = (f) => off(f) >= table.shell.from && off(f) <= table.shell.to && ahead(f);
  MAY.cone = (f) => {
    mouth(great, 0);
    return _from.distanceTo(f.position) <= table.cone.to && ahead(f);
  };

  /** A red line of its great gun's, `t` before its shot, that stops for the last `stops`. */
  const line = (t, stops) => attacks.lines.push({ from: new Vector3(), to: new Vector3(), t, stops, stopped: false, far: table.shell.from });

  function shells(dt) {
    const S = table.shell;
    if (attacks.lines.length === 0) {
      if (begins('shell', dt, lit.cone < 0)) line(S.warn, S.hold);
      return;
    }
    const l = attacks.lines[0], who = meant('shell');
    lit.shell += dt;
    l.t -= dt;
    mouth(great, 0);
    l.from.copy(_from);
    if (!l.stopped && who) {
      soon(who, Math.max(0, l.t) + l.from.distanceTo(who.flight.position) / S.speed);
      l.far = clamp(l.from.distanceTo(_to), 60, S.to * 1.1);
      lay(great, _to, AIMS, dt);
      mouth(great, 0);
    }
    l.to.copy(l.from).addScaledVector(_way, l.far);
    if (!l.stopped && l.t <= l.stops) {
      l.stopped = true;
      io.ring(l.to, S.blast, l.t + l.far / S.speed);
    }
    if (l.t > 0) return;
    attacks.lines.length = 0;
    io.shell(l.from, _way, S, l.far / S.speed);
    w.kicked = io.now();
    io.tell('fired', l.from, null, { gun: 'shell', way: _way.clone() });
    if (gait.broken >= S.twice && !l.second) {
      line(S.again, S.stops);
      attacks.lines[0].second = true;
      return;
    }
    done('shell', l.far / S.speed);
  }

  function cones(dt) {
    const C = table.cone;
    if (lit.cone < 0) return void begins('cone', dt, attacks.lines.length === 0);
    const who = meant('cone');
    lit.cone += dt;
    if (who) {
      mouth(great, 0);
      soon(who, Math.max(0, C.warn - lit.cone) + _from.distanceTo(who.flight.position) / C.speed);
      lay(great, _to, AIMS, dt);
    }
    if (lit.cone < C.warn) return;
    mouth(great, 0);
    for (let i = 0; i < C.rounds; i++) io.bolt(_from, io.spread(_way, (C.spread * (i + 1)) / C.rounds, _to), C); // thickest at its middle
    w.kicked = io.now();
    io.tell('fired', _from, null, { gun: 'cone', way: _way.clone() });
    done('cone');
  }

  return {
    step(dt) {
      cones(dt); // near enough for it, before a shell
      shells(dt);
    },
    /** It follows you round. */
    follow(dt) { if (attacks.prey && attacks.lines.length === 0 && lit.cone < 0) lay(great, attacks.prey.flight.position, AIMS / 2, dt); },
    mark: () => (lit.shell >= 0 && meant('shell')) || (lit.cone >= 0 && meant('cone')),
    still: () => attacks.lines[0]?.stopped === true,
    end() { attacks.lines.length = 0; },
  };
}
