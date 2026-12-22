// Writes for a page redrawn every frame of which little changes. A browser takes an attribute, a text or `hidden` set to
// what it already is for a change, and lays out and paints what hangs on it again (an SVG's viewBox, all of it): these
// write only what differs. A style property or a class set to what it is costs nothing, and needs none of this.

export function setText(el, text) {
  if (el.textContent !== text) el.textContent = text;
}

export function setAttr(el, name, value) {
  const text = String(value);
  if (el.getAttribute(name) !== text) el.setAttribute(name, text);
}

export function setHidden(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden;
}
