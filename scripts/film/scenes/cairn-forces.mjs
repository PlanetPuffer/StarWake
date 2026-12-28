// Who fights over Cairn (src/sim/baseraiders.js, baseships.js shareDuties): their fighters and heavy ships near, two of your base's ships beside you
// and the rest before the way down. For a change to who comes, whom they fight or where your base's ships are. The attack itself: cairn-space.mjs.
import { eye, f, fight, nose, sim, v } from '../kit.js';
import { CAIRN, OUT, at, before, begin, on } from './cairn-space.mjs';

const up = OUT;
let foe = null;
const place = (e) => e.flight.position, noseOf = (e) => v(0, 0, -1).applyQuaternion(e.flight.quaternion);
/** An attack in which raider `role` comes within `far` of the way down in its first minute and a half (`steady`: beside a dropship, flying straight): that one, hard to kill. */
function come(role, how, far, steady) {
  const is = (e) => e.role === role && (!steady || e.raider.beside?.landing) && e.alive && !(e.arrival > 0) && place(e).length() < far;
  for (let seed = 4242; seed < 4262; seed++) {
    begin({ ...how, seed });
    on(() => sim.time > 90 || fight.fliers.some(is));
    foe = fight.fliers.find(is);
    if (foe) { foe.dmg.hull = foe.dmg.hullMax *= 6; return; }
  }
  throw new Error(`no ${role} came`);
}
/** Close behind `e`, to a side and over it, looking the way it does. */
const by = (e, back, high, side) => place(e).clone().addScaledVector(noseOf(e), -back).addScaledVector(OUT(), high).add(v(side, 0, 0).applyQuaternion(e.flight.quaternion));
const near = (role, words, { how = {}, back = 12, high = 4, side = 5, far = 700, steady = false, seconds = 5 } = {}) => ({
  words, seconds, up, set: () => { come(role, how, far, steady); eye.copy(by(foe, back, high, side)); },
  eye: () => eye.lerp(by(foe, back, high, side), 0.3), at: () => place(foe),
});
const mine = () => fight.ships.ships.filter((w) => w.withYou);

/** Behind and over you, the two with you to either side; and before and over a ship on guard, Cairn behind it. */
const beside = () => f.position.clone().addScaledVector(nose(), -44).addScaledVector(v(0, 1, 0).applyQuaternion(f.quaternion), 13);
const over = () => place(foe).clone().addScaledVector(fight.way, 52).addScaledVector(OUT(), 34);

export const SCENES = {
  yours: {
    words: 'Two of your base\'s ships fly with you', seconds: 6, up,
    set: () => { begin(); on(() => mine().length === 2 && mine().every((w) => place(w).distanceTo(f.position) < 60)); eye.copy(beside()); },
    fly: () => { f.throttle = 0.5; }, eye: () => eye.lerp(beside(), 0.3), at: () => f.position.clone().addScaledVector(nose(), 20),
  },
  guard: {
    words: 'The rest stay between them and Cairn', seconds: 6, up,
    set: () => { begin(); on(() => fight.landings.some((k) => k.gone > 700)); foe = fight.ships.ships.filter((w) => w.guards && !w.taxi).sort((a, b) => place(a).dot(fight.way) - place(b).dot(fight.way))[0]; eye.copy(over()); },
    eye: () => eye.lerp(over(), 0.15), at: () => place(foe).clone().addScaledVector(fight.way, -30),
  },
  dart: near('dart', 'Their fighters: Darts', { far: 1500, steady: true, back: 11, high: 4, side: -7 }),
  strafer: near('strafer', 'Strafers', { far: 1500, steady: true, back: 13, high: 5, side: -8, seconds: 4 }),
  gunboat: near('gunboat', 'And heavy ships: a Gunboat', { back: 26, high: 9, side: 12 }),
  frigate: near('frigate', 'A Missile frigate', { back: 23, high: 8, side: 11 }),
  tether: near('tether', 'The Hegemony\'s Tether', { back: 32, high: 11, side: 15 }),
  aegis: near('aegis', 'The Compact\'s Aegis', { how: { by: 'compact' }, back: 14, high: 5, side: 6 }),
  escort: {
    words: 'Some fly beside the dropships', seconds: 5.5, up,
    set: () => { const mate = () => fight.fliers.find((e) => e.raider.beside?.landing && place(e.raider.beside).length() < 1250); begin(); on(mate); foe = mate(); },
    eye: () => { const p = place(foe), d = p.clone().sub(place(foe.raider.beside ?? foe)).normalize(); return p.clone().addScaledVector(d, 24).addScaledVector(OUT(), 8).addScaledVector(fight.way, -14); }, at: () => place(foe).clone().lerp(place(foe.raider.beside ?? foe), 0.4),
  },
  fires: {
    words: 'Their cruiser fires on Cairn', seconds: 7, up,
    set: () => { begin({ by: 'compact' }); on(() => fight.cruiser?.volley && fight.cruiser.wait < 2, { slain: true }); foe = fight.cruiser; },
    eye: () => place(foe).clone().multiplyScalar(1.12).addScaledVector(OUT(), 130).add(v(90, 0, 60)), at: () => CAIRN().lerp(place(foe), 0.45),
  },
  hit: {
    words: 'Shoot at its gun, and the shot is spoiled', seconds: 6.5, seat: true,
    set: () => { begin(); on(() => fight.cruiser?.volley && fight.cruiser.wait < 5.2); foe = fight.cruiser.parts.find((p) => p.role === 'breech'); before(foe, 470, 40); },
    fly: () => at(foe),
  },
};
