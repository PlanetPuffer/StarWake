// The mix sheet: how loud each sound is (sounds.js), in one place, so one too loud is one number. A pair is level 1 and
// level 5; a function takes the sound's own arguments. Set by measuring (tests/tools/soundcheck.mjs); ears come after.
/** A hit's by what it lands on and its matchup: a strong one has its ring on top, so what is under it is a little less. */
const hit = (surface, effect) => {
  if (effect === 'weak') return 1.42;
  if (effect === 'sealed') return 0.713;
  const base = surface === 'shield' ? 1.22 : surface === 'creature' ? 1.07 : 1.37;
  return effect === 'strong' ? base * 0.81 : base;
};
/** By the level reached: the two low knocks under it meet differently in each, and so want their own. */
const LEVEL_UP = { 2: 0.727, 3: 0.52, 4: 0.47, 5: 0.413 };
/** Set for where they are heard: a wave comes in some 500 off (arrivals.js FAR), a boss or a capital at full. */
const IN = { small: 0.66, pack: 0.66, ally: 0.67, elite: 0.79, boss: 0.661, capital: 1.05 };
const OUT = { ship: 0.435, capital: 0.727 };
export const JUMP = 0.619; // your own jump's sounds, and its tunnel's
const FOE = { energy: 1.49, kinetic: 1.5, explosive: 0.827, acid: 1.13 };
export const SHEET = Object.freeze({
  blaster: [0.656, 0.634],
  turretShot: 0.721,
  stolenShot: (heavy) => (heavy ? 0.5 : 0.9),
  scatter: [0.938, 0.884],
  rail: [0.814, 0.759],
  needle: [1.16, 1.01],
  arc: [1.65, 0.929],
  arcLeap: 0.9,
  ricochetFire: [1.15, 0.885],
  ricochet: 1,
  massdriver: [0.865, 0.76],
  spray: [1.56, 0.949],
  seeker: [1.02, 0.831],
  penetrator: [1.05, 0.985],
  swarm: [1.29, 0.938],
  overcharged: 1,
  beam: [0.737, 0.857],
  flak: [0.926, 0.857],
  mineDrop: [1.15, 1.06],
  mineArm: 1.15,
  emp: [0.655, 0.767],
  mortar: [0.643, 0.776],
  pod: [1.21, 0.991],
  closeCall: 1.6,
  boost: 1,
  cloak: 0.545,
  uncloak: 0.732,
  wingsFold: 1.9,
  wingsOpen: 1.5,
  wingsLock: 0.6,
  repair: 0.444,
  overdrive: 0.679,
  droneLaunch: 1.79,
  flares: 1.16,
  nova: 0.685,
  refract: 1.05,
  arcburst: 0.855,
  phaseblink: 0.873,
  beamsurge: 1.16,
  aegisbubble: 0.596,
  needles: 1.17,
  barrier: 0.639,
  tractorclamp: 0.981,
  armoursurge: 0.991,
  mortarstrike: 1.11,
  ramprow: 0.782,
  talons: 1.17,
  siegelock: 1.11,
  launchrider: 1.45,
  wakewreck: 0.7,
  callshoal: 2.03,
  regrow: 0.607,
  acidspit: 0.937,
  shed: 0.853,
  tendril: 0.7,
  tendrilCreak: 0.7,
  gunGrown: 0.8,
  gunEaten: 0.8,
  foe: (kind) => FOE[kind],
  hit,
  hitYou: (shield) => (shield ? 1.15 : 0.855),
  breach: (link) => (link > 0 ? 3 : 1), // each ship it chains to: heard over the hit it starts from
  explosion: 1,
  killed: 1,
  sacBurst: 0.85,
  spores: 1.1,
  bossSeal: 1,
  lockTick: 1,
  lockTone: 1,
  tell: 0.685,
  inbound: 0.847,
  stand: 0.959,
  snared: 1,
  lockWarn: 1,
  missileWarn: 1,
  paint: 1,
  shieldDown: 1.15,
  shellWarn: 1,
  sacTell: 1,
  lungeTell: 1.1,
  siren: 1.2,
  hail: 1.1,
  recording: 1,
  gateChime: 1.15,
  dropship: 0.8,
  arrival: (kind) => IN[kind],
  departure: (kind) => OUT[kind],
  jumpIn: JUMP,
  jumpOut: JUMP,
  dropOut: JUMP,
  snareTear: 1,
  heatRoar: 1.1,
  broadside: 1.47,
  broadsideHit: 1.42,
  section: 0.833,
  capitalBreaks: 1,
  lost: 0.741,
  doorsOpen: 1.6,
  frameBlows: 1,
  torpedoRun: 1.3,
  doorsJam: 1,
  arsenalEnds: 1,
  gustTell: 0.938,
  groundTell: 0.452,
  hullGroan: 0.8,
  refused: 1.34,
  buy: 1.17,
  fit: 0.971,
  levelUp: (level) => LEVEL_UP[level],
  shipBought: 0.52,
  rankUp: 0.604,
  order: 0.916,
  mend: 1.14,
  arm: 1.42,
  pickup: 1,
});
/** The held sounds that change with a weapon's level: the beam carbine's hum (the lance's charge is at the lance's). */
export const BEAM_CARBINE = Object.freeze([0.498, 0.456]);
/** A number, or a pair's at level `x` (0 to 1). */
export const at = (entry, x = 0) => (Array.isArray(entry) ? entry[0] + (entry[1] - entry[0]) * x : entry);
/** How loud sound `name` plays, asked with `a` and `b`, its own first arguments. */
export const levelOf = (name, a, b) => (typeof SHEET[name] === 'function' ? SHEET[name](a, b) : at(SHEET[name], a));
/** The held sounds' level (the engine and its like) into the mix's bus of yours. */
export const HELD = 1.1;
/** Each layer of the band's own loudness (band.js), under what its scene asks of it (score.js); and your heart's, heard over it. */
export const BAND = Object.freeze({ drone: 0.5, pad: 1, choir: 1, brass: 1, tune: 1, strings: 1, arp: 1, bass: 1.5, kick: 0.8, hat: 1, taiko: 0.5, tick: 1, heart: 0.6 });
export const HEART = 1;
