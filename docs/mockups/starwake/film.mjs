// The Starwake's film for a phone, one seamless loop of the design page: node docs/mockups/starwake/film.mjs (needs ffmpeg)
import { spawn } from 'node:child_process';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';

const RATE = 30, here = new URL('.', import.meta.url);
const file = (name) => decodeURIComponent(new URL(name, here).pathname);
const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
const stop = setTimeout(() => browser.close(), 240000);
const film = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', file('starwake.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
const done = new Promise((ok, no) => film.on('close', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1000 } });
  await page.goto(new URL('starwake.html', here).href);
  const frames = await page.evaluate((rate) => {
    const p = window.starwakePage;
    Object.assign(p.state, { side: 'none', sky: 'dark', quality: 'high', view: 'fly', act: 'all', run: false });
    const from = p.flight.p.clone();
    p.restart(); // one whole loop, so the next begins as it ends
    p.renderer.setPixelRatio(1);
    const z = p.flight.p.z, n = Math.round(p.LOOP * rate);
    from.copy(p.flight.p);
    for (let i = 0; i < n; i++) p.step(1 / rate);
    p.flight.wrap = Math.abs(p.flight.p.z - z); // the rocks come round once a loop
    window.sheet = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 });
    return n;
  }, RATE);
  for (let i = 0; i < frames; i++) {
    const shot = await page.evaluate((rate) => {
      const p = window.starwakePage, x = window.sheet.getContext('2d'), { flight: f, camera, renderer, scene } = p, v = f.p.clone();
      const NAMES = { cruise: 'Cruise', turn: 'Turn: the flaps and tails', boost: 'Boost: the nozzles open, the hull breathes', brake: 'Brake: the flaps split', fire: 'Fire: barrels kick, vents snap open', mend: 'Hit: its plates close over the wound' };
      p.step(1 / rate);
      p.draw(); // places everything, and the chase camera
      renderer.setSize(1080, 640, false);
      camera.aspect = 1080 / 640;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      x.drawImage(renderer.domElement, 0, 0);
      camera.position.copy(v.set(-7.5, 7.5, 11.5).applyQuaternion(f.eye).add(f.p));
      camera.fov = 47;
      camera.lookAt(v.set(-0.4, -0.6, 1.4).applyQuaternion(f.q).add(f.p));
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      x.drawImage(renderer.domElement, 0, 643);
      x.fillStyle = '#2a3240';
      x.fillRect(0, 640, 1080, 3);
      x.fillStyle = '#0b0e14';
      x.fillRect(0, 1283, 1080, 67);
      x.fillStyle = '#b9c1ce';
      x.font = '500 30px system-ui, sans-serif';
      x.fillText('As you fly it', 32, 50);
      x.fillStyle = '#eef1f6';
      x.font = '500 34px system-ui, sans-serif';
      x.textAlign = 'center';
      x.fillText(NAMES[p.actAt()], 540, 1329);
      x.textAlign = 'left';
      return window.sheet.toDataURL('image/jpeg', 0.93).split(',')[1];
    }, RATE);
    if (!film.stdin.write(Buffer.from(shot, 'base64'))) await new Promise((ok) => film.stdin.once('drain', ok));
  }
  film.stdin.end();
  await done;
} finally {
  clearTimeout(stop);
  film.stdin.destroy();
  await browser.close();
}
