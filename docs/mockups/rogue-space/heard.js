// The film's sound, by the game's own audio, off line: its engine, wind, music, guns and blasts, in step with the flight.
import * as THREE from 'three';
import { createAudio } from '../../../src/audio/audio.js';
import { createHearing } from '../../../src/audio/hearing.js';
import { SECONDS, happenings, pilotAt } from './flight.js';

export async function hearFlight() {
  const audio = createAudio(window.AudioContext, { volume: { music: 0.8, effects: 1, off: false } }), eye = new THREE.PerspectiveCamera(), heard = createHearing(eye), todo = happenings(); let i = 0;
  audio.setMusic(7, 'wrecks'); audio.setScene({ scene: 'sector', stage: 1 }); audio.resume(); // built before it is rendered
  const step = (n) => {
    const t = n / 60, p = pilotAt(t), v = pilotAt(t + 0.05).sub(pilotAt(t - 0.05)).length() / 0.1, on = t > 17.6 && t < 19.4;
    eye.position.copy(p); eye.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, pilotAt(t + 0.4), new THREE.Vector3(0, 1, 0)));
    if (n === Math.round(19.8 * 60)) audio.setScene({ scene: 'sector', stage: 3 });
    if (n === Math.round(29.2 * 60)) audio.setScene({ scene: 'sector', stage: 1 });
    audio.setEngine(Math.min(1, v / 170), on); audio.setWind(Math.min(0.6, v / 330)); if (n === Math.round(17.6 * 60)) audio.boost(true);
    while (i < todo.length && todo[i][0] <= t) { const [, what, at, role] = todo[i++]; if (what === 'fire') audio.blaster(0); else if (what === 'theirs') audio.foe('kinetic', heard(at, { least: 0.08 })); else audio.explosion(role === 'gunboat' ? 6 : 3, heard(at, { least: 0.3 })); }
  };
  return window.__sound.render(SECONDS, step, 0);
}
