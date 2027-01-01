// A small DOM stand-in, enough for the dock (ui/dock.js) to build, redraw and take clicks and keys in a node test:
// elements with classes, attributes, data, text, children and scroll; compound selectors (a tag, `.class`,
// `#id`, `[attr]`, `[attr="v"]`); events that bubble; and the focus. A canvas has no WebGL, so the dock's preview is the
// blank one. Replacing an element's children clamps its scroll to 0, as a browser does
// once the content is gone, so a test sees whether the dock puts it back.
const camel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

export class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.parentElement = null;
    this.attrs = {};
    this.dataset = {};
    this.style = { setProperty: (k, v) => { this.style[k] = v; } };
    this.listeners = {};
    this.className = '';
    this.hidden = false;
    this.disabled = false;
    this.tabIndex = 0; // only what takes focus is asked for it
    this.scrollTop = 0;
    this.clientWidth = 400;
    this.clientHeight = 300;
    this.offsetLeft = 0;
    this.offsetTop = 0;
    this.offsetWidth = 80;
    this.text = '';
  }

  get classList() {
    const list = () => this.className.split(/\s+/).filter(Boolean);
    return {
      contains: (c) => list().includes(c),
      add: (c) => { if (!list().includes(c)) this.className = [...list(), c].join(' '); },
      remove: (c) => { this.className = list().filter((x) => x !== c).join(' '); },
      toggle: (c, on = !list().includes(c)) => { if (on) this.classList.add(c); else this.classList.remove(c); return on; },
    };
  }

  get textContent() { return this.text + this.children.map((c) => c.textContent).join(''); }
  set textContent(v) {
    this.replaceChildren();
    this.text = String(v);
  }

  setAttribute(k, v) {
    if (k.startsWith('data-')) this.dataset[camel(k.slice(5))] = String(v);
    else if (k === 'class') this.className = String(v);
    else if (k === 'hidden') this.hidden = true;
    else if (k === 'value') this.value = this.attrs.value = String(v);
    else this.attrs[k] = String(v);
  }
  getAttribute(k) {
    if (k.startsWith('data-')) return this.dataset[camel(k.slice(5))] ?? null;
    if (k === 'class') return this.className;
    if (k === 'hidden') return this.hidden ? '' : null;
    return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null;
  }
  hasAttribute(k) { return this.getAttribute(k) !== null; }
  removeAttribute(k) {
    if (k.startsWith('data-')) delete this.dataset[camel(k.slice(5))];
    else if (k === 'class') this.className = '';
    else delete this.attrs[k];
  }
  get id() { return this.attrs.id ?? ''; }
  set id(v) { this.attrs.id = String(v); }

  appendChild(c) {
    c.parentElement?.removeChild(c);
    c.parentElement = this;
    this.children.push(c);
    return c;
  }
  insertBefore(c, next) {
    c.parentElement?.removeChild(c);
    c.parentElement = this;
    const at = next ? this.children.indexOf(next) : -1;
    if (at < 0) this.children.push(c);
    else this.children.splice(at, 0, c);
    return c;
  }
  append(...nodes) { for (const n of nodes) this.appendChild(n); }
  prepend(c) {
    c.parentElement?.removeChild(c);
    c.parentElement = this;
    this.children.unshift(c);
  }
  removeChild(c) {
    this.children = this.children.filter((x) => x !== c);
    c.parentElement = null;
  }
  remove() { this.parentElement?.removeChild(this); }
  replaceChildren(...nodes) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this.text = '';
    this.scrollTop = 0; // nothing left to scroll
    for (const n of nodes) this.appendChild(n);
  }
  contains(node) {
    for (let n = node; n; n = n.parentElement) if (n === this) return true;
    return false;
  }

  getBoundingClientRect() { return { left: this.offsetLeft, top: this.offsetTop, right: this.offsetLeft + this.offsetWidth, bottom: this.offsetTop + this.clientHeight }; }
  /** A list of selectors, each compound selectors read as ancestor and descendant: `a, [x="y"] button`. */
  matches(selector) {
    return selector.split(',').some((one) => {
      const [own, ...above] = one.trim().split(/\s+(?![^[]*\])/).reverse().map(parse);
      const passes = (e, tests) => tests.every((test) => test(e));
      if (!passes(this, own)) return false;
      let n = this;
      for (const tests of above) {
        do n = n.parentElement; while (n && !passes(n, tests));
        if (!n) return false;
      }
      return true;
    });
  }
  closest(selector) {
    for (let n = this; n; n = n.parentElement) if (n.matches(selector)) return n;
    return null;
  }
  querySelectorAll(selector) {
    const out = [];
    const walk = (n) => n.children.forEach((c) => { if (c.matches(selector)) out.push(c); walk(c); });
    walk(this);
    return out;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }

  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  /** Fires `type` at this element and up through its ancestors; true unless a listener prevented its default. */
  dispatch(type, props = {}) {
    let prevented = false;
    const event = { type, target: this, stopPropagation: () => {}, ...props, preventDefault: () => { prevented = true; } };
    for (let n = this; n; n = n.parentElement) for (const fn of n.listeners[type] ?? []) fn(event);
    return !prevented;
  }
  click() { if (!this.disabled) this.dispatch('click'); }
  focus() { document.activeElement = this; }
  blur() { if (document.activeElement === this) document.activeElement = null; }
  getContext() { return null; } // a canvas: no WebGL, no 2D
}

/** A compound selector as tests on an element. */
function parse(selector) {
  const tests = [];
  const re = /^([a-z]+\d?)|#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/gy;
  let m;
  while (re.lastIndex < selector.length && (m = re.exec(selector))) {
    const [, tag, id, cls, attr, value] = m;
    if (tag) tests.push((e) => e.tagName === tag.toUpperCase());
    else if (id) tests.push((e) => e.id === id);
    else if (cls) tests.push((e) => e.classList.contains(cls));
    else tests.push((e) => (value === undefined ? e.hasAttribute(attr) : e.getAttribute(attr) === value));
  }
  if (re.lastIndex !== selector.length) throw new Error(`domkit cannot read the selector '${selector}'`);
  return tests;
}

/** Installs the stand-in's `document`, `ResizeObserver` and `window` on the global object. */
export function installDom() {
  const listeners = {};
  globalThis.document = {
    activeElement: null,
    addEventListener: (type, fn) => { (listeners[type] ??= []).push(fn); },
    removeEventListener: (type, fn) => { listeners[type] = (listeners[type] ?? []).filter((f) => f !== fn); },
    /** A key or other event at the document; true unless a listener prevented its default. */
    dispatch(type, props = {}) {
      let prevented = false;
      const event = { type, ...props, preventDefault: () => { prevented = true; } };
      for (const fn of listeners[type] ?? []) fn(event);
      return !prevented;
    },
    body: new FakeElement('body'),
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (ns, tag) => new FakeElement(tag),
  };
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };
  globalThis.window ??= { devicePixelRatio: 1 };
  globalThis.matchMedia ??= () => ({ matches: false });
  globalThis.requestAnimationFrame ??= () => 0; // no frames: a test drives the reveal by its clock
  globalThis.cancelAnimationFrame = () => {};
}
