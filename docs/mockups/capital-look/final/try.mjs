// A picture of one thing, to look at while drawing: node docs/mockups/capital-look/final/try.mjs <out.jpg> '<json list of shots>'
// A shot: { ship, eye, look, fov, bearing, lift (radians), pos, sky }; `ship` a name or a list of [name, pos, yaw, scale].
import { empty } from '../scenes.mjs';
import { open, save } from '../draw.mjs';

const [out, list, size = '1280x720'] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const { p, close } = await open({ stage: 'final/stage.js', width, height });
const stop = setTimeout(close, 280000);
try {
  let i = 0;
  for (const { ship, eye, look = [0, 0, 0], fov = 38, bearing = 0.9, lift, sky } of JSON.parse(list)) {
    await empty(p, { bearing, sky });
    for (const [name, pos, yaw = 0, scale = 1] of Array.isArray(ship) ? ship : [[ship]]) {
      const t = await p.evaluate(([name, pos, yaw, scale]) => (['meridian', 'bastion', 'hiveark'].includes(name) ? Boolean(ships.capital(name, pos ?? [0, 0, 0], yaw)) : ['talon', 'axe', 'vigil', 'bombard'].includes(name) ? ships.put(name, pos ?? [0, 0, 0], [0, yaw, 0]) : ships.warship(name, pos ?? [0, 0, 0], [0, yaw, 0], name + (pos ?? ''), scale)), [name, pos, yaw, scale]);
      if (lift !== undefined) await p.evaluate(([key, pitch]) => ships.S.ships[key]?.userData.ship && ships.lay(key, { all: { pitch } }), [name + (pos ?? ''), lift]);
      console.log(name, t);
    }
    await p.evaluate(([e]) => ships.you(e, [0, 0, 0], 6), [eye.map((v) => v * 1.2)]);
    save(out.replace('.jpg', `-${i++}.jpg`), await p.evaluate((v) => ships.snap(v), { eye, look, fov }));
  }
} finally { clearTimeout(stop); await close(); }
