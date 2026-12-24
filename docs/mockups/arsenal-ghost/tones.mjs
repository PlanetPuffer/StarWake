// How light each hull reads: node docs/mockups/arsenal-ghost/tones.mjs
// CIE L* of a hull's own pixels from four sides, cut out by drawing it green (the enemy looks design, §3: half of a
// dark boss's pixels are over about 43).
import { open } from './draw.mjs';
import { empty } from './scenes.mjs';

const { p, close } = await open(), stop = setTimeout(close, 300000);
try {
  for (const name of ['arsenal-a', 'ghost-b']) for (const sky of ['rose', 'blue', 'dark']) {
    const all = [];
    for (const [i, eye] of [[190, 60, -170], [250, 30, 0], [-190, 60, 170], [-60, -110, -190]].entries()) {
      await empty(p, { sky, bearing: [0.9, 1.1, -2.5, 0.9][i] });
      all.push(...await p.evaluate(async ([name, eye]) => {
        const w = warships, look = [0, 0, 0], read = async (url) => { const b = await createImageBitmap(await (await fetch(url)).blob()), g = new OffscreenCanvas(b.width, b.height).getContext('2d'); g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height).data; };
        w.you([900, 900, 900], [0, 2000, 0], 3);
        w.put(name);
        const { hull, flame } = w.ship(name), own = hull.material;
        flame.visible = false;
        hull.material = new w.THREE.MeshBasicMaterial({ color: 0x00a000, toneMapped: false, fog: false });
        const cut = await read(w.snap({ eye, look, quality: 1 }));
        hull.material = own;
        const full = await read(w.snap({ eye, look, quality: 1 })), out = [], lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        for (let k = 0; k < full.length; k += 4 * 7) {
          if (cut[k + 1] < 140 || cut[k + 1] - Math.max(cut[k], cut[k + 2]) < 100) continue;
          const y = 0.2126 * lin(full[k] / 255) + 0.7152 * lin(full[k + 1] / 255) + 0.0722 * lin(full[k + 2] / 255);
          out.push(y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);
        }
        return out;
      }, [name, eye]));
    }
    all.sort((a, b) => a - b);
    console.log(name, `under the ${sky} sky: half over L* ${all[all.length >> 1].toFixed(0)}, nine in ten over ${all[Math.floor(all.length * 0.1)].toFixed(0)}, black (under 10) ${(100 * all.filter((l) => l < 10).length / all.length).toFixed(0)}%`);
  }
} finally { clearTimeout(stop); await close(); }
