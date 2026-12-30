// An attack on Cairn fought above and below at once, as a run comes to it: its card at the warp, the build map with where you begin, the fight begun above, a dropship shot down there, and the dive to the ground.
// For a change to the card, to that choice, or to how such a fight begins. The fight itself: cairn-both.mjs.
import { f, fight, sector, sim, sw, taken, v } from '../kit.js';
import { away, hand, work } from './base-store.mjs';
import { SCENES as BOTH } from './cairn-both.mjs';
import { before, at, on } from './cairn-space.mjs';

const gun = (id, level = 1) => ({ id, level }), $ = (q) => document.querySelector(q), CARD = '.route-dest[data-base]', begins = (at) => `.bm-first [data-do*="${at}"]`;
const HALF = () => ({
  last: 'raid', walls: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 1 + (n % 2) }])),
  lots: { l1: gun('homes', 2), l3: gun('hangar', 2), l4: gun('radar', 2), l5: gun('power') },
  spots: { i1: gun('generator'), i2: gun('mortar', 2), i5: gun('battery', 2), w2: gun('fieldgun'), w4: gun('beamtower'), w7: gun('fieldgun'), o1: gun('popup'), s1: gun('flak', 2), s3: gun('flak') },
  ships: [['nightjar', 2], ['gunship', 2], ['interceptor', 1]].map(([ship, level], look) => ({ ship, level, look })),
});
/** At the warp, an attack in both places on offer: the first sector that has one. */
function warp() {
  if (sw.mode === 'docked') $('.bm').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); // (off the build map of the scene before)
  for (let n = 8; n < 40; n++) {
    sector(n, { warped: false, base: { ...sw.run.base, ...HALF() } });
    sw.progress.credits = 3100;
    if (!sw.anger(sw.run.side === 'hegemony' ? 'compact' : 'hegemony') || !sw.warpToRoute()) throw new Error('no attack');
    if ($(CARD).getAttribute('aria-label').includes('ABOVE AND BELOW')) { for (let i = 0; i < 130; i++) sw.advance(1 / 60); for (const a of document.getAnimations()) if (a.effect.getTiming().iterations !== Infinity) a.finish(); return; } // (the cards fade in by the page's own clock)
  }
  throw new Error('none in both places');
}
/** …and through its build map into it, begun above. */
function above() {
  warp();
  $(CARD).click();
  $(begins('space')).click();
  $('.bm-do.leave').click();
  sw.settleJump();
  if (sw.mode === 'paused') $('#btn-resume').click(); // (no mouse is held here)
  taken();
  away();
}
let foe = null;
const crossing = () => fight.landings.filter((k) => k.phase === 'crosses' && k.ship.alive);

export const SCENES = {
  card: {
    words: 'One attack on Cairn, above and below', seconds: 7, hud: 'comms', place: { left: '945px', right: '20px', bottom: '130px' },
    set: () => { warp(); hand([[3, 'click', '.route-dest[data-base]']]); $(CARD).focus(); }, fly: (u) => { if (u < 0.4) work(7, u); }, eye: () => v(0, 0, 0), at: () => v(0, 0, -1),
  },
  choice: {
    words: 'You choose where you begin', seconds: 6, hud: 'comms', place: { right: '340px' },
    set: () => { warp(); $(CARD).click(); hand([[2.4, 'click', begins('space')], [7, 'click', '.bm-do.leave']]); }, fly: (u) => work(6, u), eye: () => v(0, 0, 0), at: () => v(0, 0, -1),
  },
  begun: { words: 'Above: their dropships are on the way down', seconds: 6, seat: true, set: () => { above(); on(() => sim.time > 0.6); }, fly: () => { f.throttle = 0.3; } },
  drop: {
    words: 'What you shoot down here never lands', seconds: 7, seat: true,
    set: () => { above(); on(() => crossing()[0]?.gone > 420); foe = crossing()[0].ship; before(foe, 430, 50); },
    fly: (u) => { if (u > 0.35 && foe.alive) Object.assign(foe.dmg, { shield: 0, hull: Math.min(foe.dmg.hull, 1) }); at(foe); if (!foe.alive) sw.input.fire = false; },
  },
  dive: { ...BOTH.dive, words: 'Dive at Cairn for the ones that got by' },
};
