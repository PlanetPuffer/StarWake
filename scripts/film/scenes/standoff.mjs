// The story's third chapter, the standoff as it is in the game: the two navies' warships nose to nose as you arrive, a strike
// flown and beaten, their guns heating by their anger, one near to firing and held, both standing down and turning away; then
// the peace lost. For a change to any of it (src/sim/standoff.js, src/render/gunheat.js).
import { engage, eye, f, inShip, point, run, sector, sim, sw, v } from '../kit.js';

let mid, along, out, foe = null;
/** A place by the gap's middle: `a` along the ships' line (the Meridian's side is less than 0), `up`, `o` out on your side. */
const at = (a, up, o) => mid.clone().addScaledVector(along, a).add(v(0, up, 0)).addScaledVector(out, o);
const rogues = () => sim.enemies.filter((e) => e.alive && e.attacker);
const clear = () => { for (const e of rogues()) e.alive = false; for (const p of sim.pickups) p.alive = false; };
const sit = (a, up, o, to = [0, 20, 0]) => { f.position.copy(at(a, up, o)); f.velocity.set(0, 0, 0); f.throttle = 0; point(at(...to)); };
/** The Meridian's anger `m` and the Bastion's `b`, as if they had just been hit so. */
const anger = (m, b) => sim.capitals.forEach((c, i) => Object.assign(c, { anger: [m, b][i], unhit: 0, warned: [m, b][i] >= 0.75 ? 2 : [m, b][i] >= 0.5 ? 1 : 0 }));
/** The sector anew, both ships' guns on each other, `seconds` into it, with strike `due` (0 the first) the next to come, or none. */
function stage(seconds = 8, due = null) {
  inShip('wayfarer');
  sector(6, { sectorSeed: 4421, boss: null, territory: { kind: 'open', sides: ['rogue'] }, mix: { kind: 'standoff', wing: 0 } });
  const [m, b] = sim.capitals;
  mid = m.flight.position.clone().add(b.flight.position).multiplyScalar(0.5);
  along = b.flight.position.clone().sub(m.flight.position).setY(0).normalize();
  out = along.clone().cross(v(0, 1, 0));
  if (out.dot(f.position.clone().sub(mid)) < 0) out.negate();
  sim.mission.next = 99;
  run(seconds);
  const { strikes } = sim.mission;
  if (due !== null) Object.assign(sim.mission, { next: due, elapsed: strikes[due].at - 0.05 });
}
/** Strike `n` in and flown for `seconds`, you parked over the gap; `foe` its first rogue of `role` that goes for a ship. */
function struck(n, seconds, role) {
  stage(8, n);
  sit(0, 260, 700);
  run(seconds);
  foe = rogues().find((e) => e.role === role && e.raids) ?? rogues()[0];
  if (!foe) throw new Error(`no ${role} in strike ${n}`);
}
/** `back` behind `foe` on its way, `up` and `off` to its side. */
const after = (back, up, off) => { const way = v(0, 0, -1).applyQuaternion(foe.flight.quaternion); return foe.flight.position.clone().addScaledVector(way, -back).add(way.clone().cross(v(0, 1, 0)).multiplyScalar(off)).add(v(0, up, 0)); };
const glide = (to, k) => eye.lerp(to, k);

export const SCENES = {
  afar: {
    words: 'Two great ships, one of each navy, have come to make peace', seconds: 6,
    set: () => { stage(); sit(0, 40, 500); },
    eye: (u) => at(-330 + 200 * u, -110 + 60 * u, 1380 - 120 * u), at: () => at(0, 20, 0), fov: 58, rigid: true,
  },
  gap: {
    words: 'Neither has lowered its guns. You arrive between them', seconds: 5, seat: true, top: 150,
    set: () => { stage(4); sit(0, 45, 500); }, fly: (u) => sit(-20 + 40 * u, 45, 500 - 120 * u),
  },
  strike: {
    words: 'Rogues strike at both, so that each blames the other', seconds: 5,
    set: () => struck(1, 3.5, 'gunboat'), fly: () => sit(0, 260, 700),
    eye: () => glide(after(34, 13, 16), 0.12), at: () => foe.flight.position.clone().addScaledVector(v(0, 0, -1).applyQuaternion(foe.flight.quaternion), 60), rigid: true,
  },
  beaten: {
    words: 'Shoot them down before they do harm', seconds: 8, seat: true, top: 150,
    set: () => { struck(1, 7, 'gunboat'); f.position.copy(after(150, 14, 10)); f.velocity.copy(foe.flight.velocity); point(foe.flight.position); },
    fly: () => {
      if (!foe.alive) foe = rogues().sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0] ?? foe;
      if (foe.alive) engage(foe); else sw.input.fire = false;
    },
  },
  heat: {
    words: 'Each hit makes a ship angrier. You see it in its guns', seconds: 6,
    set: () => { stage(); sit(0, 300, 1200); }, fly: (u) => anger(0.05, Math.min(0.9, 1.05 * u)),
    eye: (u) => at(40 - 30 * u, 210, 350 - 30 * u), at: () => at(430, 25, 0), rigid: true,
  },
  near: {
    words: 'White hot: one more hit and it fires. Stopped in time', seconds: 6, seat: true, top: 150,
    set: () => {
      struck(1, 8, 'gunboat');
      for (const e of rogues()) if (e !== foe) e.alive = false;
      foe.flight.position.copy(at(470, 150, 60));
      foe.flight.quaternion.setFromUnitVectors(v(0, 0, -1), at(430, 90, 0).sub(foe.flight.position).normalize());
      foe.flight.velocity.set(0, 0, 0);
      anger(0.3, 0.93);
      f.position.copy(at(250, 190, 300)); f.velocity.set(0, 0, 0);
      point(foe.flight.position);
    },
    fly: (u) => { anger(0.3, foe.alive ? 0.93 + 0.04 * u : 0.95); if (foe.alive) engage(foe); else { sw.input.fire = false; f.throttle = 0; } },
  },
  won: {
    words: 'Hold for two and a half minutes, and both lower their guns', seconds: 5,
    set: () => { stage(); sit(0, 40, 560); anger(0.55, 0.8); sim.mission.elapsed = 149.5; }, fly: () => { if (!sim.mission.done) anger(0.55, 0.8); },
    eye: (u) => at(-60 + 40 * u, 170, 420 + 30 * u), at: () => at(150, 20, 0), fov: 66, rigid: true,
  },
  away: {
    words: 'They turn away. Nobody fired', seconds: 7,
    set: () => { stage(); sit(0, 40, 560); sim.mission.elapsed = 149.9; run(10); }, fly: () => { for (let i = 0; i < 5; i++) sw.advance(1 / 60); },
    eye: (u) => at(-60 + 60 * u, 190 + 130 * u, 1050 + 330 * u), at: () => at(0, 0, 0), fov: 60, rigid: true,
  },
  temper: {
    words: 'But let one lose its temper, and the lanes light', seconds: 5, seat: true, top: 230,
    set: () => { stage(); sit(-60, 60, 470, [120, 20, 0]); anger(0.6, 0.999); },
    fly: (u) => { sit(-60, 60 + 60 * u, 470 + 60 * u, [100, 20, 0]); if (u > 0.12 && !sim.mission.done) sim.capitals[1].struck({ owner: 'enemy', side: 'rogue', damage: 1e4 }); },
  },
  lost: {
    words: 'Both open fire. The peace is lost, and the war goes on', seconds: 6,
    set: () => { stage(); sit(0, 200, 700); anger(0.6, 0.999); sim.capitals[1].struck({ owner: 'enemy', side: 'rogue', damage: 1e4 }); run(1.4); }, fly: () => sit(0, 200, 700),
    eye: (u) => at(-30 + 50 * u, 70, 640 - 40 * u), at: () => at(0, 30, 0), fov: 70, rigid: true,
  },
};
