// The owner's pictures of the final capitals, for a phone: node docs/mockups/capital-look/final/sheets.mjs <out dir> [a sheet's name …]
// Each sheet is a grid of pictures taken in the game's own renderer (final/stage.js), each with a plain label over it.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, save } from '../draw.mjs';
import { empty } from '../scenes.mjs';

const UP = (75 * Math.PI) / 180;
/** The looks at a capital: `[eye, look, fov]`, your ship's place and what it faces, the star's bearing. */
const VIEW = {
  side: { eye: [1150, 90, -20], look: [0, 40, -4], fov: 38, me: [640, 40, -120], to: [640, 40, -500], bearing: 0.9 },
  quarter: { eye: [600, 235, -770], look: [0, 10, -60], fov: 38, me: [400, 90, -560], to: [400, 80, -900], bearing: 0.95 },
  below: { eye: [-560, -205, 790], look: [25, 40, 10], fov: 42, me: [-390, -120, 560], to: [-300, -60, 0], bearing: -2.2 },
  bow: { eye: [330, 110, -770], look: [0, 0, -300], fov: 44, me: [240, 70, -640], to: [200, 40, -100], bearing: 0.95 },
};
const at = (view, ship, label, more = {}) => ({ ...VIEW[view], ships: [[ship]], label, ...more });
const three = (ship, name) => ({ cols: 1, cells: [at('side', ship, `${name}: FROM THE SIDE`), at('quarter', ship, `${name}: FROM THE FRONT`), at('below', ship, `${name}: FROM BELOW AND BEHIND`)] });
export const SHEETS = {
  axe: three('axe', 'AXE'),
  'axe-breaking-up': { cols: 1, cells: [
    at('quarter', 'axe', 'THE FORGE IS BROKEN: BLASTS CHASE YOU OUT', { eye: [560, 210, 560], look: [0, 70, -20], fov: 46, me: [330, 165, 350], to: [600, 210, 640], bearing: 2.4, dying: {
      tongues: [[0, 100, -300, 150], [90, 70, -230, 130], [-40, 110, -170, 120], [0, 40, 0, 200], [70, 40, 20, 160], [-60, 40, -20, 160]], trails: [[0, 90, -270, 330], [0, 60, 0, 260]], blasts: [[0, 70, -350, 5], [80, 80, -220, 5], [20, 120, -110, 4]] } }),
    at('quarter', 'axe', 'IT BREAKS WHERE ITS HULL IS JOINED', { eye: [640, 240, -760], look: [10, 50, -60], fov: 48, me: [330, 40, -640], to: [600, 60, -900], dying: {
      off: [[-10, -40, -185], [30, 25, -75], [0, -45, 15], [-10, 10, 105], [60, 115, 80]], turn: [[0.16, 0.14, 0.12], [-0.07, -0.1, -0.14], [0.1, 0.05, 0.22], [0.05, 0.08, 0.06], [-0.2, 0.34, -0.3]],
      tongues: [[0, 40, -330, 150], [110, 10, -330, 130], [40, 40, -270, 170], [130, 20, -260, 120], [0, 50, -110, 150], [50, 10, 0, 210], [-40, 20, 10, 190], [0, 90, 180, 170], [70, 130, 250, 190], [40, 210, 250, 150]], trails: [[0, 40, -300, 420], [0, 20, 10, 420], [30, 120, 230, 480]], blasts: [[40, 60, -250, 4], [-60, 60, 60, 3]] } }),
  ] },
  'axe-guns-raised': { cols: 1, cells: [
    at('quarter', 'axe', 'MAIN GUNS RAISED: FORWARD', { eye: [350, 190, -440], look: [10, 110, -190], fov: 50, me: [210, 120, -330], to: [0, 130, 100], lift: UP }),
    at('below', 'axe', 'MAIN GUNS RAISED: AFT', { eye: [-330, 260, 640], look: [0, 125, 290], fov: 50, me: [-220, 190, 520], to: [0, 130, 100], lift: UP }),
  ] },
};
Object.assign(SHEETS, {
  'talon-final': three('talon-prow', 'TALON'),
  'talon-stern-and-noses': { cols: 1, size: [1600, 700], cells: [
    at('below', 'talon-prow', 'THE STERN: FROM BELOW AND BEHIND', { fov: 34 }),
    at('below', 'talon-prow', 'THE STERN: STRAIGHT BEHIND', { eye: [0, 40, 1150], look: [0, 20, 300], fov: 30, me: [-420, -60, 700], to: [-300, 0, 0], bearing: -2.6 }),
    at('quarter', 'talon-cap', 'NOSE A: BOLTED CAP', { eye: [520, 190, -760], look: [0, 25, -170], fov: 32 }), at('quarter', 'talon-prow', 'NOSE B: RAKED PROW', { eye: [520, 190, -760], look: [0, 25, -170], fov: 32 }),
  ] },
  'talon-noses': { cols: 2, cells: [['cap', 'A. BOLTED CAP'], ['prow', 'B. RAKED PROW']].map(([n, w]) => at('quarter', `talon-${n}`, `${w}: FRONT`, { eye: [520, 190, -760], look: [0, 10, -170], fov: 38 })).concat([['cap', 'A. BOLTED CAP'], ['prow', 'B. RAKED PROW']].map(([n, w]) => at('side', `talon-${n}`, `${w}: SIDE`))) },
  'talon-guns-raised': { cols: 1, cells: [
    at('quarter', 'talon-prow', 'GUNS RAISED, SHUTTERS OPEN', { eye: [430, 250, -470], look: [10, 70, -40], fov: 50, me: [300, 130, -400], to: [0, 130, 100], lift: UP, open: 1 }),
    at('quarter', 'talon-prow', 'A SHUTTER ON ITS RAMS, THE SHIELD EMITTER UNDER IT', { eye: [315, 105, -110], look: [85, 80, 22], fov: 44, me: [215, 60, -20], to: [215, 60, 400], lift: UP, open: 1 }),
  ] },
  'talon-breaking-up': { cols: 1, cells: [
    at('quarter', 'talon-prow', 'BREAK A COUPLING AND ITS SHELL TEARS LOOSE', { eye: [640, 250, -520], look: [20, 70, -10], fov: 46, me: [260, 10, -160], to: [230, 5, 300], dying: {
      off: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [40, 105, 55], [0, 0, 0]], turn: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0.24, 0.14, -0.34], [0, 0, 0]],
      tongues: [[70, 45, -30, 130], [60, 45, 40, 140], [-60, 45, 10, 120], [20, 45, 0, 150]], trails: [[30, 60, 0, 240]], blasts: [[90, 45, -20, 4]] } }),
    at('quarter', 'talon-prow', 'THEN THE HULL BREAKS IN THREE', { eye: [700, 260, -760], look: [10, 50, -40], fov: 48, me: [350, 30, -640], to: [600, 60, -900], dying: {
      off: [[-10, -40, -130], [0, -20, 0], [10, -30, 110], [30, 95, -150], [-45, 150, 25], [70, 100, 130]], turn: [[0.14, 0.12, 0.1], [-0.05, -0.08, -0.14], [0.08, 0.1, 0.16], [-0.24, 0.16, -0.3], [0.2, -0.2, 0.36], [0.16, 0.26, -0.28]],
      tongues: [[0, 0, -270, 170], [30, 0, -230, 140], [0, -10, -130, 190], [30, 0, 120, 180], [0, -20, 140, 190], [20, 0, 240, 180], [-20, 0, 260, 150], [0, 110, 0, 130]], trails: [[0, 0, -250, 380], [0, 0, 130, 400], [0, 0, 250, 380]], blasts: [[30, 10, -190, 4], [0, 10, 190, 4]] } }),
  ] },
});
/** The two capitals at one scale: side-on, one over the other, and bow-on side by side; from so far off that near and far are the same size. */
const flat = (eye, wide, tall, ships, tags, label) => ({ label, ships, eye, look: [0, 0, 0], near: 8200, fov: (2 * Math.atan(tall / 2 / 9000) * 180) / Math.PI, bearing: 0.7, me: [0, 9000, 0], to: [0, 9000, -400], size: [1200, Math.round((1200 * tall) / wide)], tags: tags.map(([words, a, u]) => [words, 0.5 + a / wide, 0.5 - u / tall]) });
SHEETS['both-capitals'] = { cols: 1, cells: [
  flat([9000, 0, 0], 1080, 1090, [['talon-prow', [0, 270, 0]], ['axe', [0, -270, 0]]], [['TALON', 0, 45], ['HEGEMONY SHIP', 0, -515]], 'BOTH AT ONE SCALE: FROM THE SIDE'),
  flat([0, 0, -9000], 1080, 650, [['talon-prow', [260, -10, 0]], ['axe', [-260, -40, 0]]], [['TALON', -260, -295], ['HEGEMONY SHIP', 260, -295]], 'FROM THE FRONT'),
] };
/** Every big ship side-on at one scale, bow to the right: from so far off that near and far are the same size. `[name, words, along, up, where its words go (under its middle)]` */
const [TALL, WIDE, FAR] = [1720, 1590, 9000], ROW = [['talon-prow', 'TALON, 900 LONG', -305, 560, -290], ['axe', 'AXE, 900 LONG', -305, -10, -275], ['hiveark', 'HIVE-ARK, 880 LONG', -305, -560, -225], ['stormfort', 'STORM FORT', 505, 650, -175], ['dreadnought', 'DREADNOUGHT', 505, 330, -135], ['carrier', 'CARRIER', 505, 40, -150], ['maelstrom', 'MAELSTROM', 505, -240, -125]], YOU = [395, -545], CLOSE = 40;
SHEETS['line-up'] = { cols: 1, size: [1200, Math.round((1200 * TALL) / WIDE)], cells: [{
  label: 'ALL AT ONE SCALE', ships: ROW.map(([name, , along, up]) => [name, [0, up, -along]]), near: FAR - 800, eye: [FAR, 0, 0], look: [0, 0, 0], fov: (2 * Math.atan(TALL / 2 / FAR) * 180) / Math.PI, bearing: 0.9, me: [0, YOU[1], -YOU[0]], to: [0, YOU[1], -YOU[0] - 400],
  tags: [...ROW.map(([, words, along, up, under]) => [words, along, up + under]), ['YOUR FIGHTER', 505, -700], [`(and ${CLOSE} times larger)`, 505, -745]].map(([words, a, u]) => [words, 0.5 + a / WIDE, 0.5 - u / TALL]), ring: [0.5 + YOU[0] / WIDE, 0.5 - YOU[1] / TALL], inset: { eye: [FAR, YOU[1], -YOU[0]], look: [0, YOU[1], -YOU[0]], near: FAR - 800, fov: (2 * Math.atan(TALL / 2 / FAR / CLOSE) * 180) / Math.PI, at: [0.5 + 575 / WIDE, 0.5 - YOU[1] / TALL] },
}] };
const OLD = ['meridian', 'bastion', 'hiveark'], SKETCH = ['vigil'];

/** Shot `c` taken: a JPEG. */
export async function shoot(p, { ships: list, eye, look, fov, me, to, bearing, lift = 0, open: up = 0, dying, sky, near }) {
  await empty(p, { bearing, sky });
  for (const [name, pos = [0, 0, 0], yaw = 0, scale = 1] of list) await p.evaluate(([name, pos, yaw, scale, kind]) => { if (kind === 'game') ships.capital(name, pos, yaw); else if (kind === 'sketch') ships.put(name, pos, [0, yaw, 0]); else ships.warship(name, pos, [0, yaw, 0], name + pos, scale); }, [name, pos, yaw, scale, OLD.includes(name) ? 'game' : SKETCH.includes(name) ? 'sketch' : 'warship']);
  await p.evaluate((guns) => { for (const [key, g] of Object.entries(ships.S.ships)) if (g.userData.ship) ships.lay(key, { all: guns }); }, { pitch: lift, open: up }); // `open`: the Talon's shutters
  await p.evaluate(([me, to]) => ships.you(me, to, 20), [me, to]);
  if (dying) await p.evaluate(({ key, dying: { off, turn, tongues, trails, blasts }, me, to }) => { // its lamps out, burning, and in its pieces once `off` says where they are
    if (off) ships.breakUp(key, off, turn);
    ships.dial(key, { uWindow: 0, uLamp: 0.08 }); ships.flame(key, 0);
    ships.burn([{ key, wind: [0.1, 0.5, 1], k: 3, tongues, trails }]);
    for (const [x, y, z, size] of blasts) { ships.boom([x, y, z], size); ships.you(me, to, 7); }
  }, { key: list[0][0] + (list[0][1] ?? [0, 0, 0]), dying, me, to });
  return p.evaluate(({ near, ...v }) => { const { camera } = starwake.gfx, was = camera.near; camera.near = near ?? was; try { return ships.snap(v); } finally { camera.near = was; camera.updateProjectionMatrix(); } }, { eye, look, fov, near }); // `near`: far off, plates a hand apart would else flicker through each other
}
/** `cells` ({ label, url }; `tags` words on it, [words, across, down], `ring` a circle on it, `inset` that spot larger) on one sheet, `cols` across, `wide` pixels. */
export const compose = (p, cells, cols, wide = cols > 1 ? 1600 : 1200) => p.evaluate(async ({ cells, cols, wide }) => {
  const pictures = await Promise.all(cells.map(async ({ url }) => createImageBitmap(await (await fetch(url)).blob()))), w = Math.floor(wide / cols), bar = Math.round(w * 0.052), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const tall = pictures.map((b) => Math.round((w * b.height) / b.width)), rows = Math.ceil(cells.length / cols), high = Array.from({ length: rows }, (_, r) => bar + Math.max(...tall.slice(r * cols, r * cols + cols)));
  Object.assign(canvas, { width: w * cols, height: high.reduce((a, b) => a + b, 0) });
  g.fillStyle = '#16181c'; g.fillRect(0, 0, canvas.width, canvas.height); g.imageSmoothingQuality = 'high';
  g.font = `600 ${Math.round(bar * 0.62)}px -apple-system, Helvetica, Arial, sans-serif`; g.fillStyle = '#fff';
  for (const [i, b] of pictures.entries()) {
    const r = Math.floor(i / cols), x = (i % cols) * w, y = high.slice(0, r).reduce((a, h) => a + h, 0); g.fillText(cells[i].label, x + bar * 0.35, y + bar * 0.74); g.drawImage(b, x, y + bar, w - (cols > 1 ? 4 : 0), tall[i]);
    const { tags = [], ring, inset } = cells[i];
    g.save(); g.textAlign = 'center'; g.font = '600 30px -apple-system, Helvetica, Arial, sans-serif';
    for (const [words, u, v] of tags) g.fillText(words, x + u * w, y + bar + v * tall[i]);
    if (ring) { // a small circle round it, and the same spot larger in one beside it
      const at = ([u, v]) => [x + u * w, y + bar + v * tall[i]], [a, c] = at(ring), [A, C] = at(inset.at), R = 84, close = await createImageBitmap(await (await fetch(inset.url)).blob());
      g.save(); g.beginPath(); g.arc(A, C, R, 0, 7); g.clip(); g.drawImage(close, A - w / 2, C - tall[i] / 2, w, tall[i]); g.restore();
      g.strokeStyle = '#fff'; g.lineWidth = 2; for (const [X, Y, r] of [[a, c, 12], [A, C, R]]) { g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(a + 12, c); g.lineTo(A - R, C); g.stroke();
    }
    g.restore();
  }
  return canvas.toDataURL('image/jpeg', 0.86);
}, { cells, cols, wide });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [out, ...only] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const { p, close } = await open({ stage: 'final/stage.js', width: 1600, height: 900 });
  const stop = setTimeout(close, 540000);
  try {
    for (const [name, { cols, cells, wide, size = [1600, 900] }] of Object.entries(SHEETS)) {
      if (only.length && !only.includes(name)) continue;
      const done = [];
      for (const c of cells) { const [width, height] = c.size ?? size; await p.setViewportSize({ width, height }); await p.waitForTimeout(300); const url = await shoot(p, c), inset = c.inset && { at: c.inset.at, url: await shoot(p, { ...c, ...c.inset }) }; done.push({ ...c, url, inset }); };
      save(join(out, `${name}.jpg`), await compose(p, done, cols, wide));
      console.log(name);
    }
  } finally { clearTimeout(stop); await close(); }
}
