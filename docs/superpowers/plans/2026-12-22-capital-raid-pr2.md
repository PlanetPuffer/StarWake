# Capital raid PR 2: the goal line, marks, cards and the scramble

Spec: `../specs/2026-12-21-capital-raid-design.md` §3, §5, §7.

1. `sim/capitalraid.js` (pure): the four alarms' groups, the launch numbers, which bay is in view, the marks and steps.
2. `sim/world.js`: the raid's fleet takes a queue of alarm groups launched one at a time (`stepScramble`), in place of
   its escort and complement; `hurt` rings the alarms; `capitalPartDown` says a shield down and a section dark.
3. `ui/hud.js`: the goal line in the phase line's place with its steps under it; amber marks and arrows laid out clear
   of the goal line and the card; red brackets on fighters just launched. `ui/messages.js`: the cards.
4. `render/scramble.js`: the bay's flare and the fighters' trails. `audio.js`: the siren.
5. The model (`tests/curvekit.js` raidWaves): one wave an alarm; the intervals retuned to hold every limit.
6. Tests first: the scramble, the marks and words, the layout in Chrome at three sizes. Shots of both ships.
