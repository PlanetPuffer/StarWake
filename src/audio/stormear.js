// When a Storm Fort is heard (its sounds: storm.js): what it does by its events, and what is only near you (a dart in you, a
// ball of lightning coming, a live wall) frame by frame.
import { ARC, BOLT, PULSE, SPEAR, SURGE } from '../sim/stormfortfight.js';
import { CHAIN } from '../sim/stormchain.js';
import { GREAT, STRIKE, THUNDER } from '../sim/stormcloud.js';
import { currentAt } from '../sim/stormwall.js';

const NEAREST = 300, SLOW = 0.6, QUICK = 0.14; // a ball this near you is heard, a spit of it this often there and as it reaches you
const BUZZES = 1, WITHIN = 420;               // a live wall within this of you: its buzz begun again so often
const YOURS = Object.freeze({ least: 0.3 });  // how loud, at the least, a warning of something meant for you is

/**
 * `heard` is createHearing's. `told(ev, phase)`: a 'storm' event heard, the fort in that phase; `listen(sim)`, every frame: what is near you of a Storm
 * Fort's.
 */
export function createStormEar(audio, heard) {
  let next = 0, buzz = 0; // when a ball, and a wall, may next be heard
  const shocks = new WeakMap(); // how many of each dart in you have been
  const warned = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const still = (kind, phase) => kind.grow + kind.hold[phase - 1]; // from its gas being laid to the strike
  const HEARD = {
    gas: (ev, phase) => audio.gasLaid(still(BOLT, phase), warned(ev)),
    arcs: (ev, phase) => audio.gasLaid(still(ARC, phase), warned(ev)),
    feel: (ev, phase) => audio.gasFeels(still(CHAIN, phase), warned(ev)),
    chain: (ev) => audio.chainRuns(heard(ev.to)),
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
    vent: (ev) => audio.gasVents(warned(ev)),
    vein: (ev) => audio.gasLaid(STRIKE.tell[1], warned(ev)),
    strike: (ev) => audio.thunderClaps(heard(ev.pos)),
    gather: (ev) => audio.stormGathers(GREAT.grow + GREAT.hold, warned(ev)),
    great: (ev) => audio.greatStrike(warned(ev)),
    spent: (ev) => audio.fortSpent(warned(ev)),
    wakes: (ev) => audio.fortWakes(THUNDER.wakes, warned(ev)),
    burst: (ev) => audio.bubbleBursts(warned(ev)),
  };
  return {
    told: (ev, phase) => { HEARD[ev.what]?.(ev, phase); },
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
