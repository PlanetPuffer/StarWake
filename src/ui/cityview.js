// The hangar's "View city": the dock away, your base filling the screen, one Back button, and the names of the places to look at once there are two. Drag, the wheel, the arrows and
// + and - look round it (render/base/orbit.js). It keeps its own animation frames, at the dock's cap, and asks for none
// once nothing moves, as the title draws nothing.
import { createPacer } from '../platform/loop.js';
import { createOrbit } from '../render/base/orbit.js';

const HELD = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 1, 0], ArrowDown: [0, -1, 0], Equal: [0, 0, -1], NumpadAdd: [0, 0, -1], Minus: [0, 0, 1], NumpadSubtract: [0, 0, 1] }; // [round, up, out]
const ROUND = 0.9, UP = 0.6, OUT = 0.9; // a held key: rad/s, rad/s, and the distance e times in 1/OUT seconds
const TAP = 1 / 15; // seconds' worth a press moves at once, however short it is
const WHEEL = 0.0012, WHEEL_LINE = 16; // the distance's log a pixel of wheel; pixels a line
const LONGEST = 0.1; // seconds one frame may move by

/**
 * The view in `root` (hidden until opened). `places()`: where one may look, the city first, `{ name, of }` each (`of` as orbit.js CITY); `calm()`: less motion is wanted; `rate()`: frames a second; `draw(view, dt)`
 * draws the base from `view`; `whole()`: all the land in sight is there; `onClose()` after Back, Esc or V.
 */
export function createCityView(root, { places, calm, rate, draw, whole, onClose }) {
  const back = document.createElement('button');
  back.setAttribute('type', 'button');
  back.className = 'cityview-back';
  back.textContent = 'Back';
  const said = document.createElement('p');
  said.id = 'cityview-said';
  said.className = 'cityview-said';
  said.textContent = 'Drag or use the arrow keys to look round, the wheel or plus and minus to come nearer or farther. Escape goes back to the hangar.';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Cairn, your city');
  root.setAttribute('aria-describedby', said.id);
  const names = document.createElement('div');
  names.className = 'cityview-names';
  root.append(back, names, said);

  const pacer = createPacer();
  const held = new Set();
  let orbit = null, grip = null, watched = true, asked = 0, last = 0; // grip: where the drag was last, [x, y]

  function move(code, seconds) {
    const [round, up, out] = HELD[code];
    if (out) orbit.zoom(Math.exp(out * OUT * seconds));
    else orbit.turnBy(round * ROUND * seconds, up * UP * seconds);
  }

  function tick(now) {
    asked = 0;
    if (!pacer.due(now, rate())) return wake();
    const dt = last ? Math.min((now - last) / 1000, LONGEST) : 0;
    last = now;
    for (const code of held) move(code, dt);
    orbit.update(dt);
    draw(orbit.view, dt);
    if (orbit.moving || held.size > 0 || !whole()) return wake();
    rest();
  }
  /** Ask for the next frame, unless one is asked for, or there is nobody to see it. */
  function wake() {
    if (orbit && watched && !asked) asked = requestAnimationFrame(tick);
  }
  function rest() {
    cancelAnimationFrame(asked);
    asked = 0;
    last = 0; // (the pacer keeps its own time: input straight after a frame waits for the cap too)
  }
  function close() {
    if (!orbit) return;
    rest();
    orbit = null;
    grip = null;
    held.clear();
    root.hidden = true;
    onClose();
  }

  /** A button for each place there is to look at, the first of them pressed; none with the city alone. */
  function name() {
    const all = places(), buttons = all.map(({ name: text, of }, i) => {
      const b = document.createElement('button');
      b.setAttribute('type', 'button');
      b.setAttribute('aria-pressed', String(i === 0));
      b.textContent = text;
      b.addEventListener('click', () => {
        if (!orbit) return;
        for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
        orbit = createOrbit(orbit.view, { calm: calm(), there: true, of });
        wake();
      });
      return b;
    });
    names.replaceChildren(...(all.length > 1 ? buttons : []));
  }
  back.addEventListener('click', close);
  root.addEventListener('pointerdown', (e) => {
    if (!orbit || e.target === back || names.contains(e.target) || e.button > 0) return;
    e.preventDefault();
    root.setPointerCapture?.(e.pointerId);
    grip = [e.clientX, e.clientY];
    orbit.turnBy(0, 0); // a press takes over
    wake();
  });
  root.addEventListener('pointermove', (e) => {
    if (!grip) return;
    orbit.drag(e.clientX - grip[0], e.clientY - grip[1]);
    grip = [e.clientX, e.clientY];
    wake();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, () => { grip = null; });
  root.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!orbit) return;
    orbit.zoom(Math.exp(e.deltaY * (e.deltaMode === 1 ? WHEEL_LINE : 1) * WHEEL));
    wake();
  }, { passive: false });

  return {
    get isOpen() { return orbit !== null; },
    /** Over the base, from the view `from`. */
    open(from) {
      orbit = createOrbit(from, { calm: calm() });
      name();
      watched = true;
      root.hidden = false;
      back.focus();
      wake();
    },
    keydown(e) {
      if (!orbit || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Escape' || e.code === 'KeyV') {
        e.preventDefault();
        close();
      } else if (Object.hasOwn(HELD, e.code)) {
        e.preventDefault();
        held.add(e.code);
        move(e.code, TAP);
        wake();
      }
    },
    keyup(e) { held.delete(e.code); },
    /** Draw again as it stands: the window changed its size. */
    redraw: wake,
    /** The window has the focus (`on`) or not. */
    setWatched(on) {
      watched = on;
      if (on) return wake();
      held.clear();
      grip = null;
      rest();
    },
  };
}
