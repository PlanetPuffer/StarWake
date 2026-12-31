# Plan: `bloom-both`, the Bloom's attack on Cairn above and below at once (PR 5)

Spec: `../specs/2026-12-29-bloom-attack-design.md` sections 3 to 5, 7, 9; the navies' in `src/sim/baseboth.js`.

1. **The record** (`src/sim/podsboth.js`, its own file). It is a navy's (`beginBoth`) with `both.pods` beside it: what its great
   ship is (hull, parts, seats, how many it owes, what it has woken, its next charge at the satellite, when it went or broke).
   A pod is one of `both.drops`, so what a base left alone does (`createGroundAlone`, `settleBoth`) is one rule for both:
   its squad is its soldiers, a third of `SQUAD` each so many to a pod.
2. **One clock for a pod.** The share of its lane it has behind it above is the share of its long fall it has behind it seen
   from below; through to the planet's air above is in reach below. So a pod crosses with you wherever it is.
3. **Below** (`basepods.js`, `packs.js`, `crescentabove.js`): `again`, `cross`, `kept`; the ship goes on from the record.
4. **Above** (`spacepods.js`, `crescent.js`, `basespace.js`): the ship stood again with what it had, seats empty that were;
   it leaves 60 s after its last pod; what gets through lands below in place of breaking a thing.
5. **Test first**: the record is plain; twenty crossings gain and lose nothing; a pod seated, lit, on its way, falling, drilling,
   opening, a pack marching, each comes back as it was; the ship broken above is gone below and its last pods still land.
6. **The look**: the ship broken seen from below as pieces, small and pale, that fall and fade; sheet of four.
7. Review, then the measurements beside a navy's, the orders, `simtrace`, `baseperf`, `gpuframe`.

Kept out: any figure of space alone or ground alone; `bloom-comes` (cards, words, pay, radar in a run).
