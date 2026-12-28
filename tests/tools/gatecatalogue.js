// The Gate's sounds under plain names, for soundcatalogue.js: every attack as you hear it, its sign and then what it does, in order of
// its stages; then what becomes of it.
import { changeOf } from '../../src/sim/gatebody.js';
import { THROWN } from '../../src/sim/gatebroken.js';
import { FIRE, lasts } from '../../src/sim/gateshapes.js';
import { STRAY } from '../../src/sim/gatestray.js';
import { BED, ENDS } from '../../src/audio/gate.js';

const right = { near: 0.8, side: 0.8, level: 1 }, left = { near: 0.8, side: -0.8, level: 1 };

/** The Gate's folder; `entry` is soundcatalogue.js's. */
export function gateSounds(entry) {
  const one = (name, when, seconds, cues) => entry('The Gate', name, when, seconds, cues);
  /** Attack of fire `kind`: `sign`, and `then` as its tell is up, each `[method, ...arguments]`. */
  const attack = (name, when, kind, sign, more, ...then) => one(name, when, FIRE[kind].warns + more, [[0, sign, FIRE[kind].warns], ...then.map((call) => [FIRE[kind].warns, ...call])]);
  const { wall, arms, lid, war, slot, rope, mill, geysers, lane, petals, whole } = FIRE;
  return [
    one('01 The wall', 'Stage 1: its whole face draws breath, and one wall of fire comes. The double note is the side that is open, here your right, and above you', wall.warns + 3, [[0, 'gateSignWall', wall.warns], ...[0.5, 1, 1.5, 2, 2.5, 3].map((at) => [at, 'gateOpenSide', 0.5, right]), [wall.warns, 'gateFire', 2.6, 0]]),
    one('02 The pinwheel', 'Stage 1: six arms of fire that turn. It is heard from the side they come from, here your left', arms.ends + 0.4, [[0, 'gateSignWheel', arms.warns, left], [arms.warns, 'gateFire', arms.ends - arms.warns, 0.25]]),
    attack('03 The lid', 'Stage 1: it comes flat over you, and fire falls all round', 'lid', 'gateSignLid', 4.6, ['gateFire', lid.falls + lid.closes, 0.45]),
    attack('04 The barrel, hollow', 'Stage 2: a pipe of fire with nothing in it', 'hollow', 'gateSignHollow', 3.2, ['gateFire', lasts('hollow') - FIRE.hollow.warns, 1]),
    attack('05 The barrel, filled', 'Stage 2: its whole throat fills with fire', 'filled', 'gateSignFilled', 2.8, ['gateFire', lasts('filled') - FIRE.filled.warns, 0]),
    one('06 The door', 'Stage 2: it comes over you, its face ablaze, and its door shuts', 6.4, [[0, 'gateSignDoor', FIRE.face.warns], [FIRE.face.warns, 'gateRush', 2.2, 0.8], [FIRE.face.warns + 1.9, 'gateShuts']]),
    attack('07 The old war', 'Stage 2: the three ships in it fire at each other, across you', 'war', 'gateSignWar', 4.6, ['gateBattery', war.ends - war.warns, 0]),
    attack('08 The slot', 'Stages 2 and 3: a floor of bursts and a ceiling, closing', 'slot', 'gateSignFuses', 3.8, ['gateBattery', slot.ends - slot.warns, 1]),
    attack('09 The cartwheel', 'Stage 3: the whole star rolls over you', 'wheel', 'gateSignStar', 4, ['gateRush', 2.4, 1]),
    attack('10 The rope', 'Stage 3: six beams, wrung tight', 'rope', 'gateSignRope', 3.2, ['gateWrings', rope.wrings]),
    one('11 The cuts', 'Stage 3: three slashes of its horns, each burning on where it passed', 6, [[0, 'gateSignBlade', FIRE.cut.warns], ...[0, 0.95, 1.9].map((at) => [FIRE.cut.warns + at, 'gateSlash'])]),
    one('12 Let go', 'Stage 4: a warship is thrown at you, firing; behind you she burns and breaks up', 10, [[0, 'gateSignThreads', FIRE.ship.warns], [FIRE.ship.warns, 'gateRush', 2, 0.7], [FIRE.ship.warns, 'gateBattery', 2.5, 0], [FIRE.ship.warns + 2.8, 'gateShipDies', THROWN.burns]]),
    one('13 The millstones', 'Stage 4: its two wheels part, one to each side of you, and clap together', 7.2, [[0, 'gateSignStones', mill.warns, 0, left], [0, 'gateSignStones', mill.warns, 1, right], [mill.warns, 'gateClaps', mill.shuts]]),
    attack('14 The geysers', 'Stage 4: fire stands up out of its plates, one pillar after another', 'geysers', 'gateSignKnocks', 4, ['gateSpouts', geysers.many, geysers.every]),
    one('15 Wreck to wreck', 'Stage 5: its bare heart leaps through you; the wreck it goes for answers, here on your right', 5, [[0, 'gateSignLeap', lane.warns], [0, 'gateWreckAnswers', lane.warns, right], [lane.warns, 'gateRush', 0.5, 0]]),
    attack('16 The flower', 'Stage 5: six petals of fire rise and curl over', 'petals', 'gateSignPetals', 4.2, ['gateFire', petals.ends - petals.warns, 0.8]),
    attack('17 Whole again', 'Stage 5, once: its dead ring comes home, is whole for a breath, and bursts', 'whole', 'gateSignWhole', 6.2, ['gateIsWhole', whole.shut - whole.warns, whole.bursts - whole.warns]),
    one('Its small guns', 'Four shots from each pair of them', 2.6, [[0, 'gateGun'], [0.8, 'gateGun'], [1.6, 'gateGun']]),
    one('A part shot off it', 'A horn, a bow or its guns', 4.4, [[0, 'gateTears'], [2.2, 'gateTears']]),
    one('A horn on its way home', 'What you shot off it lights its engine, and flies back', 1.6, [[0, 'gateStrayTurns', STRAY.lights]]),
    one('It wakes', 'Stage 1 to 2: its hoods slide back, its door opens', changeOf(1) + 0.5, [[0, 'gateWakes', changeOf(1)]]),
    one('It unfolds', 'Stage 2 to 3: six arms swing out', changeOf(2) + 0.5, [[0, 'gateUnfolds', changeOf(2)]]),
    one('It breaks', 'Stage 3 to 4: the ring breaks in six', changeOf(3) + 2.1, [[0, 'gateBreaks', changeOf(3)]]),
    one('Its heart bare', 'Stage 4 to 5: its ring lets go of it', changeOf(4) + 2.1, [[0, 'gateBares', changeOf(4)]]),
    one('Its dead ring', 'Stage 5: a plate of it gives, now and then, far off', 7.4, [[0, 'gateHusk'], [3.8, 'gateHusk']]),
    one('Its last stand', 'Its last quarter: it takes no more till it has been whole again', 3, [[0, 'gateLast']]),
    one('Its end', 'The killing blow; then it stands open, and is quiet', 12, [[0, 'gateDies'], [ENDS + 0.6, 'gateStands']]),
    one('Under it all', 'All through the fight, very low: each of its five stages, twelve seconds of each. Quieter than anything else here', 62, Array.from({ length: 15 }, (_, i) => [i * BED, 'gateBed', 1 + Math.floor(i / 3)])),
  ];
}
