// The pieces shot off a gunboat and a missile frigate (src/sim/pieces.js), each from the pilot's seat and from near: an engine
// then a turret, a rack then the other. Your own shots do it, at a hull made tougher so the ship lives to show it.
//
//   npm run film -- ship-pieces <out> [--side rogue]
import { f, point, sector, sim, slow, sw, v } from '../kit.js';

let foe, want, quiet, look, held; // (`look`: what your nose is on, eased from one piece to the next; `held`: where you are held; both from the foe)
/** Where `foe`'s piece `name` is, in the world. */
const place = (name) => foe.pieces.list.find((p) => p.name === name).at.clone().applyQuaternion(foe.flight.quaternion).add(foe.flight.position);
const off = (name) => foe.pieces.list.find((p) => p.name === name).off;
/** A way of the foe's own, `[right, up, back]`, in the world. */
const its = (x, y, z) => v(x, y, z).applyQuaternion(foe.flight.quaternion);

/** Alone in space with one `role` of the `side`'s, `far` ahead, flying across you. */
function stage(role, side, form) {
  sector(8, { sectorSeed: 77 });
  for (const e of sim.enemies) e.alive = false;
  f.position.copy(sim.startPoint).add(v(0, 500, 0));
  side ??= sim.player.side === 'hegemony' ? 'compact' : 'hegemony';
  foe = sim.spawnEnemy(role, f.position.clone().add(v(0, 0, -120)), undefined, form, { side });
  foe.dmg.shield = foe.dmg.shieldMax = 0;
  foe.dmg.hull = foe.dmg.hullMax *= 3;
  for (const p of foe.pieces.list) p.share = 0.05;
  sim.invincible = true; want = null; quiet = 0; look = held = null;
}
/** A frame: you held off the foe on the side of the next piece of `names` still on, firing at it; between two you hold fire. */
function shoot(names, from, wait) {
  for (const e of sim.enemies) if (e !== foe) e.alive = false;
  const next = names.find((n) => !off(n));
  if (next !== want) { want = next; quiet = wait; }
  quiet -= 1 / 60;
  const at = next ? place(next) : foe.flight.position, [x, y, z] = from[Math.max(0, names.indexOf(next ?? names.at(-1)))];
  held = held ? held.lerp(its(x, y, z), 0.05) : its(x, y, z);
  f.position.copy(foe.flight.position).add(held);
  f.velocity.copy(foe.flight.velocity);
  const on = at.sub(foe.flight.position); // (told from the foe, which flies on)
  look = look ? look.lerp(on, 0.12) : on.clone();
  point(look.clone().add(foe.flight.position));
  sw.input.fire = Boolean(next) && quiet <= 0 && look.distanceTo(on) < 1;
}
const REAR = [[17, 6, 26], [8, 24, 20]], SIDES = [[26, 6, 14], [-26, 6, 14]]; // where you fire from, a place a piece

export function SCENES({ side } = {}) {
  const film = (role, names, from, form) => ({
    [`${role}-seat`]: { seconds: 7, seat: true, set: () => stage(role, side, form), fly: () => shoot(names, from, 1) },
    [`${role}-near`]: {
      seconds: 6.5, rigid: true, words: role === 'gunboat' ? 'Gunboat: an engine, then a turret' : 'Missile frigate: a rack, then the other', set: () => { stage(role, side, form); slow(0.6); }, fly: () => shoot(names, from.map(([x, y, z]) => [x * 2.6, y * 2.6, z * 2.6]), 0.8),
      eye: () => foe.flight.position.clone().add(its(...(role === 'gunboat' ? [15, 9, 17] : [3, 11, 14]))), at: () => foe.flight.position,
    },
  });
  return { ...film('gunboat', ['engine', 'turret0'], REAR, 3), ...film('frigate', ['pod', 'pod-left'], SIDES, 3) };
}
