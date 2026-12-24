# The capital tab, PR 2: improvements

Row 2 of §10 in `../specs/2026-12-23-capital-tab-design.md` (approved; layout A). Tier: full. Bays, Engines and Decks,
both levels of each. Defences are sold none until PR 3; the other side's and the Bloom's are PR 4.

1. `src/sim/capitalstate.js`: the prices, the levels each part is sold, `nextLevel` and `improveCapital`, the levels in
   the saved record, and what they change in `capitalPerks` (odds, orders, flat order prices, quick crews, the ward,
   service, what shows). A broken part's sleep.
2. `progress.js`: `warsWon` by side, counted in `run.js` `endRun`; a save from before has those its history holds. A
   reset takes the improvements and leaves the wars won.
3. The sim: the ceiling on orders and their price, crews that are always quick, and a mate the ward takes in.
4. **Measured before anything is drawn:** a whole ship beside a fully improved one in fleet battles (nobody, average,
   weak and strong flying, everything bought too, both navies), what it does to the curve, and the war's pace. Stop and
   report if one cannot fit.
5. The tab: two bars a part, `Improve 5,000`, the line under the ship.
6. `src/render/capitallook.js`: each improvement as pieces of the ship's own meshes, no draw more, nothing solid, dark
   while its part is broken; the same on the tab's ship and in flight.
7. Shots of the tab and of the ship in flight beside a plain one.

Tests first: `capitalstate`, `capitalrun`, `bayorders`, `landing`, `rescue`, `battleorders`, `warpace`, `capitalmodel`,
`dockdom`, `capitaltablayout`, `capitallook`, `capitalpicture`.
