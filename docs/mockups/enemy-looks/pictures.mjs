// The enemy looks' pictures, drawn on the GPU by the game's own renderer code:
//   node docs/mockups/enemy-looks/pictures.mjs <out dir> <1|2|3> [sheet,roles,builders,fight,outlines,cost,friend,bosses,seen,tones,film,stills]
// `sheet`: a group's roles, new beside today. `roles`: each once large. `builders`: the three builders of two roles.
// `film`: a gunboat losing an engine, then a gun (needs ffmpeg; `stills`: six of its frames instead).
// `fight`: one squad 300 off as you see it, today and new. `outlines`: every role's cut-out at 40 px, unnamed.
// `friend`: a ship of your wing beside the same one flown against you.
// `bosses`: the Ringfort and the Ironmaw 300 and 900 off, new and today.
// `tones`: how light each hull is on screen, against the Bastion's (look.js tones).
// `seen`: how far each stands out at 300 and 600 off, today and new (look.js standsOut).
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { bytes, withPage } from './pagelib.mjs';

const [out, group = '1', which = 'sheet,roles,builders,fight,outlines,cost'] = process.argv.slice(2), W = 1200, GAP = 6;
const SHADES = [0, 1, 4, 6, 7]; // a draw of each of the raiders' five paints
const GROUPS = {
  1: { roles: ['dart', 'strafer', 'rammer', 'sniper', 'minelayer', 'frigate', 'gunboat', 'dropship'], builders: ['gunboat', 'sniper'] },
  2: { roles: ['shielder', 'pulsedrone', 'scavenger', 'buzzsaw', 'courier', 'tender', 'reaver', 'tether', 'aegis'], builders: ['shielder', 'scavenger'] },
  3: { roles: ['ringfort', 'ironmaw', 'leviathan', 'leech', 'jelly', 'barbshell', 'rider'], builders: [] }, // no side builds these
};
const { roles, builders } = GROUPS[group], SIDES = ['compact', 'hegemony', 'rogue'], NAMES = { compact: 'Compact', hegemony: 'Hegemony', rogue: 'Rogue', frigate: 'Missile frigate', shielder: 'Shield drone', pulsedrone: 'Pulse drone', jelly: 'Spore jelly', tender: 'Mine tender' };
const ONLY = { aegis: ['compact'], tether: ['hegemony'], reaver: ['rogue'], tender: ['rogue'], ...Object.fromEntries(GROUPS[3].roles.map((id) => [id, ['rogue']])) }, sidesOf = (id) => ONLY[id] ?? SIDES; // who builds it; a tender is no one's: one build in its own paints
const name = (id) => NAMES[id] ?? id[0].toUpperCase() + id.slice(1);
const sideOf = (id) => ONLY[id]?.[0] ?? SIDES[roles.indexOf(id) % 3];
const TURRETS = [-0.5, 0.35, -0.2, 0.2].map((yaw) => ({ yaw, pitch: 0.12, kick: 0, load: 0 }));

await withPage(out, async (page) => {
  const mid = Object.fromEntries(await page.evaluate((ids) => ids.map((i) => [i, window.enemyLooks.mid(i)]), [...roles, 'dart']));
  const ship = (id, o = {}) => ({ id, side: sideOf(id), ...o, shade: id === 'ringfort' ? 7 : 3, state: { speed: 0.7, turrets: TURRETS, ...o.state } });
  const LONG = { leviathan: { from: 13, at: [0, 0, 3.2] } }; // a body behind it: seen from further off, about its middle
  const see = (id, dir, zoom = 1, head = false) => { const { from = 4.6, at = [0, 0, 0] } = (!head && LONG[id]) || {}; return { eye: dir.map((v, k) => (v * from + at[k]) * mid[id]), aim: at.map((v) => v * mid[id]), fov: 27 / zoom }; };
  const save = async (file, tiles, w, h, o = {}) => writeFileSync(join(out, file), bytes(await page.evaluate((s) => window.enemyLooks.sheet(s), { tiles, w, h, type: 'image/jpeg', ...o })));
  const rows = (list, each) => { let y = 0; const tiles = list.flatMap((id) => { const row = each(id), h = row[0].h, w = Math.floor((W - GAP * (row.length - 1)) / row.length), at = y; y += h + GAP; return row.map((t, i) => ({ ...t, x: i * (w + GAP), y: at, w })); }); return [tiles, W, y - GAP]; };
  const quarter = [-0.6, 0.42, 0.72], ahead = [0.62, 0.32, -0.74], ahead_ = { sunAt: [0.55, 0.7, -0.45] };
  if (which.includes('sheet')) await save(`group-${group}-new-beside-today.jpg`, ...rows(roles, (id) => [{ h: 400, label: `${name(id)}: new`, ...see(id, quarter, 1.3), ships: [ship(id)] }, { h: 400, label: 'Today', ...see(id, quarter, 1.3), ships: [ship(id, { old: true })] }]));
  if (which.includes('roles')) for (const id of roles) await save(`${id}.jpg`, ...rows([id, id], (() => { let n = 0; return () => (n++ ? [{ h: 560, label: { dropship: 'Setting down', shielder: 'Shielding a ship', ringfort: 'About to pulse', leviathan: 'About to lunge', leech: 'Latched on', rider: 'Holding a ship', tender: 'Turning to its next mine', courier: 'Dropping a mine', reaver: 'Stripping a ship' }[id] ?? 'About to attack', size: 24, ...see(id, ahead, 0.95, true), ...ahead_, ships: [ship(id, { state: { act: 1 } })] }, { h: 560, label: 'At rest', size: 24, ...see(id, ahead, 0.95, true), ...ahead_, ships: [ship(id)] }] : [{ h: 760, label: id === 'tender' || group === '3' ? name(id) : `${name(id)}, ${NAMES[sideOf(id)]}`, ...see(id, quarter, 1.15), ships: [ship(id)] }]); })()));
  if (which.includes('builders')) await save(`group-${group}-three-builders.jpg`, ...rows(builders.flatMap((id) => SIDES.map((side) => [id, side])), ([id, side]) => [{ h: 400, label: `${name(id)}, ${NAMES[side]}`, ...see(id, quarter), ships: [ship(id, { side })] }, { h: 400, ...see(id, ahead), ...ahead_, ships: [ship(id, { side })] }]));
  if (which.includes('fight')) {
    // The game's own pixels (70 degrees over a screen 1080 high, two to a point) round a squad 300 off, enlarged three times.
    const h = 640, fov = (2 * Math.atan((h / 3) * ((2 * Math.tan((35 * Math.PI) / 180)) / 1080) / 2) * 180) / Math.PI, small = roles.filter((id) => mid[id] < 12);
    const spots = small.map((id, i) => ({ id, at: [((i % 4) - 1.5 + (i > 3 ? 0.4 : 0)) * 34, (i > 3 ? -17 : 17) + (i % 2) * 6, -300], turn: [[0.1, -0.35, 0.2, 0.15, -0.2, 0.25, -0.15, 0.3][i % 8], [2.6, -2.3, 2.9, 1.2, 2.3, -2.4, -0.8, 0.5][i % 8], [0.2, -0.3, 0.1, 0.15, -0.2, 0.25, 0.1, 0][i % 8]], length: 2, dist: 300, state: { act: i % 2 } }));
    const view = (old) => ({ eye: [0, 0, 0], aim: [0, 0, -300], fov, h, ratio: 2 / 3, ships: spots.map((s) => ship(s.id, { ...s, old })) });
    await save(`group-${group}-fight-300-off.jpg`, ...rows([0, 1], (n) => [{ ...view(Boolean(n)), label: n ? 'Today, the same places' : 'New, 300 off, enlarged three times' }]));
  }
  if (which.includes('bosses')) { // as you meet them: the game's own 70 degrees, 300 off; and 900 off, enlarged three times
    const view = (id, dist, old) => ({ h: 420, label: `${name(id)}, ${dist} off: ${old ? 'today' : 'new'}`, eye: [0, 0, dist], aim: [0, 0, 0], fov: dist > 300 ? 21 : 42, ratio: dist > 300 ? 1 : 2, ships: [ship(id, { dist, old, turn: [0.2, id === 'ironmaw' ? 0.9 : 2.6, 0.1] })] });
    await save('bosses-300-and-900-off.jpg', ...rows(['ringfort', 'ironmaw'].flatMap((id) => [[id, 300], [id, 900]]), ([id, dist]) => [view(id, dist, false), view(id, dist, true)]));
  }
  if (which.includes('friend')) { // the same hull in your wing's paint and in a rival's, near and 150 off
    const row = (side, dist) => [true, false].map((ally) => ({ h: 400, label: `${ally ? 'Your wing' : 'Theirs'}${dist ? ', 150 off, enlarged' : `, both built by the ${NAMES[side]}`}`, ...(dist ? { eye: [0, 0, 150], aim: [0, 0, 0], fov: 3.2, ratio: 0.5 } : see('dart', quarter, 1.1)), ships: [ship('dart', { side, ally, dist: dist || 40, turn: dist ? [0.2, 2.6, 0.2] : undefined })] }));
    await save('friend-and-foe.jpg', ...rows([['compact', 0], ['compact', 150], ['hegemony', 0], ['hegemony', 150]], ([side, dist]) => row(side, dist)));
  }
  if (which.includes('outlines')) { // from ahead, the side, above and behind: a row a role, a column a builder and way
    const ways = [[0, 0, -1], [1, 0, 0], [0.001, 1, 0], [0, 0, 1]], S = 40, tiles = [];
    roles.forEach((id, r) => sidesOf(id).forEach((side, b) => ways.forEach((d, j) => tiles.push({ x: (b * 4 + j) * 48 + b * 14, y: r * 48, w: S, h: S, flat: true, ratio: 4, eye: d.map((v) => v * mid[id] * 4.6), aim: [0, 0, 0], up: j === 2 ? [0, 0, -1] : [0, 1, 0], fov: 25, ships: [ship(id, { side, state: { act: 1 } })] }))));
    await save(`group-${group}-outlines-40px.png`, tiles, 12 * 48 + 28, roles.length * 48, { type: 'image/png' });
  }
  if (which.includes('cost')) for (const id of roles) for (const side of sidesOf(id)) console.log(JSON.stringify(await page.evaluate(([i, s]) => window.enemyLooks.count(i, s), [id, side])));
  if (which.includes('tones')) for (const [id, dist, tall] of [['bastion', 1200, 1000], ...roles.flatMap((id) => [40, 300, 900].map((d) => [id, mid[id] < 30 ? d : Math.max(d, 160), mid[id] * 4.4]))]) for (const old of id === 'bastion' ? [false] : [true, false]) for (const side of id === 'bastion' ? ['hegemony'] : sidesOf(id)) for (const shade of id === 'ringfort' ? SHADES : [3]) {
    console.log(`${id} ${side} ${dist} ${old ? 'today' : 'new'} paint ${shade}: L* ${(await page.evaluate(([i, o]) => window.enemyLooks.tones(i, o), [id, { side, shade, old, dist, tall }])).join(' ')}`);
  }
  if (which.includes('seen')) for (const behind of ['sky', 'nebula', 'rock']) for (const dist of [300, 600]) for (const id of roles) {
    const at = async (old) => { const all = await page.evaluate(([i, sides, o]) => sides.map((side) => window.enemyLooks.standsOut(i, { side, ...o })), [id, sidesOf(id), { old, dist, behind }]); return Object.fromEntries(Object.keys(all[0]).map((k) => [k, all.reduce((n, r) => n + r[k], 0) / all.length])); };
    const was = await at(true), now = await at(false), pair = (k, d) => `${k} ${was[k].toFixed(d)} -> ${now[k].toFixed(d)}`.padEnd(24);
    console.log(`${behind.padEnd(7)} ${dist} ${id.padEnd(10)} ${pair('light', 1)}${pair('spot', 0)}${pair('peak', 2)}${now.light < was.light * 0.95 || now.spot < was.spot * 0.95 ? 'LESS' : ''}`);
  }
  if (which.includes('stills')) for (const t of [1, 2.4, 3.15, 4.6, 6.2, 8]) writeFileSync(join(out, `film-${t}.jpg`), bytes(await page.evaluate((n) => window.enemyLooks.filmAt(n, 810, 1080), t)));
  if (which.includes('film')) {
    const RATE = 30, encoder = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'gunboat-loses-pieces.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => encoder.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
    const frames = RATE * await page.evaluate(() => window.enemyLooks.SECONDS);
    for (let i = 0; i < frames; i++) if (!encoder.stdin.write(bytes(await page.evaluate((n) => window.enemyLooks.filmAt(n, 810, 1080), i / RATE)))) await new Promise((ok) => encoder.stdin.once('drain', ok));
    encoder.stdin.end();
    await done;
  }
});
