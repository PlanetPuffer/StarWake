// HUD names (docs/superpowers/specs/2026-12-07-hud-names-design.md): names alone over ships, readable and decluttered;
// each roster's ships as compact cards with their kit as chips; the enemy's elites and named pilots in a roster of
// their own at the right edge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FOE_ROSTER_MAX, KIT_ABBR, LABEL_FAR, LABEL_FAR_ALPHA, LABEL_NEAR, aceName, declutter, foeCap, foeRows, kitChips,
  kitLine, labelAlpha, labelBox, rosterCard, rosterLayout, rosterRows, targetLine, wingLabel,
} from '../src/ui/hud.js';
import { MODULE_ICONS } from '../src/ui/deckmodel.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { ALLY_KIT, KITS, KIT_MODULES, ACE_SHIELDS } from '../src/sim/kits.js';
import { SIDE_MARKS } from '../src/ui/sidemarks.js';
import { installDom } from './domkit.js';

const dmg = (hull = 50, hullMax = 100, shield = 25, shieldMax = 50) => ({ hull, hullMax, shield, shieldMax });
const kit = (primary, secondary, module, shield = null, throws = 0) => ({
  primary: primary ? { id: primary } : null, secondaries: secondary ? [{ id: secondary }] : [],
  module: module ? { id: module, throws } : null, shield,
});

// ---- Kit chips ----

test('every gun, secondary and shield has a short name of its own for a chip; every module a kit carries has an icon', () => {
  const ids = Object.keys(ITEMS).filter((id) => ['primary', 'secondary', 'shield'].includes(ITEMS[id].kind));
  for (const id of ids) assert.match(KIT_ABBR[id] ?? '', /^[A-Z]{2,4}$/, `${id}'s chip`);
  assert.equal(new Set(ids.map((id) => KIT_ABBR[id])).size, ids.length, 'no two alike');
  const modules = new Set([...KIT_MODULES, ...ALLY_KIT.modules]);
  for (const id of modules) assert.ok(MODULE_ICONS[id], `${id}'s icon`);
  for (const row of Object.values(KITS)) for (const id of [...row.primary, ...row.secondaries]) assert.ok(KIT_ABBR[id], id);
  for (const id of ACE_SHIELDS) assert.ok(KIT_ABBR[id], id);
});

test("a ship's kit as chips, in its order: the gun, the secondary, the module by its icon (a flares module's throws left), the shield", () => {
  const chips = kitChips({ kit: kit('scatter', 'flak', 'flares', 'bulwark', 2) });
  assert.deepEqual(chips.map((c) => [c.id, c.kind]), [['scatter', 'primary'], ['flak', 'secondary'], ['flares', 'module'], ['bulwark', 'shield']]);
  assert.deepEqual(chips.map((c) => c.name), ['SCATTER GUN', 'FLAK CANNON', 'FLARES', 'BULWARK SHIELD'], 'its full name, for its title');
  assert.equal(chips[0].abbr, KIT_ABBR.scatter);
  assert.equal(chips[2].icon, MODULE_ICONS.flares);
  assert.equal(chips[2].abbr, null, 'a module shows its icon');
  assert.equal(chips[2].pips, 2);
  assert.deepEqual(kitChips({ kit: kit(null, 'lance', null) }).map((c) => c.id), ['lance'], 'a rookie or a gunless role: what it has');
  assert.deepEqual(kitChips({ kit: null }), []);
  assert.deepEqual(kitChips(null), []);
});

// ---- Over the ships: the name alone ----

test("a wingman's chevron says its callsign alone, near or far: no kit line, and a squadron mate's name stays in the roster", () => {
  const w = { callsign: 'KITE', kit: kit('pulse', 'seeker', 'repair', 'rapid'), mate: { given: 'Anwen', family: 'Soll' }, pilot: { tier: 'veteran' } };
  for (const d of [50, 399, 5000]) {
    const said = wingLabel(w, d);
    assert.equal(said.callsign, 'KITE');
    assert.equal(said.elite, true, 'its chevron still doubled');
    assert.equal('kit' in said, false, 'no kit over the ship');
  }
});

test('labels dim with distance, never vanish: full near, the far floor past LABEL_FAR', () => {
  assert.equal(labelAlpha(0), 1);
  assert.equal(labelAlpha(LABEL_NEAR), 1);
  assert.equal(labelAlpha(LABEL_FAR), LABEL_FAR_ALPHA);
  assert.equal(labelAlpha(LABEL_FAR * 4), LABEL_FAR_ALPHA);
  const mid = labelAlpha((LABEL_NEAR + LABEL_FAR) / 2);
  assert.ok(mid < 1 && mid > LABEL_FAR_ALPHA);
  assert.ok(LABEL_FAR_ALPHA >= 0.4, 'still readable');
  assert.equal(wingLabel({ callsign: 'KITE' }, LABEL_FAR).alpha, LABEL_FAR_ALPHA);
});

test("an ace's marker says ACE and its name; the target bracket names an anonymous elite, not an ace or a pilot (their markers do), and never its kit", () => {
  assert.equal(aceName({ ace: 'VEX' }, {}), 'ACE VEX');
  const sim = { enemies: [] };
  const elite = { role: 'strafer', kit: kit('scatter', 'seeker', 'repair') };
  assert.equal(targetLine(elite, sim), 'ELITE STRAFER');
  assert.equal(targetLine({ ...elite, ace: 'VEX' }, sim), '');
  assert.equal(targetLine({ ...elite, pilot: { tier: 'regular', callsign: 'ANVIL' } }, sim), '');
  assert.equal(targetLine({ role: 'dart', kit: null }, sim), '');
  const warded = { ...elite, wardedBy: 7 };
  const warder = { id: 7, alive: true, role: 'shielder' };
  assert.match(targetLine(warded, { enemies: [warder] }), /^ELITE STRAFER · WARDED · /);
  assert.match(targetLine({ role: 'dart', kit: null, wardedBy: 7 }, { enemies: [warder] }), /^WARDED · /);
});

test('labels that would overlap on screen: the nearer kept, the farther hidden', () => {
  const a = labelBox('KITE', 400, 300), b = labelBox('WREN', 410, 304), c = labelBox('MOTH', 400, 360), d = labelBox('ACE VEX', 700, 300);
  assert.deepEqual(declutter([a, b, c, d]), [true, false, true, true]);
  assert.deepEqual(declutter([b, a]), [true, false], 'priority is the order given');
  assert.ok(labelBox('ACE VEX', 0, 0).w > labelBox('KITE', 0, 0).w, 'wider for a longer name');
  assert.deepEqual(declutter([]), []);
});

// ---- The left roster: a card a ship ----

test("the roster's rows carry a small tag (a mate's tier, an anonymous elite's ELITE) and the kit as chips; a plain wingman and a freighter none", () => {
  const wing = [
    { id: 1, alive: true, callsign: 'KITE', dmg: dmg(), kit: kit('pulse', 'seeker', 'repair', 'rapid'), mate: { given: 'Anwen', family: 'Soll', tier: 'veteran' }, pilot: { tier: 'veteran' } },
    { id: 2, alive: true, callsign: 'FLINT', dmg: dmg(), kit: kit('rail', 'mines', 'overdrive', 'standard') },
    { id: 3, alive: true, callsign: 'WREN', dmg: dmg(), kit: null },
  ];
  const freighters = [{ id: 4, alive: true, dmg: dmg(), left: 12.2 }];
  const rows = rosterRows({ wing, freighters, beacon: null, station: null, mission: {} });
  assert.deepEqual(rows.map((r) => r.tag), ['VETERAN', 'ELITE', null, null]);
  assert.deepEqual(rows.map((r) => r.chips.length), [4, 4, 0, 0]);
  assert.equal(rows[0].callsign, 'KITE');
  assert.equal(rows[0].name, 'ANWEN SOLL', 'a mate’s full name, for the card’s title');
});

test('a card on the page: the name, its tag, the bars and the seconds left on one line, the kit as chips under it with their names to hover or read', () => {
  installDom();
  const box = document.createElement('div');
  const row = {
    id: 1, callsign: 'KITE', name: 'ANWEN SOLL', tag: 'VETERAN', hull: 0.5, shield: 0.5, left: '13 S',
    kit: 'VETERAN · PULSE BLASTERS · SEEKER MISSILE · FLARES ●● · RAPID SHIELD', chips: kitChips({ kit: kit('pulse', 'seeker', 'flares', 'rapid', 2) }),
  };
  const ui = rosterCard(box, row);
  const [card] = box.children;
  assert.ok(card.classList.contains('roster-card'));
  assert.equal(card.getAttribute('title'), 'KITE · ANWEN SOLL · VETERAN · PULSE BLASTERS · SEEKER MISSILE · FLARES ●● · RAPID SHIELD');
  assert.equal(card.getAttribute('aria-label'), card.getAttribute('title'));
  const find = (el, cls) => el.classList?.contains(cls) ? el : el.children.map((c) => find(c, cls)).find(Boolean);
  assert.equal(find(card, 'roster-name').textContent, 'KITE');
  assert.equal(find(card, 'roster-tag').textContent, 'VETERAN');
  const chips = find(card, 'roster-kit');
  assert.equal(chips.children.length, 4);
  assert.deepEqual(chips.children.map((c) => c.getAttribute('title')), ['PULSE BLASTERS', 'SEEKER MISSILE', 'FLARES', 'RAPID SHIELD']);
  assert.equal(chips.children[0].textContent, KIT_ABBR.pulse);
  assert.equal(chips.children[3].dataset.kind, 'shield');
  assert.ok(ui.hull && ui.shield && ui.left && ui.line === card, 'the parts drawn each frame');
  assert.equal(ui.pips.textContent, '●●', "the flares' throws, redrawn as they go");
  assert.doesNotMatch(card.textContent, /PULSE BLASTERS/, 'no long kit line in the card');

  const plain = document.createElement('div');
  rosterCard(plain, { id: 2, callsign: 'WREN', name: null, tag: null, hull: 1, shield: 1, left: null, kit: '', chips: [] });
  assert.equal(find(plain.children[0], 'roster-kit'), undefined, 'a plain wingman: one line');
  assert.equal(find(plain.children[0], 'roster-tag'), undefined);
  assert.equal(plain.children[0].getAttribute('title'), 'WREN');
});

// ---- The right roster: the enemy's elites and named pilots ----

const foe = (id, extra = {}) => ({ id, alive: true, role: 'strafer', side: 'hegemony', dmg: dmg(), kit: kit('scatter', 'seeker', 'repair'), ...extra });
const field = (enemies, extra = {}) => ({ enemies, player: { alive: true, side: 'compact', target: null }, boss: null, ...extra });

test("the right roster: the enemy's kitted and named ships alone, an ace and a veteran first, then a regular, then the elites in arrival order", () => {
  const sim = field([
    foe(1),
    { ...foe(2), kit: null }, // a plain ship
    foe(3, { pilot: { tier: 'regular', callsign: 'ANVIL', rival: false } }),
    foe(4, { alive: false }),
    foe(5, { ace: 'VEX', kit: kit('rail', 'swarm', 'overdrive', 'nova') }),
    foe(6, { friendly: true }), // on your side
    foe(7, { hidden: true }), // not shown yet
    foe(8, { pilot: { tier: 'veteran', callsign: 'KILN', rival: true } }),
  ]);
  const rows = foeRows(sim);
  assert.deepEqual(rows.map((r) => r.id), [5, 8, 3, 1]);
  assert.deepEqual(rows.map((r) => [r.tag, r.name]), [['ACE', 'VEX'], ['VETERAN', 'KILN ★'], ['REGULAR', 'ANVIL'], ['ELITE', 'STRAFER']]);
  assert.equal(rows[0].hull, 0.5);
  assert.equal(rows[0].shield, 0.5);
  assert.deepEqual(rows[0].chips.map((c) => c.id), ['rail', 'swarm', 'overdrive', 'nova']);
  assert.equal(rows[0].mark, SIDE_MARKS.hegemony, "in the enemy's side mark");
  assert.equal(foeRows({ ...sim, player: { ...sim.player, alive: false } }).length, 0, 'none once you are down');
});

test('the right roster holds FOE_ROSTER_MAX at most; your target is never the one left out, and is lit', () => {
  const many = Array.from({ length: FOE_ROSTER_MAX + 3 }, (_, i) => foe(i + 1));
  const sim = field(many);
  assert.deepEqual(foeRows(sim).map((r) => r.id), many.slice(0, FOE_ROSTER_MAX).map((e) => e.id));
  sim.player.target = many.at(-1);
  const rows = foeRows(sim);
  assert.equal(rows.length, FOE_ROSTER_MAX);
  assert.equal(rows.at(-1).id, many.at(-1).id);
  assert.deepEqual(rows.map((r) => r.targeted), [false, false, false, false, true]);
  sim.player.target = many[0];
  assert.deepEqual(foeRows(sim).map((r) => r.targeted), [true, false, false, false, false]);
});

test('a whole rival flight has its cards, past aces and elites out before it, and the order stays', () => {
  const flight = ['veteran', 'regular', 'regular', 'rookie', 'rookie'].map((tier, i) => foe(10 + i, { pilot: { tier, callsign: `P${i}`, rival: false } }));
  const ace = foe(2, { ace: 'VEX' }), sim = field([foe(1), ace, ...flight]);
  assert.deepEqual(foeRows(sim).map((r) => r.id), [10, 11, 12, 13, 14]);
  sim.player.target = ace;
  assert.deepEqual(foeRows(sim).map((r) => r.id), [10, 11, 12, 13, 2], 'your target still takes a place');
  const two = field([foe(1), ace, ...flight.slice(0, 2)]);
  assert.deepEqual(foeRows(two).map((r) => r.id), [2, 10, 11, 1], 'with room for all, the most dangerous first as before');
});

// ---- The page ----

test("the CSS: names outlined against bright backgrounds; the right roster under the score, the game's message over it", () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const words = css.match(/^\.hud-svg text \{([^}]*)\}/m)?.[1] ?? '';
  assert.match(words, /paint-order: stroke/, 'every word over the scene outlined');
  assert.match(words, /font: 700 11px/, 'and bold, at the smallest size there is');
  for (const [rule, px] of css.matchAll(/^\.hud-svg [^{]*\{[^}]*?(\d+)px var\(--font|^\.hud-svg [^{]*\{[^}]*font-size: (\d+)px/gm).map((m) => [m[0], Number(m[1] ?? m[2])])) assert.ok(px >= 11, `${px} px: ${rule}`);
  assert.doesNotMatch(css, /wing-kit/, 'no kit line over a wingman');
  const foes = css.match(/^\.foes \{([^}]*)\}/m)?.[1] ?? '';
  assert.match(foes, /position: absolute/);
  assert.match(foes, /right: 28px/);
  assert.match(foes, /top: \d+px/);
  assert.doesNotMatch(css, /\.foes \.roster-card:nth-child/, 'the cap is foeRows\' (foeCap), so the target is never cut by the CSS');
  assert.match(css.match(/^\.flight-card \{([^}]*)\}/m)?.[1] ?? '', /z-index: 1/, "the game's card over the rosters");
  assert.doesNotMatch(css, /^\.card \{/m, "`card` is the dock's and the bay's buttons': the centre's card never lends them its place");
  const hidden = css.split('\n').find((l) => l.startsWith('body:not([data-mode="playing"]) .hud-svg'));
  assert.match(hidden, /\.foes/, 'in flight only');
});

// ---- After the review ----

test('fewer enemy cards in a short window, and the target still among them', () => {
  assert.equal(foeCap(800), FOE_ROSTER_MAX);
  assert.equal(foeCap(561), FOE_ROSTER_MAX);
  assert.equal(foeCap(560), 3);
  assert.equal(foeCap(481), 3);
  assert.equal(foeCap(480), 2);
  assert.equal(foeCap(300), 2);
  const many = Array.from({ length: 6 }, (_, i) => foe(i + 1));
  const sim = field(many);
  sim.player.target = many.at(-1);
  for (const max of [2, 3]) {
    const rows = foeRows(sim, max);
    assert.equal(rows.length, max);
    assert.equal(rows.at(-1).id, many.at(-1).id, `the target kept at ${max}`);
  }
});

test('a squadron mate the Bloom has fused (their pilot gone, the mate kept) still has a card, tagged with their tier', () => {
  const w = { id: 1, alive: true, callsign: 'KITE', dmg: dmg(), kit: kit('pulse', 'seeker', 'repair', 'rapid'), mate: { given: 'Anwen', family: 'Soll', tier: 'regular' }, pilot: null, fusion: 'compact' };
  assert.equal(kitLine(w).split(' · ')[0], 'REGULAR');
  const [row] = rosterRows({ wing: [w], freighters: [], beacon: null, station: null, mission: {} });
  assert.equal(row.tag, 'REGULAR');
  assert.equal(row.lost, true);
});

test("a card is rebuilt when what it shows changes, not only its ship's id (a new sector's ids start again)", () => {
  const row = (extra) => ({ id: 1, callsign: 'KITE', name: null, tag: 'ELITE', chips: kitChips({ kit: kit('pulse', 'seeker', 'repair') }), mark: null, ...extra });
  const base = rosterLayout([row()]);
  assert.equal(rosterLayout([row()]), base);
  assert.notEqual(rosterLayout([row({ callsign: 'WREN' })]), base);
  assert.notEqual(rosterLayout([row({ tag: null })]), base);
  assert.notEqual(rosterLayout([row({ chips: kitChips({ kit: kit('rail', 'seeker', 'repair') }) })]), base);
  assert.notEqual(rosterLayout([row({ mark: SIDE_MARKS.bloom })]), base);
  assert.equal(rosterLayout([row({ hull: 0.2, shield: 0 })]), base, 'not for what it draws each frame');
});

test('a card is a named group for a screen reader', () => {
  installDom();
  const box = document.createElement('div');
  rosterCard(box, { id: 2, callsign: 'WREN', name: null, tag: null, hull: 1, shield: 1, left: null, kit: '', chips: [] });
  assert.equal(box.children[0].getAttribute('role'), 'group');
  assert.equal(box.children[0].getAttribute('aria-label'), 'WREN');
});
