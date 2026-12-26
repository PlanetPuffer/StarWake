// Ground defences as a player meets them: your ship flown at them by scripted hands, on a surface whose sites hold the
// guns named, with everybody else there gone. For the look and the pace of a new one.
//
//   npm run film -- ground-guns <out> --guns popup,flakbattery [--biome rocky] [--seed 1] [--seconds 20] [--near] [--slow] [--fire 8]
//
// `--near`: each gun also close by, from the side its mark is on, your ship held off it (and, for a repair rig, the
// others named kept hurt: name it first, and what it is to mend after it). `--slow`: from nearer, held to a crawl past
// the first of them, so what they do is seen. `--fire <s>`: your guns wait that long, and what a rig is to mend starts hurt.
import { STAND_INS } from '../../../src/gen/sites.js';
import { f, planet, run, sim, steer, sw, v } from '../kit.js';

let cast, way, side, start, away, foe, t, walls, aim, want; // (`want`, the way it would head, is kept from frame to frame)
const ground = (x, z) => sim.terrain.surfaceAt(x, z);
/** You hit, but never down, and everybody else gone. */
const clear = () => { const p = sim.player; p.dmg.hull = p.dmg.hullMax; for (const e of sim.enemies) if (e.alive && !cast.includes(e)) e.alive = false; };

/** The first surface from `seed` on whose sites hold `guns` (a stand-in's kin taken for it where only that is there). */
function stage({ guns, biome, seed, slow, fire }) {
  const kin = Object.fromEntries(Object.entries(STAND_INS).map(([role, s]) => [role, s.for]));
  cast = [];
  for (let at = seed, end = seed + 60; !cast.length; at++) {
    if (at === end) throw new Error(`no such surface: ${guns}`);
    planet(biome, { sectorSeed: at * 7919 });
    const taken = [];
    for (const role of guns) { // it, or its kin, as near the first as there is one
      const near = taken[0]?.flight.position, off = (e) => (near ? e.flight.position.distanceTo(near) : 0);
      const of = (r) => sim.enemies.filter((e) => e.alive && e.grounded && !e.objective && !taken.includes(e) && !sim.domes?.some((d) => d.center.distanceTo(e.flight.position) < d.radius) && e.role === r && off(e) < 450).sort((x, y) => off(x) - off(y))[0];
      const e = of(role) ?? of(kin[role]);
      if (!e) break;
      taken.push(e);
    }
    if (taken.length === guns.length) cast = taken.map((e, k) => {
      if (e.role === guns[k]) return e;
      e.alive = false;
      return sim.spawnGround(guns[k], e.flight.position.x, e.flight.position.z, 5, { objective: false, guard: true });
    });
  }
  sim.invincible = false; // hits land, so what the guns do to you is seen; `clear` mends the hull
  clear();
  run(2.5);
  const here = cast[0].flight.position;
  way = here.clone().sub(f.position).setY(0).normalize(); side = way.clone().cross(v(0, 1, 0));
  f.position.copy(here).addScaledVector(way, slow ? -165 : -520);
  f.position.y = slow ? here.y + 50 : ground(f.position.x, f.position.z) + 150;
  f.velocity.copy(way).multiplyScalar(slow ? 10 : 60);
  start = f.position.clone(); aim = way.clone(); want = v(0, 0, 0); away = false; foe = null; t = 0; walls = [];
  if (fire && cast.some((e) => e.role === 'repairrig')) for (const e of cast) if (!e.ai.drive) e.dmg.hull = e.dmg.hullMax * 0.3;
}

/** A frame of the run at them: in at one, past it, round and in at the next. */
function fly({ slow, fire }) {
  clear();
  const left = cast.filter((e) => e.alive);
  if (left.length && (!foe?.alive || (away && !left.includes(foe)))) foe = left[0];
  if (!foe) return;
  const d = foe.flight.position.distanceTo(f.position);
  if (d < (slow ? 0 : 130)) { if (!away) want.copy(f.velocity).setY(0).normalize().applyAxisAngle(v(0, 1, 0), 0.35).setY(0.1).normalize(); away = true; }
  else if (d > 260 && away) { away = false; foe = left[(left.indexOf(foe) + 1) % left.length] ?? foe; }
  if (!away) want.copy(foe.flight.position).addScaledVector(foe.flight.velocity, d / 420).sub(f.position).normalize();
  const wall = left.find((e) => e.ai.laid?.till > sim.time)?.ai.laid; // the first wall it flies into; from the second on, for the gap
  if (wall && !walls.includes(wall)) walls.push(wall);
  const gap = wall && walls.length > 1, lane = left.some((e) => e.ai.sent > 0 && e.ai.mode === 'fire'); // out of a rocket carrier's lanes
  if (lane && !slow) want.applyAxisAngle(v(0, 1, 0), 0.45).setY(Math.max(want.y, 0) + 0.35).normalize();
  if (gap) {
    const across = want.copy(wall.at).sub(f.position).normalize().cross(v(0, 1, 0)).normalize(), room = (n) => Math.min(...wall.marks.map((m) => m.distanceTo(v(0, 0, 0).copy(wall.at).addScaledVector(across, 34 * n))));
    const to = v(0, 0, 0).copy(wall.at).addScaledVector(across, room(1) > room(-1) ? 34 : -34);
    want.copy(to).sub(f.position).normalize();
  }
  if (f.position.y + f.velocity.y < ground(f.position.x + f.velocity.x, f.position.z + f.velocity.z) + 30) want.setY(Math.max(want.y, 0.4)).normalize();
  aim.lerp(want, gap ? 0.12 : away ? 0.05 : 0.08).normalize();
  steer(f.position.clone().add(aim), 1);
  f.throttle = 0.6;
  if (slow) f.velocity.lerp(way.clone().multiplyScalar(4).addScaledVector(side, lane ? 42 : 3).setY(lane ? 16 : (start.y - f.position.y) * 0.3), 0.06);
  sw.input.fire = (t += 1 / 60) > fire && !away && !gap && !lane && d < 420 && aim.angleTo(want) < 0.12;
}

/** Your ship circling off gun `k`, so it goes on fighting. */
function hold(k, n) {
  clear();
  const e = cast[k];
  if (e.role === 'repairrig' && n % 30 === 0 && e.ai.mode === 'wait') for (const o of cast) if (o !== e && !o.ai.drive) o.dmg.hull = Math.min(o.dmg.hull, o.dmg.hullMax * 0.3); // something for it to mend
  f.position.copy(e.flight.position).addScaledVector(way, -150).addScaledVector(side, -70).add(v(0, 60, 0));
  f.velocity.copy(side).multiplyScalar(30);
}
function beside(k) {
  const e = cast[k], r = e.radius, p = e.flight.position.clone().addScaledVector(way, -r * 2.3).addScaledVector(side, r * 1.5).add(v(0, r * 1.2, 0));
  return p.setY(Math.max(p.y, ground(p.x, p.z) + r * 0.6));
}

export function SCENES(opts) {
  if (typeof opts.guns !== 'string') throw new Error('ground-guns needs --guns <role,role>');
  const o = { guns: opts.guns.split(','), biome: opts.biome ?? 'rocky', seed: Number(opts.seed ?? 1), slow: Boolean(opts.slow), fire: Number(opts.fire ?? 0) };
  const near = opts.near ? o.guns.map((role, k) => {
    let n = 0;
    return [role, { words: role, seconds: 8, rigid: true, set: () => { stage(o); n = 0; }, fly: () => hold(k, n++), eye: () => beside(k), at: () => cast[k].flight.position.clone().add(v(0, cast[k].radius * 0.35, 0)) }];
  }) : [];
  return { run: { seconds: Number(opts.seconds ?? 20), seat: true, set: () => stage(o), fly: () => fly(o) }, ...Object.fromEntries(near) };
}
