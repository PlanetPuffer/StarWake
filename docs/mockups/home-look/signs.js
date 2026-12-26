// The build map's signs, each in a 24 by 24 box about the origin: a flat shape and, on it, its lighter part.
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** A bar from (x, y) to (u, v), `w` wide. */
const bar = (x, y, u, v, w) => { const l = Math.hypot(u - x, v - y), a = (-(v - y) / l) * (w / 2), b = ((u - x) / l) * (w / 2), n = (q) => Math.round(q * 100) / 100; return `M${n(x + a)} ${n(y + b)}L${n(u + a)} ${n(v + b)}L${n(u - a)} ${n(v - b)}L${n(x - a)} ${n(y - b)}Z`; };
const mount = 'M-8 9L-5 3H5L8 9Z';
export const SIGNS = {
  flak: [mount, bar(-3.5, 4, 1, -9, 2.6) + bar(1.5, 4, 6, -9, 2.6)],
  fieldgun: [mount + disc(-5, 8, 3) + disc(5, 8, 3), bar(-5, 3, 11, -4, 3.4)],
  popup: ['M-9 8A9 9 0 0 1 9 8Z', bar(0, 0, 7, -9, 3)],
  pointdef: [mount, bar(0, 3, 0, -3, 3) + 'M-7 -9L0 -4L7 -9L7 -5.6L0 -0.6L-7 -5.6Z'],
  smokegun: [disc(-5, 3, 5) + disc(5, 3, 5.4) + disc(0, -2, 6.4) + 'M-5 3H5V8H-5Z', disc(-1, -3, 3)],
  mortar: ['M-9 9H9V6H-9Z', bar(-3, 6, 3, -3, 6.4) + disc(7, -8, 2.6)],
  repairrig: [bar(-7, 7, 3, -3, 4), `M8.6 -1.4A6 6 0 1 1 1.4 -8.6L4.6 -5.4L5.4 -5.4L5.4 -4.6Z`],
  rocketcarrier: [`M-10 9H10V4H-10Z`, bar(-7, 3, -2, -8, 3) + bar(-1, 3, 4, -8, 3) + bar(5, 3, 10, -8, 3)],
  battery: [mount, 'M-7 1V-6L-5 -9L-3 -6V1ZM-2 1V-6L0 -9L2 -6V1ZM3 1V-6L5 -9L7 -6V1Z'],
  flakbattery: [mount, Array.from({ length: 5 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 4; return bar(Math.cos(a) * 3, -1 + Math.sin(a) * 3, Math.cos(a) * 9.4, -1 + Math.sin(a) * 9.4, 2.2); }).join('')],
  beamtower: ['M-6 10L-2.4 -3H2.4L6 10Z', disc(0, -6.4, 4)],
  generator: ['M-11 8A11 11 0 0 1 11 8H8.4A8.4 8.4 0 0 0 -8.4 8Z', disc(0, 4.4, 3.6)],
  homes: ['M-10 9V-1A3 3 0 0 1 -4 -1V9ZM4 9V1A3 3 0 0 1 10 1V9Z', 'M-3.4 9V-6A3.4 3.4 0 0 1 3.4 -6V9Z'],
  hangar: ['M-10 9V1A10 10 0 0 1 10 1V9H6V2A6 6 0 0 0 -6 2V9Z', 'M0 0L4 8L0 6.4L-4 8Z'],
  power: ['M-9 9V-4L-6 -9V9ZM9 9V-4L6 -9V9Z', 'M1.6 -9L-4 1.4H-0.4L-1.6 9L4 -2H0.4Z'],
  workshop: ['M-10 9V1H10V9Z', 'M-10 0V-7L-3.4 0V-7L3.2 0V-7L10 0Z'],
  radar: [bar(0, 1, 0, 9, 3) + 'M-6 10H6V8H-6Z', 'M-9 -7A10.5 10.5 0 0 0 7.6 5.6ZM1 -4L6 -9L7.6 -7.4L2.6 -2.4Z'],
  builders: [bar(-4, 10, -4, -6, 3) + 'M-8 10H0V8H-8Z', 'M-10 -5.4V-8.4H10V-5.4H7V0H5V-5.4Z'],
  gunnery: [disc(0, 0, 9.6), disc(0, 0, 4)],
  beacon: ['M-5 10L-1.6 -2H1.6L5 10Z', disc(0, -5, 3.4) + bar(-10, -5, -5.6, -5, 1.8) + bar(5.6, -5, 10, -5, 1.8)],
  medical: ['M-10 4A5 5 0 0 1 -5 -1H5A5 5 0 0 1 10 4V9H-10Z', 'M-1.8 -10H1.8V-7.4H4.4V-3.8H1.8V-1.2H-1.8V-3.8H-4.4V-7.4H-1.8Z'],
};
