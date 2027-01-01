// The piece in layers, for music that follows the fight. Render the instruments once (render.mjs), then one group alone:
//   node docs/mockups/musicscale/mix.mjs <stems> <out.wav> [stems that go before] --only strings,brass
// Such a file has its share of the hall but not the last stage (glue, tape, limiter, loudness), so the groups of one
// score add up to the whole: the last stage belongs after the sum, in the game a compressor and a limiter.
export const GROUPS = {
  low: ['drone', 'floor', 'organ', 'tick', 'air'], pulse: ['pulse', 'basses'], strings: ['cellos', 'violas', 'violins'],
  brass: ['trombones', 'tubas'], tune: ['horns', 'farHorn', 'choir'], drums: ['drums', 'metal'],
};
// What can drop out with the piece still whole. The harmony is always in `low` (organ) and doubled by `strings` and by
// `brass`, so either of those may go, not all three. The tune needs the harmony under it, and is never alone with the
// drums. `pulse` keeps the time when the drums are out. Change on a bar: up with a fill on the drums, down over two bars.
// A game loop is the 32 beats from the turn (AT.turn, 29.7 s) to the silence: every group plays there. The quiet and
// the pulse before it have no organ, brass or tune of their own, so they are beginnings, not levels to loop.
export const LEVELS = {
  quiet: ['low'], tension: ['low', 'pulse', 'strings'], fight: ['low', 'pulse', 'strings', 'brass', 'drums'], allOut: Object.keys(GROUPS),
  // the hull nearly gone: thinner and darker, not louder: `low` and `pulse` through a low pass, and a heartbeat (not written yet)
  failing: ['low', 'pulse'],
};
