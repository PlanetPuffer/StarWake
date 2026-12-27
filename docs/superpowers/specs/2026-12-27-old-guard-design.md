# The old guard: his ship, what he carries, and when he comes

A design round for chapter 4 of the Starwake story (`2026-12-23-starwake-story-design.md`, `-words.md`). No game code yet. The sheet
and the film: `npm run round -- docs/mockups/old-guard/old-guard.js <out> [--film]`.

## What the owner said (27 December 2026)

On the relic, the old chart: "no need to show what sectors lie ahead. Find another". On what took its place, *once a run, when you are
badly hurt, he comes and fights beside you*:

> "Yeah that would work for chapter 4. Make sure it's a special ship design with a designated (locked in) kind of things he's carrying. It
> can be almost a redesigned wayfarer, like a named pilot system that we have or winged help, except it's a chance/automatic thing. When
> he comes he will say so in the comms, with 10-20 different lines?"

> "Make it different from the wayfarer, wayfarer is just what I said as a reference."

**Everything below is a proposal** until the owner has chosen.
## 1. His ship: three looks

He guarded the beacon road before there were two navies. So: the paint of the beacons and their tender, cream gone yellow, brass rims and
amber lights, mended with whatever plate there was; no navy's colours. About the size of your own fighter. Every look has the same
one great gun, a rack of mines on its back, a shield, and a lamp that stands up out of his back as he uses his ability. They
differ in how he carries the shield, and that is the ship's whole outline.

| | At first sight | Flying | Holding the post |
|---|---|---|---|
| **A. The Mantle** | A round iron hull under a cloak of armour | Two great plates, bent at the shoulder, hang down his sides like walls | They run forward on rails and stand round his head |
| **B. The Shieldwall** | A tall shield that flies | One kite shield as tall as he is long, split down its middle for the gun; he looks out over it. Its halves lie back like a bow | They swing open into a wall |
| **C. The Mended** | A gun on one arm, a shield on the other | His left side was shot away, and the living hull grew him a shield there out of the old plates | He brings it round before him |

Two states of each:

- **Half grown over**, as you duel him: his left side is under the living hull, broad plum folds with the Bloom's cold light in the seams.
- **Come in**, as he helps you: it has let go. A crooked weld is left where it closed him, with his lamp's own warm light in it.

**My pick: B.** It says guardian before you know who he is, from any side, and no other fighter stands tall. A is the heaviest and
the safest. C tells the most story and has the weakest outline until the shield comes round.

## 2. What he carries: locked in

The player cannot change, buy or level any of it, and it shows nowhere in Loadout but in the relic's one line. All of it is from "let nobody past".

| | What | What it does | Why him |
|---|---|---|---|
| Gun | The **rail driver**, one great one | Slow, very fast slugs that go through several ships in a line | A man on a post needs reach. He fires seldom and means it |
| Second | The **mine dropper**, 3 mines | Lies a mine behind him that wakes for the first enemy near it | Nobody follows |
| Ability, his own | **Hold the post**, 6 s, again after 14 | His lamp stands up and the shield comes round. Small enemies within 500 that were after you turn on him. Shots that meet the shield do him a quarter of their harm. His gun goes on firing | His orders, as a thing he does |

It is not the barrier module: it stops nothing that is flying at you, it changes who they shoot at. It is no boss's trick. He keeps
moving, between you and them; he never floats on the spot.

**In the duel** he has the same three. The shield only slows you: his sides and back take full harm, he opens it to turn, and
waiting it out works as well as flying round it. Any ship and any weapon can win. His gun's rails brighten for 0.6 s before each slug. His
lamp turns nobody there, as you are alone.

Starting numbers, for the build to measure: the hull and shield of an elite wingman once and a half over, a slug of 40 every 1.6 s (about a
wingman's fire), mines at level 3.

## 3. When he comes

The relic is **his lamp** ("The old guard's lamp": *Badly hurt, the old guard may come. Once a run.*). You get it with the chapter, and he comes only
with it fitted.

1. **By himself, never called.** No key and no button.
2. **The chance.** When your hull falls under a quarter: one in two. If not, the chance is there again once your hull has
   been back over a half and falls again. At most once a run. The draws come from the run's seed, so reloading does not change them.
3. **He comes.** He jumps in some 300 behind you after 2 s, says one line in the comms under his own name, and Holds the post at once: that is what draws fire off you.
4. **He fights 35 s**, no further than 400 from you, going for whoever is on you, then for what you aim at. Then a word, and he jumps.
5. **Driven off, never lost.** At no hull he smokes, says so and jumps early. He is back the next run.
6. He does not mend you, and dying in one blow gets you nobody: he is no second life.

| Where | What happens |
|---|---|
| A wing with you | He comes too, in no wing slot, taking no orders. A squadmate who comes for you (under a third) goes first; his chance waits until that mate's guard is over |
| On a planet | Yes, down from the sky. Not while you land, take off or are inside a wreck |
| A squadron duel, or one on one | No: that is yours alone. The chance is not spent |
| At a boss | Yes. Its shots go for him by the rule they have for squadmates. The shield never stops a boss's great blow, and his lamp does not turn a boss, only its escorts |
| Defending Cairn | Yes, once an attack. He guards you, not the buildings |
| Chapter 4 again | No: you are fighting him |
| Chapter 5 | He comes the first time you fall under a quarter, with no chance about it, relic fitted or not, and stays 60 s. It is her ship |

**Fair.** The difficulty bands fly without him, as with every relic, and none is changed for him. The other relics touch no number of a
fight; this one does, so the build must measure him: `clears` and `bossfights` with him coming every time the chance is there. Limits to
hold: whole runs won up by no more than 5 in 100; no boss killed more than 10% sooner; he makes under a fifth of a sector's kills. If one breaks,
his gun gets weaker, not the enemies stronger. A passive player far off must not win by him, which 35 s sees to.

## 4. His name

- **Amos Hale**, my pick: short, plain, of an older time.
- **Edmund Holt**
- **Tobias Reeve** (a reeve was a man set to keep watch over a place)

None is in the game's names for pilots, aces or wingmen, or in the story. Until he comes in he is "The old guard", in the duel and in the log; after, the
comms show his name.

## 5. His lines

In the comms, never in the middle of the screen. One is drawn at random, and none comes back until all have been said.

**Arriving**

1. "Coming in. Stay on your line, I'll find you."
2. "My orders were let nobody past. I'll use them here."
3. "You came out for me once. I'm returning it."
4. "You didn't call. I came anyway."
5. "My watch now. Catch your breath."
6. "You there. Leave that pilot alone and look at me."
7. "I couldn't stop you. I can stop these."
8. "I can't stay long. Make use of me."
9. "She's an old ship. She still holds."
10. "No relief ever came for me. Here's yours."
11. "One gun. One shield. It's enough."
12. "Long gun's ready. Keep them in front of me."
13. "Mines going down behind you. They won't follow."
14. "Too many on you. I'll take my share."
15. "I heard guns. I don't sit through that."
16. "Hull's bad. I've seen worse come home."
17. "Sorry I'm late. Long way from the post."
18. "Get behind me, pilot. This is what the shield is for."

**Fighting beside you** (one, or none)

1. "Still here. Still holding."
2. "Shoot what you like. I'll watch your back."
3. "That one won't trouble you again." (after a kill)
4. "That one hit the shield. No harm done." (after a hit on it)

**Leaving**

1. "That's quiet enough. I'll be at my post."
2. "You can manage from here."
3. "Get that hull seen to. That's an order."
4. "Gun's dry. You're still here. Good."

**Driven off**

1. "I'm hit badly. I have to fall back."
2. "I can't hold this one. Sorry, pilot."

## Open, for the owner

1. Which look? (B is my pick.) A mix can be drawn, such as B's shield with C's living hull in it.
2. Which name?
3. One in two, once a run: is that rare enough to be special and common enough to be seen? A run with two bad moments sees him three times in four.
4. Chapter 5: sure to come, relic or not?

## Not done

Rough models: no turning, braking or hurt looks, no shield light, no sound. Nothing has been flown, so every number is a guess to be measured. The finished ship is drawn
once a look is chosen; the words and design files of the story are changed with the build.
