// The sheets for a phone: big pictures, a word or two on each. Every sheet is a function of the page that draws the
// pictures (stage.js's `window.ground`), and gives back one JPEG.
const DESERT = { biome: 'desert', seed: 9, spot: [-980, 280] }, ICE = { biome: 'ice', seed: 11, spot: [-200, 880] }, ROCKY = { biome: 'rocky', seed: 11, spot: [-20, -20] }, LAVA = { biome: 'lava', seed: 7, spot: [860, -700] };
const CSS = `*{margin:0;box-sizing:border-box}body{width:1200px;background:#0c0f14;font:700 46px/1 -apple-system,Helvetica,Arial,sans-serif;color:#fff}
.row{position:relative;margin-bottom:10px}.row img{display:block;width:1200px}.row b,.row i{position:absolute;font-style:normal;text-shadow:0 2px 10px #000,0 0 4px #000}
.row b{left:0;right:0;bottom:16px;text-align:center}.row i{bottom:18px;font-size:34px;font-weight:600;opacity:.92}.row .l{left:28px}.row .r{right:28px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;background:#cfd4da;padding:10px;color:#111}.grid div{background:#fff;text-align:center;font-size:34px;padding-bottom:20px}.grid img{width:100%;display:block}`;
/** The page at another size, its picture with it. */
const size = async (page, width, height) => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { window.ground.gfx.resize(); ok(); }))); };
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
/** A sheet of rows, today beside new: [label, kind, how it stands and is seen]. */
const pairs = (rows, height = 520) => async (page) => {
  await size(page, 1200, height);
  let body = '';
  for (const [label, id, o] of rows) body += `<div class="row"><img src="${await page.evaluate(([a, b]) => window.ground.pair(a, b), [id, o])}"><b>${label}</b><i class="l">Today</i><i class="r">New</i></div>`;
  return lay(page, body);
};
const site = (place, i, o) => async (page) => {
  await size(page, 1200, 860);
  let body = '';
  for (const now of [false, true]) { const got = await page.evaluate((q) => window.ground.site(q), { place, i, now, ...o }); body += `<div class="row"><img src="${got.url}"><i class="l">${now ? 'New' : 'Today'}</i></div>`; console.log(now ? 'new' : 'today', now ? got.now : got.today); }
  return lay(page, body);
};
export const OUTLINES = [['Flak', 'flak'], ['Quad flak', 'quad'], ['Missiles', 'battery'], ['Beam tower', 'beamtower'], ['Mortar', 'mortar'], ['Point defence', 'pointdef'], ['Radar', 'radar'], ['Generator', 'generator'], ['Low generator', 'bowl'], ['Fuel', 'tank'], ['Silo', 'silo'], ['Bunker', 'bunker'], ['Wall', 'wall'], ['Hauler', 'truck'], ['Tanker', 'tanker'], ['Goods wagon', 'railcar'], ['Tank wagon', 'railtank'], ['Mast', 'mast']];
const SPAN = { generator: 40, bowl: 40, silo: 42, mast: 52, wall: 36 }, YAW = { radar: 2.6, silo: 1.2, bunker: 0.5, wall: 0.4, truck: 1.9, tanker: 1.9 };

export const SHEETS = {
  'guns-1': pairs([
    ['Flak gun', 'flak', { place: DESERT, out: 3.9 }],
    ['Quad flak gun', 'quad', { place: ICE }],
    ['Missile battery', 'battery', { place: DESERT, yaw: 2.35, out: 3.9, state: { lids: [1, 1, 1], charge: 0.45 } }],
    ['Mine mortar', 'mortar', { place: ICE, state: { charge: 1 } }],
  ]),
  'guns-2': pairs([
    ['Beam tower', 'beamtower', { place: DESERT, out: 2.7, lift: 0.6, up: 1.1, gap: 0.7, state: { charge: 0.75 } }],
    ['Point defence', 'pointdef', { place: ICE, out: 3.3, gap: 0.9 }],
    ['Radar', 'radar', { place: DESERT, out: 2.7, lift: 0.52, gap: 0.75 }],
    ['Shield generator', 'generator', { place: ICE, out: 3.5, lift: 0.75, up: 1.3, gap: 0.8 }],
    ['Low shield generator', 'bowl', { place: DESERT, out: 3.6, lift: 0.5 }],
  ]),
  buildings: pairs([
    ['Fuel store', 'tank', { place: ICE, out: 3.2 }],
    ['Silo', 'silo', { place: DESERT, yaw: 1.5, out: 4.4, lift: 0.85 }],
    ['Bunker', 'bunker', { place: ICE, yaw: 4.6, out: 3 }],
    ['Blast wall', 'wall', { place: DESERT, yaw: 0.7, out: 3 }],
    ['Radio mast', 'mast', { place: ICE, out: 3.6, lift: 0.95, up: 1.1, gap: 0.5 }],
  ]),
  convoy: pairs([
    ['Hauler', 'truck', { place: ICE, out: 2.9, up: 1.1, lift: 0.2 }],
    ['Tanker', 'tanker', { place: DESERT, out: 2.9, up: 1.1, lift: 0.2 }],
    ['Goods wagon', 'railcar', { place: ICE, out: 2.9, up: 1.1, lift: 0.2 }],
    ['Tank wagon', 'railtank', { place: DESERT, out: 2.9, up: 1.1, lift: 0.2 }],
  ], 470),
  // The Compact's own paint, seen from the shaded side on the darkest ground there is.
  'dark-side': pairs([
    ['Compact flak gun', 'flak', { place: LAVA, side: 'compact', from: 3, out: 3.9 }],
    ['Compact missiles', 'battery', { place: LAVA, side: 'compact', from: 3, yaw: 2.35, out: 3.9, state: { lids: [1, 1, 1], charge: 0.45 } }],
    ['Hegemony point defence', 'pointdef', { place: ROCKY, from: 0, yaw: 2.5, gap: 0.9 }],
    ['Hegemony mortar', 'mortar', { place: ROCKY, from: 0, state: { charge: 1 } }],
  ]),
  outlines: async (page) => {
    let cells = '';
    for (const [label, id] of OUTLINES) cells += `<div><img src="${await page.evaluate(([a, o]) => window.ground.shape(a, 'new', o), [id, { span: SPAN[id] ?? 24, w: 760, h: 560, up: 0.5, yaw: YAW[id] ?? 2.0 }])}">${label}</div>`;
    return lay(page, `<div class="grid">${cells}</div>`);
  },
  site: site({ biome: 'lava', seed: 7, sector: 16 }, 1, { out: 215, up: 95, fov: 55 }),
};
