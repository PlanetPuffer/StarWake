// The pure parts of `npm run shot` (see scripts/shot.mjs): argument parsing, the port rule, finding Chrome, the seeded
// random numbers the page is given, and the blank-image check. No browser or server in here, so `tests/shot.test.js`
// covers it without either.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The owner's dev server and bench builds: a shot never opens, reloads or serves on these. */
export const OWNER_PORTS = Object.freeze([5173, 5182, 5183]);
export const DEFAULT_PORT = 5290;
export const SIDES = Object.freeze(['compact', 'hegemony', 'bloom']);
const PORT_SEARCH = 100; // how many ports past the first are tried

export const USAGE = `usage: npm run shot -- <scenario> [--side compact|hegemony|bloom] [--seed N] [--sector N] [--size WxH] [--hour H] [--out dir]
       [--port N] [--gpu] [--fonts] [--sheet] [--before dir]
       npm run shot -- --check [scenario ...] [--side ...] [--seed N] [--sector N] [--size WxH] [--hour H]
       npm run shot -- --list`;

const int = (text, what, min, max) => {
  if (!/^\d+$/.test(text ?? '')) throw new Error(`${what} needs a whole number, got "${text ?? ''}"`);
  const n = Number(text);
  if (n < min || n > max) throw new Error(`${what} must be from ${min} to ${max}, got ${n}`);
  return n;
};

/** True for a port the owner uses. */
export const isOwnerPort = (port) => OWNER_PORTS.includes(port);

/**
 * `argv` (the words after the script name) as options: `{ scenario, side, seed, sector, size: {width, height}, out,
 * port, gpu, fonts, list, sheet, before, hour, check, names }` (`--before <dir>` implies `sheet`; with `--check`, `names`
 * are the scenarios to check, none for all). Throws an Error naming the problem for anything unknown or malformed; the message is for the user.
 */
export function parseArgs(argv) {
  const o = { scenario: null, side: 'compact', seed: null, sector: 1, size: { width: 1280, height: 720 }, out: 'shots', port: null, gpu: false, fonts: false, list: false, sheet: false, before: null, hour: 12, check: false, names: [] };
  const list = [...argv];
  const value = (flag) => {
    const v = list.shift();
    if (v === undefined || v.startsWith('--')) throw new Error(`${flag} needs a value`);
    return v;
  };
  while (list.length) {
    const word = list.shift();
    let flag = word;
    if (word.startsWith('--') && word.includes('=')) { // --seed=5
      flag = word.slice(0, word.indexOf('='));
      list.unshift(word.slice(word.indexOf('=') + 1));
    }
    switch (flag) {
      case '--side': {
        const v = value(flag);
        if (!SIDES.includes(v)) throw new Error(`--side must be one of ${SIDES.join(', ')}, got "${v}"`);
        o.side = v;
        break;
      }
      case '--seed': o.seed = int(value(flag), '--seed', 0, 0xffffffff); break;
      case '--sector': o.sector = int(value(flag), '--sector', 1, 999); break;
      case '--size': {
        const m = /^(\d+)x(\d+)$/i.exec(value(flag));
        if (!m) throw new Error('--size needs WIDTHxHEIGHT, like 1280x720');
        const [width, height] = [Number(m[1]), Number(m[2])];
        if (width < 200 || height < 200 || width > 4096 || height > 4096) throw new Error('--size must be between 200 and 4096 each way');
        o.size = { width, height };
        break;
      }
      case '--hour':
        o.hour = Number(value(flag));
        if (!(o.hour >= 0 && o.hour <= 24)) throw new Error('--hour must be from 0 to 24');
        break;
      case '--out': o.out = value(flag); break;
      case '--port': {
        o.port = int(value(flag), '--port', 1024, 65535);
        if (isOwnerPort(o.port)) throw new Error(`port ${o.port} is the owner's: pick another`);
        break;
      }
      case '--gpu': o.gpu = true; break;
      case '--fonts': o.fonts = true; break;
      case '--sheet': o.sheet = true; break;
      case '--before':
        o.before = value(flag);
        o.sheet = true;
        break;
      case '--list': o.list = true; break;
      case '--check': o.check = true; break;
      default:
        if (flag.startsWith('-')) throw new Error(`unknown option ${flag}`);
        o.names.push(flag);
    }
  }
  if (o.check) {
    const pictures = ['--sheet', '--before', '--out', '--port'].find((f) => argv.some((a) => a === f || a.startsWith(`${f}=`)));
    if (pictures) throw new Error(`--check takes no pictures and picks its own ports: not ${pictures}`);
    return o;
  }
  if (o.names.length > 1) throw new Error(`one scenario at a time (got "${o.names.join('" and "')}")`);
  [o.scenario = null] = o.names;
  o.names = [];
  if (!o.list && o.scenario === null) throw new Error('name a scenario (npm run shot -- --list shows them)');
  return o;
}

/**
 * The first port from `start` (default 5290) that `isFree(port)` (async) calls free, never an owner's port, looking at
 * most PORT_SEARCH ports on. Throws if none.
 */
export async function pickPort(isFree, start = DEFAULT_PORT) {
  for (let port = start; port < start + PORT_SEARCH && port <= 65535; port++) {
    if (isOwnerPort(port)) continue;
    if (await isFree(port)) return port;
  }
  throw new Error(`no free port from ${start}`);
}

/** Where Chrome usually is, for `platform` and the environment `env`, most likely first (a CHROME override comes before them). */
export function chromeCandidates(platform = process.platform, env = process.env) {
  const out = [];
  if (env.CHROME) out.push(env.CHROME);
  if (platform === 'darwin') {
    out.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge');
  } else if (platform === 'win32') {
    const roots = [env.PROGRAMFILES ?? 'C:\\Program Files', env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)', env.LOCALAPPDATA].filter(Boolean);
    for (const r of roots) out.push(join(r, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    for (const r of roots) out.push(join(r, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
  } else {
    out.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser');
  }
  return out;
}

/** The first of `chromeCandidates` that exists. Throws, saying what was tried and how to point at Chrome, if none does. */
export function findChrome(platform = process.platform, env = process.env, exists = existsSync) {
  if (env.CHROME && !exists(env.CHROME)) throw new Error(`CHROME is set to ${env.CHROME}, which does not exist`);
  const list = chromeCandidates(platform, env);
  const found = list.find((p) => exists(p));
  if (!found) throw new Error(`Chrome not found. Tried:\n  ${list.join('\n  ')}\nSet CHROME to the browser's executable.`);
  return found;
}

/** The Chrome flags for a headless run that still draws WebGL: software GL (SwiftShader) unless `gpu`. */
export function chromeArgs({ gpu = false } = {}) {
  const args = ['--ignore-gpu-blocklist', '--enable-webgl', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  if (!gpu) args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  return args;
}

/** Newest modification time (ms) of any file under `dir`, or 0. */
export function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestMtime(p) : statSync(p).mtimeMs);
  }
  return newest;
}

/** Whether `distFile` is missing or older than the newest of `sources` (files or folders). */
export function isStale(distFile, sources, mtimeOf = (p) => (statSync(p).isDirectory() ? newestMtime(p) : statSync(p).mtimeMs), exists = existsSync) {
  if (!exists(distFile)) return true;
  const built = statSync(distFile).mtimeMs;
  return sources.some((s) => exists(s) && mtimeOf(s) > built);
}

/** Page code: the day at your base is at `hour`, from before the game draws its first picture, and stands still unless it `passes`. */
export const holdHour = (hour, passes = false) => `Object.defineProperty(window, 'starwake', { configurable: true, set(game) {
  Object.defineProperty(window, 'starwake', { value: game, writable: true, configurable: true, enumerable: true });
  game.day?.set(${hour}, ${passes}); // (none in a build from before it had a day)
} });`;

/**
 * Source of a script that replaces `Math.random` with a seeded mulberry32 stream, and exposes `__shotReseed(seed)` to
 * start the stream again from `seed`. The game draws its run seeds from Math.random, so the same seed replays the same
 * run (see scripts/shot.mjs for where it does not).
 */
export const seededRandomSource = (seed) => `(() => {
  let s = ${seed >>> 0};
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Math.random = next;
  window.__shotReseed = (n) => { s = n >>> 0; };
})();`;

/**
 * Whether an image is blank or black, from its pixels (RGBA bytes): `{ blank, mean, spread }`. Blank when the
 * brightness barely varies (a spread, the standard deviation of the luma, under 2) or the picture is near black on
 * average (mean luma under 3).
 */
export function imageStats(rgba) {
  let sum = 0;
  let sumSq = 0;
  const n = rgba.length / 4;
  for (let i = 0; i < rgba.length; i += 4) {
    const y = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
    sum += y;
    sumSq += y * y;
  }
  const mean = n ? sum / n : 0;
  const spread = Math.sqrt(Math.max(0, (n ? sumSq / n : 0) - mean * mean));
  return { blank: n === 0 || spread < 2 || mean < 3, mean, spread };
}

/** The contact sheet's limits: its width in pixels and its file's size in bytes. */
export const SHEET = Object.freeze({ width: 1600, bytes: 300 * 1024, label: 28 });

/**
 * Where each picture goes on a contact sheet of `count` shots of `size`: two to a row (one alone has the row), or, when
 * `paired`, one shot a row with before on the left and after on the right. Cells are `{x, y, w, h}` (the picture, its
 * label in the SHEET.label pixels above it), in order: before and after of each shot when paired. `most`: more to a row,
 * for a scenario that asks for it.
 */
export function sheetLayout(count, size, paired = false, most = 2) {
  const n = paired ? count * 2 : count;
  const columns = n === 1 ? 1 : paired ? 2 : Math.min(n, most);
  const w = columns === 1 ? Math.min(SHEET.width, size.width) : Math.floor(SHEET.width / columns);
  const h = Math.round((w * size.height) / size.width);
  const cells = Array.from({ length: n }, (_, i) => ({ x: (i % columns) * w, y: Math.floor(i / columns) * (h + SHEET.label) + SHEET.label, w, h }));
  return { width: w * columns, height: Math.ceil(n / columns) * (h + SHEET.label), cells };
}

/** The JPEG settings to try, best first, until the sheet is under SHEET.bytes: lower quality, then a smaller picture. */
export const sheetTries = () => [1, 0.8, 0.64, 0.5, 0.4, 0.3].flatMap((scale) => [0.82, 0.68, 0.54, 0.4].map((quality) => ({ scale, quality })));

/** Whether a console error is only one of the page's web fonts, which a shot refuses (`url`: what the message is about). */
export const isBlockedFont = (text, url) => text.includes('net::ERR_FAILED') && /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url);

const PROBLEMS_SHOWN = 3;
const spent = (seconds) => (seconds < 60 ? `${Math.round(seconds)} s` : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`);

/**
 * The end of `--check`: `{ text, code }` of `results`, each `{ name, problems, failed }` (`failed`: why its state was not
 * reached), checked in `seconds`. `code` is 1 when any has a problem or failed.
 */
export function checkReport(results, seconds) {
  const bad = results.filter((r) => r.failed || r.problems.length);
  const lines = bad.flatMap(({ name, problems, failed }) => {
    const said = [...new Set(problems)];
    return [name, ...said.slice(0, PROBLEMS_SHOWN).map((p) => `  ${p}`), ...(said.length > PROBLEMS_SHOWN ? [`  and ${said.length - PROBLEMS_SHOWN} more`] : []),
      ...(failed ? [`  not reached: ${failed}`] : [])];
  });
  const head = `${results.length} scenario${results.length === 1 ? '' : 's'} in ${spent(seconds)}: ${bad.length ? `${bad.length} failed` : 'none failed'}`;
  return { text: [head, ...lines].join('\n'), code: bad.length ? 1 : 0 };
}
