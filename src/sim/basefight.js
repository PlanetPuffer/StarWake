// A ground attack on your base (the home-planet design's §4 "On the ground"), as far as it is built: your defences stand
// and fire, the attacking navy's ships come at its pace, and its dropships set squads down that drive for the wall. Reached
// by a debug key alone: nothing here is won, lost, paid or broken for good yet. The world stands and flies the ships.
import { createRng } from '../core/rng.js';
import { LANDINGS, WAYS } from '../gen/baseplan.js';
import { createBaseGuns } from './baseguns.js';
import { createBaseStands } from './basestands.js';
import { createDropships, createLanding, landingWaves } from './dropships.js';
import { FLIER_GAP, WAVE_GAP } from './landingforce.js';
import { extraGroup, roleMix } from './run.js';
import { createStandIn, squadOf } from './standins.js';

/** The most fliers over it at once, the dropships in the air beside them. */
export const FLIERS_MOST = 8;
/** The most vehicles that drive at once: a dropship with no room for its three waits. */
export const VEHICLES_MOST = 12;
const SQUAD = 3;
/** You come out of the clouds here: past the drop, the town before you. */
export const FIGHT_START = Object.freeze([0, 460, 900]);
const FIRST = 12, REST = 5, FLIERS_FIRST = 3; // s: the first dropship after you arrive; the next lot after the last is gone; the first fliers
const SPREAD = 34; // units: two landings on one ground stand this far either side of its middle

/** The dropships that come over sector `s` (its place on the curve), and the most there ever are. */
export const drops = (s) => Math.min(DROPS_MOST, Math.max(1, 3 + Math.floor((s - 4) / 2)));
export const DROPS_MOST = 8;

/**
 * The attack on `base` by navy `by` at `sector`. `world`: `{ sim, emit, clear, dropship, stand, hull, dome, vehicle(hull, x,
 * z, yaw), fly(role, count) (a group of theirs, the ships that came) }`. `quiet`: nobody comes. `guns` is createBaseGuns'; `step(dt)` each step.
 */
export function createBaseFight(world, { seed, sector, by, base, quiet = false }) {
  const { sim, emit, clear, dropship } = world, rng = createRng(seed).fork('base fight');
  const ground = (x, z) => sim.terrain.surfaceAt(x, z), broken = [], stands = createBaseStands(world, { base, broken }), guns = createBaseGuns(world, { base, broken });
  const mix = roleMix(sector, null, 1, { [by]: 1 }), fliers = [], vehicles = [], landings = [], waves = landingWaves(drops(sector));
  let wave = 0, wait = FIRST, gap = FLIERS_FIRST, next = null, squads = 0;

  const ships = createDropships({ emit, ground, clear, dropship, rng, setDown });
  function setDown(k) {
    const way = rng.pick(WAYS.filter((w) => w.from === k.on.id));
    k.squad = squadOf(squads++).map((kind, i) => createStandIn(world.vehicle, kind, way, i, ground));
    vehicles.push(...k.squad);
  }
  /** Whether landing `k` has nothing left standing or to come. */
  const spent = (k) => k.phase === 'down' || (k.phase === 'landed' && !k.ship.alive && k.squad.every((v) => !v.ship.alive));

  function sendWave() {
    const n = waves[wave++], on = rng.pick(LANDINGS), long = Math.hypot(on.x, on.z);
    for (let i = 0; i < n; i++) {
      const aside = n > 1 ? (i - 0.5) * 2 * SPREAD : 0, k = { ...createLanding({ x: on.x - (on.z / long) * aside, z: on.z + (on.x / long) * aside }), on, squad: null };
      landings.push(k);
      ships.send(k);
    }
  }
  /** The next group of theirs, once there is room for all of it. */
  function sendFliers() {
    next ??= extraGroup(rng, mix, fliers.map(({ role }) => ({ role, count: 1 })));
    if (fliers.length + next.count > FLIERS_MOST) return;
    const came = world.fly(next.role, next.count);
    if (came.length === 0) return; // no clear spot this step
    fliers.push(...came);
    next = null;
    gap = rng.range(...FLIER_GAP);
  }
  const drop = (list, gone) => { for (let i = list.length - 1; i >= 0; i--) if (gone(list[i])) list.splice(i, 1); };

  return {
    guns, stands, fliers, landings,
    /** What has broken in it, by its key in the save (see base.js), in turn. */
    broken,
    /** The vehicles that still drive. */
    get vehicles() { return vehicles; },
    step(dt) {
      for (const { at, kind } of stands.step()) { // a section of wall takes the gun on it down with it
        const on = kind === 'wall' && guns.guns.find((g) => g.at === `w${at.slice(4)}`);
        if (on) world.down(on.ship);
      }
      guns.step(dt);
      if (quiet) return;
      drop(fliers, (e) => !e.alive);
      drop(vehicles, (v) => !v.ship.alive);
      for (const v of vehicles) v.step(dt);
      for (const k of landings) ships.step(k, dt);
      if (wave > 0 && wave < waves.length && landings.every(spent)) wait = Math.min(wait, REST);
      wait -= dt;
      const due = landings.reduce((n, k) => n + (k.ship.alive && !k.out ? SQUAD : 0), 0);
      if (wait <= 0 && wave < waves.length && vehicles.length + due + waves[wave] * SQUAD <= VEHICLES_MOST) {
        sendWave();
        wait = WAVE_GAP;
      }
      if (wave >= waves.length && landings.every(spent)) return;
      gap -= dt;
      if (gap <= 0) sendFliers();
    },
  };
}
