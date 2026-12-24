# The capital tab, PR 3: a tougher ship

Row 3 of §10 in `../specs/2026-12-23-capital-tab-design.md`, changed by the owner on 2026-12-24: the engines no longer make
the ship come more often; what is bought is its defences. Tier: full.

1. `src/sim/capitalstate.js`: the defences are sold two levels; `TOUGHER`, the one number for the share of hit points added;
   the parts a battle leaves whole with the engines improved twice; the odds by level go.
2. The sim: a part's hit points as `capitalPerks` has them (one line of `world.js`), and what a repair brings back
   (`battlerepairs.js`), whose terms on the battle go, as nothing else set them.
3. **Measured before anything is drawn:** a tenth, a fifth and three tenths more, fully improved: average, weak and nobody
   flying, both navies, without orders and with everything bought. Then `TOUGHER` is set. Stop and report what does not fit.
4. The tab's words, bars on all four parts.
5. `src/render/capitallook.js`: racks of spare plates, then a barrel more on every main gun, turning with it; armour over the
   engines and bays in place of the extra engines, whose own drawing goes.
6. Shots of the tab, and of each ship before and after, near and far.

Tests first: `capitalstate`, `capitalhurt`, `battlerepairs`, `capitalrun`, `capitalmodel`, `dockdom`, `capitaltablayout`,
`battleorders`, `battlemends`, `warpace`, `curve`, `capitallook`, `capitalpicture`.
