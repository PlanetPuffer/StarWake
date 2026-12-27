// The two guns, the relic of the story's third chapter, beside your ship: got as the two warships part, coming out as you launch, leaning, turning,
// firing, setting off their blast, boosting, left alone, and with the wingman drone out on three ships unlike each other. For a change to how
// they fly, look or stand (src/sim/twoguns.js, src/gen/shipkit/gunberth.js, src/render/twoguns.js).
import { engage, f, inShip, key, point, run, sector, sim, slow, sw, tough, v } from '../kit.js';

const STORY = { heard: 12, done: 3, rank: 6, opened: 0, openedIn: 0, waiting: [], relic: 'twoguns' };
const SKY = 5; // a sector with a dark, cool sky, against which both read
let foe = null, mid, along, side;
const off = (a, up, o) => mid.clone().addScaledVector(along, a).add(v(0, up, 0)).addScaledVector(side, o), still = () => { f.position.copy(off(0, 40, 560)); f.velocity.set(0, 0, 0); f.throttle = 0; };
const clear = () => { for (const e of sim.enemies) if (e !== foe) e.alive = false; };
/** A place in your ship's own frame. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(f.quaternion).add(f.position);
/** Your ship `id` in open space, the guns out, nobody about; `seconds` into it. */
function out(id, seconds = 4, modules = []) {
  inShip(id, { modules });
  sector(6, { sectorSeed: SKY, mix: { kind: 'solo', wing: 0 }, voyage: STORY });
  sw.input.fire = false;
  key('Space', false);
  slow(1);
  foe = sim.enemies.find((e) => !e.mount);
  if (!foe) throw new Error('nobody to fire at');
  tough(foe, 30);
  for (let t = 0; t < seconds; t += 0.1) { clear(); away(); f.throttle = 0.5; sw.advance(0.1); }
}
/** The one enemy there is, `far` ahead of you and still; or too far off to matter. */
function hold(far, right = 8, up = 6) { Object.assign(foe, { alive: true, arrive: null, stun: 99 }); foe.flight.velocity.set(0, 0, 0); foe.flight.position.copy(by(right, up, -far)); }
const up = () => v(0, 1, 0).applyQuaternion(f.quaternion);
const away = () => hold(4000);
/** Asks the ship to stand turned from where it is by `yaw`, `pitch` and `roll` radians. */
const stick = (yaw, pitch = 0, roll = 0) => { const q = f.quaternion.clone(), t = q.clone(); for (const [axis, a] of [[v(0, 1, 0), yaw], [v(1, 0, 0), pitch], [v(0, 0, 1), roll]]) q.multiply(t.setFromAxisAngle(axis, a)); sw.aim.reset(q); };
const drone = () => { const m = sim.player.modules.find((o) => o.id === 'drone'); if (m) m.active = 6; };

export const SCENES = {
  parting: {
    words: 'Hold the peace between two warships, and each gives you a gun', seconds: 5,
    set: () => {
      inShip('wayfarer');
      sector(6, { sectorSeed: 4421, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'standoff', wing: 0 } });
      const [m, b] = sim.capitals.map((c) => c.flight.position);
      mid = m.clone().add(b).multiplyScalar(0.5);
      along = b.clone().sub(m).setY(0).normalize();
      side = along.clone().cross(v(0, 1, 0));
      if (side.dot(f.position.clone().sub(mid)) < 0) side.negate();
      sim.mission.next = 99;
      still();
      run(8);
      sim.mission.elapsed = 149.9;
      run(10);
    },
    fly: () => { still(); for (let i = 0; i < 4; i++) sw.advance(1 / 60); },
    eye: (u) => off(-60 + 60 * u, 190 + 130 * u, 1050 + 330 * u), at: () => mid, fov: 60, rigid: true,
  },
  joined: {
    words: 'They ride joined over your tail to land and to jump, and come out as you fly', seconds: 4.5,
    set: () => out('gunship', 0.3), fly: () => { clear(); away(); f.throttle = 0.4; },
    eye: (u) => by(6.5 - 2.5 * u, 3.4, 9 - 1.5 * u), at: () => by(0, 0.5, 0.5), fov: 50, rigid: true,
  },
  lean: {
    words: 'Lean, and they follow late and swing', seconds: 4.5, set: () => out('gunship'),
    fly: (u) => { clear(); away(); f.throttle = 0.5; const t = u * 4.5; stick(0, 0, t > 0.5 && t < 1.2 ? 1.3 : t > 2.2 && t < 3.3 ? -1.4 : 0); },
    eye: () => by(0, 3, 13), at: () => by(0, 0.2, 0), fov: 48, rigid: true,
  },
  turn: {
    words: 'Turn, and the outer one runs wide while the inner one tucks in', seconds: 5, set: () => out('gunship'),
    fly: (u) => { clear(); away(); f.throttle = 0.6; const t = u * 5; stick(t > 0.4 && t < 2 ? 0.9 : t > 2.5 && t < 4.4 ? -0.9 : 0); },
    eye: () => by(0, 9, 11), at: () => by(0, 0, 0), fov: 46, rigid: true,
  },
  shot: {
    words: 'A shot: it kicks back, the split opens, light runs along it, and it settles', seconds: 5,
    set: () => { out('gunship'); f.velocity.set(0, 0, 0); hold(130, 0, 4); slow(0.45); }, fly: () => { clear(); foe.stun = 99; f.velocity.set(0, 0, 0); f.throttle = 0; point(foe.flight.position); sw.input.fire = true; },
    eye: (u) => by(-1.9 - 0.9 * u, 1.7, 5.4), at: () => by(-3.9, -0.5, -0.6), up, fov: 46, rigid: true,
  },
  blast: {
    words: 'They fire where you aim. Both on one enemy: the blast', seconds: 6, seat: true, top: 150,
    set: () => { out('gunship'); hold(95); }, fly: () => { clear(); hold(95, 0, 0); f.throttle = 0; engage(foe); sw.input.fire = true; },
  },
  boost: {
    words: 'Boost, and they fold, close in and stream behind you', seconds: 4, set: () => out('gunship'),
    fly: (u) => { clear(); away(); f.throttle = 1; f.boost = 100; key('Space', u > 0.22 && u < 0.7); }, eye: () => by(3.5, 8, 11), at: () => by(0, 0, 1.5), up, fov: 46, rigid: true,
  },
  life: {
    words: 'Left alone they drift, look themselves over, and glance at whoever comes near', seconds: 5.5,
    set: () => { out('nightjar', 6); }, fly: (u) => { clear(); f.throttle = 0.5; if (u > 0.3 && u < 0.75) hold(5, 80, 6); else away(); },
    eye: (u) => by(5.5 - 1.5 * u, 2.4, 7.2), at: () => by(0.6, 0, -0.5), fov: 48, rigid: true,
  },
  over: {
    words: 'The fight is over: once round, and they fold', seconds: 3.6,
    set: () => { out('nightjar', 5); hold(130); for (let t = 0; t < 1; t += 0.1) { hold(120); sw.advance(0.1); } away(); }, fly: () => { clear(); away(); f.throttle = 0.5; },
    eye: () => by(0, 3, 9), at: () => by(0, 0, -2), fov: 46, rigid: true,
  },
  blades: {
    words: 'The Switchblade, its drone out: they give its blades room, and close in as it folds', seconds: 5,
    set: () => out('switchblade', 4, ['drone']), fly: (u) => { clear(); away(); drone(); f.throttle = u < 0.35 || u > 0.8 ? 0.4 : 1; key('Space', u > 0.38 && u < 0.7); },
    eye: () => by(5, 7.5, 13), at: () => by(1.4, 0.6, 1.5), fov: 48, rigid: true,
  },
  starwake: {
    words: 'The Starwake, the widest, its drone out too', seconds: 5, set: () => out('starwake', 4, ['drone']),
    fly: (u) => { clear(); away(); drone(); f.throttle = 0.6; stick(u > 0.45 && u < 0.85 ? 0.8 : 0, 0, u > 0.1 && u < 0.3 ? 1 : 0); },
    eye: () => by(7, 11, 27), at: () => by(0, 0, 0), up, fov: 46, rigid: true,
  },
};
