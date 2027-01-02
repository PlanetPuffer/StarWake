// Runs in soundlibrary.mjs's page: each entry of the catalogue (soundcatalogue.js) rendered by the game's own sound
// (docs/mockups/sound/src/now.js over src/audio/audio.js) and handed back as a WAV.
import { createRender } from '../../docs/mockups/sound/src/render.js';
import { createNow } from '../../docs/mockups/sound/src/now.js';
import { createPacks } from '../../src/audio/packs.js';
import { createRng } from '../../src/core/rng.js';

/** `music`: the packs of recorded music, by file, in base64. */
export function install(entries, music) {
  const packs = createPacks(async (file) => new Response(Uint8Array.from(atob(music[file]), (c) => c.charCodeAt(0))));
  const unpacking = []; // what a render has to wait for, which the game does not
  const items = entries.map((e, i) => ({
    id: i,
    build: (h) => ({
      length: e.length, cues: e.cues.map(([at, method, ...args]) => [at, (t) => h.now(e.recorded).call(t, method, ...args)]),
      run: e.music && ((until) => { h.now(e.recorded).music(until); return Promise.allSettled(unpacking.splice(0)); }),
    }),
  }));
  const render = createRender(items, (ctx, destination) => {
    let now = null;
    const unpack = ctx.decodeAudioData.bind(ctx);
    ctx.decodeAudioData = (bytes) => { const piece = unpack(bytes); unpacking.push(piece); return piece; };
    return { now: (seed) => (now ??= createNow(ctx, destination, seed ? { packs, seed } : {})) }; // `seed`: of the calm pieces' order, for recorded music
  });
  const sounds = [];
  globalThis.soundLibrary = {
    async render(i) {
      const real = Math.random, rng = createRng(1).fork(`${entries[i].folder}/${entries[i].name}`); // by name, so the others stay as they are when one is added
      Math.random = () => rng.next(); // the same sound every run
      try {
        const { data, rate } = await render(i, 'now');
        const fade = Math.floor((entries[i].fade ?? 0) * rate);
        let peak = 0;
        for (const d of data) {
          for (let k = 0; k < fade; k++) d[d.length - 1 - k] *= k / fade; // a held sound is let go, not cut
          for (const v of d) peak = Math.max(peak, Math.abs(v));
        }
        sounds[i] = { data, rate };
        return { peak };
      } finally {
        Math.random = real;
      }
    },
    /** Sound `i` as a 16-bit stereo WAV, `gain` times as loud, in base64. */
    wav(i, gain) {
      const { data: [l, r], rate } = sounds[i], bytes = l.length * 4, view = new DataView(new ArrayBuffer(44 + bytes));
      const word = (at, s) => [...s].forEach((c, k) => view.setUint8(at + k, c.charCodeAt(0)));
      word(0, 'RIFF'); view.setUint32(4, 36 + bytes, true); word(8, 'WAVEfmt ');
      view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 2, true); view.setUint32(24, rate, true);
      view.setUint32(28, rate * 4, true); view.setUint16(32, 4, true); view.setUint16(34, 16, true); word(36, 'data'); view.setUint32(40, bytes, true);
      for (let k = 0; k < l.length; k++) for (const [c, d] of [l, r].entries()) view.setInt16(44 + k * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, d[k] * gain)) * 32767), true);
      let text = '';
      const all = new Uint8Array(view.buffer);
      for (let k = 0; k < all.length; k += 0x8000) text += String.fromCharCode(...all.subarray(k, k + 0x8000));
      return btoa(text);
    },
  };
}
