// Page code shared by the Organ's pictures and film: what stands for one shot, cleared before the next. Places are in
// the game's units on the studio's stage.
export const PAGE = `(() => {
  const w = waveFort, scene = starwake.gfx.scene;
  studio.stand(-0.2);
  w.stage([['your ship', {}]]);
  const stood = studio.put('your ship', { keep: true }).holder, turn = stood.quaternion.clone(), Turn = turn.constructor, Euler = stood.rotation.constructor;
  const at = (holder, p, yaw, pitch = 0) => { holder.position.set(...p).applyQuaternion(turn); holder.quaternion.copy(turn).multiply(new Turn().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ'))); };
  const made = [];
  const own = (o) => { o.userData.stood = true; made.push(o); return o; };
  window.organ = {
    turn,
    clear() { for (const o of made.splice(0)) o.removeFromParent(); studio.put('your ship').holder.visible = false; },
    /** Your ship at \`p\`, heading turned \`yaw\` (0 flies toward -z). */
    ship(p, yaw) { const h = studio.put('your ship', { keep: true }).holder; h.visible = true; h.userData.stood = true; const home = h.userData.home ??= h.position.clone(); at(h, p, yaw); return h; },
    /** The stage point at the middle of what \`h\` shows. */
    middle(h) {
      h.updateMatrixWorld(true);
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], v = h.position.clone();
      h.traverseVisible((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); v.toArray().forEach((x, j) => { lo[j] = Math.min(lo[j], x); hi[j] = Math.max(hi[j], x); }); } });
      return v.set(...lo.map((x, j) => (x + hi[j]) / 2)).applyQuaternion(turn.clone().invert()).toArray();
    },
    fort(opts) { const f = w.organFort(opts); own(f.root); return f; },
    guard(kind, p, yaw, pitch = 0, side = '') { const g = w.guard(kind, scene, side); own(g.body); at(g.body, p, yaw, pitch); g.body.scale.setScalar(w.GUARD); return g; },
    wake(a, b, wide) { own(w.wake(a, b, turn, wide)); },
    /** Toward \`to\` from \`from\`: the point \`u\` of the way, and the way. */
    flight(from, to, u) { return { at: from.map((x, i) => x + (to[i] - x) * u), dir: to.map((x, i) => x - from[i]) }; },
    turret(yaw, lift) { const t = w.lone(yaw, lift); own(t); at(t, [0, 0, 0], 0); t.scale.setScalar(w.UNIT); return t; },
  };
})()`;
