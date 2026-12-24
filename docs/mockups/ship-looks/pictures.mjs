// The pictures and films of the redrawn ships: node docs/mockups/ship-looks/pictures.mjs <out dir> [all|ship,ship] [pictures|films|arsenal|sides|hurts|lineup|far|outlines|cost|interceptors|replacements|bare]
// Drawn on the GPU with the game's own renderer code. `bare`: the pictures with no words on them, for a fresh eye.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { buildPage } from './build.mjs';

const [out, only, what = 'pictures'] = process.argv.slice(2), RATE = 30;
/** The side each ship is shown in: its own, or by turns. */
const SIDE = { wayfarer: 'compact', interceptor: 'none', gunship: 'hegemony', tendership: 'compact', nightjar: 'none', mattock: 'hegemony', shepherd: 'compact', ironclad: 'hegemony' };
const NAME = { tendership: 'Tender' };

mkdirSync(out, { recursive: true });
const file = join(out, 'ship-looks.html');
await buildPage(file);
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 540000);
const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');

const load = (primary, ...secondaries) => ({ primary, secondaries: secondaries.map((x) => (Array.isArray(x) ? { id: x[0], charges: x[1] } : null)) });
/** Two loadouts for each ship, by turns through the arsenal. */
const LOADOUTS = {
  wayfarer: { 'Rail driver, seekers, swarm pod': load('rail', ['seeker', 4], ['swarm', 1]), 'Scatter gun, flak, EMP': load('scatter', ['flak', 2], ['emp', 1]) },
  interceptor: { 'Needle gun, seekers, EMP': load('needlegun', ['seeker', 4], ['emp', 1]), 'Beam carbine, swarm pod, lance': load('beamcarbine', ['swarm', 2], ['lance', 1]) },
  gunship: { 'Mass driver, siege mortar, mines': load('massdriver', ['siegemortar', 2], ['mines', 5]), 'Scatter gun, flak, seekers': load('scatter', ['flak', 2], ['seeker', 4]) },
  tendership: { 'Arc caster, mines, swarm pod': load('arccaster', ['mines', 5], ['swarm', 2]), 'Pulse blasters, seekers, EMP': load('pulse', ['seeker', 4], ['emp', 1]) },
  nightjar: { 'Rail driver, penetrators, EMP': load('rail', ['penetrator', 2], ['emp', 1]), 'Acid sprayer, spore pod, lance': load('acidsprayer', ['sporepod', 2], ['lance', 1]) },
  mattock: { 'Ricochet gun; seekers, swarm pod, mortar, mines': load('ricochet', ['seeker', 5], ['swarm', 2], ['siegemortar', 3], ['mines', 5]), 'Mass driver; penetrators, flak, lance, EMP': load('massdriver', ['penetrator', 2], ['flak', 3], ['lance', 1], ['emp', 1]) },
  shepherd: { 'Beam carbine, seekers, flak': load('beamcarbine', ['seeker', 4], ['flak', 3]), 'Needle gun, lance, mines': load('needlegun', ['lance', 1], ['mines', 5]) },
  ironclad: { 'Rail driver, seekers, siege mortar, flak': load('rail', ['seeker', 4], ['siegemortar', 3], ['flak', 3]), 'Scatter gun, flak, swarm pod, EMP': load('scatter', ['flak', 3], ['swarm', 2], ['emp', 1]) },
};
const PRIMARIES = { pulse: 'Pulse blasters', scatter: 'Scatter gun', rail: 'Rail driver', needlegun: 'Needle gun', arccaster: 'Arc caster', ricochet: 'Ricochet gun', beamcarbine: 'Beam carbine', massdriver: 'Mass driver', acidsprayer: 'Acid sprayer' };
const SECONDARIES = { seeker: ['Seekers', 4], penetrator: ['Penetrators', 2], swarm: ['Swarm pod', 2], lance: ['Lance', 1], flak: ['Flak cannon', 3], mines: ['Mines', 5], emp: ['EMP', 1], siegemortar: ['Siege mortar', 3], sporepod: ['Spore pod', 3] };
const TURRETS = [-0.5, 0.5, -0.35, 0.35].map((yaw) => ({ yaw, pitch: 0.1, kick: 0, load: 0 }));
const chase = (fov) => ({ eye: [0, 3.2, 11], aim: [0, 0, 0], fov }), quarter = (k) => ({ eye: [-6.5 * k, 4.4 * k, 8.3 * k], aim: [0, -0.1, 0.7], fov: 34 });
const SHADE = { interceptor: 0 }; // which of its side's paints
const shipOf = (id, o = {}) => [{ id, side: SIDE[id], shade: SHADE[id], length: 2.1, loadout: Object.values(LOADOUTS[id])[0], ...o, state: { turrets: TURRETS, speed: 0.8, ...o.state } }];
const GAP = 6;
/** Rows of tiles, each row `W` wide, laid out down one sheet. */
function layout(rows, W, bare) {
  let y = 0;
  const tiles = rows.flatMap((row) => { const at = y, n = row.length, w = Math.floor((W - GAP * (n - 1)) / n); y += row[0].h + GAP; return row.map((t, i) => ({ ...t, label: bare ? undefined : t.label, x: i * (w + GAP), y: at, w })); });
  return { tiles, w: W, h: y - GAP };
}

/** A ship's sheet for a phone: the ship; it as you fly it, cruising and boosting, over today's the same; two loadouts; today's, its front and it badly hurt. */
function sheet(id, bare) {
  const name = NAME[id] ?? id[0].toUpperCase() + id.slice(1), boost = { length: 5.6, state: { boost: 1, speed: 1 } }, near = id === 'nightjar' || id === 'interceptor' ? 0.8 : 1;
  return layout([
    [{ h: 760, label: `${name}, redrawn`, ...quarter(0.78 * near), ships: shipOf(id) }],
    [{ h: 450, label: 'New: cruising', ...chase(33), ships: shipOf(id) }, { h: 450, label: 'New: boosting', ...chase(42), ships: shipOf(id, boost) }],
    [{ h: 450, label: 'Today: cruising', ...chase(33), ships: shipOf(id, { old: true, loadout: undefined }) }, { h: 450, label: 'Today: boosting', ...chase(42), ships: shipOf(id, { old: true, loadout: undefined, ...boost }) }],
    Object.entries(LOADOUTS[id]).map(([label, loadout]) => ({ h: 470, label, size: 21, eye: [0, 4.4, 10.4], aim: [0, 0.05, -0.2], fov: 27 * near, ships: shipOf(id, { loadout, length: 1 }) })),
    [{ h: 330, label: 'Today', ...quarter(1.1), ships: shipOf(id, { old: true, loadout: undefined }) }, { h: 330, label: 'New: from ahead', eye: [6.6 * near, 3.6 * near, -8.4 * near], aim: [0, -0.1, 0], fov: 32, sunAt: [0.55, 0.7, -0.45], ships: shipOf(id, { length: 1.4 }) }, { h: 330, label: 'New: a quarter of its hull', ...quarter(1.0 * near), ships: shipOf(id, { hurt: 3, length: 1 }) }],
  ], 1200, bare);
}

/** The three Interceptors the owner chose the blade from: each big, then as you fly it, cruising and boosting, and from above; then two loadouts. */
const THREE_WAYS = { blade: 'A, the blade', fork: 'B, the fork', swallow: 'C, the swallow' };
function interceptors() {
  return layout(Object.entries(THREE_WAYS).flatMap(([design, label]) => {
    const it = (o) => shipOf('interceptor', { design, ...o, state: { speed: 0.6, ...o?.state } });
    return [
      [{ h: 680, size: 34, label, eye: [-4.2, 3.0, 5.6], aim: [0, -0.1, 0.35], fov: 32, ships: it() }],
      [{ h: 390, size: 22, label: 'Cruising', ...chase(23), ships: it() }, { h: 390, size: 22, label: 'Boosting', ...chase(27), ships: it({ length: 5.6, state: { boost: 1, speed: 1 } }) }, { h: 390, size: 22, label: 'From above', eye: [0, 14, 0.11], aim: [0, 0, 0.1], fov: 24, ships: it({ length: 1 }) }],
      Object.entries(LOADOUTS.interceptor).map(([label, loadout]) => ({ h: 400, size: 22, label, eye: [2.6, 3.6, 6.6], aim: [0.1, 0, -0.1], fov: 30, ships: it({ loadout, length: 1 }) })),
    ];
  }), 1200, false);
}

/** The swallow and the fork in place of another ship: the Wayfarer as it is, then each as the Wayfarer; the three beside the blade; the fork as the Gunship. */
function replacements() {
  const it = (id, design, o) => shipOf(id, { design, ...o, state: { speed: 0.6, ...o?.state } }), boost = { length: 5.6, state: { boost: 1, speed: 1 } };
  const above = (fov) => ({ eye: [0, 14, 0.11], aim: [0, 0, 0.1], fov }), big = (k, fov) => ({ eye: [-5.2 * k, 3.8 * k, 6.8 * k], aim: [0, -0.1, 0.35], fov });
  const three = [['The blade (Interceptor)', 'interceptor'], ['The swallow', 'wayfarer', 'swallowWayfarer'], ['The fork', 'wayfarer', 'forkWayfarer']];
  const row = (h, size, tiles) => tiles.map((t) => ({ h, size, ...t }));
  return layout([
    ...[['The Wayfarer as it is'], ['The SWALLOW as the Wayfarer', 'swallowWayfarer'], ['The FORK as the Wayfarer', 'forkWayfarer']].flatMap(([label, design]) => [
      row(640, 42, [{ label, ...big(1, 31), ships: it('wayfarer', design) }]),
      row(380, 26, [{ label: 'Cruising', ...chase(27), ships: it('wayfarer', design) }, { label: 'Boosting', ...chase(27), ships: it('wayfarer', design, boost) }, { label: 'From above', ...above(27), ships: it('wayfarer', design, { length: 1 }) }]),
      row(380, 26, Object.entries(LOADOUTS.wayfarer).map(([label, loadout]) => ({ label, eye: [2.9, 4, 7.2], aim: [0.1, 0, -0.1], fov: 33, ships: it('wayfarer', design, { loadout, length: 1 }) }))),
    ]),
    row(330, 26, three.map(([label, id, design]) => ({ label, ...chase(26), ships: it(id, design) }))),
    row(330, 26, three.map(([, id, design]) => ({ ...above(27), ships: it(id, design, { length: 1 }) }))),
    row(430, 30, [['The Gunship as it is'], ['The FORK as the Gunship', 'forkGunship']].map(([label, design]) => ({ label, ...big(1.2, 33), ships: it('gunship', design) }))),
    row(300, 22, [['As it is, from behind', undefined, chase(33)], ['Fork, from behind', 'forkGunship', chase(33)], ['As it is, above', undefined, above(33)], ['Fork, above', 'forkGunship', above(33)]].map(([label, design, view]) => ({ label, ...view, ships: it('gunship', design, { length: 1.6 }) }))),
  ], 1200, false);
}

/** The arsenal: each primary, then each secondary, on the Wayfarer from behind; last, racks spent. */
function arsenal(bare) {
  const see = { h: 330, size: 22, eye: [0, 4.6, 10], aim: [0, 0.05, 0], fov: 25 }, seat = { ...see, eye: [2.2, 5.0, 7.4], aim: [0.55, 0.15, 0.1], fov: 22 }, rows = (list) => [0, 1, 2].map((i) => list.slice(i * 3, i * 3 + 3));
  const guns = Object.entries(PRIMARIES).map(([id, label]) => ({ ...see, label, ships: shipOf('wayfarer', { loadout: load(id), length: 0.8 }) }));
  const others = Object.entries(SECONDARIES).map(([id, [label, n]]) => ({ ...seat, label, ships: shipOf('wayfarer', { loadout: load('pulse', [id, n], [id, n]), length: 0.8 }) }));
  const racks = [4, 2, 0].map((n) => ({ ...seat, label: `Seekers, ${n || 'none'} left`, ships: shipOf('wayfarer', { loadout: load('pulse', ['seeker', 4], ['seeker', 4]), spent: [n, n], length: 0.8 }) }));
  return layout([...rows(guns), ...rows(others), racks], 1200, bare);
}

/** Its hull falling, in steps, from behind and from its quarter. */
function hurts(bare) {
  const rows = ['wayfarer', 'ironclad'].flatMap((id) => [[0, 1], [2, 3]].map((two) => two.map((hurt) => ({ h: 430, label: ['Whole', 'Under three quarters', 'Under half', 'Under a quarter'][hurt], eye: [-3.2, 4.8, 9.6], aim: [0, 0, 0.3], fov: 30, ships: shipOf(id, { hurt, length: 1 }) }))));
  const off = (hidden, label) => ({ h: 430, label, eye: [-3.4, 4.2, 7], aim: [0, 0, 0.3], fov: 30, ships: shipOf('interceptor', { hidden, length: 1 }) });
  return layout([...rows, [off([], 'Whole'), off(['wing-left'], 'Its left outer wing off, and what it carried')]], 1200, bare);
}

/** Each ship you can fly for any side in each side's colours, and every ship flown at the sun. */
function sides(bare) {
  const names = { compact: 'Compact', hegemony: 'Hegemony', bloom: 'Bloom', none: 'On your own' }, all = Object.keys(LOADOUTS), near = (id) => (id === 'nightjar' || id === 'interceptor' ? 0.95 : 1.15);
  const rows = all.filter((id) => id !== 'ironclad' && id !== 'shepherd').map((id) => Object.entries(names).map(([side, label]) => ({ h: 240, size: 20, label: `${NAME[id] ?? id[0].toUpperCase() + id.slice(1)}, ${label}`, ...quarter(near(id)), ships: shipOf(id, { side, length: 0.9 }) })));
  const against = [0, 4].map((i) => all.slice(i, i + 4).map((id) => ({ h: 240, size: 20, label: 'The sun ahead', ...chase(30), sunAt: [0.3, 0.35, -0.9], ships: shipOf(id) })));
  return layout([...rows, ...against], 1200, bare);
}

/** The Starwake as its own design has it (docs/mockups/starwake/ship.js, on the branch `ref`), as a script that lets the page draw it as `starwake`. */
async function starwake(ref) {
  const text = execFileSync('git', ['show', `${ref}:docs/mockups/starwake/ship.js`], { encoding: 'utf8', maxBuffer: 1 << 24 }), resolveDir = fileURLToPath(new URL('.', import.meta.url));
  const { outputFiles } = await build({ bundle: true, write: false, format: 'iife', stdin: { resolveDir, contents: `${text}\nwindow.guests = { starwake: () => hullGroup({ body: 0xe9e6dc, accent: 0x8f98a6, grown: 0x2a66b4, light: 0xbfe6ff }) };` } });
  return outputFiles[0].text;
}
/** The Starwake and all eight at one scale, from behind and above; and the eight's bare outlines at 60 px. */
function lineup(bare) {
  const spots = { ironclad: [-7.6, 0], mattock: [-2.6, 0], gunship: [3.3, 0], shepherd: [8.4, 0], tendership: [-7.4, 9], wayfarer: [-2.1, 9], interceptor: [3.2, 9], nightjar: [7.8, 9] };
  const ships = Object.entries(spots).map(([id, [x, z]]) => ({ ...shipOf(id, { length: 1 })[0], at: [x, 0, z] }));
  ships.push({ id: 'starwake', at: [0, 0, -11.5] });
  return layout([[{ h: 1200, ratio: 2, eye: [0, 27, 27], aim: [0, 0, -0.6], fov: 38, ships }]], 1200, bare);
}
/** Each ship near and in its far version, big, then both at the size where one gives way to the other. */
function far() {
  const pair = (id, o) => [true, false].map((fine) => ({ size: 18, label: o.h > 99 && !fine ? 'Far version' : undefined, ...quarter(0.95), ...o, ships: shipOf(id, { fine, length: 1 }) }));
  return layout([0, 2, 4, 6].flatMap((i) => [270, 90].map((h) => Object.keys(LOADOUTS).slice(i, i + 2).flatMap((id) => pair(id, { h, ...(h < 99 && { ...chase(33), ratio: 1 }) })))), 1200, false);
}
const outlines = (from) => layout([0, 4].map((i) => Object.keys(LOADOUTS).slice(i, i + 4).map((id) => ({ h: 60, flat: true, label: undefined, ratio: 1, ...(from === 'top' ? { eye: [0, 13, 0.01], aim: [0, 0, 0], fov: 36 } : chase(30)), ships: shipOf(id) }))), 4 * 60 + 3 * GAP, true);

/** Films `page`'s ship to `to`, its frames handed to ffmpeg as they are drawn. */
async function film(page, id, to, design) {
  const seconds = await page.evaluate((o) => { window.shipLooks.film.start(o); return window.shipLooks.film.seconds; }, { id, design, side: SIDE[id], shade: SHADE[id], loadout: Object.values(LOADOUTS[id])[0], w: 1080, h: 1080, zoom: 0.46 });
  const encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', to], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  for (let i = 0; i < seconds * RATE; i++) {
    const shot = bytes(await page.evaluate((r) => window.shipLooks.film.next(r), RATE));
    if (!encoder.stdin.write(shot)) await new Promise((ok) => encoder.stdin.once('drain', ok));
  }
  encoder.stdin.end();
  await done;
  await page.evaluate(() => window.shipLooks.film.stop());
}

try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 } });
  page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 1500)); });
  page.on('pageerror', (e) => console.log('error', e.stack.slice(0, 800)));
  await page.goto(`file://${encodeURI(file)}`);
  const ids = only && only !== 'all' ? only.split(',') : await page.evaluate(() => window.shipLooks.drawn);
  const save = async (name, o) => writeFileSync(join(out, `${name}${what === 'bare' ? '-bare' : ''}.jpg`), bytes(await page.evaluate((s) => window.shipLooks.sheet({ ...s, type: 'image/jpeg' }), o)));
  if (what === 'arsenal' || what === 'bare') await save('arsenal', arsenal(what === 'bare'));
  if (what === 'sides') await save('sides', sides(false));
  if (what === 'hurts') await save('hurts', hurts(false));
  if (what === 'lineup' || what === 'bare') await page.addScriptTag({ content: await starwake('origin/starwake-story') });
  if (what === 'lineup' || what === 'bare') await save('lineup', lineup(what === 'bare'));
  if (what === 'cost') { // each ship with the most it can carry, then you, four wingmen and four rivals: today's, new, and all in the far version
    const slots = { tendership: 2, nightjar: 2, shepherd: 2, mattock: 4 }, more = (id) => (id === 'mattock' ? 1 : 0), typical = load('rail', ['seeker', 4], ['swarm', 2]);
    const most = (id) => ({ primary: id === 'nightjar' ? 'acidsprayer' : 'massdriver', secondaries: load('', ['mines', 5 + more(id)], ['seeker', 4 + more(id)], ['swarm', 2], ['penetrator', 2 + more(id)]).secondaries.slice(0, slots[id] ?? 3) });
    const nine = (o) => [...ids, ids[0]].map((id, i) => ({ id, side: 'compact', at: [((i % 3) - 1) * 9, Math.floor(i / 3) * 4 - 4, -i * 2], length: 2.1, ...o }));
    const jobs = Object.fromEntries([...ids.flatMap((id) => [[id, { loadout: most(id) }], [`${id}, far`, { loadout: most(id), fine: false }], [`${id}, today`, { old: true }]].map(([name, o]) => [name, [{ id, side: 'compact', ...o }]])), ['nine today', nine({ old: true })], ['nine new', nine({ loadout: typical })], ['nine far', nine({ loadout: typical, fine: false })], ['empty sky', []]]);
    for (const [name, ships] of Object.entries(jobs)) console.log(name, JSON.stringify(await page.evaluate((s) => window.shipLooks.cost(s), ships)));
  }
  if (what === 'interceptors') { await save('interceptors', interceptors()); for (const design of Object.keys(THREE_WAYS)) await film(page, 'interceptor', join(out, `interceptor-${design}.mp4`), design); }
  if (what === 'replacements') await save('replacements', replacements());
  if (what === 'far') await save('far', far());
  if (what === 'outlines') { await save('outlines', outlines()); await save('outlines-top', outlines('top')); }
  for (const id of ids) {
    if (what === 'films') await film(page, id, join(out, `${id}.mp4`));
    else if (what === 'pictures' || what === 'bare') await save(id, sheet(id, what === 'bare'));
  }
} finally {
  clearTimeout(stop);
  await browser.close();
  rmSync(file, { force: true });
}
