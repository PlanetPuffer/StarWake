// When a Storm Fort is heard (its sounds: storm.js): what it does by its events, and what is only near you (a dart in you, a
// ball of lightning coming, a live wall) frame by frame.
import { ARC, BOLT, PULSE, SPEAR, SURGE } from '../sim/stormfortfight.js';
import { currentAt } from '../sim/stormwall.js';

const NEAREST = 300, SLOW = 0.6, QUICK = 0.14; // a ball this near you is heard, a spit of it this often there and as it reaches you
const BUZZES = 1, WITHIN = 420;               // a live wall within this of you: its buzz begun again so often
const YOURS = Object.freeze({ least: 0.3 });  // how loud, at the least, a warning of something meant for you is

/**
 * `heard` is createHearing's. `told(ev)`: a 'storm' event heard; `listen(sim)`, every frame: what is near you of a Storm
 * Fort's.
 */
export function createStormEar(audio, heard) {
  let next = 0, buzz = 0; // when a ball, and a wall, may next be heard
  const shocks = new WeakMap(); // how many of each dart in you have been
  const warned = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const HEARD = {
    gas: (ev) => audio.gasLaid(BOLT.grow + BOLT.hold.at(-1), warned(ev)),
    arcs: (ev) => audio.gasLaid(ARC.grow + ARC.hold.at(-1), warned(ev)),
    bolt: (ev) => audio.boltStrikes(false, heard(ev.to)),
    arc: (ev) => audio.boltStrikes(true, heard(ev.to)),
    glint: (ev) => audio.gunGlints(warned(ev)),
    dart: (ev) => audio.dartFlies(heard(ev.pos)),
    speared: (ev) => audio.dartIn(heard(ev.pos)),
    snap: (ev) => audio.wireSnaps(heard(ev.pos)),
    balls: (ev) => audio.ballsOut(heard(ev.pos)),
    wall: (ev) => audio.rodsOut(warned(ev)),
    lit: (ev) => audio.wallLive(heard(ev.pos)),
    zap: (ev) => audio.zapped(heard(ev.pos)),
    rod: (ev) => audio.rodBreaks(heard(ev.pos)),
    spin: (ev) => audio.ringSpins(SURGE.spin, warned(ev)),
    surge: (ev) => audio.surgeGoes(warned(ev)),
    swell: (ev) => audio.furnaceSwells(PULSE.tell, heard(ev.pos)),
    pulse: (ev) => audio.pulseGoes(heard(ev.pos)),
    coil: (ev) => audio.coilFalls(heard(ev.pos)),
    burst: (ev) => audio.bubbleBursts(warned(ev)),
  };
  return {
    told: (ev) => { HEARD[ev.what]?.(ev); },
    listen(sim) {
      const fort = sim.boss?.role === 'stormfort' ? sim.boss : null, p = sim.player;
      if (!fort || !p.alive) return;
      const you = p.flight.position;
      for (const s of fort.ai.spears) {
        if (s.mode !== 'in' || s.who !== p) continue;
        const nth = Math.floor(s.t / SPEAR.beat + 1e-6);
        if (nth > (shocks.get(s) ?? 0)) audio.zapped(heard(you));
        shocks.set(s, nth);
      }
      if (sim.time >= next || next > sim.time + SLOW) {
        let ball = null, near = NEAREST;
        sim.ordnance.forEachActive((o) => {
          const d = o.ball ? o.pos.distanceTo(you) : Infinity;
          if (d < near) [ball, near] = [o, d];
        });
        if (ball) audio.ballCrackle(heard(ball.pos));
        next = sim.time + (ball ? QUICK + (SLOW - QUICK) * (near / NEAREST) : QUICK);
      }
      if (sim.time >= buzz || buzz > sim.time + BUZZES) {
        let at = null, near = WITHIN;
        for (const w of fort.ai.walls) {
          if (w.t >= w.end || currentAt(w.t) === 0) continue;
          for (let n = 0; n < Math.min(w.lost, w.places.length); n++) {
            const d = w.places[n].distanceTo(you);
            if (d < near) [at, near] = [w.places[n], d];
          }
        }
        if (at) audio.wallBuzz(heard(at));
        buzz = sim.time + (at ? BUZZES : QUICK);
      }
    },
  };
}
