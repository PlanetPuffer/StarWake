# Communion

A rough film of one moment in the last duel: `npm run round -- docs/mockups/starwake-duel/communion.js <out> --film` (50 s, no sound: the tool gives none).
Nothing of it is in the game.

*(Owner, 27 December 2026)* "For the starwake fight, maybe add something that is considered 精神污染 level. Tie in with bloom. What do you think? Something otherworldly."

*(Owner, of the idea as told to them)* "Show me a video of communion."

**The owner's:** something otherworldly, of that dread, tied to the Bloom, in the fight with the Starwake. **Everything below is a proposal**, and every number a first value.

## What it is

Once, midway through "the end of the road", the black round you turns out never to have been sky. You have been inside the Bloom all along, and what you took for stars are the glints in its closed eyes.
It is not an attack. The ship in the story held its people warm and never stopped looking for them; this is it holding you. It should feel slow, vast, tender and wrong.

It is made from the story's own words: "It has learned to talk. It only has our words, so it uses those. This morning it asked me if I was warm." "He says it was like being held." "I have kept a place for everybody. You can come in now."

## Second by second

The film slows the turn so that it can be seen. In the fight it would be about 15 s before the first hit is possible, and as long after as you need.

| In the fight | In the film | What happens |
|---|---|---|
| Before, any time in the last place | 0 to 4 | **Two hints.** One star shuts slowly and opens again. A wingman says "Right beside you." in the comms, and the radar shows nobody |
| 0 to 3 | 4 to 7 | The Starwake stops firing, lets its engines go out, and drifts back. The stars go out of step: each wanders a little by itself. A third of them blink |
| 3 to 9 | 7 to 13 | The dark behind them comes up, very slowly, as folds: great arches that begin before you and go up and over you. Each star is now the wet line of a closed lid. They open in a wave, from low in front, up and over. Each looks elsewhere first, and then, a little late, at you |
| 9 to 13 | 16 to 22 | The one great place with no star in it opens too, as wide as a moon close by. Its heart of gold is not one light but thousands of small ones: everybody it took in |
| 11 to 15 | 22 to 28 | Your display takes up its words: HULL 71 becomes WARM 71, SHIELD becomes HELD, BOOST becomes KEPT, the enemy's name becomes your own ship's, the goal reads HOME. Friendly dots fill the radar, with names. "It is like being held." "ARE YOU WARM?" Your engine's light warms, and swells and sinks with its breath, 6 s |
| 11 to 25 | 28 to 31 | Its plates come in over your wings from the tips, and at last over the glass; here and there a small warm light comes on among them, like the windows in the wall |
| 13 on | 31 to 36 | Dozens of the Starwake stand round you, all drifting one slow way, to the greatest eye. One leaves a wake |
| Each hit | 36 to 46 | A strip of it all tears away, its last strands stretching and snapping, the true dark and true stars behind. What stood in that strip is gone with it. The words, the dots and the plates go back a third at a time |
| After | 46 to 50 | The duel, as it was. Much later, once, one star blinks |

**Its own idea, beside what was asked for:** the greatest eye is the one place with no star, and its heart is made of the same small lights as the windows deep in the wall. The nearer you look, the less it is an eye and the more it is a crowd.

## The way out

- **Hit the real one three times.** It is told from the others by its wake and by no mark, colour or name: the same ship. (In the film it also flies faster, across them.) Shots go through the others and do nothing; nobody is punished for a wrong guess.
- After each hit it moves off behind the others, and its wake goes with it. The wake never fades here, so it also shows where it has been: follow it to its bright end.
- Any gun counts as one hit, a missile too. Missiles lock on nothing while it lasts, as in any wake.
- **It cannot be lost by waiting.** Untouched, it lets go by itself after 40 s; but the Starwake mends 1% a second for as long as it holds you, so sitting it out costs you.
- It fires seldom while it holds you: one slow pass every 6 s, by the real one alone, so that the shots too tell you which it is.

**Never:** controls turned round, a false figure, fast flashing, going dark (that is the Ghost's), a jump at the face, blood, faces, wounds. Nothing of the vision flashes above twice a second (your own guns still do, faintly: at most 2% of full brightness a shot in the film; their flash at the muzzle is left out of it), nothing jumps in brightness over the whole screen, the view never swirls.

## Cost to draw

The frame's budget is 12 ms on High (`npm run gpuframe`), and none of this is measured yet. What it would be made of:

| Part | How | In place of |
|---|---|---|
| The wall | One sky shader. The film's works out its folds three times a pixel from live noise and is far too dear: bake the folds' height and slant into one cube map while the last place loads, and leave the breath, the windows, the light and the tears to the shader | The stars and the sky, which it covers whole: it is drawn instead of them, not over them |
| The eyes | One draw of instances, some 3,600 in the film; 1,500 would do. One small shader on a flat square each, its opening and its gaze four numbers | The stars, at the same places. In the last place the stars would be these from the start, so nothing is swapped in sight |
| The plates | One draw of instances laid on your ship when the place loads (a few hundred), growing by their size alone. Every ship you can fly needs its own places, found by casting down on it, as the film does | Nothing: added |
| The many | The Starwake's far model, some 30, instanced and without guns that move. The film's thirty whole ships would not hold | The arena is empty then of everything else |
| The tears | The wall, the eyes and the many share one short test of where it is torn | Nothing: a few sums a pixel |
| The display | Other words in the same places | Nothing |

All of it is made ready as the last place loads, so that the turn does not stutter.
Work: about as much as one great attack with a place of its own. The wall and the eyes first, on their own, and measured; the rest only if they hold.

## Toned down

One switch in the settings, "Strange sights: full, less". With **less**: the wall comes up as dark folds and small warm lights with no eyes in it, and the stars stay stars; no plates on your ship; the display keeps its own words, and only the comms speak. The many, the wake, the three hits and the tears stay, so the fight is the same and as hard.
The first time the last place is reached with it on full, a line in the comms' place says where the switch is.

## What can go wrong

- **It can be silly.** Eyes in the sky are an old picture. What keeps it from that: slowness, no sound of alarm, no mouths or lashes or whites, one great eye and not five, few words, and none that threaten.
- **The turn could be missed** by somebody looking at the Starwake: so it stops firing first, and drifts back out of the way.
- **Fear of eyes and of crowds of small holes** is common: hence the switch.
- **The words are needed later.** "Are you warm?" is also its last pass, and "You can come in now." its ending. Said here first they might wear out. A choice: here only the names speak, and it asks its question once, at the end.
- **The changed labels could be read as false figures.** Colours, places and numbers stay as they were; only the words turn.
- **The real one may be hard to find** for anybody who sees gold badly: the wake is also the only long line in the picture. To test, from five starts, how long it takes: over 8 s for the first hit is too long.
- **It stops the fight's drive** once, for some 15 s. That is meant; twice would be tiresome, and somebody who loses and starts the boss again sees it again. From the second time on the turn takes 6 s.
- **Sound** will carry half of it: a held low breath, the comms' voices, and all gun sounds dull until the first tear. The film has none.
