// The phone pictures of the Starwake's shapes, from the design page on the machine's own GPU: node docs/mockups/starwake/pictures.mjs
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const here = new URL('.', import.meta.url);
const file = (name) => decodeURIComponent(new URL(name, here).pathname);
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 80000);
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1500 } });
  await page.goto(new URL('starwake.html', here).href);
  /** One picture: the page's scene from `eye` at `aim`, both from the ship; `row` stands the two others beside it. */
  const shoot = (o) => page.evaluate(({ set, w, h, eye, aim, fov, row, wake }) => {
    const p = window.starwakePage, { x, y, z } = (Object.assign(p.state, { view: 'beside', sky: 'dark', quality: 'high', speed: 'cruise', run: false }, set), p.restart(), p.flight.p);
    p.renderer.setPixelRatio(1);
    p.renderer.setSize(w * 2, h * 2, false);
    p.ships.ironclad.visible = p.ships.wayfarer.visible = Boolean(row);
    if (row) { p.ships.ironclad.position.set(x + row[0], y, z); p.ships.wayfarer.position.set(x + row[1], y, z); }
    p.wake.mesh.visible = wake;
    p.camera.fov = fov;
    p.camera.aspect = w / h;
    p.camera.position.set(x + eye[0], y + eye[1], z + eye[2]);
    p.camera.lookAt(x + aim[0], y + aim[1], z + aim[2]);
    p.camera.updateProjectionMatrix();
    p.renderer.render(p.scene, p.camera);
    p.wake.mesh.visible = true;
    return p.renderer.domElement.toDataURL('image/jpeg', 0.95);
  }, o);
  const sheet = await browser.newPage({ viewport: { width: 1080, height: 1500 } });
  const save = async (name, body, height) => {
    await sheet.setViewportSize({ width: 1080, height });
    await sheet.setContent(`<style>body{margin:0;background:#0b0e14;color:#eef1f6;font:500 34px system-ui,sans-serif}figure{margin:0;position:relative}img{display:block;width:100%}
      b{position:absolute;left:44px;top:20px;font-size:170px;font-weight:700;line-height:1}i{position:absolute;font-style:normal;transform:translateX(-50%);color:#b9c1ce}figure+figure{border-top:3px solid #2a3240}i{bottom:10px}s{position:absolute;left:44px;top:24px;text-decoration:none;font-size:38px;color:#b9c1ce}u{position:absolute;left:44px;top:214px;text-decoration:none;font-size:44px}
      .two{display:grid;grid-template-columns:1fr 1fr;gap:6px}.two i{left:50%;bottom:26px;font-size:40px;color:#eef1f6}</style>${body}`);
    await sheet.waitForTimeout(200);
    await sheet.screenshot({ path: file(name) });
  };
  for (const [shape, name] of [['D', 'The lance'], ['E', 'The heavy'], ['F', 'The twin']]) {
    const set = { shape, side: 'none' };
    const large = await shoot({ set, w: 1080, h: 780, eye: [-11, 12, 18], aim: [0.3, -0.6, 1.4], fov: 36, wake: true });
    const fly = await shoot({ set, w: 1080, h: 420, eye: [0, 3.84, 13.2], aim: [0, -5.5, -40], fov: 50, wake: true }); // the flying camera, the lower part of its picture
    const row = await shoot({ set, w: 1080, h: 380, eye: [-7.4, 38, 20], aim: [-7.4, 0, 1.2], fov: 25, row: [-14, -23], wake: false });
    await save(`shape-${shape.toLowerCase()}.png`, `<figure><img src="${large}"><b>${shape}</b><u>${name}</u></figure><figure><img src="${fly}"><s>As you fly it</s></figure><figure><img src="${row}"><i style="left:15%">Wayfarer</i><i style="left:39%">Ironclad</i><i style="left:74%">Starwake</i></figure>`, 1580);
  }
  const looks = [];
  for (const [side, name] of [['compact', 'Compact'], ['hegemony', 'Hegemony'], ['bloom', 'Bloom'], ['none', 'No side']]) looks.push(`<figure><img src="${await shoot({ set: { shape: 'F', side }, w: 537, h: 700, eye: [-11, 12, 20], aim: [0.2, -1.2, 2.2], fov: 44, wake: true })}"><i>${name}</i></figure>`);
  await save('looks.png', `<div class="two">${looks.join('')}</div>`, 1406);
} finally {
  clearTimeout(stop);
  await browser.close();
}
