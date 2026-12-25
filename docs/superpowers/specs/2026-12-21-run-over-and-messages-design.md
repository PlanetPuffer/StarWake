# The run-over screen, and quieter messages in flight

Designed 2026-12-21 from the owner's requests of that day. Builds on `2026-12-06-dock-redesign-design.md` (the look) and
`2026-12-07-squad-voices-design.md` (the pilots' chat). **Approved by the owner on 2026-12-21** with the recommended answers (layout A). Marks: *(Owner)* decided by the
owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this spec settles.

Mock-up: `docs/mockups/run-over/run-over.html` (open it in a browser: the strip at the top picks the direction, the run
and the backdrop). Pictures beside it; the flight ones are the real game with the new look drawn over it.

## Intent *(Owner)*

- "run over screen looks very mediocre, it needs to look epic, I like the top run over text, but other things below is
  kind of bad, things are hard to read and very congested, looks very nerdy with the info as well."
- "the information that pops up during waves at the centre of the screen, it's very annoying and sometimes the texts are
  so much that we can't see it properly. Can we move some of it to where the chat is [...]? Is that a good home? We can
  still keep the shorter stuff on the centre text, such as which type of run this is, Wave, etc."

Two builds. What the pilots say, enemy pilots included, is another spec (`2026-12-21-radio-voices-design.md`); this one
owns how it is shown. Nothing here changes what a run earns.

# Part 1: the run-over screen

## 1.1 What it is today

One table (`screens.js` `summaryRows`) of 8 to 20 or more rows, all of one weight. The longest row (the squadron's)
stretches it to the window, so a label and its value stand a planet apart. Labels are 2.2:1 on black, the "From" rows
1.5:1; readable text needs 4.5:1. The war's sums are on the face of it, and the front map is the biggest thing after the
title. Nothing scrolls, so a long run on a short window can push Continue off the screen.

## 1.2 The two directions

**A, the cinematic column:** the words down the middle, the scene open at both sides, the score enormous. **B, the
debrief:** one framed board as the dock's: the result at the left, what it brought at the right.

*(Proposal)* **Build A.** B is easy to read and still a table in a box. A is a moment: the score is what you see first
from across the room, with your ship and the planet still there. A fits everything without scrolling at 1280x720,
1600x900 and 1000x742 (the owner's window); at 390 wide the longest run scrolls, Continue staying put.

## 1.3 What it shows, top to bottom *(Proposal)*

1. **RUN OVER**, as it is *(Owner)*. It shrinks only on a window under about 770 tall.
2. **The wake:** a line with a mark for each sector you passed, brightening to the last, ringed in red. Past 18 sectors
   the marks are smaller; past 40 it shows 40. Under it, "You reached **sector 14**".
3. **The hero line**, the first of these that is true:
   - the run ended the war: WAR WON (gold) or WAR LOST (red), "Varga Shoals is yours after 17 runs. Next front: Cinder
     Reach.", and the score in a line under it (and no front bar below: the front is gone);
   - a new best: NEW BEST over the score in gold, "**26,817** more than your last best";
   - a score: the score, "Your best is 57,393";
   - no score: the sector, SECTOR 1, "Your best score is 57,393" (and no "You reached" line, which would say it twice).
4. **Kills and credits** beside it. A zero is left out, never shown. Credits in gold, below zero in red.
5. **One line from a named pilot,** in quotes, with the mark of their side and their callsign: the rival who downed you,
   or a mate. Its words come from the chat spec's build; with none, the line is absent.
6. **What it brought,** at most three: your rank if it gained ("Promoted to Captain" in gold, or "Captain", a bar and
   "46 standing to Major"), your ship's mastery the same way (several ships: the one that reached a rank, else the most
   gained, and "and 2 more ships"), and **the front in words**: "The front moved forward 14", "fell back 5" or "held",
   over a thin bar of whose ground is whose, the ground that moved striped. At the top rank or mastery, no bar and no
   "to".
7. **Your squadron as people:** a card a mate: callsign, name and kills, then Came home, Shot down (back in 2 runs) or
   Killed. Under them at most two lines of other pilots' news ("TIDEMARK is now a veteran"), your side's first, then
   "and 3 more".
8. **Continue**, always on screen and focused, and **Details**.

**Details** *(Ruling)* opens a panel with what left the face: sectors cleared, the credits by source, what moved the
front and its sums, every ship's mastery, every pilot's news, each value beside its label. Esc or Close shuts it.

**The front map leaves this screen** *(Proposal)*. It stays on the warp screen and the War tab, where it is used to
choose. **Unaligned,** there is no rank, front or squadron: the screen is the wake, the score and the mastery.

**Over any backdrop** *(Ruling)*: the mock-up's two dark layers, a column (70 to 74% behind the words, clear 780 px out)
and a light wash over all. Measured with both on a lava planet and a white one, large text reads at 4.9:1 or better and
small text at 6.7:1. No blur: it costs frames.

## 1.4 The reveal *(Proposal)*

- The title lands, then each part rises in turn, a third of a second apart; the score, kills and credits count up in 0.9
  s. About three seconds in all. **A click or a key ends it at once;** a click on Continue always continues.
- *(Ruling)* You die with keys held: a key repeat, and any key in the first half second, is ignored, and the key that
  ends the reveal does not also press Continue.
- With reduced motion, or for a saved run shown on opening the page, it is simply there. Only opacity and transform
  move, and nothing runs a frame once the count is done.

## 1.5 Data *(Ruling)*

- A pure `src/ui/summarymodel.js`: `summaryModel(s)` gives the parts of §1.3 and the Details. `summaryRows`, `warRows`,
  `summaryMaps`, the map's `ending` and its CSS go; the words still used (`MOVERS`, `FATES`, `NEWS`) move into it.
- `endRun`'s summary gains `was` (the best before this run) and `word` (`{ callsign, side, text }` or null; the chat
  build fills it). `mergeSummary` keeps only the fields it lists, so it must list both; a missing `was` stays missing,
  not 0. With no `was`, or 0, a new best has no "more than" line.

# Part 2: messages in flight

*The centre was emptied on 2026-12-25: where this part and "A quieter centre" at the end disagree, that wins.*

## 2.1 Why they are hard to read

- **One slot** (`hud.js` `message`): each message replaces the last at once, so a rogue bounty wipes BEAM CHARGING.
- **Too long:** a squadron sector opens with 149 wide-spaced capitals on four lines (`flight-arrival-before.jpg`), gone
  in 3 s; a docking fighter's 67 cross the enemy you are aiming at (`flight-battle-before.jpg`).
- **No backing:** a pale planet takes them, and the pilots' chat worse (11 px, 1.4 to 1.6:1 there).

## 2.2 The rule: five homes

| Home | What belongs there |
|---|---|
| **Centre** | A chapter or a danger: short and rare. |
| **Reticle** (the warnings under it) | What is on *you* now and how to shake it, for as long as it is true; a shot or ability refused. |
| **Kit** (bottom right, over the consumables) | What your own gear did or would not do; what you picked up. |
| **Goal** (the status line, top left) | What to do here. It is always up, so a goal never needs a message. |
| **Log** (bottom left) | What happened: the pilots' voices, and the news. |

**Is the chat a good home?** For what has *happened*, yes: you read it when you have a second, and it does not cross
your aim. For what is *about to* happen, no: it is as far from your eyes as the screen allows, so nothing you must act
on goes there alone. And not as it is today: it must be made readable first (§2.4).

## 2.3 The centre *(Proposal)*

- **A small card,** 15% down (under the boss bar, further from your aim), on a soft dark backing: a small line over, a
  **head of 18 characters at most** (a danger 20), a line under of 44. A test holds every head and line to it.
- **Three kinds:** a *chapter* in white; a *danger* in red between two arrowheads; a *hail* (§2.5).
- **One at a time, by weight:** your death (clears all), danger, turning point (sector clear, boss inbound, battle lost,
  a hail), chapter (the sector, a wave, the gate). A heavier one replaces what is up at once. The rest wait: one waiting
  at most, the heavier kept, dropped after 4 s or if no longer true. What was cut is not shown again.
- **How long:** chapters and turning points 2.5 s, a hail 3.5, dangers 1.8, death until the screen after it.

## 2.4 The log *(Proposal)*

**One shared list or two groups?** Two, in one column: **voices** next to the roster, **news** above them. In one list a
bounty lands between a taunt and its answer, and three pickups push out a farewell. Apart, neither can.

- **Voices:** 14 to 16 px, on a dark strip, 372 px wide. Every line opens with the speaker's side mark (the radar's
  shapes: your dot, the Compact's triangle, the Hegemony's inverted one, the Bloom's lozenge) and CALLSIGN. **Friend:**
  azure, a solid edge. **Foe:** the side's own colour, a *dashed red* edge, a red-brown strip, a star for a rival of
  yours. Shape, edge and star each say it without colour.
- **News:** 12 px capitals in the HUD's mono, no speaker, a coloured edge: green good, red bad, amber money, cyan plain.
- **On screen at most three voice lines and two of news.** News stays 4 s and never waits: late news is not news.
- **News joins:** the same news again within its time updates its line and moves it last: "TARGET DESTROYED · 3 LEFT"
  then "2 LEFT"; "ROGUE BOUNTY · +120 CREDITS ×2"; "3 WINGMEN DOWN".
- **An exchange stays whole:** two or three lines of one `talk` are one block, each line appearing as it is said, the
  whole block leaving together 5 s after its last. The next line or block waits (one at most, the weightier kept) until
  2.5 s after the last line of this one. Nothing is put inside it.

**Limits the chat spec holds to** *(Proposal)*. More than this is noise; at it, a player reads about 20 s in a minute.

- **A line:** 44 characters to aim for, 72 at most (two rows). **A hail:** one a sector.
- **Voices:** 8 lines in any minute, 3 in any ten seconds; a mate's death is always heard. News: about 6 a minute.
- **An exchange:** 3 lines at most, 1.2 s or more apart, then 8 s of quiet.

**Where it must not go** *(Ruling)*: it stands on the roster, as the chat does, so it cannot cover the roster, radar or
gauges, and being wider than they are it must not widen them. Its top stays under the status lines and, on a window
where the centre card reaches over it, under the card (since the HUD redesign's step 3 the card is as wide as the room
between the columns, 40 em at most). When a line joins, a card or the roster changes, or the window does (never each frame), it is measured,
and lines leave until it fits: news first, then the oldest voice, never the last. At 1280x720 and 1000x742 with four
wingmen all five lines fit; at 800x600 one voice does. 580 wide or less, it takes half the width. **Aboard,** voices and
news show (today the chat hides there), as the bay's panel is on the other side.

## 2.5 A rival's hail *(Proposal)*

A rival with a score to settle jumps in: the centre shows their side's mark and tier, DIREWOLF ★ in their colour, and
one sentence. As it leaves, the line goes to the voices, where your squadmate answers it (`flight-hail-after.jpg`, then
`flight-exchange-after.jpg`). Until the chat build, a rival's card says their ship in place of the sentence. Other named
pilots arrive as news, and the enemy roster shows them.

## 2.6 Every message, and its new home

62 of the 83 `hud.message` lines in `main.js`; the other 21 are debug's. Length is today's longest usual text.

| Today | Length | New |
|---|---|---|
| Arrival: sector, place, squadron, mission, twist | 149 | **Centre:** SECTOR 9 · WRECK FIELD over SQUADRON DEFENCE (or ATTACK, ESCORT, DEFEND, INTERCEPT, PLANET SECTOR; an ordinary one is SECTOR 9 with its place under). **Goal:** what to do, in place of ARRIVING. **News:** who attacks, the twist. Dropped: who flies with you (the roster), no boss (the route card said) |
| Wave, attack, final wave; boss inbound | 31 | Centre: WAVE 2/4, ELITE WAVE 3/4, FINAL WAVE; ATTACK 2/3 with from where under; in red, DREADNOUGHT over INBOUND |
| Beam, lance, rail, leviathan charging; prism shattered, fusing, fused | 36 | Centre, danger: BEAM CHARGING, DESTROY THE SHARDS, SHARDS FUSING. Fused: news |
| Boss phase | 29 | A second tag on the boss bar, beside ARMORED, for 3 s. ALL GUNS, COLLAPSE and their like describe the boss, so show it there |
| Sector clear, what cleared it, pay, flawless | 61 | Centre: SECTOR CLEAR with +12,250 · FLAWLESS under. News: what did it, and any deduction. A lost battle's: CAPITAL CRIPPLED, "Half clear bonus · +3,000", never SECTOR CLEAR |
| Gate open; warp hole open; descend | 57 | Centre: WARP GATE OPEN; WARP HOLE OPEN with "or stay and fight" under; DESCEND |
| Fleet battle opens, is lost; capital raid opens | 77 | Centre: FLEET BATTLE, "Compact against Hegemony"; BATTLE LOST, "Your capital is down"; CAPITAL RAID, its ship under. Reticle: FIRE TO LAUNCH while you wait in the bay. Goal: DOWN ITS GUNS AND EVERY BAY |
| Named pilot arrives | 49 | A rival: the hail (§2.5). Others: news, VESPER ARRIVES · VETERAN |
| Pilot, mate or wingman down; wing leaving; elite, Reaver, rogue raid; bounties; relay or tender down; first fighter docks; fighters lost in a bay | 67 | News, joined for the unnamed and the rogues' bounties: 3 WINGMEN DOWN, FIGHTER DOCKING · IT RETURNS REPAIRED |
| Distress; freighter through, safe or lost; convoy through or lost | 40 | News alone, `DISTRESS CALL · PROTECT THE FREIGHTER` (at the centre too until the HUD redesign's step 3) |
| Station health; held or lost; courier charging; down or away | 40 | Station health: news. COURIER CHARGING: centre, danger. The rest: news, and the goal line says what is next |
| Target down; an escape; all down | 48 | News, joined; all down, centre: TARGETS DOWN with its pay under |
| Dome: first hit; broken; back; down | 73 | First hit: reticle, SHIELDED · FIND ITS GENERATOR, 4 s, with the generator's blink. The rest: news |
| Leaving the sector; back in it | 33 | Centre, danger: TURN BACK. Back in it: dropped |
| Leech or rider on you; shields down | 29 | Reticle, while it holds on, as the tractor's warning is; shields down 1.5 s, and the gauge flashes |
| A mate taken, freed or lost; a wreck waking, risen, stopped | 39 | Taken, waking: news in red, both already marked where they are. The rest: news |
| Landing; too fast to land; cleared out of the bay | 34 | Landing: dropped (you see it). Too fast: dropped, the status's bay line says it. Cleared out: news |
| Consumable used or refused; anything picked up; an empty or locked slot's key | 39 | Kit, likes joined: +30 CREDITS grows while it is up |
| Side ability used; cloaked, visible; nova; ability refused | 20 | Dropped: the dial, the screen's tint and the blast say them. Refused: reticle, calm, not blinking |
| Ship destroyed, by whom; ship swapped aboard; debug's | 45 | Centre: SHIP DESTROYED, "by Direwolf" under; the swap as today. Debug's: a small dim line of its own under the FPS |

The goal line in a fleet battle runs under the two hull bars today; it becomes BREAK ITS DEFENCES, then FINISH ITS CORE
while the core is exposed (`core` on the capital), and its lost words shorten to LEAVE BY THE WARP HOLE. Carrying the
goal now, the status lines get the news's dark strip. The delays that kept messages apart (`GATE_NOTE_DELAY` and its
like) go where the queue now does it.

## 2.7 Data *(Ruling)*

- A pure `src/ui/messages.js`: `messageFor(ev, sim)` gives `{ centre?, news?, kit?, reticle?, boss? }` for an event; the
  queue, the news and the voices are plain state stepped by `dt`. `hud.js` draws them. `main.js`'s switch keeps its
  sounds and makes one call, `hud.show(...)`, which the messages that are no event use too (arrival, a slot's hint, the
  ship swap). The goal is still `phaseText`. `hud.message` goes; `hud.debug(text)` is debug's.
- `pilotArrive` gains `side`. A `callout` today is `{ what, id, name, text }`; the voices read five more, each optional
  until the chat build sends it: `side`, `foe`, `rival`, `talk: { id, last }`, and `hail` (true: the centre first).
- Strips: every line and the centre card on the HUD's one plate, rgba(5,10,18,.86), since the HUD redesign's step 3.

# Both parts

## 3. Accessibility

- Worked out with pure white behind them: voices 10:1 (callsigns 5.2 and 6.8), news 6.8, a danger 4.5 at 30 px.
- **One hidden live region** in flight, in place of the chat's: centre heads, voices, and news that is bad or ends a
  goal, at most one line in two seconds, the lightest dropped. Joined counts, pickups and refusals are never read out.
- The run-over screen is read once, in its final values, not as they count. Details keeps Tab inside it.

## 4. Tests and performance

- **Summary model:** nothing earned; every part at once; the war won, lost and held; a rank and a mastery reached, and
  at their tops; several ships; mates of every fate; unaligned; credits below zero; a saved summary without `was`.
- **Summary screen:** the first key ends the reveal and does not continue; repeats do nothing; a click on Continue does
  at once; Details opens, traps and returns the focus; reduced motion shows final values.
- **Messages:** every event with words has its home; every centre line within its length over the longest names; the
  queue's weights, its one waiting, its 4 s; joining; an exchange never split; never more than five lines.
- **HUD:** the reticle follows the leech and the rider; the log stays clear of the card and the roster.
- `npm run shot` gains `summary` (poor, record) and `messages` (an arrival, a full log). The page is touched only when a
  line joins, changes or leaves, and a quiet frame allocates nothing; the perf tests run with the message build.

## 5. PR plan *(Ruling)*

1. **The run-over screen** (small, Sonnet): new `summarymodel.js`; `screens.js`, `index.template.html`, `warmodel.js`,
   `frontmapmodel.js`, `frontmap.js`, `run.js`. Tests: `screens`, `screensdom`, `rankui`, `warui`, `warsquad`,
   `pilotui`, `frontmap`, `distress`, `run` (it compares whole summaries), `progress`, a new `summarymodel`.
2. **Messages in flight** (full by its reach, the sim untouched but for one field; Sonnet): new `messages.js`; `hud.js`,
   `main.js`, `index.template.html`, `world.js` (`pilotArrive`). Tests: a new `messages`, and every one that reads a
   message's or the status's words, about 20 (`grep -l "Text(\|Message(" tests/*.js`; `hud`, `battlehud`, `comms`,
   `hudnames` and `baydom` first). **Before the chat's builds,** which speak through it.

*Added on 2026-12-21 (the coordinating session's)*: the messages build also stops the status line at the top left running
under the capitals' hull bars in a fleet battle (`flight-battle-after.jpg` shows it still does).

Each brings a changelog fragment and checklist lines. A **minor** version bump.

## For the owner *(answered 2026-12-21: the recommendation in each; layout A)*

1. **The cinematic column (A) or the debrief board (B)?** *Recommended: A.*
2. **May the front map leave the run-over screen,** a sentence and a thin bar in its place? *Recommended: yes.*
3. **May a rival's hail take the centre for 3.5 seconds, once a sector?** *Recommended: yes*: it is a story, not a
   notice.
4. **Voices and news as two groups, not one list?** *Recommended: yes*, so a bounty never cuts a conversation.

## Built

### PR 1, the run-over screen (branch `run-over-screen`)

Built as layout A: `src/ui/summarymodel.js` (what it says), `src/ui/runover.js` (the page, the reveal, the keys,
Details), its markup and CSS in `index.template.html`. `summaryRows`, `warRows`, `summaryMaps` and the map's `ending`
are gone. `endRun` adds `was` and `word` (null until the radio build). `npm run shot -- run-over` draws every kind of
run over a bright planet, open space and pure white, mid-reveal and the Details; `--fonts` (new) with the real typeface.

Rulings:

- **A long score shrinks** to leave kills and credits their room (a seven-figure score ran off a 1000 px window).
- **Mastery at rank 0** is "Gunship mastery" with no number ("8 points to mastery 1").
- **Several ships with a rank reached:** the one of them that gained most.
- **Details** also holds the best score, the standing gained and the runs in this war. Close stays at its foot.
- **Keys:** shortcuts with Ctrl, Cmd or Alt are never taken. A click on open space leaves the focus on Continue.
- **The reveal** is skipped for a saved summary and with reduced motion; the half second of ignored keys holds always.
- **A war lost that is also a new best** stays red; the score line says "a new best".
- **The corner sound button** hides while Details is open (it sat on the panel).
- **Test pilots' lines** in the shot scenario are the mock-up's placeholders; the game writes none.
- A debug hook `starwake.showRunOver(summary)` in `main.js` serves the shot tool.

### PR 2, messages in flight (branch `flight-messages`)

Built as §2: `src/ui/messages.js` (pure: every event's words and home, and the board that queues, joins and ages them),
`hud.js` draws the card, log, kit notes, reticle notes and boss tag, `main.js` says each event once
(`hud.show(messageFor(ev, sim))`), `hud.debug(text)` is debug's. The one sim change is `side` on `pilotArrive`.
`npm run shot -- messages` shows it (the shots inject events: they show homes, not how often things happen).

**For the radio build:** speak through `hud.show(messageFor(event, sim))` with a `callout` event:
`{ what, id, name, text }` plus optional `side, foe, rival, talk: { id, last }, hail`. A `hail` takes the centre first.

Rulings:

- **The delays are gone;** the queue orders a sector clear, then the gate. TARGETS DOWN is a chapter, so a clear
  replaces it.
- **A dome's first hit** also says HEAVY FIRE BREAKS THE DOME TOO as news: the reticle's line is too short for it.
- **A rival's card with no turn at the centre,** or a second rival in a sector, becomes news. A hail callout for the
  pilot on the card replaces its line under, and goes to the voices as the card leaves. A hail of up to 72 characters
  wraps on the card, past the 44 a line under otherwise holds to.
- **A boss's warning** is red at a turning point's weight. A card with the same head refreshes, not queues.
- **A fleet battle's and a capital raid's arrival card is left out:** their own card carries the sector over it.
- **A thrown-out launch** is news: YOUR CAPITAL IS DOWN · LAUNCHED.
- **Unequal rogue bounties** join as ROGUE BOUNTIES ×2 · +200 CREDITS.
- **Intercept's goal** is STOP THE COURIER · 1:15 (the courier's bar is beside it).
- **A lone voice line** stays 5 s; only an exchange holds the next back 2.5 s.
- **A fleet battle's status lines** sit below the hull bars.
- **In a fleet battle the card's top** is 15% down but never above 112 px, so it clears the status lines there.
- **The pointer-lock notice** moved to the foot of the window: the card stood on it.
- **One hail a sector** holds across a planet sector's legs.
- **A card with a total** (SECTOR CLEAR, CAPITAL CRIPPLED, TARGETS DOWN) cut short or never shown says it as news.
- **The log is 42% of a window 860 px wide or less** (not §2.4's 372 px), so it stays clear of the reticle.


### HUD tidy-ups (branch `hud-tidy`)

The owner, 2026-12-24, on "WAVE 1/4" at the centre of the screen: "Yes drop the middle one". No wave start puts up a
card now (§2.3 and §2.6 are superseded for waves); the goal line counts them, and a screen reader is still told, once
(`say` in a message: read out, not shown).

Rulings:

- **What the goal line does not say goes to the comms:** AMBUSH, and a mission's `ATTACK 2/4 · FROM THE LEFT`, whose
  goal line shows the mission instead of a wave count.
- **A phone lying down** (500 px high or less, 812 to 1000 wide; narrower is left as it was): the deck is drawn at 10 px at the right, the radar stays in
  the corner with the wing beside it (names and bars; no rank, kit or side key), and the card is narrower so the comms
  stand beside it. The HUD redesign (#414) had lifted the whole left column over the deck, off the top of so low a window.
  Where the comms still do not fit, the oldest news goes first, as anywhere. The layout test holds 844 by 390; 812 by
  375 was checked with a Mac's fonts only (in wider ones the last line reaches the goal).
- **No sides about, no radar key,** rather than an empty plate.

### A quieter centre (branch `quieter-centre`)

The owner, 2026-12-25: "Also, can we ensure that we aren't throwing texts in the middle of the screen that often? It
should fall in the comms if it's not super deadly I.e the missiles coming warning". Before it, 2026-12-21: "the
information that pops up during waves at the centre of the screen, it's very annoying"; 2026-12-24: "Yes drop the
middle one". Reading used: the missile warning is the example of what is deadly enough to stay.

**The rule: the middle is only for what is about to hit you, or is holding you now, and for your own death.**

| Home | What belongs there |
|---|---|
| **Under the sight** | MISSILE and MINE, BROADSIDE, LOCK, and the tractor's, leech's or rider's hold with how to shake it. Read off the sim; no message goes here. |
| **Centre card** | SHIP DESTROYED, and a boss's great shot winding up (BEAM, LANCE, RAIL, LEVIATHAN CHARGING). Only one aimed at you: a boss's attack on a wingman is one line of news (see the boss quarry design). |
| **Kit** | What your own gear did or would not do: what you picked up, a refused ability, a shielded dome. |
| **Status line** | What to do here. Added: FIRE TO LAUNCH in the bay, DESTROY THE SHARDS, TURN BACK while you are past the edge, WE BREAK OFF · LEAVE BY THE HOLE. |
| **Comms, turning points** | The sector's arrival and kind, SECTOR CLEAR, CAPITAL CRIPPLED, TARGETS DOWN, GROUND HELD, DESCEND, WARP GATE OPEN, a boss inbound, LAST STAND, THEY or WE BREAK OFF, CORE EXPOSED, RESERVES OUT, BATTLE LOST, THE FLEETS CLOSE, CAPITAL RAID, SCRAMBLE, SHIELD DOWN, a section dark, a finisher's opening, NESTS LOST, COURIER CHARGING, DESTROY THE SHARDS, SHARDS FUSING. |
| **Comms, news** | The rest, now with TURN BACK, SHIELDS DOWN (the deck's shield flashes too), a swapped ship ready, and a rival's arrival with their star. |
| **Comms, voices** | A rival's hail and its answer, one exchange; the answer no longer waits for a card. |

Rulings:

- **A turning point is its own line** over the news: larger, its line under it, an edge in its tone, up 5.5 s. Small news
  never pushes it out.
- **Two at most.** With no room the lesser gives way, the oldest of equals; whatever leaves early or never gets in is
  said as news; one cut
  because the screen is short of room is dropped, having been read out. The lesser: an arrival, targets down, a gate, a descent. The greater: a clear, a boss, a battle's turns.
  The greatest, what to do at once: a finisher, the shards, a courier charging.
- **Short of room** the log gives up news, then the lesser turning point, then older voices, and the last turning point
  only so that one voice stays.
- **TURN BACK is news.** Crossing the edge neither hurts nor kills (checked in `world.js` `keepInside`: your ship is
  only steered home).
- **SHIELDS DOWN is not read out,** as it was not under the sight.
- **A finisher's clear** is a turning point like any other: there is room for both.
- **Gone:** the card's queue, its waiting and its totals spilled into news, the once-a-sector hail card, the chapter and
  hail card styles, and the timed notes under the sight.

**Measured** (`node tests/tools/middlewords.mjs --seeds 3`; a scripted pilot who never dies; seconds a minute with any
words in the middle, and times a minute):

| Scene | Before | After | What is left |
|---|---|---|---|
| Ordinary sector | 19.7 s, 6.6 | 18.9 s, 6.0 | MINE 10.1 s, MISSILE 8.6, a rider or leech 0.2 |
| Boss sector | 5.4 s, 2.9 | 4.6 s, 2.5 | MINE 4.4 |
| Fleet battle | 10.3 s, 2.6 | 8.8 s, 1.9 | TRACTOR LOCK 8.8 |
| Capital raid | 2.8 s, 1.1 | 0.0 s | nothing |
| Planet's ground | 36.3 s, 9.1 | 35.6 s, 8.6 | MISSILE 32.9, MINE 2.5, a rider or leech 1.0 |

Almost all that is left is the warnings under the sight, which this leaves as they are.

