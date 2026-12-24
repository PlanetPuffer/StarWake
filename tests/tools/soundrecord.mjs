// The game's own sound recorded, to listen to: the built game flown by a scripted hand for some seconds, frame by frame, its
// sound rendered off line beside it, so a slow machine leaves no gap and nothing is played aloud. The same sector, seed
// and hand every time: two builds fly the same fight, and only their sound differs.
//
//   node tests/tools/soundrecord.mjs [--scenes dogfight,battle] [--seconds 25] [--out shots] [--html before=x.html,after=y.html]
//
// Writes `<out>/sound-<scene>-<build>.m4a` and prints for each its peak (dBFS), its loudness (LUFS), its longest silence
// and the sounds asked for. It fails if one is silent for a second or its peak is at or over -0.1 dBFS. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { SCENES, builtPage, launch, openPage, root, setScene, toDock } from './gamepage.mjs';

const args = process.argv.slice(2), opt = { scenes: 'dogfight,battle', seconds: 25, out: join(root, 'shots') };
for (let i = 0; i < args.length; i += 2) opt[args[i].slice(2)] = args[i + 1];
const seconds = Number(opt.seconds), builds = opt.html ? opt.html.split(',').map((s) => s.split('=')) : [['now', builtPage()]];
const FIGHTS = { dogfight: SCENES.space, battle: `${SCENES.battle} sw.advance(45); // both fleets out in numbers` };

/** Page code: the game's AudioContext is one rendered off line, and its music's timer is called by hand (`__sound.tick`). */
const OFFLINE = `(() => {
  const RATE = 44100, sound = window.__sound = { off: null, tick: null };
  window.AudioContext = function () {
    const off = sound.off = new OfflineAudioContext(2, ${seconds} * RATE, RATE), done = async () => {};
    return new Proxy(off, { get(_, name) {
      if (name === 'state') return 'running';
      if (name === 'resume' || name === 'suspend' || name === 'close') return done;
      return typeof off[name] === 'function' ? off[name].bind(off) : off[name];
    } });
  };
  const { setInterval } = window;
  window.setInterval = (fn, ms, ...a) => { if (ms !== 25) return setInterval(fn, ms, ...a); sound.tick = fn; return 0; };
})()`;

/** In the page: `seconds` of the fight flown and heard, as 16-bit samples in base64, and how often each sound was asked for. */
async function record(seconds) {
  const sw = starwake, asked = {};
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM' }));
  window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyM' }));
  const { off } = __sound;
  if (!off) throw new Error('M built no sound');
  for (const [name, fn] of Object.entries(sw.audio)) if (typeof fn === 'function' && !name.startsWith('set')) sw.audio[name] = (...a) => { asked[name] = (asked[name] ?? 0) + 1; return fn(...a); };
  // The hand: it turns after the nearest enemy, leads it, holds the trigger on it, and breaks off when it is close.
  const f = () => sw.sim.player.flight, V = f().position.constructor, M = sw.gfx.camera.matrix.constructor;
  let away = 0;
  const { step } = sw.sim;
  sw.sim.step = function (dt, controls) {
    const me = f(), at = me.position;
    let on = null, best = Infinity;
    for (const e of sw.sim.enemies) {
      if (!e.alive || e.friendly || e.arrival > 0 || e.mount) continue;
      const d = e.flight.position.distanceTo(at);
      if (d < best) [on, best] = [e, d];
    }
    if (on) {
      if (best < 35) away = 1.2;
      away -= dt;
      const lead = on.flight.velocity.clone().sub(me.velocity).multiplyScalar(best / 420).add(on.flight.position).sub(at).normalize();
      if (away > 0) lead.negate();
      const up = new V(0, 1, 0).applyQuaternion(me.quaternion), want = me.quaternion.clone().setFromRotationMatrix(new M().lookAt(at, at.clone().add(lead), up));
      sw.aim.quaternion.rotateTowards(want, 2.2 * dt);
      const nose = new V(0, 0, -1).applyQuaternion(me.quaternion);
      controls.throttle = best > 150 || away > 0 ? 1 : 0.4;
      controls.boost = best > 350;
      controls.fire = away <= 0 && best < 420 && nose.angleTo(lead) < 0.1 && sw.sim.time % 3 < 2.4;
    }
    return step.call(this, dt, controls);
  };
  const frame = () => { __sound.tick?.(); sw.advance(1 / 60); };
  frame();
  const faults = Array.from({ length: seconds * 60 - 2 }, (_, i) => off.suspend((i + 1) / 60).then(() => { frame(); off.resume(); }));
  const buf = await Promise.race([off.startRendering(), Promise.all(faults).then(() => new Promise(() => {}))]);
  const [l, r] = [0, 1].map((c) => buf.getChannelData(c)), out = new Int16Array(l.length * 2);
  for (let i = 0; i < l.length; i++) for (const [c, d] of [l, r].entries()) out[2 * i + c] = Math.max(-1, Math.min(1, d[i])) * 32767;
  const bytes = new Uint8Array(out.buffer);
  let text = '';
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { pcm: btoa(text), asked };
}

mkdirSync(opt.out, { recursive: true });
let bad = 0;
for (const scene of opt.scenes.split(',')) for (const [name, file] of builds) {
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
  try {
    const tab = await openPage(browser, resolve(file), { size: [960, 540], ratio: 1, scripts: [OFFLINE] });
    await toDock(tab);
    await launch(tab);
    await setScene(tab, FIGHTS[scene]);
    const { pcm, asked } = await tab.evaluate(record, seconds), to = join(opt.out, `sound-${scene}-${name}.m4a`);
    const made = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '192k', to], { input: Buffer.from(pcm, 'base64') });
    if (made.status !== 0) throw new Error(`ffmpeg: ${made.stderr ?? made.error}`);
    const heard = spawnSync('ffmpeg', ['-i', to, '-af', 'silencedetect=n=-60dB:d=0.2,volumedetect,ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
    const peak = Number(heard.match(/max_volume: (\S+)/)[1]), loud = heard.match(/I:\s+(\S+) LUFS/)[1], gap = Math.max(0, ...[...heard.matchAll(/silence_duration: (\S+)/g)].map((m) => Number(m[1])));
    const wrong = peak >= -0.1 || gap >= 1;
    if (wrong) bad++;
    console.log(`${to}\n  peak ${peak} dBFS, ${loud} LUFS, longest silence ${gap.toFixed(2)} s${wrong ? '   WRONG' : ''}\n  ${Object.entries(asked).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([n, c]) => `${n} ${c}`).join(', ')}`);
  } finally {
    await browser.close();
  }
}
if (bad) process.exitCode = 1;
