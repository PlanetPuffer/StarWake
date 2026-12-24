// Where the HUD's panels stand, and how an arrow or a label keeps clear of them (the HUD design, "Everything you can
// use": edge arrows step inward off a panel, labels move over or under it). The boxes are measured in a ResizeObserver,
// which the browser calls once it has laid the page out itself: when a panel comes, goes or changes size, or the window
// does. The frame loop only reads the numbers.

/** An arrow's middle stands this far off a panel. */
export const ARROW_GAP = 20;
/** No arrow stands nearer the centre than this, where the warnings are: it turns along the panel instead, this much at a time. */
export const ARROW_NEAREST = 90;
const TURN = Math.PI / 36, TURNS = 18;
/** A label's panels are this far off it, up or down… */
const LABEL_GAP = 3;
/** …and it moves at most this far: farther, its mark is behind the panel too, and it is left off. */
export const LABEL_MOST = 48;
/** A label's box: its type's rise over its baseline, and its height. */
export const LABEL_RISE = 12, LABEL_HIGH = 16;
/** A panel is measured again once its size is this far from the one last measured, in px: not as a counting number widens its line by a hair. */
const SLACK = 4;
/** The sight and your heading, about the middle of the window: the raid's labels keep off them as off a panel. */
const SIGHT = { left: 60, up: 40, w: 120, h: 90 };

/** Whether the box at (`ax`, `ay`), `aw` × `ah`, lies on box `b` anywhere. */
export const meets = (ax, ay, aw, ah, b) => ax < b.x + b.w && ax + aw > b.x && ay < b.y + b.h && ay + ah > b.y;

/**
 * How far along its line from the centre (`cx`, `cy`), unit direction (`cos`, `sin`), an arrow that would stand `k` out
 * may, off every one of `boxes`: `k`, or back to just this side of the panels in its way. A box over the centre itself
 * is no help and is passed over.
 */
export function inward(boxes, cx, cy, cos, sin, k) {
  const ux = 1 / (cos || 1e-9), uy = 1 / (sin || 1e-9);
  for (let again = true; again;) { // a step back can land on another panel; each is stepped off once at most
    again = false;
    for (const b of boxes) {
      const x0 = (b.x - ARROW_GAP - cx) * ux, x1 = (b.x + b.w + ARROW_GAP - cx) * ux;
      const y0 = (b.y - ARROW_GAP - cy) * uy, y1 = (b.y + b.h + ARROW_GAP - cy) * uy;
      const near = Math.max(Math.min(x0, x1), Math.min(y0, y1)), far = Math.min(Math.max(x0, x1), Math.max(y0, y1));
      if (near > 0 && k > near && k < far) { k = near; again = true; }
    }
  }
  return k;
}

/**
 * Where the arrow for something `angle` round from the centre (`cx`, `cy`) stands, written into `out`: `inset` in from the
 * window's edge and off every one of `boxes`, on its own line, or on the nearest line to it with room where its own has
 * none ARROW_NEAREST out. `x`, `y`; the unit direction it stands in, `cos`, `sin`; `upright`, whether a side edge is its own.
 */
export function standArrow(boxes, cx, cy, angle, inset, out) {
  let best = -1;
  for (let i = 0; i <= 2 * TURNS && best < ARROW_NEAREST; i++) {
    const a = angle + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * TURN, cos = Math.cos(a), sin = Math.sin(a);
    const side = (cx - inset) / Math.abs(cos || 1e-6), end = (cy - inset) / Math.abs(sin || 1e-6);
    const k = inward(boxes, cx, cy, cos, sin, Math.min(side, end));
    if (k <= best) continue;
    best = k;
    out.x = cx + cos * k;
    out.y = cy + sin * k;
    out.cos = cos;
    out.sin = sin;
    out.upright = side < end;
  }
  return out;
}

/** The first baseline from `y` on, going up (`way` -1) or down (1), at which a label `w` wide centred at `x` is on none of `boxes`. */
function past(boxes, x, y, w, way) {
  for (let again = true; again;) {
    again = false;
    for (const b of boxes) {
      if (!meets(x - w / 2, y - LABEL_RISE, w, LABEL_HIGH, b)) continue;
      y = way < 0 ? b.y - LABEL_GAP - (LABEL_HIGH - LABEL_RISE) : b.y + b.h + LABEL_GAP + LABEL_RISE;
      again = true;
    }
  }
  return y;
}

/**
 * The baseline for a label `w` wide centred at `x` over baseline `y` in a window `height` tall, off every one of `boxes`:
 * `y` itself where it is clear, else over or under what it is on, whichever is nearer, at most `most` away; null where
 * there is no such place.
 */
export function clearLine(boxes, x, y, w, height, most = LABEL_MOST) {
  const up = past(boxes, x, y, w, -1);
  if (up === y) return y;
  const down = past(boxes, x, y, w, 1);
  const over = up - LABEL_RISE >= 0 && y - up <= most, under = down + LABEL_HIGH - LABEL_RISE <= height && down - y <= most;
  if (over && (!under || y - up <= down - y)) return up;
  return under ? down : null;
}

/**
 * The boxes of the elements `parts` in `root` (the HUD, as big as the window): `boxes`, one `{ x, y, w, h }` a part with
 * anything in it; for each of `named` (parts by name) its box or null, under that name; `keep`, the boxes and the
 * sight's; and the window's `height`. All empty until the page is first laid out. The lists stay the same ones.
 */
export function createPanels(root, parts, named) {
  const names = Object.keys(named);
  const panels = { boxes: [], keep: [], height: 0 };
  for (const name of names) panels[name] = null;
  if (!globalThis.ResizeObserver) return panels;
  const sizes = new Map(); // each as last measured
  const measure = (e) => {
    const r = e.getBoundingClientRect();
    sizes.set(e, r);
    return r;
  };
  const measureAll = () => {
    const all = measure(root);
    panels.height = all.height;
    panels.boxes.length = 0;
    for (const name of names) panels[name] = null;
    for (const e of parts) {
      const r = measure(e);
      if (!(r.width > 0 && r.height > 0)) continue;
      const box = { x: r.left, y: r.top, w: r.width, h: r.height };
      panels.boxes.push(box);
      for (const name of names) if (named[name] === e) panels[name] = box;
    }
    panels.keep.length = 0;
    panels.keep.push(...panels.boxes, { x: all.width / 2 - SIGHT.left, y: all.height / 2 - SIGHT.up, w: SIGHT.w, h: SIGHT.h });
  };
  const changed = ({ target, borderBoxSize: [now] }) => {
    const was = sizes.get(target);
    return !was || Math.abs(was.width - now.inlineSize) > SLACK || Math.abs(was.height - now.blockSize) > SLACK;
  };
  const seen = new ResizeObserver((entries) => { if (entries.some(changed)) measureAll(); });
  for (const e of [root, ...parts]) seen.observe(e);
  return panels;
}
