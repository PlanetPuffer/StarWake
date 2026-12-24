# Arrows, labels and warnings: step 2 of the HUD redesign

Spec: `../specs/2026-12-23-hud-redesign-design.md`, build plan item 2. Full tier. Test first.

1. `src/ui/panels.js`: the panels' boxes, measured in a `ResizeObserver` (after the browser's own layout, so nothing is
   laid out for it) when one of them, or the window, changes size; and, pure, an arrow's way in off them and a label's
   way over or under them (`tests/hudpanels.test.js`).
2. `src/ui/hud.js`: every edge arrow and label goes by those boxes; `markKeepOuts`, `columnReach`, `aboveDeck` and the
   deck's own measuring go.
3. Warnings: one row of small panels under the sight, `LOCK` outlined, what is in flight filled red; only a missile's
   last second blinks, and nothing does with reduced motion.
4. Marks' words at 11 px at least, all outlined, by one rule; job and docking words join the names' declutter.
5. The comms stand over the deck's line in windows where the fullest deck would reach them.
6. `tests/hudpanelslayout.test.js`: a real fleet battle's HUD in Chrome, at every size: no arrow or label on a panel.
7. Pictures (`npm run shot -- hud-warnings`) before and after, one review.
