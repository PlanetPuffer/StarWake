// The dim mark a covered gland of an ovarch wears, "under its plate" (the boss offence design, §3): where to break the
// plate, then the gland, to open that side of its burst. Glands bare of their plates are targets of their own.
import { shipHit } from '../sim/boss.js';
import { projectToScreen } from './aim.js';
import { setAttr } from './write.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MARKS = 8;       // two ovarchs' worth
const NEAR = 700;      // marked inside this of you
const NAMED = 550;     // …and named inside this, while it is on your side of the body
const APART = [110, 14]; // a name this near another's (across, down) is left off
const NAME_Y = 19;     // a name stands this far under its mark
export const UNDER_PLATE = 'under its plate';

const node = (tag, attrs, parent) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.appendChild(e);
  return e;
};

/** Whether `e` is an ovarch whose glands are marked: here, and alive. */
const marked = (e) => e.role === 'ovarch' && e.alive && !(e.arrival > 0);

/** The covered glands of `sim`'s ovarchs within NEAR of the player. */
export function coveredGlands(sim) {
  const out = [], me = sim.player.flight.position;
  for (const e of sim.enemies) {
    if (!marked(e)) continue;
    for (const p of e.parts) if (p.role === 'gland' && p.alive && p.mount.under.alive && p.flight.position.distanceTo(me) < NEAR) out.push(p);
  }
  return out;
}

/**
 * The marks, in the HUD's `overlay`: `draw(sim, view, camera, width, height, stand)` places them each frame; `stand(label,
 * words, x, y, base)` puts a name `base` under its mark off the panels, null where it is to be left off (hud.js standLine).
 */
export function createOvarchMarks(overlay) {
  const marks = Array.from({ length: MARKS }, () => {
    const g = node('g', { class: 'gland-mark' }, overlay);
    node('path', { d: 'M0 -6L6 0L0 6L-6 0Z' }, g);
    const text = node('text', {}, g);
    text.textContent = UNDER_PLATE;
    return { g, text };
  });
  const named = [];
  let shown = true; // whether any mark may be up
  return function draw(sim, view, camera, width, height, stand) {
    const any = sim.player.alive && sim.enemies.some(marked);
    if (!any && !shown) return; // no ovarch, and nothing of one left up
    const glands = any ? coveredGlands(sim) : [];
    shown = glands.length > 0;
    named.length = 0;
    marks.forEach(({ g, text }, i) => {
      const gland = glands[i];
      if (!gland) {
        setAttr(g, 'display', 'none');
        return;
      }
      const at = view.poseOf(gland).position, s = projectToScreen(at, camera, width, height);
      const seen = s.inFront && s.x >= 0 && s.x <= width && s.y >= 0 && s.y <= height;
      setAttr(g, 'display', seen ? 'inline' : 'none');
      if (!seen) return;
      setAttr(g, 'transform', `translate(${s.x.toFixed(1)},${s.y.toFixed(1)})`);
      const host = gland.mount.host, behind = shipHit(host, camera.position, gland.mount.under.flight.position, 0, 1) !== null;
      g.classList.toggle('behind', behind);
      const name = !behind && at.distanceTo(sim.player.flight.position) < NAMED && !named.some((o) => Math.abs(o.x - s.x) < APART[0] && Math.abs(o.y - s.y) < APART[1])
        && stand(text, UNDER_PLATE, s.x, s.y, NAME_Y) !== null;
      setAttr(text, 'display', name ? 'inline' : 'none');
      if (name) named.push(s);
    });
  };
}
