// The game's own sound rendered off line, in step with its frames: for a film (film.mjs `--sound`) and for tests/tools/soundrecord.mjs.
import { spawnSync } from 'node:child_process';

/** Samples a second of a recording. */
export const RECORDED = 44100;

/** Page code: the game's AudioContext is one rendered off line, and its music's timer is called by hand (`__sound.tick`). `__sound.ahead()` makes it before the game asks for one, to record from before its first click. `__sound.render(seconds, frame, gain)`
 * takes the game through them, `frame(n)` for each 60th of a second, in step with its sound: that as 16-bit samples, two channels, in base64, turned up by `gain` dB. */
export const OFFLINE = (seconds) => `(() => {
  const RATE = ${RECORDED}, sound = window.__sound = { off: null, tick: null };
  let waiting = null;
  const made = () => new OfflineAudioContext(2, Math.round(${seconds} * RATE), RATE);
  sound.ahead = () => { sound.off = waiting = made(); };
  window.AudioContext = function () {
    const off = sound.off = waiting ?? made(), done = async () => {};
    waiting = null;
    return new Proxy(off, { get(_, name) {
      if (name === 'state') return 'running';
      if (name === 'resume' || name === 'suspend' || name === 'close') return done;
      return typeof off[name] === 'function' ? off[name].bind(off) : off[name];
    } });
  };
  const { setInterval } = window;
  window.setInterval = (fn, ms, ...a) => { if (ms !== 25) return setInterval(fn, ms, ...a); sound.tick = fn; return 0; };
  sound.baked = async () => { // not for a film to open on the plain ones
    for (const end = Date.now() + 60_000; starwake.audio.baking?.() > 0; await new Promise((go) => setTimeout(go, 50))) {
      if (Date.now() > end) throw new Error(starwake.audio.baking() + ' sounds are still not baked after 60 s');
    }
  };
  sound.render = async (seconds, frame, gain = 0) => {
    const { off } = sound, next = (n) => { sound.tick?.(); return frame(n); };
    await next(0);
    const faults = Array.from({ length: Math.round(seconds * 60) - 2 }, (_, i) => off.suspend((i + 1) / 60).then(() => next(i + 1)).then(() => { off.resume(); }));
    const buf = await Promise.race([off.startRendering(), Promise.all(faults).then(() => new Promise(() => {}))]);
    const [l, r] = [0, 1].map((c) => buf.getChannelData(c)), out = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) for (const [c, d] of [l, r].entries()) out[2 * i + c] = Math.max(-1, Math.min(1, d[i] * 10 ** (gain / 20))) * 32767;
    const bytes = new Uint8Array(out.buffer);
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  };
})()`;

/** In the page, the kit rolling: scene `id` from its start, `frames` of it, heard, with its `music` or without; and what its set-up asked for in its last 0.3 s, an attack's sign begun with the scene. */
export async function hear({ id, frames, music }) {
  const { audio } = starwake, own = Object.entries(audio).filter(([name, fn]) => typeof fn === 'function' && !/^(set|resume|suspend|finish|sample|playing|baking)/.test(name)), asked = [];
  for (const [name, fn] of own) audio[name] = (...args) => { asked.push({ fn, args: args.map((a) => (a && typeof a === 'object' ? { ...a } : a)), sim: starwake.sim, at: starwake.sim.time }); return fn(...args); };
  film.start(id);
  Object.assign(audio, Object.fromEntries(own));
  for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyM' }));
  if (!__sound.off) throw new Error('M built no sound');
  await __sound.baked();
  if (!music) starwake.audio.setVolume({ ...starwake.audio.volume, music: 0 });
  for (const { fn, args, sim, at } of asked) if (sim === starwake.sim && sim.time - at < 0.3) fn(...args);
  return __sound.render(frames / 60, (n) => film.steps(id, n, n + 1, frames));
}

/** `film` with `sounds` (what `hear` gave, scene after scene) laid under it, and how loud that is: `{ peak }` (dBFS). */
export function dub(film, sounds, to) {
  const FADE = 1323, pcm = sounds.map((s) => { // 0.03 s in and out at each cut
    const b = Buffer.from(s, 'base64'), n = b.length / 4;
    for (let i = 0; i < Math.min(FADE, n); i++) for (const at of [i, n - 1 - i]) for (const c of [0, 2]) b.writeInt16LE(Math.round(b.readInt16LE(at * 4 + c) * (i / FADE)), at * 4 + c);
    return b;
  });
  const done = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', `${RECORDED}`, '-ac', '2', '-i', '-', '-i', film, '-map', '1:v', '-map', '0:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', to], { input: Buffer.concat(pcm) });
  if (done.status !== 0) throw new Error(`ffmpeg: ${done.stderr ?? done.error}`);
  const heard = spawnSync('ffmpeg', ['-i', to, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  return { peak: Number(heard.match(/max_volume: (\S+)/)[1]) };
}
