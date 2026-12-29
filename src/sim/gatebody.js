// The Gate's body as the sim has it (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): what it does with itself by its stage
// and in the seconds between two, where that puts its hull's solids and its parts (gen/warships/gate), and the gaps its lost
// parts leave, which close. A warship it throws (gatebroken.js) is off it for good, arc and all, a thing of its own (`thrown`). When its ring is
// lost its arcs stay where they were, a dead thing of their own (`husk`): cover, no more. Its hull gone it breaks open, and stands (`breakOpen`).
// No attack is here. It asks of the world only what `io` hands it (world.js gateIo).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { GAP, HOODED, HULL, PARTS } from '../gen/warships/gate/body.js';
import { PIECES, REST, STAGES, UNIT, changeAt, createLash, createStand, ease, mix, ringPiece, standGate } from '../gen/warships/gate/rig.js';
import { hullOf, refitHull } from './boss.js';
import { solidExtent } from './solids.js';
import { COMES_HOME, STRAY, stepStray, strayOf } from './gatestray.js';

export const GATE = Object.freeze({
  change: Object.freeze([10, 10, 3.6, 4]), // seconds it changes for, out of each stage: it fires nothing, and its hull is hurt as ever
  soft: 1.5,       // what a hit in an open gap counts for
  closes: 40,      // seconds a gap takes to close, from both ends…
  held: 3,         // …but not while it was hit so lately
  back: 0.5,       // the share of its hull a part comes back with, once
  mends: 0.003,    // of its full hull a second…
  after: 8,        // …once nobody has hit it for so long, never while an attack has its body, and never past the last stage's mark
  drift: 5,        // the arcs' drift, lost: units a second
  wheels: 0.35,    // how fast its two wheels turn against each other, broken (radians a second each)
  opens: 2.6,      // seconds it takes to break open, its hull gone
});
/** The share of its full hull each part takes with it, the first time. */
export const TEARS = Object.freeze({ gatebow: 0.012, gategun: 0.008, gatehood: 0.006, gatehorn: 0.012, gatepetal: 0.003, gateeye: 0, gateheart: 0 });
const RING = new Set(['gatebow', 'gategun', 'gatehood', 'gatehorn']);

const BY_KEY = new Map(PARTS.map((p) => [p.key, p]));
/** The hoods over each arc's warship, by PARTS. */
const OVER = new Map(PARTS.filter((p) => p.role === 'gatehood').map((p) => [p.arc, p.n]));
const _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _v = new Vector3(), _w = new Vector3();

/** Its body as it arrives, asleep. `at`: the stage it has come to; `change`: seconds into the next, or null; `gaps`: a part's, by PARTS: `{ state, shut, held, mended, stray }`. */
export const createGateBody = () => ({
  at: 1, change: null, moved: true, body: { ...REST, lash: createLash() }, stand: createStand(),
  gaps: PARTS.map(() => ({ state: 'whole', shut: 0, held: 0, mended: false, stray: null })), // whole, gap (closing by `shut`, or till its `stray` is home: gatestray.js) or gone for good
  hitAt: -Infinity, husk: null, thrown: [], list: HULL, spins: GATE.wheels, wheels: GATE.wheels, // `list`: what of HULL is still its own; `spins`: how fast its two wheels turn left to themselves, `wheels`: and now
});

/** Whether an attack has its body. */
export const attacking = ({ ai }) => ai.act !== null && ai.act.mode !== 'set';
/** Whether it is changing: it fires nothing. */
export const changing = (gate) => gate.change !== null;
/** Seconds its change out of stage `at` takes. */
export const changeOf = (at) => GATE.change[at - 1];
/** The warship it has thrown that `piece` went with, or null. */
export function thrownWith({ thrown }, piece) {
  for (let k = 0; k < thrown.length; k++) if (thrown[k].stand[piece]) return thrown[k];
  return null;
}
/** Whether arc `i` is off it, thrown. */
export function thrownOff({ thrown }, i) {
  for (let k = 0; k < thrown.length; k++) if (thrown[k].arc === i) return true;
  return false;
}
/** The solids of `list` (of HULL's shape) laid by `stand` into `solids`. */
function lay(list, solids, stand) {
  for (let i = 0; i < list.length; i++) {
    const { on, solid } = list[i], s = solids[i];
    stand[on].decompose(_p, _q, _s);
    s.center.fromArray(solid.center).applyMatrix4(stand[on]).multiplyScalar(UNIT);
    s.turn.copy(_q);
    if (solid.turn) s.turn.multiply(solid.turn);
    s.inv.copy(s.turn).invert();
  }
}
const OWN = HULL.filter((h) => !h.ring);
/** A hull of HULL's `list`, to be laid. */
const hullFor = (list) => hullOf({ solids: list.map(({ solid }) => ({ ...solid, turn: new Quaternion(), center: [0, 0, 0], half: solid.type === 'box' ? solid.half.map((v) => v * UNIT) : solid.half * UNIT, ...(solid.radius ? { radius: solid.radius * UNIT } : { inner: solid.inner * UNIT, outer: solid.outer * UNIT }) })) });

/** Its throat's ring, wider in the coat it grows. */
function coat(s, grown) {
  const g = ease(grown);
  s.outer = mix(31.4, 42, g) * UNIT;
  s.half = mix(7.5, 11.5, g) * UNIT;
  s.extent = solidExtent(s);
}

/** Its hull and its parts where its body has them. */
export function layGate(boss) {
  const g = boss.ai;
  if (!g.moved) return;
  g.moved = false;
  standGate(g.body, g.stand);
  if (g.husk) {
    lay(g.husk.list, g.husk.hull.solids, g.stand);
    refitHull(g.husk.hull);
  }
  lay(g.list, boss.hull.solids, g.stand);
  coat(boss.hull.solids[0], g.body.grown);
  refitHull(boss.hull);
  for (const part of boss.parts) if (part.alive) layPart(boss, part);
}
/** The bow gun `n` of PARTS stands on, by PARTS, or -1. */
const BOW_OF = PARTS.map((p) => (p.role === 'gategun' ? PARTS.findIndex((q) => q.role === 'gatebow' && q.arc === p.arc) : -1));
/** Which of PARTS `part` is. */
export const partOf = (part) => BY_KEY.get(part.mount.joint);

/** Whether `part` is one of the Gate's that is off it, on its way home: nothing of what it takes is the hull's. */
export const strays = (part) => Boolean(part.mount.host.ai?.gaps && part.mount.host.role === 'greatgate' && part.mount.host.ai.gaps[partOf(part).n].stray);

function layPart(boss, part) {
  const { stand, body, gaps } = boss.ai, p = partOf(part), m = part.mount, at = stand[p.on], { stray } = gaps[p.n];
  at.decompose(_p, _q, _s);
  if (stray) { // off it, where it has got to
    const f = boss.flight;
    _q.copy(f.quaternion).conjugate();
    m.offset.copy(stray.at).sub(f.position).applyQuaternion(_q);
    m.rest.copy(_q).multiply(stray.turn);
    m.shut = false;
    return;
  }
  m.rest.copy(_q);
  m.offset.fromArray(p.middle).applyMatrix4(at).multiplyScalar(UNIT);
  // What its hull is of it: a petal and the heart grow, and the hoods draw back.
  const hoods = p.role === 'gatehood' ? ease(body.wake) : null;
  if (part.hull && (hoods !== null || _s.x !== 1 || part.hull.scaled)) {
    part.hull.scaled = true;
    p.solids.forEach((spec, i) => {
      const s = part.hull.solids[i];
      s.center.fromArray(spec.center);
      s.half.fromArray(spec.half);
      if (hoods !== null) { s.center.z = mix(HOODED[0][0], HOODED[1][0], hoods); s.half.z = mix(HOODED[0][1], HOODED[1][1], hoods); }
      s.center.sub(_v.fromArray(p.middle)).multiply(_s).multiplyScalar(UNIT);
      s.half.multiply(_s).multiplyScalar(UNIT);
      s.extent = solidExtent(s);
    });
    refitHull(part.hull);
  }
  m.shut = under(boss, p);
}
/** Its door's petals, by PARTS. */
const PETALS_OF = PARTS.filter((p) => p.role === 'gatepetal').map((p) => p.n);
/** Whether there is a hole in its door: a petal is off it. */
export const holed = ({ gaps }) => PETALS_OF.some((n) => gaps[n].state !== 'whole');
/** Whether part `p` lies under something of it now: a bow and its great guns under the hoods while any stand over them, the eye behind the door while no petal is off it, the heart behind it or under the rim. */
function under({ ai }, p) {
  const { body, gaps } = ai;
  if (p.role === 'gatebow' || p.role === 'gategun') return body.wake < 0.7 && gaps[OVER.get(p.arc)].state === 'whole';
  if (p.role === 'gateeye') return (body.door < 0.5 && !holed(ai)) || body.grown > 0;
  return p.role === 'gateheart' && body.door < 0.5 && body.grown < 0.5;
}

// ---------- what it loses, and what comes back ----------

/** Its part `part` is off it: a gap, unless its ring is dead or it had grown back once already. The share of its full hull it tears off. */
export function losePart(boss, part) {
  const p = partOf(part), gap = boss.ai.gaps[p.n], first = !gap.mended;
  gap.state = first && !boss.ai.husk && p.root ? 'gap' : 'gone';
  gap.shut = gap.held = 0;
  gap.stray = gap.state === 'gap' && COMES_HOME.has(p.role) ? strayOf(boss, part) : null;
  boss.ai.moved = true;
  return first && !boss.ai.husk ? TEARS[p.role] : 0; // (what dies with its ring is torn off nothing)
}
/** The middle of gap `n` of it, in the world, into `out`. */
export function gapAt(boss, n, out) {
  const { on, at } = PARTS[n].root, f = boss.flight;
  return out.fromArray(at).applyMatrix4(boss.ai.stand[on]).multiplyScalar(UNIT).applyQuaternion(f.quaternion).add(f.position);
}
/** What a hit at `at` (or nowhere) on its hull counts for: more in an open gap, which it holds open. */
export function gapTakes(boss, at) {
  if (!at) return 1;
  let takes = 1;
  boss.ai.gaps.forEach((gap, n) => {
    if (gap.state !== 'gap' || gapAt(boss, n, _w).distanceToSquared(at) > GAP * GAP) return;
    gap.held = GATE.held;
    takes = GATE.soft;
  });
  return takes;
}

// ---------- its stages ----------

/** How far its hull may mend: to the mark its stage began at. */
const mark = (boss, phases) => phases[(boss.phase ?? 1) - 1].at * boss.dmg.hullMax;

/** What of it goes with arc `i`: its pieces. */
const ARCS = [0, 1, 2, 3, 4, 5].map((i) => PIECES.filter((p) => ringPiece(p) && p.replace(/^\D+/, '')[0] === `${i}`));
/** Its own middle along a thrown warship, from the root of its sheath (the drawing's units). */
const AMID = new Matrix4().makeTranslation(0, 0, -30), _frame = new Matrix4();
/**
 * Its arc `i` off it with its warship, for good: a thing of its own, solid, that nothing hurts. Its frame is the ship's own: its bow along -z, its deck up. What rode on it that still stood goes with it (`bare`: what did not).
 * It pays nothing: nobody shot it off.
 */
export function throwArc(boss, i, io) {
  const g = boss.ai, f = boss.flight, on = new Set(ARCS[i]), bare = g.gaps.map((gap) => gap.state !== 'whole'), stand = {};
  _frame.multiplyMatrices(g.stand[`ship${i}`], AMID);
  _frame.decompose(_p, _q, _s);
  const flight = { position: _p.clone().multiplyScalar(UNIT).applyQuaternion(f.quaternion).add(f.position), velocity: f.velocity.clone(), quaternion: f.quaternion.clone().multiply(_q) };
  _frame.invert();
  for (const piece of on) stand[piece] = new Matrix4().multiplyMatrices(_frame, g.stand[piece]);
  const bow = PARTS.find((p) => p.role === 'gatebow' && p.arc === i), list = [...HULL.filter((h) => on.has(h.on)), ...(bare[bow.n] ? [] : bow.solids.map((solid) => ({ on: bow.on, solid })))], hull = hullFor(list);
  lay(list, hull.solids, stand);
  refitHull(hull);
  const o = { id: io.newId(), role: 'warship of the gate', thrown: true, arc: i, t: 0, dead: null, burnt: 0, side: boss.side, alive: true, friendly: false, arrival: 0, radius: boss.radius, plan: { radius: boss.radius }, hull, dmg: null, mount: null, bare, stand, flight, ai: { through: g.through } };
  g.thrown.push(o);
  g.list = g.list.filter((h) => !on.has(h.on));
  boss.hull = hullFor(g.list);
  g.moved = true;
  for (const p of PARTS) if (p.root && on.has(p.on)) Object.assign(g.gaps[p.n], { state: 'gone', stray: null, mended: true });
  for (const part of [...boss.parts]) if (part.alive && on.has(partOf(part).on)) io.drop(part);
  return o;
}

/** Its ring dead where it is: a thing of its own, which nothing hurts. */
function letGoRing(boss, io) {
  const g = boss.ai, f = boss.flight;
  const bare = g.gaps.map((gap) => gap.state !== 'whole'); // what was off it already: the rest lies dead on its arcs
  for (const p of PARTS) if (RING.has(p.role)) Object.assign(g.gaps[p.n], { state: 'gone', stray: null });
  const list = g.list.filter((h) => h.ring), hull = hullFor(list);
  g.husk = {
    id: io.newId(), role: 'husk of the gate', list, thrown: true, side: boss.side, alive: true, friendly: false, arrival: 0, radius: boss.radius, plan: { radius: boss.radius }, hull, dmg: null, mount: null, bare, ai: { through: g.through },
    flight: { position: f.position.clone(), velocity: f.velocity.clone().setLength(GATE.drift), quaternion: f.quaternion.clone() },
  };
  g.list = OWN;
  boss.hull = hullFor(OWN);
  for (const part of [...boss.parts]) if (part.alive && RING.has(part.role)) io.fell(part); // (it tears nothing off the hull: see losePart)
}

/** Its hull gone, Gate `boss` breaks open where it is, and stands: what is left of it, the world's `gateWreck` (stepWreck), a thing of its own that nothing hurts, its dead ring round it. */
export function breakOpen(boss, io) {
  const g = boss.ai, f = boss.flight;
  if (!g.husk) letGoRing(boss, io); // (killed before its last stage)
  const list = [...OWN, ...PARTS.filter((p) => p.role === 'gateheart').flatMap((p) => p.solids.map((solid) => ({ on: p.on, solid })))];
  Object.assign(g, { list, act: null, fire: [], lets: null, moved: true });
  for (const o of g.thrown) if (o.dead === null) o.dead = 0; // (the drive of one still on her way dies with it)
  return { id: io.newId(), role: 'wreck of the gate', thrown: true, side: boss.side, alive: true, friendly: false, arrival: 0, radius: boss.radius, plan: { radius: boss.radius }, hull: hullFor(list), dmg: null, mount: null, parts: [], ai: g, t: 0, from: { ...g.body },
    flight: { position: f.position.clone(), velocity: f.velocity.clone().clampLength(0, GATE.drift), quaternion: f.quaternion.clone() } };
}
/** Wreck `w` a step on: true as it stands open. */
export function stepWreck(w, dt) {
  const { body, husk } = w.ai, was = w.t, k = ease((w.t += dt) / GATE.opens);
  for (const o of [w, husk]) o.flight.position.addScaledVector(o.flight.velocity, dt);
  if (was >= GATE.opens) return false;
  for (const key of ['lost', 'grown', 'apart', 'open']) body[key] = mix(w.from[key], 1, k);
  for (const key of ['door', 'gather', 'mill', 'unfold', 'flat']) body[key] = mix(w.from[key], 0, k);
  w.ai.moved = true;
  layGate(w);
  return w.t >= GATE.opens;
}

/**
 * Wreck `w`, standing open, comes apart for the last duel (starwakewreck.js): each arc of its dead ring is a thing of its own in `thrown`
 * (`piece`), solid, its middle the middle of its hull; its broken heart stays, the wreck's own. The arcs of warships it had thrown are gone.
 */
export function scatter(w, io) {
  const g = w.ai, { husk } = g, f = husk.flight;
  g.thrown = g.thrown.filter((o) => o.alive);
  for (let i = 0; i < ARCS.length; i++) {
    if (thrownOff(g, i) || !husk.list.some((h) => h.on === `arc${i}`)) continue;
    const on = ARCS[i], laid = PARTS.filter((p) => p.solids && on.includes(p.on) && p.role !== 'gatehood' && !husk.bare[p.n]).flatMap((p) => p.solids.map((solid) => ({ on: p.on, solid })));
    const list = [...husk.list.filter((h) => on.includes(h.on)), ...laid], hull = hullFor(list), stand = {}, own = g.stand[`arc${i}`].clone();
    const standOn = () => { _frame.copy(own).invert(); for (const piece of on) stand[piece] = new Matrix4().multiplyMatrices(_frame, g.stand[piece]); lay(list, hull.solids, stand); refitHull(hull); };
    standOn();
    own.multiply(new Matrix4().makeTranslation(_v.copy(hull.min).add(hull.max).multiplyScalar(0.5 / UNIT)));
    standOn();
    own.decompose(_p, _q, _s);
    g.thrown.push({ id: io.newId(), role: 'piece of the gate', piece: true, solid: true, thrown: true, arc: i, t: 0, dead: null, side: w.side, alive: true, friendly: false, arrival: 0, radius: w.radius, plan: { radius: w.radius }, hull, dmg: null, mount: null, bare: husk.bare, stand, ai: { through: null },
      flight: { position: _p.clone().multiplyScalar(UNIT).applyQuaternion(f.quaternion).add(f.position), velocity: f.velocity.clone(), quaternion: f.quaternion.clone().multiply(_q) } });
  }
  g.husk = null;
}
/** A Gate that broke open at `position`, facing as `quaternion`, though none was fought there: its wreck, standing open (the last duel by itself). */
export function deadGate(position, quaternion, radius, io) {
  const ai = { ...createGateBody(), guns: [] };
  Object.assign(ai.body, STAGES.at(-1));
  standGate(ai.body, ai.stand);
  const w = breakOpen({ ai, side: 'bloom', radius, parts: [], flight: { position: position.clone(), velocity: new Vector3(), quaternion: quaternion.clone() } }, io);
  stepWreck(w, GATE.opens);
  return w;
}

/** The horn or bow of gap `n`, off it, a step on: hung on it anew at once, as what is to be shot at, and in its place again once it is home. */
function comeHome(boss, n, gap, dt, io) {
  const { stray } = gap, drifted = stray.t < STRAY.drifts;
  if (stray.t === 0) {
    gap.mended = true;
    layPart(boss, io.regrow(boss, n, GATE.back));
  }
  boss.ai.moved = true;
  const home = stepStray(boss, n, stray, dt);
  if (drifted && stray.t >= STRAY.drifts) io.emit('homing', { pos: stray.at.clone() });
  if (!home) return;
  Object.assign(gap, { state: 'whole', shut: 0, stray: null });
  boss.parts[n].mount.was = null; // (it is seated now, a little way off: no way it goes, see timeParts)
}

/** How far its horns and ships are out `t` seconds into a change that began with them at `was`: as the change has them (`now`, on their way from `from` to `to`), but straight from where they were. */
const unfoldsFrom = (was, from, to, now, t) => (from === to ? mix(was, to, ease(t / 1.8)) : to + (now - to) * (was - to) / (from - to));
/** How its parts go, by what each did since the last step: they ride a ring that turns quicker than a ship flies, and whoever leads a shot at one (your mark, your wing) goes by it. */
function timeParts(boss, dt) {
  for (const { alive, flight, mount } of boss.parts) {
    if (!alive) continue;
    if (mount.was) (mount.vel ??= new Vector3()).copy(flight.position).sub(mount.was).divideScalar(dt);
    (mount.was ??= new Vector3()).copy(flight.position);
  }
}

/** Its body a step on: its change from one stage to the next, its wheels, its gaps and its hull, which mend. `phases`: BOSS_PHASES' of it. */
export function stepGateBody(boss, sim, dt, phases, io) {
  const g = boss.ai, { body } = g;
  timeParts(boss, dt);
  if (g.change === null && g.at < boss.phase) {
    g.change = 0;
    g.folded = body.unfold; // (an attack may have it drawn in as it changes…
    g.moves = { door: body.door - STAGES[g.at - 1].door, mill: body.mill, gather: body.gather }; // …or its door shut, its wheels apart or its arcs in)
    if (g.at === STAGES.length - 1) letGoRing(boss, io);
    io.emit('change', { stage: g.at + 1 });
  }
  if (g.change !== null) {
    g.change += dt;
    const was = body.mill, left = 1 - ease(g.change / 1.2);
    changeAt(g.at, Math.min(1, g.change / changeOf(g.at)), body);
    for (const k in g.moves) body[k] += g.moves[k] * left;
    g.mills = (body.mill - was) / dt;
    body.unfold = unfoldsFrom(g.folded, STAGES[g.at - 1].unfold, STAGES[Math.min(g.at, STAGES.length - 1)].unfold, body.unfold, g.change);
    g.moved = true;
    if (g.change >= changeOf(g.at)) {
      g.at++;
      g.change = null;
      Object.assign(body, STAGES[g.at - 1], { roll: body.roll });
      io.emit('stage', { stage: g.at });
    }
  }
  if (body.apart > 0.6 && body.lost === 0 && g.wheels !== 0) {
    body.roll = (body.roll + g.wheels * dt) % (2 * Math.PI);
    g.moved = true;
  }
  if (g.husk && g.whole !== 'coming') g.husk.flight.position.addScaledVector(g.husk.flight.velocity, dt);
  g.gaps.forEach((gap, n) => {
    if (gap.state !== 'gap') return;
    if (gap.stray) { comeHome(boss, n, gap, dt, io); return; }
    const bow = g.gaps[BOW_OF[n]];
    if (bow?.state === 'gone') { gap.state = 'gone'; return; }
    gap.held = Math.max(0, gap.held - dt);
    if (gap.held <= 0) gap.shut = Math.min(1, gap.shut + dt / GATE.closes);
    if (gap.shut < 1 || (bow && bow.state !== 'whole')) return; // (great guns wait for their bow)
    Object.assign(gap, { state: 'whole', shut: 0, mended: true });
    layPart(boss, io.regrow(boss, n, GATE.back));
    g.moved = true; // (what it covers, or bares, is told as the rest is laid: see under)
  });
  const d = boss.dmg, most = mark(boss, phases);
  if (sim.time - g.hitAt >= GATE.after && !attacking(boss) && d.hull > 0 && d.hull < most) d.hull = Math.min(most, d.hull + GATE.mends * d.hullMax * dt);
}
