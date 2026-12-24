// Draws one layout over one frame (see make.mjs). Everything shown comes from what the game's HUD said in that frame.
const { states, icons } = window.HUD;
const q = new URLSearchParams(location.search);
const layout = q.get('layout') ?? 'c', key = `${q.get('state') ?? 'busy-dark'}-${q.get('side') ?? 'compact'}-${q.get('size') ?? '1728x1117'}`;
const s = states[key];

// Other kits over the same frames, for the reading test (?v=1 up): a reader who has seen one screen cannot answer the next from memory.
// Each: the secondaries by slot as [id, charges, seconds to the next], the picked slot, Q E C X as [active, cooldown], hull, shield, the warnings.
const VARIANTS = [null,
  { guns: [['mines', 4, 0], ['emp', 0, 11], ['seeker', 3, 0], ['flak', 0, 2]], picked: 2, mods: [[0, 0], [0, 14], [0, 22], [2, 0]], hull: 61, shield: 80, lock: [], missile: 'MINE 2.1s' },
  { guns: [['flak', 2, 1], ['seeker', 1, 3], ['emp', 1, 0], ['mines', 0, 3]], picked: 1, mods: [[4, 0], [0, 19], [0, 0], [0, 8]], hull: 18, shield: 40, lock: ['LOCK'], missile: '' },
  { guns: [['emp', 1, 0], ['mines', 2, 2], ['flak', 0, 1], ['seeker', 2, 2]], picked: 3, mods: [[0, 5], [3, 0], [0, 0], [0, 17]], hull: 74, shield: 12, lock: [], missile: 'MISSILE ×2 0.8s' },
  { guns: [['emp', 0, 9], ['seeker', 2, 1], ['mines', 3, 1], ['flak', 0, 2]], picked: 0, mods: [[0, 12], [0, 0], [5, 0], [0, 31]], hull: 44, shield: 66, lock: ['LOCK'], missile: 'MISSILE 1.9s' },
  { guns: [['seeker', 1, 2], ['emp', 1, 0], ['flak', 3, 0], ['mines', 0, 2]], picked: 2, mods: [[0, 0], [0, 25], [0, 7], [0, 13]], hull: 27, shield: 9, lock: [], missile: 'MISSILE 2.4s' },
  { guns: [['flak', 0, 1], ['mines', 1, 2], ['emp', 0, 6], ['seeker', 3, 0]], picked: 3, mods: [[0, 16], [0, 28], [0, 3], [0, 0]], hull: 83, shield: 101, lock: ['LOCK'], missile: 'MINE 1.2s' },
][Number(q.get('v') ?? 0)];
if (VARIANTS) {
  const v = VARIANTS, of = Object.fromEntries(s.secondaries.map((g) => [g.id, g]));
  s.secondaries = v.guns.map(([id, charges, left]) => ({ ...of[id], charges, left, share: left ? 0.5 : 1 }));
  s.selected = v.picked;
  [...s.modules, s.ability].forEach((m, i) => { [m.active, m.cooldown] = v.mods[i]; m.share = v.mods[i][1] ? 0.4 : 1; });
  s.hull[0] = v.hull; s.shield[0] = v.shield; s.lock = v.lock; s.missile = v.missile;
}
const hud = document.getElementById('hud');
document.getElementById('frame').style.backgroundImage = `url(frames/${key}-${layout === 'today' ? 'today' : 'bare'}.jpg)`;

// The secondaries' marks: new, 16 units and even-odd like the modules' (the game has none today): one missile, a dart through a plate, three
// small darts, a beam from a lens, a barrel throwing three bursts, a spiked mine, a bolt in a ring, a shell's arc, a pod with spores.
Object.assign(icons, {
  seeker: 'M8 0.5 Q10.8 3 10.8 6.2 V11 L13.4 13.8 V15.5 L10 14.3 H6 L2.6 15.5 V13.8 L5.2 11 V6.2 Q5.2 3 8 0.5 Z M8 4.6 A1.3 1.3 0 1 0 8 7.2 A1.3 1.3 0 1 0 8 4.6 Z',
  penetrator: 'M8 0 L10 4 V6 H15 V8.2 H10 V13 L12 16 H4 L6 13 V8.2 H1 V6 H6 V4 Z',
  swarm: 'M8 0.5 L10 4 V8 H6 V4 Z M3 6.5 L5 10 V14 H1 V10 Z M13 6.5 L15 10 V14 H11 V10 Z',
  lance: 'M7 0h2v9H7Z M8 9 A3.2 3.2 0 1 0 8 15.4 A3.2 3.2 0 1 0 8 9 Z M8 10.9 A1.3 1.3 0 1 1 8 13.5 A1.3 1.3 0 1 1 8 10.9 Z',
  flak: 'M6 11.500h4V16H6Z M7.200 7h1.600v3H7.200Z M4 7.500 5.400 6.800 6.800 9.500 5.400 10.200Z M12 7.500 10.600 6.800 9.200 9.500 10.600 10.200Z M8 0A1.700 1.700 0 1 0 8 3.400A1.700 1.700 0 1 0 8 0Z M2.600 2A1.700 1.700 0 1 0 2.600 5.400A1.700 1.700 0 1 0 2.600 2Z M13.400 2A1.700 1.700 0 1 0 13.400 5.400A1.700 1.700 0 1 0 13.400 2Z',
  mines: 'M7.2 0h1.6v3.2a5 5 0 0 1 2 .8L13 1.8 14.2 3 12 5.2a5 5 0 0 1 .8 2H16v1.6h-3.2a5 5 0 0 1-.8 2L14.2 13 13 14.2 10.8 12a5 5 0 0 1-2 .8V16H7.2v-3.2a5 5 0 0 1-2-.8L3 14.2 1.8 13 4 10.8a5 5 0 0 1-.8-2H0V7.2h3.2a5 5 0 0 1 .8-2L1.8 3 3 1.8 5.2 4a5 5 0 0 1 2-.8Z M8 6 A2 2 0 1 0 8 10 A2 2 0 1 0 8 6 Z',
  emp: 'M8 0 A8 8 0 1 0 8 16 A8 8 0 1 0 8 0 Z M8 1.8 A6.2 6.2 0 1 1 8 14.2 A6.2 6.2 0 1 1 8 1.8 Z M9 3 L4.8 8.8 H7.4 L6.8 13 L11.2 7 H8.6 Z',
});
const NAMES = { seeker: 'SEEKER', penetrator: 'PIERCER', swarm: 'SWARM', lance: 'LANCE', flak: 'FLAK', mines: 'MINES', emp: 'EMP', cloak: 'CLOAK', repair: 'REPAIR', overdrive: 'OVERDRIVE', drone: 'DRONE', flares: 'FLARES',
  arcburst: 'ARC', mortarstrike: 'MORTAR', callshoal: 'SHOAL' };
const KEYS = ['Q', 'E', 'C'];
const RMB = '<span class="rmb"><svg viewBox="0 0 12 17"><path d="M6 .8C2.9.8.9 3 .9 6v5c0 3 2 5.200 5.100 5.200s5.100-2.200 5.100-5.200V6c0-3-2-5.200-5.100-5.200Z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M6.300 1.200C9 1.300 10.800 3.200 10.800 6v1.600H6.300Z" fill="currentColor"/></svg></span>';
const icon = (id) => `<svg class="i" viewBox="0 0 16 16"><path d="${icons[id]}"/></svg>`;
const secs = (t) => (t < 9.95 ? `${t < 1 ? t.toFixed(1) : Math.ceil(t)}s` : `${Math.ceil(t)}s`);
const cap = (k) => `<span class="key">${k}</span>`;
const pct = (v) => `${(100 * v).toFixed(1)}%`;

// Everything you can use, one shape: key, what, state (on, off, run), how many, how long to wait, how far it has come.
const guns = s.secondaries.map((g, i) => ({ key: `${i + 1}`, id: g.id, state: g.charges > 0 ? 'on' : 'off', count: g.charges, max: g.max, wait: g.left, share: g.share, picked: i === s.selected }));
const mods = [...s.modules.map((m, i) => ({ ...m, key: KEYS[i] })), ...(s.ability ? [{ ...s.ability, key: 'X' }] : [])]
  .map((m) => ({ key: m.key, id: m.id, state: m.active > 0 ? 'run' : m.cooldown > 0 ? 'off' : 'on', wait: m.active > 0 ? m.active : m.cooldown, share: m.share }));
const sups = s.consumables.map((c, i) => ({ id: c.id, count: c.count, picked: i === s.pick, state: c.count > 0 ? 'on' : 'off' }));

const tile = (t) => `<div class="tile ${t.state}${t.picked ? ' picked' : ''}" style="--gone:${pct(Math.min(1, t.wait / 5))}">${cap(t.key)}${t.picked ? RMB : ''}${t.count >= 0 ? `<span class="left">×${t.count}</span>` : t.state === 'run' ? '<span class="left">ON</span>' : ''}
  ${t.state === 'on' ? `<span class="pic">${icon(t.id)}</span>` : `<span class="wait">${secs(t.wait)}</span>`}<span class="name">${NAMES[t.id]}</span>${t.state === 'off' ? `<span class="level"><i style="width:${pct(t.share)}"></i></span>` : ''}</div>`;
const sup = (c) => `<div class="sup ${c.state}${c.picked ? ' picked' : ''}">${c.picked ? cap('F') : ''}${icon(c.id)}<span>×${c.count}</span></div>`;
const vital = (name, [v, max], cls, color) => `<div class="vital ${cls}${v / max < 1 / 3 && name !== 'BOOST' ? ' low' : ''}"><span>${name}</span><div class="bar ${cls}"><i style="background:${color};transform:scaleX(${v / max})"></i></div><b>${Math.ceil(v - 1e-9)}</b></div>`;
const vitals = () => vital('SHIELD', s.shield, 'shield', 'var(--shield)') + vital('HULL', s.hull, 'hull', 'var(--hull)');

const next = () => (sups.filter((c) => c.count > 0).length > 1 ? `<div class="next">${cap('R')}<span>›</span></div>` : '');

const card = (c) => `<div class="card plate" style="--mark:${c.mark || '#7cb2ff'}"><div class="top"><b>${c.name}</b><small>${c.tag}</small><span class="says">${c.left}</span></div>
  <div class="bars"><i class="sh" style="transform:scaleX(${c.shield})"></i><i style="transform:scaleX(${c.hull})"></i></div>
  ${c.chips.length ? `<div class="kit">${c.chips.map((k) => (k.icon ? `<svg class="i" viewBox="0 0 16 16"><path d="${k.icon}"/></svg>` : `<span>${k.text}</span>`)).join('')}</div>` : ''}</div>`;
const log = () => `<div class="log">${s.news.map((n) => `<div class="news" style="--c:${{ good: '#8dffb0', bad: 'var(--danger)', money: 'var(--hull)' }[n.tone] ?? 'var(--hud)'}">${n.text}</div>`).join('')}
  ${s.voices.map((v) => `<div class="${v.foe ? 'foe' : ''}" style="--c:${v.foe ? v.css : '#7cb2ff'}"><b>${v.mark}${v.name}</b>${v.text}</div>`).join('')}</div>`;
const scope = () => `<div class="scope">${s.radar}${s.legend}</div>`;
const round = () => {
  const b = (side, v) => `<div class="${side}"><div class="head"><span>${v.name}</span><span>${v.state}</span></div><div class="bar"><i style="transform:scaleX(${v.hull})"></i></div><div class="guns">${v.broadside}</div></div>`;
  return `<div class="goal plate"><span class="where">${s.sector.replace(/ · SEED.*/, '')}</span><span class="do">${s.phase}</span>${s.steps.length ? `<span class="steps">${s.steps.map((t) => `<span class="${t.state}">${t.state === 'now' ? '› ' : ''}${t.text}</span>`).join('')}</span>` : ''}</div>
    ${s.battle ? `<div class="duel plate">${b('ours', s.battle.ours)}${b('theirs', s.battle.theirs)}</div>` : ''}
    <div class="right"><div class="score plate">${s.combo ? `<span class="combo">${s.combo}<em style="width:${pct(s.comboLeft)}"></em></span>` : ''}<span>${s.score}</span></div>${s.foes.map(card).join('')}</div>
    <div class="after">${s.lock.map((l) => `<div class="lockon">${l}</div>`).join('')}${s.missile ? `<div>${s.missile}</div>` : ''}</div>
    ${s.card ? `<div class="say">${s.card.over ? `<span>${s.card.over}</span>` : ''}<b>${s.card.head}</b><span>${s.card.under}</span></div>` : ''}`;
};

const LAYOUTS = {
  today: () => '',
  a: () => `${round()}<div class="lefty">${log()}${s.wing.map(card).join('')}${scope()}<div class="vitals plate">${vitals()}${vital('BOOST', s.boost, 'boost thin', 'var(--boost)')}</div></div>
    <div class="kitbox"><div class="sups">${sups.map(sup).join('')}${next()}</div><div class="tiles">${mods.map(tile).join('')}</div>
    <div class="rows">${guns.map((g) => `<div class="row ${g.state}${g.picked ? ' picked' : ''}">${cap(g.key)}${icon(g.id)}<span class="name">${NAMES[g.id]}${g.picked ? RMB : ''}</span><span class="left">${g.count > 0 ? `×${g.count}` : secs(g.wait)}</span>${g.state === 'off' ? `<i class="level" style="width:${pct(g.share)}"></i>` : ''}</div>`).join('')}</div></div>`,
  b: () => {
    const em = parseFloat(getComputedStyle(hud).fontSize), cx = innerWidth / 2, cy = innerHeight / 2, rad = Math.PI / 180;
    const at = (r, deg) => [cx + r * em * Math.cos(deg * rad), cy + r * em * Math.sin(deg * rad)];
    const arc = (r, from, to) => { const [x0, y0] = at(r, from), [x1, y1] = at(r, to); return `M${x0} ${y0}A${r * em} ${r * em} 0 0 1 ${x1} ${y1}`; };
    const from = 142, to = 218, gauge = (r, [v, max], color, w) => `<path d="${arc(r, from, to)}" stroke="rgba(5,10,18,.86)" stroke-width="${(w + 0.4) * em}"/><path d="${arc(r, from, to)}" stroke="rgba(163,180,198,.25)" stroke-width="${w * em}"/>
      <path d="${arc(r, from, from + (to - from) * Math.max(0.01, v / max))}" stroke="${color}" stroke-width="${w * em}"/>`;
    const num = (r, deg, [v, max], name) => { const [x, y] = at(r, deg); return `<div class="num ${name.toLowerCase()}${v / max < 1 / 3 && name !== 'BOOST' ? ' low' : ''}" style="left:${x}px;top:${y}px"><small>${name}</small> ${Math.ceil(v - 1e-9)}</div>`; };
    const chip = (t, r, deg) => { const [x, y] = at(r, deg); return `<div class="chip ${t.state}${t.picked ? ' picked' : ''}" style="left:${x}px;top:${y}px">${cap(t.key)}${icon(t.id)}${t.count > 0 ? `<span>×${t.count}</span>` : t.state === 'on' ? '' : `<span>${t.state === 'run' ? 'ON ' : ''}${secs(t.wait)}</span>`}${t.picked ? RMB : ''}</div>`; };
    const spread = (list, r, step) => list.map((t, i) => chip(t, r, (i - (list.length - 1) / 2) * step)).join('');
    return `${round()}<svg class="arcs">${gauge(12.4, s.shield, 'var(--shield)', 0.6)}${gauge(11.2, s.hull, 'var(--hull)', 0.9)}${gauge(10.2, s.boost, 'var(--boost)', 0.3)}</svg>
      ${num(14.6, 154, s.shield, 'SHIELD')}${num(14.6, 145, s.hull, 'HULL')}${spread(guns, 11.2, 13)}${spread(mods, 18.6, 7.9)}
      <div class="lefty">${log()}${s.wing.map(card).join('')}${scope()}</div><div class="kitbox"><div class="sups">${sups.map(sup).join('')}${next()}</div></div>`;
  },
  c: () => `${round()}<div class="shots">${guns.filter((g) => g.picked).map((g) => Array.from({ length: g.max }, (_, i) => `<i class="${i < g.count ? '' : 'no'}"></i>`).join('')).join('')}</div>
    <div class="lefty">${log()}${s.wing.map(card).join('')}${scope()}</div>
    <div class="deck"><div class="vitals plate">${vitals()}${vital('BOOST', s.boost, 'boost', 'var(--boost)')}</div>
    <div class="use"><div class="group">${guns.map(tile).join('')}</div><div class="group">${mods.map(tile).join('')}</div>${sups.length ? `<div class="sups">${sups.map(sup).join('')}${next()}</div>` : ''}</div></div>`,
};
hud.className = `${layout}${s.battle ? ' battle' : ''}`;
if (layout !== 'today') {
  hud.innerHTML = `<svg class="marks" viewBox="0 0 ${s.width} ${s.height}">${s.marks}</svg>${LAYOUTS[layout]()}`;
  document.fonts.ready.then(clear);
}

/** The edge arrows step inward off any panel they would cross: what the game's edgeArrow would do with the panels' boxes to hand. */
function clear() {
  const boxes = [...hud.querySelectorAll('.goal, .duel, .right, .lefty > *, .deck, .kitbox')].map((e) => e.getBoundingClientRect()), pad = 16;
  for (const a of hud.querySelectorAll('.marks > .arrow')) {
    const m = /translate\(([-\d.]+),([-\d.]+)\)(.*)/.exec(a.getAttribute('transform') ?? '');
    if (!m) continue;
    let x = Number(m[1]), y = Number(m[2]);
    const cx = innerWidth / 2, cy = innerHeight / 2;
    for (let k = 0; k < 60; k++) {
      if (!boxes.some((b) => x > b.left - pad && x < b.right + pad && y > b.top - pad && y < b.bottom + pad)) break;
      x += (cx - x) * 0.025; y += (cy - y) * 0.025;
    }
    a.setAttribute('transform', `translate(${x},${y})${m[3]}`);
  }
  // A raid mark's two lines go under or over a panel they would lie behind (the game's layoutMarks, given the panels).
  const lines = [...hud.querySelectorAll('.raid-label')].filter((t) => t.textContent), chips = [...hud.querySelectorAll('.chip, .num')].map((e) => e.getBoundingClientRect());
  const under = (dy) => lines.some((t) => { const l = t.getBoundingClientRect(); return [...boxes, ...chips].some((b) => l.right > b.left - 4 && l.left < b.right + 4 && l.bottom + dy > b.top - 2 && l.top + dy < b.bottom + 2); });
  const step = Array.from({ length: 24 }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 14).find((dy) => !under(dy)) ?? 0;
  if (step) for (const t of lines) t.setAttribute('y', Number(t.getAttribute('y')) + step);
  const off = [...hud.querySelectorAll('.tile, .row, .sup, .card, .chip')].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight - 1 || r.right > innerWidth - 8; }).length;
  window.report = off ? `${off} off the screen` : '';
}
