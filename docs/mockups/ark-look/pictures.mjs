// The ship's picture: node docs/mockups/ark-look/pictures.mjs <today.html> <out folder>
// One portrait sheet from the running game built with the new ark (build.mjs), posed by stage.mjs: from the side
// with a Meridian and your ship for scale, its bow, as you meet it from behind your ship, what you hunt on it, and
// today's from the same places. --bare leaves out every word, for a reader who has been told nothing.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildArk } from './build.mjs';
import { PLAN as plan, SHIFT } from './ark.js';
import { PerspectiveCamera, Vector3 } from 'three';
import * as stage from './stage.mjs';

const [today, out, ...flags] = process.argv.slice(2), bare = flags.includes('--bare');
mkdirSync(out, { recursive: true });
const built = async (state) => { const file = join(out, `ark-${state}.html`); await buildArk(file, state); return file; };
const out_ = (p, n, d) => { const l = Math.hypot(...n); return p.map((v, i) => v + (n[i] / l) * d); };
/** A place on the ship from 350 off, a little to its side. */
const hunt = (pos, n, tilt) => ({ eye: out_(pos, n.map((v, i) => v / Math.hypot(...n) + tilt[i]), 350), at: pos, fov: 17 });
const HUNT = [
  ['Sac bay (launches raiders)', hunt(...plan.sacs[2].map((v, i) => (i ? [v, 0, 0] : v)), [0, 0.25, -0.5])],
  ['Spitter (gun)', hunt(...plan.spitters[4], [0.5, 0.2, -0.3])],
  ['Veil gland (shield)', hunt(...plan.glands[2], [0.5, 0, -0.4])],
  ['Nerve knot', hunt(...plan.knots[2].slice(0, 2), [0.5, 0, -0.4])],
  ['Engines', { eye: [190, 110, 760], at: [20, 10, 420], fov: 34 }],
  ['Maw (friends land, the finisher flies in)', { eye: [110, 20, -760 + SHIFT], at: [0, -30, -400 + SHIFT], fov: 36 }],
];
const YOU = [140, 70, -560], SIDE = { eye: [900, 50, -30], at: [0, -150, -30], fov: 66 }, BOW = { eye: [470, 190, -760], at: [10, -10, -120], fov: 50 };
const DARK = { sun: [0.75, 0.45, -0.5] }, BRIGHT = { sun: [-0.72, 0.42, 0.5] }; // toward the star: over your shoulder, then behind the ark
const MEET = [[520, 95, -640], [60, 0, -60]], MEET_BRIGHT = [[640, 60, -420], [40, 0, -20]];

async function shoot(browser, file, all) {
  const got = {}, frames = {};
  const at = async (size, env, light, then) => {
    const tab = await stage.open(browser, file, size, 2);
    await stage.berth(tab, env, light);
    await then(tab);
    await tab.close();
  };
  await at([540, 410], 'belt', { ...DARK, beside: [0, -390, 0] }, async (tab) => { await stage.chase(tab, YOU, [140, 60, 600]); got.side = await stage.picture(tab, SIDE); });
  await at([540, 340], 'belt', DARK, async (tab) => {
    await stage.chase(tab, ...MEET); got.meet = await stage.picture(tab, { free: false });
    await stage.chase(tab, [900, 400, 900], [900, 400, 2000]); got.bow = await stage.picture(tab, BOW);
  });
  await at([540, 340], 'corona', BRIGHT, async (tab) => { await stage.chase(tab, ...MEET_BRIGHT); got.star = await stage.picture(tab, { free: false }); });
  if (all) await at([360, 240], 'belt', DARK, async (tab) => {
    await stage.chase(tab, [900, 400, 900], [900, 400, 2000]);
    for (const [name, view] of HUNT) got[name] = await stage.picture(tab, view);
    got.cut = await stage.picture(tab, { eye: [900, 60, 0], at: [0, 0, 0], fov: 52, flat: true });
    got.cutBow = await stage.picture(tab, { eye: [620, 260, -760], at: [0, 0, 0], fov: 52, flat: true });
  });
  return got;
}
/** The ship improved, hurt (its middle's parts broken in the sim) and coming apart (its pieces moved: the game's own break-up is not built for it yet). */
async function others(browser) {
  const got = {}, view = { eye: [600, 230, 520], at: [20, -10, 60], fov: 50 };
  for (const [state, then] of [['improved', view], ['plain', { eye: [640, 200, -330], at: [0, 0, -20], fov: 50 }], ['parting', { eye: [760, 200, -560], at: [0, 0, 0], fov: 50 }]]) {
    const tab = await stage.open(browser, await built(state), [540, 340], 2);
    await stage.berth(tab, 'belt', state === 'improved' ? { sun: [0.75, 0.45, 0.5] } : DARK);
    await stage.chase(tab, [900, 400, 900], [900, 400, 2000]);
    if (state === 'plain') await stage.hurt(tab, 1);
    if (state === 'parting') await stage.bare(tab);
    got[state === 'plain' ? 'hurt' : state] = await stage.picture(tab, { ...then, lone: state === 'parting' });
    await tab.close();
  }
  return got;
}
const browser = await stage.launch();
try {
  const eye = new PerspectiveCamera(SIDE.fov, 540 / 410, 1, 5000);
  eye.position.set(...SIDE.eye); eye.lookAt(...SIDE.at); eye.updateMatrixWorld();
  const spot = new Vector3(...YOU).project(eye), you = [50 + spot.x * 50, 50 - spot.y * 50];
  const next = await shoot(browser, await built('plain'), true), was = await shoot(browser, today, false);
  const states = bare ? {} : await others(browser);
  for (const [k, url] of Object.entries({ ...next, ...states })) if (/^[a-zA-Z]+$/.test(k)) writeFileSync(join(out, `c-${k}.png`), stage.bytes(url));
  const label = (t) => (bare || !t ? '' : `<b>${t}</b>`), fig = (url, t, w = 1080, more = '') => `<figure style="width:${w}px"><img src="${url}">${label(t)}${more}</figure>`;
  const page = await browser.newPage({ viewport: { width: 1080, height: 1600 } });
  await page.setContent(`<style>
    body{margin:0;background:#0b0c10;color:#e8e6e0;font:26px/1.35 system-ui,sans-serif;width:1080px}
    header{padding:30px 32px 24px}h1{margin:0;font-size:62px;line-height:1.1}h1 i{font-style:normal;color:#7fd6b4;margin-right:18px}p{margin:10px 0 0;font-size:29px;color:#c4c2bc}
    h2{font-size:32px;margin:26px 32px 12px}figure{margin:0 0 6px;position:relative}img{width:100%;display:block}
    b{position:absolute;left:14px;top:10px;background:#0b0c10cc;padding:4px 12px;border-radius:6px;font-weight:600;font-size:26px}
    .you{position:absolute;width:24px;height:24px;margin:-14px 0 0 -14px;border:2px solid #fff;border-radius:50%}
    .tiny{position:absolute;right:16px;top:12px;width:100px}
    .row{display:flex;gap:6px;flex-wrap:wrap}.row b{font-size:21px;left:8px;top:8px;padding:2px 9px}.white{background:#fff}
  </style>${bare ? '' : `<header><h1><i>C</i>The three prows</h1><p>Three wrecks of three wars, bound into one ship by the hull that would not stop growing. The mouth sits deep between their prows.</p></header>`}
  ${fig(next.side, 'From 900 away. Below it: the Compact’s Meridian. The ring marks you, a speck.', 1080, `<i class="you" style="left:${you[0]}%;top:${you[1]}%"></i>`)}
  ${fig(next.bow, 'Its bow')}
  ${fig(next.meet, 'As you meet it, on a dark sky')}
  ${fig(next.star, 'With a bright star behind it')}
  ${bare ? '' : `<h2>What you hunt, from 350 away</h2>`}<div class="row">${HUNT.map(([n]) => fig(next[n], n, 537)).join('')}</div>
  ${bare ? '' : `<h2>With each part improved in the Capital tab</h2>${fig(states.improved, 'More sacs, a fourth engine, a lit back, longer claws')}<h2>Hurt, and at its end</h2>${fig(states.hurt, 'Its middle dead')}${fig(states.parting, 'It comes apart as the three ships it was')}`}
  ${bare ? '' : `<h2>As a black shape, and today’s ark from the same places</h2>`}<div class="row">${fig(next.cut, '', 537, `<img class="tiny" src="${next.cut}">`)}${fig(next.cutBow, '', 537)}${bare ? '' : fig(was.side, 'Today', 537) + fig(was.meet, 'Today', 537)}</div>`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `c${bare ? '-bare' : ''}.png`), fullPage: true });
} finally { await browser.close(); }
