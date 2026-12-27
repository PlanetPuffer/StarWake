// What the diving warship does to whoever fights it (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving
// warship"): each attack rests, shows itself, then falls (miniturns.js). Its round (diverfight.js) says which it may begin: missiles
// and spouts of water from under the sea, all its guns once it is up, steam as its lids shut. A gun house shot out takes its shells
// with it and shortens the rests, never the showing. Whom each is for is the bosses' own rule (bossquarry.js).
import { Vector3 } from 'three';
import { DIVER, layFor, mouthAt, shortOf } from '../gen/diverplan.js';
import { curveAhead, readTurn } from './ai.js';
import { pickGunMark } from './bossquarry.js';
import { hypot2 } from './hypot.js';
import { createTurns } from './miniturns.js';

/** Its rests go by this share faster for each of its gun houses gone. */
export const QUICKER = 0.25;
/**
 * Its attacks by name. Seconds of `rest` and of `warn`, damage before its scale (walkerfight.js walkerHits), and how far off each is begun (`to`):
 * - `missiles`: `count`, and one more for each gun house gone, out of the water where it lies under, `cover` more as it dives early, hurt; as fast as brings them there `within` so long and never wider in their turn than `tight`; `beyond` that far off, `more` of them; up, at whoever is higher over it than its guns lift.
 * - `spout`: a column of water `reach` round and `tall` high, up out of the sea where its mark is heading, for `lasts`.
 * - `shells`: each gun house that bears, `shots`, `every` so long, burst `blast` wide where its mark will be round the turn it is in.
 * - `guns`: the two nearest of its small guns that bear, in bursts of `shots`. - `steam`: out of its vents as the lids shut, `reach` round.
 */
export const ATTACKS = {
  missiles: { to: 1500, rest: 6, warn: 1.2, count: 3, cover: 6, damage: 10, within: 5, every: 0.18, beyond: 600, more: 4, tight: 80 },
  spout: { to: 1500, rest: 2, warn: 1.4, reach: 17, tall: 150, lasts: 0.9, damage: 26 },
  shells: { to: 1500, rest: 2.6, warn: 1.5, shots: 4, every: 0.2, speed: 600, spread: 0.6, size: 1.7, blast: 22, damage: 13 },
  guns: { to: 480, rest: 2.6, warn: 0.5, shots: 5, every: 0.12, speed: 250, spread: 1, damage: 3.5 },
  steam: { rest: 0, warn: 1.6, reach: 95, lasts: 0.6, damage: 30 },
};
const TURN = 1.2;       // its missiles turn as every enemy's do, near by
const READY = 0.6;      // woken, each has this much of its rest behind it
const SWINGS = 1.7, QUICK = 3; // a gun house and a small gun swing this fast (radians a second)
const AWASH = 0.3;     // its small guns are out of the water with it no further down than this
const STEEP = 0.06;     // its missiles go up at whoever is this little under where its guns lift (radians)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _from = new Vector3(), _way = new Vector3(), _to = new Vector3(), _in = new Vector3(), _aim = { yaw: 0, pitch: 0 };
const NOBODY = Object.freeze({ velocity: new Vector3() });

/** The attacks of warship `w` (diverfight.js). `io` is the world's, as walkerattacks.js createAttacks'. */
export function createAttacks(w, io) {
  const { sim } = io, { core, body } = w, mid = body.flight.position, turn = body.flight.quaternion;
  const MAY = {}, turns = createTurns(core, sim, ATTACKS, MAY, io.tell), { rests, lit, begins, meant, done } = turns;
  const read = { turn: new Vector3(), seen: null }, eye = { ai: {}, flight: { position: mid } };
  const burst = { guns: [], left: 0, next: 0, who: null }, salvo = { left: 0, next: 0, sent: 0, who: null }, shells = { left: 0, next: 0 };
  const attacks = {
    lit, read, table: ATTACKS,
    spouts: [],         // the sea boiling, or up: { x, z, t: seconds to its column, negative once it is up, met }
    steam: null,        // what its vents blow: { t, met }
    guns: burst.guns,   // its small guns that are lit or firing
    prey: null,         // whom its gun houses are laid on
    begin: () => turns.begin(READY), step, end, busy, cover,
  };

  const off = (f) => f.position.distanceTo(mid);
  const flat = (f) => hypot2(f.position.x - mid.x, f.position.z - mid.z);
  const steep = (f) => Math.atan2(f.position.y - mid.y, flat(f));
  const inside = (p, out) => out.copy(p).sub(mid).applyQuaternion(_turn.copy(turn).invert());
  const _turn = turn.clone();
  let covers = false; // it dives early: till it is under its next missiles go up at whoever, `cover` of them more
  let before = 0; // seconds it had to its dive, a step ago
  const round = (p) => { inside(p, _in); return Math.atan2(-_in.x, -_in.z); };
  const lift = DIVER.houses[0].lift;
  Object.assign(MAY, {
    missiles: (f) => off(f) <= ATTACKS.missiles.to && (w.under || covers || steep(f) > lift - STEEP || w.houses.every((h) => !h.alive) && off(f) > ATTACKS.guns.to),
    spout: (f) => off(f) <= ATTACKS.spout.to && f.position.y < ATTACKS.spout.tall + 20,
    shells: (f) => off(f) <= ATTACKS.shells.to && steep(f) <= lift && bearing(round(f.position)) > 0,
    guns: (f) => off(f) <= ATTACKS.guns.to,
  });
  /** How many of its gun houses bear `yaw` round from the bow. */
  function bearing(yaw) { let n = 0; for (let i = 0; i < DIVER.houses.length; i++) if (w.houses[i].alive && shortOf(DIVER.houses[i], yaw) === 0) n++; return n; }

  /** Dial `aim` of `gun` turned for `dt` to look at `to`, at most `fast` a second: how far off it still is. */
  function lay(gun, aim, to, fast, dt) {
    layFor(gun, inside(to, _in), _aim);
    const by = fast * dt, round = wrap(_aim.yaw - gun.rest) - wrap(aim.yaw - gun.rest); // round by its front, never through what it cannot look past
    aim.yaw = wrap(aim.yaw + clamp(round, -by, by));
    aim.pitch += clamp(_aim.pitch - aim.pitch, -by, by);
    return Math.abs(round);
  }
  /** Mouth `m` of `gun`: where into `_from`, the way it looks into `_way`. */
  function mouth(gun, aim, m) {
    mouthAt(gun, aim, m, _from, _way);
    _from.applyQuaternion(turn).add(mid);
    _way.applyQuaternion(turn);
  }
  /** Where `who` will be in `t` seconds as they fly now, into `_to`: you round the turn you are in. */
  const soon = (who, t) => curveAhead(who.flight.position, who.flight.velocity, who === sim.player ? read.turn : sim.zero, t, _to);

  function missiles(dt) {
    const M = ATTACKS.missiles;
    if (w.under) covers = false;
    if (salvo.left > 0) {
      if (!salvo.who.alive) return void (salvo.left = 0);
      salvo.next -= dt;
      if (salvo.next > 0) return;
      salvo.next += M.every;
      salvo.left--;
      const [x, y, z] = DIVER.tubes[salvo.sent++ % DIVER.tubes.length];
      _from.set(x, y, z).applyQuaternion(turn).add(mid);
      _from.y = Math.max(_from.y, w.water + 3);
      _way.set(x * 0.05, 1, 0).normalize().applyQuaternion(turn);
      const speed = off(salvo.who.flight) / M.within;
      io.missile(_from.clone(), _way, M.damage, salvo.who, speed, Math.max(TURN, speed / M.tight));
      io.tell('fired', _from, null, { gun: 'missiles', way: _way.clone(), wet: w.under });
      return;
    }
    if (lit.missiles < 0) return void begins('missiles', dt, covers || w.stage !== 'open' || steepest());
    const who = meant('missiles');
    lit.missiles += dt;
    if (lit.missiles < M.warn) return;
    if (who) Object.assign(salvo, { left: M.count + w.gone + (covers ? M.cover : 0) + (off(who.flight) > M.beyond ? M.more : 0), next: 0, sent: 0, who });
    covers = false;
    done('missiles', 5);
  }
  const steepest = () => steep(sim.player.flight) > lift - STEEP;

  /** Where a spout for `who` would come up, into `_to`: whether there is water there to throw. */
  function wetFor(who) {
    soon(who, ATTACKS.spout.warn);
    if (!io.wet(_to.x, _to.z)) _to.copy(who.flight.position).addScaledVector(who.flight.velocity, ATTACKS.spout.warn);
    return io.wet(_to.x, _to.z);
  }

  function spouts(dt) {
    const S = ATTACKS.spout;
    if (lit.spout < 0) {
      if (begins('spout', dt, w.under, wetFor)) attacks.spouts.push({ x: _to.x, z: _to.z, t: S.warn, met: [] });
    } else {
      meant('spout');
      lit.spout += dt;
      if (lit.spout >= S.warn) done('spout', S.lasts);
    }
    for (let i = attacks.spouts.length - 1; i >= 0; i--) {
      const s = attacks.spouts[i], was = s.t;
      s.t -= dt;
      if (s.t > 0) continue;
      if (was > 0) io.tell('spouted', _to.set(s.x, w.water, s.z), null);
      const high = Math.min(1, -s.t / 0.15) * S.tall;
      io.each((ship) => {
        const { position: p } = ship.flight;
        if (s.met.includes(ship.id) || p.y - w.water > high || hypot2(p.x - s.x, p.z - s.z) > S.reach + io.radius(ship)) return;
        s.met.push(ship.id);
        io.hurt(ship, S.damage, p.clone(), new Vector3(s.x - p.x, -20, s.z - p.z).normalize());
      });
      if (s.t <= -S.lasts) attacks.spouts.splice(i, 1);
    }
  }

  function great(dt, toDive) {
    const S = ATTACKS.shells;
    if (lit.shells < 0) {
      begins('shells', dt, !w.under && w.gone < DIVER.houses.length && toDive > S.warn + S.shots * S.every);
      shells.left = S.shots;
      shells.next = S.warn;
    }
    const who = lit.shells >= 0 ? meant('shells') : null, on = who ?? attacks.prey;
    if (on && !w.under) DIVER.houses.forEach((gun, i) => {
      if (!w.houses[i].alive) return;
      mouth(gun, w.aim[i], 0);
      lay(gun, w.aim[i], soon(on, _from.distanceTo(on.flight.position) / S.speed), SWINGS, dt);
    });
    if (lit.shells < 0) return;
    lit.shells += dt;
    while (shells.left > 0 && lit.shells >= shells.next) {
      shells.next += S.every;
      shells.left--;
      const far = on ? off(on.flight) : S.to * 0.6, yaw = on ? round(on.flight.position) : 0;
      DIVER.houses.forEach((gun, i) => {
        if (!w.houses[i].alive || (on && shortOf(gun, yaw) > 0)) return;
        mouth(gun, w.aim[i], shells.left);
        w.kicked[i] = sim.time;
        const reach = on ? _from.distanceTo(soon(on, far / S.speed)) : far;
        io.shell(_from.clone(), io.spread(_way, S.spread, _to), S, reach / S.speed);
        io.tell('fired', _from, null, { gun: 'shells', way: _way.clone() });
      });
    }
    if (shells.left === 0) done('shells');
  }

  function small(dt, toDive) {
    const G = ATTACKS.guns;
    pickGunMark(eye, core, sim, dt, MAY.guns);
    if (lit.guns < 0) {
      rests.guns = Math.max(0, rests.guns - dt * turns.pace);
      if (rests.guns > 0 || w.depth > AWASH || toDive < G.warn + G.shots * G.every) return;
      const who = eye.ai.quarry ?? (turns.seen && MAY.guns(sim.player.flight) ? sim.player : null);
      if (!who) return;
      const yaw = round(who.flight.position), { x, z } = _in, far = (g) => hypot2(g.at[0] - x, g.at[2] - z);
      burst.guns.length = 0;
      DIVER.small.forEach((g, i) => { if (shortOf(g, yaw) === 0) burst.guns.push(i); });
      burst.guns.sort((a, b) => far(DIVER.small[a]) - far(DIVER.small[b])).splice(2);
      if (burst.guns.length === 0) return;
      Object.assign(burst, { who, left: G.shots, next: G.warn });
      lit.guns = 0;
      io.tell('guns', who.flight.position, who);
      return;
    }
    lit.guns += dt;
    const { flight, alive } = burst.who, kept = alive && (burst.who !== sim.player || turns.seen);
    if (kept) for (const i of burst.guns) {
      mouth(DIVER.small[i], w.turrets[i], 0);
      lay(DIVER.small[i], w.turrets[i], soon(burst.who, _from.distanceTo(flight.position) / G.speed), QUICK, dt);
    }
    while (burst.left > 0 && lit.guns >= burst.next) {
      for (const i of burst.guns) {
        mouth(DIVER.small[i], w.turrets[i], burst.left);
        io.bolt(_from, io.spread(_way, G.spread, _to), G);
      }
      io.tell('fired', _from, null, { gun: 'guns', way: _way.clone() });
      burst.left--;
      burst.next += G.every;
    }
    if (burst.left > 0) return;
    lit.guns = -1;
    burst.guns.length = 0;
    rests.guns = G.rest;
  }

  /** Its vents, whose lids shut on them as it dives; its whole warning or none, if it was woken too late for that. */
  function steam(dt, toDive) {
    const S = ATTACKS.steam, at = core.flight.position;
    if (attacks.steam) {
      const { steam: puff } = attacks;
      puff.t += dt;
      io.each((s) => {
        const { position: p } = s.flight;
        if (puff.met.includes(s.id) || p.distanceTo(at) > S.reach + io.radius(s)) return;
        puff.met.push(s.id);
        io.hurt(s, S.damage, p.clone(), at.clone().sub(p).normalize());
      });
      if (puff.t >= S.lasts) attacks.steam = null;
    }
    if (lit.steam < 0) {
      if (toDive <= S.warn && before > S.warn) {
        lit.steam = S.warn - toDive;
        io.tell('steam', at, null, { warn: toDive });
      }
      before = toDive;
      return;
    }
    lit.steam += dt;
    if (lit.steam < S.warn) return;
    lit.steam = -1;
    attacks.steam = { t: 0, met: [] };
    io.tell('steamed', at, null);
  }

  /** `dt` of its fight, `toDive` seconds before it goes under (0: it has). */
  function step(dt, toDive) {
    turns.pace = 1 + QUICKER * w.gone;
    turns.seen = io.seen();
    readTurn(read, turns.seen ? sim.player.flight : NOBODY, dt);
    missiles(dt);
    spouts(dt);
    great(dt, toDive);
    small(dt, toDive);
    steam(dt, toDive);
    attacks.prey = turns.seen ? sim.player : eye.ai.quarry ?? null;
  }

  const over = (name) => (lit[name] < 0 ? 0 : ATTACKS[name].warn + ATTACKS[name].shots * ATTACKS[name].every - lit[name]);
  /** Seconds till its shells and its small guns have fired what they have begun. */
  function busy() { return Math.max(over('shells'), over('guns')); }

  /** It dives early, hurt, its lids shutting from now: its missiles at once, at whoever is within their reach. */
  function cover() {
    covers = true;
    rests.missiles = 0;
    before = Infinity;
  }

  /** Over: it goes back to its work, or is sunk. What it has let go flies on. */
  function end() {
    turns.end();
    burst.guns.length = attacks.spouts.length = salvo.left = 0;
    attacks.steam = attacks.prey = burst.who = salvo.who = null;
    before = 0;
    covers = false;
  }
  return attacks;
}
