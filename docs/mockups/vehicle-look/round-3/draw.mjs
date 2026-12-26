// The third round's sheet: node docs/mockups/vehicle-look/round-3/draw.mjs <out.jpg> [lineup] [G] [H] [J] [leaps] (only those parts, for a look)
import { writeFileSync } from 'node:fs';
import { bytes, onYard } from '../round-2/bench.mjs';
import { work } from '../round-2/works.js';
import { NAMES } from './design.js';
import { TIMES, moment, spot } from './leap.js';
import { RIGS } from './legs.js';

const [out, ...asked] = process.argv.slice(2), wants = (n) => !asked.length || asked.includes(n), W = 1600, WEST = Math.PI / 2, AT = [392, -10];
const TITLE = { G: 'G. Three legs, a lance slung under it', H: 'H. Four blade legs, the split gun along its back', J: 'J. Two legs, a beam gun at each shoulder' };
/** Each one's portrait (the eye's [right, up, back] from it, where it looks, how wide), how high it hangs under its dropship, and the dropship over it. */
const VIEW = { G: { eye: [-9, 10.5, 24], look: [-1.5, 8, 0], fov: 57, hang: 9 }, H: { eye: [-6, 12.5, 23], look: [-2.2, 4.0, 0], fov: 53, hang: 13 }, J: { eye: [-15, 9.5, 18], look: [-1.2, 8.2, 0], fov: 54, hang: 8 } };

await onYard(async (tab) => {
  const shot = (o, size) => tab.evaluate(([o, s]) => yard.shot(o, s), [o, size]), ground = (x, z) => tab.evaluate(([x, z]) => yard.height(x, z), [x, z]), cells = [];
  /** Walker `way` as it is at the moment it fires, stood at [x, z] with yaw `yaw`. */
  const firing = (way, at, yaw, id, after = 0.05) => { const m = moment(way, TIMES[way].fire[0] + after, { id }); return { thing: { ...m.thing, at, yaw, up: 0, tilt: [0, 0], pose: { ...m.thing.pose, yaw: 0, pitch: 0.06, head: 0.25 } }, fx: m.fx.filter((f) => f.on === id) }; };
  const y0 = await ground(...AT);
  let y = 0;
  if (wants('lineup')) {
    const row = [['G', -58], ['H', -33], ['J', -9], ['F', 11], ['E', 32]], things = [], fx = [];
    for (const [w, z] of row) {
      if (w === 'E') { const { pose, fx: f } = work('E', 'compact', 'tank', 1.1, { light: [-0.6, 0.5] }); things.push({ id: w, name: 'E compact tank', at: [AT[0], z], yaw: WEST + 0.6, pose }); fx.push(...f.map((q) => ({ ...q, on: w }))); continue; }
      const m = moment(w, TIMES[w].fire[0] - 0.12, { id: w }); things.push({ ...m.thing, at: [AT[0], z], yaw: WEST + 0.6, up: 0, tilt: [0, 0], pose: { ...m.thing.pose, yaw: 0, pitch: 0, head: 0.2 } }); fx.push(...m.fx.filter((f) => f.on === w));
    }
    cells.push({ x: 0, y: 76, w: W, h: 450, title: 'The Compact\u2019s stalker, three ways, beside the two you have seen', url: await shot({ things, fx, eye: [AT[0] - 78, y0 + 17, -14], look: [AT[0], y0 + 6.5, -14], fov: 48, shade: [[AT[0], -14], 66], quality: 0.96 }, [W, 450]), labels: [['G', 0.14], ['H', 0.345], ['J', 0.54], ['Hegemony stalker', 0.7], ['E, the tank', 0.875]] });
    y = 532;
  }
  for (const way of ['G', 'H', 'J'].filter(wants)) {
    const { eye, look, fov, hang } = VIEW[way], f = firing(way, AT, WEST, 'a'), [ex, ey, ez] = eye, h = 530;
    cells.push({ x: 0, y: y + 60, w: 1000, h, title: TITLE[way], url: await shot({ things: [f.thing], fx: f.fx, eye: [AT[0] + ex, y0 + ey, AT[1] + ez], look: [AT[0] + look[0], y0 + look[1], AT[1] + look[2]], fov, shade: [AT, 40], quality: 0.96 }, [1000, h]) });
    // From your seat, 500 off, three times as big as it is on a screen 1600 wide; an E tank by it.
    const far = [[352, 14], [358, -16]], g = firing(way, far[0], WEST, 'a', 0.1), { pose } = work('E', 'compact', 'tank', 0.3, { light: null }), d = 500, seat = [far[0][0] + d * 0.80, y0 + d * 0.38, far[0][1] - d * 0.46];
    cells.push({ x: 1006, y: y + 60, w: 594, h: 262, says: 'From your seat, 500 off, seen 3x closer', url: await shot({ things: [{ ...g.thing }, { id: 't', name: 'E compact tank', at: far[1], yaw: WEST, pose }], fx: g.fx, eye: seat, look: [far[0][0], y0 + 5, far[0][1] - 13], fov: 20.1, shade: [far[0], 60], part: [0.5, 0.5, W / 594], quality: 0.96 }, [594, 262]) });
    const sky = 27; // folded, as it hangs from its dropship
    cells.push({ x: 1006, y: y + 328, w: 594, h: 262, says: 'Folded under its dropship', url: await shot({ things: [{ name: NAMES[way], at: AT, yaw: WEST, up: hang, scale: RIGS[way].size, pose: { act: 0, head: 0 } }, { name: 'dropship compact', at: AT, yaw: WEST, up: sky, pose: { act: 1, speed: 0.2 } }], eye: [AT[0] - 38, y0 + 9, AT[1] + 42], look: [AT[0], y0 + 21, AT[1]], fov: 36, shade: [AT, 60], quality: 0.96 }, [594, 262]) });
    y += 60 + h + 6;
  }
  if (wants('leaps')) {
    const [w, h] = [797, 400];
    for (const [i, way] of ['G', 'H', 'J', 'F'].entries()) { // four moments of one leap in one picture
      const T = TIMES[way], all = [T.go - 0.25, T.go + 0.42, T.go + 0.52 * (T.land - T.go), T.land + 0.14].map((t, n) => moment(way, t, { id: `m${n}` })), [ex, ez] = spot(1, -47), [lx, lz] = spot(0, 8), g = 200;
      cells.push({ x: (i % 2) * 803, y: y + 60 + Math.floor(i / 2) * (h + 6), w, h, says: ['G', 'H', 'J', 'The Hegemony\u2019s, with jets added'][i], ...(!i && { title: 'Over the wall: crouch, burn, over, land' }), url: await shot({ state: 'yard3', things: all.map((m) => m.thing), fx: all.flatMap((m) => m.fx), eye: [ex, g + 31, ez], look: [lx, g + 20, lz], fov: 66, shade: [spot(0), 60], quality: 0.96 }, [w, h]) });
    }
    y += 60 + 2 * (h + 6);
  }
  const url = await tab.evaluate(async ([w, h, cells]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    const write = (text, x, y, size, bold = 600) => { g.font = `${bold} ${size}px system-ui`; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 10; g.fillText(text, x, y); g.fillText(text, x, y); g.shadowBlur = 0; };
    for (const { x, y, w: a, h: b, url, title, says, labels = [] } of cells) {
      g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), x, y, a, b);
      if (title) write(title, x + 20, y - 30, 40, 700);
      if (says) write(says, x + 18, y + b - 28, a < 700 ? 29 : 32);
      g.textAlign = 'center'; for (const [text, at] of labels) write(text, x + a * at, y + b - 28, 32); g.textAlign = 'left';
    }
    return c.toDataURL('image/jpeg', 0.86);
  }, [W, y, cells]);
  writeFileSync(out, bytes(url)); console.log(`${W} x ${y}`);
}, { size: [1600, 900], ratio: 2, page: 'round-3/page.js' });
