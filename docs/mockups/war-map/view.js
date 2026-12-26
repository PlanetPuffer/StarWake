// C. The view ahead: the destinations large, drawn as what they are, in one stretch of sky; the whole front in a corner chart.
import { CYAN, INK, art, canvas, cloud, drift, fbm, field, glow, mix, path, put, rng, smooth, stars, wreckage } from './kit.js';
import { chart } from './chart.js';

function bolts(q, list) {
  q.lineCap = 'round';
  for (const [x0, y0, x1, y1, c] of list) for (const [w, a] of [[7, 0.18], [2.4, 1]]) { q.strokeStyle = `rgba(${c},${a})`; q.lineWidth = w; path(q, [[x0, y0], [x1, y1]]); q.stroke(); }
}

export function view(parent, w, h, { tab = false } = {}) {
  const q = canvas(parent, w, h);
  if (tab) { parent.replaceChildren(); return chart(parent, w, h, { tab: true }); }
  // The sky: your side's blue to the left, the rival's warm dusk to the right, the front's nebula between.
  field(q, 0, 0, w, h, (u, v) => {
    const wx = fbm(u * 3, v * 2 + 9, 4), d = fbm(u * 4 + wx * 2, v * 2.6 + wx, 6), t = smooth(0.3, 0.75, u + 0.25 * (wx - 0.5)), k = 0.35 + 1.15 * smooth(0.35, 0.8, d);
    return [mix(9, 40, t) * k, mix(20, 21, t) * k, mix(46, 30, t) * k, 1];
  }, 480);
  stars(q, w, h, 700, 5, 1);
  cloud(q, 300, 190, 330, [26, 20, 80], [128, 92, 226], 11, 0.75, 0.62);
  cloud(q, 430, 120, 220, [50, 24, 110], [214, 140, 236], 31, 0.6, 0.6);
  // The front, a curtain of light behind the battle, running off into the distance.
  const r = rng(6);
  q.save(); q.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 260; i++) {
    const t = i / 260, x = 300 + 60 * Math.sin(t * 5) + 90 * t, y = 372 - 330 * t, tall = (150 - 120 * t) * (0.4 + 0.8 * r()), end = smooth(0, 0.25, t);
    const g = q.createLinearGradient(0, y, 0, y - tall); g.addColorStop(0, `rgba(150,195,255,${0.2 * end * (0.3 + r())})`); g.addColorStop(1, 'rgba(120,150,255,0)');
    q.fillStyle = g; q.fillRect(x, y - tall, 3.4, tall);
  }
  q.restore();
  // 3, the planet: near and huge, cut by the frame.
  glow(q, 838, 372, 262, '150,205,255', 0.75);
  put(q, 'ice', 838, 372, 400);
  put(q, 'rocky', 936, 118, 46);
  // 2, the wreck field and what waits in it.
  wreckage(q, 610, 150, 150, 4, 1);
  drift(q, 640, 120, 170, 40, 77, undefined, 0.42, 0.85, 0.4);
  glow(q, 612, 142, 150, '255,150,120', 0.14);
  put(q, 'dreadnought', 612, 140, 285);
  put(q, 'hulk4', 495, 226, 110, { turn: 0.3, filter: 'brightness(1.4)' });
  put(q, 'hulk2', 716, 214, 92, { turn: -0.6, filter: 'brightness(1.3)' });
  // 1, the fleets meeting on the front.
  put(q, 'bombard', 474, 70, 84, { alpha: 0.9 });
  put(q, 'bastion', 398, 128, 220);
  put(q, 'vigil', 74, 226, 118);
  put(q, 'meridian', 176, 128, 300);
  bolts(q, [[262, 110, 330, 118, '140,225,255'], [270, 142, 352, 140, '140,225,255'], [118, 214, 300, 172, '140,225,255'], [332, 96, 250, 84, '255,170,90'], [340, 152, 262, 168, '255,170,90'], [440, 74, 300, 60, '255,170,90']]);
  for (const [x, y, s] of [[352, 138, 34], [250, 86, 26], [300, 60, 14], [420, 116, 20], [212, 176, 16]]) { glow(q, x, y, s * 1.7, '255,150,70', 0.9); glow(q, x, y, s * 0.7, '255,240,210', 1); }
  for (const [x, y, d] of [[282, 206, 1], [306, 222, 1], [330, 196, -1], [352, 214, -1], [262, 232, 1], [236, 40, 1], [324, 34, -1]]) { q.fillStyle = d > 0 ? '#cfe4ff' : '#e8b49c'; path(q, [[x + 7 * d, y], [x - 5 * d, y - 3.4], [x - 2.5 * d, y], [x - 5 * d, y + 3.4]]); q.fill(); glow(q, x - 8 * d, y, 8, d > 0 ? '110,200,255' : '255,160,80', 0.9); }
  // You, and the ways on.
  const me = [470, 474];
  q.setLineDash([2, 9]); q.lineCap = 'round'; q.lineWidth = 2.6; q.strokeStyle = `rgba(${CYAN},0.9)`;
  for (const [x, y, bx] of [[268, 322, 380], [612, 304, 560], [690, 440, 590]]) { q.beginPath(); q.moveTo(me[0], me[1] - 26); q.quadraticCurveTo(bx, 400, x, y); q.stroke(); }
  q.setLineDash([]);
  glow(q, ...me, 80, INK, 0.2); put(q, 'you', ...me, 124); glow(q, me[0] - 6, me[1] + 24, 30, '120,220,255', 0.7);
  // A dusk at the edges, so the words read.
  const f = q.createLinearGradient(0, h - 150, 0, h); f.addColorStop(0, 'rgba(4,8,16,0)'); f.addColorStop(1, 'rgba(4,8,16,0.55)'); q.fillStyle = f; q.fillRect(0, h - 150, w, 150);
  const inset = document.createElement('div');
  Object.assign(inset.style, { position: 'absolute', left: '12px', bottom: '12px', width: '286px', height: '160px', border: '1px solid rgba(159,226,255,0.45)', overflow: 'hidden' });
  parent.appendChild(inset);
  chart(inset, 286, 160, { small: true });
  return [[262, 262], [612, 244], [792, 440]];
}
