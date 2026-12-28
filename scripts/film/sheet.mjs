// Pictures laid out as one labelled JPEG, by a page of an open browser (film.mjs's stills, round.mjs's sheet).
import { writeFileSync } from 'node:fs';

export const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
export const address = (jpeg) => `data:image/jpeg;base64,${jpeg.toString('base64')}`;

/** In the page: `cells` ({ x, y, w, h, url, zoom (only the picture's middle, so much larger), title (over it), says (on it, at its foot, or with `centre` in the middle of it), font }) on a `w` by `h` canvas. */
async function paint([w, h, cells, quality]) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  g.fillStyle = '#10141c'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle';
  for (const { x, y, w: a, h: b, url, title, says, centre = false, zoom = 1, font = 24 } of cells) {
    if (url) {
      const p = await createImageBitmap(await (await fetch(url)).blob()), pw = p.width / zoom, ph = p.height / zoom;
      g.drawImage(p, (p.width - pw) / 2, (p.height - ph) / 2, pw, ph, x, y, a, b);
    }
    g.fillStyle = '#fff';
    if (title) { g.font = `700 ${Math.round(font * 1.15)}px system-ui`; g.fillText(title, x + 14, y - font * 0.95, w - 28); }
    if (says && centre) { g.font = `600 ${font}px system-ui`; g.textAlign = 'center'; g.fillText(says, x + a / 2, y + b / 2); g.textAlign = 'left'; }
    else if (says) { g.font = `600 ${font}px system-ui`; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10; for (let i = 0; i < 2; i++) g.fillText(says, x + 14, y + b - font * 0.95, a - 28); g.shadowBlur = 0; }
  }
  return c.toDataURL('image/jpeg', quality);
}

/** Writes the sheet to `file`, its quality brought down till it is under `most` bytes; its size. */
export async function writeSheet(browser, file, [w, h], cells, most = Infinity) {
  const page = await browser.newPage();
  try {
    for (let quality = 0.88; ; quality -= 0.06) {
      const jpeg = bytes(await page.evaluate(paint, [w, h, cells, quality]));
      if (jpeg.length <= most || quality < 0.4) { writeFileSync(file, jpeg); return jpeg.length; }
    }
  } finally { await page.close(); }
}
