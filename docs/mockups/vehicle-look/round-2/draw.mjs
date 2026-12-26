// Draws the second round's pictures: node docs/mockups/vehicle-look/round-2/draw.mjs <out dir> [D] [E] [F] [seat] [outlines] [facts]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytes, onYard } from './bench.mjs';
import { burst, skyFlak, smoke, work } from './works.js';

const [out, ...asked] = process.argv.slice(2), wants = (n) => !asked.length || asked.includes(n), NAVY = { compact: 'Compact', hegemony: 'Hegemony' }, KINDS = ['tank', 'siege', 'flak'], WORDS = { tank: 'Tank', siege: 'Siege gun', flak: 'Flak track' };
export const TITLES = { D: 'D. Breakers', E: 'E. Lances', F: 'F. Stalkers' };
const FIRST = { D: 'hegemony', E: 'compact', F: 'hegemony' }, SAYS = {
  D: { tank: 'Tank: one huge gun, missiles, a ram', siege: 'Siege gun: legs down, barrel out, firing', flak: 'Flak track: two spinning drums' },
  E: { tank: 'Tank: a split gun that fires a beam', siege: 'Siege gun: claws in, its coils light one by one', flak: 'Flak track: two wings of five barrels' },
  F: { tank: 'Tank: two great guns, missiles', siege: 'Siege gun: unfolds, digs in, opens its claw', flak: 'Flak track: four arms, shells in a drum' },
};
mkdirSync(out, { recursive: true });
/** How each stands for its portrait: when, its orders, then the eye's [right, up, back] from it, where it looks and how wide. */
const POSE = {
  tank: { D: [1.3, { aim: 0.42, light: [-1.3, 0.55] }, [-13.5, 10.5, 19.5], [-2.2, 3.9, 0], 43], E: [1.42, { aim: 0.16, light: [-1.3, 0.55] }, [-13, 13.5, 20], [-3.6, 2.4, 0], 44], F: [1.27, { aim: 0.42, up: 0.1, light: [-1.3, 0.55] }, [-15, 10.5, 22], [-1.6, 4.6, 0], 46] },
  siege: { D: [4.22, {}, [-15, 11, 27], [-2, 7.2, 0], 45], E: [3.9, {}, [-15, 11, 27], [-3, 6.8, 0], 46], F: [4.0, {}, [-16.5, 11, 30], [-3, 7.6, 0], 48] },
  flak: { D: [1.24, { aim: 0.5, up: 0.62 }, [-14.5, 11, 19], [-2, 6.2, 0], 48], E: [1.24, { aim: 0.6, up: 0.6 }, [-15, 11, 19], [-2, 5.4, 0], 48], F: [1.24, { aim: 0.55, up: 0.55 }, [-16, 11, 23], [-2, 6.2, 0], 50] },
};
const sinks = (way, kind, pose) => (kind !== 'siege' ? 0 : way === 'F' ? -pose.low : way === 'E' ? -0.5 : 0);

await onYard(async (tab) => {
  const shot = (o, size) => tab.evaluate(([o, s]) => yard.shot(o, s), [o, size]), ground = (x, z) => tab.evaluate(([x, z]) => yard.height(x, z), [x, z]);
  /** `cells` ({ x, y, w, h, url, title (over it), says (on it, at its foot), font }) laid out as one picture. */
  const sheet = async (name, [w, h], cells) => writeFileSync(join(out, name), bytes(await tab.evaluate(async ([w, h, cells]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    for (const { x, y, w: a, h: b, url, title, says, font = 38 } of cells) {
      if (url) g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), x, y, a, b);
      g.fillStyle = '#fff';
      if (title) { g.font = `700 ${Math.round(font * 1.15)}px system-ui`; g.fillText(title, x + 22, y - font * 0.95); }
      if (says) { g.font = `600 ${font}px system-ui`; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10; for (let i = 0; i < 2; i++) g.fillText(says, x + 22, y + b - font * 0.95); g.shadowBlur = 0; }
    }
    return c.toDataURL('image/jpeg', 0.88);
  }, [w, h, cells])));
  if (wants('facts')) for (const f of await tab.evaluate(() => yard.facts())) console.log(JSON.stringify(f));
  for (const way of ['D', 'E', 'F'].filter(wants)) {
    const [X, Z] = [392, -10], y = await ground(X, Z), cells = [];
    const portrait = (side, kind, size, near = 1) => { const [t, o, [ex, ey, ez], [lx, ly, lz], fov] = POSE[kind][way], { pose, fx } = work(way, side, kind, t, o); return shot({ things: [{ id: 'a', name: `${way} ${side} ${kind}`, at: [X, Z], yaw: Math.PI / 2, up: sinks(way, kind, pose), pose }], fx: fx.map((f) => ({ ...f, on: 'a' })), eye: [X + ex * near, y + ey * near, Z + ez * near], look: [X + lx, y + ly, Z + lz], fov, shade: [[X, Z], 44], quality: 0.96 }, size); };
    const a = FIRST[way], b = a === 'compact' ? 'hegemony' : 'compact';
    for (const [i, kind] of KINDS.entries()) cells.push({ x: 0, y: 84 + i * 726, w: 1400, h: 720, says: SAYS[way][kind], ...(!i && { title: `${TITLES[way]}: ${NAVY[a]}` }), url: await portrait(a, kind, [1400, 720]) });
    for (const [i, kind] of KINDS.entries()) cells.push({ x: i * 468, y: 2340, w: 464, h: 440, font: 30, says: WORDS[kind], ...(!i && { title: `The ${NAVY[b]}'s own make` }), url: await portrait(b, kind, [464, 440], 1.1) });
    await sheet(`direction-${way}.jpg`, [1400, 2780], cells);
  }
  if (wants('seat')) {
    // Three squads going for the wall, their dropship over them, their fliers fighting; you come in from over the landing ground, about 250 off.
    const cells = [], spots = [[338, 44, 'tank'], [356, 18, 'tank'], [386, 46, 'siege'], [372, -10, 'flak'], [340, -28, 'tank'], [392, -34, 'siege']], eye = [552, 352, -92], to = [352, 212, 2];
    for (const [r, way] of ['D', 'E', 'F'].entries()) for (const [i, side] of [FIRST[way], FIRST[way] === 'compact' ? 'hegemony' : 'compact'].entries()) {
      const things = [], fx = [], wall = [[304, 30], [303, 4], [304, -24]];
      for (const [n, [x, z, kind]] of spots.entries()) {
        const t = kind === 'tank' ? [1.24, 1.5, 1.28][n % 3] : kind === 'siege' ? (n === 2 ? 3.8 : 4.24) : 1.3, { pose, fx: f } = work(way, side, kind, t, { aim: [0.12, -0.2, 0, -1.2, 0.15, 0][n], light: [-0.9 + n * 0.3, 0.6], up: kind === 'flak' ? 0.75 : 0.06 });
        things.push({ id: n, name: `${way} ${side} ${kind}`, at: [x, z], yaw: Math.PI / 2 + [0.08, -0.05, 0, 0.1, -0.06, 0.05][n], up: sinks(way, kind, pose), pose });
        fx.push(...f.map((q) => ({ ...q, on: n })));
      }
      for (const [n, [x, z]] of wall.entries()) { const y = await ground(x + 6, z); fx.push(...burst([x, y + 7 + n * 2, z], [0.12, 0.7, 0.3][n], 5, side, n * 9 + 2)); }
      for (const [n, [x, z]] of [[352, -2], [376, 26], [364, -26]].entries()) { const y = await ground(x, z); fx.push(...burst([x, y + 1, z], [0.2, 0.5, 0.85][n], 3.6, side === 'compact' ? 'hegemony' : 'compact', n * 5)); }
      const yG = await ground(390, -84); fx.push(...smoke([390, yG, -84], 0.4, 14, { n: 12, power: 0.5 }), ...skyFlak([440, yG + 62, 30], 3.3, side, { n: 8 }));
      things.push({ name: `dropship ${side}`, at: [388, -86], yaw: Math.PI / 2 + 0.3, up: 34, pose: { act: 1, speed: 0.2 } }, { name: `gunboat ${side}`, seen: [-17, 11, 66], yaw: 2.3, tilt: [0, 0.2] }, { name: `strafer ${side}`, seen: [17, 10.5, 58], yaw: 2.6, tilt: [0, 0.35] }, { name: `frigate ${side}`, seen: [1, 17.5, 92], yaw: 1.1, tilt: [0, -0.15] });
      const w = i ? 1400 : 1400, h = i ? 372 : 466, yy = 84 + r * 930;
      cells.push({ x: 0, y: yy + (i ? 472 : 0), w, h, ...(i ? { says: `${NAVY[side]}, a closer look`, font: 32 } : { title: `${TITLES[way]}, from your seat`, says: NAVY[side], font: 34 }), url: await shot({ things, fx, eye, look: to, fov: 56, shade: [[370, 6], 130], part: i ? [0.475, 0.56, 2.75] : [0.5, 0.5, 1.1], quality: 0.96 }, [w, h]) });
    }
    await sheet('from-your-seat.jpg', [1400, 2790], cells);
  }
  if (wants('outlines')) {
    const cells = [], [w, h] = [228, 250];
    for (const [r, way] of ['D', 'E', 'F'].entries()) for (const [n, kind] of KINDS.entries()) for (const [v, from] of ['above', 'side'].entries()) cells.push({ x: 16 + v * 690 + n * w, y: 110 + r * 310, w, h, font: 24, ...(!r || true ? { title: `${n || v ? '' : `${way}  `}${WORDS[kind]}` } : {}), url: await tab.evaluate(([m, f, s, p]) => yard.outline(m, f, s, 9, p), [`${way} hegemony ${kind}`, from, [w, h], kind === 'siege' ? { act: 1, coils: 9 } : kind === 'flak' ? { pitch: 0.7 } : {}]) });
    cells.push({ x: 16, y: 58, title: 'From above', font: 26 }, { x: 706, y: 58, title: 'From the side', font: 26 });
    await sheet('outlines.jpg', [1400, 1000], cells);
  }
});
