// The film's sound, by the game's own audio, off line: the engine, the music, the burner on the way down, the wind once there is air.
import { createAudio } from '../../../src/audio/audio.js';
import { DOWN, SECONDS, boosting, pilotAt } from './flight.js';

export async function hearFlight() {
  const audio = createAudio(window.AudioContext, { volume: { music: 0.85, effects: 1, off: false } }); let was = false;
  audio.setMusic(7, 'ringed'); audio.setScene({ scene: 'sector', stage: 1 }); audio.resume(); // built before it is rendered
  const step = (n) => {
    const t = n / 60, v = Math.min(260, pilotAt(t + 0.02).sub(pilotAt(t - 0.02)).length() / 0.04), on = boosting(t), air = t < DOWN ? 0 : Math.min(1, (t - DOWN) / 0.6);
    if (on && !was) audio.boost(true); was = on;
    if (n === Math.round((DOWN + 1) * 60)) audio.setScene({ scene: 'sector', stage: 2 });
    audio.setEngine(Math.min(1, v / 200), on); audio.setWind(air * Math.min(0.55, 0.12 + v / 420));
  };
  return window.__sound.render(SECONDS, step, 0);
}
