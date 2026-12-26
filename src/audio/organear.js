// When an Organ is heard (its sounds: organ.js): what it does by its events, and the hum of a front coming at you frame by frame.
import { wideAt } from '../sim/organfront.js';

const NEAR = 260, BESIDE = 4, EVERY = 0.2, STEPS = 6; // a front this near, and coming within so many of its widths of you, hums so often, higher by steps
const YOURS = Object.freeze({ least: 0.45 }); // how loud, at the least, a shudder meant for you is

/** `heard` is createHearing's. `told(ev, sim)`: an 'organ' event heard; `listen(sim)`, every frame: the front nearest you, of those coming at you. */
export function createOrganEar(audio, heard) {
  let next = 0;
  const HEARD = {
    shudder: (ev) => audio.hornsSwell(ev.great ? (ev.many ? 'chord' : 'horns') : 'satellites', heard(ev.pos, ev.mate ? undefined : YOURS)),
    sound: (ev) => {
      audio.soundLeaves(ev.great, heard(ev.pos));
      if (ev.great) audio.jetsCatch(heard(ev.pos));
    },
    fill: (ev) => audio.satelliteSeeks(ev.aims, heard(ev.pos, ev.mate ? undefined : YOURS)),
    aim: (ev) => audio.satelliteAims(ev.left, heard(ev.pos, ev.mate ? undefined : YOURS)),
    sing: (ev) => audio.soundLeaves(false, heard(ev.pos)),
    keel: (ev) => audio.keelOpens(heard(ev.pos, YOURS)),
    wave: (ev) => audio.railsRun(heard(ev.pos)),
    ring: (ev) => audio.guardRings(heard(ev.pos)),
    glint: (ev) => audio.shellDue(heard(ev.pos, ev.mate ? undefined : YOURS)),
    bite: (ev, sim) => { if (ev.id === sim.player.id) audio.hullRings(ev.deep, heard(ev.pos)); },
  };
  return {
    told: (ev, sim) => { HEARD[ev.what]?.(ev, sim); },
    listen(sim) {
      const p = sim.player;
      if (sim.boss?.role !== 'organ' || !p.alive || (sim.time < next && next <= sim.time + EVERY)) return;
      const you = p.flight.position;
      let front = null, left = NEAR;
      for (const f of sim.boss.ai.fronts) {
        const { from, dir, flown } = f, x = you.x - from.x, y = you.y - from.y, z = you.z - from.z, along = x * dir.x + y * dir.y + z * dir.z, off = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
        if (along > flown && along - flown < left && off < BESIDE * wideAt(f.kind, along)) [front, left] = [f, along - flown];
      }
      next = sim.time + (front ? EVERY : 0.05);
      if (front) audio.soundNears(Math.min(STEPS - 1, Math.floor(STEPS * (1 - left / NEAR))), heard(you, { level: 0.35 + 0.65 * (1 - left / NEAR) }));
    },
  };
}
