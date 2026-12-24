// The mix sheet: how loud each sound is, in one place, so one too loud is one number. A pair is level 1 and level 5. Set
// by measuring (tests/tools/soundcheck.mjs) against the loudness the spec's table gives it; ears come after.

export const SHEET = Object.freeze({
  'pulse-bolt': [0.656, 0.634], 'pulse-crack': [1.06, 0.69], 'pulse-thrum': [0.709, 0.523], scatter: [0.938, 0.884],
  rail: [0.814, 0.759], needlegun: [1.16, 1.01], arccaster: [1.65, 0.929], ricochet: [1.15, 0.885],
  beamcarbine: [0.498, 0.456], massdriver: [0.865, 0.76], acidsprayer: [1.56, 0.949], seeker: [1.02, 0.831],
  penetrator: [1.05, 0.985], swarm: [1.29, 0.938], lance: [0.737, 0.857], flak: [0.926, 0.857], mines: [1.15, 1.06],
  emp: [0.655, 0.767], siegemortar: [0.643, 0.776], sporepod: [1.21, 0.991], turret: 0.721, 'in-small': 0.415,
  'in-ally': 0.416, 'in-elite': 0.491, 'in-boss': 0.661, 'in-capital': 1.05, 'out-small': 0.37, 'out-capital': 0.727,
  jump: 0.619, 'buy-fit': 1.17, 'buy-chord': 0.997, 'refused-fit': 1.34, 'refused-chord': 1.13, 'fit-fit': 0.971,
  'fit-chord': 1.03, 'level-fit': 0.428, 'level-chord': 1.19, 'ship-fit': 0.52, 'ship-chord': 0.767,
  'rank-fit': 0.604, 'rank-chord': 1.07, 'order-fit': 0.916, 'order-chord': 1.39, 'mend-fit': 1.14,
  'mend-chord': 1.25, 'arm-fit': 1.42, 'arm-chord': 2.07, 'hit-shield': 1.22, 'hit-hull': 1.37, 'hit-flesh': 1.07,
  'hit-strong': 1.11, 'hit-weak': 1.42, 'hit-sealed': 0.713, 'hit-you': 1.15, 'hit-yourHull': 0.855,
  'foe-energy': 1.49, 'foe-kinetic': 1.5, 'foe-explosive': 0.827, 'foe-acid': 1.13, 'warn-lock': 1.09,
  'warn-tell': 0.685, 'warn-inbound': 0.847, 'warn-stand': 0.959, 'power-cloak': 0.545, 'power-uncloak': 0.732,
  'power-repair': 0.444, 'power-overdrive': 0.679, 'power-drone': 1.79, 'power-flares': 1.16, 'power-nova': 0.685,
  'power-refract': 1.05, 'power-arcburst': 0.855, 'power-phaseblink': 0.873, 'power-beamsurge': 1.16,
  'power-aegisbubble': 0.596, 'power-needles': 1.17, 'power-barrier': 0.639, 'power-tractorclamp': 0.981,
  'power-armoursurge': 0.991, 'power-mortarstrike': 1.11, 'power-ramprow': 0.782, 'power-talons': 1.17,
  'power-siegelock': 1.11, 'power-launchrider': 1.45, 'power-wakewreck': 0.7, 'power-callshoal': 2.03,
  'power-regrow': 0.607, 'power-acidspit': 0.937, 'power-shed': 0.853, 'warn-missile': 1.78,
  'silent-broadside': 1.47, 'silent-shells': 1.42, 'silent-section': 0.833, 'silent-lost': 0.741,
  'silent-gust': 0.938, 'silent-ground': 0.452,
  blast: 1, killed: 1,
});
/** How loud sound `id` plays at `x`, 0 (level 1) to 1 (level 5). */
export const levelOf = (id, x = 0) => {
  const l = SHEET[id] ?? 1;
  return Array.isArray(l) ? l[0] + (l[1] - l[0]) * x : l;
};
