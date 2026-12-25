// A city's small detail, drawn and not solid, as a wild biome's small scatter is not: antenna masts, vents and plant
// boxes on flat roofs, sign boards, the posts under a pipe run, a parked ship's stub wings, a landing pad's light
// housings and the housings for lights on every tall top. Anything bigger is a shape of the sim's (see gen/city.js).
// Which building has what comes from where it stands, so the same city always looks the same. Every piece keeps under
// the caps below. See docs/superpowers/specs/2026-12-07-city-look-design.md §3.
import { hash } from './props.js';
import { NECK } from '../gen/formations.js';

export const CAPS = Object.freeze({ mast: { thick: 1.2, high: 25 }, vent: { high: 4 }, sign: { thick: 1, wide: 12 } });
const TALL = 100;       // a top this high carries a light's housing, and a tower this high may have a mast
const MAST_ODDS = 1 / 3;
const LEDGE_PLANT = 4.5; // a setback this wide has plant on it
const CROWNED = 130, CROWN_ODDS = 0.3; // a tower this high may be crowned
const SIGN_ODDS = 1 / 5; // one building in five, downtown and residential only
const POST_EVERY = 14;  // a pipe run's supports
const METAL = 0x54585e, PLANT = 0x6c7076, BOARD = 0x23262c;

const box = (kind, at, size, more = {}) => ({ kind, at, size, yaw: 0, color: METAL, ...more });

/**
 * The detail on building `p` in `look` (see palettes.js): boxes `{ kind, at: [x, y, z] (its middle), size: [w, h, d],
 * yaw, color, glow? }`, `glow` a sign's steady light.
 */
export function detailOf(p, look) {
  let k = 0;
  const next = () => hash(p.x + 17.3 * ++k, p.z - 5.1 * k, p.y ?? 0);
  const between = (a, b) => a + (b - a) * next();
  const out = [];
  const top = (p.y ?? 0) + p.height;
  const local = (u, v) => [p.x + Math.cos(p.yaw) * u - Math.sin(p.yaw) * v, p.z + Math.sin(p.yaw) * u + Math.cos(p.yaw) * v];
  const lit = p.hood === 'downtown' || p.hood === 'residential';
  const accent = look.accents[Math.floor(hash(p.z, p.x, 3) * look.accents.length)];

  /** Vents and plant boxes on a flat roof `long` × `deep` (half sizes) at height `y`. */
  const vents = (long, deep, y) => {
    for (let n = 2 + Math.floor(next() * 5); n > 0; n--) {
      const w = between(3, 8), d = between(3, 7), h = between(1.5, CAPS.vent.high);
      const [x, z] = local(between(-1, 1) * Math.max(0, long - w), between(-1, 1) * Math.max(0, deep - d));
      out.push(box('vent', [x, y + h / 2, z], [w, h, d], { yaw: p.yaw, color: PLANT }));
    }
  };
  /** A board `wide` across, centred at (x, y, z), facing along `yaw` + a quarter turn, with its face lit. */
  const sign = (x, y, z, yaw, wide) => out.push(box('sign', [x, y, z], [wide, between(3, 5), 0.8], { yaw, color: BOARD, glow: accent }));

  /** Plant on a round tower's roofs: a house on its head, boxes where a tier steps in, and on some tall ones a crown
   * of four thin blades. */
  const rooftop = () => {
    let h = 0;
    p.tiers.forEach(([r, th], k) => {
      h += th;
      const head = (p.y ?? 0) + h - r, on = (q) => head + Math.sqrt(r * r - q * q); // the roof's cap, q out from the middle
      const next = p.tiers[k + 1]?.[0] ?? (p.needle ? p.needle.radius : 0);
      if (!next) {
        // To one side: the middle is its light's and its sign's.
        const a = between(0, Math.PI * 2), q = r * 0.55;
        out.push(box('vent', [p.x + Math.cos(a) * q, on(q) + 1.2, p.z + Math.sin(a) * q], [r * 0.35, CAPS.vent.high, r * 0.35], { yaw: -a, color: PLANT }));
        return;
      }
      const ledge = r * NECK - next; // the flat a tier leaves round the one over it
      if (ledge < LEDGE_PLANT) return;
      for (let n = 0; n < 3; n++) {
        const a = between(0, Math.PI * 2), q = next + ledge / 2, tall = between(1.5, 3), wide = Math.min(ledge - 1, between(3, 5));
        out.push(box('vent', [p.x + Math.cos(a) * q, on(q) + tall / 2 - 0.5, p.z + Math.sin(a) * q], [wide, tall, wide], { yaw: -a, color: PLANT }));
      }
    });
    const [r] = p.tiers[p.tiers.length - 1];
    if (p.shape === 'tower' && p.height > CROWNED && next() < CROWN_ODDS) {
      for (let n = 0; n < 4; n++) {
        const a = (n / 4) * Math.PI * 2 + 0.7, q = r * 0.6, tall = between(14, CAPS.mast.high);
        out.push(box('mast', [p.x + Math.cos(a) * q, top - r + Math.sqrt(r * r - q * q) - 1 + tall / 2, p.z + Math.sin(a) * q], [CAPS.mast.thick, tall, CAPS.mast.thick]));
      }
    }
  };

  switch (p.shape) {
    case 'spire': rooftop(); break;
    case 'block': {
      if (p.kind === 'station' || p.kind === 'gate leg') break;
      const roof = [p.size - p.depth / 2, p.depth / 2 - 1.5];
      vents(roof[0], roof[1], top);
      if (lit && next() < SIGN_ODDS) {
        const wide = between(6, CAPS.sign.wide), side = next() < 0.5 ? 1 : -1;
        const [x, z] = local(between(-1, 1) * Math.max(0, roof[0] - wide / 2), side * (p.depth / 2 + 0.5));
        sign(x, p.y + p.height * between(0.55, 0.85), z, p.yaw, wide);
      }
      break;
    }
    case 'stepped': {
      const last = p.steps[p.steps.length - 1];
      vents(Math.max(0, last.size - last.depth / 2), last.depth / 2 - 1.5, top);
      if (lit && next() < SIGN_ODDS) {
        const [base] = p.steps, wide = between(6, CAPS.sign.wide);
        const [x, z] = local(0, base.depth / 2 + 0.5);
        sign(x, p.y + base.height * 0.7, z, p.yaw, wide);
      }
      break;
    }
    case 'tower': {
      if (p.kind === 'pier' || p.kind === 'stilt' || p.kind === 'tank' || p.kind === 'smokestack') break;
      if (p.kind !== 'control tower' && p.hood) rooftop();
      if (p.height > TALL && p.kind !== 'control tower' && next() < MAST_ODDS) {
        const h = between(10, CAPS.mast.high);
        out.push(box('mast', [p.x, top - 0.5 + h / 2, p.z], [CAPS.mast.thick * 0.8, h, CAPS.mast.thick * 0.8]));
      }
      if (lit && next() < SIGN_ODDS) {
        const wide = between(7, CAPS.sign.wide), yaw = between(0, Math.PI);
        sign(p.x, top + 2.5, p.z, yaw, wide);
      }
      break;
    }
    default: break;
  }
  if (p.shape === 'bridge' && p.kind === 'pipe run') {
    const [ax, ay, az] = p.a, [bx, , bz] = p.b, n = Math.floor(Math.hypot(bx - ax, bz - az) / POST_EVERY);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), h = ay - p.r * 0.5 - p.ground;
      out.push(box('post', [ax + (bx - ax) * t, p.ground + h / 2, az + (bz - az) * t], [1, h, 1]));
    }
  }
  if (p.shape === 'hull') {
    const [ax, ay, az] = p.a, [bx, , bz] = p.b, yaw = Math.atan2(bz - az, bx - ax);
    for (const side of [-1, 1]) {
      const off = side * (p.r + 3);
      out.push(box('wing', [(ax + bx) / 2 - Math.sin(yaw) * off, ay - 1, (az + bz) / 2 + Math.cos(yaw) * off], [7, 0.8, 7], { yaw }));
    }
  }
  if (p.kind === 'landing pad') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r = p.size * 0.82, lift = Math.sqrt(p.round ** 2 - r ** 2) - (p.round - p.height);
      out.push(box('pad light', [p.x + Math.cos(a) * r, p.y + lift + 0.4, p.z + Math.sin(a) * r], [1.6, 0.8, 1.6], { color: BOARD, glow: look.accents[0] }));
    }
  }
  if (p.height > TALL && (p.shape === 'tower' || p.shape === 'spire') && p.kind !== 'pier') out.push(box('housing', [p.x, top + 0.4, p.z], [1.2, 0.9, 1.2]));
  if (p.height > TALL && p.shape === 'wedge') {
    const [x, z] = local(p.size - p.depth / 2, 0);
    out.push(box('housing', [x, top + 0.4, z], [1.2, 0.9, 1.2]));
  }
  return out;
}
