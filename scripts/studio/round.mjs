// A design round for the owner, from rough kit models: one sheet (each model large in its poses, all side by side at one
// scale, each from the pilot's seat) and, with `--film`, a film of each moving through its poses. By the game's own
// renderer, on the GPU, no port used and no save touched.
//
//   npm run round -- <design file> <out folder> [--film]
//
// Writes `<design>.jpg` (1400 wide, under 1.2 MB) and `<design>.mp4` (needs ffmpeg). Look at each model first with
// draw.mjs and run modelcheck on it; this is the picture that is sent.
//
// The design file exports `MODELS` (check.js says what a model is; `paints` colours a slot over its palette;
// `load(state)` gives what rides in it, [{ model, at: [x, y, z] in its drawing, yaw, pitch, scale, state }]; a stock ship,
// for size, is `{ name, show: { kind: 'raider', role: 'dropship', side: 'hegemony' } }`; 'your ship' is always there) and
//
//   export const ROUND = {
//     place: 'cairn',           // or 'space', or a planet's biome
//     sky: ['rose', 0.9],       // in space: which sky, and how far round its star lies (else blue, 1)
//     seat: 300,                // how far off it is seen from the pilot's seat (null: no row of its own)
//     poses: [{ label: 'Flying', up: 45, state: { act: 0, burn: 15 } }, { label: 'Landed, open', up: 0, state: { act: 1 } }],
//                               // a pose may also say `from` ([x, y, z], the side it is seen from), `wide` (this many times as
//                               // much round it), `look` (what is in the middle, off its own) and `seat` (this far off, from the pilot's seat, the middle of the screen `zoom` times as large: 2.1)
//                               // (or `poses: { 'a model': [...] }`, each its own)
//     rows: [3, 4],             // how many of a choice's poses are in each of its rows (else all in one), `tall` their height by their width, `strip` how high the picture of them all
//     film: { 'a model': [...] }, // that model's own poses in the film, each with `hold` and `move` (s) and its words under the title (`label`)
//     choices: [{ title: '1. Claws: ...', models: [{ model: 'claw hegemony ship', label: 'Hegemony' }] }],
//     lens: 17,                 // how wide the view of them all is: wider for ships so long that far off their plates flicker
//     line: 'All at one scale', // the words over the line of them all, if others than its own
//     beside: [{ model: "today's dropship", label: 'Hegemony' }], // stands in the row of its label, first
//   };
import { mkdirSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FPS, join as joinFilm, rateFor, reel } from '../film/encode.mjs';
import { bytes, writeSheet } from '../film/sheet.mjs';
import { openStudio } from './open.mjs';
import { LIMIT, keeper, within } from '../chrome.mjs';

// The page's screen, which every picture is cut from the middle of (yard.shot).
const SCREEN = [1280, 720];
const WIDTH = 1400, GAP = 4, HEAD = 54, MOST = 1.2e6;
const add = (a, b) => a.map((v, i) => v + b[i]);
/** `[x, y, z]` turned `yaw` about the upright. */
const turned = ([x, y, z], yaw) => [x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
const unit = (v, long = 1) => v.map((x) => (x * long) / Math.hypot(...v));
/** From off its nose and to one side, a little over it. */
const QUARTER = [-0.7, 0.28, -0.66], DRIVE = { burn: 15 };

/** Model `name` in `pose` at [x, z] turned `yaw`, with what rides in it, as yard.shot takes things. */
export function standing(models, sizes, name, pose, [x, z], yaw, base = 0, first = 0) {
  const model = models.find((m) => m.name === name), s = sizes[name], state = pose.state ?? {};
  const up = base + (pose.up ?? 0) + (s.grounded ? 0 : s.y / 2);
  const host = { name, at: [x, up, z], yaw, state };
  return [host, ...(model?.load?.(state) ?? []).map(({ model: rider, ...r }) => ({ ...r, name: rider, on: first }))];
}
/** The middle of a standing model, and how far out it reaches. */
const middle = ([host], sizes) => { const s = sizes[host.name]; return { at: add(host.at, [0, s.grounded ? s.y / 2 : 0, 0]), radius: Math.hypot(s.x, s.y, s.z) / 2 }; };
/** Half the height, by the unit of distance, that a picture `aspect` wide shows through `fov`: a wider one than the screen is cut top and bottom. */
const halfHeight = (fov, aspect) => Math.tan((fov * Math.PI) / 360) * Math.min(1, SCREEN[0] / SCREEN[1] / aspect);
/** A large picture of it, `aspect` wide: near enough to fill the frame. */
export function close(models, sizes, name, pose, yaw, aspect, from = QUARTER) {
  const things = standing(models, sizes, name, pose, [0, 0], yaw), m = middle(things, sizes), radius = m.radius * (pose.wide ?? 1), at = add(m.at, turned(pose.look ?? [0, 0, 0], yaw)), fov = 40;
  return { things, look: at, eye: add(at, turned(unit(pose.from ?? from, (radius * 0.63) / halfHeight(fov, aspect)), yaw)), fov, near: [[0, 0], radius * 2] };
}
/** `names` in a line at one scale, seen from the side through a long lens, `aspect` the picture's. */
export function row(models, sizes, names, pose, aspect, fov = 17) {
  // Each as long as it lies along the line, turned as it stands.
  const yaw = 0.5, long = names.map((n) => sizes[n].x * Math.sin(yaw) + sizes[n].z * Math.cos(yaw)), gap = Math.max(...long) * 0.12, all = long.reduce((a, b) => a + b + gap, -gap);
  const things = [];
  let z = all / 2;
  for (const [i, name] of names.entries()) { things.push(...standing(models, sizes, name, pose, [0, z - long[i] / 2], yaw, 115, things.length)); z -= long[i] + gap; }
  const tall = Math.max(...names.map((n) => sizes[n].y)), half = halfHeight(fov, aspect);
  const away = Math.max((all * 0.52) / (half * aspect), (tall * 0.65) / half);
  const at = [0, 115 + (pose.up ?? 0) + tall / 2, 0];
  return { things, look: at, eye: add(at, [away, away * 0.04, 0]), fov, near: [[0, 0], all] };
}
/** As the pilot meets it: `seat` off, above and behind, the middle of the screen. */
export function seated(models, sizes, name, pose, yaw, seat) {
  const things = standing(models, sizes, name, pose, [0, 0], yaw + 0.42), { at } = middle(things, sizes);
  return { things, look: at, eye: add(at, unit([200, 105, -170], seat)), fov: 56, zoom: pose.zoom ?? 2.1, near: [[0, 0], 110] };
}

/** The sheet's cells, each with the shot it wants, and its height. */
export function layout({ ROUND, MODELS }, sizes, yaw) {
  const { choices, beside = [], seat = 300, tall = 0.4, strip = 200 } = ROUND, labels = [...new Set(choices.flatMap((c) => c.models.map((m) => m.label)))];
  const posesOf = (name) => (Array.isArray(ROUND.poses) ? ROUND.poses : ROUND.poses?.[name]) ?? Object.entries(MODELS.find((m) => m.name === name).poses ?? { '': {} }).map(([label, state]) => ({ label, state }));
  const across = (n) => Math.floor((WIDTH - GAP * (n - 1)) / n), models = choices.flatMap((c) => c.models);
  const rows = ROUND.rows ?? [Math.max(...models.map((m) => posesOf(m.model).length))], large = rows.map((n) => Math.round(across(n) * tall)), small = seat ? Math.round(across(choices.length) * 0.56) : 0;
  // A sheet no taller than twice its width: every picture flattened alike where it would be.
  const heads = (choices.length + (seat ? 2 : 1)) * HEAD, pictures = models.length * large.reduce((a, b) => a + b) + labels.length * (strip + small);
  const lines = models.length * rows.length + (seat ? 2 : 1) * labels.length, k = Math.min(1, (2 * WIDTH - heads - lines * GAP) / pictures);
  const cells = [];
  let y = 0;
  const line = (title, height, list) => {
    if (title) y += HEAD;
    list.forEach((cell, i) => cells.push({ y, h: Math.floor(height * k), x: i * ((cell.w ?? 0) + GAP), ...(i === 0 && title && { title }), ...cell }));
    y += Math.floor(height * k) + GAP;
  };
  for (const choice of choices) {
    choice.models.forEach(({ model, label }, i) => rows.forEach((n, r) => {
      const first = rows.slice(0, r).reduce((a, b) => a + b, 0);
      line(i || r ? null : choice.title, large[r], posesOf(model).slice(first, first + n).map((pose, p) => ({
        w: across(n), says: first + p || !label ? pose.label : [label, pose.label.toLowerCase()].filter(Boolean).join(', '),
        shot: pose.seat ? seated(MODELS, sizes, model, pose, yaw, pose.seat) : close(MODELS, sizes, model, pose, yaw, across(n) / Math.floor(large[r] * k)),
      })));
    }));
  }
  labels.forEach((label, i) => {
    const names = [...beside.filter((b) => b.label === label), ...models.filter((m) => m.label === label)].map((m) => m.model);
    const pose = { state: { ...posesOf(names.at(-1))[0].state, burn: 4 } };
    line(i ? null : ROUND.line ?? `All side by side, at one scale${beside.length ? ", today's first" : ''}`, strip, [{ w: WIDTH, says: label, shot: row(MODELS, sizes, names, pose, WIDTH / (strip * k), ROUND.lens) }]);
  });
  if (seat) labels.forEach((label, i) => line(i ? null : `From your seat, ${seat} off (the middle of your screen)`, small, choices.map((c, n) => {
    const m = c.models.find((x) => x.label === label);
    if (!m) return { w: across(choices.length) };
    const pose = { ...posesOf(m.model)[0], state: { ...posesOf(m.model)[0].state, ...DRIVE } };
    return { w: across(choices.length), says: [choices.length > 1 ? n + 1 : '', label].filter(Boolean).join(', '), shot: seated(MODELS, sizes, m.model, pose, yaw, seat) };
  })));
  return { cells, height: y };
}

const HOLD = 1.4, MOVE = 2.2;
const holds = (p) => p.hold ?? HOLD, moves = (p) => p.move ?? MOVE;
/** The film of one model at `t` seconds: held in each pose, moving to the next, the camera going round it or, where a pose says `from`, to there. */
export function moment(models, sizes, name, poses, yaw, t, seconds) {
  let i = 0, left = t;
  while (i < poses.length - 1 && left >= holds(poses[i]) + moves(poses[i])) { left -= holds(poses[i]) + moves(poses[i]); i++; }
  const a = poses[i], b = poses[i + 1] ?? a;
  const u = Math.max(0, Math.min(1, (left - holds(a)) / moves(a))), e = u * u * (3 - 2 * u), mix = (x, y) => x + (y - x) * e;
  const state = { ...a.state, ...b.state, time: t };
  for (const [key, value] of Object.entries(state)) if (typeof value === 'number' && key !== 'time') state[key] = mix(a.state?.[key] ?? 0, b.state?.[key] ?? 0);
  const both = (key, none) => (a[key] ?? none).map((v, k) => mix(v, (b[key] ?? none)[k]));
  const pose = { state, up: mix(a.up ?? 0, b.up ?? 0), wide: mix(a.wide ?? 1, b.wide ?? 1), look: both('look', [0, 0, 0]), label: (u > 0.5 ? b : a).label };
  const from = a.from ? both('from', QUARTER) : turned(QUARTER, (t / seconds - 0.5) * 1.5);
  return { ...close(models, sizes, name, pose, yaw, 2.3, from), label: pose.label }; // (2.3: a little room round it in the 16:9 film)
}
export const lasts = (poses) => poses.reduce((sum, p, i) => sum + holds(p) + (i < poses.length - 1 ? moves(p) : 0), 0.6);

async function main([file, out, flag]) {
  if (!out || (flag && flag !== '--film')) throw new Error('usage: npm run round -- <design file> <out folder> [--film]');
  const design = await import(pathToFileURL(resolve(file)).href), { ROUND, MODELS } = design;
  if (!ROUND || !MODELS) throw new Error(`${file} must export MODELS and ROUND (see the header of scripts/studio/round.mjs)`);
  const title = basename(file).replace(/\.m?js$/, ''), dir = resolve(out), started = Date.now();
  mkdirSync(dir, { recursive: true });
  const cairn = ROUND.place === 'cairn';
  // A Chrome that stalls or crashes is ended and the picture drawn again in a fresh one (scripts/chrome.mjs).
  const camera = keeper(async (browser) => {
    const studio = await openStudio(file, { size: [1280, 720], ratio: 2, extra: fileURLToPath(new URL('yard.js', import.meta.url)), dock: cairn, browser });
    const { tab } = studio;
    await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
    if (cairn) { await tab.waitForFunction(() => starwake.landWhole, null, { timeout: 90000 }); await tab.evaluate(() => yard.onCairn()); }
    else if (ROUND.place === 'space') await studio.sky(...(ROUND.sky ?? ['blue', 1.0]));
    else await studio.ground(ROUND.place);
    return tab;
  });
  let writer = null, part = null;
  const clear = () => { writer?.abort(); if (part) rmSync(part, { force: true }); };
  process.once('exit', clear); // (interrupted: `finally` does not run)
  try {
    const names = [...new Set([...ROUND.choices.flatMap((c) => c.models.map((m) => m.model)), ...(ROUND.beside ?? []).map((b) => b.model)])];
    const [yaw, sizes] = await camera.use('the models', (tab) => within(LIMIT.set, 'the models to be measured',
      tab.evaluate((names) => [yard.yaw(), Object.fromEntries(names.map((n) => [n, yard.size(n)]))], names)));
    const draw = (shot, size) => camera.use(shot.things[0].name, (tab) => within(LIMIT.frame, 'a picture', tab.evaluate(([shot, size]) => yard.shot(shot, size), [shot, size])));

    const { cells, height } = layout(design, sizes, yaw), sheet = join(dir, `${title}.jpg`);
    for (const cell of cells) if (cell.shot) cell.url = await draw(cell.shot, [cell.w, cell.h]);
    const size = await camera.use('the sheet', (_, browser) => within(LIMIT.sheet, 'the sheet to be drawn', writeSheet(browser, sheet, [WIDTH, height], cells.map(({ shot, ...cell }) => cell), MOST)));
    console.log(`${sheet}  (${WIDTH}x${height}, ${(size / 1e6).toFixed(2)} MB, took ${Math.round((Date.now() - started) / 1000)} s)`);

    if (flag) {
      const scenes = ROUND.choices.flatMap((c) => c.models.map((m) => ({ ...m, title: c.title, poses: ROUND.film?.[m.model] ?? (Array.isArray(ROUND.poses) ? ROUND.poses : ROUND.poses?.[m.model]) ?? Object.entries(MODELS.find((x) => x.name === m.model).poses ?? { '': {} }).map(([label, state]) => ({ label, state })) })));
      const seconds = scenes.reduce((sum, s) => sum + lasts(s.poses), 0);
      part = join(dir, `.${title}.mp4`);
      writer = reel(part, rateFor(seconds));
      for (const s of scenes) {
        const long = lasts(s.poses);
        for (let k = 0; k < Math.round(long * FPS); k++) {
          const { label, ...at } = moment(MODELS, sizes, s.model, s.poses, yaw, k / FPS, long), shot = { ...at, words: [s.title, ROUND.film?.[s.model] ? label : s.label ?? ''] };
          await writer.frame(bytes(await draw(shot, [1280, 720])));
        }
      }
      await writer.end();
      const film = join(dir, `${title}.mp4`), { megabytes, sheet: frames } = joinFilm([part], film, seconds);
      console.log(`${film}  (${seconds.toFixed(1)} s, ${megabytes.toFixed(1)} MB, took ${Math.round((Date.now() - started) / 1000)} s)\n${frames}`);
    }
  } finally {
    await camera.end();
    process.off('exit', clear);
    clear();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
