// How big Cairn's battle is beside its whole map: from above with the ground's outlines, in from the edge, and once round
// it, both at your ship's boost speed.
import { LANDINGS, WALL, WAYS, brink } from '../../../src/gen/baseplan.js';
import { above, ahead, attackBase, cam, clearAir, f, fight, label, outline, overlay, park, ride, say, tail, until, v } from '../kit.js';

const ring = (r, n = 90) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI, d = typeof r === 'function' ? r(a) : r; return [Math.cos(a) * d, Math.sin(a) * d]; });
const RADIUS = 640, SPEED = 150, EDGE = 1995;
const inward = (t) => v(1990 - SPEED * t, 400 - 4 * t, 500 - 28 * t);
const lap = (t) => { const a = 0.35 + (t * SPEED) / RADIUS; return v(Math.cos(a) * RADIUS, 372 + 26 * Math.sin(a * 2), Math.sin(a) * RADIUS); };
/** The flat top, the wall and where they land; with `whole` the map's edge and their ways in too. */
function ground(whole) {
  outline(ring((a) => brink(a) - 14), { colour: '#ffd34d', wide: 4, y: 206 });
  outline([...WALL, WALL[0]], { y: 216 });
  if (whole) {
    outline([[-EDGE, -EDGE], [EDGE, -EDGE], [EDGE, EDGE], [-EDGE, EDGE], [-EDGE, -EDGE]], { colour: '#8fd0ff', wide: 4, y: 60 });
    for (const way of WAYS) outline(way.points.map((p) => (Array.isArray(p) ? p : [p.x, p.z])), { colour: 'rgba(255,90,70,.9)', y: 206, dash: [9, 7] });
  }
  for (const { x, z, r } of LANDINGS) outline(ring(r, 40).map(([p, q]) => [x + p, z + q]), { colour: '#ff5a46', wide: 4, y: 206 });
  if (cam.position.y < 2000) {
    for (const { x, z } of LANDINGS) label('Landing', [x, 206, z], '#ff9a8c');
    label('Tower and town', [0, 206, 130]);
    label('Wall', [120, 206, 235]);
  }
}
export const SCENES = {
  above: {
    words: 'The whole map: 4,000 across', seconds: 11, rigid: true,
    set: () => { attackBase(); until(() => fight.vehicles.length >= 3, 200); clearAir(); overlay(() => ground(true)); },
    fly: (u) => { if (u >= 0.4) say('The ground battle: the flat top, about 950 across'); park(); },
    // Down from over the whole map to over the flat top.
    eye: (u) => { const k = Math.min(1, Math.max(0, (u - 0.32) / 0.4)); return above(v(0, 0, 0), 4000 * (1150 / 4000) ** (k * k * (3 - 2 * k))); },
    at: () => v(0, 200, 10),
  },
  edge: {
    words: 'From the edge of the map to Cairn: 10 seconds at boost speed', seconds: 10.4, rigid: true,
    set: () => { attackBase(); until(() => fight.vehicles.length >= 3, 200); ride(inward, 0); },
    fly: (u) => ride(inward, u * 10.4),
    eye: () => tail(17, 6), at: () => ahead(60),
  },
  lap: {
    words: 'Once round it: 27 seconds at boost speed', seconds: 26.8, rigid: true,
    set: () => { attackBase(); until(() => fight.vehicles.length >= 6, 330); ride(lap, 0); overlay(() => ground(false)); },
    fly: (u) => ride(lap, u * 26.8),
    eye: () => tail(27, 8).add(v(f.position.x, 0, f.position.z).normalize().multiplyScalar(9)), at: () => ahead(60).lerp(v(0, 235, 0), 0.2),
  },
};
