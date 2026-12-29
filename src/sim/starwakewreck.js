// The breaking wreck, the first of the last duel's three places (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its three
// places"): the dead Gate's own great pieces (gatebody.js scatter), adrift about the two of you, solid, slowly turning. Here are where they
// lie, laid by hand, and how they come there from where the Gate broke open; needle and thread, whose ways are laid gap by gap; the wound
// that closes when nobody hits it; and the way out, as they fly apart and the jump is torn open. starwakefight.js flies the ship by it.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three';

/** It ends `to` this share of its hull. The pieces take `gathers` s to come from the broken Gate. Their middle keeps within `free` of where you will be in `ahead` s, so that some of them stand before you: it drifts there at `follows` of what is over, `drift` a second at the most. It leads you to a gap for `leads` s at the most, faces you for `front` s at a time, and its main gun does `harm` of what it does later: there is less room here. Its `dash` comes sooner than later on, and does more. */
export const WRECK = Object.freeze({ to: 0.75, gathers: 5, free: 450, follows: 0.35, drift: 100, ahead: 4.5, leads: 3.5, front: 5.5, harm: 0.85, dash: Object.freeze({ first: 6, every: 6, harm: 0.4 }) });
/** Unhurt for `after` s a plate shuts, and `back` of its hull is back; from `shows` on it is seen to be closing. */
export const WOUND = Object.freeze({ after: 8, shows: 2.5, back: 0.04 });
/** Needle and thread: the first `first` s in, then `every` s apart; it sews at `speed`, and the pieces are shut `shuts` s after its thread whitens, stay so `stays` and go back in `parts`. Harm in shares of a stock hull: `between` them as they shut, which crushes your shield too, that is not back for `crushed` s; `stitch` for touching the thread. */
export const NEEDLE = Object.freeze({ first: 9, every: 6, speed: 400, near: 520, stitches: 5, apart: 92, off: 46, shuts: 3, stays: 0.7, parts: 3.5, between: 0.4, crushed: 12, stitch: 0.12, thick: 5, again: 0.8, long: 330, wide: 150 });
/** The way out: it holds its fire, the pieces go, `opens` s in the jump is torn open `far` before you, it is in at `in`, you are drawn from `draws` on and are `through`. */
export const TEAR = Object.freeze({ opens: 0.7, far: 330, in: 1.7, draws: 1.9, through: 3.4, goes: 330, spins: 0.5 });

const HALF = 150, BY = 130;          // from the middle of a gap to its two pieces: of the three laid for the needle, and of the others
const ROOM = 30;                     // its way through a gap keeps so far off a planet and a star
const CLEAR = 80, BEYOND = 150;      // the way into the torn jump keeps so far off them, and so far on past the tear
const HEART = 430, NEAR = 780, PAST = 150; // how large the Gate's broken heart is, from its middle; how far from you their middle comes at the most, wherever the Gate died; and how far past you, when you are close to it: then its heart drifts off
const ROCK = Object.freeze({ turn: 0.15, nod: 0.05, every: 47 }); // how far a piece turns to and fro, about its own face and along itself (radians), and how long that takes (s)
/** The eight corners about their middle, by the signs of their axes: the Gate's broken heart lies in one, three arcs with a horn next to it, three with a warship beyond; the last is left open, and you come in by it. */
const HORNS = [0, 1, 2].map((k) => [0, 1, 2].map((a) => (a === k ? 1 : -1))), SHIPS = [0, 1, 2].map((j) => [0, 1, 2].map((a) => (a === j ? -1 : 1)));
/** Each arc's corner: its `sign`, and which axis its outside is turned out along, which it lies along, and which its back is to. */
export const CORNERS = Object.freeze([
  ...HORNS.map((sign, k) => ({ horn: true, sign, out: (k + 1) % 3, along: k, back: (k + 2) % 3 })),
  ...SHIPS.map((sign, j) => ({ horn: false, sign, out: (j + 2) % 3, along: (j + 1) % 3, back: j })),
].map(Object.freeze));
/** The gaps it sews, each between two of CORNERS: `across` it, the axis the two lie `along`, and `over`, up out of it. `half` as wide as it is laid. */
export const GAPS = Object.freeze([
  ...[0, 1, 2].map((k) => ({ a: k, b: 3 + (k + 2) % 3, across: (k + 1) % 3, along: k, over: (k + 2) % 3, half: HALF })),   // both turn their ribbed insides to it
  ...[0, 1, 2].map((k) => ({ a: k, b: 3 + (k + 1) % 3, across: (k + 2) % 3, along: k, over: (k + 1) % 3, half: BY })),
].map(Object.freeze));

const _v = new Vector3(), _w = new Vector3(), _u = new Vector3(), _q = new Quaternion(), _r = new Quaternion(), _m = new Matrix4(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const axis = (a, s, out) => out.set(0, 0, 0).setComponent(a, s);
const ease = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/** How a piece stands in corner `c`: its outside out, its back away from their middle. */
function stands(c) {
  const out = axis(c.out, c.sign[c.out], new Vector3()), back = axis(c.back, c.sign[c.back], new Vector3());
  return new Quaternion().setFromRotationMatrix(_m.makeBasis(out, new Vector3().crossVectors(back, out), back));
}
/** Where the middle of a piece as large as `hull` lies in corner `c`, by its own box, so that every gap is as wide as it is laid. */
function lies(c, face, hull) {
  _v.copy(hull.max).sub(hull.min).multiplyScalar(0.5).applyQuaternion(face);
  return new Vector3(...c.sign.map((s, a) => s * ((a === c.out ? HALF : BY) + Math.abs(_v.getComponent(a)))));
}

/**
 * The place, of the pieces of `wreck` (gatebody.js scatter), for the duel of `you`. `io`: `touch(from, to, pad)` how far along that line (0 to 1) it meets
 * a piece, or null; `room(at)` how far that is off a planet or star; `burn(share)`; `knot(at)` a knot of its thread stands there, which any shot undoes; `emit`.
 */
export function createWreck(wreck, you, rng, io) {
  const wanted = new Vector3(), heart = wreck.flight, backs = new Vector3(), pieces = [], at = new Vector3(), vel = new Vector3(), turn = new Quaternion(), local = new Vector3();
  layOut();
  const n = { mode: 'none', t: 0, gap: null, way: null, long: 0, nextAt: NEEDLE.first, rests: 0, ends: [], knots: [], stitched: 0, tight: 0, shut: 0, tilt: 0, touched: 0, side: 1, struck: false, count: 0,
    /** How far you are out of the gap it sews, up out of it or down. */
    over: () => into(you.flight.position, local).sub(middleOf(n.gap, _w)).getComponent(GAPS[n.gap].over) };
  const w = {
    pieces, at, vel, turn, needle: n, t: 0, on: true, still: 0, mended: 0, leaving: null, tear: { at: new Vector3(), way: new Vector3(), open: 0 },
    /** How far its wound has closed since it is seen to (0 to 1). */
    get closing() { return w.still <= WOUND.shows ? 0 : (w.still - WOUND.shows) / (WOUND.after - WOUND.shows); },
    get sewing() { return n.mode === 'sews'; },
    /** Whether it pulls its thread tight. */
    get pulls() { return n.mode === 'tight'; },
    /** Whether it fires nothing: it sews, or it is on its way out. */
    get quiet() { return w.on && (n.mode === 'sews' || w.leaving !== null); },
    get gone() { return w.on && w.leaving !== null && w.leaving >= TEAR.in; },
    /** Whether the next great attack is the needle's: it takes turns with the dash. */
    due: (now) => n.mode === 'none' && now >= n.nextAt,
    /** The middle of the gap nearest to you, into `out`, or null: where it leads you when the needle is due. */
    leads(out) {
      let best = null, least = Infinity;
      into(you.flight.position, local);
      GAPS.forEach((g, i) => {
        if (!pieceIn(g.a) || !pieceIn(g.b)) return;
        const d = middleOf(i, _w).distanceToSquared(local);
        if (d < least) [least, best] = [d, i];
      });
      return best === null ? null : world(middleOf(best, _w), out);
    },
    struck() { const was = w.closing; w.still = 0; if (was > 0) io.emit('held', heart.position); },
    begins, leave,
    step,
    /** All of it let go. */
    end() { w.on = false; cutAll(); n.mode = 'none'; },
  };
  return w;

  // ---------- where they lie ----------

  /** Their middle, and which way the whole is turned: the heart stays where the Gate died, unless you are close to it, and the open corner is turned to you. Each arc goes to the corner of its kind that is nearest to it; with every warship thrown, two of those that are left stand where a warship would, so that there is a gap to sew. */
  function layOut() {
    const reach = BY + HEART, diagonal = _w.set(1, 1, 1).normalize(), to = _u.copy(you.flight.position).sub(heart.position);
    const far = to.length();
    if (far < 1) to.set(0, 0, 1); else to.divideScalar(far);
    const face = new Quaternion().setFromUnitVectors(diagonal, to), off = reach * Math.sqrt(3), middle = to.clone().multiplyScalar(Math.max(Math.min(off, far + PAST), far - NEAR)).add(heart.position), arcs = wreck.ai.thrown.filter((o) => o.piece);
    let best = Infinity, laid = [];
    for (let r = 0; r < 3; r++) {
      const q = new Quaternion().setFromAxisAngle(to, (r * 2 * Math.PI) / 9).multiply(face), taken = nearest(arcs, q, middle);
      if (taken.sum < best) { best = taken.sum; turn.copy(q); laid = taken.of; }
    }
    at.copy(middle);
    for (const [o, c] of laid) {
      const base = stands(CORNERS[c]);
      pieces.push({ o, corner: c, face: base, home: lies(CORNERS[c], base, o.hull), from: o.flight.position.clone(), as: o.flight.quaternion.clone(), late: rng.range(0, 2 * Math.PI), moves: new Vector3(), leans: 0, fly: new Vector3(), spin: new Vector3() });
    }
    backs.copy(to).multiplyScalar(Math.min(0, far + PAST - off));
    heart.velocity.set(0, 0, 0);
  }
  /** `arcs` each in a corner of its kind, if the whole is turned `q` about `middle`; and how far they have to go in all. */
  function nearest(arcs, q, middle) {
    const ships = arcs.some((o) => o.arc % 2 === 0), left = ships ? [0, 1, 2, 3, 4, 5] : [GAPS[0].a, GAPS[0].b, GAPS[3].b], of = [];
    let sum = 0;
    for (const o of arcs) {
      let least = Infinity, c = -1;
      for (const i of left) {
        if (ships && CORNERS[i].horn !== (o.arc % 2 === 1)) continue;
        const d = _v.fromArray(CORNERS[i].sign).multiplyScalar(450).applyQuaternion(q).add(middle).distanceTo(o.flight.position);
        if (d < least) [least, c] = [d, i];
      }
      if (c < 0) continue;
      left.splice(left.indexOf(c), 1);
      of.push([o, c]);
      sum += least;
    }
    return { of, sum };
  }
  function into(p, out) { return out.copy(p).sub(at).applyQuaternion(_q.copy(turn).invert()); }
  function world(p, out) { return out.copy(p).applyQuaternion(turn).add(at); }

  /** The pieces a step on: come from the broken Gate, turning to and fro, drawn together, drifting after you; or flying apart. */
  function drift(dt) {
    const off = _u.copy(you.flight.position).addScaledVector(you.flight.velocity, WRECK.ahead).sub(at), far = off.length(), pace = far > WRECK.free && w.leaving === null && n.mode === 'none' ? Math.min(WRECK.drift, WRECK.follows * (far - WRECK.free)) : 0;
    vel.lerp(off.multiplyScalar(pace / Math.max(far, 1)), 1 - Math.exp(-dt / 0.8));
    at.addScaledVector(vel, dt);
    heart.velocity.copy(vel);
    const u = ease(w.t / WRECK.gathers), goes = u - ease((w.t - dt) / WRECK.gathers);
    heart.position.addScaledVector(vel, dt).addScaledVector(backs, goes);
    const away = w.leaving === null ? 0 : w.leaving;
    for (const p of pieces) {
      const f = p.o.flight, was = _w.copy(f.position), rock = (2 * Math.PI * w.t) / ROCK.every + p.late;
      if (away > 0) {
        f.velocity.addScaledVector(p.fly, dt);
        f.position.addScaledVector(f.velocity, dt);
        const s = p.spin.length();
        f.quaternion.premultiply(_q.setFromAxisAngle(_v.copy(p.spin).divideScalar(s), s * dt * ease(away)));
        continue;
      }
      world(_v.copy(p.home).add(p.moves), f.position);
      f.quaternion.copy(turn).multiply(p.face).multiply(_r.setFromAxisAngle(X, ROCK.turn * Math.sin(rock))).multiply(_r.setFromAxisAngle(Y, ROCK.nod * Math.sin(1.3 * rock)));
      if (p.leans !== 0) f.quaternion.premultiply(_r.setFromAxisAngle(axis(GAPS[n.gap].over, 1, _v).applyQuaternion(turn), p.leans));
      if (u < 1) {
        f.position.lerp(p.from, 1 - u);
        f.quaternion.slerp(p.as, 1 - u);
      }
      f.velocity.copy(f.position).sub(was).divideScalar(dt);
    }
  }

  // ---------- needle and thread ----------

  /** It begins to sew a gap you are in, from where it is, if there is one and it has a free way there: whether it did. */
  function begins(f, now) {
    if (w.t < WRECK.gathers || w.leaving !== null) return false;
    into(_v.copy(you.flight.position).addScaledVector(you.flight.velocity, 1), local);
    let least = Infinity;
    n.gap = -1;
    GAPS.forEach((g, i) => {
      const a = pieceIn(g.a), b = pieceIn(g.b);
      if (!a || !b) return;
      const m = middleOf(i, _w), across = Math.abs(local.getComponent(g.across)), along = Math.abs(local.getComponent(g.along) - m.getComponent(g.along)), over = Math.abs(local.getComponent(g.over) - m.getComponent(g.over));
      const off = across + 0.4 * along + 0.6 * over;
      if (across < g.half && along < NEEDLE.long && over < NEEDLE.wide + 40 && off < least) { least = off; n.gap = i; }
    });
    if (n.gap < 0) return false;
    const g = GAPS[n.gap], m = middleOf(n.gap, new Vector3()), high = clamp(local.getComponent(g.over) - m.getComponent(g.over), 60), long = clamp(local.getComponent(g.along) - m.getComponent(g.along), NEEDLE.long - NEEDLE.apart * NEEDLE.stitches / 2 - 20);
    const from = into(f.position, _u), back = from.getComponent(g.along) < m.getComponent(g.along) + long ? 1 : -1;
    n.side = from.getComponent(g.across) < 0 ? -1 : 1;
    n.back = back;
    n.ends.length = 0;
    const turns = [];
    for (let k = 0; k <= NEEDLE.stitches; k++) {
      const p = new Vector3(), s = n.side * (k % 2 ? -1 : 1);
      p.setComponent(g.across, s * (g.half - NEEDLE.off));
      p.setComponent(g.along, m.getComponent(g.along) + long + back * NEEDLE.apart * (k - NEEDLE.stitches / 2));
      p.setComponent(g.over, m.getComponent(g.over) + high);
      turns.push(p);
      const [piece, end] = [pieceIn(s < 0 === CORNERS[g.a].sign[g.across] < 0 ? g.a : g.b), world(p, new Vector3())], to = axis(g.across, s, new Vector3()).applyQuaternion(turn).multiplyScalar(260).add(end), hit = io.touch(end, to, 0);
      end.lerp(to, hit ?? 0.2);
      n.ends.push({ piece, on: end.sub(piece.o.flight.position).applyQuaternion(_q.copy(piece.o.flight.quaternion).invert()), at: new Vector3() });
    }
    const last = turns[turns.length - 1].clone();
    last.setComponent(g.along, last.getComponent(g.along) + back * 130).setComponent(g.across, 0);
    if (io.touch(f.position, world(turns[0], _v), 26) !== null || f.position.distanceTo(_v) > NEEDLE.near) return false;
    if (turns.some((p) => io.room(world(p, _v)) < ROOM)) return false; // they have drifted by a planet
    n.way = new CatmullRomCurve3([into(f.position, new Vector3()), ...turns, last], false, 'centripetal');
    n.long = n.way.getLength();
    const lengths = n.way.getLengths(), per = lengths.length - 1;
    n.passes = turns.map((_, k) => lengths[Math.round(((k + 1) / (turns.length + 1)) * per)]); // how far along it each turn is
    Object.assign(n, { mode: 'sews', t: 0, count: n.count + 1, stitched: 0, tight: 0, shut: 0, tilt: 0, struck: false, touched: 0, nextAt: Infinity });
    n.knots.length = 0;
    io.emit('sews', f.position);
    return true;
  }
  function pieceIn(c) { return pieces.find((p) => p.corner === c); }
  /** The middle of gap `i`, in their own frame. */
  function middleOf(i, out) {
    const g = GAPS[i], a = pieceIn(g.a), b = pieceIn(g.b);
    return out.copy(a.home).add(b.home).multiplyScalar(0.5).setComponent(g.across, 0);
  }
  /** Whether stitch `k` still holds. */
  function holds(k) { return k < n.knots.length && n.knots[k].holds; }

  function sew(dt) {
    if (n.mode === 'none') return;
    n.t += dt;
    n.touched = Math.max(0, n.touched - dt);
    for (const e of n.ends) e.at.copy(e.on).applyQuaternion(e.piece.o.flight.quaternion).add(e.piece.o.flight.position);
    if (n.mode === 'sews') {
      const gone = n.t * NEEDLE.speed;
      while (n.stitched < NEEDLE.stitches && gone >= n.passes[n.stitched + 1]) {
        const k = n.stitched++, mid = new Vector3().addVectors(n.ends[k].at, n.ends[k + 1].at).multiplyScalar(0.5);
        n.knots.push({ holds: true, at: mid, shell: io.knot(mid) });
        n.knots[k].serial = n.knots[k].shell?.serial;
      }
      if (gone >= n.long) { n.mode = 'tight'; n.t = 0; io.emit('tight', n.knots[2]?.at ?? you.flight.position); }
    }
    const g = GAPS[n.gap];
    n.knots.forEach((knot, k) => {
      if (!knot.holds) return;
      knot.at.addVectors(n.ends[k].at, n.ends[k + 1].at).multiplyScalar(0.5);
      if (!knot.shell?.active || knot.shell.serial !== knot.serial) { // shot through
        knot.holds = false;
        io.emit('cut', knot.at);
      } else knot.shell.pos.copy(knot.at);
    });
    if (n.mode === 'tight' || n.mode === 'sews') touch();
    if (n.mode === 'sews') return;
    const open = opened();
    if (n.mode === 'tight') {
      n.tight = Math.min(1, n.t / 0.4);
      n.tilt += (open - n.tilt) * (1 - Math.exp(-dt / 0.3));
      n.shut = open === 2 ? Math.max(0, n.shut - dt / NEEDLE.parts) : Math.max(n.shut, Math.min(1, n.t / NEEDLE.shuts) ** 1.7);
      if (n.t >= NEEDLE.shuts) {
        if (open !== 2 && between(open)) { n.struck = true; io.burn(NEEDLE.between); io.crush(NEEDLE.crushed); }
        io.emit(open === 2 ? 'falls' : 'shut', world(middleOf(n.gap, _v), _w));
        cutAll();
        Object.assign(n, { mode: 'shut', t: 0 });
      }
    } else if (n.mode === 'shut' ? n.t >= NEEDLE.stays : false) Object.assign(n, { mode: 'parts', t: 0 });
    else if (n.mode === 'parts') {
      n.shut = Math.max(0, n.shut - dt / NEEDLE.parts);
      if (n.shut === 0) n.mode = 'none';
    }
    for (const c of [g.a, g.b]) {
      const p = pieceIn(c), s = CORNERS[c].sign[g.across], u = ease(n.shut);
      p.moves.set(0, 0, 0).setComponent(g.across, -s * (g.half - 4) * u * (1 - 0.35 * Math.min(1, Math.abs(n.tilt) % 2)));
      p.leans = Math.abs(n.tilt) < 0.01 || Math.abs(n.tilt) > 1.5 ? 0 : leansOf(g) * -s * n.tilt * 0.3 * u;
    }
    if (n.mode === 'none') for (const p of pieces) { p.moves.set(0, 0, 0); p.leans = 0; }
  }
  /** Which end of the thread is cut: 0 neither, 1 or -1 that end of the way it lies along, 2 both, and nothing draws them. */
  function opened() {
    const first = !holds(0) && !holds(1), last = !holds(NEEDLE.stitches - 1) && !holds(NEEDLE.stitches - 2);
    return first && last ? 2 : first ? -n.back : last ? n.back : 0;
  }
  /** The way a lean about a gap's `over` opens its far end along: +1 or -1. */
  function leansOf(g) { return axis(g.over, 1, _v).cross(axis(g.along, 1, _w)).getComponent(g.across); }
  /** Whether you are between the two as they shut, one end of them left `open`. */
  function between(open) {
    const g = GAPS[n.gap], m = middleOf(n.gap, _w);
    into(you.flight.position, local).sub(m);
    const along = local.getComponent(g.along);
    return Math.abs(local.getComponent(g.across)) < g.half && Math.abs(along) < NEEDLE.long + 40 && Math.abs(local.getComponent(g.over)) < NEEDLE.wide && !(open !== 0 && along * open > 0);
  }
  /** Its thread hurts whoever touches it. */
  function touch() {
    if (n.touched > 0 || !you.alive || you.unseen) return;
    const reach = NEEDLE.thick + (you.hitRadius ?? you.radius);
    for (let k = 0; k < n.stitched; k++) {
      if (!holds(k)) continue;
      const a = n.ends[k].at, b = _v.copy(n.ends[k + 1].at).sub(a), to = _w.copy(you.flight.position).sub(a), s = Math.max(0, Math.min(1, to.dot(b) / b.lengthSq()));
      if (to.addScaledVector(b, -s).lengthSq() > reach * reach) continue;
      n.touched = NEEDLE.again;
      io.burn(NEEDLE.stitch);
      io.emit('sears', you.flight.position);
      return;
    }
  }
  function cutAll() {
    for (const knot of n.knots) { if (knot.holds && knot.shell?.active && knot.shell.serial === knot.serial) io.undo(knot.shell); knot.holds = false; }
  }

  // ---------- the way out ----------

  /** Its hull is down to its mark: they fly apart, and the jump is torn open before you. */
  function leave(way) {
    w.leaving = 0;
    cutAll();
    n.mode = 'none';
    w.still = 0;
    wanted.copy(way);
    clears();
    for (const p of pieces) {
      const off = _v.copy(p.o.flight.position).sub(at), away = you.flight.position.distanceTo(p.o.flight.position);
      p.fly.copy(off.normalize()).multiplyScalar(TEAR.goes * (0.7 + 0.6 * rng.range(0, 1)) * (away < 600 ? 0.8 : 1));
      p.spin.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(TEAR.spins);
      p.o.solid = false;
    }
  }

  /** The way to tear the jump open: the way you faced, or if a planet or star lies near that line, the nearest way to it that is clear (failing all, the clearest). */
  function clears() {
    const side = _u.set(0, 1, 0).cross(wanted).lengthSq() > 0.01 ? _u.normalize() : _u.set(1, 0, 0).cross(wanted).normalize();
    let best = -Infinity;
    for (let off = 0; off <= 6 && best < CLEAR; off++) {
      for (let k = 0; k < (off % 6 === 0 ? 1 : 8) && best < CLEAR; k++) {
        const dir = _w.copy(wanted).applyAxisAngle(side, (off * Math.PI) / 6).applyAxisAngle(wanted, (k * Math.PI) / 4);
        let least = Infinity;
        for (let d = 0; d <= TEAR.far + BEYOND; d += 30) least = Math.min(least, io.room(_v.copy(you.flight.position).addScaledVector(dir, d)));
        if (least > best) { best = least; w.tear.way.copy(dir); }
      }
    }
  }

  function step(dt, seen) {
    w.t += dt;
    if (w.leaving !== null) {
      const was = w.leaving;
      w.leaving += dt;
      if (was < TEAR.opens) {
        if (w.leaving >= TEAR.opens) clears(); // from where you are by now
        w.tear.at.copy(you.flight.position).addScaledVector(w.tear.way, TEAR.far); // (before you until it opens; then it stands)
        if (w.leaving >= TEAR.opens) io.emit('tears', w.tear.at);
      }
      w.tear.open = ease((w.leaving - TEAR.opens) / 0.9);
    } else {
      sew(dt);
      w.still = seen ? w.still + dt : 0;
      if (w.still >= WOUND.after) { w.still = 0; w.mended++; io.mends(WOUND.back); }
    }
    drift(dt);
  }
}
const clamp = (v, most) => Math.max(-most, Math.min(most, v));
