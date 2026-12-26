// The attack on your base on the ground (src/sim/basefight.js), filmed in the built game on the GPU, with captions: the way in, two
// dropships at once, your guns on what you hit, a raid, a squad at the wall, a tank at the tower, the win, and the tower's fall. The
// sim plays it and an autopilot flies your ship; the HUD is left out but for the comms where a scene asks for them.
//
//   node tests/tools/basefilm.mjs <out folder> [--stills] [--only wall,fall] [--html x.html] [--rate 60]     (needs ffmpeg)
//
// Writes `base-fight.mp4`, or with `--stills` three pictures of each of its SCENES. Each scene is page code: `set` run before it, then at
// each picture `fly` (your ship) and `eye` and `at` (the camera's place and what it looks at), with `u` its share gone, 0 to 1.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromeArgs, findChrome } from '../../scripts/shot-lib.mjs';
import { builtPage, openGame, setScene } from './gamepage.mjs';

const args = process.argv.slice(2), out = args[0] && !args[0].startsWith('--') ? resolve(args[0]) : null, stills = args.includes('--stills');
if (!out) throw new Error('usage: node tests/tools/basefilm.mjs <out folder> [--stills] [--only a,b] [--html x.html] [--rate 60]');
const after = (flag, or) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : or), RATE = Number(after('--rate', 60)), only = after('--only', null)?.split(',');
mkdirSync(out, { recursive: true });

const BEHIND = (back, up) => `mix(eye, f.position.clone().addScaledVector(nose(), -${back}).add(new V(0, ${up}, 0)), EASE)`;
const SCENES = {
  arrive: {
    words: 'Cairn, your base, is under attack', seconds: 6.5, set: `begin(); run(14); f.position.set(-40, 420, 760); point(new V(20, 270, 0)); f.velocity.copy(nose()).multiplyScalar(60); eye.copy(f.position).add(new V(12, 14, 46));`,
    fly: `steer(new V(40, 285, 0), 0.35);`, eye: BEHIND(12, 6), at: `f.position.clone().lerp(new V(20, 262, 0), 0.3 + 0.1 * u)`,
  },
  drops: {
    words: 'Dropships come down on two sides', seconds: 7, set: `begin(); until(() => pair(), 330); [one, two] = pair();`,
    fly: `park();`, eye: `past(...(u < 0.5 ? [one, two] : [two, one]).map((k) => k.ship.flight.position), 62 - 10 * u, 22 + 8 * u, 22)`, at: `(u < 0.5 ? one : two).ship.flight.position.clone().lerp(new V(0, 235, 0), 0.22)`,
  },
  lay: {
    words: 'Your guns turn to what you hit (vehicles are placeholders)', seconds: 8, set: `begin(); until(() => fight.vehicles.length >= 3 && fight.vehicles.some((v) => v.lane.left[v.next] > 330), 120); tank = fight.vehicles.find((v) => v.lane.left[v.next] > 330); tough(tank.ship, 6); from(tank.ship.flight.position, 270, 80, 50); eye.copy(f.position).add(new V(0, 20, 60));`,
    fly: `attack(tank.ship);`, eye: BEHIND(20, 8), at: `f.position.clone().lerp(tank.ship.flight.position, 0.42)`,
  },
  raid: {
    words: 'Raiders go for your guns: shoot them down', seconds: 6, set: `begin(); until(() => raider(), 260); foe = raider(); tough(foe, 3); chase(foe, 70); eye.copy(f.position).add(new V(0, 10, 0)).addScaledVector(nose(), -26);`,
    fly: `if (u > 0.36 && foe.alive) { foe.dmg.hull = 1; foe.dmg.shield = 0; } if (foe.alive) attack(foe); else { sw.input.fire = false; f.throttle = 0.5; steer(new V(-60, 400, -40), 0.12); } f.position.y = Math.max(f.position.y, 285);`,
    eye: BEHIND(15, 6), at: `foe.alive ? f.position.clone().lerp(foe.flight.position, 0.7) : f.position.clone().addScaledVector(nose(), 60)`,
  },
  wall: {
    words: 'What lands goes for the wall', seconds: 8, set: `begin(); keep(); until(() => atWall(), 400); tank = atWall(); for (const v of squadOf(tank)) tough(v.ship, 8);`,
    fly: `park();`, eye: `beside(tank, 84 - 14 * u, 72 - 8 * u, 50 - 20 * u)`, at: `tank.ship.flight.position.clone().lerp(wallBy(tank), 0.45)`,
  },
  tank: {
    words: 'A tank left at the tower brings it down', seconds: 8, comms: true, set: `begin(); keep(); until(() => tankIn(), 600); tank = tankIn(); tough(tank.ship, 20); until(() => sim.time - tank.ship.atTower > 7.5, 60);`,
    fly: `park();`, eye: `round(tank.ship.flight.position, 88 - 14 * u, 30 + 8 * u, 0.45 - 0.25 * u)`, at: `tank.ship.flight.position.clone().multiplyScalar(0.9).setY(216)`,
  },
  win: {
    words: 'Drive them all off, and Cairn stands', seconds: 6, set: `last(); from(tank.ship.flight.position, 260, 80, 40); eye.copy(f.position).add(new V(0, 20, 60));`,
    fly: `if (tank.ship.alive) attack(tank.ship); else steer(new V(-300, 420, -500), 0.6);`, eye: BEHIND(20, 8), at: `(tank.ship.alive ? f.position.clone().lerp(tank.ship.flight.position, 0.5) : new V(0, 290, 0))`,
  },
  fall: {
    words: 'If the tower falls, the run is over', seconds: 6.8, set: `begin(); until(() => fight.landings.length > 1 && fight.vehicles.length > 2, 200); `,
    fly: `park(); if (u > 0.18 && !fight.over) { const t = fight.stands.tower; t.dmg.hull = 0; t.dmg.dead = true; t.alive = false; }`, eye: `new V(330 - 30 * u, 330, 300 - 20 * u)`, at: `new V(0, 285 - 30 * u, 0)`,
  },
};

/** Page code: the attack, an autopilot, and what the scenes ask of either. */
const STAGE = `
  const cam = sw.gfx.camera, EASE = 1 - Math.exp(-4.5 / ${RATE});
  const V = cam.position.constructor;
  let sim, f, fight, eye, aim, one, two, tank, foe, keeps = false;
  const nose = () => new V(0, 0, -1).applyQuaternion(f.quaternion);
  const begin = () => {
    if (!sw.jumpToSector(12, { planet: false, twist: null, battle: null, capital: null, sectorSeed: 4242 }) || !sw.attackBase('fight')) throw new Error('no attack');
    sim = sw.sim; f = sim.player.flight; fight = sim.baseFight; eye = new V(); aim = new V(); sim.invincible = true;
  };
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.1) sw.advance(0.1); };
  /** The tower kept whole till a scene comes, and with \`keep\` all else of yours. */
  const mend = () => { for (const e of keeps ? [...sim.standing, ...fight.guns.guns.map((g) => g.ship)] : [fight.stands.tower]) if (e.alive) e.dmg.hull = e.dmg.hullMax; };
  const keep = () => { keeps = true; for (const g of fight.guns.guns) g.ship.stun = 400; };
  const until = (done, most) => { let t = 0; for (; t < most && !done(); t += 0.1) { park(); mend(); sw.advance(0.1); } if (t >= most) throw new Error('never came: ' + done); };
  const park = () => { sw.input.fire = false; f.position.set(-500, 700, 900); f.velocity.set(0, 0, 0); };
  const tough = (e, n) => { e.dmg.hull = e.dmg.hullMax *= n; };
  const point = (to) => { f.quaternion.setFromRotationMatrix(new cam.matrix.constructor().lookAt(f.position, to, new V(0, 1, 0))); sw.aim.reset(f.quaternion); };
  /** Your ship put \`far\` out from \`p\` on the line from the tower, \`up\` over it and \`off\` to the side, its nose on it. */
  const from = (p, far, up, off) => { const r = Math.hypot(p.x, p.z), x = p.x / r, z = p.z / r; f.position.set(p.x + x * far - z * off, p.y + up, p.z + z * far + x * off); point(p); f.velocity.copy(nose()).multiplyScalar(50); };
  const chase = (e, far) => { const v = e.flight.velocity.clone().setY(0).normalize(); f.position.copy(e.flight.position).addScaledVector(v, -far).add(new V(0, 25, 0)); point(e.flight.position); f.velocity.copy(nose()).multiplyScalar(70); };
  const turnTo = new V();
  /** The aim eased to \`to\`, the ship following as it does. */
  const steer = (to, ease) => { const q = f.quaternion.clone(); q.setFromRotationMatrix(new cam.matrix.constructor().lookAt(f.position, to, new V(0, 1, 0))); sw.aim.reset(f.quaternion.clone().slerp(q, ease)); };
  const attack = (e) => {
    const d = e.flight.position.distanceTo(f.position), lead = e.flight.position.clone().addScaledVector(e.flight.velocity, d / 420);
    f.throttle = d < 130 ? 0.12 : 0.55;
    steer(lead, 0.5);
    sw.input.fire = e.alive && nose().angleTo(lead.sub(f.position)) < 0.06;
  };
  const mix = (a, b, k) => a.lerp(b, k);
  const gliding = () => fight.landings.filter((k) => k.ship.alive && k.phase === 'glide');
  const pair = () => { const all = gliding(); return all.length >= 2 && all[0].ship.flight.position.y < 420 ? all.slice(-2) : null; };
  /** A place \`far\` behind \`p\` as seen from \`q\`, \`up\` over it and \`off\` to its side. */
  const past = (p, q, far, up, off) => { const o = new V(p.x - q.x, 0, p.z - q.z).normalize(); return new V(p.x + o.x * far - o.z * off, p.y + up, p.z + o.z * far + o.x * off); };
  const raider = () => fight.fliers.find((e) => e.alive && e.raids?.alive && e.raids.stand?.kind !== 'tower' && e.flight.position.distanceTo(e.raids.flight.position) < 230) ?? null;
  const squadOf = (v) => fight.landings.find((k) => k.squad?.includes(v))?.squad ?? [v];
  const section = (v) => sim.standing.find((s) => s.stand.at === 'wall' + v.lane.way.section);
  const wallBy = (v) => { const p = v.lane.points[v.lane.breach]; return new V(p.x, 215, p.z); };
  const atWall = () => fight.vehicles.find((v) => v.lane.way.from !== 'east' && v.kind === 'tank' && section(v) && Math.hypot(v.ship.flight.position.x - wallBy(v).x, v.ship.flight.position.z - wallBy(v).z) < 34);
  const tankIn = () => { for (const s of ['wall1', 'wall2', 'wall3', 'wall4', 'wall5', 'wall6', 'wall7', 'wall8']) { const w = sim.standing.find((e) => e.stand.at === s); if (w) { w.alive = false; w.dmg.hull = 0; } } return fight.vehicles.find((v) => v.ship.atTower !== undefined); };
  /** A place \`far\` out from the wall past vehicle \`v\`, \`up\` over it and \`off\` to its side. */
  const beside = (v, far, up, off) => { const p = v.ship.flight.position, w = wallBy(v), o = new V(p.x - w.x, 0, p.z - w.z).normalize(); return new V(w.x + o.x * far - o.z * off, p.y + up, w.z + o.z * far + o.x * off); };
  const round = (p, far, up, turn) => { const a = Math.atan2(p.x, p.z) + turn; return new V(p.x + Math.sin(a) * far, p.y + up, p.z + Math.cos(a) * far); };
  /** All of theirs gone but one tank, the last there is. */
  const last = () => {
    begin();
    let done = null;
    until(() => {
      let left = fight.dropsLeft();
      done = left === 1 ? fight.landings.find((k) => k.ship.alive && k.squad) : null;
      if (!done) for (const e of [...fight.landings.map((k) => k.ship), ...fight.vehicles.map((v) => v.ship)]) if (e.alive && (e.role !== 'dropship' || left > 1)) { e.alive = false; if (e.role === 'dropship') left--; }
      return done;
    }, 900);
    done.ship.alive = false;
    tank = done.squad[0];
    for (const v of done.squad.slice(1)) v.ship.alive = false;
  };
  const scenes = { ${Object.entries(SCENES).map(([id, { set, fly, eye, at }]) => `${id}: { set() { ${set} }, fly(u) { ${fly} }, eye: (u) => (${eye}), at: (u) => (${at}) }`).join(',\n')} };
  const words = document.createElement('div');
  words.style.cssText = 'position:fixed;left:0;right:0;bottom:40px;text-align:center;font:600 34px/1.3 system-ui,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 2px 12px #000;z-index:99';
  document.body.append(words);
  const look = (id, u, first) => {
    const c = scenes[id], e = c.eye(u);
    if (e !== eye) eye.copy(e);
    const at = c.at(u);
    if (first || at.distanceTo(aim) > (id === 'drops' ? 150 : Infinity)) aim.copy(at); else aim.lerp(at, EASE); // (a cut within a scene)
    cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(aim); cam.fov = 60; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    sw.view.redraw();
    sw.gfx.render();
  };
  window.film = {
    where: () => [f.position, eye, aim].map((v) => v.toArray().map(Math.round).join()).join(' | ') + ' ' + sim.player.arrival + ' ' + sim.player.landing,
    start(id, text, comms) { keeps = false; scenes[id].set(); words.textContent = text; document.body.dataset.film = comms ? 'comms' : ''; look(id, 0, true); return sim.time; },
    step(id, u) { if (keeps) mend(); scenes[id].fly(u); sw.advance(1 / ${RATE}); if (sw.mode === 'summary') words.textContent = ''; look(id, u, false); },
  };`;

const browser = await chromium.launch({ executablePath: findChrome(), args: chromeArgs({ gpu: true }) });
try {
  const tab = await openGame(browser, after('--html', builtPage()), { size: [1280, 720], ratio: 1 });
  await setScene(tab, STAGE);
  await tab.addStyleTag({ content: 'body:not([data-film="comms"]) #hud, #hud :is(.top, .deck, .hud-svg, .warnings, .radar-box) { visibility: hidden !important; }' });
  const shot = () => tab.screenshot({ type: 'jpeg', quality: 93 });
  const film = join(out, 'base-fight.mp4');
  const reel = stills ? null : spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(RATE), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '23', '-maxrate', '2700k', '-bufsize', '6M', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', film], { stdio: ['pipe', 'inherit', 'inherit'] });
  const written = reel && new Promise((ok, no) => reel.on('exit', (code) => (code ? no(new Error(`ffmpeg ${code}`)) : ok())));
  for (const [id, { words, seconds, comms }] of Object.entries(SCENES)) {
    if (only && !only.includes(id)) continue;
    try { console.log(id, await tab.evaluate(([id, words, comms]) => film.start(id, words, comms), [id, words, comms])); } catch (e) { if (!stills) throw e; console.log(id, e.message.split('\n')[0]); continue; }
    const n = Math.round(seconds * RATE), keep = [0.1, 0.5, 0.9].map((s) => Math.round(n * s));
    for (let k = 0; k < n; k++) {
      await tab.evaluate(([id, u]) => film.step(id, u), [id, k / n]);
      if (reel) { if (!reel.stdin.write(await shot())) await new Promise((ok) => reel.stdin.once('drain', ok)); } else if (keep.includes(k)) console.log(await tab.evaluate(() => film.where())), writeFileSync(join(out, `${id}-${keep.indexOf(k) + 1}.jpg`), await shot());
    }
  }
  if (reel) {
    reel.stdin.end();
    await written;
    console.log(`wrote ${film}`);
  }
} finally {
  await browser.close();
}
