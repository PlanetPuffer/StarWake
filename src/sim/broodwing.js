// A Bloom pilot's brood in a sector (brood.js holds the roster): each member a friendly wing ship of its creature's
// body, flown by wing.js in its temperament's habit. It does not speak; the comms say what it does. It draws from its
// own stream.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { planShip } from '../gen/shipplan.js';
import { ALLY_COLOR } from '../gen/palettes.js';
import { BROOD_GUNS, KIND_HULL, STAGE_FIRE, STAGE_HULL, TEMPERAMENTS } from './brood.js';
import { createDamageable } from './damage.js';
import { forwardOf, rightOf, scaledParams } from './flight.js';
import { createTurn } from './pairs.js';
import { pilotFlying } from './pilots.js';
import { WING_HULL, WING_REGEN, WING_REGEN_DELAY, createFlying, createMind, mateTemper, wingGrowth, wingShip } from './wing.js';

/** Bone-pale flesh with your side's lights: no enemy creature is pale. */
export const BROOD_PALETTE = Object.freeze({ body: 0xe2d6b8, accent: 0xb9a57e, glow: ALLY_COLOR, rim: ALLY_COLOR, dark: 0x4a3f2c, finish: 'flesh', glare: 0.3 });
/** A creature's radius, by kind and stage: larger than a wild one's, so its stage reads. */
export const BROOD_RADIUS = Object.freeze({
  skimmer: Object.freeze({ hatchling: 2.8, grown: 3.5, elder: 4.3 }),
  veilwing: Object.freeze({ hatchling: 3.6, grown: 4.5, elder: 5.5 }),
  needlefin: Object.freeze({ hatchling: 2.1, grown: 2.7, elder: 3.4 }),
});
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

/** The brood of `members` (a sector's, see brood.js sectorBrood) in `sim`; `make` builds a ship (world.js makeShip), `arrive` sends it in. */
export function createBroodWing({ sim, members, seed, tuning, emit, make, arrive, yours }) {
  const rng = createRng(seed).fork('brood');
  const log = { flew: [], fed: [], fell: [], kills: {} };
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

  function add(member, at) {
    const look = createRng(member.look);
    const plan = planShip(look.fork('ship'), member.kind, BROOD_RADIUS[member.kind][member.stage]);
    if (plan.guns.length === 0) plan.guns = [[0, 0, -plan.radius]]; // a needlefin's spit leaves its nose
    const dmg = createDamageable({
      hull: WING_HULL * wingGrowth(sim.difficulty.hull) * KIND_HULL[member.kind] * STAGE_HULL[member.stage],
      shield: 0, regenDelay: WING_REGEN_DELAY, regenRate: WING_REGEN,
    });
    const f = sim.player.flight;
    const w = make('wingman', plan, BROOD_PALETTE, scaledParams(tuning, wingShip(sim.ship.id)), dmg, at, f.quaternion, yours);
    w.flight.velocity.copy(f.velocity);
    w.flight.throttle = f.throttle;
    const gun = BROOD_GUNS[member.kind], habit = TEMPERAMENTS[member.temperament];
    Object.assign(w, {
      brood: { ...member, broke: false, breakT: 0 }, spec: { look: member.look, ship: sim.ship.id, callsign: member.name }, carrier: null, dock: null,
      wing: true, shipId: sim.ship.id, look: member.look, callsign: member.name, temper: mateTemper(rng), beacon: false,
      attacker: -1, attackedAt: -Infinity, mind: createMind(), turn: createTurn(), job: null, called: null, built: null, aegis: 0,
      gun: { ...gun, damage: gun.damage * STAGE_FIRE[member.stage] },
      flying: createFlying({ traits: { aggression: 0.5, nerve: 0.8, accuracy: 1, reflexes: 0.5 }, habit }, pilotFlying, 1),
    });
    sim.wing.push(w);
    log.flew.push(member.id);
    log.kills[member.id] = 0;
    arrive(w);
    return w;
  }

  return {
    log,
    /** They arrive behind you, abreast. */
    arrive() {
      const f = sim.player.flight;
      const back = forwardOf(f.quaternion, new Vector3()).multiplyScalar(-BEHIND), right = rightOf(f.quaternion, new Vector3());
      members.forEach((m, i) => add(m, f.position.clone().add(back).addScaledVector(right, (i - (members.length - 1) / 2) * SPREAD)));
    },
    hurt(w) {
      if (shrieked.has(w.id) || w.dmg.hull >= w.dmg.hullMax * HURT_AT) return;
      shrieked.add(w.id);
      say(w, 'hurt');
    },
    fell(w) {
      log.fell.push(w.brood.id);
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
