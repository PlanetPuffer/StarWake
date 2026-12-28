// What is said in the standoff (standoff.js), as the owner approved it (docs/superpowers/specs/2026-12-27-standoff-design.md,
// "Words"). `{ who: 'compact' | 'hegemony' | 'rogue' | 'ship' (the officer of the ship it is about), says }`.
const line = (who, says) => Object.freeze({ who, says });
export const WHO = Object.freeze({ compact: 'Compact officer', hegemony: 'Hegemony officer', rogue: 'Rogue' });
const CAME = 'We came to talk. Our guns go down when theirs do.';
export const LINES = Object.freeze({
  arrive: Object.freeze([line('compact', CAME), line('hegemony', CAME)]),
  bloom: Object.freeze([line('hegemony', 'A Bloom pilot. I trust you more than I trust them.')]), // to a pilot of the Bloom, besides
  strike: Object.freeze([line('rogue', 'One good hit and they do the rest.')]),
  hit: Object.freeze([line('ship', 'We are hit! Was that them?')]),
  kill: Object.freeze([line('hegemony', 'That was no Compact ship. Keep them off us, pilot.')]),
  half: Object.freeze([line('ship', 'One more and we answer it.')]),
  most: Object.freeze([line('ship', 'Guns ready. I will not lose this ship to a trick.')]),
  won: Object.freeze([line('compact', 'Lower the guns. All of them.'), line('hegemony', 'Ours too. Nobody fired. Write that down.')]),
  lost: Object.freeze([line('compact', 'They fired! They fired first!'), line('hegemony', 'They fired! They fired first!')]),
});
