// The gun of the Bloom's sky guard (src/sim/skygun.js): at who flies, at the base, and when it holds its fire. Twenty fights are flown once, and what was seen is asked about in the tests below.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shipGap, shipHit } from '../src/sim/boss.js';
import { SKYGUARD } from '../src/sim/skyguard.js';
import { SKYGUN, axleOf, createSkyguns, gunWay, laidOn, mouthOf } from '../src/sim/skygun.js';
import { VOLLEY } from '../src/sim/bulwark.js';
import { BASES, baseSim } from './basefightkit.js';
import { DT, controls } from './simkit.js';

const FIGHTS = 20, KEYS = ['small', 'third', 'full'], FAST = 60, TURN = 1.2; // units and radians a second: a ship of yours, not boosting
const all = (sim) => sim.baseFight.packs.flatMap((p) => p.bells);
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, a.dot(b) / (a.length() * b.length()))));
const AWAY = new Vector3(0, 900, 2500), mean = (l) => l.reduce((n, x) => n + x, 0) / l.length;

/** The fight of `seed` with sky guards, as the first stands: `fly(seconds, at)`: `at(p, dt)` puts you where you are to be before each step, or `mates`: whoever else is there flies too. */
function stood(seed, o = {}) {
  const sim = baseSim({ by: 'bloom', size: 'assault', base: BASES[KEYS[seed % 3]], sector: 8, seed, ...o });
  const seen = { sim, b: null, bursts: [], shots: [], lights: [], bad: [] };
  let was = null;
  const mark = (e) => all(sim).filter((x) => x.ship.id === e)[0];
  seen.fly = (seconds, at, mates = false, each = () => {}) => {
    for (let i = 0; i < seconds / DT; i++) {
      for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false; // (none of their fliers)
      if (!mates) for (const w of sim.wing) w.alive = false;
      at(sim.player.flight, DT);
      sim.player.flight.velocity.copy(seen.vel ?? new Vector3());
      const b = seen.b, g = b?.ship.skyguard, before = b && { yaw: g.aim.yaw, pitch: g.aim.pitch, fires: g.fires, fired: g.fired, on: b.gun?.on, lit: b.gun?.lit, had: b.gun?.on ? b.gun.on.dmg.hull + b.gun.on.dmg.shield : 0, hulls: all(sim).map((x) => [x, x.ship.dmg.hull]) };
      if (b) b.ship.dmg.hull = b.ship.dmg.hullMax; // (what the base does to it is another file's)
      sim.step(DT, controls(sim));
      const events = sim.drainEvents();
      if (b) looks(events, before);
      each(events);
      seen.b ??= all(sim).find((x) => x.skyguard && x.ship.alive && x.phase === 'stands') ?? null;
      if (!b && seen.b) return true;
      if (b && !b.ship.alive) return false;
    }
    return seen.b !== null;
  };
  /** What must be so of every step of it. */
  function looks(events, before) {
    const { b } = seen, { ship } = b, g = ship.skyguard, now = sim.time, bad = (what) => { if (seen.bad.length < 12) seen.bad.push(`${seed} at ${now.toFixed(2)}: ${what}`); };
    if (Math.abs(g.aim.yaw - before.yaw) > 0.7 * DT + 1e-9 || Math.abs(g.aim.pitch - before.pitch) > 0.7 * DT + 1e-9) bad('turns too fast');
    for (const x of seen.shots) if (x.heavy && !(seen.harmed ??= new Map()).has(x) && now - x.at > 2) seen.harmed.set(x, x.had - (x.mark.alive ? x.mark.dmg.hull + x.mark.dmg.shield : 0));
    const wasLit = seen.lights.at(-1);
    if (before.fires !== null && now > before.fires - 0.25 + DT && now < before.fires + 0.36 - 1e-6 && g.aim.yaw !== before.yaw) bad('aims on within 0.25 s of its shot');
    if (g.fires !== null && g.fires !== before.fires && Math.abs(g.fires - now - 0.8) > 1e-6) bad(`a light of ${g.fires - now}`);
    if (wasLit && before.lit && b.gun.lit && before.on !== b.gun.on) bad('another mark, its light on');
    for (const e of events) {
      if (e.type === 'skyguard' && e.what === 'lights' && e.id === ship.id) seen.lights.push({ at: now, heavy: e.heavy, on: b.gun.on });
      if (e.type === 'burst' && e.by === ship.id) {
        const near = [sim.player, ...sim.wing, ...(sim.freighters ?? [])].filter((w) => w.alive).reduce((n, w) => Math.min(n, shipGap(w, e.pos, 1)), Infinity);
        seen.bursts.push({ at: now, near, you: shipGap(sim.player, e.pos, 1), radius: e.radius });
        for (const [x, hull] of before.hulls) if (shipGap(x.ship, e.pos, 1) < e.radius) { seen.own = (seen.own ?? 0) + 1; if (x.ship.dmg.hull < hull) bad('hurts its own'); }
      }
    }
    if (g.fired === before.fired) return;
    if (b.phase !== 'stands' || g.stunned) bad(`fires as it ${b.phase}`);
    const heavy = g.heavy, mouth = mouthOf(ship, new Vector3()), way = gunWay(ship, new Vector3()), light = seen.lights.at(-1), last = seen.shots.at(-1);
    let shell = null;
    const newest = (o) => { if (o.source === ship.id && o.pos.distanceTo(mouth) < 12) shell = { pos: o.pos.clone(), vel: o.vel.clone() }; };
    if (heavy) sim.projectiles.forEachActive(newest); else sim.ordnance.forEachActive(newest);
    if (shell) { // (gone already: a mark at its mouth)
      const back = shell.pos.clone().sub(mouth), off = back.clone().addScaledVector(shell.vel, -back.dot(shell.vel) / shell.vel.lengthSq()).length();
      if (off > 0.01) bad(`out of the wrong place, by ${off.toFixed(2)}`);
      if (angle(shell.vel, way) > ((SKYGUN.burst.spread + 0.1) * Math.PI) / 180) bad('not the way it points');
      if (Math.abs(shell.vel.length() - (heavy ? SKYGUN.heavy : SKYGUN.burst).shot) > 0.01) bad('flies too fast');
    }
    if (last?.light === light ? Math.abs(now - last.at - 0.12) > DT : Math.abs(now - light.at - 0.8) > 1e-6) bad('not in its time');
    const end = mouth.clone().addScaledVector(way, b.gun.far - 1), on = light.on, step = new Vector3(), near = sim.standing.concat(all(sim).filter((x) => x !== b).map((x) => x.ship), sim.baseFight.guns.guns.map((x) => x.ship)).filter((s) => s !== on && s.alive);
    for (const s of near) if (shipHit(s, mouth, end, 0, 1) !== null) bad(`through ${s.stand?.id ?? s.role}`);
    for (let k = 2; k < b.gun.far - 1; k += 2) if (sim.terrain.surfaceAt(step.copy(mouth).addScaledVector(way, k).x, step.z) > step.y + 0.5) { bad('through a hill'); break; }
    const p = b.pack, points = p.lane.points, goal = p.section?.alive ? p.gap : points.at(-1);
    seen.shots.push({ at: now, heavy, light, mark: on, had: before.had,  kind: on.stand?.kind ?? (on === sim.player ? 'you' : on.role), off: Math.hypot(on.flight.position.x - goal.x, on.flight.position.z - goal.z), points: heavy ? null : angle(way, on.flight.position.clone().sub(mouth)) });
  }
  const away = (f) => f.position.copy(AWAY);
  while (!seen.b && sim.time < 120) seen.fly(10, away);
  return seen.b && seen;
}

/** Where you fly, `r` from the guard's middle and `up` over it, at `FAST` across its line to you: `turns` once its light shows; `round`: which way from it, off how it lies. */
function across(seen, r, { turns = false, round = 0, high = 0.5 } = {}) {
  const { b } = seen, at = b.ship.flight.position, a = b.yaw + round, out = new Vector3(-Math.sin(a) * Math.cos(high), Math.sin(high), -Math.cos(a) * Math.cos(high)), side = new Vector3(Math.cos(a), 0, -Math.sin(a)), pos = new Vector3(), way = new Vector3();
  let s = null, hits = null;
  const sets = () => { pos.copy(at).addScaledVector(out, r).addScaledVector(side, -45); way.copy(side); s = 0; };
  return (f, dt) => {
    const lit = b.gun?.lit, now = seen.sim.time;
    if (lit) hits = now;
    if (s === null || (!lit && s > 60 && (hits === null || now - hits > 2.2))) sets(); // (round again once its shells are gone)
    if (turns && lit && b.gun.sent === 0) seen.turning = true;
    if (seen.turning && hits !== null && now - hits > 2) seen.turning = false;
    if (seen.turning) way.applyAxisAngle(out, TURN * dt).normalize();
    pos.addScaledVector(way, FAST * dt);
    s += FAST * dt;
    f.position.copy(pos);
    (seen.vel ??= new Vector3()).copy(way).multiplyScalar(FAST);
  };
}
/** How many of each burst of four between `from` and now went off by you. */
const hitsOf = (seen, from, to = seen.sim.time) => {
  const lights = seen.lights.filter((l) => !l.heavy && l.at >= from && l.at < to - 3);
  return lights.map((l) => seen.bursts.filter((x) => x.at > l.at + 0.8 && x.at < l.at + 3.6 && x.you < x.radius).length);
};

let done = null;
/** The twenty fights, once: each first left alone, then flown past straight, turning, and from behind. */
function flown() {
  if (done) return done;
  done = { fights: [], straight: [], turning: [], behind: [], left: [], low: [] };
  for (let seed = 1; seed <= 3 * FIGHTS && done.fights.length < FIGHTS; seed++) { // (in some no guard has stood by 120 s: the next is flown)
    const s = stood(seed);
    if (!s) continue;
    done.fights.push(s);
    const { sim, b } = s, t0 = sim.time;
    if (!s.fly(10, (f) => f.position.copy(AWAY))) continue;
    done.low.push({ shots: s.shots.filter((x) => x.heavy), long: sim.time - t0, s });
    const t1 = sim.time;
    if (!s.fly(14, across(s, 300))) continue;
    done.straight.push(...hitsOf(s, t1));
    const t2 = sim.time;
    if (!s.fly(14, across(s, 300, { turns: true }))) continue;
    done.turning.push(...hitsOf(s, t2));
    s.turning = false; s.vel = new Vector3();
    s.fly(1.5, (f) => f.position.copy(AWAY));
    const g = b.ship.skyguard, t3 = sim.time, behind = g.aim.yaw + Math.PI, spot = new Vector3(Math.sin(behind) * -120, 70, Math.cos(behind) * -120).add(b.ship.flight.position);
    const n = s.lights.length;
    if (!s.fly(9, (f) => f.position.copy(spot))) continue;
    const light = s.lights.slice(n).find((l) => !l.heavy);
    if (light) done.behind.push(light.at - t3);
    // and gone as its light is on
    const m = s.lights.length;
    let gone = null, shot = 0;
    s.fly(9, (f) => {
      if (gone === null && s.lights.length > m && !s.lights.at(-1).heavy && sim.time - s.lights.at(-1).at > 0.5) gone = sim.time;
      f.position.copy(gone === null ? spot : AWAY);
      if (gone !== null && s.shots.at(-1).at > gone && !s.shots.at(-1).heavy) shot++;
    });
    if (gone !== null) done.left.push(shot);
  }
  return done;
}

test('a ship 300 off that flies on is hit by two or three of a burst\'s four, and one that turns as the light shows by one at most', () => {
  const { straight, turning } = flown();
  assert.ok(straight.length >= 30 && turning.length >= 30, `${straight.length}, ${turning.length} bursts`);
  assert.ok(mean(straight) >= 2 && mean(straight) <= 3.2, `${mean(straight)} of four`);
  assert.ok(mean(turning) <= 1, `${mean(turning)} of four, turning`);
});
test('one behind it is shot at by none till it has turned', () => {
  const { behind } = flown();
  assert.ok(behind.length >= 12, `${behind.length}`);
  assert.ok(Math.min(...behind) > 3.5 && Math.max(...behind) < 8, `${behind.map((x) => x.toFixed(1))}`);
});
test('one that is gone before its light is full is not shot at', () => {
  const { left } = flown();
  assert.ok(left.length >= 10 && left.every((n) => n === 0), `${left}`);
});
test('its shells leave its mouth the way that points, in their time, through no hill, wall or soldier of its own, and hurt none of its own', () => {
  const { fights } = flown();
  assert.ok(fights.length === FIGHTS, `${fights.length} stood`);
  assert.deepEqual(fights.flatMap((s) => s.bad), []);
  assert.ok(fights.reduce((n, s) => n + s.shots.length, 0) > 300);
});
test('bursts come every 4.5 s, and its shells go off beside one of yours, without touching', () => {
  for (const s of flown().fights) {
    const firsts = s.shots.filter((x, i, l) => !x.heavy && l[i - 1]?.light !== x.light);
    firsts.forEach((x, i) => { if (i > 0) assert.ok(x.at - firsts[i - 1].at > 4.5 - 1e-6, `${x.at - firsts[i - 1].at}`); });
  }
  assert.ok(flown().fights.some((s) => s.bursts.some((x) => x.near > 5 && x.near <= 14.5)));
  assert.equal(SKYGUN.burst.fuse, 14);
});
const ON_GROUND = ['building', 'garage', 'wall', 'tower']; // what it shoots at there: a gun broken from afar lets its pack in, far more than the three soldiers it comes for would do
test('with nobody in its reach and sight it shoots at the base, every 3 s, no harder than a bulwark does', () => {
  const { low } = flown(), kinds = {};
  let some = 0;
  for (const { shots, s } of low) {
    if (shots.length >= 2) some++;
    shots.forEach((x, i) => {
      kinds[x.kind] = (kinds[x.kind] ?? 0) + 1;
      if (i > 0) assert.ok(x.at - shots[i - 1].at > 3 - 1e-6 && x.light !== shots[i - 1].light);
      if (x.kind === 'building') assert.ok(x.off <= SKYGUN.near + 1, `${x.off} off`);
    });
    assert.ok(s.b);
  }
  assert.ok(some >= 0.8 * low.length, `${some} of ${low.length}`);
  assert.ok(SKYGUN.heavy.damage / SKYGUN.heavy.every <= VOLLEY.harm);
  assert.ok(Object.keys(kinds).every((k) => ON_GROUND.includes(k)), `${JSON.stringify(kinds)}: never a gun of the base's`);
});
test('its heavy shots harm what they are for', () => {
  let n = 0, hits = 0;
  for (const { shots, s } of flown().low) for (const x of shots) if (x.mark.dmg && s.harmed.has(x)) { n++; if (s.harmed.get(x) > 0) hits++; }
  assert.ok(n > 20 && hits > 0.8 * n, `${hits} of ${n}`);
});
test('it shoots at the tower once no section of the wall is left, and at nothing with that gone too: the guns that stand it leaves alone', () => {
  const s = stood(2, { base: BASES.full }), away = (f) => f.position.copy(AWAY), { standing } = s.sim, gone = (...kinds) => { for (const e of standing) if (kinds.includes(e.stand?.kind)) e.alive = false; };
  gone('wall', 'building', 'garage');
  s.fly(12, away);
  const kinds = s.shots.map((x) => x.kind);
  assert.ok(kinds.length >= 2 && kinds.every((k) => k === 'tower'), `${kinds}`);
  gone('tower');
  s.fly(2, away);
  const n = s.shots.length;
  s.fly(8, away);
  assert.equal(s.shots.length, n);
  assert.ok(s.sim.baseFight.guns.guns.some((g) => g.ship.alive && !g.ship.hidden));
});
test('it does not stand for ever at a section that one of the base\'s guns stands before', () => {
  const s = stood(2, { base: BASES.full }), { b, sim } = s, away = (f) => { f.position.copy(AWAY); mended(s); };
  for (const { ship } of sim.baseFight.guns.guns) if (ship.role === 'repairrig') ship.alive = false;
  s.fly(8, away);
  const { mark } = s.shots.at(-1), gun = sim.baseFight.guns.guns.find((g) => g.ship.role === 'flak').ship, from = axleOf(b.ship, new Vector3());
  for (const e of [...sim.enemies, ...sim.wing, ...sim.standing]) if ((e.friendly || e.stand) && e !== mark && e !== gun) e.hidden = true;
  gun.flight.position.copy(from).lerp(laidOn(sim.terrain, mark, from.y, new Vector3()), 0.5);
  s.fly(20, away);
  assert.notEqual(b.phase, 'stands');
});
test('it lays no heavy shot on a section that one of the base\'s guns stands before, and harms it once that is gone', () => {
  const s = stood(2, { base: BASES.full }), away = (f) => { f.position.copy(AWAY); mended(s); };
  for (const { ship } of s.sim.baseFight.guns.guns) if (ship.role === 'repairrig') ship.alive = false; // (or one comes to mend the section and stands before it)
  s.fly(8, away);
  const { mark } = s.shots.at(-1), at = () => s.shots.filter((x) => x.mark === mark).length, gun = s.sim.baseFight.guns.guns.find((g) => g.ship.role === 'flak').ship, from = axleOf(s.b.ship, new Vector3());
  assert.ok(ON_GROUND.includes(s.shots.at(-1).kind));
  gun.flight.position.copy(from).lerp(laidOn(s.sim.terrain, mark, from.y, new Vector3()), 0.5);
  s.fly(2, away);
  const n = at();
  s.fly(12, away);
  assert.equal(at(), n);
  gun.alive = false;
  s.fly(12, away);
  assert.ok(at() >= n + 2, `${at()} of ${n}`);
});
test('it might not shoot at what one of the base\'s guns stands before, and might once that is gone', () => { // (what it picks its place by)
  const s = stood(2, { base: BASES.full }), { b, sim } = s, away = (f) => { f.position.copy(AWAY); mended(s); };
  s.fly(8, away);
  const { mark, kind } = s.shots.at(-1), gun = sim.baseFight.guns.guns.find((g) => g.ship.role === 'flak').ship, axle = axleOf(b.ship, new Vector3()), m = { e: mark, kind };
  const { might } = createSkyguns({ sim, clear: () => true }, { ground: { marks: [m, { e: gun, kind: 'gun' }] }, list: [], whole: () => (kind === 'wall' ? mark : b.pack.section), lives: () => true });
  gun.flight.position.copy(axle).lerp(laidOn(sim.terrain, mark, axle.y, new Vector3()), 0.5);
  assert.equal(might(b, m, axle), false);
  gun.alive = false;
  assert.equal(might(b, m, axle), true);
});
test('of the wall it shoots only at the section in its own pack\'s way, and with the rest of that pack dead at nothing on the ground', () => {
  const s = stood(2, { base: BASES.full }), away = (f) => f.position.copy(AWAY), { pack } = s.b;
  s.fly(12, away);
  const walls = s.shots.filter((x) => x.kind === 'wall');
  assert.ok(walls.length && walls.every((x) => x.mark === pack.section), `${walls.length} at walls`);
  for (const e of s.sim.standing) if (e === pack.section || e.stand?.kind === 'building' || e.stand?.kind === 'garage') e.alive = false;
  s.fly(3, away); // (what it had laid or lit)
  let n = s.shots.length;
  s.fly(12, away);
  const then = s.shots.slice(n).map((x) => x.kind);
  assert.ok(then.length >= 2 && then.every((k) => k === 'tower'), `${then}`); // (the other sections stand)
  for (const x of pack.bells) if (x !== s.b) x.ship.alive = false;
  s.fly(3, away);
  n = s.shots.length;
  s.fly(12, away);
  assert.equal(s.shots.length, n);
});
test('with only a building left for it to shoot at it stays and shoots, and leaves once that is gone', () => {
  const s = stood(2, { base: BASES.full }), { b, sim } = s, { pack } = b, away = (f) => { f.position.copy(AWAY); mended(s); b.t = Math.max(b.t, SKYGUARD.least); pack.far = at; }, at = pack.far;
  for (const e of sim.standing) if (e === pack.section || e.stand?.kind === 'tower') e.alive = false;
  s.fly(3, away); // (what it had laid or lit)
  const n = s.shots.length;
  s.fly(20, away);
  const kinds = s.shots.slice(n).map((x) => x.kind);
  assert.ok(b.phase === 'stands' && kinds.length >= 5 && kinds.every((k) => k === 'building' || k === 'garage'), `${b.phase}, ${kinds}`);
  for (const e of sim.standing) if (e.stand?.kind === 'building' || e.stand?.kind === 'garage') e.alive = false;
  for (const c of sim.baseFight.garage?.cars ?? []) c.ship.alive = false;
  s.fly(7, away);
  assert.notEqual(b.phase, 'stands');
});
test('a light that went out with no shot is not a wingman\'s turn: that is over at the shot', () => {
  const s = some(1, 'full')[0], at = overIt(s), mark = () => s.b.ship.ai.marks?.skygun, near = (f) => { at(f); s.sim.wing.forEach((w, i) => w.flight.position.copy(f.position).add({ x: 40 + 15 * i, y: 0, z: 0 })); }, till = (done) => { for (let i = 0; i < 60 / DT && !done(); i++) s.fly(DT, near, true); assert.ok(done()); };
  let turns = 0;
  for (let i = 0; i < 40 && turns < 2; i++) {
    till(() => s.b.gun.lit && !s.b.gun.heavy);
    const his = Boolean(mark()?.on), shots = s.shots.length;
    if (!his) { till(() => !s.b.gun.lit); continue; }
    turns++;
    if (turns === 1) { s.b.ship.stun = 0.2; till(() => !s.b.gun.lit); assert.equal(s.shots.length, shots); assert.equal(mark().wing, true); assert.equal(mark().held, false); } else { till(() => !s.b.gun.lit); assert.ok(s.shots.length > shots); assert.equal(mark().wing, null); }
  }
  assert.equal(turns, 2);
});
test('its numbers are the drawing\'s', () => {
  assert.equal(SKYGUARD.over + SKYGUN.axle, SKYGUARD.axle);
  assert.equal(SKYGUN.reach, 420);
});

/** Its pack's soldiers whole again, where a test is long enough for the base to kill them: with them dead it shoots at nothing on the ground. */
const mended = (s) => { for (const x of s.b.pack.bells) if (x.ship.alive) x.ship.dmg.hull = x.ship.dmg.hullMax; };
/** The first `n` fights of `key` in which one stands. */
const some = (n, key, o = {}) => { const l = []; for (let seed = 1; seed < 60 && l.length < n; seed++) { const s = stood(seed, { base: BASES[key], ...o }); if (s) l.push(s); } return l; };
const overIt = (s, r = 200) => { const b = s.b, a = b.yaw, at = new Vector3(-Math.sin(a) * r * 0.8, r * 0.6, -Math.cos(a) * r * 0.8).add(b.ship.flight.position); return (f) => f.position.copy(at); };
test('it goes for you, one time in four for another, the base\'s own ships among them', () => {
  let you = 0, others = 0, ofBase = 0;
  for (const s of some(8, 'full')) {
    const at = overIt(s);
    s.fly(30, at, true); // (the base's ships take off one by one)
    const n = s.lights.length;
    s.fly(45, (f) => { at(f); s.sim.wing.forEach((w, i) => w.flight.position.copy(f.position).add({ x: 40 + 15 * i, y: 0, z: 0 })); }, true); // (all in its sight)
    for (const l of s.lights.slice(n)) if (!l.heavy) { if (l.on === s.sim.player) you++; else { others++; if (l.on.ofBase) ofBase++; } }
  }
  assert.ok(you + others > 40 && others / (you + others) > 0.1 && others / (you + others) < 0.4 && ofBase > 0, `${you} at you, ${others} at others, ${ofBase} the base's`);
});
test('no light for one behind a hill or a wall: the line from its mouth decides', () => {
  let hid = 0;
  for (const s of some(8, 'full')) {
    const { sim, b } = s, axle = new Vector3(0, SKYGUARD.axle, 0).add(b.ship.flight.position), spot = new Vector3(), p = new Vector3();
    let found = null;
    for (let a = 0; a < 48 && !found; a++) for (let r = 380; r > 100 && !found; r -= 20) {
      const w = (a / 48) * Math.PI * 2;
      spot.set(axle.x + Math.sin(w) * r, 0, axle.z + Math.cos(w) * r).setY(sim.terrain.surfaceAt(axle.x + Math.sin(w) * r, axle.z + Math.cos(w) * r) + 6);
      for (let k = 0.1; k < 0.95 && !found; k += 0.01) if (sim.terrain.surfaceAt(p.lerpVectors(axle, spot, k).x, p.z) > p.y + 4) found = spot.clone();
    }
    if (!found) continue;
    hid++;
    const n = s.lights.length;
    s.fly(8, (f) => f.position.copy(found));
    assert.equal(s.lights.slice(n).filter((l) => !l.heavy).length, 0);
  }
  assert.ok(hid >= 3, `${hid} had such a place`);
});
test('a mark that dies before the light is full is not shot at, and a stunned one does not fire', () => {
  const [s] = some(1, 'full'), { b } = s, g = b.ship.skyguard;
  const high = (f) => { f.position.copy(AWAY); mended(s); }, until = (is, at = high) => { for (let i = 0; i < 900 && !is(); i++) s.fly(DT * 1.01, at); return is(); };
  assert.ok(until(() => b.gun.lit && g.heavy));
  const n = s.shots.length, light = s.lights.at(-1);
  light.on.alive = false;
  s.fly(1.2, high);
  assert.equal(s.shots.slice(n).filter((x) => x.light === light).length, 0);
  assert.ok(until(() => b.gun.lit, overIt(s))); // (at you: the section it was laid on may have been all it had on the ground)
  const m = s.shots.length;
  b.ship.stun = 3;
  s.fly(2, high);
  assert.ok(g.stunned && g.fires === null, 'stunned, its light out');
  assert.equal(s.shots.length, m);
});
test('the same seed is the same fight', () => {
  const run = () => { const s = some(1, 'full')[0]; s.fly(12, overIt(s), true); return JSON.stringify([s.b.ship.id, s.shots.map((x) => [x.at, x.kind, x.points]), s.b.ship.skyguard.aim]); };
  const a = run();
  assert.ok(a.length > 200);
  assert.equal(run(), a);
});

test('each of its shots is told as its own: the small ones at who flies, the slug at the base, neither wider than its bore', async () => {
  const { boltShape, muzzleColor } = await import('../src/render/effects.js');
  const { GUARD_BORE } = await import('../src/gen/shipkit/skyguard.js');
  assert.equal(SKYGUN.burst.sap, true);
  assert.equal(SKYGUN.heavy.look, 'skyslug');
  const slug = boltShape(SKYGUN.heavy.look, 'enemy');
  assert.ok(0.72 * slug.scale[0] < 2 * GUARD_BORE, 'the slug fits its bore');
  for (const c of [slug.color, muzzleColor('enemy', SKYGUN.heavy.look)]) assert.ok(c.g > c.r && c.g > c.b, 'acid green');
});
