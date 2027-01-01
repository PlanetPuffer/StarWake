// Which of the game's sounds play a baked recipe (recipes.js), and how: `rate` of its pitch and speed, `sink` the share of that a
// weapon at level 5 loses (a strong gun is a heavier one). How loud each is is in sheet.js `BAKED_SHEET`. What is many shots, or a
// long burst, is a `run` of takes: how many at level 1 and 5, `gap` seconds apart, each `fall` as loud as the last and, with `hold`, let go after so long.
const use = (recipe, rate = 1, sink = 0, run = null) => ({ recipe, rate, sink, run });

/** The recipes baked for everyone, in this order; the others when first asked for. */
export const ORDER = Object.freeze(['pulse', 'scatter', 'rail', 'needle', 'launch']);

export const USERS = Object.freeze({
  blaster: use('pulse', 1, 0.08),
  turretShot: use('pulse', 0.72),
  twinShot: use('pulse', 0.84),
  scatter: use('scatter', 1, 0.08),
  rail: use('rail', 1, 0.08),
  needle: use('needle', 1, 0.08),
  spray: use('needle', 0.8, 0.08),
  seeker: use('launch', 1, 0.08),
  penetrator: use('launch', 0.8, 0.08),
  swarm: use('launch', 1.25, 0.08, { n: [6, 12], gap: 0.05, fall: 1, hold: 0.2 }),
  pod: use('launch', 1.1, 0.08),
  massdriver: use('cannon', 1, 0.08),
  ricochetFire: use('cannon', 1.22, 0.08),
  flak: use('cannon', 0.86, 0.08),
  stolenShot: use('cannon', 1.12, 0.2), // its heavy one the lower
  mortar: use('mortar', 1, 0.08),
  mortarstrike: use('mortar', 0.85),
  beam: use('lance', 1, 0.08),
  beamsurge: use('lance', 0.85),
  arc: use('arc', 1, 0.08),
  arcburst: use('arc', 0.72, 0, { n: [3, 3], gap: 0.13, fall: 0.85 }),
  emp: use('arc', 0.8, 0.08, { n: [5, 7], gap: 0.2, fall: 0.82 }),
  acidspit: use('wet', 0.85),
  tendril: use('wet', 1.1),
});
