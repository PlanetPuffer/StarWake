// The attack on Cairn fought in space (src/sim/basespace.js), from the way in to its end: for a change to who comes and
// how, to the look of Cairn from up there (src/render/cairnbelow.js), or to the cruiser that fires on it.
import { attackBase, cam, eye, f, fight, nose, sim, sw, v } from '../kit.js';

const CAIRN = () => v(-93.6, -301, -173.9), OUT = () => v(0.26, 0.836, 0.483), up = OUT;
let foe = null, held = null;
const turnTo = (to) => f.quaternion.clone().setFromRotationMatrix(new cam.matrix.constructor().lookAt(f.position, to, OUT()));
/** Your nose brought round to `to`, by this share of the way a frame. */
const bear = (to, ease = 0.06) => sw.aim.reset(f.quaternion.clone().slerp(turnTo(to), ease));
/** You, `far` from `e` on your own side of it, `high` over it, your nose on it. */
function before(e, far, high = 0) {
  const p = e.flight.position, back = v(0, 0, 0).sub(p).addScaledVector(OUT(), -v(0, 0, 0).sub(p).dot(OUT())).normalize();
  f.position.copy(p).addScaledVector(back, far).addScaledVector(OUT(), high);
  f.quaternion.copy(turnTo(p));
  sw.aim.reset(f.quaternion);
  f.velocity.copy(nose()).multiplyScalar(45);
}
/** At `e`: led, and firing once your nose is on it. */
function at(e) {
  const p = e.flight.position, far = p.distanceTo(f.position), lead = p.clone().addScaledVector(e.flight.velocity, far / 420);
  bear(lead, 0.16);
  sw.input.fire = e.alive && nose().angleTo(lead.sub(f.position)) < 0.05;
}
/** Off to `to`, your guns still. */
const off = (to, ease = 0.03) => { sw.input.fire = false; bear(to, ease); };
/** The attack on to `done()`, you held where you came out; `slain`: raiders and dropships fall as they come. */
function on(done, { slain = false, spared = null } = {}) {
  held = f.position.clone();
  for (let t = 0; !done(); t += 1 / 30) {
    if (t > 240) throw new Error(`never came: ${done}`);
    sw.input.fire = false; f.position.copy(held); f.velocity.setLength(1);
    if (slain) for (const e of [...fight.fliers, ...fight.landings.map((k) => k.ship)]) if (e.alive && e !== spared?.()) e.alive = false;
    if (fight.cruiser?.alive) for (const e of [fight.cruiser, ...fight.cruiser.parts]) if (e.dmg) e.dmg.hull = e.dmg.hullMax;
    sw.advance(1 / 30);
  }
}
const begin = (how = {}) => attackBase({ n: 8, how: 'full', kind: 'space', by: 'hegemony', ...how });
const lens = () => fight.cruiser.parts.find((p) => p.role === 'breech' || p.role === 'keellens');
const crossing = () => fight.landings.filter((k) => k.phase === 'crosses' && k.ship.alive);
const behind = (back, high) => eye.lerp(f.position.clone().addScaledVector(nose(), -back).addScaledVector(OUT(), high), 0.09);

export const SCENES = {
  in: {
    words: 'They come for Cairn in space, over the planet', seconds: 6, seat: true,
    set: () => { begin(); on(() => sim.time > 0.6); }, fly: () => bear(CAIRN().multiplyScalar(0.55), 0.01),
  },
  rise: {
    words: 'Your base\'s own ships come up to fight beside you', seconds: 6, seat: true,
    set: () => { begin(); on(() => sim.time > 10); }, fly: () => bear(v(0, 0, 0), 0.02),
  },
  drop: {
    words: 'Shoot the dropships down before they reach the planet', seconds: 7, up,
    set: () => { begin(); on(() => crossing().some((k) => k.gone > 380)); foe = crossing()[0].ship; foe.dmg.shield = 0; foe.dmg.hull = foe.dmg.hullMax * 0.3; before(foe, 430, 50); eye.copy(f.position).addScaledVector(nose(), -22).addScaledVector(OUT(), 8); },
    fly: (u) => { if (u > 0.6) foe.dmg.hull = Math.min(foe.dmg.hull, 1); if (foe.alive) at(foe); else off(CAIRN()); }, eye: () => behind(20, 7), at: () => f.position.clone().addScaledVector(nose(), 60),
  },
  spoil: {
    words: 'Their cruiser aims at Cairn: hit the gun and the shot is spoiled', seconds: 8, seat: true,
    set: () => { begin(); on(() => fight.cruiser?.volley && fight.cruiser.wait < 5.6, { slain: true }); foe = lens(); before(foe, 480, 40); },
    fly: () => (fight.cruiser.spoilt ? off(foe.flight.position.clone().addScaledVector(OUT(), 190), 0.02) : at(foe)),
  },
  lands: {
    words: 'Leave it, and it lands', seconds: 8, up,
    set: () => { begin({ by: 'compact' }); on(() => fight.cruiser?.shots > 0 && fight.cruiser.volley && fight.cruiser.wait < 1.2, { slain: true }); }, // (the second: what the first broke smokes)
    eye: (u) => CAIRN().addScaledVector(OUT(), 215 - 95 * u).add(v(215 - 55 * u, -56, -20)), at: () => CAIRN().addScaledVector(OUT(), 18),
  },
  past: {
    words: 'One that gets past burns down, and breaks something', seconds: 6.5, up,
    set: () => { begin(); on(() => crossing().some((k) => k.long - k.gone < 90)); foe = crossing().find((k) => k.long - k.gone < 90).ship; },
    eye: (u) => CAIRN().multiplyScalar(0.05 + 0.3 * u).add(v(120 - 30 * u, 30, -90 + 40 * u)), at: (u) => foe.flight.position.clone().lerp(CAIRN(), Math.min(1, 0.25 + 1.6 * u)),
  },
  end: {
    words: 'Bring the cruiser down, and Cairn stands', seconds: 7, up,
    set: () => {
      begin({ size: 'assault' }); on(() => fight.cruiser && fight.dropsLeft() === 0 && fight.cruiser.shots + fight.cruiser.spoilt > 0, { slain: true });
      foe = fight.cruiser; before(foe, 460, 60); for (const p of foe.vital) p.dmg.hull = Math.min(p.dmg.hull, 60);
      eye.copy(f.position).addScaledVector(nose(), -26).addScaledVector(OUT(), 9);
    },
    fly: (u) => { const left = foe.vital.filter((p) => p.alive); if (left.length) at(left[0]); else off(CAIRN()); if (u > 0.35) for (const p of left) p.dmg.hull = Math.min(p.dmg.hull, 1); },
    eye: () => behind(24, 8), at: () => f.position.clone().addScaledVector(nose(), 60),
  },
};
