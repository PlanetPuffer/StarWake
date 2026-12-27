// Whether each of an Organ's warned blows leaves a way out with no boost, alone and two and three at a time, for a change to how fast its
// sound flies, when a satellite takes its spot or how near together two may fall (tests/organways.js; its limits: tests/organways.test.js).
//
//   node tests/tools/organways.mjs [--ships wayfarer,mattock,interceptor] [--only chord,lone,both,shell]
//
// Each figure: of 63 starts (seven headings, three speeds, flying straight or turning), those with a way out, a ship at a time. Two seconds to a minute a row.
import { Vector3 } from 'three';
import { LONE, SOUND } from '../../src/sim/organfight.js';
import { SPEED } from '../../src/sim/organfront.js';
import { DOCKED, LOOSE, wayOuts } from '../organways.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const opts = {};
for (let i = 2; i < process.argv.length; i += 2) opts[process.argv[i].slice(2)] = process.argv[i + 1];
const ships = (opts.ships ?? 'wayfarer,mattock,interceptor').split(','), only = (opts.only ?? 'chord,lone,both,shell').split(',');
const mouth = () => new Vector3(), row = (what, far, blows) => console.log(`${what.padEnd(46)} ${String(far).padStart(4)} off: ${ships.map((s) => wayOuts(s, far, blows).out).join(' / ')}`);
/** The great horns' sound from `far` that is there a second and its flight on. */
const great = (sats = []) => ({ what: 'chord', at: SOUND.tell, from: mouth(), sats });
/** A satellite's sound from `from` due at a ship `far` before the mouth `gap` seconds after the great one's. */
const loose = (from, far, gap) => ({ what: 'lone', from, at: SOUND.tell + far / SPEED + gap - from.distanceTo(new Vector3(0, 0, -far)) / LONE.speed });
if (only.includes('chord')) for (const far of [250, 300, 450, 600]) { row('a chord', far, () => [great(DOCKED)]); row('the great horns alone', far, () => [great()]); }
if (only.includes('lone')) for (const far of [LONE.near, 150, 199, 201, 250, 300, 450]) row('a loose satellite', far, () => [{ what: 'lone', at: SOUND.tell, from: mouth() }]);
if (only.includes('both')) for (const far of [250, 350, 500]) for (const gap of [-SOUND.apart, SOUND.apart, 1.2]) LOOSE.forEach((from, i) => {
  const b = loose(from, far, gap);
  if (b.at >= 0.5) row(`the great horns, and satellite ${i + 1} ${gap} s after`, far, () => [great(), b]);
});
if (only.includes('shell')) for (const far of [250, 350]) for (const gap of [-0.3, 0, 0.3]) for (const side of [-180, 180]) {
  const gun = new Vector3(side, 60, -far), shell = { what: 'shell', from: gun, at: SOUND.tell + far / SPEED + gap - 190 / 150 };
  row(`the great horns, and a shell ${gap} s after`, far, () => [great(), shell]);
  row(`the great horns, satellite 2 and a shell ${gap} s after`, far, () => [great(), loose(LOOSE[1], far, SOUND.apart), shell]);
}
