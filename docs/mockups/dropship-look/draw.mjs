// Draws the dropships' pictures: node docs/mockups/dropship-look/draw.mjs <out dir> [sheet] [mix] [look [claw|jaw|raft|mixA|mixB] ...]
// `sheet` is the owner's of the first round, `mix` the one of the Compact's own two after it (mix.jpg); `look` a quick one of each ship flying, half open, landed, behind and above, to work from.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytes, onYard } from './bench.mjs';
import { MIXES, NAVIES, WAYS } from './design.js';
import { aboard } from './scene.js';

const [out, ...asked] = process.argv.slice(2), only = [...Object.keys(WAYS), ...MIXES].filter((w) => asked.includes(w)), ways = only.length ? only : Object.keys(WAYS);
mkdirSync(out, { recursive: true });
await onYard(async (tab) => {
  const shot = (o, size) => tab.evaluate(([o, s]) => yard.shot(o, s), [o, size]), ground = (x, z) => tab.evaluate(([x, z]) => yard.height(x, z), [x, z]);
  /** `cells` ({ x, y, w, h, url, title (over it), says (on it, at its foot), font }) laid out as one picture. */
  const sheet = async (name, [w, h], cells, quality = 0.88) => writeFileSync(join(out, name), bytes(await tab.evaluate(async ([w, h, cells, quality]) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
    g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
    for (const { x, y, w: a, h: b, url, title, says, font = 30 } of cells) {
      if (url) g.drawImage(await createImageBitmap(await (await fetch(url)).blob()), x, y, a, b);
      g.fillStyle = '#fff';
      if (title) { g.font = `700 ${Math.round(font * 1.15)}px system-ui`; g.fillText(title, x + 18, y - font * 0.95); }
      if (says) { g.font = `600 ${font}px system-ui`; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10; for (let i = 0; i < 2; i++) g.fillText(says, x + 18, y + b - font * 0.95); g.shadowBlur = 0; }
    }
    return c.toDataURL('image/jpeg', quality);
  }, [w, h, cells, quality])));
  const X = 420, Z = -10, y0 = await ground(X, Z);
  /** A ship over the landing ground, the eye [right, up, back] of it as it faces the wall. */
  const view = (way, side, act, high, [ex, ey, ez], look, fov, size, more = {}) => shot({ things: aboard(way, side, { at: [X, Z], high: y0 + high, yaw: Math.PI / 2, tilt: more.tilt ?? [0, 0], pose: { act, burn: more.burn ?? (act ? 0 : 15), turrets: more.turrets ?? [{ yaw: 0.5, pitch: 0.25 }, { yaw: -0.4, pitch: 0.3 }] }, load: more.load }), eye: [X + ez, y0 + ey, Z + ex], look: [X + look[2], y0 + look[1], Z + look[0]], fov, shade: [[X, Z], 75] }, size);
  if (asked.includes('look')) for (const way of ways) {
    const cells = [], w = 700, h = 440;
    for (const [r, side] of (MIXES.includes(way) ? ['compact'] : NAVIES).entries()) for (const [i, a] of [[0, 45, [-62, 62, -62], [0, 62, 0], 50], [0.72, 0, [-58, 34, -66], [0, 14, -4], 52], [1, 0, [-50, 20, -72], [0, 14, -4], 52], [0.3, 30, [58, 70, 74], [0, 46, 0], 50]].entries()) cells.push({ x: (i % 2) * w, y: r * 2 * h + Math.floor(i / 2) * h, w, h, url: await view(way, side, ...a, [w, h]) });
    await sheet(`look-${way}.jpg`, [w * 2, h * (MIXES.includes(way) ? 2 : 4)], cells, 0.8);
  }
  if (!asked.length || asked.includes('sheet')) {
    const cells = [], NAVY = { hegemony: 'Hegemony', compact: 'Compact' }, [w, h, head] = [698, 268, 54], TITLES = { claw: '1. Claws: its load hangs outside, and its arms become its legs', jaw: '2. Jaws: the whole hull is a hold, and the nose opens', raft: '3. Rafts: two hulls, and the open deck between them comes down' };
    const DRIVE = { claw: [30, 14, 2], jaw: [36, 15, 0], raft: [24, 10, 3] }, spin = [{ yaw: 0.45, pitch: 0.3 }, { yaw: -0.5, pitch: 0.35 }];
    let y = 0;
    for (const way of Object.keys(WAYS)) {
      for (const [r, side] of NAVIES.entries()) {
        const s = side === 'compact' ? -1 : 1, lit = way === 'jaw' ? [{ on: 'ship', at: [0, 12, -8], size: 18, tone: s < 0 ? 0x9fd4ff : 0xffb45e, power: 0.22 }] : [], yy = y + head + r * (h + 4);
        const fly = await shot({ things: aboard(way, side, { at: [X, Z], high: y0 + 60, yaw: Math.PI / 2, tilt: [0.05, s * 0.16], pose: { act: 0.04, tilt: 0.05, burn: 17, time: 0.31, turrets: spin } }), eye: [X - 74, y0 + 68, Z + s * 74], look: [X - 1, y0 + 77, Z - s * 2], fov: 43, shade: [[X, Z], 75] }, [w, h]);
        const land = await shot({ things: aboard(way, side, { at: [X + 10, Z], high: y0, yaw: Math.PI / 2, pose: { act: 1, burn: 0, time: 0.31, turrets: spin }, drive: DRIVE[way] }), fx: lit, eye: [X - 92, y0 + 28, Z + s * 56], look: [X - 4, y0 + (way === 'claw' ? 17.5 : 14.5), Z + s * 3], fov: 40, shade: [[X - 4, Z], 80] }, [w, h]);
        cells.push({ x: 0, y: yy, w, h, url: fly, says: `${NAVY[side]}, flying`, font: 25, ...(!r && { title: TITLES[way] }) }, { x: 702, y: yy, w, h, url: land, says: 'Landed, open', font: 25 });
      }
      y += head + 2 * (h + 4);
    }
    // All at one scale, today's first.
    for (const [r, side] of NAVIES.entries()) {
      const at = [-158, -84, 16, 112], pose = { act: 0, burn: 4, time: 0.31, turrets: spin }, H = 330, things = [{ name: `dropship ${side}`, at: [X, 280 - at[0]], high: H, yaw: 0.5, pose: {} }, ...Object.keys(WAYS).flatMap((way, i) => aboard(way, side, { id: way, at: [X, 280 - at[i + 1]], high: H - 14, yaw: 0.5, pose }))];
      cells.push({ x: 0, y: y + head + r * 194, w: 1400, h: 190, font: 25, url: await shot({ things, eye: [X + 700, H + 30, 280], look: [X, H + 6, 280], fov: 17, part: [0.5, 0.5, 1], shade: [[X, 280], 200] }, [1400, 190]), ...(!r && { title: 'All at the same scale, today\'s on the left' }), says: NAVY[side] });
    }
    y += head + 388;
    for (const [r, side] of NAVIES.entries()) for (const [i, way] of Object.keys(WAYS).entries()) {
      const s = 0.42, url = await shot({ things: aboard(way, side, { at: [X, Z], high: y0 + 62, yaw: Math.PI / 2 + s, tilt: [0.04, 0.14], pose: { act: 0.2, burn: 14, time: 0.31, turrets: spin } }), eye: [X + 215, y0 + 178, Z - 175], look: [X, y0 + 74, Z], fov: 56, part: [0.5, 0.5, 2.1], shade: [[X, Z], 110] }, [464, 250]);
      cells.push({ x: i * 468, y: y + head + r * 254, w: 464, h: 250, url, font: 24, says: r ? `${i + 1}, ${NAVY[side]}` : `${i + 1}, ${NAVY[side]}`, ...(!r && !i && { title: 'From your seat over Cairn, 300 off (the middle of your screen)' }) });
    }
    await sheet('dropships.jpg', [1400, y + head + 504], cells, 0.86);
  }
  if (asked.includes('mix')) {
    const cells = [], H = 430, head = 54, spin = [{ yaw: 0.45, pitch: 0.3 }, { yaw: -0.5, pitch: 0.35 }], air = { act: 0.04, tilt: 0.05, burn: 14, time: 0.31, turrets: spin };
    const fly = (way, side, size, s, more = {}) => shot({ things: aboard(way, side, { at: [X, Z], high: y0 + 60, yaw: Math.PI / 2, tilt: [0.05, s * 0.16], pose: air }), eye: [X - 74, y0 + 84, Z + s * 78], look: [X - 1, y0 + 75.5, Z - s * 1], fov: 40, shade: [[X, Z], 80], ...more }, size);
    let y = 0;
    for (const [way, title, off] of [['mixA', 'A. The ringed fans stand outside the two hulls', { drive: [30, 14, 3] }], ['mixB', 'B. The fans are built in: two in the roof, two in the bows', { load: 'stalker', unfold: 1, drive: [34, 0, 0] }]]) {
      cells.push({ x: 0, y: y + head, w: 698, h: H, title, says: 'Flying', url: await fly(way, 'compact', [698, H], -1) });
      cells.push({ x: 702, y: y + head, w: 698, h: H, says: off.load ? 'Landed, a stalker walks off' : 'Landed, the deck is down', url: await shot({ things: aboard(way, 'compact', { at: [X + 10, Z], high: y0, yaw: Math.PI / 2, pose: { act: 1, burn: 0, time: 0.31, turrets: spin }, ...off }), eye: [X - 86, y0 + 40, Z - 60], look: [X + 1, y0 + 14.5, Z + 1], fov: 41, shade: [[X - 4, Z], 85] }, [698, H]) });
      y += head + H + 4;
    }
    for (const [i, [way, side, says]] of [['jaw', 'compact', 'Compact jaws: the ringed fans'], ['raft', 'hegemony', 'Hegemony raft: hulls, deck, guns']].entries()) cells.push({ x: i * 702, y: y + head, w: 698, h: 270, font: 25, says, url: await fly(way, side, [698, 270], side === 'compact' ? -1 : 1, { fov: side === 'compact' ? 38 : 46, look: [X - 1, y0 + (side === 'compact' ? 77 : 75), Z] }), ...(!i && { title: 'What they are mixed from' }) });
    y += head + 274;
    const high = 330, line = [['jaw', 'hegemony', -112], ['mixA', 'compact', 0], ['mixB', 'compact', 112]];
    cells.push({ x: 0, y: y + head, w: 1400, h: 270, font: 25, title: 'At the same scale: the Hegemony\'s jaws you chose, A and B', url: await shot({ things: line.flatMap(([way, side, at]) => aboard(way, side, { id: way, at: [X, 280 - at], high: high - 16, yaw: 0.5, pose: { act: 0, burn: 4, time: 0.31, turrets: spin } })), eye: [X + 700, high + 120, 280], look: [X, high + 4, 280], fov: 17, shade: [[X, 280], 200] }, [1400, 270]) });
    y += head + 274;
    for (const [i, [way, side, says]] of [['mixA', 'compact', 'A'], ['mixB', 'compact', 'B'], ['jaw', 'hegemony', 'The Hegemony\'s jaws']].entries()) cells.push({ x: i * 468, y: y + head, w: 464, h: 290, says, ...(!i && { title: 'From your seat over Cairn, 300 off (the middle of your screen)' }), url: await shot({ things: aboard(way, side, { at: [X, Z], high: y0 + 62, yaw: Math.PI / 2 + 0.42, tilt: [0.04, 0.14], pose: { ...air, act: 0.2 } }), eye: [X + 215, y0 + 178, Z - 175], look: [X, y0 + 74, Z], fov: 56, part: [0.5, 0.5, 2.1], shade: [[X, Z], 110] }, [464, 290]) });
    await sheet('mix.jpg', [1400, y + head + 290], cells, 0.86);
  }
});
