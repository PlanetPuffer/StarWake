import { seedFor } from '../../src/gen/scene.js';
import { fillTerritory } from '../../src/sim/territory.js';
const HEG = `{ hull: 0x868d96, trim: 0x565d66, dark: 0x24282e, stripe: 0xb98a4a, window: 0xffd89a }`;
// The game's own HUD with the words the design gives it.
const words = (page, phase, card, under) => page.evaluate(`(() => { document.getElementById('hud').style.visibility = '';
  for (const q of ['.fps', '.status-sector', '.status-twist', '.news', '.lock-warn', '.roster-card', '.bracket', '.lead', '.low-flight', '.sr-only']) document.querySelectorAll('#hud ' + q).forEach((e) => { e.style.visibility = 'hidden'; });
  document.querySelector('.status-phase').textContent = ${JSON.stringify(phase)};
  const c = document.querySelector('.flight-card-head'), u = document.querySelector('.flight-card-under'), box = c.parentElement;
  c.textContent = ${JSON.stringify(card)}; u.textContent = ${JSON.stringify(under)}; box.style.visibility = ${JSON.stringify(card)} ? 'visible' : 'hidden'; box.style.opacity = 1; box.style.animation = 'none'; })()`);
export default async ({ page, launch, shot, want }) => {
  await launch('compact', 8, `{ planet: false, twist: 'ambush', battle: null, capital: null, mix: { kind: 'solo', wing: 0 }, territory: ${JSON.stringify(fillTerritory('rival1', 'compact', 'hegemony'))}, sectorSeed: ${seedFor('belt', 4242)} }`);
  await page.evaluate(`(() => {
    const sw = starwake, { THREE, createSnare, createTear } = sw.mock;
    ${process.env.HUD ? '' : "document.getElementById('hud').style.visibility = 'hidden';"}
    window.V = (...a) => new THREE.Vector3(...a);
    window.scene = sw.gfx.scene;
    window.snares = {};
    window.put = (key, opts, open, size = 150) => { for (const s of Object.values(snares)) scene.remove(s); const s = createSnare(${HEG}, opts); s.add(s.tear = createTear(size, open)); snares[key] = s; scene.add(s); return s; };
    const look = (o, t) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(o, t, V(0, 1, 0)));
    window.look = look;
    const ORDER = ['interceptor', 'dart', 'fighter', 'striker', 'gunboat'], rank = (e) => { const i = ORDER.indexOf(e.role); return i < 0 ? 9 : i; };
    // the ship at p looking at t, its foes put where told, one frame drawn
    window.held = [];
    // the lines of light from the claws' tips to the ship, each to a wing or its nose
    window.hold = (s, which = [0, 1, 2]) => { for (const l of held) scene.remove(l); held = []; if (!s) return; s.updateMatrixWorld(true); const f = sw.sim.player.flight;
      const tips = [90, 212, 328].map((d) => { const a = d * Math.PI / 180; return s.localToWorld(V(Math.cos(a) * 58, Math.sin(a) * 58, -238)); });
      const on = [[0, 0.75, 0.6], [-1.55, 0.0, 1.5], [1.55, 0.0, 1.5]].map((v) => V(...v).applyQuaternion(f.quaternion).add(f.position));
      for (const i of which) { const l = sw.mock.lightLine(tips[i], on[i], 0.045, [0.55, 1.2, 1.7]); scene.add(l); held.push(l); } };
    window.stage = (p, t, foes = [], roll = 0) => {
      const en = sw.sim.enemies.filter((e) => e.alive).sort((a, b) => rank(a) - rank(b));
      const f = sw.sim.player.flight;
      for (let k = 0; k < 40; k++) {
        f.position.copy(p); f.quaternion.copy(look(p, t)); f.velocity.set(0, 0, -60).applyQuaternion(f.quaternion); sw.aim.reset(f.quaternion);
        en.forEach((e, i) => { const w = foes[i]; e.flight.position.copy(w ? w[0] : V(0, -3000, 0)); if (w) { e.flight.quaternion.copy(look(w[0], w[1])); e.flight.velocity.set(0, 0, -70).applyQuaternion(e.flight.quaternion); } });
        sw.advance(1 / 60);
      }
      return en.slice(0, 5).map((e) => { const p = e.flight.position.clone().project(sw.gfx.camera); return [e.role, e.side, e.radius, e.arrival, e.cloak, p.x.toFixed(2), p.y.toFixed(2), e.flight.position.distanceTo(f.position).toFixed(0)].join(' '); }).join(' | ');
    };
    sw.advance(4);
    // where the light is: the machine is seen lit from over your shoulder
    const sun = scene.getObjectByProperty('isDirectionalLight', true); window.sunDir = sun.position.clone().normalize();
  })()`);
  if (want('1-torn')) {
    await page.evaluate(`(() => { const sw = starwake; const o = V(0, 250, 0), d = sunDir.clone().negate().setY(0.05).normalize(); const t = o.clone().addScaledVector(d, 600);
      const s = put('a', {}, 0.4); s.position.copy(t).add(V(130, 90, 0).applyQuaternion(look(o, t))); s.quaternion.copy(look(s.position, o)); s.rotateY(0.5);
      sw.jump.enter(); stage(o, t); for (let i = 0; i < 50; i++) sw.advance(1 / 60); stage(o, t);
      const f = sw.sim.player.flight; f.quaternion.copy(look(o, t)); f.quaternion.multiply(new sw.mock.THREE.Quaternion().setFromEuler(new sw.mock.THREE.Euler(0.18, -0.35, -0.55)));
      sw.gfx.camera.traverse((m) => { if (m.material?.uniforms?.uTear) { m.material.uniforms.uTear.value = 0.86; } });
      sw.view.draw?.();
      const m = sw.view.playerMesh(); sw.mock.overTunnel(m); m.position.copy(sw.gfx.camera.position).add(V(0.4, -2.0, -11).applyQuaternion(sw.gfx.camera.quaternion)); m.quaternion.copy(sw.gfx.camera.quaternion).multiply(new sw.mock.THREE.Quaternion().setFromEuler(new sw.mock.THREE.Euler(0.22, -0.4, -0.7))); m.visible = true; sw.gfx.camera.traverse((x) => { if (x.material?.uniforms?.uOpen) x.material.uniforms.uOpen.value = 0.1; }); sw.gfx.render(); })()`);
    await shot('1-torn');
    await page.evaluate(`starwake.gfx.camera.traverse((m) => { if (m.material?.uniforms?.uTear) m.material.uniforms.uTear.value = 0; }); starwake.jump.stop()`);
  }
  if (want('2-held')) {
    console.log(await page.evaluate(`(() => { const o = V(0, 330, 90), d = sunDir.clone().negate().setY(0.12).normalize(), t = o.clone().addScaledVector(d, 470);
      const s = put('b', {}, 0.45); s.position.copy(t).add(V(20, 60, 0)); s.quaternion.copy(look(s.position, o)); s.rotateY(0.3); s.rotateZ(0.2);
      const q = look(o, t); const at = (x, y, z) => V(x, y, -z).applyQuaternion(q).add(o);
      const said = stage(o, t, [[at(-13, -1, 32), o], [at(16, 3, 44), o], [at(-20, 9, 58), o], [at(-2, 12, 75), o]]); hold(s); starwake.gfx.render(); return said; })()`));
    await words(page, 'CLAWS 0/3', 'SNARED', 'BREAK ITS THREE CLAWS');
    await shot('2-held');
  }
  if (want('3-claw')) {
    await page.evaluate(`(() => { const s = put('c', {}, 0.45); s.position.set(0, 300, 0); s.quaternion.copy(look(V(), sunDir.clone().setY(0.1))); s.rotateY(-0.5); s.updateMatrixWorld(true);
      const w = (x, y, z) => s.localToWorld(V(x, y, z)); const claw = w(-17, 143, -91), o = w(-150, 215, -215);
      const q = look(o, claw); starwake.input.fire = true; stage(o, claw.clone().add(V(0, 0, 0)), [[V(13, 7, -30).applyQuaternion(q).add(o), claw], [V(21, 12, -48).applyQuaternion(q).add(o), claw]]); starwake.input.fire = false; hold(s, [0, 2]);
      { const f = starwake.sim.player.flight, m = starwake.mock; for (const [x, at] of [[-1.5, 0.12], [1.5, 0.2], [-1.5, 0.42], [1.5, 0.55], [-1.5, 0.74], [1.5, 0.86]]) { const a = V(x, 0, -2).applyQuaternion(f.quaternion).add(f.position), d = claw.clone().sub(a), L = d.length(); d.normalize(); const b = a.clone().addScaledVector(d, L * at); const l = m.lightLine(b, b.clone().addScaledVector(d, 5), 0.09 + 0.1 * at, [0.9, 2.6, 2.2]); scene.add(l); }
        for (let i = 0; i < 16; i++) { const g = V(Math.sin(i * 2.4) , Math.cos(i * 3.1), Math.sin(i * 1.7) - 0.8).normalize(); const o2 = claw.clone(); const l = m.lightLine(o2.clone().addScaledVector(g, 4), o2.clone().addScaledVector(g, 10 + 9 * Math.abs(Math.sin(i * 5.1))), 0.35, [4, 2.2, 0.8]); scene.add(l); } } starwake.gfx.render(); })()`);
    await words(page, 'CLAWS 1/3', '', '');
    await shot('3-claw');
  }
  if (want('4-gate')) {
    await page.evaluate(`(() => { const o = V(-60, 300, -40), d = sunDir.clone().negate().setY(0.06).normalize(), t = o.clone().addScaledVector(d, 260), q = look(o, t);
      const s = put('d', { broken: [true, true, true], tear: false }, 1.0); hold(null);
      // the tear is the gate now, where the claws held it: they hang open round it, cut off at the joint
      s.quaternion.copy(look(V(), d.clone().negate())); s.rotateY(0.5); s.rotateZ(0.2); s.position.copy(t).add(V(0, 30, 0)).sub(V(0, 0, -150).applyQuaternion(s.quaternion));
      s.tear.position.z = -150; s.tear.scale.setScalar(0.8); s.tear.material.fragmentShader = s.tear.material.fragmentShader.replace('vec4(c * fade', 'vec4(0.5 * c * fade');
      const g = starwake.mock.createGate(); g.show({ pos: s.localToWorld(V(0, 0, 0)).clone(), normal: V(0, 0, -1).applyQuaternion(s.quaternion), radius: 60, hole: false }); g.object.position.copy(t).add(V(0, 30, 0)); g.update(1); g.object.traverse((x) => x.material?.color?.multiplyScalar(0.42)); scene.add(g.object);
      stage(o, t); })()`);
    await words(page, 'GATE OPEN', 'WARP GATE OPEN', '');
    await shot('4-gate');
  }
};
