// The running game posed for a picture of its ark: its own sky, lights, bloom and shaders; only the camera is moved.
import { chromium } from 'playwright-core';
import { openGame, setScene } from '../../../tests/tools/gamepage.mjs';
import { chromeArgs, findChrome } from '../../../scripts/shot-lib.mjs';
import { seedFor } from '../../../src/gen/scene.js';

export const launch = () => chromium.launch({ executablePath: findChrome(), headless: true, args: chromeArgs({ gpu: true }) });
export const open = (browser, html, [w, h], ratio = 1) => openGame(browser, html, { size: [w, h], ratio });

const SEED = 4242;
/** A sector of `environment`, empty but for the ark, lying so that its star stands toward `sun` (the ark's frame), and a Meridian at `beside` if given. */
export const berth = async (tab, environment, { sun, beside = null }) => {
  await setScene(tab, `if (!sw.jumpToSector(8, { planet: false, twist: null, battle: null, boss: null, capital: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'solo', wing: 0 }, sectorSeed: ${seedFor(environment, SEED)} })) throw new Error('no sector');
    const sim = sw.sim, V = sim.player.flight.position.constructor, Q = sim.player.flight.quaternion.constructor;
    sim.invincible = true; sim.killAllEnemies();
    let star = null; sw.gfx.scene.traverse((o) => { if (o.isDirectionalLight) star = o.position.clone().normalize(); });
    const turn = new Q().setFromUnitVectors(new V(...${JSON.stringify(sun)}).normalize(), star), at = (p) => new V(...p).applyQuaternion(turn);
    if (!sim.warpCapital(new V(0, 0, 0), turn, 'hiveark', { side: 'bloom', parts: true, arrived: true })) throw new Error('no ark');
    ${beside ? `if (!sim.warpCapital(at(${JSON.stringify(beside)}), turn, 'meridian', { side: 'compact', parts: true, arrived: true })) throw new Error('no Meridian');` : ''}
    for (const a of sim.asteroids) if (a.pos.length() < 1700) a.pos.y += 40000; // a raid's berth is clear of rocks
    sw.advance(3);`);
};

/** Your ship held at `eye` looking at `at` (the ark's frame) and seen by the game's own camera. */
export const chase = (tab, eye, at) => tab.evaluate(([eye, at]) => {
  const sw = starwake, sim = sw.sim, f = sim.player.flight, V = f.position.constructor, M = sw.gfx.camera.matrix.constructor, cap = sim.capitals.find((c) => c.design === 'hiveark');
  const local = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
  for (let k = 0; k < 40; k++) {
    for (const e of sim.enemies) if (!e.mount) e.alive = false;
    const from = local(eye), to = local(at);
    f.position.copy(from); f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new M().lookAt(from, to, new V(0, 1, 0).applyQuaternion(cap.flight.quaternion)));
    sw.aim.reset(f.quaternion);
    sw.advance(1 / 60);
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}, [eye, at]);

/**
 * The frame as it stands seen from `eye` at `at` (the ark's frame) with a lens of `fov`; `flat`: the ark alone, black on white; `lone`: its hull
 * alone, no parts, veil or plumes; not `free`: from the game's own camera.
 */
export const picture = (tab, { eye, at, fov, flat = false, free = true, lone = false }) => tab.evaluate(([eye, at, fov, flat, free, lone]) => {
  const { gfx, sim } = starwake, cam = gfx.camera, cap = sim.capitals.find((c) => c.design === 'hiveark'), V = cam.position.constructor;
  const was = { p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov };
  if (free) {
    const local = (p) => new V(...p).applyQuaternion(cap.flight.quaternion).add(cap.flight.position);
    cam.position.copy(local(eye)); cam.up.set(0, 1, 0).applyQuaternion(cap.flight.quaternion); cam.lookAt(local(at)); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }
  const changed = [];
  if (flat) {
    const black = new arkThree.MeshBasicMaterial({ color: 0, fog: false }), keep = new Set();
    gfx.scene.traverse((o) => { if (o.name === 'capital') o.traverse((m) => { if (['hull', 'flesh', 'section'].includes(m.name)) keep.add(m); }); });
    gfx.scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !keep.has(o) && o.visible) { changed.push([o, 'visible', true]); o.visible = false; } });
    for (const m of keep) { changed.push([m, 'material', m.material]); m.material = black; }
    changed.push([gfx.scene, 'background', gfx.scene.background]);
    gfx.scene.background = new arkThree.Color(1, 1, 1);
  }
  if (lone) gfx.scene.traverse((o) => { if (o.name === 'capital') o.traverse((m) => { if ((m.isMesh || m.isPoints || m.isSprite) && !['hull', 'flesh', 'lights'].includes(m.name) && m.visible) { changed.push([m, 'visible', true]); m.visible = false; } }); });
  if (free) gfx.scene.traverse((o) => { if (o.isPoints && o.material.uniforms?.uBox && o.visible) { changed.push([o, 'visible', true]); o.visible = false; } });
  if (flat) { gfx.renderer.setRenderTarget(null); gfx.renderer.render(gfx.scene, cam); } else gfx.render();
  const url = gfx.renderer.domElement.toDataURL('image/png');
  for (const [o, k, v] of changed.reverse()) o[k] = v;
  cam.position.copy(was.p); cam.quaternion.copy(was.q); cam.up.set(0, 1, 0); cam.fov = was.f; cam.updateProjectionMatrix();
  return url;
}, [eye, at, fov, flat, free, lone]);

/** Every part of section `n` broken, and the blasts long over. */
export const hurt = (tab, n) => tab.evaluate((n) => {
  const { sim } = starwake, cap = sim.capitals.find((c) => c.design === 'hiveark'), wanted = [(p) => p.mount.shields === n, (p) => p.role === 'firenode' && p.mount.section === n, (p) => p.role === 'bay' && p.mount.section === n, (p) => p.role === 'root', (p) => p.role === 'pdturret' && p.mount.section === n];
  for (const wants of wanted) {
    for (const p of [...cap.parts]) if (p.alive && wants(p)) { // a shot of ours, straight down onto it
      const up = p.mount.up;
      sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
      starwake.advance(1 / 30);
    }
    starwake.advance(0.3);
  }
  for (let i = 0; i < 160; i++) starwake.advance(0.1); // drawn as it goes, or its blasts stand still
}, n);

/** Its parts gone, its hull alone. */
export const bare = (tab) => tab.evaluate(() => { for (const p of starwake.sim.capitals[0].parts) p.alive = false; starwake.advance(1 / 30); });
export const bytes = (url) => Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
