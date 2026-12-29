// The film's sound, by the game's own audio, off line: the engine, the guns and what they hit, the music, the burner on the way down, the wind once there is air.
import { createAudio } from '../../../src/audio/audio.js';
import { DOWN, FOES, SECONDS, boosting, firing, foeAt, pilotAt } from './flight.js';

export async function hearFlight() {
  const audio = createAudio(window.AudioContext, { volume: { music: 0.85, effects: 1, off: false } }); let was = false;
  audio.setMusic(7, 'ringed'); audio.setScene({ scene: 'sector', stage: 1 }); audio.resume(); // built before it is rendered
  const at = (f, t) => { const d = foeAt(f, t).distanceTo(pilotAt(t)); return { level: Math.min(1, 60 / Math.max(30, d)), near: Math.min(1, 80 / Math.max(40, d)), side: Math.max(-0.7, Math.min(0.7, f.off[0] / 25)) }; };
  const step = (n) => {
    const t = n / 60, v = Math.min(260, pilotAt(t + 0.02).sub(pilotAt(t - 0.02)).length() / 0.04), on = boosting(t), air = t < DOWN ? 0 : Math.min(1, (t - DOWN) / 0.6);
    if (on && !was) audio.boost(true); was = on;
    if (n === Math.round(8.4 * 60)) audio.setScene({ scene: 'sector', stage: 2 });
    if (firing(t) && n % 9 === 0) audio.blaster(0);
    for (const f of FOES) { if (f.shot && n === Math.round(f.shot * 60)) audio.explosion(2, at(f, t)); if (f.fires && n % 14 === 0 && t > f.fires && t < (f.shot ?? f.to) - 0.8) audio.foe('energy', at(f, t)); }
    audio.setEngine(Math.min(1, v / 200), on); audio.setWind(air * Math.min(0.55, 0.12 + v / 420));
  };
  return window.__sound.render(SECONDS, step, 0);
}
