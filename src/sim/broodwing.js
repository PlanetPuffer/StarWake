// A Bloom pilot's brood in a sector (brood.js holds the roster): each member a friendly wing ship of its creature's
// body, flown by wing.js in its temperament's habit. It does not speak; the comms say what it does. It draws from its
// own stream.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { planShip } from '../gen/shipplan.js';
import { ALLY_COLOR, pickPalette } from '../gen/palettes.js';
import { BROOD_GUNS, BROOD_VOLLEY, JELLY_PACE, KIND_HULL, STAGE_FIRE, STAGE_HULL, TEMPERAMENTS, broodShy } from './brood.js';
import { createDamageable } from './damage.js';
import { forwardOf, rightOf, scaledParams } from './flight.js';
import { ARMOUR_STEP } from './squadron.js';
import { createTurn } from './pairs.js';
import { pilotFlying } from './pilots.js';
import { WING_GUN, WING_HULL, WING_REGEN, WING_REGEN_DELAY, WING_SHIELD, createFlying, createMind, mateTemper, wingGrowth, wingShip } from './wing.js';

/** Bone-pale flesh with your side's lights: no enemy creature is pale. */
export const BROOD_PALETTE = Object.freeze({ body: 0xe2d6b8, accent: 0xb9a57e, glow: ALLY_COLOR, rim: ALLY_COLOR, dark: 0x4a3f2c, finish: 'flesh', glare: 0.3 });
/** A creature's radius, by kind and stage: larger than a wild one's, so its stage reads. */
export const BROOD_RADIUS = Object.freeze({
  skimmer: Object.freeze({ hatchling: 2.8, grown: 3.5, elder: 4.3 }),
  veilwing: Object.freeze({ hatchling: 3.6, grown: 4.5, elder: 5.5 }),
  needlefin: Object.freeze({ hatchling: 2.1, grown: 2.7, elder: 3.4 }),
  mimic: Object.freeze({ hatchling: 3.2, grown: 4, elder: 4.9 }),
  jelly: Object.freeze({ hatchling: 3, grown: 3.8, elder: 4.7 }),
});
const SPORE_KINDS = Object.freeze(['skimmer', 'veilwing', 'needlefin']); // what a spore call brings
const SPORE_COUNT = 2;
/** A wild creature's gun is a wingman's, a little harder: acid lands less than a bolt on armour and flesh. */
const SPORE_FIRE = 1.1;
const BEHIND = 60, SPREAD = 28;
const HURT_AT = 0.5;       // under this share of its hull it shrieks
const FEED_REACH = 300;    // a wreck this near one that has prey feeds it
const LINE_GAP = 8;        // no line this soon after the last (a fall is always said)
const OWN_GAP = 30;        // …nor this soon after the same creature's last
export const BROOD_LINES = Object.freeze({
  hurt: Object.freeze(['{n} shrieks: hurt', '{n} keens, torn open', '{n} flinches and bleeds']),
  fed: Object.freeze(['{n} feeds', '{n} swallows something whole', '{n} is feeding', '{n} hums, fed']),
  down: Object.freeze(['{n} is down. It will regrow.', '{n} falls. It will grow back.', '{n} is gone for now. It will regrow.']),
});

/**
 * A creature of `kind` as a wing ship of yours at `at`, `radius` across, in `palette`, its `hull` and `gun`, its
 * `temper` and habit: flown by wing.js. `env` is the world's: `{ sim, tuning, make, yours }`.
 */
function creatureShip({ sim, tuning, make, yours }, { kind, look, radius, palette, hull, gun, at, callsign, temper, habit }) {
  const plan = planShip(createRng(look).fork('ship'), kind, radius);
  if (plan.guns.length === 0) plan.guns = [[0, 0, -plan.radius]]; // one with no gun spits from its nose
  const dmg = createDamageable({ hull, shield: 0, regenDelay: WING_REGEN_DELAY, regenRate: WING_REGEN });
  const f = sim.player.flight;
  const flight = scaledParams(tuning, wingShip(sim.ship.id));
  const params = kind === 'jelly' ? { ...flight, maxSpeed: flight.maxSpeed * JELLY_PACE, boostSpeed: flight.boostSpeed * JELLY_PACE, accel: flight.accel * JELLY_PACE } : flight;
  const w = make('wingman', plan, palette, params, dmg, at, f.quaternion, yours);
  w.flight.velocity.copy(f.velocity);
  w.flight.throttle = f.throttle;
  Object.assign(w, {
    spec: { look, ship: sim.ship.id, callsign }, carrier: null, dock: null,
    wing: true, shipId: sim.ship.id, look, callsign, temper, beacon: false,
    attacker: -1, attackedAt: -Infinity, mind: createMind(), turn: createTurn(), job: null, called: null, built: null, aegis: 0,
    gun, flying: createFlying({ traits: { aggression: 0.5, nerve: 0.8, accuracy: 1, reflexes: 0.5 }, habit }, pilotFlying, 1),
  });
  sim.wing.push(w);
  return w;
}

/** Where the `i`th of `n` arrives: behind you, abreast. */
function abreast(sim, i, n) {
  const f = sim.player.flight;
  const back = forwardOf(f.quaternion, new Vector3()).multiplyScalar(-BEHIND), right = rightOf(f.quaternion, new Vector3());
  return f.position.clone().add(back).addScaledVector(right, (i - (n - 1) / 2) * SPREAD);
}

/**
 * The spore call (§8): SPORE_COUNT wild creatures (as many as `room` leaves) drawn on `rng`, beside you until the
 * beacon's timer ends or they are shot down. Not brood: they never feed and leave nothing behind (`spore`). Each is as
 * tough as a beacon's wingman, shield and all, in a wild palette with your side's rim.
 */
export function sporeWing(env, { rng, room, arrive }) {
  const { sim } = env;
  const n = Math.max(0, Math.min(SPORE_COUNT, room));
  return Array.from({ length: n }, (_, i) => {
    const kind = rng.pick(SPORE_KINDS), look = rng.int(1, 1e9);
    const palette = { ...pickPalette(createRng(look).fork('palette'), 'creature', kind), rim: ALLY_COLOR };
    const w = creatureShip(env, {
      kind, look, radius: BROOD_RADIUS[kind].grown, palette, at: abreast(sim, i, n),
      hull: (WING_HULL + WING_SHIELD) * wingGrowth(sim.difficulty.hull), callsign: `${kind[0].toUpperCase()}${kind.slice(1)}`,
      temper: mateTemper(rng), habit: 'hunter', gun: { rate: WING_GUN.rate, damage: WING_GUN.damage * SPORE_FIRE, kind: 'acid' },
    });
    Object.assign(w, { beacon: true, spore: true });
    arrive(w);
    return w;
  });
}

/** The brood of `members` (a sector's, see brood.js sectorBrood) in `sim`; `make` builds a ship (world.js makeShip), `arrive` sends it in. */
export function createBroodWing({ sim, members, seed, tuning, emit, make, arrive, yours }) {
  const rng = createRng(seed).fork('brood');
  const log = { flew: [], fed: [], fell: [], regrown: [], kills: {} }; // `fell` holds a creature again for a fall after it was regrown
  const fallen = []; // the ships of those that fell, first first
  const said = {}; // a line's kind: how many of it have been said, so none repeats at once
  let last = -Infinity;
  const own = new Map(); // a member's id: when it was last spoken of
  const shrieked = new Set();

  function say(w, what) {
    const id = w.brood.id;
    if (what !== 'down' && (sim.time - last < LINE_GAP || sim.time - (own.get(id) ?? -Infinity) < OWN_GAP)) return;
    last = sim.time;
    own.set(id, sim.time);
    const lines = BROOD_LINES[what], k = said[what] ?? (seed >>> 0) % lines.length;
    said[what] = k + 1;
    emit({ type: 'brood', what, text: lines[k % lines.length].replace('{n}', w.brood.name) });
  }
  function feed(id) {
    if (!log.fed.includes(id)) log.fed.push(id);
  }

  /** Creature `member` at `at`, of the numeric `temper` it has flown with, if it has. */
  function add(member, at, temper = mateTemper(rng)) {
    const gun = BROOD_GUNS[member.kind];
    const w = creatureShip({ sim, tuning, make, yours }, {
      kind: member.kind, look: member.look, radius: BROOD_RADIUS[member.kind][member.stage], palette: BROOD_PALETTE, at,
      hull: WING_HULL * wingGrowth(sim.difficulty.hull) * KIND_HULL[member.kind] * STAGE_HULL[member.stage] * (1 + ARMOUR_STEP * ((member.hide ?? 1) - 1)),
      callsign: member.name, temper, habit: TEMPERAMENTS[member.temperament], gun: { ...gun, damage: gun.damage * STAGE_FIRE[member.stage] * BROOD_VOLLEY[members.length] },
    });
    w.brood = { ...member, broke: false, breakT: 0, shy: broodShy(members.length), shut: member.kind === 'mimic' }; // a mimic arrives shut: see wing.js
    return w;
  }

  return {
    log,
    /** They arrive behind you, abreast. */
    arrive() {
      members.forEach((m, i) => {
        log.flew.push(m.id);
        log.kills[m.id] = 0;
        arrive(add(m, abreast(sim, i, members.length)));
      });
    },
    /** The first of them to fall in this sector, as it arrived, or null. */
    fallen: () => members.find((m) => m.id === log.fell[0]) ?? null,
    /**
     * Creature `id`, fallen here, again at `at`: the same one, a hatchling. Its number was the sector's from the start, so
     * its volley and the fire it draws are what they were.
     */
    regrow(id, at) {
      log.regrown.push(id);
      return add({ ...members.find((m) => m.id === id), stage: 'hatchling' }, at, fallen.find((w) => w.brood.id === id).temper);
    },
    hurt(w) {
      if (shrieked.has(w.id) || w.dmg.hull >= w.dmg.hullMax * HURT_AT) return;
      shrieked.add(w.id);
      say(w, 'hurt');
    },
    fell(w) {
      log.fell.push(w.brood.id);
      fallen.push(w);
      say(w, 'down');
    },
    /** An enemy went down at `pos`, by the wing ship `source`'s shot (or nobody's in the wing). */
    wreck(pos, source) {
      for (const w of sim.wing) {
        if (!w.brood || !w.alive) continue;
        if (w.id === source) {
          log.kills[w.brood.id]++;
        } else if (!w.mind.foe || w.flight.position.distanceTo(pos) > FEED_REACH) continue;
        feed(w.brood.id);
        say(w, 'fed');
      }
    },
  };
}
