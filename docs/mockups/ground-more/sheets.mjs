// The sheets for a phone: big pictures, a word or two on each. Every sheet is a function of the page that draws the
// pictures (stage.js's `window.more`), and gives back one JPEG.
const NEST = { biome: 'alien', seed: 3, spot: [40, 40] }, DESERT = { biome: 'desert', seed: 9, spot: [-980, 280] }, ICE = { biome: 'ice', seed: 11, spot: [-200, 880] };
const CSS = `*{margin:0;box-sizing:border-box}body{width:1200px;background:#0c0f14;font:700 46px/1 -apple-system,Helvetica,Arial,sans-serif;color:#fff}
.row{position:relative;margin-bottom:10px}.row img{display:block;width:1200px}.row b,.row i{position:absolute;font-style:normal;text-shadow:0 2px 10px #000,0 0 4px #000}
.row b{left:0;right:0;bottom:16px;text-align:center}.row i{bottom:18px;font-size:34px;font-weight:600;opacity:.92}.row .l{left:28px}.row .r{right:28px}.two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}.two .row{margin:0}.two img{width:100%}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;background:#cfd4da;padding:10px;color:#111}.grid div{background:#fff;text-align:center;font-size:40px;padding-bottom:22px}.grid img{width:100%;display:block}`;
const size = async (page, width, height) => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { window.more.gfx.resize(); ok(); }))); };
/** `body` laid out on a page of its own and photographed. */
async function lay(page, body) {
  const sheet = await page.context().browser().newPage();
  await sheet.setViewportSize({ width: 1200, height: 800 });
  await sheet.setContent(`<style>${CSS}</style>${body}`);
  await sheet.waitForFunction(() => [...document.images].every((i) => i.complete));
  const jpg = await sheet.screenshot({ fullPage: true, type: 'jpeg', quality: 86 });
  await sheet.close();
  return `data:image/jpeg;base64,${jpg.toString('base64')}`;
}
const row = (src, name, l = '', r = '') => `<div class="row"><img src="${src}"><b>${name}</b><i class="l">${l}</i><i class="r">${r}</i></div>`;
const shot = (page, id, o) => page.evaluate(([a, b]) => window.more.pair(a, b), [id, o]);
/** A sheet of rows, today beside new: [label, kind, how it stands and is seen]. */
const pairs = (rows, height = 520) => async (page) => { await size(page, 1200, height); let body = ''; for (const [label, id, o] of rows) body += row(await shot(page, id, o), label, 'Today', 'New'); return lay(page, body); };
/** A sheet of the new ones alone, resting and working side by side. */
const work = (rows) => async (page) => { await size(page, 600, 560); let body = ''; for (const [label, id, o, a, b, does] of rows) body += `<div class="two">${row(await shot(page, id, { ...o, only: 'now', state: a }), '', label)}${row(await shot(page, id, { ...o, only: 'now', state: b }), '', does)}</div>`; return lay(page, body); };
const site = (place, i, o) => async (page) => {
  await size(page, 1200, 860);
  let body = '';
  for (const now of [false, true]) { const got = await page.evaluate((q) => window.more.site(q), { place, i, now, ...o }); body += row(got.url, '', now ? 'New' : 'Today'); console.log(now ? 'new' : 'today', now ? got.now : got.today); }
  return lay(page, body);
};
const LINES = [['Spitter', 'spitter', { span: 14, state: { pitch: 0.6, open: 0.5 } }], ['Hive', 'hive', { span: 46 }], ['Tall hive', 'tallhive', { span: 42 }], ['Egg sac', 'eggsac', { span: 42 }], ['Crawler', 'crawler', { span: 20 }], ['Crawler, laden', 'laden', { span: 20 }], ['Spore pod', 'pod', { span: 13 }], ['Bone spire', 'spire', { span: 46 }]];

export const SHEETS = {
  'nest-1': pairs([
    ['Spitter', 'spitter', { place: NEST, out: 2.9, from: 3.1, state: { pitch: 0.62, open: 0.35, charge: 0.12 } }],
    ['Egg sac', 'eggsac', { place: NEST, from: 4.7, out: 3.3 }],
    ['Hive', 'hive', { place: DESERT, out: 3.7, lift: 0.5 }],
    ['Tall hive', 'tallhive', { place: ICE, out: 3.5, lift: 0.65, gap: 0.8 }],
  ]),
  'nest-2': pairs([
    ['Crawler', 'crawler', { place: NEST, out: 3.4, up: 1.2, lift: 0.3, yaw: 2.2, gap: 0.9 }],
    ['Crawler, laden', 'laden', { place: NEST, out: 3.4, up: 1.2, lift: 0.3, yaw: 4.1, from: 3, gap: 0.9 }],
    ['Spore pod', 'pod', { place: NEST, out: 4.2, up: 1.6, lift: 0.6 }],
    ['Bone spire', 'spire', { place: NEST, out: 6.2, up: 1, lift: 1.3, yaw: 0.4 }],
  ]),
  'nest-work': work([
    ['Spitter', 'spitter', { place: NEST, out: 3, yaw: 1.2, lift: 0.5 }, { pitch: 0.35 }, { pitch: 0.75, open: 1, charge: 0.9 }, 'Spits'],
    ['Egg sac', 'eggsac', { place: NEST, out: 3.1, lift: 0.5 }, {}, { send: 1 }, 'Opens'],
    ['Hive', 'hive', { place: DESERT, out: 3.5, up: 1.6, lift: 0.6 }, {}, { send: 1 }, 'Swells'],
    ['Tall hive', 'tallhive', { place: ICE, out: 3.4, lift: 0.75, up: 1.6 }, {}, { send: 0.62 }, 'Swells'],
  ]),
  'nest-outlines': async (page) => { let cells = ''; for (const [label, id, o] of LINES) cells += `<div><img src="${await page.evaluate(([a, b]) => window.more.shape(a, 'now', b), [id, { yaw: 2, ...o }])}">${label}</div>`; return lay(page, `<div class="grid">${cells}</div>`); },
  nest: site({ biome: 'alien', seed: 5, sector: 9 }, 2, { out: 165, up: 72, fov: 52 }),
};
