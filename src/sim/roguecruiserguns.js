// What the rogues' cruiser fights with (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 4): each attack a row
// of ATTACKS, each two it was given to do together a row of COMBOS, and which comes next, how soon and whether alone, by how
// much of its hull is left (STAGES). It fires only as it glides open, from guns that are clear of all of its own hull (the
// plan's `clear` and `noseClear`), at one of you at a time (bossquarry.js), and what it fires meets every navy's ships and the
// Bloom's. The lamps' light and the nose's thread are line shots (lineshot.js); the shock the lightning leaves is here.
import { Quaternion, Vector3 } from 'three';
import { GUNS, NOSE_BORE, UNIT, aimOf, boreOf, clear, muzzleAt, noseAt, noseClear } from '../gen/roguecruiserplan.js';
import { markFor, holdMark, mateOf, restAfter, showsTill, spend } from './bossquarry.js';
import { addLine } from './lineshot.js';
import { hostile } from './sides.js';

const LAMPS = Object.freeze([0, 2]);
/** The two lamps' burning light: a line from each follows, lies still and burns. */
export const LIGHT = Object.freeze({ follow: 1.6, hold: 0.65, burn: 0.55, width: boreOf(0) * UNIT, damage: 6, reach: 900 });
/** A lamp on a missile fired at it: lit for `light` s, then burnt; each lamp one every `every` s, within `reach`, looked for every `look` s. */
export const SHOOTS_DOWN = Object.freeze({ every: 3, light: 0.4, reach: 600, look: 0.25 });
/** The nose's lightning: the point parts over `parts` s, its thread feels its way, lies still, and the lightning runs down it, once. Past `reach` it finds nobody. */
export const BOLT = Object.freeze({ parts: 0.6, follow: 1.4, hold: 0.7, burn: 0, width: NOSE_BORE * UNIT, damage: 14, reach: 640, storm: true });
/** What it leaves on whoever it hit: `harm` every `beat` s for `time` s; a second hit starts the time again and adds nothing. */
export const SHOCK = Object.freeze({ harm: 2, beat: 0.5, time: 3 });
/** Down to `above` of its hull it rests from `rest[0]` to `rest[1]` s from an attack's end to the next one's warning, and every `pairs`th is two together (0: none). */
export const STAGES = Object.freeze([
  { above: 0.7, rest: [5, 5], pairs: 0 }, { above: 0.4, rest: [3, 3], pairs: 2 }, { above: 0, rest: [2.5, 3], pairs: 1 },
].map(Object.freeze));
/** With no two left to go together in the last stage, it rests this long between what it has. */
export const ALONE = 2.5;
const FIRST = 2, LOOKS = 0.25, NEAR = 900, AHEAD = Math.cos(0.7); // s of a glide before its first; s till it looks again with nobody to fire at; how far off, and how far off its prow, it goes for anybody

/**
 * Its attacks. `tell`: from the first of its warning to its harm. `can(c)`: whether it still has what it needs. `at(c, mark)`:
 * whether it may be begun at them. `begin(c, a)`, then `step(c, a, dt)`, false once it is over. `shuts`: which others would
 * shut its way out, and so never go with it.
 */
export function attacks(io) {
  return {
    lamps: {
      tell: LIGHT.follow + LIGHT.hold, shuts: [],
      can: (c) => io.any(c, LAMPS),
      at: (c, mark) => LAMPS.some((i) => io.free(c, i, mark.flight.position)),
      begin(c, a) { for (const i of LAMPS) if (io.free(c, i, a.mark.flight.position)) a.lines.push(io.line(c, a, i, LIGHT)); },
      step: (c, a) => io.flies(c, a),
    },
    lightning: {
      tell: BOLT.parts + BOLT.follow + BOLT.hold, shuts: [],
      can: (c) => !c.gone.has('prow'),
      at: (c, mark) => io.nose(c, mark.flight.position) && mark.flight.position.distanceTo(c.flight.position) < BOLT.reach,
      begin(c, a) { a.t = BOLT.parts; },
      step(c, a, dt) {
        if (a.t > 0) {
          if (!io.nose(c, a.mark.flight.position)) return false;
          if ((a.t -= dt) <= 1e-9) a.lines.push(io.line(c, a, -1, BOLT));
          return true;
        }
        return io.flies(c, a);
      },
    },
  };
}
/** The two together it was given (the design's list), by their attacks; `apart`: s the second's warning ends after the first's. */
export const COMBOS = Object.freeze([]);

/** All it may do next, out of `rows`: each alone, those of COMBOS, and any other two whose ways out do not shut each other. */
function choices(rows, combos) {
  const names = Object.keys(rows), out = names.map((n) => ({ key: n, parts: [n], apart: 0, given: true }));
  for (const { parts, apart = 0 } of combos) out.push({ key: parts.join(' '), parts, apart, given: true });
  names.forEach((a, i) => names.slice(i + 1).forEach((b) => {
    if (rows[a].shuts.includes(b) || rows[b].shuts.includes(a) || out.some((o) => o.parts.length === 2 && o.parts.includes(a) && o.parts.includes(b))) return;
    out.push({ key: `${a} ${b}`, parts: [a, b], apart: 0, given: false });
  }));
  return out;
}

const _to = new Vector3(), _q = new Quaternion(), _aim = { yaw: 0, pitch: 0 }, ORDER = Object.freeze([]);

/** `world`: `sim`, `emit`, `rng`, `sees(c)`, `foes(each)` (every ship not yours that its fire meets) and `shock(who, harm, c)`. */
export function createRogueGuns(world) {
  const { sim, emit, rng } = world, shocks = (sim.shocks = []);
  const inHers = (c, at, out) => out.copy(at).sub(c.flight.position).applyQuaternion(_q.copy(c.flight.quaternion).invert()).divideScalar(UNIT);
  const inWorld = (c, at) => at.multiplyScalar(UNIT).applyQuaternion(c.flight.quaternion).add(c.flight.position);
  const io = {
    /** Whether any of guns `list` is still on it. */
    any(c, list) { for (let k = 0; k < list.length; k++) if (!c.gone.has(GUNS[list[k]].name)) return true; return false; },
    /** Whether gun `i` can fire at `at` now, and is not at something else; whether the nose can. */
    free: (c, i, at) => !c.arms.guns[i].on && io.clear(c, i, at),
    clear: (c, i, at) => clear(i, inHers(c, at, _to), c.arms.pose),
    nose: (c, at) => noseClear(inHers(c, at, _to), c.arms.pose),
    /** Whether any line of attack `a`'s is still up. */
    flies(c, a) { for (let i = 0; i < a.lines.length; i++) if (a.lines[i] && c.arms.lines.includes(a.lines[i])) return true; return false; },
    /** Whether `at` lies ahead of it, where some gun of its may reach. */
    ahead: (c, at) => { inHers(c, at, _to); return -_to.z > AHEAD * _to.length(); },
    /** A line shot of `spec` at `a`'s mark from gun `i`, or from the nose (-1). */
    line(c, a, i, spec) {
      const { arms } = c, gun = i < 0 ? arms.nose : arms.guns[i], f = a.mark.flight, bolt = i < 0;
      gun.to.copy(f.position);
      const shot = addLine(sim.lines, {
        ship: c.parts.find((p) => p.of === (bolt ? 'prow' : GUNS[i].name)), spec, pins: true,
        muzzle: (out) => inWorld(c, bolt ? noseAt(c.fly.act, out) : muzzleAt(i, 0, c.fly.act, aimOf(i, inHers(c, gun.to, _to), c.fly.act, _aim), out)),
        lead: (t, out) => gun.to.copy(out.copy(f.position).addScaledVector(f.velocity, t)),
        ok: () => (bolt ? io.nose(c, gun.to) : io.clear(c, i, gun.to)) && !(shot?.phase === 'follow' && (!a.mark.alive || f.position.distanceTo(c.flight.position) > spec.reach)),
        hit: bolt ? (who) => shocked(who, c) : null,
      });
      if (!shot) return null;
      gun.on = true;
      arms.lines.push(shot);
      return shot;
    },
  };
  const rows = attacks(io), all = choices(rows, COMBOS);

  function shocked(who, c) {
    let s = shocks.find((k) => k.who === who);
    if (!s) shocks.push(s = { who, by: c, left: 0, next: SHOCK.beat });
    s.left = SHOCK.time;
    s.by = c;
    emit({ type: 'sheath', what: 'shocks', id: c.id, who: who.id, ...(who !== sim.player && { mate: who.id }), pos: who.flight.position.clone() });
  }
  function stepShocks(dt) {
    let n = 0;
    for (let i = 0; i < shocks.length; i++) {
      const s = shocks[i];
      if (!s.who.alive) continue;
      s.left -= dt;
      if ((s.next -= dt) <= 1e-9) { s.next += SHOCK.beat; world.shock(s.who, SHOCK.harm, s.by); }
      if (s.left > 1e-9 && s.who.alive) shocks[n++] = s;
    }
    shocks.length = n;
  }

  /** The lamps with nothing on them: each a missile that is after it. */
  function stepLamps(c, dt, able) {
    const { arms } = c;
    let free = false;
    for (let i = 0; i < c.lamps.length; i++) {
      const l = c.lamps[i], gun = arms.guns[l.gun], still = l.shot && l.part.alive && able && l.shot.active && l.shot.serial === l.serial && io.clear(c, l.gun, l.shot.pos);
      l.wait -= dt;
      if (l.shot && !still) { l.shot = null; gun.on = false; }
      if (l.shot) {
        gun.to.copy(l.shot.pos);
        if ((l.lit -= dt) <= 1e-9) {
          emit({ type: 'lampBurn', id: c.id, from: inWorld(c, muzzleAt(l.gun, 0, c.fly.act, aimOf(l.gun, inHers(c, gun.to, _to), c.fly.act, _aim), new Vector3())), to: gun.to.clone() });
          sim.ordnance.shootDown(l.shot);
          l.shot = null;
          gun.on = false;
        }
      } else if (l.part.alive && !gun.on && l.wait <= 1e-9) free = true;
    }
    if ((c.look -= dt) > 1e-9) return;
    c.look = SHOOTS_DOWN.look;
    if (free && able) lookOut(c);
  }
  /** Each lamp with nothing to do takes the nearest missile after it that it can see. */
  function lookOut(c) {
    const { arms } = c;
    for (const l of c.lamps) {
      if (!l.part.alive || l.shot || l.wait > 1e-9 || arms.guns[l.gun].on) continue;
      let best = null, near = SHOOTS_DOWN.reach;
      sim.ordnance.forEachActive((o) => {
        if (o.kind !== 'missile' || !o.target || (o.target !== c && o.target.mount?.host !== c) || !hostile(c.side, o.side ?? sim.player.side) || c.lamps.some((k) => k.shot === o)) return;
        const d = o.pos.distanceTo(c.flight.position);
        if (d < near && io.clear(c, l.gun, o.pos)) [best, near] = [o, d];
      });
      if (!best) continue;
      Object.assign(l, { shot: best, serial: best.serial, lit: SHOOTS_DOWN.light, wait: SHOOTS_DOWN.every });
      arms.guns[l.gun].on = true;
      arms.guns[l.gun].to.copy(best.pos);
    }
  }

  /** Whether gun `i` of `c` has a line up, or a missile lit. */
  function busy(c, i) {
    for (let k = 0; k < c.lamps.length; k++) if (c.lamps[k].gun === i && c.lamps[k].shot) return true;
    for (let k = 0; k < c.arms.lines.length; k++) if (c.arms.lines[k].ship.of === GUNS[i].name) return true;
    return false;
  }
  /** Whether `a` is still felt for: its nose's prongs stay parted. */
  const parts = (now) => { for (let i = 0; i < now.length; i++) if (now[i].name === 'lightning' && now[i].begun) return true; return false; };

  const stageOf = (c) => STAGES.findIndex((s) => c.dmg.hull > s.above * c.dmg.hullMax || s.above === 0);
  /** Whom its next is at: one of yours by the shared rule; with none of you to be had, the nearest of its other foes. */
  function markOf(c) {
    const may = (f) => f.position.distanceTo(c.flight.position) < NEAR && io.ahead(c, f.position);
    let mark = markFor(c, sim, 'great', { seen: world.sees(c), may, squad: true }), near = NEAR;
    if (mark) return mark;
    world.foes((e) => {
      const d = e.flight.position.distanceTo(c.flight.position);
      if (d < near && may(e.flight)) [mark, near] = [e, d];
    });
    return mark;
  }
  /** What it does next at `mark`, by seed, never the same twice running while it has another; null with nothing that can be begun. */
  function next(c, mark) {
    const { arms } = c, stage = STAGES[stageOf(c)], can = all.filter((o) => o.parts.every((n) => rows[n].can(c)));
    const two = can.filter((o) => o.parts.length === 2), given = two.filter((o) => o.given), pairs = given.length < 2 ? two : given;
    const together = pairs.length > 0 && stage.pairs > 0 && (arms.count + 1) % stage.pairs === 0;
    const from = (together ? pairs : can.filter((o) => o.parts.length === 1)).filter((o) => o.parts.every((n) => rows[n].at(c, mark)));
    const fresh = from.filter((o) => o.key !== arms.last);
    return fresh.length ? rng.pick(fresh) : from[0] ?? null;
  }
  function begin(c, o, mark) {
    const { arms } = c, last = Math.max(...o.parts.map((n, i) => rows[n].tell - i * o.apart));
    arms.last = o.key;
    arms.count++;
    arms.now = o.parts.map((name, i) => ({ name, mark, wait: last + i * o.apart - rows[name].tell, lines: [], t: 0 }));
    holdMark(c, 'great', sim.time);
    showsTill(c, 'great', sim.time + last);
  }
  /** Attack `a` of `c`'s a step on: false once it is over, or cannot be begun. */
  function goesOn(c, a, dt, able) {
    const row = rows[a.name];
    if (!a.begun) {
      if (!able || !row.can(c) || !a.mark.alive) return false;
      if (a.wait > 1e-9 && (a.wait -= dt) > 1e-9) return true;
      if (!row.at(c, a.mark)) return false;
      a.begun = true;
      row.begin(c, a);
      const mate = mateOf(c, 'great');
      emit({ type: 'sheath', what: 'warns', attack: a.name, id: c.id, ...(mate && { mate: mate.id }), pos: c.flight.position.clone(), time: row.tell });
    }
    return row.can(c) && (able || a.lines.length > 0) && row.step(c, a, dt);
  }
  /** Its attack is over: how long it rests, by what is left of it now. */
  function over(c) {
    const { arms } = c, stage = STAGES[stageOf(c)], pair = all.some((o) => o.parts.length === 2 && o.parts.every((n) => rows[n].can(c)));
    const rest = stage.pairs === 1 && !pair ? ALONE : rng.range(...stage.rest);
    arms.rest = restAfter(c, 'great', rest, sim.time);
    spend(c, 'great');
  }

  return {
    /** The guns of `c`, which has just come. */
    fit(c) {
      const gun = () => ({ on: false, to: new Vector3() });
      c.arms = { rest: FIRST, last: null, count: 0, now: ORDER, lines: [], guns: GUNS.map(gun), nose: gun(), parts: false, pose: { act: 0, parted: 0, gone: [] } };
      c.lamps = LAMPS.map((i) => ({ gun: i, part: c.parts.find((p) => p.of === GUNS[i].name), wait: 0, lit: 0, shot: null, serial: 0 }));
    },
    step(c, dt) {
      const { arms, fly } = c, { pose } = arms, able = fly.state === 'glide' && fly.act >= 1 && !fly.leaving;
      pose.act = fly.act;
      if (pose.gone.length !== c.gone.size) pose.gone = [...c.gone];
      pose.parted = Math.max(0, Math.min(1, pose.parted + (arms.parts ? dt : -dt) / BOLT.parts));
      let n = 0;
      for (let i = 0; i < arms.lines.length; i++) if (sim.lines.includes(arms.lines[i])) arms.lines[n++] = arms.lines[i];
      arms.lines.length = n;
      for (let i = 0; i < GUNS.length; i++) if (arms.guns[i].on && !busy(c, i)) arms.guns[i].on = false;
      stepLamps(c, dt, able);
      if (arms.now.length) {
        for (let i = 0; i < arms.now.length;) { if (goesOn(c, arms.now[i], dt, able)) i++; else arms.now.splice(i, 1); }
        arms.parts = parts(arms.now);
        if (!arms.now.length) over(c);
        return;
      }
      if (!able || (arms.rest -= dt) > 1e-9) return;
      const mark = markOf(c), o = mark && next(c, mark);
      if (o) begin(c, o, mark);
      else arms.rest = LOOKS;
    },
    /** It is broken, or gone: nothing of it fires on. */
    drop(c) { for (const l of c.lamps) l.shot = null; c.arms.now = ORDER; c.arms.parts = false; for (const g of c.arms.guns) g.on = false; },
    stepShocks,
  };
}
