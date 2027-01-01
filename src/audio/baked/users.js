// Which of the game's sounds play a baked recipe (recipes.js), and how: `rate` of its pitch and speed, `sink` the share of that a
// weapon at level 5 loses (a strong gun is a heavier one). How loud each is is in sheet.js `BAKED_SHEET`.
const use = (recipe, rate = 1, sink = 0) => ({ recipe, rate, sink });

/** The recipes baked for everyone, in this order. */
export const ORDER = Object.freeze(['pulse']);

export const USERS = Object.freeze({
  blaster: use('pulse', 1, 0.08),
  turretShot: use('pulse', 0.72),
  twinShot: use('pulse', 0.84),
});
