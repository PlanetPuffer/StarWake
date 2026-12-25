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

const VERT = `varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// A front is one thin pale sheet: vAt.x along it, vAt.y up it. Faint between a bright upper and lower edge, bending what
// is behind it, and fading out at its two ends.
const FRAG = `uniform sampler2D screen; uniform vec2 size; uniform float strength; varying vec2 vAt;
void main() {
  float t = vAt.y, ends = smoothstep(0.0, 0.12, vAt.x) * (1.0 - smoothstep(0.88, 1.0, vAt.x));
  float edge = exp(-pow((t - 0.035) / 0.022, 2.0)) + exp(-pow((t - 0.965) / 0.022, 2.0));
  float fill = 0.13 + 0.05 * sin(t * 18.85);
  vec2 uv = gl_FragCoord.xy / size;
  vec3 behind = texture2D(screen, uv + vec2(sin(t * 9.42) * 5.0, cos(vAt.x * 25.0) * 2.0) * ends / size).rgb;
  float a = clamp((edge * 0.85 + fill) * ends * strength, 0.0, 0.95);
  gl_FragColor = vec4(mix(behind, vec3(0.8, 0.9, 0.96), a), ends > 0.01 ? 1.0 : 0.0);
}`;

/** A front standing from `y0` to `y1` along the plan's line `line(s)` ([x, z]), s 0 to 1. */
function front({ line, y0, y1, strength = 1 }) {
  const N = 96, pos = [], uv = [];
  for (let i = 0; i < N; i++) {
    const [a, b] = [i / N, (i + 1) / N], [p, q] = [line(a), line(b)];
    for (const [s, at, y] of [[a, p, 0], [b, q, 0], [b, q, 1], [a, p, 0], [b, q, 1], [a, p, 1]]) { pos.push(at[0], y ? y1 : y0, at[1]); uv.push(s, y); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  fronts.push({ geo, strength });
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
  for (const { geo, strength } of fronts.splice(0)) {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { screen: { value: screen }, size: { value: new THREE.Vector2(w, h) }, strength: { value: strength } } }));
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

export const sketch = { stage, camera, frame, front, waves, take, compose };
