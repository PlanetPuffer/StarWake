// What the pictures need over the studio: the camera put anywhere, models stood and framed together, and panels laid out
// into one labelled picture.
import * as THREE from 'three';

const turn = new THREE.Quaternion();
/** Stage point to world. */
const at = (p) => new THREE.Vector3(...p).applyQuaternion(turn);

/** Stand `list` ([model, { spot, yaw, pitch }]) on the stage, everything else off it. */
function stage(list) {
  return list.map(([name, o = {}], i) => { const m = studio.put(name, { ...o, keep: i > 0 }); if (i === 0) turn.copy(m.holder.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(o.pitch ?? 0, o.yaw ?? 0, 0, 'YXZ')).invert());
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

/** Look at what stands on the stage ([model, opts] lists or objects) from toward `from`, all of them filling the picture, or its middle part `aspect` wide to high. */
function frame(names, from, fill = 1, aspect = 0, fov = 30) {
  const box = new THREE.Box3(), inverse = turn.clone().invert(), v = new THREE.Vector3(), pts = [];
  starwake.gfx.scene.updateMatrixWorld(true);
  for (const name of names) {
    const holder = name.isObject3D ? name : studio.put(name[0], { ...name[1], keep: true }).holder;
    holder.updateMatrixWorld(true);
    // What is hidden, and light drawn over the picture, is not framed.
    holder.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyQuaternion(inverse); pts.push(v.clone()); box.expandByPoint(v); }
    });
  }
  const back = new THREE.Vector3(...from).normalize(), right = new THREE.Vector3(0, 1, 0).cross(back).normalize(), up = back.clone().cross(right);
  const mid = box.getCenter(new THREE.Vector3()), cam = starwake.gfx.camera, ty = Math.tan((fov * Math.PI) / 360), tx = ty * (aspect || cam.aspect);
  // Twice: centre the silhouette as it is seen, then stand just far enough back for every point.
  let away = 0;
  for (let pass = 0; pass < 3; pass++) {
    // Folded, not spread: a whole fort has more points than a call takes arguments.
    away = pts.reduce((m, p) => { const d = p.clone().sub(mid); return Math.max(m, d.dot(back) + Math.max(Math.abs(d.dot(right)) / tx, Math.abs(d.dot(up)) / ty) * fill); }, -Infinity);
    const on = pts.reduce((r, p) => { const d = p.clone().sub(mid), z = away - d.dot(back), x = d.dot(right) / z, y = d.dot(up) / z; return [Math.min(r[0], x), Math.max(r[1], x), Math.min(r[2], y), Math.max(r[3], y)]; }, [Infinity, -Infinity, Infinity, -Infinity]);
    const cx = (on[0] + on[1]) / 2, cy = (on[2] + on[3]) / 2;
    if (pass < 2) mid.addScaledVector(right, cx * away).addScaledVector(up, cy * away);
  }
  camera(mid.clone().addScaledVector(back, away).toArray(), mid.toArray(), fov);
}

/**
 * The picture now (its middle part, `aspect` wide to high, if given), marked: each of `marks` ([words, stage point, rise,
 * circle]) written over its point, and each of `hud` ([words, share across, share down, colour, size, align]) written on the glass.
 */
function take(marks = [], aspect = 0, hud = []) {
  const canvas = starwake.gfx.renderer.domElement, over = aspect > canvas.width / canvas.height;
  const wide = aspect && !over ? Math.round(canvas.height * aspect) : canvas.width, high = over ? Math.round(canvas.width / aspect) : canvas.height;
  const c = Object.assign(document.createElement('canvas'), { width: wide, height: high }), g = c.getContext('2d'), left = (wide - canvas.width) / 2, top = (high - canvas.height) / 2;
  g.drawImage(canvas, left, top);
  g.fillStyle = g.strokeStyle = '#fff';
  g.lineWidth = 3; g.textAlign = 'center';
  g.shadowColor = '#000'; g.shadowBlur = 8;
  g.font = `bold ${Math.round(c.width / 30)}px system-ui`;
  for (const [words, point, rise = 80, circle = 0] of marks) {
    const p = at(point).project(starwake.gfx.camera), x = ((p.x + 1) / 2) * canvas.width + left, y = ((1 - p.y) / 2) * canvas.height + top;
    const half = g.measureText(words).width / 2;
    g.fillText(words, Math.max(half + 8, Math.min(c.width - half - 8, x)), y - rise);
    if (circle) { g.beginPath(); g.arc(x, y, circle, 0, Math.PI * 2); g.stroke(); }
    g.beginPath();
    if (rise < 0) { g.moveTo(x, y - rise - g.measureText('M').width - 8); g.lineTo(x, y + 34); } else { g.moveTo(x, y - rise + 14); g.lineTo(x, y - (circle || 30)); }
    g.stroke();
  }
  for (const [words, x, y, colour = '#fff', size = c.width / 30, align = 'center'] of hud) { g.fillStyle = colour; g.textAlign = align; g.font = `bold ${Math.round(size)}px system-ui`; g.fillText(words, x * c.width, y * c.height); }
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

/** Draw again what now stands, from where the camera is. */
function redraw() { starwake.view.redraw(); starwake.view.redraw(); }

export const sketch = { stage, camera, frame, redraw, take, compose };
