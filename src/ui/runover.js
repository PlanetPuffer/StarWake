// The run-over screen (docs/superpowers/specs/2026-12-21-run-over-and-messages-design.md, Part 1) on the page template's
// `#summary`: it draws summarymodel.js's model, reveals it a part at a time (a click or a key ends that at once; none
// with reduced motion), keeps Continue focused and opens the Details.
import { SIDE_MARKS } from './sidemarks.js';
import { summaryModel } from './summarymodel.js';
import { scoreText, signedText } from './figures.js';

/** The reveal: a part every STEP ms, each rising in RISE; the numbers count up in COUNT. */
export const STEP = 340;
export const RISE = 500;
export const COUNT = 900;
/** Keys are ignored for this long after the screen appears: you die with keys held. */
export const KEY_GRACE = 500;
/** The keys whose repeats are ignored at any time: they would press a button, or walk the focus off the Details. */
const PRESSES = new Set(['Enter', 'NumpadEnter', 'Space', 'Tab']);

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent?.appendChild(e);
  return e;
};

/** A line of the model: runs of text, `{ b }` said strongly. */
const rich = (parent, runs) => {
  for (const run of runs) el(typeof run === 'string' ? 'span' : 'b', null, parent, typeof run === 'string' ? run : run.b);
};

export function createRunOver(root, { onContinue, onCapital, onBase }) {
  const main = root.querySelector('.ro-main');
  const body = root.querySelector('.ro-body');
  const title = root.querySelector('.ro-title');
  const foot = root.querySelector('.ro-foot');
  const go = root.querySelector('#btn-continue');
  const more = root.querySelector('#btn-details');
  const panel = root.querySelector('.ro-details');
  const sheetBox = panel.querySelector('.ro-sheet');
  const sheet = panel.querySelector('.ro-sheet-body');
  const close = panel.querySelector('.ro-close');

  let counts = []; // the numbers counting up: `{ e, to, format, at }`
  let openedAt = 0;
  let revealEnd = 0; // when the reveal is over, on performance.now()'s clock; 0 once it is
  let frame = 0;
  let skipping = false; // the press under way ended the reveal: it opens nothing that was not there to see

  const revealing = () => performance.now() < revealEnd;

  /** End the reveal: every part there, every number at its end. */
  function settle() {
    cancelAnimationFrame(frame);
    revealEnd = 0;
    root.setAttribute('data-still', '');
    for (const c of counts) c.e.textContent = c.format(c.to);
  }

  function tick() {
    const t = performance.now() - openedAt;
    let busy = false;
    for (const c of counts) {
      const k = Math.max(0, Math.min(1, (t - c.at) / COUNT));
      c.e.textContent = c.format(Math.round(c.to * (1 - (1 - k) ** 3)));
      busy ||= k < 1;
    }
    if (busy) frame = requestAnimationFrame(tick);
  }

  /** The page's parts for model `m`, in the order they rise (the title is step 0); returns the last step. */
  function draw(m) {
    body.replaceChildren();
    counts = [];
    let step = 0;
    const part = (tag, cls) => {
      const e = el(tag, `${cls} step`, body);
      e.style.setProperty('--s', ++step);
      return e;
    };
    // A number counting up; a screen reader has its final value only.
    const counted = (parent, tag, cls, to, format) => {
      el('span', 'sr-only', parent, format(to));
      const e = el(tag, cls, parent, format(to));
      e.setAttribute('aria-hidden', 'true');
      counts.push({ e, to, format, at: step * STEP });
      return e;
    };

    const wake = part('div', m.wake.many ? 'ro-wake many' : 'ro-wake');
    wake.setAttribute('aria-hidden', 'true');
    el('i', 'lead', wake);
    for (let i = 1; i <= m.wake.passed; i++) {
      const t = (i / (m.wake.passed + 1)).toFixed(2);
      el('b', null, wake).style.setProperty('--t', t);
      el('i', null, wake).style.setProperty('--t', t);
    }
    el('b', 'end', wake);
    el('i', 'ahead', wake);

    if (m.reached !== null) rich(part('p', 'ro-far'), ['You reached ', { b: `sector ${m.reached}` }]);

    const h = m.hero;
    const words = h.kind === 'won' || h.kind === 'lost' || h.kind === 'sector';
    const hero = part('div', `ro-hero ${h.tone}${words ? ' words' : ''}${m.kills || m.credits ? '' : ' bare'}`);
    const num = (cls, value, format, label) => {
      const box = el('div', `ro-num ${cls}`, hero);
      if (!value) return; // a zero is left out; its empty box keeps the score in the middle
      counted(box, 'strong', null, value, format);
      el('span', 'ro-label', box, label);
    };
    num('kills', m.kills, scoreText, m.kills === 1 ? 'kill' : 'kills');
    const mid = el('div', 'ro-mid', hero);
    if (h.crown) el('div', 'ro-crown', mid, h.crown);
    const big = h.count === null ? el('div', 'ro-score', mid, h.big) : counted(mid, 'div', 'ro-score', h.count, scoreText);
    big.style.setProperty('--chars', h.big.length); // a long one shrinks to fit
    for (const runs of h.under) rich(el('div', 'ro-under', mid), runs);
    num(m.credits < 0 ? 'owed' : 'pay', m.credits, signedText, 'credits');

    /** A line that is the way to where what it says is seen to. */
    const way = (text, go) => {
      const b = el('button', null, part('div', 'ro-capital'), text);
      b.type = 'button';
      b.addEventListener('click', (e) => {
        e.stopPropagation(); // as Continue's
        if (!skipping) go();
        skipping = false;
      });
    };
    if (m.capital) way(m.capital, onCapital); // what is broken of your capital
    if (m.base) way(m.base.line ?? 'See Cairn', onBase);

    if (m.word) {
      const p = part('p', 'ro-word');
      el('q', null, p, m.word.text);
      const mark = SIDE_MARKS[m.word.mark];
      const cite = el('cite', null, p);
      if (m.word.mark !== 'ally') cite.style.setProperty('--mark', mark.css);
      el('i', `ro-mk ${mark.shape}`, cite).setAttribute('aria-hidden', 'true');
      el('span', null, cite, m.word.callsign);
    }

    if (m.brought.length > 0) {
      const gains = part('div', 'ro-gains');
      gains.style.setProperty('--n', m.brought.length);
      for (const b of m.brought) {
        const box = el('div', `ro-gain${b.up ? ' up' : ''}${b.dir ? ` ${b.dir}` : ''}`, gains);
        el('h3', null, box, b.title);
        if (b.kind === 'front') {
          frontBar(box, b);
          continue;
        }
        if (b.bar) {
          const bar = el('div', 'ro-bar', box);
          bar.setAttribute('aria-hidden', 'true');
          el('i', null, bar).style.setProperty('width', `${b.bar.now}%`);
          if (b.bar.was !== null) el('em', null, bar).style.setProperty('left', `${b.bar.was}%`);
        }
        if (b.note) el('p', null, box, b.note);
        if (b.more) el('p', null, box, b.more);
      }
    }

    if (m.crew.length > 0 || m.news.lines.length > 0) {
      const crew = part('div', 'ro-crew');
      for (const c of m.crew) {
        const card = el('div', `ro-mate ${c.fate}`, crew);
        el('b', null, card, c.callsign);
        el('small', null, card, c.small);
        el('span', null, card, c.word);
      }
      if (m.news.lines.length > 0) {
        const news = el('p', 'ro-news', crew);
        m.news.lines.forEach((n, i) => rich(news, [...(i > 0 ? [' · '] : []), { b: n.callsign }, ` ${n.text}`]));
        if (m.news.more > 0) el('span', null, news, ` · and ${m.news.more} more`);
      }
    }
    return step;
  }

  function frontBar(box, b) {
    const line = el('div', 'ro-line', box);
    line.setAttribute('aria-hidden', 'true');
    line.style.setProperty('--rival', SIDE_MARKS[b.rival].css);
    const span = (cls, at) => {
      const e = el('span', cls, line);
      for (const [k, v] of Object.entries(at)) e.style.setProperty(k, `${v}%`);
    };
    span('us', { width: b.lo });
    span('them', { width: 100 - b.hi });
    span('moved', { left: b.lo, width: b.hi - b.lo });
    span('now', { left: b.now });
    const ends = el('div', 'ro-ends', box);
    el('span', null, ends, 'Yours');
    el('span', null, ends, b.name);
    el('span', null, ends, b.rivalName);
  }

  function drawDetails(sections) {
    sheet.replaceChildren();
    for (const s of sections) {
      el('h4', null, sheet, s.title);
      if (s.note) el('p', 'ro-note', sheet, s.note);
      if (s.rows.length === 0) continue;
      const dl = el('dl', null, sheet);
      for (const [label, value] of s.rows) {
        el('dt', null, dl, label);
        el('dd', null, dl, value);
      }
    }
  }

  /** Nothing behind the Details takes the focus or a click while they are up. */
  function setPanel(open) {
    panel.hidden = !open;
    for (const e of [main, foot]) {
      if (open) e.setAttribute('inert', '');
      else e.removeAttribute('inert');
    }
  }

  function openDetails(open) {
    setPanel(open);
    (open ? close : more).focus({ preventScroll: true });
    if (open) sheetBox.scrollTop = 0; // read from the top, whatever Close's place in it
  }

  go.addEventListener('click', (e) => {
    e.stopPropagation(); // what Continue opens may put the title up before this click reaches the screen
    onContinue();
  });
  more.addEventListener('click', () => openDetails(true));
  close.addEventListener('click', () => openDetails(false));
  root.addEventListener('pointerdown', () => {
    skipping = revealing();
    if (skipping) settle();
  });
  root.addEventListener('click', () => { skipping = false; });
  // A click on the screen's open space leaves the focus where it is, on Continue.
  root.addEventListener('mousedown', (e) => { if (panel.hidden && !e.target.closest('button')) e.preventDefault(); });
  document.addEventListener('keydown', (e) => {
    if (root.hidden || root.parentElement.hidden) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return; // the browser's own shortcuts
    if (performance.now() - openedAt < KEY_GRACE) {
      e.preventDefault();
    } else if (e.repeat) {
      if (PRESSES.has(e.code)) e.preventDefault(); // the rest repeat as ever: arrows scroll
    } else if (revealing()) {
      e.preventDefault(); // the key that ends the reveal presses nothing
      settle();
    } else if (!panel.hidden && e.code === 'Escape') {
      openDetails(false);
    } else if (!panel.hidden && e.code === 'Tab') {
      e.preventDefault(); // Close is the panel's one stop
      close.focus();
    }
  });

  return {
    /** Draw summary `s`; `still` for a saved run shown on opening the page, which is simply there. */
    show(s, { still = false } = {}) {
      const model = summaryModel(s);
      const steps = draw(model);
      drawDetails(model.details);
      setPanel(false);
      root.removeAttribute('data-still');
      title.style.setProperty('--s', 0);
      cancelAnimationFrame(frame);
      openedAt = performance.now();
      if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) settle();
      else {
        const heroAt = (model.reached === null ? 2 : 3) * STEP;
        revealEnd = openedAt + Math.max(steps * STEP + RISE, heroAt + COUNT);
        tick();
      }
    },
    /** Continue takes the focus: once the screen is on show. */
    focus() {
      main.scrollTop = 0;
      go.focus({ preventScroll: true });
    },
  };
}
