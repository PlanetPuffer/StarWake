// What the sky fortress does to whoever fights it (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The sky fortress"):
// each attack rests, shows itself, then falls (miniturns.js). Its guns are for whoever is near, its flak for anybody it can see, its
// rockets for whoever is above it, its missiles for whoever is over its back, its beam for whoever is under it; and it launches its fighters, two at a
// time. Each fan lost shortens the rests, never the showing. Whom each is for is the bosses' own rule (bossquarry.js).
import { Vector3 } from 'three';
import { FORT } from '../gen/fortplan.js';
import { shortOf } from '../gen/diverplan.js';
import { curveAhead, readTurn } from './ai.js';
import { pickGunMark } from './bossquarry.js';
import { hypot2 } from './hypot.js';
import { createTurns } from './miniturns.js';

/** Its rests go by this share faster for each of the fans gone that bring it down. */
export const QUICKER = 0.3;
/**
 * Its attacks by name. Seconds of `rest` and of `warn`, damage before its scale (walkerfight.js walkerHits), and how far off each is begun (`to`):
 * - `guns`: the nearest three of its turrets that bear, in bursts of `shots`, one `every` so long.
 * - `flak`: four shells, burst `blast` wide round where its mark will be in the turn it is in, `apart` from there, each on its way `flies` seconds for `per` of the way, `least` at the least; a ring stands there from the first of its warning.
 * - `rockets`: one from each of its tubes, straight, `spread` degrees off at the most, at whoever is `high` (radians) or more over it.
 * - `missiles`: a pair at whoever is higher over its back than out to its side, and at anybody past `beyond`, `more` pairs for them, there within `within` seconds and never wider in their turn than `tight`; its flak gone, as many at anybody.
 * - `beam`: down from its keel at whoever is under it, within `wide` of its middle: a line follows them for `warn` less `stands`, stands so long, then the beam burns there for `lasts`, `half` as wide, coming round after them `creeps` radians a second at most.
 */
export const ATTACKS = {
  guns: { to: 520, rest: 3, warn: 0.5, shots: 6, every: 0.12, speed: 260, spread: 1, damage: 6 },
  flak: { to: 1500, rest: 3.4, warn: 1, every: 0.12, shots: 4, flies: 0.9, per: 1500, least: 0.35, apart: 16, blast: 26, size: 1.7, damage: 12 },
  rockets: { to: 700, rest: 6, warn: 1.1, every: 0.07, high: 0.2, speed: 210, spread: 1.6, size: 1.6, damage: 14, kind: 'rocket' },
  missiles: { to: 1500, rest: 6, warn: 1.2, damage: 10, within: 4.5, beyond: 450, more: 1, tight: 80 },
  beam: { to: 620, rest: 3.4, warn: 1.6, stands: 0.4, lasts: 1.2, wide: 360, half: 8, creeps: 0.16, damage: 34 },
};
/** Its fighters: `every` so long, `pair` of them, `opens` seconds after its jaws begin to, `apart` from each other; never more than `up` in the air. By turns these `roles`. */
export const LAUNCH = Object.freeze({ first: 3, every: 12, pair: 2, opens: 1.5, apart: 0.7, holds: 1.2, up: 4, roles: Object.freeze(['dart', 'strafer']) });
/** Hurt badly (a fan lost, or so much more of its core), it answers with all it has: nothing of these rests, and for `lasts` its missiles are for whoever it can see. */
export const ANSWER = Object.freeze({ of: Object.freeze(['flak', 'rockets', 'missiles']), lasts: 3, core: 1 / 4 });
const READY = 0.6;     // woken, each has this much of its rest behind it
const TURN = 1.2;      // its missiles turn as every enemy's do, near by
const LOW = 75;        // its beam is for whoever is so far under its middle
const GROUND = 30;     // the ground is looked for along its beam this often
const DIPS = 0.08;     // its guns are fired at one this much lower than they dip (radians)
const _from = new Vector3(), _way = new Vector3(), _to = new Vector3(), _in = new Vector3(), _aim = new Vector3(), _mark = new Vector3();
const NOBODY = Object.freeze({ velocity: new Vector3() });

/** The attacks of fortress `w` (fortfight.js). `io` is the world's, as walkerattacks.js createAttacks', and `launch(role, at, way)`. */
export function createAttacks(w, io) {
  const { sim } = io, { core, body } = w, mid = body.flight.position;
  const MAY = {}, turns = createTurns(core, sim, ATTACKS, MAY, io.tell), { rests, lit, begins, meant, done } = turns;
  const read = { turn: new Vector3(), seen: null }, eye = { ai: {}, flight: { position: mid } };
  const burst = { guns: [], left: 0, next: 0, who: null }, shells = { left: 0, next: 0, flies: 0, mark: new Vector3() }, rack = { left: 0, next: 0, who: null, at: new Vector3() };
  const deck = { wait: LAUNCH.first, open: 0, left: 0, turn: 0, ships: [] };
  const tubes = FORT.racks.flatMap((r) => r.tubes), beam = { from: new Vector3(), to: new Vector3(), way: new Vector3(), burns: 0, met: [], stands: false };
  let angry = -Infinity, answers = 0; // …until when it answers, and how often it has
  const attacks = {
    lit, rests, read, table: ATTACKS,
    beam: null,        // its line, or the beam itself: { from, to, burns (seconds of it left, 0 before it burns), stands }
    ships: deck.ships, // its fighters in the air
    begin() { turns.begin(READY); deck.wait = LAUNCH.first; }, step, end,
    /** It has been hurt badly, and answers. */
    answer() {
      for (const k of ANSWER.of) rests[k] = 0;
      angry = sim.time + ANSWER.lasts;
      io.tell('answers', mid, null, { first: answers++ === 0 });
    },
  };

  const off = (f) => f.position.distanceTo(mid);
  const flat = (f) => hypot2(f.position.x - mid.x, f.position.z - mid.z);
  const steep = (f) => Math.atan2(f.position.y - mid.y, flat(f));
  /** Whether turret `i` can be laid on `p`. */
  const bears = (i, p) => {
    const g = FORT.turrets[i];
    if (!w.turrets[i].alive) return false;
    w.within(p, _in);
    const x = _in.x - g.at[0], y = _in.y - g.at[1], z = _in.z - g.at[2];
    return shortOf(g, Math.atan2(-x, -z)) === 0 && Math.atan2(y, hypot2(x, z)) > -g.dip - DIPS;
  };
  Object.assign(MAY, {
    guns: (f) => off(f) <= ATTACKS.guns.to && FORT.turrets.some((_, i) => bears(i, f.position)),
    flak: (f) => off(f) <= ATTACKS.flak.to && w.flak.alive,
    rockets: (f) => off(f) <= ATTACKS.rockets.to && steep(f) >= ATTACKS.rockets.high,
    missiles: (f) => off(f) <= ATTACKS.missiles.to && (!w.flak.alive || sim.time < angry || steep(f) > Math.PI / 4 || off(f) > ATTACKS.missiles.beyond),
    beam: (f) => mid.y - f.position.y > LOW && mid.y - f.position.y < ATTACKS.beam.to && flat(f) <= ATTACKS.beam.wide,
  });
  /** Whether it still knows where `who`, whom something under way is for, is: dead or cloaked, it goes on at where they were. */
  const kept = (who) => who.alive && (who !== sim.player || turns.seen);
  /** Where `who` will be in `t` seconds as they fly now, into `out`: you round the turn you are in. */
  const soon = (who, t, out = _to) => curveAhead(who.flight.position, who.flight.velocity, who === sim.player ? read.turn : sim.zero, t, out);

  function guns(dt) {
    const G = ATTACKS.guns;
    pickGunMark(eye, core, sim, dt, MAY.guns);
    const at = lit.guns >= 0 ? (kept(burst.who) ? burst.who : null) : eye.ai.quarry ?? (turns.seen ? sim.player : null);
    for (let i = 0; i < FORT.turrets.length; i++) if (w.turrets[i].alive && (at || lit.guns < 0)) w.lay(FORT.turrets[i], w.turrets[i], at && soon(at, w.guns[i].flight.position.distanceTo(at.flight.position) / G.speed), dt);
    if (lit.guns < 0) {
      rests.guns = Math.max(0, rests.guns - dt * turns.pace);
      if (rests.guns > 0) return;
      const who = eye.ai.quarry ?? (turns.seen && MAY.guns(sim.player.flight) ? sim.player : null);
      if (!who) return;
      const p = who.flight.position, far = (i) => w.guns[i].flight.position.distanceTo(p);
      burst.guns.length = 0;
      for (let i = 0; i < FORT.turrets.length; i++) if (bears(i, p)) burst.guns.push(i);
      burst.guns.sort((a, b) => far(a) - far(b)).splice(3);
      Object.assign(burst, { who, left: G.shots, next: G.warn });
      lit.guns = 0;
      io.tell('guns', p, who);
      return;
    }
    lit.guns += dt;
    while (burst.left > 0 && lit.guns >= burst.next) {
      for (const i of burst.guns) if (w.turrets[i].alive) {
        w.mouth(FORT.turrets[i], w.turrets[i], burst.left, _from, _way);
        w.turrets[i].kicked = sim.time;
        io.bolt(_from, io.spread(_way, G.spread, _to), G);
        io.tell('fired', _from, null, { gun: 'guns', way: _way.clone() });
      }
      burst.left--;
      burst.next += G.every;
    }
    if (burst.left > 0) return;
    lit.guns = -1;
    rests.guns = G.rest;
  }

  function flak(dt) {
    const F = ATTACKS.flak, till = F.warn + (F.shots - 1) * F.every;
    if (lit.flak < 0) {
      const at = turns.seen ? sim.player : eye.ai.quarry;
      if (w.flak.alive) w.lay(FORT.flak, w.flak, at && at.flight.position, dt);
      const who = begins('flak', dt);
      if (!who) return;
      Object.assign(shells, { left: F.shots, next: F.warn, flies: Math.max(F.least, (F.flies * off(who.flight)) / F.per) });
      soon(who, F.warn + shells.flies, shells.mark);
      io.ring(shells.mark, F.blast + F.apart, F.warn + shells.flies);
      return;
    }
    meant('flak');
    lit.flak += dt;
    if (!w.flak.alive) return done('flak'); // shot out as it was laid
    w.lay(FORT.flak, w.flak, shells.mark, dt);
    while (shells.left > 0 && lit.flak >= shells.next) {
      const round = shells.left--, a = (round / F.shots) * 2 * Math.PI;
      shells.next += F.every;
      w.mouth(FORT.flak, w.flak, round, _from, _way);
      w.flak.kicked = sim.time;
      _to.copy(shells.mark);
      _to.x += Math.cos(a) * F.apart; _to.z += Math.sin(a) * F.apart; _to.y += (round % 2 ? 0.5 : -0.5) * F.apart;
      const far = _from.distanceTo(_to);
      io.shell(_from.clone(), _to.sub(_from).divideScalar(far), { ...F, speed: far / shells.flies }, shells.flies, true);
      io.tell('fired', _from, null, { gun: 'flak', way: _way.clone() });
    }
    if (lit.flak >= till) done('flak', shells.flies);
  }

  function rockets(dt) {
    const R = ATTACKS.rockets;
    if (rack.left > 0) {
      rack.next -= dt;
      if (rack.next > 0) return;
      rack.next += R.every;
      const sent = tubes.length - rack.left--;
      w.out(tubes[sent % 2 ? 4 + (sent >> 1) : sent >> 1], _from); // (a rack each in turn)
      if (kept(rack.who)) soon(rack.who, _from.distanceTo(rack.who.flight.position) / R.speed, rack.at);
      _way.copy(rack.at).sub(_from).normalize();
      io.bolt(_from, io.spread(_way, R.spread, _to), R);
      io.tell('fired', _from, null, { gun: 'rockets', way: _way.clone() });
      w.rockets.spent = (sent + 1) / tubes.length;
      if (rack.left === 0) done('rockets');
      return;
    }
    if (lit.rockets < 0) {
      w.rockets.open = begins('rockets', dt) !== null;
      w.rockets.spent = 0;
      return;
    }
    const who = meant('rockets');
    lit.rockets += dt;
    if (lit.rockets < R.warn) return;
    if (!who || steep(who.flight) < 0) return done('rockets'); // (none is fired down through its own deck)
    rack.at.copy(who.flight.position);
    Object.assign(rack, { left: tubes.length, next: 0, who });
  }

  function missiles(dt) {
    const M = ATTACKS.missiles;
    if (lit.missiles < 0) return void (w.hatches = begins('missiles', dt) !== null);
    const who = meant('missiles');
    lit.missiles += dt;
    if (lit.missiles < M.warn) return;
    if (who) {
      const far = off(who.flight), speed = far / M.within;
      for (let k = 0; k < (far > M.beyond || !w.flak.alive ? 1 + M.more : 1); k++) for (const { at: [x, y, z] } of FORT.hatches) {
        w.out([x, y + 6 + 12 * k, z], _from);
        _way.set(Math.sign(x) * 0.25, 1, 0).normalize().applyQuaternion(body.flight.quaternion);
        io.missile(_from.clone(), _way, M.damage, who, speed, Math.max(TURN, speed / M.tight));
      }
      io.tell('fired', _from, null, { gun: 'missiles', way: _way.clone() });
    }
    done('missiles', 6);
  }

  /** Its beam from its lens along `beam.way`, as far as the ground or `to`. */
  function lies() {
    const B = ATTACKS.beam;
    w.out(FORT.beam.at, beam.from);
    let far = GROUND;
    for (; far < B.to * 1.6; far += GROUND) if (io.ground(beam.from.x + beam.way.x * far, beam.from.z + beam.way.z * far) > beam.from.y + beam.way.y * far) break;
    beam.to.copy(beam.from).addScaledVector(beam.way, far);
  }
  const toward = (who) => { w.out(FORT.beam.at, _from); return _aim.copy(who.flight.position).sub(_from).normalize(); };

  function beams(dt) {
    const B = ATTACKS.beam;
    if (beam.burns > 0) {
      beam.burns = Math.max(0, beam.burns - dt);
      const who = beam.who;
      if (who && kept(who)) { // it comes round after them, slowly
        toward(who);
        const by = beam.way.angleTo(_aim);
        if (by > 1e-4) beam.way.lerp(_aim, Math.min(1, (B.creeps * dt) / by)).normalize();
      }
      lies();
      _way.copy(beam.to).sub(beam.from);
      const long = _way.length();
      _way.divideScalar(long);
      io.each((s) => {
        if (beam.met.includes(s.id)) return;
        const { position: p } = s.flight, along = Math.max(0, Math.min(long, _to.copy(p).sub(beam.from).dot(_way)));
        if (_to.copy(beam.from).addScaledVector(_way, along).distanceTo(p) > B.half + io.radius(s)) return;
        beam.met.push(s.id);
        io.hurt(s, B.damage, p.clone(), _way.clone().negate());
      });
      if (beam.burns > 0) return;
      attacks.beam = null;
      return done('beam');
    }
    if (lit.beam < 0) {
      const who = begins('beam', dt);
      if (!who) return;
      beam.way.copy(toward(who));
      beam.stands = false;
      attacks.beam = beam;
      lies();
      return;
    }
    const who = meant('beam');
    lit.beam += dt;
    beam.stands = lit.beam >= B.warn - B.stands;
    if (who && !beam.stands) beam.way.copy(toward(who));
    lies();
    if (lit.beam < B.warn) return;
    Object.assign(beam, { burns: B.lasts, met: [], who }); // (with nobody left it is for, it burns where it was laid)
    io.tell('beamed', beam.from, null);
  }

  /** Its fighters: its jaws open, two leave, they shut; none once it lists, or once its eight are gone. */
  function launches(dt) {
    for (let i = deck.ships.length - 1; i >= 0; i--) if (!deck.ships[i].alive) deck.ships.splice(i, 1);
    if (w.bare) return void (w.launching = false);
    deck.wait -= dt;
    if (!w.launching) {
      if (deck.wait > 0 || w.fighters <= 0 || deck.ships.length > LAUNCH.up - LAUNCH.pair) return;
      Object.assign(deck, { wait: LAUNCH.every, open: 0, left: Math.min(LAUNCH.pair, w.fighters) });
      w.launching = true;
      return io.tell('jaws', w.out(FORT.jaws.at, _from), null, { warn: LAUNCH.opens });
    }
    deck.open += dt;
    if (deck.left > 0 && deck.open >= LAUNCH.opens) {
      _way.fromArray(FORT.jaws.way).normalize().applyQuaternion(body.flight.quaternion);
      const ship = io.launch(LAUNCH.roles[deck.turn % LAUNCH.roles.length], w.out(FORT.jaws.at, _from), _way);
      if (ship) {
        deck.ships.push(ship);
        deck.turn++;
        w.fighters--;
        io.tell('launched', _from, null, { ship: ship.id, left: w.fighters });
      }
      deck.left--;
      deck.open -= LAUNCH.apart;
    }
    if (deck.left > 0 || deck.open < LAUNCH.opens - LAUNCH.apart + LAUNCH.holds) return;
    w.launching = false;
  }

  /** `dt` of its fight. */
  function step(dt) {
    turns.pace = 1 + QUICKER * w.gone;
    turns.seen = io.seen();
    readTurn(read, turns.seen ? sim.player.flight : NOBODY, dt);
    guns(dt);
    flak(dt);
    rockets(dt);
    missiles(dt);
    beams(dt);
    launches(dt);
    shows();
  }
  /** What of it is lit, for the picture. */
  function shows() { for (const k of Object.keys(ATTACKS)) w.lit[k] = lit[k] < 0 ? 0 : Math.min(1, lit[k] / ATTACKS[k].warn); }

  /** Over: it goes back to its work, or breaks up. What it has let go flies on. */
  function end() {
    turns.end();
    burst.left = shells.left = rack.left = beam.burns = 0;
    burst.guns.length = 0;
    burst.who = rack.who = beam.who = attacks.beam = null;
    w.launching = w.hatches = w.rockets.open = false;
    shows();
  }
  return attacks;
}
