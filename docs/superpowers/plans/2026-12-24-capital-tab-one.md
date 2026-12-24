# The capital tab, PR 1: damage that stays, and the tab

Row 1 of §10 in `../specs/2026-12-23-capital-tab-design.md` (approved; layout A). Tier: full. Improvements, Defences'
two and the other side are PRs 2 to 4: nothing here promises them.

1. `src/sim/capitalstate.js` (new, pure): the four parts, which part of the ship a capital's working part is, what a
   battle broke (`brokenBy`), what a sector broke (`homeAfter`), the crews' one part a run (`mended`), prices and
   `fixPart`, `capitalPerks` (orders, odds, service, hulls), and the merge of a saved record.
2. `progress.js`: `capitals`, by side; nothing in it is a whole ship, so an old save plays as it did. Reset empties it.
3. `run.js`: the run holds its ship's state (`home`); `advanceRun`, `endRun` and the route's cards read what the sector
   just flown did; lost, no card brings it and no battle is offered. The summary says what is broken.
4. The sim gets numbers (`sector.yours`): the hulls of a battle's parts, the orders a sector, the service factor. It
   keeps what a battle left as it is decided (`battleLeft`).
5. The dock: a tab after Loadout, closed in a run; `src/ui/capital.js` and `src/render/capitalview.js`, the game's own
   ship with its own fires. The run-over line opens it.
6. Shots of the tab and the line; the battle bands at the floor.

Tests first: `capitalstate`, `capitalrun` (run, cards, end), `progress`, `bayorders`, `landing`, `battlemodel`, `dock`,
`dockdom`, `capitaltablayout`, `summarymodel`.
