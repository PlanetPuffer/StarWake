// The heavy sounds played through the game's own mix (src/audio/mix.js) beside the game's own: one fight, two sets of sounds.
import { createKit } from '../../../src/audio/kit.js';
import { createMix } from '../../../src/audio/mix.js';
import { levelOf } from '../../../src/audio/sheet.js';
import { SOUNDS } from '../../../src/audio/sounds.js';
import { bake, TAIL_RATE } from './bake.js';
import { RATE } from './dsp.js';
import * as items from './items.js';
import { HEAVY } from './sounds.js';

const { GIVES_WAY = false, HEAVY_OF, NONE = {}, PAIRS } = items, baked = new Map();
export const heavy = (name) => baked.get(name) ?? baked.set(name, bake(name)).get(name);

/** `{ call(name, ...) }` on `ctx`: `which` is `old` or `new`; `gains` a heavy sound's own level; `mute` buses not heard (they still turn the rest down); `aim`: what a sound new to the game is to be as loud as. */
export function createPlayer(ctx, which, { gains = {}, mute = [], rnd = Math.random, aim = false } = {}) {
  const mix = createMix(ctx, ctx.destination), kit = createKit(ctx, rnd), buffers = new Map(), turn = {}, tails = {};
  let warned = -1; // when a warning last began
  for (const bus of mute) mix.bus(bus).gain.value = 0;
  const buffer = (ears, rate) => { const b = ctx.createBuffer(ears.length, ears[0].length, rate); ears.forEach((x, i) => b.copyToChannel(x, i)); return b; };
  const ready = (name) => {
    if (!buffers.has(name)) { const { takes, tail } = heavy(name); buffers.set(name, { takes: takes.map((x) => buffer([x], RATE)), tail: buffer(tail, TAIL_RATE) }); }
    return buffers.get(name);
  };
  const start = (b, t, out, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; s.connect(out); s.start(t); };
  /** As audio.js `play`, for either kind. */
  function open(t, name, args, place, dur) {
    const recipe = SOUNDS[name], [a, b] = args, bus = recipe.bus === 'yours' && place?.theirs ? 'guns' : recipe.bus, long = typeof recipe.dur === 'function' ? recipe.dur(a, b) : recipe.dur;
    const duck = typeof recipe.duck === 'function' ? recipe.duck(a, b) : recipe.duck ? { kind: recipe.duck, wait: 0, hold: recipe.hold ?? long } : null;
    const sure = duck !== null || (typeof recipe.sure === 'function' ? recipe.sure(a) : Boolean(recipe.sure));
    const out = mix.open(bus, t, dur ?? long, { near: place?.near, side: place?.side, level: dur ? 1 : levelOf(name, a, b), sure });
    if (out && duck) mix.duck(duck.kind, t + duck.wait, duck.hold);
    return { out, bus, recipe };
  }
  return {
    call(t, name, arg) {
      const was = PAIRS[name], place = was ? arg : undefined, game = was?.[0] ?? name, args = was ? was.slice(1) : [arg];
      if (which === 'old' && name in NONE && !aim) return;
      if (which === 'old' || !was) { const { out, recipe } = open(t, game, args, place); if (out) recipe.play(kit, t, out, ...args); return; }
      const of = HEAVY_OF[name] ?? name, { takes, tail } = ready(of), near = place?.near ?? 1, gain = gains[name] ?? 1;
      let k = Math.floor(rnd() * takes.length);
      if (k === turn[of]) k = (k + 1) % takes.length; // never the same twice running
      turn[of] = k;
      const { out, bus } = open(t, game, args, place, takes[k].duration);
      if (!out) return;
      const gives = GIVES_WAY && bus !== 'warn', under = gives && t - warned < 0.3, way = ctx.createBiquadFilter(); // the three mends of the design's section 4
      if (bus === 'warn') warned = t;
      way.type = 'peaking';
      way.frequency.value = 1800;
      way.Q.value = 0.9;
      way.gain.value = gives ? -9 : 0;
      const dry = ctx.createGain(), wet = ctx.createGain(), dull = ctx.createBiquadFilter(), side = ctx.createStereoPanner();
      dry.gain.value = gain * (under && bus === 'yours' ? 0.7 : 1);
      dry.connect(way).connect(out);
      start(takes[k], t, dry, 1 + (rnd() * 2 - 1) * (takes.length > 1 ? 0.025 : 0));
      // Far off there is less of the blow and more of the place. A tail takes no voice of its bus; a rapid gun's is drawn back as the next begins.
      wet.gain.value = gain * near ** 0.6 * (under ? 0.5 : 1);
      dull.frequency.value = 1500 + 9000 * near;
      side.pan.value = (place?.side ?? 0) * 0.4;
      wet.connect(dull).connect(side).connect(mix.bus(bus));
      if (HEAVY[of].rapid) { const key = `${of} ${Math.sign(place?.side ?? 0)}`; tails[key]?.gain.setTargetAtTime(0, t, 0.035); tails[key] = wet; }
      start(tail, t, wet);
    },
  };
}
