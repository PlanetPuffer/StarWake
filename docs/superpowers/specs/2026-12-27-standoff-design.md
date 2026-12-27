# Chapter 3: the standoff

**Everything here is a proposal**, but for the owner's words. *(Owner, 27 December 2026, of the couriers: "I don't like chapter 3
at all not gonna lie. Can't imagine how it will be designed.")* It takes the place of "The split"'s sector in
`2026-12-23-starwake-story-design.md` and of the two couriers in `2026-12-23-starwake-story-words.md`. Nothing of it is built.
Pictures: `npm run film -- standoff <out>` (40 s) and `node docs/mockups/standoff/sheet.mjs <out.jpg>`, of the game's own Meridian and
Bastion. Put on for them: where the ships lie, the heat in the guns, the rogues' flight.

Two capital ships, one of each navy, lie nose to nose with their guns on each other, about to make peace. Rogues who live off the
war strike at both, so that each blames the other. Neither ship dares move. You fly in the gap and shoot the rogues down. Each hit
makes a ship angrier, and its guns glow hotter. If one loses its temper, both fire, with you in the middle, and it is lost. Hold for
two and a half minutes and both lower their guns and turn away.

## Minute by minute
| Time | What happens |
|---|---|
| Before | The warp ends 500 off the gap, side on: a ship at each edge of the view, a world between them. 12 quiet seconds, as a defend gives |
| 0:00 | **First strike**, on the ship nearer the way they come from: 4 darts. It teaches the rule: a hit, and that ship's guns redden |
| 0:35 | **Second strike**, on the other ship: 1 gunboat, 3 darts. Two of the darts come for you and your squad |
| 1:10 | **Both at once**, from two sides: a gunboat and 2 darts at each. You choose which to meet; the calmer ship can take more |
| 1:50 | **The last strike**: a frigate for the angrier ship, 2 gunboats for the other, darts at you |
| 2:30 | **Won.** Rogues left alive flee. The guns cool and lower, both ships turn away and burn off, and the gate opens |

A strike never waits for the last to be killed, so letting them live piles them up. The counts are a start, to be set by the harness to
win about as often as the living hull does.

## Anger, with no meter
- Each ship has an anger from 0 to 1. It rises with each rogue hit by the damage it does, and falls slowly once it has not been
  hit for some seconds, so a bad start can be mended.
- **You see it in the guns.** Cold metal, dull red, orange, then white at the muzzles with a slow beat. They are on top and below, so
  one or more shows from anywhere in the gap.
- **You hear it in the comms**, at a half and at three quarters. A ship close to firing and out of sight also has its marker at the
  screen's edge turn orange. Nothing goes in the middle but one line at the very end ("BASTION ABOUT TO FIRE"), truly deadly.
- **Your own shots never anger a ship.** Any weapon can be used in the gap, area weapons too.
- **Losing.** At 1 it does not fire at once: the lanes of its broadside light for two seconds, as in a fleet battle, so you can get out of them.
  Then the other answers. The fight is lost but your run goes on; the chapter's card comes again later.

## What the rogues bring
Ships the game has, no new weapon, no turrets: darts scratch, gunboats hurt, the frigate must not be left alone. Of each strike about two thirds go for the ships and a third for whoever is near them or hurting them: you or a
squadmate. Sitting far off loses, as nobody then stops the strikes.

## Your squad
Up to three mates split between the two ships by themselves and take what strikes there; the usual orders still send them all to
one ship. Flying alone, the strikes are smaller, as in a defend. The two ships' own small guns hold their fire: a shot from either
could start it. That is why it falls to you.

## Whoever you fly for
Every pilot plays the same fight: both ships hold fire on you, the rogues are nobody's, and no standing is lost with either navy.
Fly for a navy and its officer speaks first; fly for nobody and both ask you together; fly for the Bloom and one line changes: they
would sooner trust you than each other. No Bloom ships come.

## Any ship, any weapon
Strikes come in from 650 to 800 out, so a fast ship meets them early and a slow one waits by a hull. The gap is 420 wide, which every
weapon reaches across. A heavy ship can stand in the way: hits it takes anger nobody. The comms say which ship a strike is for as it
comes in, so a slow pilot is not caught at the wrong end.

## Words
The four recordings, the page and the log's line stay exactly as they are: the first shot, and nobody saying who fired it, is now
what the sector is about. **Out:** the memory core, the crew list cut in two, the couriers and both officers' "Those names are
ours". (The crew list that the last watch reads to the ship, in chapters 4 and 5, stays.) **In:**

*Two great ships have met to make peace. Neither has lowered its guns, and somebody would rather they never did.*

| When | Who | Line |
|---|---|---|
| You arrive | Each officer, in the same words | "We came to talk. Our guns go down when theirs do." |
| First strike | A rogue | "One good hit and they do the rest." |
| | A Compact officer | "We are hit! Was that them?" |
| You kill the first | A Hegemony officer | "That was no Compact ship. Keep them off us, pilot." |
| Half angry; three quarters | That ship's officer | "One more and we answer it." "Guns ready. I will not lose this ship to a trick." |
| You fly for the Bloom | A Hegemony officer | "A Bloom pilot. I trust you more than I trust them." |
| Won | A Compact officer, then a Hegemony one | "Lower the guns. All of them." "Ours too. Nobody fired. Write that down." |
| Lost (year 252 over again) | Both | "They fired! They fired first!" |

## What it costs
- **To draw** on High (1728x1000, ratio 2, best of 8 and the median, the machine busy with other builds): from the gap **8.0 ms (8.4)**,
  7.0 (7.7) without the two ships; with rogues 7.7 (8.6); both firing 7.1 (8.1). The ships add about 1 ms and 12 to 14 draws. Today's
  fleet battles read 9.7 (11.8) and 10.7 (11.2) just after. The limit is 12. The sim's own time was not measured.
- **To build:** medium, about 700 lines: the defend's clock and strikes with two things to guard, the capitals held still and
  silent, the heat (one number a ship in the hull's own shader), the broadside let go at the end, the guns lowered, the card, the
  lines. No new model. The two old wrecks and the second courier fall away.

## Open, for the owner
1. **Is this the chapter?** It was offered and not yet clearly approved.
2. **If it is lost:** the card comes again later (my pick), or the run ends there.
3. **Its relic** stays the shipwright's tag (once a run, change ship on the route screen), unless you want one that fits better.

## Doubts
- To a ship dead ahead, four of the Meridian's six great guns turn (and can fire), and eight of the Bastion's nine (six can fire). It reads well.
- Broadsides are laid flank to flank today; nose to nose was only tried in pictures. How fast anger rises is the whole fight, and wants
  many flown fights before it is set.
