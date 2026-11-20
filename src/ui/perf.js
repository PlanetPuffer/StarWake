// Frame probe (debug key P): where each frame's time goes, so a stutter can be traced to its part.
// A frame's parts, in ms: `sim` (the fixed steps it ran), `scene` (moving the scene to match, plus the HUD),
// `draw` (the CPU side of rendering), `gpu` (the GPU's own time, when the browser can measure it, arriving a
// few frames later) and `browser` (the rest of the interval between animation frames: the page's own layout,
// paint and compositing, and waiting on the GPU).

export const SPIKE_MS = 50;
const WINDOW = 2;     // seconds the worst frame is taken over
const MAX_SPIKES = 20;

export function createFrameStats() {
  const frames = [];
  const spikes = [];
  return {
    spikes,
    /** Record frame `{ id, t (s), total, sim, scene, draw, events }`; returns it with its browser share. */
    push({ id, t, total, sim, scene, draw, events }) {
      const f = { id, t, total, sim, scene, draw, browser: Math.max(0, total - sim - scene - draw), events: [...new Set(events)] };
      frames.push(f);
      while (frames.length && frames[0].t < t - WINDOW) frames.shift();
      if (f.total > SPIKE_MS) {
        spikes.push(f);
        if (spikes.length > MAX_SPIKES) spikes.shift();
      }
      return f;
    },
    /** The GPU time for frame `id`, once the browser has it. */
    gpu(id, ms) {
      const f = frames.find((x) => x.id === id) ?? spikes.find((x) => x.id === id);
      if (f) f.gpu = ms;
    },
    /** The longest frame of the last two seconds before `now`, or null. */
    worst(now) {
      let w = null;
      for (const f of frames) if (f.t >= now - WINDOW && (!w || f.total > w.total)) w = f;
      return w;
    },
  };
}

const ms = (v) => (v === undefined ? '–' : v.toFixed(1));

/** The probe's HUD line for frame `f` (or null) on a canvas of `[width, height]` pixels. */
export function probeText(f, [width, height]) {
  const size = `${width}×${height}`;
  if (!f) return `WORST – · ${size}`;
  const parts = [`WORST ${Math.round(f.total)} MS`, `SIM ${ms(f.sim)}`, `SCENE ${ms(f.scene)}`, `DRAW ${ms(f.draw)}`,
    `GPU ${ms(f.gpu)}`, `BROWSER ${ms(f.browser)}`, size];
  if (f.events.length) parts.push(f.events.join(' '));
  return parts.join(' · ');
}
