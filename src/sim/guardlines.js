// What Amos Hale says when he comes to help you (docs/superpowers/specs/2026-12-27-old-guard-design.md, section 5): in the comms, under his own
// name. Each line's place in the list is what is saved of it once said (voyage.js `amos`), so that none comes back until all of its kind have.

const of = (when, ...texts) => texts.map((text) => Object.freeze({ when, text }));

/** Every line and when it may be said: `arrives`, `beside` (one a visit at the most: `kill` after one of his, `star` after a shot his star took), `leaves`, `driven` off. */
export const GUARD_LINES = Object.freeze([
  ...of('arrives',
    "Coming in. Stay on your line, I'll find you.",
    "My orders were let nobody past. I'll use them here.",
    "You came out for me once. I'm returning it.",
    "You didn't call. I came anyway.",
    'My watch now. Catch your breath.',
    'You there. Leave that pilot alone and look at me.',
    "I couldn't stop you. I can stop these.",
    "I can't stay long. Make use of me.",
    "She's an old ship. She still holds.",
    "No relief ever came for me. Here's yours.",
    "One gun. One shield. It's enough.",
    "Long gun's ready. Keep them in front of me.",
    "Flares ready. Their missiles won't reach you.",
    "Too many on you. I'll take my share.",
    "I heard guns. I don't sit through that.",
    "Hull's bad. I've seen worse come home.",
    "Sorry I'm late. Long way from the post.",
    'Get behind me, pilot. This is what the shield is for.'),
  ...of('beside', 'Still here. Still holding.', "Shoot what you like. I'll watch your back."),
  ...of('kill', "That one won't trouble you again."),
  ...of('star', 'That one hit the shield. No harm done.'),
  ...of('leaves', "That's quiet enough. I'll be at my post.", 'You can manage from here.', "Get that hull seen to. That's an order.", "Gun's dry. You're still here. Good."),
  ...of('driven', "I'm hit badly. I have to fall back.", "I can't hold this one. Sorry, pilot."),
]);

/** The lines, by their places, of whatever was saved: each once. */
export const cleanSaid = (said) => (Array.isArray(said) ? [...new Set(said)].filter((i) => Number.isInteger(i) && i >= 0 && i < GUARD_LINES.length) : []);

/** The place of a line for `when` not in `said` (its places, changed here: the one drawn is added, and once every one for `when` is in it they are all let out first), picked by `rng`. */
export function drawLine(said, when, rng) {
  const all = GUARD_LINES.flatMap((l, i) => (l.when === when ? [i] : []));
  if (all.every((i) => said.has(i))) for (const i of all) said.delete(i);
  const i = rng.pick(all.filter((x) => !said.has(x)));
  said.add(i);
  return i;
}
