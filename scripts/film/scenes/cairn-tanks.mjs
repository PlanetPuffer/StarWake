// Tanks before your base's wall (src/sim/basevehicles.js `halt`), as the fight itself drives them: out of their dropship, up to where they stop and shoot the section that closes their way, that breaking, and in through the gap.
// For a change to where they stop, how they fire on the wall or go through it. `--only wall,above,seat --stills` is where they stand; `tower` where one stops inside.
import { LANDINGS, WAYS } from '../../../src/gen/baseplan.js';
import { attackBase, f, fight, keep, nose, park, point, sim, sw, tough, until, v } from '../kit.js';

const W = 6; // the way filmed: from the west, straight at section 7
let squad = [], ship = null, eye = null, own = null;
const tanks = () => squad.filter((o) => o.kind === 'tank' && o.ship.alive);
/** Nobody of theirs but those filmed. */
const alone = () => { for (const e of sim.enemies) if (!e.friendly && e !== ship && !squad.some((o) => o.ship === e)) e.alive = false; };
const whole = () => { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; };
const starts = (by) => { attackBase({ by, size: 'assault' }); keep(); eye = null; ship = null; own = sim.standing.find((s) => s.stand.at === `wall${WAYS[W].section}`); };
/** `by`'s squad (two tanks and a siege gun, or with `second` a flak tank) set down on that way and driven till `when`, `more` seconds after which the scene begins. */
const sets = (by, when, { more = 0, second = false } = {}) => {
  starts(by);
  const { driven } = fight, on = LANDINGS.find((l) => l.id === WAYS[W].from), wants = second ? 'flaktank' : 'siegegun';
  let cargo = null;
  for (let n = 0; n < 12 && !cargo; n++) { const c = driven.load(); if (c.all[2]?.kind === wants) cargo = c; }
  squad = driven.setDown(on.id, on, cargo, null, W);
  for (const o of squad) tough(o.ship, 30);
  alone(); park(); until(() => { whole(); return when(); }, 150); alone();
  for (let t = 0; t < more; t += 0.1) { whole(); sw.advance(0.1); }
};
/** `by`'s dropship with two tanks aboard, down and about to open on that ground. */
const lands = (by) => {
  starts(by); squad = [];
  until(() => {
    for (const { ship: e } of fight.vehicles) e.alive = false;
    const k = fight.landings.find((l) => l.ship.alive && !l.out && l.ship.lander?.cargo?.all[1]?.kind === 'tank');
    for (const l of fight.landings) if (l !== k && l.ship.alive && l.phase !== 'fall') l.ship.alive = false;
    ship = k?.ship ?? null;
    return k?.phase === 'unload';
  }, 420);
  alone(); park();
};
const about = (x, y, z) => v(x, y, z).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
const stood = () => tanks().every((o) => o.aim?.kind === 'wall' && o.ship.flight.velocity.lengthSq() === 0);
/** Half way between the first tank and the wall. */
const mid = (k = 0.5) => v(-300, 204, -4).lerp(tanks()[0].ship.flight.position, k);
const still = () => { alone(); park(); whole(); for (const o of squad) if (o.ship.dmg.hull < o.ship.dmg.hullMax / 2) o.ship.dmg.hull = o.ship.dmg.hullMax; };
const open = () => { alone(); park(); for (const s of sim.standing) if (s !== own) s.dmg.hull = s.dmg.hullMax; };
const seat = (from, to) => { eye = eye ? eye.lerp(from, 0.08) : from.clone(); f.position.copy(eye); point(to); f.velocity.copy(nose()).multiplyScalar(60); };
export const SCENES = {
  out: { words: 'A squad drives out', seconds: 5, cut: true, set: () => { lands('hegemony'); squad = fight.vehicles; const now = new Set(squad); until(() => { squad = fight.vehicles.filter((o) => !now.has(o)); return squad.length > 0; }, 20); for (let i = 0; i < 25; i++) sw.advance(1 / 30); }, fly: () => { alone(); park(); whole(); }, eye: (u) => about(-70 + 6 * u, 26, -78), at: (u) => about(0, -8, -20 - 14 * u) },
  up: { words: 'Up toward your wall', seconds: 4.5, cut: true, set: () => sets('hegemony', () => tanks()[0].next > 20), fly: still, eye: (u) => mid(0).add(v(16, 44, 30 - 6 * u)), at: () => tanks()[0].ship.flight.position },
  wall: { words: 'They stop well short of it, and shoot', seconds: 6, cut: true, set: () => sets('hegemony', stood, { more: 1 }), fly: still, eye: (u) => mid(0).add(v(20, 40 + 4 * u, 36)), at: () => mid(0.75) },
  side: { words: 'From the side', seconds: 5, cut: true, set: () => sets('hegemony', stood, { more: 2 }), fly: still, eye: (u) => mid(0.62).add(v(-8 + 10 * u, 50, 122)), at: () => mid(0.55) },
  seat: { words: 'From your seat', seconds: 5, seat: true, set: () => sets('hegemony', stood, { more: 2 }), fly: (u) => { still(); seat(mid(1.9).add(v(0, 78 - 16 * u, 150 - 90 * u)), mid(0.5)); } },
  above: { words: 'From above', seconds: 3, cut: true, set: () => sets('compact', stood, { more: 1, second: true }), fly: still, eye: () => mid(0.5).add(v(0, 210, 40)), at: () => mid(0.5) },
  breaks: { words: 'It breaks…', seconds: 5, cut: true, set: () => { sets('hegemony', stood, { more: 2 }); own.dmg.hullMax = 6; }, fly: open, eye: (u) => mid(0.9).add(v(-30 + 6 * u, 42, 58)), at: () => mid(0.2) },
  in: { words: '…and they drive in, one after the other', seconds: 7, cut: true, set: () => { sets('hegemony', stood, { more: 2 }); own.alive = false; until(() => tanks()[0].next > tanks()[0].lane.breach - 5, 40); }, fly: open, eye: (u) => mid(0).add(v(74 - 10 * u, 40, 62)), at: () => tanks()[0].ship.flight.position.clone().lerp(mid(0), 0.4) },
  tower: { words: 'At the tower', seconds: 2, cut: true, set: () => { sets('hegemony', stood); own.alive = false; until(() => tanks().every((o) => !o.lane.points[o.next]), 120); }, fly: () => { alone(); park(); whole(); }, eye: () => tanks()[0].ship.flight.position.clone().add(v(-46, 44, 74)), at: () => tanks()[0].ship.flight.position.clone().multiplyScalar(0.7).setY(210) },
};
