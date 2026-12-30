// The prison barge's second part (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4): her rocket drums firing, emptying and
// filling, her rockets shot down, one drum covering what another cannot, the corkscrew from outside and from the seat, down its middle, a
// squadmate aimed at, and a drum shot off. The ship herself, her beam and her scrap guns: barge.mjs.
//
//   npm run film -- barge-rockets <out>
import { boss, f, inShip, key, point, sim, steer, sw, v } from '../kit.js';

const SEED = 19; // a belt, its star far off
let b, r, t, base, mate, down; // the barge, her rockets, seconds into the scene, and what a scene keeps
const at = () => b.flight.position;
const turned = (p) => { const n = v(0, 0, -1).applyQuaternion(b.flight.quaternion); return p.applyAxisAngle(v(0, 1, 0), Math.atan2(-n.x, -n.z)); };
const by = (x, y, z) => turned(v(x, y, z)).add(at());
const drums = () => b.parts.filter((p) => p.role === 'rocketdrum');
const alone = () => { for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false; };
const hers = () => { const list = []; sim.ordnance.forEachActive((o) => { if (o.source === b.id) list.push(o); }); return list; };
/** Bolts of yours at rocket `o`: as your guns send them. */
const shoot = (o) => { const way = o.pos.clone().addScaledVector(o.vel, o.pos.distanceTo(f.position) / 1000).sub(f.position).normalize(); sim.projectiles.spawn({ pos: f.position.clone().addScaledVector(way, 14), vel: way.multiplyScalar(1000), damage: 6, owner: 'player', life: 0.7, radius: 2 }); };

/** She is in, you at `place` of her by her heading, going as she does; only her drums at work, and only once a scene lets them. */
function meet(place, { stage = 1, drum = null, mix = null } = {}) {
  inShip('wayfarer', { primary: 'pulse' });
  boss('barge', { n: 8, ahead: 900, sectorSeed: SEED, ...(mix && { mix }) });
  b = sim.boss; r = b.ai.rockets;
  sim.waveIndex = sim.waveTotal;
  for (const rock of sim.asteroids) rock.pos.y -= 6000; // nothing between you and her
  for (const e of [b, ...b.parts]) e.arrival = 0;
  alone();
  b.ai.turnIn.wait = b.ai.scrap.wait = b.ai.grip.wait = r.wait = 1e9;
  r.winds = stage >= 3 ? 0 : 1e9;
  if (stage > 1) { b.phase = stage; b.dmg.hull = b.dmg.hullMax * (1 - (stage - 1) / 4 - 0.02); }
  if (drum !== null) drums().forEach((p, i) => { if (i !== drum) p.stun = 1e9; });
  for (let k = 0; k < 90; k++) sw.advance(1 / 60); // she is under way
  key('Space', false);
  f.boost = 100;
  t = 0; base = mate = down = null;
  put(place);
}
const put = (place) => { f.position.copy(by(...place)); f.velocity.copy(b.flight.velocity); point(at()); };
/** On, you at `place`, till `done`. */
const till = (place, done, most = 900) => { for (let k = 0; k < most && !done(); k++) { put(place); sw.advance(1 / 60); } if (!done()) throw new Error('it never came to that'); };
const flying = (n) => () => hers().length >= n;
/** Beside drum `i`, off the way it looks. */
const beside = (i, out, up, back = 0) => { const p = drums()[i].flight.position, way = f.position.clone().sub(p).setY(0).normalize(), side = v(-way.z, 0, way.x); return p.clone().addScaledVector(side, out).addScaledVector(way, back).add(v(0, up, 0)); };
/** Up out of the corkscrew's wall and round to its side, looking down it. */
const screwSide = (off, up, ahead) => { const { from, dir } = r.screw, side = v(-dir.z, 0, dir.x).normalize(); return from.clone().addScaledVector(dir, ahead).addScaledVector(side, off).add(v(0, up, 0)); };

export const SCENES = {
  drums: {
    words: 'HER ROCKET DRUMS: eight rockets in each, one after another', seconds: 6.5, rigid: true,
    set: () => { const place = [560, 330, -420]; meet(place, { drum: 0 }); r.wait = 0; till(place, () => r.part && r.t > 0.6); },
    fly() { t += 1 / 60; alone(); put([560, 330, -420]); },
    eye: () => beside(0, 190, 60, 150 - 8 * t), at: () => drums()[0].flight.position.clone().add(v(0, 14, 0)),
  },
  fills: {
    words: 'A tube that has fired is empty. It fills again in nine seconds, tube by tube', seconds: 7.5, rigid: true,
    set: () => { const place = [560, 330, -420]; meet(place, { drum: 0 }); r.wait = 0; till(place, () => drums()[0].ai.left === 2); },
    fly() { t += 1 / 60; alone(); put([560, 330, -420]); r.wait = Math.max(r.wait, 0.5); },
    eye: () => beside(0, 62, 34, 168), at: () => drums()[0].flight.position.clone().add(v(0, 4, 0)),
  },
  seat: {
    words: 'They turn after you. One hit brings one down', seconds: 6.5, rigid: true, seat: true, hud: 'comms',
    set: () => { const place = [470, 420, -480]; meet(place, { drum: 0 }); r.wait = 0; till(place, () => r.part && r.t > 0.5); },
    fly() {
      t += 1 / 60; alone();
      const near = hers().sort((a, c) => a.pos.distanceTo(f.position) - c.pos.distanceTo(f.position))[0];
      steer(near ? near.pos : at(), 0.12); f.throttle = 0.15;
      if (near && near.pos.distanceTo(f.position) < 190 && Math.round(t * 60) % 9 === 0) shoot(near);
    },
  },
  under: {
    words: 'Never through herself: the drum under her covers what the others cannot see', seconds: 5, rigid: true,
    set: () => { const place = [260, -460, -300]; meet(place); r.wait = 0; till(place, flying(1)); },
    fly() { t += 1 / 60; alone(); put([260, -460, -300]); },
    eye: () => by(560 - 20 * t, -330, 240), at: () => by(60, -200, 20),
  },
  screw: {
    words: 'THE CORKSCREW, from her third stage: a drum spins, then all eight go', seconds: 7, rigid: true,
    set: () => { const place = [760, 330, -260]; meet(place, { stage: 3, drum: 0 }); r.wait = 0; till(place, () => r.screw.mode === 'spins' && r.screw.t > 0.5); },
    fly() { t += 1 / 60; alone(); if (r.screw.mode === 'spins' || r.screw.mode === 'laid') put([760, 330, -260]); else r.wait = 5; if (r.screw.mode !== 'rest') base = screwSide(330, 150, 210); },
    eye: () => base ??= screwSide(330, 150, 210), at: () => r.screw.from.clone().addScaledVector(r.screw.dir, 230),
  },
  middle: {
    words: 'Its wall hits hard. Its middle is open: fly into it, or go well wide', seconds: 6.5, rigid: true, seat: true, hud: 'comms',
    set: () => { const place = [620, 330, -520]; meet(place, { stage: 3 }); r.wait = 0; till(place, () => r.screw.mode === 'laid'); base = place; },
    fly() { // turned in to its line, you go up the middle of it
      t += 1 / 60; alone(); r.wait = 5;
      const { from, dir } = r.screw;
      steer(from.clone().addScaledVector(dir, 60), 0.2); f.throttle = 0.35;
      const off = f.position.clone().sub(from), along = off.dot(dir);
      if (along > 120) f.position.addScaledVector(off.addScaledVector(dir, -along), -0.06);
    },
  },
  through: {
    words: 'Or shoot a hole in it', seconds: 5, rigid: true,
    set: () => { const place = [620, 330, -520]; meet(place, { stage: 3 }); r.wait = 0; till(place, () => r.screw.mode === 'flies' && hers().length === 8); },
    fly() {
      t += 1 / 60; alone(); r.wait = 5; f.velocity.set(0, 0, 0); f.throttle = 0;
      const near = hers()[0];
      if (near) steer(near.pos, 0.3);
      if (near && t > 0.2 && t < 1.5 && Math.round(t * 60) % 7 === 0) shoot(near);
    },
    eye: () => { base ??= f.position.clone().addScaledVector(r.screw.dir, 26).add(v(-r.screw.dir.z * 9, 9, r.screw.dir.x * 9)); return base; }, at: () => f.position.clone().addScaledVector(r.screw.dir, -120),
  },
  mate: {
    words: 'They go for your squadmates too', seconds: 5.5, rigid: true, hud: 'comms',
    set: () => {
      meet([300, 900, 1400], { mix: { kind: 'squadron', role: 'attack', wing: 1, capital: null } });
      mate = sim.wing[0];
      const hold = () => { mate.flight.position.copy(by(520, 230, -520)); mate.flight.velocity.copy(b.flight.velocity); mate.dmg.hull = mate.dmg.hullMax; f.position.copy(by(300, 900, 1700)); f.velocity.copy(b.flight.velocity); };
      r.wait = 0;
      for (let k = 0; k < 900 && hers().length < 3; k++) { hold(); sw.advance(1 / 60); }
      if (!hers().length || r.who !== mate) throw new Error('none at the wingman');
      for (let k = 0; k < 40; k++) sw.advance(1 / 60); // out of the trail he was put there with
    },
    fly() { t += 1 / 60; alone(); mate.dmg.hull = mate.dmg.hullMax; f.velocity.copy(b.flight.velocity); },
    eye: () => { const p = mate.flight.position, way = p.clone().sub(at()).setY(0).normalize(); return p.clone().addScaledVector(way, 15).add(v(-way.z * 9, -5, way.x * 9)); }, at: () => { const p = mate.flight.position; return p.clone().addScaledVector(p.clone().sub(at()).setY(0).normalize(), -30).add(v(0, 9, 0)); },
  },
  broken: {
    words: 'Shoot a drum off, and it fires no more', seconds: 4.5, rigid: true,
    set: () => { const place = [560, 330, -420]; meet(place, { drum: 0 }); r.wait = 0; till(place, () => drums()[0].ai.left === 5); },
    fly() {
      t += 1 / 60; alone(); put([560, 330, -420]);
      const p = drums()[0];
      if (t > 0.3 && p.alive && Math.round(t * 60) % 6 === 0) { const way = p.flight.position.clone().sub(f.position).normalize(); sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(way, -160), vel: way.multiplyScalar(900), damage: 50, owner: 'player', life: 0.5, radius: 2 }); }
    },
    eye: () => beside(0, 230, 90, 120), at: () => by(150, 160, -160),
  },
};
