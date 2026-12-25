// A picture of what the drawing check found (check.js): the model as it stood, plain grey, with the fault in red (and
// in orange what it cuts into), the whole of it and close up, labelled large. Drawn by the page itself from the
// triangles, so it needs no server and no GPU.
//
//   await pictures(page, [{ title, words, shot: finding.picture() }], 'out.png')

/** Runs in the page: each `{ title, words, shot }` a row of two views on one canvas. */
function paint(rows) {
  const W = 540, H = 440, HEAD = 96;
  const canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.width = W * 2; canvas.height = rows.length * (H + HEAD);
  const g = canvas.getContext('2d');
  g.fillStyle = '#10141c'; g.fillRect(0, 0, canvas.width, canvas.height);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const TONES = [[150, 160, 176], [255, 60, 50], [255, 170, 40]];
  /** The triangles seen from `from`, fitted to the box of `frame`, into a W by H image. `behind`: of the fault, how much is seen. */
  const view = ({ at, tones }, from, frame) => {
    const back = unit(from), right = unit(cross([0, 1, 0], back)), up = cross(back, right);
    const img = new ImageData(W, H), depth = new Float32Array(W * H).fill(-Infinity), kind = new Uint8Array(W * H), top = new Uint8Array(W * H);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < frame.length; i += 3) {
      const p = [frame[i], frame[i + 1], frame[i + 2]], x = dot(p, right), y = dot(p, up);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const scale = Math.min((W - 30) / (x1 - x0 || 1), (H - 30) / (y1 - y0 || 1)), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const sun = unit([back[0] + up[0] * 0.9 + right[0] * 0.5, back[1] + up[1] * 0.9 + right[1] * 0.5, back[2] + up[2] * 0.9 + right[2] * 0.5]);
    for (let t = 0; t < tones.length; t++) {
      const c = [0, 3, 6].map((k) => [at[t * 9 + k], at[t * 9 + k + 1], at[t * 9 + k + 2]]);
      const n = unit(cross(sub(c[1], c[0]), sub(c[2], c[0]))), light = 0.35 + 0.65 * Math.abs(dot(n, sun));
      const q = c.map((p) => [W / 2 + (dot(p, right) - mx) * scale, H / 2 - (dot(p, up) - my) * scale, dot(p, back)]);
      const area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]);
      if (!area) continue;
      for (let y = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))); y <= Math.min(H - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1]))); y++) {
        for (let x = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))); x <= Math.min(W - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0]))); x++) {
          const w = [0, 1, 2].map((i) => { const a = q[(i + 1) % 3], b = q[(i + 2) % 3]; return ((a[0] - x) * (b[1] - y) - (b[0] - x) * (a[1] - y)) / area; });
          if (w[0] < -1e-6 || w[1] < -1e-6 || w[2] < -1e-6) continue;
          const i = y * W + x, z = w[0] * q[0][2] + w[1] * q[1][2] + w[2] * q[2][2];
          if (tones[t]) top[i] = tones[t] === 1 ? 1 : top[i] || 2;
          if (z <= depth[i]) continue;
          depth[i] = z; kind[i] = tones[t];
          img.data.set([...TONES[tones[t]].map((v) => v * light), 255], i * 4);
        }
      }
    }
    let seen = 0;
    for (let i = 0; i < W * H; i++) {
      if (kind[i] === 1) seen++;
      // The fault shows through what stands in front of it.
      if (top[i] === 1 && kind[i] !== 1) for (let k = 0; k < 3; k++) img.data[i * 4 + k] = img.data[i * 4 + k] * 0.55 + TONES[1][k] * 0.45;
      if (!img.data[i * 4 + 3]) img.data.set([16, 20, 28, 255], i * 4);
    }
    return { img, seen };
  };
  rows.forEach(({ title, words, shot }, row) => {
    const y = row * (H + HEAD), fault = shot.at.filter((_, i) => shot.tones[Math.floor(i / 9)] === 1);
    const froms = [[1, 0.7, -1.2], [-1, 0.7, -1.2], [1, 0.7, 1.2], [-1, 0.7, 1.2], [1, -0.7, -1.2], [-1, -0.7, 1.2], [1.5, 0.2, 0], [0, 1.5, 0.1]];
    const near = fault.length ? fault : shot.at;
    const best = froms.map((f, i) => ({ f, seen: view(shot, f, near).seen * (i < 4 ? 1.3 : 1) })).sort((a, b) => b.seen - a.seen)[0].f;
    // Close up: the fault's box and as much again about it.
    const lo = [0, 1, 2].map((k) => Math.min(...near.filter((_, i) => i % 3 === k))), hi = [0, 1, 2].map((k) => Math.max(...near.filter((_, i) => i % 3 === k)));
    const pad = Math.max(...hi.map((v, k) => v - lo[k])) * 0.6;
    const about = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((c) => [0, 1, 2].map((k) => ((c >> k) & 1 ? hi[k] + pad : lo[k] - pad)));
    g.putImageData(view(shot, best, shot.at).img, 0, y + HEAD);
    g.putImageData(view(shot, best, about).img, W, y + HEAD);
    g.fillStyle = '#fff'; g.font = 'bold 34px system-ui'; g.fillText(title, 20, y + 40, W * 2 - 40);
    g.fillStyle = '#ffb4ae'; g.font = '28px system-ui'; g.fillText(words, 20, y + 80, W * 2 - 40);
  });
}

/** Rows of pictures (see above) written to `file`. `page` is any Playwright page. */
export async function pictures(page, rows, file) {
  await page.setContent('<body style="margin:0"></body>');
  await page.evaluate(paint, rows);
  await page.locator('canvas').screenshot({ path: file });
}
