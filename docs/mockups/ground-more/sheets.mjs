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
const LAVA = { biome: 'lava', seed: 7, spot: [860, -700] }, ROCK = { biome: 'rocky', seed: 3, spot: [160, 120] };
/** A sheet of new machines: a big picture each as you come at it, your ship for size, then two or three close by, side by side. */
const machines = (list) => async (page) => {
  let body = '';
  const take = (l, o) => page.evaluate(([a, b]) => window.more.stand(a, b), [l, o]);
  for (const [name, id, wide, close] of list) {
    await size(page, 1200, 640);
    body += row(await take([[id, 0, 0, wide.yaw ?? 0, wide.state]], { fov: 50, ...wide }), '', name, wide.says);
    await size(page, 1200 / close.length, 480);
    body += `<div class="two" style="grid-template-columns:repeat(${close.length},1fr)">`;
    for (const c of close) body += row(await take([[id, 0, 0, c.yaw ?? 0, c.state]], { fov: 40, ...c }), '', c.says);
    body += '</div>';
  }
  return lay(page, body);
};
/** Two versions of one machine side by side, a row for each thing to compare: [what it shows, how the first is seen, how the second]. */
const versions = ([one, two], rows) => async (page) => {
  await size(page, 595, 470);
  let body = '<style>.v .row i{font-size:46px;bottom:14px}.v .row i.l{left:18px}.v .row i.r{top:10px;bottom:auto;right:22px;font-size:76px;font-weight:800}</style><div class="v">';
  for (const [says, a, b] of rows) { body += '<div class="two">'; for (const [n, id, { yaw = 0, state = {}, ...o }] of [[1, one, a], [2, two, b]]) body += row(await page.evaluate(([l, q]) => window.more.stand(l, q), [[[id, 0, 0, yaw, state]], { fov: 40, ...o }]), '', n === 1 ? says : '', String(n)); body += '</div>'; }
  return lay(page, `${body}</div>`);
};
const FIRING = { set: 1, yaw: 0.1, pitch: 0.7, charge: 0.25 }, AIR = { fov: 19, eye: [62, 118, 92], aim: [1, 4, -2], ship: [27, 34, 0], toward: [-30, 30, -90] }, HARD = { reach: 1, weld: 1, left: 2.6, time: 1 };
const LINES = [['Spitter', 'spitter', { span: 14, state: { pitch: 0.6, open: 0.5 } }], ['Hive', 'hive', { span: 46 }], ['Tall hive', 'tallhive', { span: 42 }], ['Egg sac', 'eggsac', { span: 42 }], ['Crawler', 'crawler', { span: 20 }], ['Crawler, laden', 'laden', { span: 20 }], ['Spore pod', 'pod', { span: 13 }], ['Bone spire', 'spire', { span: 46 }]];

const BLACK = [['Rocket truck, driving', 'rockettruck', {}], ['Rocket truck, firing', 'rockettruck', { state: { set: 1, yaw: 0.3 } }], ['Pop-up gun, shut', 'popup', {}], ['Pop-up gun, up', 'popup', { state: { up: 1, pitch: 0.5 } }], ['Repair rig, driving', 'rig', {}], ['Repair rig, working', 'rig', { state: { reach: 1 } }], ['Flak battery, laying', 'flakbattery', { state: { pitch: 0.5 } }], ['Flak battery, cooling', 'flakbattery', { state: { cool: 0.8, pitch: 1.36 } }]];

/** The smoke gun as it is first met, 600 off, and at half that, facing you and a quarter turned, in each side's paint. */
const far = async (page, bare = false) => {
  await size(page, 397, 215);
  let body = '';
  for (const off of [600, 300]) for (const yaw of [0, 0.8]) { body += '<div class="two" style="grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:4px">'; for (const [n, [side, place]] of [['hegemony', { ...DESERT, spot: [60, 780] }], ['compact', { ...DESERT, spot: [-840, -420] }], ['rogue', { ...ICE, spot: [-880, 700] }]].entries()) body += row(await page.evaluate(([l, o]) => window.more.stand(l, o), [[['smokegun', 0, 0, yaw, {}]], { place, side, eye: [0, off * 0.2, -off * 0.98], aim: [0, 7, 0], fov: 9 }]), '', n || yaw || bare ? '' : `${off} away`); body += '</div>'; }
  return `<div style="margin-bottom:10px">${body}</div>`;
};

/** The convoy: each vehicle as it is beside the new one, then the trucks and the train whole, from the air on the game's own road and rail. */
const convoy = async (page) => {
  const at = { ...DESERT }, pic = (id, side, o) => page.evaluate(([a, b]) => window.more.alone(a, b), [id, { place: at, side, ...o }]);
  let body = '';
  await size(page, 595, 400);
  for (const [name, id, side, fov] of [['Hauler', 'hauler', 'hegemony', 31], ['Tanker', 'tanker', 'compact', 31], ['Goods wagon', 'goods', 'compact', 38], ['Tank wagon', 'fuel', 'hegemony', 38]]) body += `<div class="two">${row(await pic(id, null, { fov }), '', name, body ? '' : 'Today')}${row(await pic(id, side, { fov }), '', '', body ? '' : 'New')}</div>`;
  await size(page, 1200, 680);
  body += row(await page.evaluate(() => window.more.road('trucks', { out: 62, up: 56, fov: 46 })), '', 'Hegemony, by road');
  return lay(page, body + row(await page.evaluate(() => window.more.road('train', { out: 66, up: 58, fov: 46 })), '', 'Compact, by rail'));
};

export const SHEETS = {
  convoy,
  'smoke-far': async (page) => lay(page, await far(page, true)),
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
  'defence-1': machines([
    ['Rocket truck', 'rockettruck', { place: DESERT, state: { set: 1, yaw: 0.35, pitch: 0.7, charge: 0.3 }, yaw: 2.9, act: 'rockets', eye: [32, 30, 66], aim: [6, 24, 0], fov: 46, ship: [14, 36, 26], toward: [6, 20, -60], says: 'Fires' }, [
      { place: DESERT, state: { drive: 0.2 }, eye: [-20, 10, -25], aim: [0, 3.6, 0], says: 'Drives' },
      { place: DESERT, state: { set: 1, yaw: 0.3, charge: 0.45 }, eye: [-21, 12, -26], aim: [0, 6.5, 0], says: 'Stands, fans out' }]],
    ['Pop-up gun', 'popup', { place: LAVA, state: { up: 1, yaw: -2.1, pitch: 0.5, kick: 0.4 }, act: 'shot', eye: [21, 23, 50], aim: [10, 16, 0], fov: 46, ship: [24, 27, 8], toward: [-10, 22, -60], says: 'Fires' }, [
      { place: LAVA, state: {}, eye: [-17, 13, -21], aim: [0, 3, 0], says: 'Shut' },
      { place: LAVA, state: { up: 0.56 }, eye: [-17, 13, -21], aim: [0, 6, 0], says: 'Rises' },
      { place: LAVA, state: { up: 1, yaw: 0.35, pitch: 0.45, charge: 0.7 }, eye: [-17, 13, -21], aim: [0, 6, 0], says: 'Takes aim' }]],
  ]),
  'defence-2': machines([
    ['Repair rig', 'rig', { place: ICE, state: { reach: 1, weld: 1, yaw: 0.1 }, yaw: 2.2, act: 'weld', mends: true, eye: [12, 19, 48], aim: [-5, 9, 4], fov: 42, ship: [9, 20, 14], toward: [0, 14, -30], says: 'Mends a gun' }, [
      { place: ICE, state: { drive: 0.2 }, eye: [-21, 12, -25], aim: [0, 6, 0], says: 'Drives' },
      { place: ICE, state: { reach: 1, weld: 1, yaw: 0.45 }, act: 'weld', eye: [-31, 13, -20], aim: [-2, 7.5, -4], says: 'Reaches, welds' }]],
    ['Flak battery', 'flakbattery', { place: DESERT, state: { pitch: 0.55, kick: 0.6, cool: 0.98 }, act: 'wall', eye: [12, 92, -258], aim: [12, 63, -100], fov: 54, ship: [13, 83, -222], toward: [12, 74, -128], roll: -0.3, says: 'Fires a wall, one gap' }, [
      { place: DESERT, state: { pitch: 0.5, lit: 0.62 }, eye: [-31, 15, -40], aim: [0, 9.5, -2], says: 'Barrels light in turn' },
      { place: DESERT, state: { cool: 0.8, pitch: 1.36, time: 1 }, act: 'cool', eye: [27, 18, 40], aim: [0, 13, 0], says: 'Cools, breeches open' }]],
  ]),
  'defence-outlines': async (page) => { let cells = ''; for (const [label, id, o] of BLACK) cells += `<div><img src="${await page.evaluate(([a, b]) => window.more.shape(a, 'new', b), [id, { yaw: 2.2, span: 38, up: 0.45, ...o }])}">${label}</div>`; return lay(page, `<div class="grid">${cells}</div>`); },
  carriers: versions(['sled', 'split'], [
    ['Moving', { place: DESERT, floats: 1, eye: [-21, 13, -28], aim: [0, 4.5, -1] }, { place: DESERT, eye: [-20, 13, -27], aim: [0, 3.5, -1] }],
    ['Fires', { place: DESERT, state: FIRING, yaw: 2.9, salvoes: 0.95, fov: 46, eye: [20, 17, 42], aim: [1, 13, 4] }, { place: DESERT, state: FIRING, yaw: 2.9, salvoes: 0.95, fov: 46, eye: [20, 17, 42], aim: [1, 13, 4] }],
    ['From the air', { place: DESERT, ...AIR, yaw: 0.5, state: FIRING }, { place: DESERT, ...AIR, yaw: 0.5, state: FIRING }],
    ['The joint, packed', { place: DESERT, floats: 1, fov: 34, eye: [16, 21, 17], aim: [0, 6.5, 1] }, { place: DESERT, fov: 34, eye: [16, 20, 13], aim: [0, 5, -1] }],
    ['The joint, fanned', { place: DESERT, state: FIRING, fov: 34, eye: [15, 24, 20], aim: [0, 8, 0] }, { place: DESERT, state: FIRING, fov: 34, eye: [15, 24, 20], aim: [0, 8.5, 1] }],
  ]),
  menders: versions(['tender', 'hand'], [
    ['Moving', { place: ICE, floats: 1, eye: [-24, 19, -30], aim: [0, 3, 0] }, { place: ICE, eye: [-20, 14, -26], aim: [0, 3.5, 0] }],
    ['Mends', { place: ICE, state: HARD, gun: 0.8, weld: 0.3, floats: 0.8, eye: [-24, 17, -30], aim: [0, 5, 0] }, { place: ICE, state: HARD, gun: 0.8, weld: 0.3, eye: [-36, 18, -24], aim: [0, 5, -9] }],
    ['Scars close', { place: ICE, state: { ...HARD, left: 2.15, time: 3 }, gun: 0.22, weld: 0.5, floats: 0.8, eye: [-24, 17, -30], aim: [0, 5, 0] }, { place: ICE, state: { ...HARD, left: 2.15, time: 3 }, gun: 0.22, weld: 0.5, eye: [-36, 18, -24], aim: [0, 5, -9] }],
    ['From the air', { place: ICE, ...AIR, yaw: 0.6, state: HARD, gun: 0.5, weld: 0.3, floats: 0.8 }, { place: ICE, ...AIR, yaw: 0.6, state: HARD, gun: 0.5, weld: 0.3 }],
    ['The joints', { place: ICE, state: HARD, gun: 0.4, fov: 30, eye: [25, 20, -9], aim: [6, 7, 1] }, { place: ICE, state: HARD, gun: 0.4, fov: 30, eye: [18, 21, 8], aim: [1, 6, -7] }],
['Five mends left', { place: ICE, floats: 1, eye: [3, 27, 38], aim: [0, 3, 1] }, { place: ICE, eye: [2, 21, 27], aim: [0, 2.5, 0] }],
    ['None left: spent', { place: ICE, state: { left: 0, spent: 1, reach: 1 }, eye: [3, 27, 38], aim: [0, 1.5, 1] }, { place: ICE, state: { left: 0, spent: 1, reach: 1 }, eye: [2, 21, 27], aim: [0, 2.5, 0] }],
  ]),
  smoke: async (page) => {
    const take = (l, o) => page.evaluate(([a, b]) => window.more.stand(a, b), [l, o]), still = (o) => page.evaluate((q) => window.more.smokeStill(q), o);
    await size(page, 595, 470);
    let body = `<div class="two">${row(await take([['smokegun', 0, 0, 0.75, {}]], { place: DESERT, eye: [-19, 17, -30], aim: [0, 7, 0], fov: 46 }), '', 'Loaded')}${row(await take([['smokegun', 0, 0, 0.4, { load: 0, kick: 0.6 }]], { place: ICE, side: 'compact', act: 'smoke', eye: [-42, 12, 13], aim: [-3, 17, -9], fov: 60 }), '', 'Fires')}</div>`;
    await size(page, 1200, 620);
    body += await far(page);
    await size(page, 1200, 620);
    body += row(await still({ age: 1.8, eye: [-105, 12, 95], aim: [6, -8, 0], ship: [-52, -6, 22], fov: 50 }), '', 'The cloud');
    body += row(await page.evaluate(() => window.more.smokeAt(5.4, '')), '', 'Inside');
    body += row(await still({ which: 1, age: 1.9, eye: [-60, 6, 190], aim: [70, 0, 0], ship: [-46, -8, 60], fov: 58 }), '', 'Torn by wind');
    await size(page, 1200, 500);
    return lay(page, body + row(await still({ shot: true, eye: [-30, 12, 70], aim: [0, -4, 10], ship: [-11, -7, 42], fov: 44 }), '', 'Shot down: a small puff'));
  },
  // The five new defences as each side paints them, each on ground it stands out on, all about to do their work.
  paints: async (page) => {
    await size(page, 397, 330);
    const S = { set: 1, yaw: 0.2, pitch: 0.7, charge: 0.6 }, rows = [
      ['Rocket carrier', 'split', { state: S, eye: [-20, 14, -29], aim: [0, 6, 0] }], ['Pop-up gun', 'popup', { state: { up: 1, yaw: 0.35, pitch: 0.45, charge: 0.7 }, eye: [-17, 13, -23], aim: [0, 6.5, 0] }],
      ['Repair rig', 'hand', { state: { left: 5 }, yaw: 2.4, eye: [-19, 17, -25], aim: [0, 3, 0] }], ['Repair rig, at work', 'hand', { state: { reach: 1, weld: 1, left: 3, time: 1 }, weld: 0.3, yaw: 1.2, eye: [-19, 20, -29], aim: [-3, 3, -1] }],
      ['Flak battery', 'flakbattery', { state: { pitch: 0.5, lit: 0.62 }, eye: [-31, 15, -40], aim: [0, 9.5, -2] }], ['Smoke gun', 'smokegun', { state: { charge: 0.7, time: 0.07 }, yaw: 0.95, eye: [-23, 18, -33], aim: [-1, 7, 0] }]];
    let body = '<style>.p .two{grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:4px}.p .row i{font-size:36px;bottom:12px}.p .row i.l{left:14px;white-space:nowrap}.p .row b{top:14px;bottom:auto;font-size:40px}</style><div class="p">';
    for (const [n, [name, id, { yaw = 0, state, ...o }]] of rows.entries()) { body += '<div class="two">'; for (const [m, [side, place]] of [['hegemony', DESERT], ['compact', ROCK], ['rogue', ICE]].entries()) body += row(await page.evaluate(([l, q]) => window.more.stand(l, q), [[[id, 0, 0, yaw, state]], { fov: 40, place, side, ...o }]), n ? '' : ['Hegemony', 'Compact', 'Rogue'][m], m ? '' : name); body += '</div>'; }
    return lay(page, `${body}</div>`);
  },
  'nest-outlines': async (page) => { let cells = ''; for (const [label, id, o] of LINES) cells += `<div><img src="${await page.evaluate(([a, b]) => window.more.shape(a, 'now', b), [id, { yaw: 2, ...o }])}">${label}</div>`; return lay(page, `<div class="grid">${cells}</div>`); },
  nest: site({ biome: 'alien', seed: 5, sector: 9 }, 2, { out: 165, up: 72, fov: 52 }),
};
