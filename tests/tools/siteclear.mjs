// Planet surfaces' sites, measured for how hard they are to clear: on each open biome and the city (seeds 1–6, sectors
// 5 and 9), with the player at the surface's start:
//   tour     the flat distance from the start through every required target, nearest first (the flying it asks);
//   guards   the optional ground defences (guards, relays, generators) within 300 of a required target;
//   trigger  the seconds on the trigger a pilot with perfect aim (pulse L3, invincible, the fliers cleared away so only
//            the ground fights), held 60 out toward the start and 90 over each target in the tour's order, takes to
//            clear them: a target under a standing dome first by its dome's standing sources, then the line's drain;
//   blocked  targets that took past the cap (CAP seconds: the shot does not get through from over them).
// The pilot flies from target to target at FLY a second (the time passes, so a convoy drives on meanwhile; see the
// ground sites design, §3) and takes the nearest standing target next, where it is then. Then, on the first SURFACES
// surfaces of each biome with a convoy (sectors 5 and 9, seeds from 1):
//   escaped  the share of its vehicles that reached their shelter, the pilot taking the nearest target each time, and
//            (first) taking the convoy's vehicles before anything else;
//   clear    the seconds from the start until the last target is down or gone, the nearest each time.
// Prints medians a biome. Run it on this branch and, to compare, on another checkout's src (e.g. main's, extracted with
// `git archive origin/main src | tar -x -C <dir>`, with a node_modules link beside it):
//
//   node tests/tools/siteclear.mjs [<path to a src folder>] [biome,...]
// See docs/superpowers/specs/2026-12-07-ground-sites-design.md, Built: PR 3.
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const root = resolve(process.argv[2] ?? fileURLToPath(new URL('../../src', import.meta.url)));
const { createSim } = await import(pathToFileURL(`${root}/sim/world.js`).href);
const { mergeLoadout } = await import(pathToFileURL(`${root}/sim/loadout.js`).href);
const { LINE_DRAIN } = await import(pathToFileURL(`${root}/sim/domes.js`).href);

const DT = 1 / 60, CAP = 30, OUT = 60, UP = 90, NEAR = 300, FLY = 80, SURFACES = 6;
const BIOMES = process.argv[3]?.split(',') ?? ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien', 'city'];
const FORWARD = new Vector3(0, 0, -1), UPV = new Vector3(0, 1, 0);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function surface(biome, sector, seed) {
  const sim = createSim({ seed, environment: 'belt', surface: { biome }, sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 }, loadout: mergeLoadout({ primary: { id: 'pulse', level: 3 } }) });
  sim.invincible = true;
  return sim;
}

/** A dome's standing sources' ids, on a branch with sources or one with a single generator. */
const sourcesOf = (d) => (d.sources ? d.sources.filter((s) => !s.lost).map((s) => s.id) : d.lost ? [] : [d.generator]);

/** Fire from over `ship` (OUT toward `from`, UP above) until it falls or CAP; the seconds (Infinity at the cap). */
function fireAt(sim, ship, from) {
  const f = sim.player.flight, at = new Vector3(), aim = new Vector3();
  const dir = new Vector3(from.x - ship.flight.position.x, 0, from.z - ship.flight.position.z);
  if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
  dir.setLength(OUT);
  for (let i = 0; i < Math.round(CAP / DT); i++) {
    if (!ship.alive) return i * DT;
    at.copy(ship.flight.position).add(dir);
    at.y = Math.max(ship.flight.position.y, sim.terrain.surfaceAt(at.x, at.z)) + UP;
    aim.copy(ship.flight.position).sub(at).normalize();
    f.position.copy(at);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, aim);
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false; // only the ground fights
    sim.step(DT, { aimDir: aim.clone(), aimUp: UPV, throttle: 0, boost: false, fire: true, secondary: false, select: null });
    sim.drainEvents();
  }
  return ship.alive ? Infinity : CAP;
}

function wait(sim, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, { aimDir: FORWARD, aimUp: UPV, throttle: 0, boost: false, fire: false, secondary: false, select: null });
    sim.drainEvents();
  }
}

/**
 * Clear `sim`'s surface: the nearest standing target each time (with `first`, the convoy's vehicles before the rest),
 * flown to at FLY (the time passing), then shot from over it.
 */
function clear(sim, first = false) {
  const start = sim.player.flight.position.clone(), convoy = sim.convoy?.ships ?? [];
  const targets = sim.enemies.filter((e) => e.objective && e.alive);
  let tour = 0, here = start, trigger = 0, blocked = 0, time = 0;
  const left = [...targets];
  while (left.length) {
    for (let k = left.length - 1; k >= 0; k--) if (!left[k].alive) left.splice(k, 1); // escaped while the pilot flew
    if (!left.length) break;
    const rank = (e) => (first && !convoy.includes(e) ? 1e9 : 0) + flat(e.flight.position, here);
    left.sort((a, b) => rank(a) - rank(b));
    const t = left.shift(), d = flat(t.flight.position, here);
    tour += d;
    wait(sim, d / FLY);
    time += d / FLY;
    if (!t.alive) continue; // into its shelter as the pilot came
    for (const d of sim.domes ?? []) {
      if (!d.up || flat(d.center, t.flight.position) > d.radius) continue;
      for (const id of sourcesOf(d)) {
        const s = sim.enemies.find((e) => e.id === id && e.alive);
        if (s) { const took = Math.min(CAP, fireAt(sim, s, here)); trigger += took; time += took; }
      }
      wait(sim, LINE_DRAIN + 0.1);
      time += LINE_DRAIN + 0.1;
    }
    const s = fireAt(sim, t, here);
    if (s === Infinity) blocked++;
    trigger += Math.min(CAP, s);
    time += Math.min(CAP, s);
    here = t.flight.position.clone();
  }
  return { targets: targets.length, tour, trigger, blocked, time, escaped: convoy.filter((e) => e.escaped).length / (convoy.length || 1) };
}

function measure(biome, sector, seed) {
  const sim = surface(biome, sector, seed);
  const targets = sim.enemies.filter((e) => e.objective && e.alive);
  const guards = sim.enemies.filter((e) => e.alive && e.grounded && !e.objective && targets.some((t) => flat(e.flight.position, t.flight.position) < NEAR)).length;
  return { ...clear(sim), guards };
}

const median = (xs) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
console.log(`src ${root} (medians over seeds 1–6; blocked is the total)`);
console.log('biome   sector  targets  tour   guards  trigger  clear  blocked');
for (const biome of BIOMES) {
  for (const sector of [5, 9]) {
    const rows = [1, 2, 3, 4, 5, 6].map((seed) => measure(biome, sector, seed));
    const m = (k, d = 0) => median(rows.map((r) => r[k])).toFixed(d);
    console.log(`${biome.padEnd(7)} ${String(sector).padEnd(7)} ${m('targets').padStart(7)}  ${m('tour').padStart(5)}  ${m('guards').padStart(6)}  ${m('trigger', 1).padStart(7)}  ${m('time').padStart(5)}  ${String(rows.reduce((n, r) => n + r.blocked, 0)).padStart(7)}`);
  }
}
console.log(`
convoys (the first ${SURFACES} surfaces with one, seeds from 1; escaped is the mean share of vehicles, clear the median seconds)`);
console.log('biome   sector  kinds          escaped  first  clear  blocked');
for (const biome of BIOMES) {
  for (const sector of [5, 9]) {
    const rows = [];
    for (let seed = 1; seed < 400 && rows.length < SURFACES; seed++) {
      const sim = surface(biome, sector, seed);
      if (!sim.convoy) continue;
      const kind = sim.convoy.plan.kind, near = clear(sim), first = clear(surface(biome, sector, seed), true);
      rows.push({ kind, escaped: near.escaped, first: first.escaped, time: near.time, blocked: near.blocked + first.blocked });
    }
    if (!rows.length) { console.log(`${biome.padEnd(7)} ${String(sector).padEnd(7)} none`); continue; }
    const kinds = [...new Set(rows.map((r) => r.kind))].join(',');
    console.log(`${biome.padEnd(7)} ${String(sector).padEnd(7)} ${kinds.padEnd(14)} ${mean(rows.map((r) => r.escaped)).toFixed(2).padStart(7)}  ${mean(rows.map((r) => r.first)).toFixed(2).padStart(5)}  ${median(rows.map((r) => r.time)).toFixed(0).padStart(5)}  ${String(rows.reduce((n, r) => n + r.blocked, 0)).padStart(7)}`);
  }
}
