// The game's sounds played through its own mix (src/audio/mix.js) as src/audio/audio.js plays them: one fight, two sets of sounds.
// `old` is every sound's plain maker. `new` is the baked ones through the game's own voices (src/audio/baked/voice.js): those the game
// has (users.js) and, unless `game`, the prototypes (sounds.js) for the ones it does not have yet.
import { createKit } from '../../../src/audio/kit.js';
import { createMix } from '../../../src/audio/mix.js';
import { BAKED_SHEET, at, levelOf } from '../../../src/audio/sheet.js';
import { SOUNDS } from '../../../src/audio/sounds.js';
import { bake } from '../../../src/audio/baked/bake.js';
import { RATE, TAIL_RATE } from '../../../src/audio/baked/rates.js';
import { RECIPES } from '../../../src/audio/baked/recipes.js';
import { USERS } from '../../../src/audio/baked/users.js';
import { createVoices } from '../../../src/audio/baked/voice.js';
import { HEAVY_OF, PAIRS } from './items.js';
import { HEAVY } from './sounds.js';

const baked = new Map();
export const heavy = (name, recipes = HEAVY) => {
  if (!baked.has(recipes)) baked.set(recipes, new Map());
  const of = baked.get(recipes);
  return of.get(name) ?? of.set(name, bake(name, 1, recipes)).get(name);
};

/** `{ call(t, name, place) }` on `ctx`: `which` is `old` or `new`; `gains` a prototype's own level; `mute` buses not heard (they still turn the rest down). */
export function createPlayer(ctx, which, { game = false, gains = {}, mute = [], instead = {}, rnd = Math.random } = {}) {
  const mix = createMix(ctx, ctx.destination), kit = createKit(ctx, rnd), voices = createVoices(ctx, mix, null, rnd), buffers = new Map(), last = {};
  for (const bus of mute) mix.bus(bus).gain.value = 0;
  const buffer = (ears, rate) => { const b = ctx.createBuffer(ears.length, ears[0].length, rate); ears.forEach((x, i) => b.copyToChannel(x, i)); return b; };
  const ready = (recipe, recipes) => {
    const key = `${recipe} ${recipes === RECIPES}`;
    if (!buffers.has(key)) { const { takes, tail } = heavy(recipe, recipes); buffers.set(key, { recipe, takes: takes.map((x) => buffer([x], RATE)), tail: buffer(tail, TAIL_RATE), rapid: recipes[recipe].rapid }); }
    return buffers.get(key);
  };
  return {
    call(t, name, arg) {
      const was = PAIRS[name], place = was ? arg : undefined, id = was?.[0] ?? name, [a, b] = was ? was.slice(1) : [arg];
      const recipe = SOUNDS[id], proto = !game && was && HEAVY[HEAVY_OF[name] ?? name];
      const swap = instead[id]; // another design in the place of the game's own: its user, its recipes and its level (`[l1, l5]` or one)
      const voice = which === 'old' ? null : swap ? { ...swap.user, ...ready(swap.user.recipe, swap.book) } : USERS[id] ? { ...USERS[id], ...ready(USERS[id].recipe, RECIPES) } : proto ? { rate: 1, sink: 0, run: null, ...ready(HEAVY_OF[name] ?? name, HEAVY) } : null;
      const apart = typeof recipe.gap === 'function' ? recipe.gap(a) : recipe.gap ?? 0;
      if (t - last[id] < apart) return;
      const bus = recipe.bus === 'yours' && place?.theirs ? 'guns' : recipe.bus, long = typeof recipe.dur === 'function' ? recipe.dur(a, b) : recipe.dur;
      const x = a ?? 0, rate = voice ? voices.rate(voice, x) : 1, dur = voice ? voices.long(voice, rate, x) : long;
      const level = swap ? at(swap.level, x) : voice ? (USERS[id] ? at(BAKED_SHEET[id], x) : gains[name] ?? 1) : levelOf(id, a, b);
      const duck = typeof recipe.duck === 'function' ? recipe.duck(a, b) : recipe.duck ? { kind: recipe.duck, wait: 0, hold: recipe.hold ?? long } : null;
      const out = mix.open(bus, t, dur, { near: place?.near, side: place?.side, level, sure: duck !== null || (typeof recipe.sure === 'function' ? recipe.sure(a) : Boolean(recipe.sure)) });
      if (!out) return;
      last[id] = t;
      if (duck) mix.duck(duck.kind, t + duck.wait, duck.hold);
      if (voice) voices.play(voice, t, rate, x, out, bus, level, place);
      else recipe.play(kit, t, out, a, b);
    },
  };
}
