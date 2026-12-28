// Your display over a film, as the game draws it: goal, the boss's bar, shield, hull and boost, the radar, what is said and
// the sight (communion.js, ../starwake-fight). All of it told by the state, so a picture is the same whenever it is drawn.
import * as THREE from 'three';
import { TAU, clamp, ease, hash } from '../starwake-boss/blocks.js';

export const W = 1280, H = 720, INK = '#e6edf7', MUTE = '#8fa2b8', PLATE = 'rgba(7,12,20,.72)', FACE = '"Chakra Petch", "Avenir Next", system-ui', MONO = '"IBM Plex Mono", Menlo, monospace';
const CREW = ['PATIENCE', 'KEPT', 'HOME', 'WREN', 'ASH', 'MARGIT', 'ODELL', 'IONA', 'TOVE', 'BRAM', 'SAUL', 'EDITH'];
/** `words` a line at the foot; `bar` how far the boss's bar is there; `call` ([name, k]) an attack's name as it begins; `hurt` how lately you were hit; `out` how black the picture is, `fade` how far its words are there. */
function drawHud(g, { on: shown = 1, warm = 0, vitals = [42, 71, 88], boss = 0.5, goal = 'THE LAST DUEL', target = null, foe = [0.2, -0.5], foes = 1, crew = 0, log = [], v = 0, words = null, place = 'PAST THE LAST BEACON', name = 'THE STARWAKE', bar: barred = 1, call = null, hurt = 0, out = 0, fade = 1 }) {
  g.clearRect(0, 0, W, H); g.globalAlpha = 1;
  if (hurt > 0) { const r = g.createRadialGradient(640, 360, 330, 640, 360, 780); r.addColorStop(0, 'rgba(255,60,30,0)'); r.addColorStop(1, `rgba(255,60,30,${0.4 * hurt})`); g.fillStyle = r; g.fillRect(0, 0, W, H); }
  if (out > 0) { g.fillStyle = `rgba(0,0,0,${out})`; g.fillRect(0, 0, W, H); }
  g.globalAlpha = shown; g.textBaseline = 'alphabetic';
  const text = (s, x, y, size, color, { align = 'left', face = FACE, weight = 600, a = 1 } = {}) => { g.globalAlpha = shown * a; g.font = `${weight} ${size}px ${face}`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y); g.globalAlpha = shown; };
  /** One word goes softly as the other comes. */
  const turn = (a, b, u, ...rest) => { const o = rest[4] ?? {}; const { a: own = 1 } = o; text(u < 0.5 ? a : b, ...rest.slice(0, 4), { ...o, a: own * Math.min(1, 2.5 * Math.abs(1 - 2 * u)) }); };
  const w = (i) => clamp(warm * 6 - i), box = (x, y, bw, bh, c = PLATE) => { g.fillStyle = c; g.fillRect(x, y, bw, bh); };
  // The goal, and its bar.
  box(20, 20, 212, 44); text(place, 30, 36, 11, MUTE, { face: MONO, weight: 500 }); turn(goal, 'HOME', w(4), 30, 57, 18, '#9fe2ff');
  const whole = shown; shown *= barred; g.globalAlpha = shown; box(452, 18, 376, 38); turn(name, 'WAYFARER', w(3), 464, 35, 13, w(3) > 0.5 ? '#9fe2ff' : '#ff8074', { weight: 700 }); g.fillStyle = 'rgba(163,180,198,.22)'; g.fillRect(464, 42, 352, 6); g.fillStyle = w(3) > 0.5 ? '#e8b878' : '#ff5547'; g.fillRect(464, 42, 352 * boss, 6); shown = whole; g.globalAlpha = shown;
  if (call) { g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 6; text(call[0], 640, 82, 19, '#ffe2b8', { align: 'center', a: call[1] }); g.shadowBlur = 0; }
  // Shield, hull and boost: the figures are always true.
  box(426, 606, 428, 46, 'rgba(6,10,17,.93)');
  const bar = (x, y, bw, bh, u, c) => { g.fillStyle = 'rgba(163,180,198,.22)'; g.fillRect(x, y, bw, bh); g.fillStyle = c; g.fillRect(x, y, bw * u, bh); };
  turn('SHIELD', 'HELD', w(1), 436, 626, 12, '#c3d0df'); bar(486, 614, 88, 13, vitals[0] / 115, '#5fb2ff'); text(`${vitals[0]}`, 616, 628, 19, INK, { align: 'right', face: MONO, weight: 700 });
  turn('HULL', 'WARM', w(0), 640, 626, 12, w(0) > 0.5 ? '#ffd9a0' : '#c3d0df'); bar(686, 614, 108, 13, vitals[1] / 90, '#ffb24a'); text(`${vitals[1]}`, 844, 628, 19, INK, { align: 'right', face: MONO, weight: 700 });
  turn('BOOST', 'KEPT', w(2), 436, 646, 12, '#c3d0df'); bar(486, 638, 308, 6, vitals[2] / 100, '#c4a2ff'); text(`${vitals[2]}`, 844, 646, 13, INK, { align: 'right', face: MONO, weight: 700 });
  const tile = (x, key, name, to) => { box(x, 658, 60, 46); g.strokeStyle = 'rgba(159,226,255,.55)'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, 658.5, 59, 45); box(x + 4, 662, 15, 15, INK); text(key, x + 11.5, 674, 12, '#07101c', { align: 'center', face: MONO, weight: 700 }); turn(name, to, w(5), x + 30, 697, 11, INK, { align: 'center' }); };
  tile(574, '1', 'SEEKER', 'STAY'); tile(646, 'Q', 'CLOAK', 'REST');
  // The radar. Its one mark is your enemy; then friends come, each with a name.
  const X = 84, Y = 640, R = 56; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fillStyle = PLATE; g.fill(); g.strokeStyle = 'rgba(163,180,198,.7)'; g.lineWidth = 1.5; g.stroke(); g.beginPath(); g.arc(X, Y, R / 2, 0, TAU); g.strokeStyle = 'rgba(159,226,255,.2)'; g.stroke();
  g.fillStyle = '#9fe2ff'; g.beginPath(); g.moveTo(X, Y - 6); g.lineTo(X + 4, Y + 5); g.lineTo(X, Y + 2); g.lineTo(X - 4, Y + 5); g.fill();
  const dot = (x, y, c, a = 1) => { g.globalAlpha = shown * a; g.fillStyle = c; g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fill(); g.globalAlpha = shown; };
  if (foes) { g.save(); g.translate(X + foe[0] * R, Y + foe[1] * R); g.rotate(Math.PI / 4); g.fillStyle = '#ff5547'; g.fillRect(-4, -4, 8, 8); g.restore(); }
  for (let i = 0; i < 46; i++) { const a = clamp(crew * 50 - i); if (a <= 0) continue; const q = hash(i, 71) * TAU + v * 0.03, r = R * (0.18 + 0.76 * Math.sqrt(hash(i, 73))); dot(X + Math.cos(q) * r, Y + Math.sin(q) * r, '#7cb2ff', a * 0.95); }
  CREW.slice(0, 8).forEach((name, i) => { const a = clamp(crew * 10 - i); if (a <= 0) return; const y = 592 + i * 14.5; dot(160, y - 4, '#7cb2ff', a); text(name, 170, y, 12.5, '#a9ccff', { a, face: MONO }); });
  // What is said: over the radar.
  log.forEach(({ name, text: line, color = '#7cb2ff', k = 1 }, i) => { if (k <= 0) return; const y = 562 - (log.length - 1 - i) * 27; g.globalAlpha = shown * k; g.font = `600 16px ${FACE}`; const nw = name ? g.measureText(name).width + 10 : 0; g.font = `500 16px ${FACE}`; const lw = g.measureText(line).width; g.fillStyle = PLATE; g.fillRect(24, y - 17, nw + lw + 22, 24); g.fillStyle = color; g.fillRect(24, y - 17, 3, 24); if (name) text(name, 35, y, 16, color, { a: k }); text(line, 35 + nw, y, 16, INK, { a: k, weight: 500 }); });
  // The sight and what it is on.
  g.strokeStyle = '#9fe2ff'; g.globalAlpha = shown * 0.8; g.lineWidth = 1.5; g.beginPath(); for (const [a, b, c, d] of [[-13, 0, -5, 0], [5, 0, 13, 0], [0, -13, 0, -5], [0, 5, 0, 13]]) { g.moveTo(640 + a, 330 + b); g.lineTo(640 + c, 330 + d); } g.stroke(); g.beginPath(); g.arc(640, 352, 8, 0, TAU); g.stroke();
  if (target) { const [x, y, size, a = 1] = target; g.globalAlpha = shown * a; g.strokeStyle = w(3) > 0.5 ? '#9fe2ff' : '#ff8074'; g.strokeRect(x - size, y - size, size * 2, size * 2); turn(name, 'WAYFARER', w(3), x, y + size + 17, 13, w(3) > 0.5 ? '#9fe2ff' : '#ff8074', { align: 'center', a }); }
  g.globalAlpha = 1;
  if (words) { g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 8; const [head, line] = words; g.textAlign = 'right'; g.fillStyle = '#fff'; g.globalAlpha = fade; if (head) { g.font = '700 30px system-ui'; g.fillText(head, 1254, 662); } if (line) { g.font = '500 22px system-ui'; g.fillText(line, 1254, 693); } g.shadowBlur = 0; }
}
export const HUD = {
  name: 'display', origin: true, unit: 1,
  pieces: { all: { object() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: map } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * 0.66, c.a); }' }));
    m.frustumCulled = false; m.renderOrder = 999; m.userData.dark = true; return m;
  } } },
  pose(state, { all }) { const map = all.children[0].material.uniforms.map.value, g = map.image.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); drawHud(g, state); map.needsUpdate = true; },
};
/** Where on the display the point `p` is seen, in the shot `cam`. */
export const seen = (p, { eye, look, up = [0, 1, 0], fov = 60 }) => { const c = new THREE.PerspectiveCamera(fov, W / H, 1, 9000); c.position.fromArray(eye); c.up.fromArray(up); c.lookAt(...look); c.updateMatrixWorld(true); const q = new THREE.Vector3(...p).project(c); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * H, q.z < 1]; };

