// The owner's pictures of the four shapes, for a phone: node docs/mockups/capital-look/talons/sheets.mjs <out dir> [a sheet's name …]
// Taken in the game's own renderer (stage.js), laid out by the final ships' sheets (../final/sheets.mjs).
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { open, save } from '../draw.mjs';
import { compose } from '../final/sheets.mjs';
import { empty } from '../scenes.mjs';

const UP = (75 * Math.PI) / 180;
export const NAMES = [['decks', 'A. WING DECKS'], ['mantles', 'B. ARMOUR MANTLES'], ['gundeck', 'C. HIGH GUN DECK'], ['outriggers', 'D. OUTRIGGERS']];
const VIEW = {
  side: { eye: [1180, 90, -10], look: [0, 55, -4], fov: 36, me: [640, 40, -120], to: [640, 40, -500], bearing: 0.9 },
  quarter: { eye: [650, 280, -800], look: [0, 45, -45], fov: 40, me: [400, 90, -560], to: [400, 80, -900], bearing: 0.95 },
  below: { eye: [-580, -230, 790], look: [15, 75, 5], fov: 45, me: [-390, -120, 560], to: [-300, -60, 0], bearing: -2.2 },
};
const see = (view, ship, label, more = {}) => ({ ...VIEW[view], ships: [[ship]], label, ...more });
const OPEN = { shutters: { open: 1 } };
export const SHEETS = {
  'four-side-by-side': { cols: 2, cells: NAMES.map(([id, name]) => see('quarter', id, name)) },
  'four-side-and-below': { cols: 2, cells: NAMES.flatMap(([id, name]) => [see('side', id, `${name}: SIDE`), see('below', id, `${name}: BELOW`)]) },
  ...Object.fromEntries(NAMES.map(([id, name]) => [id, { cols: 1, cells: [
    see('side', id, `${name}: SIDE`), see('quarter', id, `${name}: FRONT`), see('below', id, `${name}: BELOW AND BEHIND`),
    ...(id === 'mantles' ? [see('quarter', id, `${name}: SHUTTERS OPEN, SHIELD UP`, { laid: OPEN })] : []),
  ] }])),
};
/** Side-on at one scale, bow to the right, from so far off that near and far are the same size. `[name, words, along, up, where its words go (under its middle)]` */
const [WIDE, TALL, FAR] = [2080, 2560, 9000], ROW = [['meridian', 'TODAY', -520, 940, -330], ['talon-prow', 'BLADE TALON', 520, 940, -330], ['decks', 'A. WING DECKS', -520, 290, -290], ['mantles', 'B. ARMOUR MANTLES', 520, 290, -290], ['gundeck', 'C. HIGH GUN DECK', -520, -380, -290], ['outriggers', 'D. OUTRIGGERS', 520, -380, -290], ['axe', 'HEGEMONY SHIP', 0, -950, -290]];
SHEETS['one-scale'] = { cols: 1, size: [1200, Math.round((1200 * TALL) / WIDE)], cells: [{
  label: 'ALL AT ONE SCALE', ships: ROW.map(([name, , along, up]) => [name, [0, up, -along]]), near: FAR - 800, eye: [FAR, 0, 0], look: [0, 0, 0], fov: (2 * Math.atan(TALL / 2 / FAR) * 180) / Math.PI, bearing: 0.9, me: [0, -1190, 900], to: [0, -1190, 500],
  tags: ROW.map(([, words, along, up, under]) => [words, 0.5 + along / WIDE, 0.5 - (up + under) / TALL]),
}] };

/** One picture: `ships` stood, their guns and shutters `laid` or their batteries at `lift`, your ship at `me`. */
export async function shoot(p, { ships: list, eye, look, fov, me, to, bearing, lift, laid, near }) {
  await empty(p, { bearing });
  for (const [name, pos = [0, 0, 0], yaw = 0] of list) await p.evaluate(([name, pos, yaw, guns]) => { if (name === 'meridian') return void ships.capital(name, pos, yaw); ships.warship(name, pos, [0, yaw, 0], name); if (guns) ships.lay(name, guns); }, [name, pos, yaw, laid ?? (lift && { all: { pitch: lift } })]);
  await p.evaluate(([me, to]) => ships.you(me, to, 20), [me, to]);
  return p.evaluate(({ near, ...v }) => { const { camera } = starwake.gfx, was = camera.near; camera.near = near ?? was; try { return ships.snap(v); } finally { camera.near = was; camera.updateProjectionMatrix(); } }, { eye, look, fov, near });
}

const [out, ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { p, close } = await open({ stage: 'talons/stage.js', width: 1600, height: 900 }), stop = setTimeout(close, 540000);
try {
  for (const [name, { cols, cells, size = [1600, 900] }] of Object.entries(SHEETS)) {
    if (only.length && !only.includes(name)) continue;
    await p.setViewportSize({ width: size[0], height: size[1] });
    await p.waitForTimeout(300);
    const done = [];
    for (const c of cells) done.push({ ...c, url: await shoot(p, c) });
    save(join(out, `${name}.jpg`), await compose(p, done, cols));
    console.log(name);
  }
} finally { clearTimeout(stop); await close(); }
