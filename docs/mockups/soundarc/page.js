// What film.mjs asks of its page: the electric guns as the game has them (`way` null) or in one way, off line through the game's mix.
import { render, text } from '../soundweight/page.js';
import { FIGHT, FIGHT_LONG } from './items.js';
import { LEVELS } from './levels.js';
import { WAYS } from './ways.js';

/** What the player puts in the place of the game's own three: each one's user, its recipe's book and its level. */
const instead = (way, levels = LEVELS[way]) => (way ? Object.fromEntries(Object.entries(WAYS[way].users).map(([id, user]) => [id, { user, book: WAYS[way].recipes, level: levels?.[id] ?? 1 }])) : {});
const ask = async (events, seconds, way, levels) => { const { ears } = await render(events, seconds, 'new', { game: true, instead: instead(way, levels) }); return { pcm: text(ears) }; };
globalThis.soundarc = {
  /** `id` alone, fired at each of `times`, `[seconds, the weapon's level 0 to 1]`. */
  sample: (id, times, way, levels) => ask(times.map(([t, x]) => [t, id, x]), Math.max(...times.map(([t]) => t)) + 3.5, way, levels),
  fight: (way) => ask(FIGHT, FIGHT_LONG, way),
};
