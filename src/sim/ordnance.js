// Preallocated pool for the heavier things secondaries fire: homing missiles, flak
// shells, smoke bombs, spore pods, mines, an ovarch's eggs and its acid globs, and an Ironmaw's thrown blades. Slots are reused; nothing is
// allocated per shot or per step. The pool only moves them (homing, a mine's chase, drag, arming, burning out); the
// world does fusing and damage.
import { Vector3 } from 'three';
import { leadTarget, markable, targetable } from './ai.js';
import { pursue } from './minehunt.js';
import { turnToward } from './steer.js';

const VIA_TURN = 3;      // a missile making for its `via` turns this fast (radians a second)…
const CLOSE = 18;        // a great rocket goes off as it passes its mark within this
const VIA_NEAR = 30;     // …is there within this…
const VIA_MOST = 2.5;    // …and gives it up after this long
export const MINE_DRAG = 0.5; // a dropped mine (or an egg) keeps this share of its speed each second

const _want = new Vector3();
const _line = new Vector3();
const _ahead = new Vector3(), _out = new Vector3(), _side = new Vector3(), _at = new Vector3();
const _part = { kind: 'missile', petal: true, salvo: true, vel: new Vector3(), aside: new Vector3() }; // one of what a great missile opens into, filled in as it does

/**
 * Seconds until something at `pos` moving at `vel` reaches a target at `at` moving at `atVel`: the distance over the
 * closing speed (their relative velocity along the line between them). Infinity when it is not closing.
 */
export function timeToImpact(pos, vel, at, atVel) {
  _line.copy(at).sub(pos);
  const d = _line.length();
  if (d === 0) return 0;
  const closing = (vel.x - atVel.x) * _line.x / d + (vel.y - atVel.y) * _line.y / d + (vel.z - atVel.z) * _line.z / d;
  return closing > 0 ? d / closing : Infinity;
}

export function createOrdnance(max = 160) {
  const slots = Array.from({ length: max }, (_, index) => ({
    // serial counts the spawns into this slot, so a view can tell a new occupant from the one before it.
    index, serial: 0, active: false, kind: 'missile', pos: new Vector3(), prev: new Vector3(), vel: new Vector3(),
    via: new Vector3(), climb: 0, // a missile's: the point it makes for before its mark, and seconds left to reach it
    ribbon: false, // drawn with a ribbon behind it (an Arsenal's missile)
    fuel: false, // a mine that is one of a prison barge's fire drums (bargefuel.js), drawn by her own view
    drum: false, // a rocket out of a prison barge's drum, drawn as it lay there (render/ordnance.js)
    salvo: false,  // one of many that land at once: it lands in sparks, not in a blast that would wash the screen white
    grown: false,  // a Devilfish's: in the Bloom's colours
    torpedo: false, // an Arsenal's: shot down beside it, it hurts it
    ball: false, // a Storm Fort's ball of lightning: a missile in all but its look (render/stormlight.js)
    damage: 0, blast: 0, fuse: 0, life: 0, arm: 0, justArmed: false, turnRate: 0, speed: 0, target: null, targetId: -1, owner: 'player',
    damageKind: null, // the kind of damage it deals (see matchups.js); null: untyped
    breachFactor: 0, breachTime: 0, // a penetration missile's breach on what it hits (see breach.js); 0: none
    chain: null, // the player's penetration missile's numbers, whose breach chains (see the world's chainBreach); null: none
    clearOf: null, // whose hull it flies out through (a sky fortress's flak, laid on somebody under it)
    source: -1, // the id of the ship that made it (a mortar's mines, an enemy's missiles and flak); -1: none (most dropped mines)
    dropped: false, // a mine dropped behind a ship, not lobbed: they share a limit (see the world's roomForMine)
    side: null, // the side it was fired for (see world.js firesFor): an enemy's hurts its rivals (foesOf); null: a fenced one's, your side only
    through: null, // a blade's: the wingmen it has been through
    out: 0, // a blade's: seconds left in which it cuts
    size: 1, // how big it is drawn, and how near a shot must pass to break it (a Dreadnought's flak shell is bigger)
    drawn: 1, // …and how many times that size it is only drawn: what a vehicle drawn smaller fires
    reach: 0, accel: 0, chase: 0, // what a mine hunts by, `speed` its most and its target whom it is after (see minehunt.js); 0: it lies still
    wall: false,  // one of a flak battery's ten, its burst drawn fainter
    quiet: false, // one of several shells fired as one, of which only the first is heard (a flak battery's)
    sap: false,   // a flak shell of the Bloom's sky guard: its own light, small, and heard as its own
    puff: 0, // an ovarch's glob's: how big the puff of acid it bursts into is (see the world's splashAcid)
    fall: 0, for: null, // a smoke bomb's: how hard it falls (units a second, each second), and whose it is (see smoke.js send)
    soft: false, // a shell that a shot brings down (a siege gun's: see vehicles.js)
    bomb: false, // one that falls from a ship: drawn dark, with no tracer
    skin: 0, air: 0, met: false, // a great rocket's (vehicles.js): what a shot must do to bring it down (0: any shot does), what it does to whoever flies in place of its `damage`, and whether it has had its mark before it
    steers: Infinity, // seconds it still turns after its mark; then it flies straight on
    opens: null, half: 0, late: 0, // what it opens into on its way (bigmissile.js OPENS), how far from its mark that is, and the life it has left when it opens whatever its mark does; null: it stays whole
    leap: null, leaps: 0, way: 0, // a destroyer's missile's one jump along its line (destroyercompact.js SALVO), seconds of it left, and how far off its mark was as it left
    age: 0, // seconds since it was let go
    turned: false, // another's, turned back on its sender by a destroyer's dish (destroyercompact.js TURNBACK)
    flower: null, aside: new Vector3(), flung: 0, // one of the six's: how it is thrown off its way at first (bigmissile.js PETAL), which way, and how far it is now
    pierce: false, // the Compact's destroyer's penetrating missile (destroyercompact.js BREACH): past a shield to the hull
    big: false, petal: false, // the Hegemony's destroyer's great missile, and one of the six out of it
    linger: 0, // a spore pod's: how long the cloud it bursts into hangs (see the world's sporeBurst)
  }));
  const free = slots.slice().reverse();

  /** What a missile can still follow: what may be targeted, and a frame of launch doors that has shut, to strike its lid. */
  const followable = (t) => targetable(t) || (t.mount?.kind === 'frame' && markable(t));

  /** A missile whose target is still the same live ship, not hiding, turns toward its intercept point by at most turnRate·dt. */
  function home(s, dt) {
    const t = s.target;
    if (!t) return;
    if (!followable(t) || t.id !== s.targetId) {
      s.target = null; // lost for good: a recycled, dead or hidden ship is never chased
      return;
    }
    if (s.climb > 0) {
      s.climb -= dt;
      turnToward(s.vel, s.pos, s.via, VIA_TURN * dt, s.speed);
      if (s.pos.distanceTo(s.via) < VIA_NEAR) s.climb = 0;
      return;
    }
    if (s.steers <= 0) { // it flies straight on, a threat until it is past
      if (_line.copy(t.flight.position).sub(s.pos).dot(s.vel) < 0) s.target = null;
      return;
    }
    s.steers -= dt;
    if (s.skin > 0 && !s.opens && !s.pierce && passed(s, t)) { // turned inside, it flies on; close by, it goes off
      if (s.pos.distanceTo(t.flight.position) < CLOSE) s.life = 0;
      s.target = null;
      return;
    }
    turnFor(s, meets(s, t), dt);
  }

  /** Whether `s` is in its jump, which this step moves it by: straight on, and never to nearer its mark than it may. */
  function leaping(s, dt) {
    const { at, far, takes, keeps } = s.leap, t = s.target;
    if (!t || !followable(t) || t.id !== s.targetId) { s.leap = null; return false; }
    const off = t.flight.position.distanceTo(s.pos);
    const starts = s.leaps === 0;
    if (starts) {
      if (s.climb > 0 || off > s.way * at) return false;
      s.leaps = takes;
    }
    const on = Math.min((far / takes) * Math.min(dt, s.leaps), off - keeps);
    s.leaps -= dt;
    if (on <= 0 || s.leaps <= 1e-9) s.leap = null; // it jumps once
    if (on <= 0) return false;
    if (starts) api.onLeap?.(s);
    s.pos.addScaledVector(s.vel, on / s.speed);
    return true;
  }

  /** Where `s` makes for to meet `t`, in scratch: its jump counted in. */
  function meets(s, t) {
    const leap = s.leap ? Math.max(0, Math.min(s.leap.far, s.way * s.leap.at - s.leap.keeps)) * (1 - (s.leap.takes * s.speed) / s.leap.far) : 0; // (what it saves over flying them)
    if (!leadTarget(s.pos, t.flight.position, t.flight.velocity, s.speed, _want, leap)) _want.copy(t.flight.position);
    return _want;
  }

  /** Whether great rocket `s`, having once come at `t`, is past it. */
  function passed(s, t) {
    const on = _line.copy(t.flight.position).sub(s.pos).dot(s.vel);
    if (on > 0.7 * _line.length() * s.speed) s.met = true;
    return s.met && on < 0;
  }

  /** `s` turns its velocity toward the point `at` by at most turnRate·dt, at its speed. */
  function turnFor(s, at, dt) {
    turnToward(s.vel, s.pos, at, s.turnRate * dt, s.speed);
  }

  /** `s`, moved along its own way, set as far off it as it is thrown by now; its flower is over once it is back. */
  function fling(s) {
    const { wide, out, back } = s.flower;
    if (s.age >= out + back) { s.flower = null; return; }
    s.flung = s.age < out ? wide * Math.sin((s.age / out) * (Math.PI / 2)) : (wide * (1 + Math.cos(((s.age - out) / back) * Math.PI))) / 2;
    s.pos.addScaledVector(s.aside, s.flung);
  }

  /** Whether `s`, one that opens, does now: out from under its ship, near enough its mark and pointed to meet it, or too old to wait for that. */
  function due(s) {
    if (s.life <= s.late) return true;
    const t = s.target;
    if (!t || t.id !== s.targetId || s.climb > 0) return false;
    if (s.pos.distanceTo(t.flight.position) > s.half) return false;
    const way = _line.copy(meets(s, t)).sub(s.pos);
    return way.dot(s.vel) >= s.opens.faces * way.length() * s.speed;
  }

  /** `s` opens: what comes out of it, evenly round its way, takes its mark, its side and its harm in even shares. */
  function open(s) {
    const { count, cone, each } = s.opens;
    api.onOpen?.(s);
    _ahead.copy(s.vel).normalize();
    _out.set(0, 1, 0).addScaledVector(_ahead, -_ahead.y);
    if (_out.lengthSq() < 0.01) _out.set(1, 0, 0).addScaledVector(_ahead, -_ahead.x);
    _out.normalize();
    _side.crossVectors(_ahead, _out);
    Object.assign(_part, each, { pos: _at.copy(s.pos), damage: s.damage / count, target: s.target, targetId: s.targetId, owner: s.owner, source: s.source, side: s.side, damageKind: s.damageKind });
    api.kill(s);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 2 * Math.PI;
      _part.aside.copy(_out).multiplyScalar(Math.cos(a)).addScaledVector(_side, Math.sin(a));
      _part.vel.copy(_ahead).multiplyScalar(Math.cos(cone)).addScaledVector(_part.aside, Math.sin(cone)).multiplyScalar(each.speed);
      api.spawn(_part);
    }
  }

  const api = {
    max,
    activeCount: 0,
    /** Take a slot for `spec` (vectors are copied); null when the pool is full. */
    spawn(spec) {
      const s = free.pop();
      if (!s) return null;
      s.serial++;
      s.active = true;
      s.kind = spec.kind;
      s.pos.copy(spec.pos);
      s.prev.copy(spec.pos);
      s.vel.copy(spec.vel);
      s.climb = spec.via ? VIA_MOST : 0;
      if (spec.via) s.via.copy(spec.via);
      s.ribbon = spec.ribbon ?? false;
      s.drum = spec.drum ?? false;
      s.fuel = spec.fuel ?? false;
      s.salvo = spec.salvo ?? false;
      s.great = spec.great ?? false;
      s.quake = spec.quake ?? false;
      s.grown = spec.grown ?? false;
      s.torpedo = spec.torpedo ?? false;
      s.ball = spec.ball ?? false;
      s.clearOf = spec.clearOf ?? null;
      s.damage = spec.damage ?? 0;
      s.blast = spec.blast ?? 0;
      s.fuse = spec.fuse ?? 0;
      s.life = spec.life ?? 0;
      s.arm = spec.arm ?? 0;
      s.justArmed = false;
      s.turnRate = spec.turnRate ?? 0;
      s.speed = spec.speed ?? spec.vel.length();
      s.target = spec.target ?? null;
      s.targetId = spec.targetId ?? -1;
      s.owner = spec.owner ?? 'player';
      s.damageKind = spec.damageKind ?? null;
      s.breachFactor = spec.breachFactor ?? 0;
      s.breachTime = spec.breachTime ?? 0;
      s.chain = spec.chain ?? null;
      s.source = spec.source ?? -1;
      s.dropped = spec.dropped ?? false;
      s.side = spec.side ?? null;
      s.through = spec.through ?? null;
      s.out = spec.out ?? 0;
      s.linger = spec.linger ?? 0;
      s.soft = spec.soft === true;
      s.bomb = spec.bomb === true;
      s.fall = spec.fall ?? 0;
      s.for = spec.for ?? null;
      s.wall = spec.wall ?? false;
      s.quiet = spec.quiet ?? false;
      s.sap = spec.sap ?? false;
      s.puff = spec.puff ?? 0;
      s.size = spec.size ?? 1;
      s.drawn = spec.drawn ?? 1;
      s.rack = spec.rack ?? false;
      s.skin = spec.skin ?? 0;
      s.air = spec.air ?? 0;
      s.met = false;
      s.steers = spec.steers ?? Infinity;
      s.opens = spec.opens ?? null;
      s.half = s.opens && s.target ? Math.max(s.opens.near, s.target.flight.position.distanceTo(s.pos) / 2) : 0;
      s.late = s.opens ? s.life - s.opens.by : 0;
      s.leap = spec.target ? spec.leap ?? null : null;
      s.leaps = 0;
      s.way = s.leap ? spec.target.flight.position.distanceTo(s.pos) : 0;
      s.flower = (spec.aside && spec.flower) ?? null;
      if (s.flower) s.aside.copy(spec.aside);
      s.age = s.flung = 0;
      s.big = spec.big ?? false;
      s.petal = spec.petal ?? false;
      s.pierce = spec.pierce ?? false;
      s.turned = spec.turned ?? false;
      s.reach = spec.reach ?? 0;
      s.accel = spec.accel ?? 0;
      s.chase = spec.chase ?? 0;
      api.activeCount++;
      return s;
    },
    kill(s) {
      if (!s.active) return;
      s.active = false;
      s.target = null;
      free.push(s);
      api.activeCount--;
    },
    /** Told of each missile shot down, and whether another's blast set it off (the world's). */
    onDown: null,
    /** Told of each missile that opens, as it does (the world's). */
    onOpen: null,
    onLeap: null,
    /**
     * `s` is shot down by some defence. One with a `blast` sets off each other missile of its ship's within it of where
     * it goes, and they theirs (a rack's rocket on its way to the ground too).
     */
    shootDown(s, chained = false) {
      api.kill(s);
      api.onDown?.(s, chained);
      if (s.kind !== 'missile' || !(s.blast > 0)) return;
      for (const o of slots) {
        if (!o.active || o.kind !== 'missile' || o.source !== s.source || o.pos.distanceTo(s.pos) > s.blast) continue;
        api.shootDown(o, true);
      }
    },
    /** Move everything one step. `onExpire(slot)` runs for each one whose life runs out, before its slot is freed. */
    step(dt, onExpire) {
      for (const s of slots) if (s.active && s.opens && due(s)) open(s);
      for (const s of slots) {
        if (!s.active) continue;
        s.life -= dt;
        s.age += dt;
        if (s.life <= 0) {
          onExpire?.(s);
          api.kill(s);
          continue;
        }
        s.prev.copy(s.pos);
        if (s.flower) s.pos.addScaledVector(s.aside, -s.flung); // (it steers from its own way)
        if (s.leap && leaping(s, dt)) continue;
        if (s.kind === 'missile') home(s, dt);
        else if (s.kind === 'blade' && (s.out -= dt) <= 0) s.damage = 0; // a blade past its reach tumbles on, harmless
        else if (s.kind === 'mine' && s.target) pursue(s, dt);
        else if (s.kind === 'mine' || s.kind === 'egg') s.vel.multiplyScalar(MINE_DRAG ** dt);
        const arming = s.arm > 0;
        s.arm = Math.max(0, s.arm - dt);
        s.justArmed = arming && s.arm === 0; // true for the one step it arms on
        s.pos.addScaledVector(s.vel, dt);
        if (s.flower) fling(s);
        if (s.fall > 0) {
          s.pos.y -= (s.fall * dt * dt) / 2;
          s.vel.y -= s.fall * dt;
        }
      }
    },
    forEachActive(fn) {
      for (const s of slots) if (s.active) fn(s);
    },
    /** `out`, cleared, then filled with the live missiles homing on `ship` and the mines hunting it: its own target, by the id `home` checks. */
    homingOn(ship, out) {
      out.length = 0;
      for (const s of slots) if (s.active && (s.kind === 'missile' || s.kind === 'mine') && s.target === ship && s.targetId === ship.id) out.push(s);
      return out;
    },
    /** Whether a missile ship `source` itself let go still comes at someone. */
    comesFrom(source) {
      for (const s of slots) if (s.active && s.kind === 'missile' && s.source === source && !s.turned && s.target !== null) return true;
      return false;
    },
    /** Ship `source`'s missiles turn for no more than `seconds` from now (one still on its way up, from there). */
    blind(source, seconds) {
      for (const s of slots) if (s.active && s.kind === 'missile' && s.source === source) s.steers = Math.min(s.steers, seconds);
    },
    /** Live slots of `kind` (and of `owner`, when given). */
    countKind(kind, owner) {
      let n = 0;
      for (const s of slots) if (s.active && s.kind === kind && (owner === undefined || s.owner === owner)) n++;
      return n;
    },
  };
  return api;
}
