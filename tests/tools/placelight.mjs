// How light the planets' pictures are, one build beside another: `node tests/tools/placelight.mjs <out dir> --html main=a.html,new=b.html
// [--planets rocky,ice]`. Each planet is seen from the same five places low over its ground, the first as shaded as most, the others
// ever more, to the most of eighty, and for each build prints the mean and the median lightness (CIE L*, 0 to 100) of what the game draws, the
// flight display aside, then how much lighter the second is, as a share. The pictures stay in <out dir>, `<planet>-<place>-<build>.png`.
// For a change to the ground's light, its shade or the air: a planet's mood is its light on the whole, which no one place shows.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { IDS_APART, SCENES, openGame, setScene } from './gamepage.mjs';

const o = { out: process.argv[2], planets: ['rocky', 'ice', 'desert', 'lava', 'ocean', 'alien'], ratio: 1, size: [1280, 740], html: [], scripts: [IDS_APART] };
const PLACES = 5;
const argv = process.argv.slice(3);
for (let i = 0; i < argv.length; i++) {
  const flag = argv[i], value = () => argv[++i] ?? (() => { throw new Error(`${flag} needs a value`); })();
  if (flag === '--planets') o.planets = value().split(',');
  else if (flag === '--html') o.html = value().split(',').map((h) => h.split('='));
  else throw new Error(`unknown option ${flag}`);
}
if (!o.out || o.html.length < 1) throw new Error('an output folder and --html name=file are needed');
mkdirSync(o.out, { recursive: true });

/** Page code: your ship at the `k`th place, its picture's PNG and its light. */
const LOOK = (k) => (async () => {
  const sw = starwake, { sim, gfx } = sw, t = sim.terrain, f = sim.player.flight, V = f.position.constructor;
  sim.invincible = true;
  // Eighty places and ways, by how much of the ground before each lies in the shadow of a hill or a rock: the middle one, then ever more shaded ones, to the most.
  const tall = Math.tan(t.plan.sunElevation), sx = Math.sin(t.plan.sunAzimuth), sz = Math.cos(t.plan.sunAzimuth), sun = new V(sx, tall, sz).normalize();
  const rocks = sim.props.flatMap((p) => p.spheres).filter((s) => s.radius > 12);
  const dark = (x, z) => {
    const y = t.surfaceAt(x, z) + 1;
    for (let s = 20; s < 500; s += 20) if (t.surfaceAt(x + sx * s, z + sz * s) > y + s * tall) return 1;
    return rocks.some(({ pos: [a, b, c], radius }) => { const u = a - x, v = b - y, w = c - z, on = u * sun.x + v * sun.y + w * sun.z; return on > radius && u * u + v * v + w * w - on * on < radius * radius; }) ? 1 : 0;
  };
  const { x, z, way } = Array.from({ length: 80 }, (_, n) => {
    const far = 150 + 16 * n, x = Math.sin(n * 2.4) * far, z = Math.cos(n * 2.4) * far, way = t.plan.sunAzimuth + n * 1.7;
    let shade = 0;
    for (let s = 20; s <= 260; s += 30) for (const o of [-0.25, 0, 0.25]) shade += dark(x + Math.sin(way + o) * s, z + Math.cos(way + o) * s);
    return { x, z, way, shade };
  }).sort((a, b) => a.shade - b.shade)[[40, 64, 72, 77, 79][k]];
  let top = -Infinity;
  for (let s = -40; s < 160; s += 10) top = Math.max(top, t.surfaceAt(x + Math.sin(way) * s, z + Math.cos(way) * s));
  const eye = new V(x, top + 32, z), to = new V(x + Math.sin(way) * 300, top - 20, z + Math.cos(way) * 300), turned = gfx.camera.matrix.clone().lookAt(eye, to, new V(0, 1, 0));
  for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false;
  for (let i = 0; i < 90; i++) {
    f.position.copy(eye);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(turned);
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  gfx.render();
  const url = gfx.renderer.domElement.toDataURL('image/png'), image = new Image();
  image.src = url;
  await image.decode();
  const c = new OffscreenCanvas(image.width / 2, image.height / 2).getContext('2d');
  c.drawImage(image, 0, 0, c.canvas.width, c.canvas.height);
  const { data } = c.getImageData(0, 0, c.canvas.width, c.canvas.height), light = [], line = (v) => (v <= 10.3 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  for (let i = 0; i < data.length; i += 4) { const y = 0.2126 * line(data[i]) + 0.7152 * line(data[i + 1]) + 0.0722 * line(data[i + 2]); light.push(y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y); }
  light.sort((a, b) => a - b);
  return { url, mean: light.reduce((s, v) => s + v, 0) / light.length, median: light[light.length >> 1] };
})();

const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
try {
  const read = {};
  for (const [name, file] of o.html) {
    const tab = await openGame(browser, file, o);
    for (const planet of o.planets) {
      await setScene(tab, SCENES[planet]);
      for (let k = 0; k < PLACES; k++) {
        const { url, mean, median } = await tab.evaluate(LOOK, k);
        writeFileSync(join(o.out, `${planet}-${k}-${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
        ((read[planet] ??= {})[name] ??= []).push([mean, median]);
      }
    }
    await tab.close();
  }
  const over = (list, at) => list.reduce((s, v) => s + v[at], 0) / list.length, share = (a, b) => `${b >= a ? '+' : ''}${((100 * (b - a)) / a).toFixed(1)}%`;
  const [[first], ...others] = o.html;
  for (const [planet, by] of Object.entries(read)) {
    console.log(`${planet.padEnd(8)} ${first}: mean ${over(by[first], 0).toFixed(1)} median ${over(by[first], 1).toFixed(1)}`);
    for (const [name] of others) console.log(`         ${name}: mean ${over(by[name], 0).toFixed(1)} (${share(over(by[first], 0), over(by[name], 0))}) median ${over(by[name], 1).toFixed(1)} (${share(over(by[first], 1), over(by[name], 1))})  by place ${by[name].map((v, k) => share(by[first][k][0], v[0])).join(' ')}`);
  }
} finally {
  await browser.close();
}
