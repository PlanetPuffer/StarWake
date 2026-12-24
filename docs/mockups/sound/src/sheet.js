// The mix sheet: how loud each sound is, in one place, so one too loud is one number. A pair is level 1 and level 5. Set
// by measuring (tests/tools/soundcheck.mjs) against the loudness the spec's table gives it; ears come after.

import { BEAM_CARBINE, levelOf as game } from '../../../../src/audio/sheet.js';

/** A number of the game's own, level 1 and level 5 where it has both. */
const both = (name) => { const [l1, l5] = [game(name, 0), game(name, 1)]; return l1 === l5 ? l1 : [l1, l5]; };
/** The page's rows that are the game's sounds, by the sound each is. */
const GAMES = {
  'pulse-bolt': 'blaster', scatter: 'scatter', rail: 'rail', needlegun: 'needle', arccaster: 'arc', ricochet: 'ricochetFire', massdriver: 'massdriver',
  acidsprayer: 'spray', seeker: 'seeker', penetrator: 'penetrator', swarm: 'swarm', lance: 'beam', flak: 'flak', mines: 'mineDrop', emp: 'emp',
  siegemortar: 'mortar', sporepod: 'pod', turret: 'turretShot', 'refused-fit': 'refused', 'buy-fit': 'buy', 'fit-fit': 'fit', 'ship-fit': 'shipBought', 'rank-fit': 'rankUp', 'order-fit': 'order', 'mend-fit': 'mend', 'arm-fit': 'arm', 'warn-tell': 'tell', 'warn-inbound': 'inbound', 'warn-stand': 'stand',
  'silent-broadside': 'broadside', 'silent-shells': 'broadsideHit', 'silent-section': 'section', 'silent-lost': 'lost', 'silent-gust': 'gustTell', 'silent-ground': 'groundTell', blast: 'explosion', killed: 'killed',
  'power-drone': 'droneLaunch',
  ...Object.fromEntries(['cloak', 'uncloak', 'repair', 'overdrive', 'flares', 'nova', 'refract', 'arcburst', 'phaseblink', 'beamsurge', 'aegisbubble', 'needles', 'barrier',
    'tractorclamp', 'armoursurge', 'mortarstrike', 'ramprow', 'talons', 'siegelock', 'launchrider', 'wakewreck', 'callshoal', 'regrow', 'acidspit', 'shed'].map((id) => [`power-${id}`, id])),
};
/** The rows the game asks for with arguments. */
const ASKED = {
  'foe-energy': ['foe', 'energy'], 'foe-kinetic': ['foe', 'kinetic'], 'foe-explosive': ['foe', 'explosive'], 'foe-acid': ['foe', 'acid'],
  'level-fit-2': ['levelUp', 2], 'level-fit-3': ['levelUp', 3], 'level-fit-4': ['levelUp', 4], 'level-fit-5': ['levelUp', 5],
  'in-small': ['arrival', 'small'], 'in-ally': ['arrival', 'ally'], 'in-elite': ['arrival', 'elite'], 'in-boss': ['arrival', 'boss'], 'in-capital': ['arrival', 'capital'],
  'out-small': ['departure', 'ship'], 'out-capital': ['departure', 'capital'], jump: ['jumpIn'],
  'hit-shield': ['hit', 'shield'], 'hit-hull': ['hit', 'light'], 'hit-flesh': ['hit', 'creature'], 'hit-strong': ['hit', 'light', 'strong'],
  'hit-weak': ['hit', 'light', 'weak'], 'hit-sealed': ['hit', 'light', 'sealed'], 'hit-you': ['hitYou', true], 'hit-yourHull': ['hitYou', false],
};

export const SHEET = Object.freeze({
  ...Object.fromEntries(Object.entries(GAMES).map(([row, name]) => [row, both(name)])),
  ...Object.fromEntries(Object.entries(ASKED).map(([row, asked]) => [row, game(...asked)])),
  beamcarbine: BEAM_CARBINE,
  // the page's own: what the game does not sound, and the takes it did not choose
  'pulse-crack': [1.06, 0.69], 'pulse-thrum': [0.709, 0.523],
  'buy-chord': 0.997, 'refused-chord': 1.13,
  'fit-chord': 1.03, 'level-chord': 1.19, 'ship-chord': 0.767,
  'rank-chord': 1.07, 'order-chord': 1.39,
  'mend-chord': 1.25, 'arm-chord': 2.07, 'warn-lock': 1.09, 'warn-missile': 1.78,
});
/** How loud sound `id` plays at `x`, 0 (level 1) to 1 (level 5). */
export const levelOf = (id, x = 0) => {
  const l = SHEET[id] ?? 1;
  return Array.isArray(l) ? l[0] + (l[1] - l[0]) * x : l;
};
