// The GPU time of a frame, scene by scene: `npm run gpuframe` (or `node tests/tools/gpuframe.mjs`) opens the built game
// in a headless Chrome on the real GPU at 1728x1000 and ratio 2 (a MacBook Pro's screen), sets up each scene the same way
// every time, draws it over and over and prints the milliseconds a frame takes at each quality.
//
//   --scenes a,b        only these (--list names them)            --quality high,low   the qualities (default both)
//   --rounds N          rounds, interleaved (default 5)           --frames N           frames a round (default 6)
//   --hour H            the hour at your base (default 12, noon), which stands still;   --passes   it goes on a sixtieth of a second a frame, its
//                       light and shadows drawn anew for each, as in play (the CPU's part of that is in the reading, in every build alike)
//   --draws             also print the draw calls and the thousands of triangles of a frame, every pass of it counted
//   --ratio N           the device pixel ratio (default 2)        --size WxH           the window (default 1728x1000)
//   --html a=x.html,b=y.html   compare builds (each a dist/starwake.html) instead of this checkout's: drawn in turn, so a
//                       busy machine slows them alike; build the other with `npm run build` in its own checkout
//   --stage             instead of the built game, the page that stands the warships no run meets yet (warshipstage.js) and its scenes:
//                       one whole, open and hurt beside the Dreadnought, and the Ghost seen, fading and dark
//   --shots dir         also save each scene's canvas as a PNG, with (for two builds) how far their pixels differ and an
//                       image of the difference, ten times as bright; the PNGs are of the first quality given
//   --turns N           (two builds) and N frames more, the fight going on and the ship thrown a new way round before
//                       each, compared pixel for pixel at the first quality given, after any timing: for a change to what is left
//                       undrawn out of sight
//   --nearing N         the eye taken N units straight on from where each scene stands, NEARING at a time: every step's picture with all
//                       drawn as it was from the step before, and as it is from here. What differs is a thing drawn another way, or come
//                       in, as you near it, the eye's own movement left out: none may. At the first quality given; saved with --shots
//
// The budget: at most 12 ms on High in every scene on an M2 Pro with nothing else running, never past 16.6. The `best` of
// the rounds is the reading to trust; the `median` shows how busy the machine was. It is wall time with the GPU waited
// for, so a frame the GPU makes in a millisecond or two (Low's) may read as what the CPU took to ask for it. For what a
// second of play costs, see heat.mjs; the pages and scenes are gamepage.mjs's.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { LIMIT, keeper, startChrome, within } from '../../scripts/chrome.mjs';
import { IDS_APART, SCENES, STAGED, builtPage, openGame, setScene, stagePage } from './gamepage.mjs';

function options(argv) {
  const stage = argv.includes('--stage'), scenes = stage ? STAGED : SCENES;
  const o = { stage, code: scenes, scenes: Object.keys(scenes), quality: ['high', 'low'], rounds: 5, frames: 6, ratio: 2, size: [1728, 1000], html: null, shots: null, turns: 0, nearing: 0, draws: false, hour: 12, passes: false, scripts: [IDS_APART] };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
    if (flag === '--list') { console.log(Object.keys(scenes).join('\n')); process.exit(0); }
    else if (flag === '--stage') continue;
    else if (flag === '--scenes') o.scenes = value().split(',');
    else if (flag === '--quality') o.quality = value().split(',');
    else if (flag === '--rounds') o.rounds = Number(value());
    else if (flag === '--frames') o.frames = Number(value());
    else if (flag === '--draws') o.draws = true;
    else if (flag === '--hour') o.hour = Number(value());
    else if (flag === '--passes') o.passes = true;
    else if (flag === '--ratio') o.ratio = Number(value());
    else if (flag === '--size') o.size = value().split('x').map(Number);
    else if (flag === '--html') o.html = value().split(',').map((s) => s.split('='));
    else if (flag === '--turns') o.turns = Number(value());
    else if (flag === '--nearing') o.nearing = Number(value());
    else if (flag === '--shots') o.shots = resolve(value());
    else throw new Error(`unknown option ${flag}`);
  }
  for (const s of o.scenes) if (!scenes[s]) throw new Error(`no scene "${s}"; there are: ${Object.keys(scenes).join(', ')}`);
  return o;
}

/** Milliseconds a frame as the tab's scene stands at `quality`: `frames` drawn back to back, the GPU waited for. */
const time = (tab, quality, frames, passes) => tab.evaluate(([quality, frames, passes]) => {
  const { gfx, view } = starwake, gl = gfx.renderer.getContext(), pixel = new Uint8Array(4);
  if (gfx.quality !== quality) { gfx.setQuality(quality); view.redraw(); }
  const wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  gfx.render();
  wait();
  const t = performance.now();
  for (let i = 0; i < frames; i++) {
    if (passes) { starwake.day?.pass(1 / 60); view.redraw(); } else gfx.render();
  }
  wait();
  return (performance.now() - t) / frames;
}, [quality, frames, passes]);

/** The draw calls and triangles of a frame as the tab's scene stands at `quality`. */
const draws = (tab, quality) => tab.evaluate((quality) => {
  const { gfx, view } = starwake, { info } = gfx.renderer;
  if (gfx.quality !== quality) { gfx.setQuality(quality); view.redraw(); }
  info.autoReset = false;
  info.reset();
  gfx.render();
  info.autoReset = true;
  return `${info.render.calls} ${Math.round(info.render.triangles / 1000)}k`;
}, quality);

const shoot = (tab, quality) => tab.evaluate((quality) => {
  const { gfx, view } = starwake;
  if (gfx.quality !== quality) gfx.setQuality(quality);
  view.redraw();
  return gfx.renderer.domElement.toDataURL('image/png');
}, quality);

/** The canvas after the ship is thrown its `i`th way round and the fight has gone on a frame, and every third time a quarter of a second. */
const turned = (tab, i, quality) => tab.evaluate(([i, quality]) => {
  const { sim, aim, gfx } = starwake, { position, quaternion, velocity } = sim.player.flight;
  const axis = position.clone().set(0.6 * Math.sin(i), 1, 0).normalize();
  quaternion.premultiply(quaternion.clone().setFromAxisAngle(axis, [0.6, 1.3, 2.4, -0.5][i % 4]));
  velocity.set(0, 0, 0);
  aim.reset(quaternion);
  if (gfx.quality !== quality) gfx.setQuality(quality);
  if (i % 3 === 0) starwake.advance(0.25);
  starwake.advance(1 / 60);
  gfx.render(); // the drawing is gone from the canvas once the page has shown it
  return gfx.renderer.domElement.toDataURL('image/png');
}, [i, quality]);

/** Two PNGs compared: the mean and largest step (of 255) a channel is off, the share of pixels off by more than 2 and 8 steps, and the difference as a PNG, ten times as bright. */
const compare = (tab, a, b) => tab.evaluate(async ([a, b]) => {
  const pixels = async (url) => {
    const bitmap = await createImageBitmap(await (await fetch(url)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height), g = canvas.getContext('2d');
    g.drawImage(bitmap, 0, 0);
    return g.getImageData(0, 0, bitmap.width, bitmap.height);
  };
  const [x, y] = [await pixels(a), await pixels(b)], out = new ImageData(x.width, x.height);
  let sum = 0, max = 0, over2 = 0, over8 = 0;
  for (let i = 0; i < x.data.length; i += 4) {
    let worst = 0;
    for (let c = 0; c < 3; c++) {
      const d = Math.abs(x.data[i + c] - y.data[i + c]);
      sum += d;
      worst = Math.max(worst, d);
      out.data[i + c] = d * 10;
    }
    out.data[i + 3] = 255;
    max = Math.max(max, worst);
    if (worst > 2) over2++;
    if (worst > 8) over8++;
  }
  const n = x.data.length / 4, canvas = document.createElement('canvas');
  canvas.width = x.width;
  canvas.height = x.height;
  canvas.getContext('2d').putImageData(out, 0, 0);
  return { mean: sum / n / 3, max, over2: over2 / n * 100, over8: over8 / n * 100, url: canvas.toDataURL('image/png') };
}, [a, b]);

const NEARING = 1, SEEN = 0.01; // the step; and the % of the pixels a change of drawing may be of, past what the steps about it have (the far sky goes with the eye)
/** The eye taken on `n` steps of `step` units, from `from` past where the scene stands: how much of the picture each changes by how things are drawn alone, in % of its pixels; `kept`: the last step's two pictures instead. */
const nearing = (tab, quality, from, n, step, kept = false) => tab.evaluate(([quality, from, n, step, kept]) => {
  const { gfx, view } = starwake, { position, quaternion } = gfx.camera, { domElement } = gfx.renderer; // the eye alone: a redraw leaves it where it is put
  if (gfx.quality !== quality) gfx.setQuality(quality);
  const start = (starwake.nearingFrom ??= position.clone()), ahead = position.clone().set(0, 0, -1).applyQuaternion(quaternion), out = [];
  const canvas = new OffscreenCanvas(domElement.width, domElement.height), g = canvas.getContext('2d', { willReadFrequently: true });
  const picture = () => { gfx.camera.updateMatrixWorld(); gfx.render(); g.drawImage(domElement, 0, 0); return g.getImageData(0, 0, canvas.width, canvas.height).data; };
  const stand = (i) => position.copy(start).addScaledVector(ahead, from + i * step);
  stand(0);
  view.redraw();
  for (let i = 1; i <= n; i++) {
    stand(i);
    const was = picture(), url = kept && domElement.toDataURL('image/png');
    view.redraw();
    const now = picture();
    if (kept) return [url, domElement.toDataURL('image/png')];
    let off = 0;
    for (let k = 0; k < now.length; k += 4) if (Math.abs(now[k] - was[k]) + Math.abs(now[k + 1] - was[k + 1]) + Math.abs(now[k + 2] - was[k + 2]) > 24) off++;
    out.push(off / now.length * 400);
  }
  return out;
}, [quality, from, n, step, kept]);

const o = options(process.argv.slice(2));
if (!o.html) o.html = [['now', o.stage ? await stagePage() : builtPage()]];
const save = (name, url) => writeFileSync(join(o.shots, name), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
if (o.shots) mkdirSync(o.shots, { recursive: true });
// A Chrome that stalls or crashes is ended and the scene measured again in a fresh one (scripts/chrome.mjs).
const camera = keeper(async (browser) => {
  const tabs = [];
  for (const [name, file] of o.html) tabs.push({ name, tab: await openGame(browser, file, { ...o, passes: false }) });
  return tabs;
}, () => startChrome({ args: ['--disable-gpu-vsync', '--disable-frame-rate-limit'] }));
const on = (what, promise) => within(LIMIT.set, what, promise);
try {
  const columns = o.html.flatMap(([name]) => o.quality.map((q) => (o.html.length > 1 ? `${name} ${q}` : q)));
  console.log(`ms a frame, best (median) of ${o.rounds}, ${o.size.join('x')} at ${o.ratio}x`);
  console.log(['scene'.padEnd(10), ...columns.map((c) => c.padStart(16))].join(''));
  for (const scene of o.scenes) {
    await camera.use(`scene ${scene}`, async (tabs) => {
      const day = (tab, passes) => on('the hour', tab.evaluate(([hour, passes]) => starwake.day?.set(hour, passes), [o.hour, passes])); // (none in a build from before it had a day)
      for (const { tab } of tabs) {
        await day(tab, false);
        await on('the scene', setScene(tab, o.code[scene]));
        await day(tab, o.passes);
      }
      if (o.shots) {
        const urls = [];
        for (const { name, tab } of tabs) {
          urls.push(await on('a picture', shoot(tab, o.quality[0])));
          save(`${scene}-${name}.png`, urls.at(-1));
        }
        if (urls.length === 2) {
          const d = await on('the difference', compare(tabs[0].tab, ...urls));
          save(`${scene}-diff.png`, d.url);
          console.log(`${scene.padEnd(10)} differs by ${d.mean.toFixed(3)} of 255 on average, ${d.max} at most; ${d.over2.toFixed(2)}% of pixels by over 2, ${d.over8.toFixed(3)}% by over 8`);
        }
      }
      if (o.draws) {
        const counts = [];
        for (const { tab } of tabs) for (const q of o.quality) counts.push(await on('the draw calls', draws(tab, q)));
        console.log([`${scene} draws`.padEnd(10), ...counts.map((n) => n.padStart(16))].join(''));
      }
      const times = new Map(columns.map((c) => [c, []]));
      for (let r = 0; r < o.rounds; r++) {
        let c = 0;
        for (const { tab } of tabs) for (const q of o.quality) times.get(columns[c++]).push(await on('the frames timed', time(tab, q, o.frames, o.passes)));
      }
      const cell = (list) => { list.sort((a, b) => a - b); return `${list[0].toFixed(1)} (${list[list.length >> 1].toFixed(1)})`; };
      if (o.rounds > 0) console.log([scene.padEnd(10), ...columns.map((c) => cell(times.get(c)).padStart(16))].join(''));
      if (o.nearing) for (const { name, tab } of tabs) {
        const changed = [], part = 25;
        for (let at = 0; at < o.nearing; at += part * NEARING) changed.push(...await on('nearing', nearing(tab, o.quality[0], at, part, NEARING)));
        const about = (i) => changed.slice(Math.max(0, i - 6), i + 7).sort((a, b) => a - b), seen = changed.map((share, i) => ({ at: i * NEARING, share: share - about(i)[about(i).length >> 1] })).filter(({ share }) => share > SEEN).sort((a, b) => b.share - a.share);
        console.log(`${scene.padEnd(10)} ${name}, ${o.nearing} units on: ${seen.length} steps change how a thing is drawn${seen.slice(0, 6).map(({ at, share }) => `; at ${at}, ${share.toFixed(3)}% of the picture`).join('')}`);
        if (o.shots) for (const { at } of seen.slice(0, 2)) (await on('nearing', nearing(tab, o.quality[0], at, 1, NEARING, true))).forEach((url, k) => save(`${scene}-${name}-${at}-${k ? 'after' : 'before'}.png`, url));
      }
      if (o.turns && tabs.length === 2) {
        let same = 0;
        for (let i = 0; i < o.turns; i++) {
          const urls = [await on('a turn', turned(tabs[0].tab, i, o.quality[0])), await on('a turn', turned(tabs[1].tab, i, o.quality[0]))];
          if (urls[0] === urls[1]) { same++; continue; }
          const d = await on('the difference', compare(tabs[0].tab, ...urls));
          console.log(`${scene.padEnd(10)} turn ${i} differs by ${d.mean.toFixed(3)} of 255 on average, ${d.max} at most`);
          if (o.shots) urls.forEach((url, k) => save(`${scene}-turn${i}-${tabs[k].name}.png`, url));
        }
        console.log(`${scene.padEnd(10)} turning: ${same} of ${o.turns} frames the same to the last bit`);
      }
    });
  }
} finally {
  await camera.end();
}
