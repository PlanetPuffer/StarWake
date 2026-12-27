# Cairn's store, first PR: rules, save, the ships' line, mended guns

Spec: `docs/superpowers/specs/2026-12-25-home-planet-design.md`, 12a. Each step: its test failing first, then the code.

1. `sim/base.js`: `store` in the save and its keys; `onDuty`, `standingOf`, `berthsOf`; one limit rule (`over(before, after)`) for `buy`, `move`
   and `fix`; `buy` into the store or onto a taken spot, `move` to and from the store, `line`, selling out of the store; the yard's mark follows its
   thing by what it is, not by counting places; `mergeBase`.
2. `sim/baseattack.js`, `sim/baseships.js`, `render/base/parked.js`: what stands and who is on duty alone; berths by the place on duty.
3. Guns, a commit of their own: rocket carrier `straight`, field gun over the rise, pads shut to what drives; every gun from every spot.
4. Today's screen: the store as the panel with nothing picked, `In store` and `For sale` for a spot, `Take down`, `Sell`, the ships in three parts.
5. `basefight.mjs --all <gun>`, the measures on GitHub, flak's worth if it still does as well as the mix.
