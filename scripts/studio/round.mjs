// A design round for the owner, from rough kit models: one sheet (each model large in its poses, all side by side at one
// scale, each from the pilot's seat) and, with `--film`, a film of each moving through its poses. By the game's own
// renderer, on the GPU, no port used and no save touched.
//
//   npm run round -- <design file> <out folder> [--film | --stills]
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
//     sky: ['rose', 0.9],       // in space: which sky (gamepage.mjs SKIES), and how far round its star lies (else blue, 1)
//     seat: 300,                // how far off it is seen from the pilot's seat; or several, [300, 800]
//     lens: 17,                 // how wide the view they stand side by side in is (degrees): wider, and so nearer, for great ones in haze
//     high: 115,                // how far up they stand side by side, clear of what the ground has
//     film: [1920, 1080],       // how large its film is, if not 1280 by 720
//     tall: 0.4, strip: 200,    // how high the large pictures are, by their width (0.6 with `across`), and the one of all side by side (pixels)
//     poses: [{ label: 'Flying', up: 45, state: { act: 0, burn: 15 } }, { label: 'Landed, open', up: 0, state: { act: 1 } }],
//                               // (a model's own instead, in the same form: `shows` on it)
//     choices: [{ title: '1. Claws: ...', models: [{ model: 'claw hegemony ship', label: 'Hegemony' }] }],
//     beside: [{ model: "today's dropship", label: 'Hegemony' }], // stands in the row of its label, first
//     besideSays: 'Beside a tank, at one scale', // the title of the row of all side by side, if not its own
//     across: 3,                // at most this many poses side by side, each larger, the rest under them
//   };
//
// A pose may also name the `model` it shows instead (what carries this one), the side it is seen `from` ([x, y, z] off it, its nose at -z),
// what is in the middle (`about`, the same way off its own middle) and how much `nearer` (2: twice).
//
// A finished model, shown to its owner's eye, says its own pictures and scenes instead of `choices`:
//
//   export const ROUND = {
//     place: 'space',
//     rows: [{ title: 'From behind', height: 780, shots: [{ label: 'As you fly it', model: 'starwake', state: {…}, eye: [0, 5, 22], look: [0, 0, 0], fov: 60 }] }],
//     scenes: [{ words: ['Boost', 'its plates lift in turn'], model: 'starwake', eye: [[0, 5, 22], [4, 5, 21]], look: [0, 0, 0], fov: 60, keys: [[0, {…}], [1.2, {…}]], seconds: 3 }],
//   };
//
// A picture in `rows` or `alone` may name its own `place` ('space', a biome, or another sky as `sky` has it: one array for all its pictures) where it is not the round's, and is drawn with the others there; not in a round on Cairn, and a scene to film may not.
// `wide`: a sheet of rows as wide as that (pixels), not 1400; `alone` ({ name: rows }) are pictures of their own beside it, `<design>-<name>.jpg`.
// `eye` and `look` are places in the model's own drawing (a scene's eye goes from one to the other, and its look if it has two); `things` ([{ model, at }])
// in place of `model` stands several, at one scale but for one's own `scale` (a scene's may fly instead of `at`: `path`, [[second, place, { yaw, pitch, roll }], ...], there only from its first second to its last); a shot with `outline: true` is their shape alone,
// black on a pale sky, and one with `picture` (a JPEG's path, cut to the cell's shape already) is that picture; a row's `font` is how large its labels are, a shot's its own; `keys` are the states it moves through, by the second. What a model's `load`
// gives rides in it here too. A shot's `lights` ([{ at, color, size, on }]) are soft glows, `on` a thing (its index) in that one's drawing. `blasts` ([[second, place, size]]) are the game's own explosions; its `bolts`, `rings` and `effects`
// are yard.js shot's. On a planet a thing that `stands` has its height from the ground under it. A scene may move its things itself: `play(t)` gives such a shot at each moment (`up`: the way up in it), and `events` ([[second, effect]]) are the bursts on its way. `--stills` draws three pictures of
// each scene on one sheet, to look at before filming.
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { FPS, join as joinFilm, rateFor, reel } from '../film/encode.mjs';
import { bytes, writeSheet } from '../film/sheet.mjs';
import { openStudio } from './open.mjs';
import { LIMIT, keeper, within } from '../chrome.mjs';

// The page's screen, which every picture is cut from the middle of (yard.shot).
const SCREEN = [1280, 720];
const GAP = 4, HEAD = 54, MOST = 1.2e6;
const WIDTH = 1400; // a sheet's, unless a round of rows says how `wide`
const add = (a, b) => a.map((v, i) => v + b[i]);
/** `[x, y, z]` turned `yaw` about the upright. */
const turned = ([x, y, z], yaw) => [x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)];
const unit = (v, long = 1) => v.map((x) => (x * long) / Math.hypot(...v));
/** From off its nose and to one side, a little over it. */
const QUARTER = [-0.7, 0.28, -0.66];
/** The state of `pose` with its engines at `burn`, but one that says its own do not burn (0). */
const flown = ({ state }, burn) => ({ ...state, burn: state?.burn === 0 ? 0 : burn });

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
export function close(models, sizes, name, pose, yaw, aspect, from = pose.from ?? QUARTER) {
  const things = standing(models, sizes, name, pose, [0, 0], yaw), { at: own, radius } = middle(things, sizes), at = add(own, turned(pose.about ?? [0, 0, 0], yaw)), fov = 40;
  return { things, look: at, eye: add(at, turned(unit(from, (radius * 0.63) / (pose.nearer ?? 1) / halfHeight(fov, aspect)), yaw)), fov, near: [[0, 0], radius * 2] };
}
/** `names` in a line at one scale, seen from the side through a long lens, `aspect` the picture's. */
export function row(models, sizes, names, pose, aspect, fov = 17, high = 115) {
  // Each as long as it lies along the line, turned as it stands.
  const yaw = 0.5, long = names.map((n) => sizes[n].x * Math.sin(yaw) + sizes[n].z * Math.cos(yaw)), gap = Math.max(...long) * 0.12, all = long.reduce((a, b) => a + b + gap, -gap);
  const things = [];
  let z = all / 2;
  for (const [i, name] of names.entries()) { things.push(...standing(models, sizes, name, pose, [0, z - long[i] / 2], yaw, high, things.length)); z -= long[i] + gap; }
  const tall = Math.max(...names.map((n) => sizes[n].y)), half = halfHeight(fov, aspect);
  const away = Math.max((all * 0.52) / (half * aspect), (tall * 0.65) / half);
  const at = [0, high + (pose.up ?? 0) + tall / 2, 0];
  return { things, look: at, eye: add(at, [away + (fov > 17 ? all * 0.06 : 0), away * 0.04, 0]), fov, near: [[0, 0], all], clear: fov > 17 };
}
/** As the pilot meets it: `seat` off, above and behind, the middle of the screen. */
export function seated(models, sizes, name, pose, yaw, seat) {
  const things = standing(models, sizes, name, pose, [0, 0], yaw + 0.42), { at } = middle(things, sizes);
  return { things, look: at, eye: add(at, unit([200, 105, -170], seat)), fov: 56, zoom: 2.1, near: [[0, 0], 110] };
}

/** What model `name` is shown in: the round's poses, its own (`shows`, as the round's), or those the drawing check knows. */
const posesFor = ({ ROUND, MODELS }, name) => { const m = MODELS.find((x) => x.name === name); return m.shows ?? ROUND.poses ?? Object.entries(m.poses ?? { '': {} }).map(([label, state]) => ({ label, state })); };
/** What stands in a picture of a finished model, one of `models`, with what rides in each. */
function stood({ things, model, state = {} }, models) {
  const hosts = (things ?? [{ model, at: [0, 0, 0] }]).map(({ model: name, at, yaw = 0, pitch = 0, roll = 0, scale = 1, stands, state: own }) => ({ name, at, yaw, pitch, roll, scale, stands, state: { ...state, ...own } }));
  return [...hosts, ...hosts.flatMap((h, on) => (models.find((m) => m.name === h.name)?.load?.(h.state) ?? []).map(({ model: name, ...r }) => ({ ...r, name, on })))];
}
/** A finished model's sheet: its rows of pictures, as `layout` gives a round's. */
export function laidOut({ rows, wide = WIDTH }, models = []) {
  const cells = [];
  let y = 0;
  for (const { title, height, shots, font } of rows) {
    if (title) y += HEAD;
    const w = Math.floor((wide - GAP * (shots.length - 1)) / shots.length);
    shots.forEach((s, i) => cells.push({ x: i * (w + GAP), y, w, h: height, ...(i === 0 && title && { title }), says: s.label, font: s.font ?? font, ...(s.picture ? { url: `data:image/jpeg;base64,${readFileSync(s.picture).toString('base64')}` } : { shot: { things: stood(s, models), eye: s.eye, look: s.look ?? [0, 0, 0], fov: s.fov ?? 40, zoom: s.zoom ?? 1, outline: s.outline ?? false, lights: s.lights ?? [], up: s.up, bolts: s.bolts ?? [], rings: s.rings ?? [], effects: s.effects ?? [], fresh: true, ...(s.place && { place: s.place }) } }) }));
    y += height + GAP;
  }
  return { cells, height: y };
}
/** Where a thing that flies `path` is `t` seconds in, and how it is turned; null before its first second and after its last. */
export function flying(path, t) {
  const i = path.findLastIndex(([from]) => from <= t);
  if (i < 0 || t > path.at(-1)[0]) return null;
  const [from, a, how = {}] = path[i], [to, b, next = how] = path[i + 1] ?? path[i], u = to > from ? (t - from) / (to - from) : 0, mix = (p, q) => p + (q - p) * u;
  return { at: a.map((v, k) => mix(v, b[k])), ...Object.fromEntries(['yaw', 'pitch', 'roll'].map((k) => [k, mix(how[k] ?? 0, next[k] ?? 0)])) };
}
/** A finished model's scene `t` seconds in. */
export function sceneAt({ keys, eye, look = [0, 0, 0], fov = 50, words, seconds, blasts = [], ...of }, t, models = []) {
  const i = Math.max(0, keys.findLastIndex(([from]) => from <= t)), [from, a] = keys[i], [to, b] = keys[i + 1] ?? keys[i], u = to > from ? Math.max(0, (t - from) / (to - from)) : 0, state = { ...a, time: t };
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (typeof (a[k] ?? b[k]) === 'number') state[k] = (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * u; // (a list, such as what is shot off, stays as the key before has it)
  const going = ([from, to]) => from.map((v, k) => v + (to[k] - v) * (t / seconds));
  const due = blasts.filter(([at]) => Math.round(at * FPS) === Math.round(t * FPS)).map(([, at, size]) => ({ at, size }));
  const things = of.things?.flatMap(({ path, ...thing }) => { const now = path ? flying(path, t) : {}; return now ? [{ ...thing, ...now }] : []; });
  return { things: stood({ ...of, things, state }, models), blasts: due, step: 1 / FPS, eye: going(eye), look: Array.isArray(look[0]) ? going(look) : look, fov, words };
}

const SEEN = 2.5; // seconds a burst is seen, at most
/** A scene that moves its own things, `t` seconds in; `fresh`: a picture by itself, with the bursts of the moments before it. */
export function playedAt({ play, events = [], words }, t, models = [], fresh = false) {
  const { things, model, state, ...shot } = play(t), frame = Math.round(t * FPS);
  const due = events.filter(([at]) => { const k = frame - Math.round(at * FPS); return k === 0 || (fresh && k > 0 && k < SEEN * FPS); }).map(([at, e]) => ({ ...e, ago: Math.max(0, t - at) }));
  return { look: [0, 0, 0], fov: 50, ...shot, things: stood({ things, model, state }, models), effects: due, fresh, step: 1 / FPS, words };
}

/** Three pictures of each scene of a finished model, a row to a scene. */
function stillsOf({ scenes }, models) {
  const w = Math.floor((WIDTH - 2 * GAP) / 3), h = Math.round((w * SCREEN[1]) / SCREEN[0]);
  return { cells: scenes.flatMap((s, row) => [0.12, 0.5, 0.88].map((share, i) => ({ x: i * (w + GAP), y: row * (h + GAP), w, h, shot: s.play ? playedAt(s, s.seconds * share, models, true) : sceneAt(s, s.seconds * share, models) }))), height: scenes.length * (h + GAP) };
}

/** The sheet's cells, each with the shot it wants, and its height. */
export function layout({ ROUND, MODELS }, sizes, yaw) {
  const { choices, beside = [], seat = 300, lens, high, tall = ROUND.across ? 0.6 : 0.4, strip = 200, besideSays } = ROUND, seats = [seat].flat(), labels = [...new Set(choices.flatMap((c) => c.models.map((m) => m.label)))];
  const posesOf = (name) => posesFor({ ROUND, MODELS }, name);
  const across = (n) => Math.floor((WIDTH - GAP * (n - 1)) / n), models = choices.flatMap((c) => c.models);
  const most = Math.max(...models.map((m) => posesOf(m.model).length)), poses = Math.min(most, ROUND.across ?? most), large = Math.round(across(poses) * tall);
  const aside = choices.length > 1 ? choices.length : labels.length, small = Math.round(across(aside) * 0.56), seatRows = (choices.length > 1 ? labels.length : 1) * seats.length; // (the one choice's stand side by side)
  // A sheet no taller than twice its width: every picture flattened alike where it would be.
  const heads = (choices.length + 1 + seats.length) * HEAD, deep = (m) => Math.ceil(posesOf(m.model).length / poses), larges = models.reduce((sum, m) => sum + deep(m), 0), pictures = larges * large + labels.length * strip + seatRows * small;
  const rows = larges + labels.length + seatRows, k = Math.min(1, (2 * WIDTH - heads - rows * GAP) / pictures);
  const cells = [];
  let y = 0;
  const line = (title, height, list) => {
    if (title) y += HEAD;
    list.forEach((cell, i) => cells.push({ y, h: Math.floor(height * k), x: i * ((cell.w ?? 0) + GAP), ...(i === 0 && title && { title }), ...cell }));
    y += Math.floor(height * k) + GAP;
  };
  for (const choice of choices) {
    choice.models.forEach(({ model, label }, i) => {
      const cells = posesOf(model).map((pose, p) => ({
        w: across(poses), says: p || !label ? pose.label : [label, pose.label.toLowerCase()].filter(Boolean).join(', '),
        shot: close(MODELS, sizes, pose.model ?? model, pose, yaw, across(poses) / Math.floor(large * k)),
      }));
      for (let from = 0; from < cells.length; from += poses) line(i || from ? null : choice.title, large, cells.slice(from, from + poses));
    });
  }
  labels.forEach((label, i) => {
    const names = [...beside.filter((b) => b.label === label), ...models.filter((m) => m.label === label)].map((m) => m.model);
    const pose = { state: flown(posesOf(names.at(-1))[0], 4) };
    line(i ? null : besideSays ?? `All side by side, at one scale${beside.length ? ", today's first" : ''}`, strip, [{ w: WIDTH, says: label, shot: row(MODELS, sizes, names, pose, WIDTH / (strip * k), lens, high) }]);
  });
  for (const seat of seats) {
    const views = labels.map((label) => choices.map((c, n) => {
      const m = c.models.find((x) => x.label === label), w = across(aside);
      if (!m) return { w };
      const first = posesOf(m.model)[0], pose = { ...first, state: flown(first, 15) };
      return { w, says: [choices.length > 1 ? n + 1 : '', label].filter(Boolean).join(', '), shot: seated(MODELS, sizes, m.model, pose, yaw, seat) };
    }));
    (choices.length > 1 ? views : [views.flat()]).forEach((cells, i) => line(i ? null : `From your seat, ${seat} off (the middle of your screen)`, small, cells));
  }
  return { cells, height: y };
}

/** The film of one model at `t` seconds: held in each pose, moving to the next, the camera going round it. */
export function moment(models, sizes, name, poses, yaw, t, seconds) {
  const HOLD = 1.4, MOVE = 2.2, i = Math.min(poses.length - 1, Math.floor(t / (HOLD + MOVE))), a = poses[i], b = poses[i + 1] ?? a;
  const u = Math.max(0, Math.min(1, (t - i * (HOLD + MOVE) - HOLD) / MOVE)), e = u * u * (3 - 2 * u), mix = (x, y) => x + (y - x) * e;
  const state = { ...a.state, ...b.state, time: t };
  for (const [key, value] of Object.entries(state)) if (typeof value === 'number' && key !== 'time') state[key] = mix(a.state?.[key] ?? 0, b.state?.[key] ?? 0);
  const pose = { state, up: mix(a.up ?? 0, b.up ?? 0) }, turn = (t / seconds - 0.5) * 1.5;
  return close(models, sizes, name, pose, yaw, 2.3, turned(QUARTER, turn)); // (2.3: a little room round it in the 16:9 film)
}
export const lasts = (poses) => poses.length * 1.4 + (poses.length - 1) * 2.2 + 0.6;

async function main([file, out, flag]) {
  if (!out || (flag && flag !== '--film' && flag !== '--stills')) throw new Error('usage: npm run round -- <design file> <out folder> [--film | --stills]');
  const design = await import(pathToFileURL(resolve(file)).href), { ROUND, MODELS } = design;
  if (!ROUND || !MODELS) throw new Error(`${file} must export MODELS and ROUND (see the header of scripts/studio/round.mjs)`);
  const title = basename(file).replace(/\.m?js$/, ''), dir = resolve(out), started = Date.now();
  mkdirSync(dir, { recursive: true });
  if (flag && (ROUND.rows || flag === '--stills') && !ROUND.scenes) throw new Error(`${file} has rows but no scenes to film`);
  const cairn = ROUND.place === 'cairn';
  if (ROUND.scenes?.some((s) => s.place) || cairn && [ROUND.rows ?? [], ...Object.values(ROUND.alone ?? {})].flat().some((r) => r.shots.some((s) => s.place))) throw new Error(`${file}: only a picture in rows or alone, in a round that is not on Cairn, may name its own place`);
  const names = ROUND.rows ? [] : [...new Set([...ROUND.choices.flatMap((c) => c.models.map((m) => m.model)), ...(ROUND.beside ?? []).map((b) => b.model), ...ROUND.choices.flatMap((c) => c.models.flatMap((m) => posesFor(design, m.model).flatMap((p) => p.model ?? [])))])];
  let at = null, stage = null; // where the stage now is, and the studio it is in
  const goTo = (studio, place) => (place === 'space' ? studio.sky(...(ROUND.sky ?? ['blue', 1.0])) : Array.isArray(place) ? studio.sky(...place) : studio.ground(place));
  // A Chrome that stalls or crashes is ended and the picture drawn again in a fresh one (scripts/chrome.mjs).
  const camera = keeper(async (browser) => {
    const studio = await openStudio(file, { size: [1280, 720], ratio: 2, extra: fileURLToPath(new URL('yard.js', import.meta.url)), dock: cairn, browser });
    const { tab } = studio;
    await tab.evaluate(() => { if (starwake.gfx.quality !== 'high') starwake.gfx.setQuality('high'); });
    if (cairn) { await tab.waitForFunction(() => starwake.landWhole, null, { timeout: 90000 }); await tab.evaluate(() => yard.onCairn()); }
    else {
      await goTo(studio, ROUND.place);
      if (names.length && ROUND.place !== 'space') await tab.evaluate((names) => { // ground wide enough for a great one
        const wide = (n) => { const { x, z } = yard.size(n); return x + z; }, widest = names.reduce((a, b) => (wide(b) > wide(a) ? b : a));
        if (yard.size(widest).x > 100) yard.land(widest);
      }, names);
    }
    at = ROUND.place;
    stage = studio;
    return tab;
  });
  let writer = null, part = null;
  const clear = () => { writer?.abort(); if (part) rmSync(part, { force: true }); };
  process.once('exit', clear); // (interrupted: `finally` does not run)
  try {
    const [yaw, sizes] = await camera.use('the models', (tab) => within(LIMIT.set, 'the models to be measured',
      tab.evaluate((names) => [yard.yaw(), Object.fromEntries(names.map((n) => [n, yard.size(n)]))], names)));
    const draw = ({ place = ROUND.place, ...shot }, size) => camera.use(shot.things[0].name, async (tab) => {
      if (place !== at) { await within(LIMIT.set, 'the next place', goTo(stage, place)); at = place; }
      return within(LIMIT.frame, 'a picture', tab.evaluate(([shot, size]) => yard.shot(shot, size), [shot, size]));
    });

    const drawAll = async (cells) => { // a place at a time
      const where = ({ shot }) => shot.place ?? ROUND.place, shots = cells.filter((c) => c.shot);
      for (const place of new Set([ROUND.place, ...shots.map(where)])) for (const cell of shots) if (where(cell) === place) cell.url = await draw(cell.shot, [cell.w, cell.h]);
    };
    const stills = flag === '--stills', wide = (!stills && ROUND.wide) || WIDTH, { cells, height } = stills ? stillsOf(ROUND, MODELS) : ROUND.rows ? laidOut(ROUND, MODELS) : layout(design, sizes, yaw), sheet = join(dir, `${title}${stills ? '-stills' : ''}.jpg`);
    await drawAll(cells);
    const size = await camera.use('the sheet', (_, browser) => within(LIMIT.sheet, 'the sheet to be drawn', writeSheet(browser, sheet, [wide, height], cells.map(({ shot, ...cell }) => cell), MOST)));
    console.log(`${sheet}  (${wide}x${height}, ${(size / 1e6).toFixed(2)} MB, took ${Math.round((Date.now() - started) / 1000)} s)`);
    for (const [name, rows] of Object.entries((!stills && ROUND.alone) || {})) {
      const { cells, height } = laidOut({ rows, wide }, MODELS), file = join(dir, `${title}-${name}.jpg`);
      await drawAll(cells);
      await camera.use(name, (_, browser) => within(LIMIT.sheet, 'the picture to be written', writeSheet(browser, file, [wide, height], cells.map(({ shot, ...cell }) => cell), MOST)));
      console.log(file);
    }

    if (flag === '--film') {
      const scenes = ROUND.scenes ?? ROUND.choices.flatMap((c) => c.models.map((m) => ({ ...m, title: c.title, poses: posesFor(design, m.model).filter((p) => !p.model) })));
      const seconds = scenes.reduce((sum, s) => sum + (s.seconds ?? lasts(s.poses)), 0);
      part = join(dir, `.${title}.mp4`);
      const size = ROUND.film ?? [1280, 720];
      writer = reel(part, rateFor(seconds) * (ROUND.film ? 3 : 1));
      for (const s of scenes) {
        const long = s.seconds ?? lasts(s.poses);
        for (let k = 0; k < Math.round(long * FPS); k++) {
          const shot = s.play ? playedAt(s, k / FPS, MODELS, k === 0) : s.keys ? sceneAt(s, k / FPS, MODELS) : { ...moment(MODELS, sizes, s.model, s.poses, yaw, k / FPS, long), words: [s.title, s.label ?? ''] };
          await writer.frame(bytes(await draw(shot, size)));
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
