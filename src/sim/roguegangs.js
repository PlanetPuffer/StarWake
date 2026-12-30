// The rogues at work in their space (docs/superpowers/specs/2026-12-29-rogue-sector-design.md, section 5): cutters at a
// fresh cut, two tugs with a ring of hull, carriers, and the hauler they load under its crane. Where they work is planned
// with the layout (gen/roguework.js).
//
// At peace a gang is in no list of ships, as a city's traffic is (citytraffic.js): nothing targets, locks, marks or counts
// it, your wingmen, the guns that aim by themselves and homing missiles pass it by, and no wave waits for it. What of your
// own fire meets one is asked of it here (takeBolt, takeShot, beam, blast). Stirred, its ships are rogues like any other,
// among `sim.enemies`, but on no wave's account.
//
// What stirs one: you within NEAR of one of its ships for LINGERS, or as near as TOUCH at once; or your own fire, once it has
// done NOTICED of one ship's shield and hull within FORGETS. A shot or two gone wide is shrugged off, and does nothing.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { alongWay, HAULER, RING } from '../gen/roguework.js';
import { avoidance, steerToward } from './ai.js';
import { shipGap, shipHit } from './boss.js';
import { arriving } from './hyperspace.js';

export const NEAR = 120, LINGERS = 1.2, TOUCH = 25;
export const NOTICED = 0.35, FORGETS = 3;
/** You are told of them once in a run, this near one. */
export const TOLD = 300;
/** Whose space it is is said so long (s) after you come in, once the way in is over; and whose shore (shorewaves.js). */
export const ARRIVED = 3;
/** Tugs you have stirred come back with the next wave, or after so long where none comes. */
const REJOINS = 60;
/** A cutter's beam in a fight: how far it reaches, how near its nose it must be (radians), its harm a second, how long it burns and rests. */
export const CUTTER = Object.freeze({ reach: 85, cone: 0.3, harm: 15, burns: 0.8, rests: 2.6, every: 0.2 });

const JOB = 15, SHIFT = 4;          // at one place of a cut, the last of it on the way to the next
const BURNS = 2.9, PAUSE = 0.8;     // its beam at work
const TOWS = 11;                    // the tugs' pace with the ring
const DRIFTS = 45, STILL = 0.3;     // let go, the ring loses its way over so long, and slower than this it stands
const CARRIES = 34, LOADS = 3.5;    // a carrier's pace, and its wait at either end
const TOP = 0.242 * HAULER.radius; // the hauler's globes over its middle
const HOOK = Object.freeze({ least: HAULER.under - TOP - 74, most: HAULER.under - TOP - 14, every: 17 }); // how far down the crane's hook hangs: at its lowest the plate is just over the hauler
const HOME = 46;                    // the pace of tugs whose ring is laid
const ABOARD = 30;                  // this near the hauler's skin a carrier is aboard
const GONE = 40;                    // this near its way out a ship is away
const AVOID_WEIGHT = 1.5;           // what is in its way beside where it is bound (as distress.js)

const UP = new Vector3(0, 1, 0), ORIGIN = new Vector3();
const _a = new Vector3(), _b = new Vector3(), _to = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _steer = new Vector3();
const ease = (t) => t * t * (3 - 2 * t);

/** Where cutter `c` ({ places, off }) is at `t`, into `out`: `pos`, `cut` (what its beam is on) and whether it burns. */
export function cutterAt({ places, off }, t, out) {
  const at = t + off, turn = Math.floor(at / JOB), u = at - turn * JOB, n = places.length;
  const place = (k) => { const r = 2 * (n - 1), i = ((k % r) + r) % r; return places[i < n ? i : r - i]; }; // along them, and back
  const here = place(turn), next = place(turn + 1), w = ease(Math.max(0, (u - (JOB - SHIFT)) / SHIFT));
  out.pos.fromArray(here.from).lerp(_b.fromArray(next.from), w);
  out.pos.x += 0.9 * Math.sin(at * 0.7);
  out.pos.y += 1.1 * Math.sin(at * 0.9 + 2);
  out.cut.fromArray(here.cut);
  if (w > 0) out.cut.lerp(_b.fromArray(next.cut), w);
  else out.cut.addScaledVector(_b.fromArray(next.cut).sub(_a.fromArray(here.cut)).setLength(1), 5 * Math.sin((u * 2 * Math.PI) / (JOB - SHIFT))); // it works along the edge
  out.burns = w === 0 && at % (BURNS + PAUSE) < BURNS;
  return out;
}

/**
 * The gangs of `sim` at `work` (gen/roguework.js planWork). `io`: `make(role, pos, facing, look, more)` a rogue ship that is
 * in no list yet, `join(ship)` it among the enemies, `hurt`, `harms(ship)` how much harder what flies here hits, `emit`,
 * `say(text)` over the comms, `hidden(a, b)` whether something solid stands between, `foes()` whom a rogue's fire can hurt,
 * `drop(rock)` a held plate let go, `leave(ship, jumps)` one gone from the sector, `moved()` something solid of theirs under
 * way, `blocked(at, reach)` whether a great hull is there, `plates` what they carry (gen/roguework.js heldBy), `ring` the
 * great piece their tugs haul, and `rng`.
 */
export function createGangs(sim, work, { make, join, hurt, harms, emit, say, hidden, foes, drop, leave, moved, blocked, plates, ring, rng }) {
  const facing = (from, to, out) => out.setFromRotationMatrix(_m.lookAt(from, to, UP));
  const crews = [], { hauler: yard, tow } = work, scratch = { pos: new Vector3(), cut: new Vector3(), burns: false };
  const start = rng.range(0, 60); // they were at it before you came
  const tells = sim.waves?.[0]?.some((g) => g.watch) ? ARRIVED + 12 : ARRIVED; // whose ground it is waits, where a watch comes at once and is told of
  const gang = (kind, ships, more) => { const g = { kind, ships, state: 'work', lingered: 0, hits: new Map(), since: 0, ...more }; crews.push(g); return g; };
  const ship = (role, at, to, more) => make(role, at, facing(at, to, new Quaternion()), rng.int(0, 0xffffffff), more);

  for (const { places } of work.cutters) {
    const jobs = places.map((p, i) => ({ places: p, off: start + i * (JOB / places.length) + rng.range(0, 2) }));
    gang('cutters', jobs.map((j) => { cutterAt(j, 0, scratch); return ship('strafer', scratch.pos, scratch.cut, { radius: rng.range(3.6, 4.1) }); }), {
      jobs: jobs.map((j) => ({ ...j, beam: { ship: null, on: false, from: new Vector3(), to: new Vector3(), t: rng.range(0, CUTTER.rests), bites: 0 } })),
    });
  }
  for (const g of crews) g.ships.forEach((s, i) => { g.jobs[i].beam.ship = s; });
  const ways = work.carriers.map((way) => { let long = 0; alongWay(way, 0, _a); for (let i = 1; i <= 20; i++) { long += alongWay(way, i / 20, _b).distanceTo(_a); _a.copy(_b); } return { way, takes: long / CARRIES, off: rng.range(0, 1) }; });
  const carriers = gang('carriers', ways.map(({ way }) => ship('frigate', _a.fromArray(way.from), _to.fromArray(way.to), { radius: 4 })), { ways });
  carriers.ships.forEach((s, i) => { plates[i].held = { by: s, down: 9 }; });
  const at = new Vector3(...yard.at), out = new Vector3(...yard.out), tip = new Vector3(...yard.tip), up = new Vector3(...yard.up);
  const big = gang('hauler', [ship('courier', at, out, { radius: HAULER.radius, freighter: true })], {});
  const hook = { pos: new Vector3(), tip, up, plate: plates.at(-1) };
  hook.plate.held = { by: null, down: 0 };

  const from = new Vector3(...tow.from), to = new Vector3(...tow.to), dir = to.clone().sub(from).normalize(), long = from.distanceTo(to), beside = new Vector3().crossVectors(dir, UP).normalize();
  const hauled = { s: rng.range(0, 0.15) * long, v: TOWS, pos: ring.pos, held: true, dir };
  const grips = [1, -1].map((side) => {
    const way = dir.clone().addScaledVector(beside, 0.7 * side), off = ring.spheres.map((b) => b.pos.clone().sub(ring.pos));
    return off.reduce((best, p) => (p.dot(way) > best.dot(way) ? p : best));
  });
  const tugSpot = (k, into) => into.copy(hauled.pos).addScaledVector(dir, RING.ahead).addScaledVector(beside, k ? -RING.beside : RING.beside).addScaledVector(UP, k ? -5 : 5);
  const layRing = (s) => { _a.copy(from).addScaledVector(dir, s).sub(ring.pos); ring.move(_a.x, _a.y, _a.z); };
  layRing(hauled.s);
  const tugs = gang('tugs', [0, 1].map((k) => ship('gunboat', tugSpot(k, new Vector3()), _to.copy(hauled.pos).addScaledVector(dir, 900), { radius: 5.2 })), {});

  /** `s` is put at `pos` this step, looking along `way` as it comes round to it. */
  function put(s, pos, way, dt) {
    const f = s.flight;
    f.velocity.copy(pos).sub(f.position).divideScalar(dt);
    f.position.copy(pos);
    if (way.lengthSq() > 1e-6) f.quaternion.slerp(_q.setFromRotationMatrix(_m.lookAt(ORIGIN, way, UP)), 1 - Math.exp(-2.4 * dt));
    f.throttle = Math.min(1, f.velocity.length() / s.params.maxSpeed);
  }

  const WORK = {
    cutters(g, dt) {
      g.ships.forEach((s, i) => {
        const j = g.jobs[i];
        cutterAt(j, sim.time, scratch);
        put(s, scratch.pos, _to.copy(scratch.cut).sub(scratch.pos), dt);
        j.beam.on = scratch.burns;
        nose(s, j.beam.from);
        j.beam.to.copy(scratch.cut);
      });
    },
    carriers(g, dt) {
      g.ships.forEach((s, i) => {
        const { way, takes, off } = g.ways[i];
        if (big.state !== 'work') { // nobody to load: it goes back to its cut and waits there
          g.ways[i].k = Math.max(0, g.ways[i].k - dt / takes);
          put(s, alongWay(way, g.ways[i].k, _a), g.ways[i].k > 0 ? alongWay(way, Math.max(0, g.ways[i].k - 0.02), _b).sub(_a) : _to.set(0, 0, 0), dt);
          carry(plates[i], s);
          return;
        }
        const round = 2 * (takes + LOADS), t = (sim.time + off * round) % round, there = t < takes + LOADS;
        const u = ease(Math.min(1, (there ? t : t - takes - LOADS) / takes)), k = there ? u : 1 - u, wait = u === 1;
        g.ways[i].k = k;
        alongWay(way, k, _a);
        _a.y += 0.8 * Math.sin(sim.time * 0.8 + i * 2);
        alongWay(way, Math.min(1, Math.max(0, k + (there ? 0.02 : -0.02))), _b);
        put(s, _a, wait ? _to.set(0, 0, 0) : _b.sub(alongWay(way, k, _to)), dt);
        plates[i].carried = there ? !(wait && t > takes + LOADS * 0.6) : wait && t > round - LOADS * 0.4;
        carry(plates[i], s);
      });
    },
    tugs(g, dt) {
      if (!hauled.held) { // laid: they go for the next
        for (const s of g.ships) {
          put(s, _a.copy(s.flight.position).addScaledVector(dir, Math.min(HOME, s.flight.velocity.length() + 14 * dt) * dt), dir, dt);
          if (s.flight.position.length() > sim.plan.arena - GONE) { s.alive = false; leave(s); }
        }
        return;
      }
      g.ships.forEach((s, k) => { tugSpot(k, _a); _a.y += 0.7 * Math.sin(sim.time * 0.8 + k * 3); put(s, _a, dir, dt); });
    },
    hauler(g, dt) {
      const [s] = g.ships;
      put(s, _a.copy(at).addScaledVector(up, 0.8 * Math.sin(sim.time * 0.35)), _to.copy(out).sub(at), dt);
    },
  };
  /** Plate `p` under ship `s`, or on the hook. */
  function carry(p, s) {
    p.pos.copy(s.flight.position).addScaledVector(_b.set(0, -1, 0).applyQuaternion(s.flight.quaternion), p.held.down);
  }
  const nose = (s, into) => into.set(0, 0, -s.radius * 0.95).applyQuaternion(s.flight.quaternion).add(s.flight.position);
  /** Whether `s` works for its gang now: alive, and not taken over. One a rider has turned flies and fires as its new side does until it is let go. */
  const of = (s) => s.alive && s.side === 'rogue' && !s.friendly;
  const alive = (g) => g.ships.some(of);
  const fights = (g) => g.state === 'fight' && alive(g);
  const falling = []; // plates let go, still under way
  const letGo = (p, s) => {
    if (p.carried) { drop(p); falling.push({ p, v: s ? s.flight.velocity.clone().multiplyScalar(0.3).addScaledVector(up, -4) : up.clone().multiplyScalar(-5) }); }
    p.carried = false;
  };

  const SAYS = {
    cutters: (g) => (g.state === 'fight' ? "The cutters have dropped their work. They're coming for you." : "More of them have dropped their work. They're holding back, for now."),
    tugs: (g, held) => (held ? "The tugs have let the ring go. It's adrift." : 'The tugs have seen you off their work. They will be back.'),
    carriers: () => (big.ships[0].alive ? 'The carriers have dropped their load. They run for the hauler.' : 'The carriers have dropped their work. They run for it.'),
    hauler: () => 'The hauler is casting off. Stop it, and its load is yours.',
  };
  /** Gang `g` has had enough of you: its ships are the enemies' own from now on. */
  function stir(g) {
    if (g.state !== 'work') return;
    g.state = g.kind === 'cutters' && !crews.some(fights) ? 'fight' : 'runs';
    g.since = 0;
    g.wave = sim.waveIndex;
    for (const s of g.ships) {
      if (!s.alive) continue;
      s.gang = g;
      s.flight.velocity.clampLength(0, s.params.maxSpeed);
      join(s);
    }
    if (g.jobs) for (const { beam } of g.jobs) beam.on = false;
    const held = hauled.held;
    if (g.kind === 'tugs') hauled.held = false;
    if (g.kind === 'carriers') g.ships.forEach((s, i) => letGo(plates[i], s));
    if (g.kind === 'hauler') letGo(hook.plate, null);
    emit({ type: 'gangStir', kind: g.kind, pos: g.ships.find((s) => s.alive).flight.position.clone() });
    say(SAYS[g.kind](g, held));
  }

  /** Your fire has done `amount` to ship `s` of gang `g` at `pos`. It is nothing yet, or it is an attack: then all of it counts. */
  function struck(g, s, amount, pos, dir) {
    if (g.state !== 'work') { hurt(s, amount, pos, dir); return; } // one shot has caught two of them, and the first has stirred the gang
    const h = g.hits.get(s) ?? { done: 0, at: -Infinity };
    if (sim.time - h.at > FORGETS) h.done = 0;
    h.done += amount;
    h.at = sim.time;
    g.hits.set(s, h);
    if (h.done < NOTICED * (s.dmg.shieldMax + s.dmg.hullMax)) { emit({ type: 'hit', targetId: s.id, pos: pos.clone(), shield: true, cls: s.class }); return; }
    stir(g);
    hurt(s, h.done, pos.clone(), dir);
  }
  /** Each ship at peace, with its gang. */
  const atPeace = () => crews.flatMap((g) => (g.state === 'work' ? g.ships.filter((s) => s.alive).map((s) => [g, s]) : []));
  /** The first of them the line from `a` to `b` meets, `pad` wide: `{ g, s, t }`, or null. */
  function met(a, b, pad) {
    let first = null;
    for (const g of crews) if (g.state === 'work') for (const s of g.ships) { // (asked of every bolt of yours)
      const t = s.alive ? shipHit(s, a, b, pad, 1) : null;
      if (t !== null && (!first || t < first.t)) first = { g, s, t };
    }
    return first;
  }

  /** Where a ship that keeps out of it flies: `goal`, round what is in its way (the hauler straight there). */
  function flyFor(s, goal) {
    _steer.copy(goal).sub(s.flight.position);
    const d = _steer.length();
    _steer.divideScalar(Math.max(1e-6, d));
    if (s !== big.ships[0]) _steer.addScaledVector(avoidance(s, sim, _to), AVOID_WEIGHT); // the hauler's way is laid clear, and it is too big to shy
    if (_steer.lengthSq() < 1e-9) _steer.set(0, 1, 0);
    return { ...steerToward(s.flight, _steer.normalize()), throttle: d < 60 ? 0.15 : 1, boost: d > 200, fire: false };
  }
  /** Out of your sight, behind the great wreck. */
  const wreck = new Vector3(...sim.plan.litter.ships.find((x) => x.kind === 'wreck').pieces[0].pos), lee = new Vector3();
  const behind = () => lee.copy(wreck).sub(sim.player.flight.position).setLength(330).add(wreck).clampLength(0, sim.plan.arena - 120);

  const RUNS = {
    /** They keep clear of you until no other gang is at you, and, the tugs, until the next wave comes, or REJOINS where none does. */
    cutters(g) { if (!crews.some(fights)) g.state = 'fight'; },
    tugs(g) { if ((sim.waveIndex !== g.wave || g.since > REJOINS) && !crews.some(fights)) g.state = 'fight'; },
    /** Aboard the hauler, or, with it gone, away by themselves. */
    carriers(g) { for (const s of g.ships) if (of(s) && (big.ships[0].alive ? shipGap(big.ships[0], s.flight.position, 1) < ABOARD : s.flight.position.distanceTo(out) < GONE)) { s.alive = false; leave(s, !big.ships[0].alive); } },
    hauler(g) { const [s] = g.ships; if (of(s) && s.flight.position.distanceTo(out) < GONE) { s.alive = false; leave(s); say('The hauler is away with its load.'); } },
  };
  const goalOf = (s) => (s.gang.kind === 'hauler' ? out : s.gang.kind === 'carriers' ? (big.ships[0].alive ? big.ships[0].flight.position : out) : behind());

  /** The beam of a cutter in a fight: at whoever is before its nose, nearest first, till it has burned its time. */
  function burn(s, beam, dt) {
    beam.t -= dt;
    beam.on = false;
    if (!of(s) || s.stun > 0 || arriving(s) || (beam.burning && beam.t <= 0)) {
      if (beam.burning) { beam.burning = false; beam.t = CUTTER.rests; }
      return;
    }
    if (beam.t > 0 && !beam.burning) return;
    nose(s, beam.from);
    _a.set(0, 0, -1).applyQuaternion(s.flight.quaternion);
    let on = null, near = CUTTER.reach;
    for (const e of foes()) {
      if (!e.alive || e.unseen || e.hidden) continue;
      const d = _b.copy(e.flight.position).sub(beam.from).length();
      if (d - e.radius < near && _b.angleTo(_a) < CUTTER.cone && !hidden(beam.from, e.flight.position)) { on = e; near = d - e.radius; }
    }
    if (!on) return;
    if (!beam.burning) { beam.burning = true; beam.t = CUTTER.burns; beam.bites = 0; }
    beam.on = true;
    beam.to.copy(beam.from).sub(on.flight.position).setLength(on.radius * 0.8).add(on.flight.position);
    beam.bites += dt;
    if (beam.bites < CUTTER.every) return;
    beam.bites -= CUTTER.every;
    hurt(on, CUTTER.harm * CUTTER.every * harms(s), beam.to.clone(), _b.copy(beam.from).sub(on.flight.position).normalize().clone(), s.id);
  }

  function near(dt) {
    const { player } = sim;
    if (!player.alive || player.landing || player.unseen || sim.opening) return;
    for (const g of crews) {
      if (g.state !== 'work') continue;
      let d = Infinity;
      for (const s of g.ships) if (s.alive) d = Math.min(d, shipGap(s, player.flight.position, 1));
      if (d < TOLD && !sim.said.includes('gangs')) { sim.said.push('gangs'); say('Rogues at work out here. Leave them alone and they leave you alone.'); }
      g.lingered = d < NEAR ? g.lingered + dt : Math.max(0, g.lingered - dt);
      if (g.lingered >= LINGERS || d < TOUCH) stir(g);
    }
  }

  const gangs = {
    crews, hook, ring: hauled,
    /** The cutters' beams, each `{ ship, on, from, to }`. */
    beams: crews.flatMap((g) => g.jobs?.map((j) => j.beam) ?? []),
    /** Whether tug `k` still has the ring on its line. */
    pulls: (k) => hauled.held && tugs.ships[k].alive,
    /** The tugs, and where each one's line holds the ring, from its middle. */
    tugs: tugs.ships, grips,
    step(dt) {
      if (sim.stage !== 'orbit' && !sim.opening && sim.time >= tells && !sim.said.includes('rogues')) { sim.said.push('rogues'); say('Great ships, cut up for scrap. This is rogue ground.'); }
      near(dt);
      if (hauled.held && blocked(_a.copy(hauled.pos).addScaledVector(dir, RING.ahead + 60), tow.reach)) hauled.v = Math.max(0, hauled.v - 8 * dt); // a great hull lies across the way: they wait
      else if (hauled.held) hauled.v = Math.min(TOWS, (long - hauled.s) / 5 + 0.4, hauled.v + 3 * dt);
      else hauled.v = Math.min(hauled.v * Math.exp(-dt / DRIFTS), Math.max(0, (long - hauled.s) / 5));
      if (hauled.v > STILL) { hauled.s += hauled.v * dt; layRing(hauled.s); moved(); }
      if (hauled.held && hauled.s >= long - 1) hauled.held = false;
      const down = HOOK.least + (HOOK.most - HOOK.least) * (0.5 - 0.5 * Math.cos((sim.time * 2 * Math.PI) / HOOK.every));
      hook.pos.copy(tip).addScaledVector(up, -down);
      if (big.state === 'work') { hook.plate.carried = true; hook.plate.pos.copy(hook.pos).addScaledVector(up, -6); }
      for (let i = falling.length - 1; i >= 0; i--) {
        const { p, v } = falling[i];
        p.pos.addScaledVector(v, dt);
        v.multiplyScalar(Math.exp(-dt / 2));
        moved();
        if (!p.alive || v.length() < 0.2) falling.splice(i, 1);
      }
      for (const g of crews) {
        if (g.state === 'work') { WORK[g.kind](g, dt); continue; }
        g.since += dt;
        if (g.state === 'runs') RUNS[g.kind](g);
        if (g.jobs) g.ships.forEach((s, i) => { if (g.state === 'fight') burn(s, g.jobs[i].beam, dt); });
      }
    },
    /** Whether `s` keeps out of the fight, and holds its fire. */
    shuns: (s) => s.gang?.state === 'runs' && of(s),
    /** What `s`, one of a gang you have stirred, flies by, or null: as any rogue does. */
    controls: (s) => (gangs.shuns(s) ? flyFor(s, goalOf(s)) : null),
    /** Whether one of them stops your own bolt `b` before `stop` of its step; a bolt of anybody else's passes them by. */
    takeBolt(b, stop) {
      const m = met(b.prev, b.pos, b.radius);
      if (!m || m.t >= stop) return false;
      struck(m.g, m.s, b.damage, _a.copy(b.prev).lerp(b.pos, m.t).clone(), _b.copy(b.prev).sub(b.pos).normalize().clone());
      return true;
    },
    /** Where your missile `o` meets one (a mine lies in wait for who is at you, and lets them be), or null: not one that was sent after somebody else, though it has lost them. One that `bursts` does its harm by its blast. */
    takeShot(o, bursts) {
      if (o.targetId !== -1) return null;
      const m = met(o.prev, o.pos, o.fuse ?? 0);
      if (!m) return null;
      const pos = o.prev.clone().lerp(o.pos, m.t);
      if (!bursts) struck(m.g, m.s, o.damage, pos, o.prev.clone().sub(o.pos).normalize());
      return pos;
    },
    beam(a, b, pad, damage) {
      for (const [g, s] of atPeace()) { const t = shipHit(s, a, b, pad, 1); if (t !== null) struck(g, s, damage, a.clone().lerp(b, t), a.clone().sub(b).normalize()); }
    },
    blast(center, radius, damage) {
      for (const [g, s] of atPeace()) { const d = Math.max(0, shipGap(s, center, 1)); if (d < radius) struck(g, s, damage * (1 - (0.5 * d) / radius), s.flight.position.clone(), center.clone().sub(s.flight.position).normalize()); }
    },
    /** The hauler: far too big to fly through, so ships are pushed out of its hull and no wave comes in inside it. */
    bulk: big.ships[0],
    /** The hauler as `s` must steer round it, or null: not itself, nor a carrier going aboard. */
    inWay: (s) => (big.ships[0].alive && s !== big.ships[0] && s.gang?.kind !== 'carriers' ? big.ships[0] : null),
    /** `s` was the hauler, and yours has stopped it. */
    isHauler: (s) => s === big.ships[0],
    /** The gang of `kind` still at work nearest to being stirred: stirred now (a test's, a picture's). */
    stir: (kind) => stir(crews.find((g) => g.kind === kind && g.state === 'work' && alive(g)) ?? crews.find((g) => g.kind === kind)),
  };
  for (const g of crews) WORK[g.kind](g, 1 / 60);
  for (const [, s] of atPeace()) s.flight.velocity.set(0, 0, 0);
  return gangs;
}
