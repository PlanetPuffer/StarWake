// What the pictures need over the studio: the camera put anywhere, the wave fronts drawn (thin, pale, see-through, bending
// the stars behind them, hidden by what stands before them), and panels laid out into one labelled picture.
import * as THREE from 'three';

const turn = new THREE.Quaternion();
const fronts = [];
/** Stage point to world. */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(turn);

/** Stand `list` ([model, { spot, yaw, pitch }]) on the stage, everything else off it. */
function stage(list) {
  return list.map(([name, o = {}], i) => { const m = studio.put(name, { ...o, keep: i > 0 }); m.holder.userData.stood = true; if (i === 0) turn.copy(m.holder.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch ?? 0, o.yaw ?? 0, 0, 'YXZ')).invert());
    return m.holder.children[0].position.toArray().map((v, j) => v + (o.spot?.[j] ?? 0)); // its drawing's origin, unturned
  });
}

/** The camera at `eye` looking at `target`. */
function camera(eye, target, fov = 30) {
  const cam = starwake.gfx.camera;
  cam.position.copy(at(eye));
  cam.up.set(0, 1, 0);
  cam.lookAt(at(target));
  cam.fov = fov;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  starwake.view.redraw();
  starwake.view.redraw();
}

/** Look at models on the stage from toward `from`, all of them filling the picture, or its middle part `aspect` wide to high. */
function frame(names, from, fill = 1, aspect = 0, fov = 30) {
  const box = new THREE.Box3(), inverse = turn.clone().invert(), v = new THREE.Vector3(), pts = [];
  starwake.gfx.scene.updateMatrixWorld(true);
  for (const name of names) {
    const { holder } = studio.put(name[0], { ...name[1], keep: true });
    holder.userData.stood = true;
    holder.updateMatrixWorld(true);
    holder.traverse((o) => {
      if (!o.isMesh) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyQuaternion(inverse); pts.push(v.clone()); box.expandByPoint(v); }
    });
  }
  const back = new THREE.Vector3(...from).normalize(), right = new THREE.Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right);
  const mid = box.getCenter(new THREE.Vector3()), cam = starwake.gfx.camera, ty = Math.tan((fov * Math.PI) / 360), tx = ty * (aspect || cam.aspect);
  // Twice: centre the silhouette as it is seen, then stand just far enough back for every point.
  let away = 0;
  for (let pass = 0; pass < 3; pass++) {
    away = Math.max(...pts.map((p) => { const d = p.clone().sub(mid); return d.dot(back) + Math.max(Math.abs(d.dot(right)) / tx, Math.abs(d.dot(up)) / ty) * fill; }));
    const on = pts.map((p) => { const d = p.clone().sub(mid), z = away - d.dot(back); return [d.dot(right) / z, d.dot(up) / z]; });
    const cx = (Math.min(...on.map((q) => q[0])) + Math.max(...on.map((q) => q[0]))) / 2, cy = (Math.min(...on.map((q) => q[1])) + Math.max(...on.map((q) => q[1]))) / 2;
    if (pass < 2) mid.addScaledVector(right, cx * away).addScaledVector(up, cy * away);
  }
  camera(mid.clone().addScaledVector(back, away).toArray(), mid.toArray(), fov);
}

// ---------- the wave fronts ----------

const VERT = `attribute vec2 band; attribute float gain; varying vec2 vBand; varying float vGain; varying vec3 vAt;
void main() { vBand = band; vGain = gain; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// band: x across the front (0 its leading edge, 1 its trailing), y along it in radians of its own ripple.
const FRAG = `uniform sampler2D screen; uniform vec2 size; uniform float strength, bend; uniform vec3 quietA, quietB; uniform float wave, shift;
varying vec2 vBand; varying float vGain; varying vec3 vAt;
void main() {
  float x = vBand.x;
  float lead = exp(-pow((x - 0.08) / 0.05, 2.0)), second = exp(-pow((x - 0.42) / 0.035, 2.0)), third = exp(-pow((x - 0.66) / 0.025, 2.0));
  float body = smoothstep(0.0, 0.06, x) * (1.0 - smoothstep(0.1, 1.0, x));
  float edge = lead + second * 0.55 + third * 0.3;
  float g = vGain, cross = 0.0;
  if (wave > 0.0) { // two voices: where they add it is bright, where they cancel it is not there at all
    float dA = distance(vAt.xz, quietA.xz), dB = distance(vAt.xz, quietB.xz);
    float c = 0.5 - 0.5 * cos(6.28318 * (dA - dB) / wave);
    float other = fract((quietA.y > 0.5 ? dA : dB) / wave - shift);
    g *= smoothstep(0.12, 0.75, c);
    cross = exp(-pow(min(other, 1.0 - other) / 0.09, 2.0)) * g;
  }
  vec2 uv = gl_FragCoord.xy / size;
  float slope = cos(x * 9.42) * body;
  vec2 push = vec2(dFdx(x), dFdy(x)); push = length(push) > 0.0 ? normalize(push) : vec2(0.0);
  vec3 behind = texture2D(screen, uv + push * slope * bend * g / size).rgb;
  float a = clamp((edge * 0.78 + body * 0.13) * g * strength, 0.0, 0.92);
  vec3 col = mix(behind, vec3(0.78, 0.88, 0.95), a);
  col = mix(col, vec3(0.96, 0.99, 1.0), cross * (lead + second + body * 0.25) * 0.85);
  gl_FragColor = vec4(col, clamp(g * (edge * 2.0 + body * 1.5), 0.0, 1.0));
}`;

/** A front as a strip between two rows of points (`lead`, `trail`), `gain(i)` how strong at step i. */
function strip(lead, trail, gain) {
  const pos = [], band = [], g = [];
  for (let i = 0; i < lead.length - 1; i++) {
    const q = [[lead[i], 0, i], [trail[i], 1, i], [trail[i + 1], 1, i + 1], [lead[i], 0, i], [trail[i + 1], 1, i + 1], [lead[i + 1], 0, i + 1]];
    for (const [p, x, j] of q) { pos.push(...p); band.push(x, j); g.push(gain(j)); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('band', new THREE.Float32BufferAttribute(band, 2));
  geo.setAttribute('gain', new THREE.Float32BufferAttribute(g, 1));
  return geo;
}

const N = 160;
/** A ring front across z: its middle `c`, outer radius `r`, `wide`, its gap `gap` radians round `open`. */
function ring({ c, r, wide, gap, open, strength = 1 }) {
  const rows = [r, r - wide].map((q) => Array.from({ length: N + 1 }, (_, i) => { const a = open + gap / 2 + ((Math.PI * 2 - gap) * i) / N; return [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2]]; }));
  fronts.push({ geo: strip(rows[0], rows[1], (i) => Math.min(1, Math.min(i, N - i) / 4)), strength, bend: 16 });
}
/** A flat front in the level plane: an annulus about `c` of outer radius `r`. */
function level({ c, r, wide, strength = 1, from = 0, to = Math.PI * 2 }) {
  const rows = [r, r - wide].map((q) => Array.from({ length: N * 2 + 1 }, (_, i) => { const a = from + ((to - from) * i) / (N * 2); return [c[0] + Math.cos(a) * q, c[1], c[2] + Math.sin(a) * q]; }));
  fronts.push({ geo: strip(rows[0], rows[1], () => 1), strength, bend: 14 });
}
/** The two voices: fronts of `c[0]` and `c[1]`, `wave` apart out to `far`, standing `tall` about height `y`, and lying in it. */
function voices({ c, wave, shifts, from, far, tall, y }) {
  c.forEach((centre, s) => {
    for (let n = 0; n < 40; n++) {
      const r = (n + shifts[s]) * wave;
      if (r < from || r > far) continue;
      const other = c[1 - s], quietA = new THREE.Vector3(c[0][0], s === 1 ? 1 : 0, c[0][2]), quietB = new THREE.Vector3(c[1][0], 0, c[1][2]);
      const fade = (i) => 1 - 0.55 * (r / far) ** 2;
      const row = (q, h) => Array.from({ length: N * 3 + 1 }, (_, i) => { const a = (i / (N * 3)) * Math.PI * 2; return [centre[0] + Math.cos(a) * q, h, centre[2] + Math.sin(a) * q]; });
      const u = { quietA, quietB, wave, shift: shifts[1 - s] };
      fronts.push({ geo: strip(row(r, y), row(r - wave * 0.34, y), fade), strength: 0.75, bend: 9, u }); // lying
      fronts.push({ geo: strip(row(r, y), row(r, y - tall), fade), strength: 0.55, bend: 7, u });       // and hanging
      fronts.push({ geo: strip(row(r, y), row(r, y + tall), fade), strength: 0.55, bend: 7, u });
    }
  });
}

let target = null, screen = null;
/** The picture as it stands with the fronts over it, hidden where a model stands before them; the fronts are spent. */
function waves() {
  const { renderer, camera: cam } = starwake.gfx, canvas = renderer.domElement, w = canvas.width, h = canvas.height;
  const held = document.createElement('canvas');
  held.width = w; held.height = h;
  held.getContext('2d').drawImage(canvas, 0, 0);
  screen = new THREE.CanvasTexture(held);
  screen.minFilter = screen.magFilter = THREE.LinearFilter;
  screen.generateMipmaps = false;
  target = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = (map) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }' }));
  const clear = renderer.autoClear;
  renderer.autoClear = false;
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(quad(screen), flat);
  // What stands, into the depth only.
  const standing = starwake.gfx.scene.children.filter((o) => o.userData.stood);
  const meshes = [];
  for (const s of standing) s.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) { o.material.colorWrite = false; if (o.material.transparent) o.visible = false; }
  for (const s of standing) renderer.render(s, cam);
  for (const o of meshes) { o.material.colorWrite = true; o.visible = true; }
  const group = new THREE.Scene();
  group.quaternion.copy(turn);
  group.updateMatrixWorld(true);
  for (const { geo, strength, bend, u } of fronts.splice(0)) {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { screen: { value: screen }, size: { value: new THREE.Vector2(w, h) }, strength: { value: strength }, bend: { value: bend }, quietA: { value: u?.quietA ?? new THREE.Vector3() }, quietB: { value: u?.quietB ?? new THREE.Vector3() }, wave: { value: u?.wave ?? 0 }, shift: { value: u?.shift ?? 0 } } }));
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  renderer.render(group, cam);
  renderer.setRenderTarget(null);
  renderer.render(quad(target.texture), flat);
  renderer.autoClear = clear;
}

/** The picture now (its middle part, `aspect` wide to high, if given), marked: each of `marks` ([words, stage point, rise, circle]) written over its point. */
function take(marks = [], aspect = 0) {
  const canvas = starwake.gfx.renderer.domElement, wide = aspect ? Math.round(canvas.height * aspect) : canvas.width;
  const c = Object.assign(document.createElement('canvas'), { width: wide, height: canvas.height }), g = c.getContext('2d');
  g.drawImage(canvas, (wide - canvas.width) / 2, 0);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 3; g.textAlign = 'center';
  g.shadowColor = '#000'; g.shadowBlur = 8;
  g.font = `bold ${Math.round(c.width / 30)}px system-ui`;
  for (const [words, point, rise = 80, circle = 0] of marks) {
    const p = at(point).project(starwake.gfx.camera), x = ((p.x + 1) / 2) * c.width, y = ((1 - p.y) / 2) * c.height;
    g.fillText(words, x, y - rise);
    if (circle) { g.beginPath(); g.arc(x, y, circle, 0, Math.PI * 2); g.stroke(); }
    g.beginPath();
    if (rise < 0) { g.moveTo(x, y - rise - g.measureText('M').width - 8); g.lineTo(x, y + 34); } else { g.moveTo(x, y - rise + 14); g.lineTo(x, y - (circle || 30)); }
    g.stroke();
  }
  return c.toDataURL('image/png');
}

/** One picture 1600 wide from rows of panels ([{ url, label }]) under a title and a line of words. */
async function compose(title, words, rows) {
  const W = 1600, pad = 8, LABEL = 70, sizes = [];
  const images = [];
  for (const row of rows) images.push(await Promise.all(row.map(async (p) => ({ ...p, image: await createImageBitmap(await (await fetch(p.url)).blob()) }))));
  for (const row of images) { const w = (W - pad * (row.length + 1)) / row.length; sizes.push([w, Math.round((w * row[0].image.height) / row[0].image.width)]); }
  const HEAD = 90 + words.length * 48 + 10, height = HEAD + sizes.reduce((s, [, h]) => s + h + LABEL + pad, 0);
  const c = Object.assign(document.createElement('canvas'), { width: W, height }), g = c.getContext('2d');
  g.fillStyle = '#10141c'; g.fillRect(0, 0, W, height);
  g.fillStyle = '#fff'; g.font = 'bold 64px system-ui'; g.fillText(title, 24, 72, W - 48);
  g.fillStyle = '#c8d2e0'; g.font = '38px system-ui'; words.forEach((line, i) => g.fillText(line, 24, 128 + i * 48, W - 48));
  let y = HEAD;
  images.forEach((row, r) => {
    const [w, h] = sizes[r];
    row.forEach(({ image, label }, i) => {
      const x = pad + i * (w + pad);
      g.fillStyle = '#fff'; g.font = `bold ${row.length > 2 ? 40 : 42}px system-ui`; g.fillText(label, x + 16, y + 50, w - 24);
      g.drawImage(image, x, y + LABEL, w, h);
    });
    y += h + LABEL + pad;
  });
  return c.toDataURL('image/jpeg', 0.9);
}

export const sketch = { stage, camera, frame, ring, level, voices, waves, take, compose };
