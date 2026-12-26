// What each part of the round's drawing costs in triangles, lamps and movers: node docs/mockups/cairn-life/check.mjs
import { createSite } from '../../../src/render/base/parts.js';
import { createMovers } from './movers.js';
import { lift, spout } from './cliff.js';
import { outpost } from './outpost.js';
import { port, rim } from './port.js';

const site = () => ({ ...createSite(), lamps: [] }), size = (c) => (c.s.pos.length + c.glow.pos.length + c.vines.pos.length) / 9;
const moving = (m) => { m.finish(null, { uWays: {} }); return m.finish(null, { uWays: {} }).geometry.attributes.position.count / 3; };
console.log('the brink along the port', [-90, -60, -30, 0, 30, 60, 90].map(rim).join(' '));
for (const way of 'AB') for (let level = 1; level <= 5; level++) { const c = site(), m = createMovers(), b = port(c, m, way, level); console.log(`port ${way}${level}: ${size(c)} triangles, ${c.lamps.length} lamps, ${b.length} berths, ${m.list.length} movers of ${moving(m)}`, c.s.pos.some(Number.isNaN) ? 'NaN!' : ''); }
for (let level = 1; level <= 4; level++) { const c = site(), m = createMovers(); outpost(c, m, 'south', level); console.log(`outpost ${level}: ${size(c)} triangles, ${c.lamps.length} lamps, guns ${c.guns.map((g) => g.id)}, movers ${moving(m)}`); }
{ const c = site(), m = createMovers(); lift(c, m); spout(c); console.log(`lift and spout: ${size(c)} triangles, movers ${moving(m)}`); }
