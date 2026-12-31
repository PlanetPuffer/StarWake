// What the rogues' cruiser fights with (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 4): each attack a row
// of ATTACKS, each two it was given to do together a row of COMBOS, and which comes next, how soon and whether alone, by how
// much of its hull is left (STAGES). It fires only as it glides open, from guns that are clear of all of its own hull (the
// plan's `clear` and `noseClear`), at one of you at a time (bossquarry.js), and what it fires meets every navy's ships and the
// Bloom's. The lamps' light and the nose's thread are line shots (lineshot.js); the shock the lightning leaves is here.
import { Quaternion, Vector3 } from 'three';
import { GUNS, NOSE_BORE, UNIT, aimOf, boreOf, clear, muzzleAt, noseAt, noseClear } from '../gen/roguecruiserplan.js';
import { markFor, holdMark, mateOf, restAfter, showsTill, spend } from './bossquarry.js';
import { addLine } from './lineshot.js';
import { fireKind, hostile } from './sides.js';

const LAMPS = Object.freeze([0, 2]), GREENS = Object.freeze([4, 5]);
/** The two lamps' burning light: a line from each follows, lies still and burns. */
export const LIGHT = Object.freeze({ follow: 1.6, hold: 0.65, burn: 0.55, width: boreOf(0) * UNIT, damage: 6, reach: 900 });
/** A lamp on a missile fired at it: lit for `light` s, then burnt; each lamp one every `every` s, within `reach`, looked for every `look` s. */
export const SHOOTS_DOWN = Object.freeze({ every: 3, light: 0.4, reach: 600, look: 0.25 });
/** The nose's lightning: the point parts over `parts` s, its thread feels its way, lies still, and the lightning runs down it, once. Past `reach` it finds nobody. */
export const BOLT = Object.freeze({ parts: 0.6, follow: 1.4, hold: 0.7, burn: 0, width: NOSE_BORE * UNIT, damage: 14, reach: 640, storm: true });
/** What it leaves on whoever it hit: `harm` every `beat` s for `time` s; a second hit starts the time again and adds nothing. */
export const SHOCK = Object.freeze({ harm: 2, beat: 0.5, time: 3 });
/**
 * A stolen gun of the Bloom's throws a row of thorns, as the Crescent does from a whole horn: the row is seen where it will come, following for
 * `light` s and laid still for `hold`; then `count` leave the one muzzle, spread, and close again to `wide` across at its mark, `flies` s on (sooner from
 * nearer than `speed` takes that long). `spread`: how much harder they leave to either side than they would to get there straight.
 */
export const ROW = Object.freeze({ light: 0.9, hold: 0.35, count: 9, wide: 44, flies: 1.75, speed: 130, spread: 4, reach: 640, damage: 8, radius: 1 });
/** The other's acid spit: its muzzle fills for `light` s, then a blob every `every` s for `time` s at whoever is nearest within `reach`, at where they are (so whoever moves across it is missed), `wild` radians off at most. */
export const SPIT = Object.freeze({ light: 0.6, every: 0.1, time: 1.8, speed: 270, reach: 640, damage: 2, radius: 0.6, wild: 0.02, look: 0.25 });
/** Down to `above` of its hull it rests from `rest[0]` to `rest[1]` s from an attack's end to the next one's warning, and every `pairs`th is two together (0: none). */
export const STAGES = Object.freeze([
  { above: 0.7, rest: [5, 5], pairs: 0 }, { above: 0.4, rest: [3, 3], pairs: 2 }, { above: 0, rest: [2.5, 3], pairs: 1 },
].map(Object.freeze));
/** With no two left to go together in the last stage, it rests this long between what it has. */
export const ALONE = 2.5;
const FIRST = 2, LOOKS = 0.25, AGAIN = 1, NEAR = 900, AHEAD = Math.cos(0.7); // s of a glide before its first; s till it looks again with nobody to fire at; s of rest after two it gave up; how far off, and how far off its prow, it goes for anybody

/**
 * Its attacks. `tell`: how long its warning is. `can(c)`: whether it still has what it needs. `at(c, mark, taken)`:
 * whether it may be begun at them with a gun not in `taken`, which its own is then put in. `loose`: it goes for whoever is nearest, at no mark. `begin(c, a)`, then `step(c, a, dt)`, false once it is over. `shuts`: which others would
 * shut its way out, and so never go with it.
 */
export function attacks(io) {
  return {
    lamps: {
      tell: LIGHT.follow + LIGHT.hold, shuts: [],
      can: (c) => io.any(c, LAMPS),
      at: (c, mark) => LAMPS.some((i) => io.reaches(c, i, mark, LIGHT)),
      begin(c, a) { for (const i of LAMPS) if (io.reaches(c, i, a.mark, LIGHT)) a.lines.push(io.line(c, a, i, LIGHT)); },
      step: (c, a) => io.flies(c, a),
    },
    lightning: {
      tell: BOLT.parts + BOLT.follow + BOLT.hold, shuts: [],
      can: (c) => !c.gone.has('prow'),
      at: (c, mark) => io.nose(c, mark.flight.position) && io.nose(c, io.led(mark, BOLT)) && mark.flight.position.distanceTo(c.flight.position) < BOLT.reach,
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
    thorns: {
      tell: ROW.light + ROW.hold, shuts: [],
      can: (c) => io.any(c, GREENS),
      at: (c, mark, taken) => io.green(c, taken, (i) => io.lay(c, i, mark, ROW.light + ROW.hold) && io.whole(c, i)) >= 0,
      begin(c, a) { a.gun = io.green(c, [], (i) => io.lay(c, i, a.mark, ROW.light + ROW.hold) && io.whole(c, i)); },
      step(c, a, dt) {
        const { row } = c.arms;
        if (c.gone.has(GUNS[a.gun].name)) return false;
        a.t += dt;
        c.arms.guns[a.gun].lit = row.fill = Math.min(1, a.t / ROW.light);
        if (!row.laid) {
          if (!a.mark.alive || !io.lay(c, a.gun, a.mark, ROW.light + ROW.hold - a.t)) return false;
          row.laid = a.t >= ROW.light - 1e-9;
        }
        if (a.t < ROW.light + ROW.hold - 1e-9) return true;
        io.throws(c, a);
        return false;
      },
    },
    spit: {
      tell: SPIT.light, shuts: [], loose: true,
      can: (c) => io.any(c, GREENS),
      at: (c, mark, taken) => io.green(c, taken, (i) => io.nearest(c, i) !== null) >= 0,
      begin(c, a) { a.gun = io.green(c, [], (i) => io.nearest(c, i) !== null); a.look = a.next = 0; },
      step(c, a, dt) {
        const gun = c.arms.guns[a.gun];
        if (c.gone.has(GUNS[a.gun].name)) return false;
        a.t += dt;
        gun.lit = Math.min(1, a.t / SPIT.light);
        if ((a.look -= dt) <= 1e-9) { a.look = SPIT.look; a.who = io.nearest(c, a.gun); }
        if (a.who?.alive) gun.to.copy(a.who.flight.position);
        if (a.t < SPIT.light - 1e-9) return true;
        if ((a.next -= dt) <= 1e-9) { a.next += SPIT.every; io.spits(c, a); }
        return a.t < SPIT.light + SPIT.time;
      },
    },
  };
}
/** The two together it was given (the design's list), by their attacks; `apart`: s the second's warning ends after the first's. */
export const COMBOS = Object.freeze([{ parts: ['lamps', 'thorns'] }, { parts: ['lightning', 'spit'] }].map(Object.freeze));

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

const _to = new Vector3(), _from = new Vector3(), _way = new Vector3(), _led = new Vector3(), _side = new Vector3(), _q = new Quaternion(), _aim = { yaw: 0, pitch: 0 }, ORDER = Object.freeze([]);

/** `world`: `sim`, `emit`, `rng`, `sees(c)`, `foes(each)` (every ship not yours that its fire meets) and `shock(who, harm, c)`. */
export function createRogueGuns(world) {
  const { sim, emit, rng } = world, shocks = (sim.shocks = []);
  const inHers = (c, at, out) => out.copy(at).sub(c.flight.position).applyQuaternion(_q.copy(c.flight.quaternion).invert()).divideScalar(UNIT);
  const inWorld = (c, at) => at.multiplyScalar(UNIT).applyQuaternion(c.flight.quaternion).add(c.flight.position);
  const io = {
    /** Whether any of guns `list` is still on it. */
    any(c, list) { for (let k = 0; k < list.length; k++) if (!c.gone.has(GUNS[list[k]].name)) return true; return false; },
    /** Where `mark` will be when a line of `spec` at it lies still and burns; whether gun `i`, at nothing else, can fire there and at where it is; whether it, or the nose, can fire at `at`. */
    led: (mark, spec) => _led.copy(mark.flight.position).addScaledVector(mark.flight.velocity, spec.follow + spec.hold),
    reaches: (c, i, mark, spec) => !c.arms.guns[i].on && io.clear(c, i, mark.flight.position) && io.clear(c, i, io.led(mark, spec)),
    clear: (c, i, at) => clear(i, inHers(c, at, _to), c.arms.pose),
    nose: (c, at) => noseClear(inHers(c, at, _to), c.arms.pose),
    /** Where the fire of gun `i` leaves it, laid on `at`, into `out`. */
    muzzle: (c, i, at, out) => inWorld(c, muzzleAt(i, 0, c.fly.act, aimOf(i, inHers(c, at, _to), c.fly.act, _aim), out)),
    /** The first of the Bloom's guns that is doing nothing, is not in `taken` and that `may(i)`: put in there; -1 for none. */
    green(c, taken, may) {
      for (const i of GREENS) if (!c.gone.has(GUNS[i].name) && !c.arms.guns[i].on && !taken.includes(i) && may(i)) { taken.push(i); return i; }
      return -1;
    },
    /** The row gun `i` would throw at `mark` in `wait` s, laid into `arms.row`: where its middle comes to be and when, and which way it lies, flat to the ship (it is to be seen while `fill` is over 0): false if that is out of its reach. */
    lay(c, i, mark, wait) {
      const { row, guns } = c.arms, f = mark.flight;
      row.flies = Math.min(ROW.flies, f.position.distanceTo(c.flight.position) / ROW.speed);
      row.at.copy(f.position).addScaledVector(f.velocity, wait + row.flies);
      row.laid = false;
      if (row.at.distanceTo(c.flight.position) > ROW.reach || !io.clear(c, i, row.at)) return false;
      row.across.set(1, 0, 0).applyQuaternion(c.flight.quaternion).projectOnPlane(_way.copy(row.at).sub(c.flight.position).normalize()).normalize();
      row.gun = i;
      guns[i].to.copy(row.at);
      return true;
    },
    /** How far to the side of the row's middle thorn `k` comes. */
    aside: (k) => (k / (ROW.count - 1) - 0.5) * ROW.wide,
    /** Whether thorn `k` of the row gun `i` has laid flies clear of all of it: the way it leaves, and the way to where it comes (it bends between the two). */
    thornClear(c, i, k) {
      const { row } = c.arms, w = io.aside(k);
      return io.clear(c, i, _way.copy(row.at).addScaledVector(row.across, w * ROW.spread)) && io.clear(c, i, _way.copy(row.at).addScaledVector(row.across, w));
    },
    whole(c, i) { for (let k = 0; k < ROW.count; k++) if (!io.thornClear(c, i, k)) return false; return true; },
    /** The row `a` has laid, thrown: each thorn that is clear of the ship. */
    throws(c, a) {
      const { row } = c.arms, { flies } = row, from = io.muzzle(c, a.gun, row.at, new Vector3());
      let thrown = 0;
      for (let k = 0; k < ROW.count; k++) {
        if (!io.thornClear(c, a.gun, k)) continue;
        const w = io.aside(k), vel = _way.copy(row.at).sub(from).addScaledVector(row.across, w * ROW.spread).divideScalar(flies);
        if (io.fires(c, from, vel, { damage: ROW.damage, radius: ROW.radius, life: flies * 1.3, kind: 'thorn', pull: row.across.clone().multiplyScalar((-2 * (ROW.spread - 1) * w) / flies ** 2) })) thrown++;
      }
      a.struck = thrown > 0;
      if (thrown) emit({ type: 'sheath', what: 'thorns', id: c.id, gun: a.gun, thrown, pos: from, ...(a.mark !== sim.player && { mate: a.mark.id }) });
    },
    /** One of the Bloom's shots from it. */
    fires: (c, pos, vel, shot) => sim.projectiles.spawn({ pos, vel, owner: 'enemy', damageKind: fireKind('bloom'), source: c.id, side: c.side, clearOf: c, ...shot, damage: shot.damage * sim.difficulty.damage }),
    /** Whoever that it may hurt is nearest to it and within reach of gun `i`'s spit; null for nobody. */
    nearest(c, i) {
      let who = null, near = SPIT.reach;
      const look = (e) => {
        const d = e.flight.position.distanceTo(c.flight.position);
        if (d < near && io.clear(c, i, e.flight.position)) [who, near] = [e, d];
      };
      if (sim.player.alive && world.sees(c)) look(sim.player);
      for (const w of sim.wing) if (w.alive) look(w);
      world.foes(look);
      return who;
    },
    /** A blob of attack `a`'s spit, if there is anybody and its way is clear. */
    spits(c, a) {
      const { to } = c.arms.guns[a.gun], wild = () => rng.range(-SPIT.wild, SPIT.wild);
      if (!a.who?.alive) return;
      const from = io.muzzle(c, a.gun, to, _from), far = _way.copy(to).sub(from).length();
      const at = _side.set(wild(), wild(), wild()).multiplyScalar(far).add(to);
      if (!io.clear(c, a.gun, at)) return;
      if (!a.struck) { a.struck = true; emit({ type: 'sheath', what: 'spit', id: c.id, gun: a.gun, time: SPIT.time, pos: from.clone() }); }
      io.fires(c, from, _way.copy(at).sub(from).setLength(SPIT.speed), { damage: SPIT.damage, radius: SPIT.radius, life: SPIT.reach / SPIT.speed, kind: 'acidfire' });
    },
    /** Whether any line of attack `a`'s is still up; one that burns has struck. */
    flies(c, a) {
      let up = false;
      for (let i = 0; i < a.lines.length; i++) if (a.lines[i] && c.arms.lines.includes(a.lines[i])) { up = true; a.struck ||= a.lines[i].phase === 'burn'; }
      return up;
    },
    /** Whether `at` lies ahead of it, where some gun of its may reach. */
    ahead: (c, at) => { inHers(c, at, _to); return -_to.z > AHEAD * _to.length(); },
    /** A line shot of `spec` at `a`'s mark from gun `i`, or from the nose (-1). */
    line(c, a, i, spec) {
      const { arms } = c, gun = i < 0 ? arms.nose : arms.guns[i], f = a.mark.flight, bolt = i < 0;
      gun.to.copy(f.position);
      const shot = addLine(sim.lines, {
        ship: c.parts.find((p) => p.of === (bolt ? 'prow' : GUNS[i].name)), spec, pins: true,
        muzzle: (out) => (bolt ? inWorld(c, noseAt(c.fly.act, out)) : io.muzzle(c, i, gun.to, out)),
        lead: (t, out) => gun.to.copy(out.copy(f.position).addScaledVector(f.velocity, t)),
        ok: () => !a.off && (bolt ? io.nose(c, gun.to) : io.clear(c, i, gun.to)) && !(shot?.phase === 'follow' && (!a.mark.alive || f.position.distanceTo(c.flight.position) > spec.reach)),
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
          emit({ type: 'lampBurn', id: c.id, from: io.muzzle(c, l.gun, gun.to, new Vector3()), to: gun.to.clone() });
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

  /** Whether gun `i` of `c` has a line up, a missile lit, or a row or its spit under way. */
  function busy(c, i) {
    if (c.arms.under?.gun === i) return true;
    for (let k = 0; k < c.arms.now.length; k++) if (c.arms.now[k].gun === i) return true;
    for (let k = 0; k < c.lamps.length; k++) if (c.lamps[k].gun === i && c.lamps[k].shot) return true;
    for (let k = 0; k < c.arms.lines.length; k++) if (c.arms.lines[k].ship.of === GUNS[i].name) return true;
    return false;
  }
  /** Gun `i` is doing nothing any more. */
  function still({ guns, row }, i) { guns[i].on = false; guns[i].lit = 0; if (row.gun === i) row.fill = 0; }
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
    const at = (o) => { const taken = []; return o.parts.every((n) => rows[n].at(c, mark, taken)); };
    const two = can.filter((o) => o.parts.length === 2), given = two.filter((o) => o.given), pairs = given.length < 2 ? two : given;
    const together = pairs.length > 0 && stage.pairs > 0 && (arms.count + 1) % stage.pairs === 0;
    const from = (together ? pairs : can.filter((o) => o.parts.length === 1 && !rows[o.parts[0]].loose)).filter(at);
    const fresh = from.filter((o) => o.key !== arms.last);
    return fresh.length ? rng.pick(fresh) : from[0] ?? null;
  }
  const attack = (name, mark, wait) => ({ name, mark, wait, begun: false, struck: false, off: false, lines: [], gun: -1, t: 0 });
  function begin(c, o, mark) {
    const { arms } = c, last = Math.max(...o.parts.map((n, i) => rows[n].tell - i * o.apart));
    arms.last = o.key;
    arms.count++;
    arms.now = o.parts.map((name, i) => attack(name, mark, last + i * o.apart - rows[name].tell));
    holdMark(c, 'great', sim.time);
    showsTill(c, 'great', sim.time + last);
  }
  /** Attack `a` of `c`'s a step on (`under`: under a rest, at whoever is nearest): false once it is over, or cannot be begun. */
  function goesOn(c, a, dt, able, under = false) {
    const row = rows[a.name];
    if (!a.begun) {
      if (!able || !row.can(c) || (!row.loose && !a.mark.alive)) return false;
      if (a.wait > 1e-9 && (a.wait -= dt) > 1e-9) return true;
      if (!row.at(c, a.mark, [])) return false;
      a.begun = true;
      row.begin(c, a);
      if (a.gun >= 0) c.arms.guns[a.gun].on = true;
      const mate = under ? null : mateOf(c, 'great');
      emit({ type: 'sheath', what: 'warns', attack: a.name, id: c.id, ...(mate && { mate: mate.id }), ...(under && { under }), pos: c.flight.position.clone(), time: row.tell });
    }
    return row.can(c) && (able || a.lines.length > 0) && row.step(c, a, dt);
  }
  /** Whether it still has two that go together; whether it does nothing else now. */
  const paired = (c) => all.some((o) => o.parts.length === 2 && o.parts.every((n) => rows[n].can(c)));
  const onlyTwos = (c) => STAGES[stageOf(c)].pairs === 1 && paired(c);
  /** Number `i` of what it does now is over. In the last stage nothing comes alone: with one of two broken off before it struck, the other is given up as well, if it has not. */
  function ends(c, i) {
    const { now } = c.arms, [a] = now.splice(i, 1), other = now[0];
    if (a.struck || !other || other.struck || !onlyTwos(c)) return;
    other.off = true;
    now.length = 0;
    c.arms.off = true;
  }
  /** Its attack is over: how long it rests, by what is left of it now. */
  function over(c) {
    const { arms } = c, stage = STAGES[stageOf(c)];
    arms.rest = arms.off ? AGAIN : restAfter(c, 'great', stage.pairs === 1 && !paired(c) ? ALONE : rng.range(...stage.rest), sim.time);
    arms.off = false;
    spend(c, 'great');
    if (stage.pairs !== 1 && rows.spit.can(c) && arms.rest > SPIT.light + SPIT.time) arms.under = attack('spit', null, 0); // (over before the next warning)
  }

  return {
    /** The guns of `c`, which has just come. */
    fit(c) {
      const gun = () => ({ on: false, lit: 0, to: new Vector3() });
      c.arms = { rest: FIRST, last: null, count: 0, now: ORDER, under: null, off: false, lines: [], guns: GUNS.map(gun), nose: gun(), row: { gun: -1, at: new Vector3(), across: new Vector3(), flies: 0, fill: 0, laid: false }, parts: false, pose: { act: 0, parted: 0, gone: [] } };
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
      for (let i = 0; i < GUNS.length; i++) if (arms.guns[i].on && !busy(c, i)) still(arms, i);
      stepLamps(c, dt, able);
      if (arms.under && !goesOn(c, arms.under, dt, able, true)) arms.under = null;
      if (arms.now.length) {
        for (let i = 0; i < arms.now.length;) { if (goesOn(c, arms.now[i], dt, able)) i++; else ends(c, i); }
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
    drop(c) { for (const l of c.lamps) l.shot = null; c.arms.now = ORDER; c.arms.under = null; c.arms.parts = false; for (let i = 0; i < GUNS.length; i++) still(c.arms, i); },
    stepShocks,
  };
}
