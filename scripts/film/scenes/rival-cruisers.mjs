// A navy's cruiser at the head of the last wave of its own space, both of them in one film: the Hegemony's Bombard, then the Compact's Vigil.
//
//   npm run film -- rival-cruisers <out>
import * as bombard from './bombard-wave.mjs';
import * as vigil from './vigil-wave.mjs';

export function SCENES() {
  const b = bombard.SCENES(), g = vigil.SCENES();
  return {
    bombard: { ...b.comes, seconds: 5 }, lane: { ...b.lane, seconds: 6.5 }, spoil: { ...b.spoil, seconds: 7 }, 'bombard-mate': b.mate,
    vigil: { ...g.comes, seconds: 5 }, cover: { ...g.cover, seconds: 6 }, burn: g.burn, down: { ...g.down, seconds: 10 },
  };
}
