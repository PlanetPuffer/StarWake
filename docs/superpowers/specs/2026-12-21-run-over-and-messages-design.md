# The run-over screen, and quieter messages in flight

Designed 2026-12-21 from the owner's requests of that day. Builds on `2026-12-06-dock-redesign-design.md` (the look) and
`2026-12-07-squad-voices-design.md` (the pilots' chat). **Drafted, awaiting the owner.** Marks: *(Owner)* decided by the
owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this spec settles.

Mock-up: `docs/mockups/run-over/run-over.html` (open it in a browser: the strip at the top picks the direction, the run
and the backdrop). Pictures beside it; the flight ones are the real game with the new look drawn over it.

## Intent *(Owner)*

- "run over screen looks very mediocre, it needs to look epic, I like the top run over text, but other things below is
  kind of bad, things are hard to read and very congested, looks very nerdy with the info as well."
- "the information that pops up during waves at the centre of the screen, it's very annoying and sometimes the texts are
  so much that we can't see it properly. Can we move some of it to where the chat is [...]? Is that a good home? We can
  still keep the shorter stuff on the centre text, such as which type of run this is, Wave, etc."

Two small builds. What the pilots say, enemy pilots included, is another spec (`2026-12-21-radio-voices-design.md`); this
one owns how it is shown. Nothing here changes what a run earns.

# Part 1: the run-over screen

## 1.1 What it is today

One table (`screens.js` `summaryRows`) of 8 to 20 rows, all of one weight. The longest row (the squadron's) stretches it to
the window, so a label and its value stand a planet apart. Labels are 1.7:1 on black, the "From" rows 1.4:1; readable text
needs 4.5:1. The war's sums are on the face of it, and the front map is the biggest thing after the title. Nothing scrolls,
so a long run on a short window can push Continue off the screen.

## 1.2 The two directions

- **A, the cinematic column:** the words down the middle, the scene open at both sides, the score enormous.
- **B, the debrief:** one framed board as the dock's: the result at the left, what it brought at the right.
- *(Proposal)* **Build A.** B is easy to read and still a table in a box. A is a moment: the score is what you see first
  from across the room, with your ship and the planet still there. A fits everything without scrolling at 1280x720,
  1600x900 and 1000x742 (the owner's window); at 390 wide the longest run scrolls, Continue staying put.

## 1.3 What it shows, top to bottom *(Proposal)*

1. **RUN OVER**, as it is *(Owner)*. It shrinks only on a window under about 770 tall.
2. **The wake:** a line with a mark for each sector you passed, brightening to the last, ringed in red. Past 18 sectors the
   marks are smaller; past 40 it shows 40. Under it, "You reached **sector 14**".
3. **The hero line**, the first of these that is true:
   - the run ended the war: WAR WON (gold) or WAR LOST (red), "Varga Shoals is yours after 17 runs. Next front: Cinder
     Reach.", and the score in a line under it;
   - a new best: NEW BEST over the score in gold, "**26,817** more than your last best";
   - a score: the score, "Your best is 57,393";
   - no score: SECTOR 1, "Your best score is 57,393" (and no "You reached" line, which would say it twice).
4. **Kills and credits** beside it. A zero is left out, never shown. Credits in gold, below zero in red.
5. **One line from a named pilot,** in quotes, with the mark of their side and their callsign: the rival who downed you, or
   a mate. Its words come from the chat spec's build; with none, the line is absent.
6. **What it brought,** at most three: your rank ("Promoted to Captain" in gold, or "Captain", a bar and "46 standing to
   Major"), your ship's mastery the same way (several ships: the one that reached a rank, else the most gained, and "and 2
   more ships"), and **the front in words**: "The front moved forward 14", "fell back 5" or "held", over a thin bar of whose
   ground is whose, the ground that moved striped. At the top rank or mastery, no bar and no "to".
7. **Your squadron as people:** a card a mate: callsign, name and kills, then Came home, Shot down (back in 2 runs) or
   Killed. Under them at most two lines of other pilots' news ("TIDEMARK is now a veteran"), your side's first, then "and 3
   more".
8. **Continue**, always on screen and focused, and **Details**.

**Details** *(Ruling)* opens a panel with what left the face: sectors cleared, the credits by source, what moved the front
and its sums, every ship's mastery, every pilot's news, each value beside its label. Esc or Close shuts it.

**The front map leaves this screen** *(Proposal)*. It stays on the warp screen and the War tab, where it is used to choose.
**Unaligned,** there is no rank, front or squadron: the screen is the wake, the score and the mastery.

**Over any backdrop** *(Ruling)*: a dark column behind the words (about 70% at the middle, clear 780 px out). Measured on
a lava planet and on a white one, large text reads at 4.9:1 or better and small text at 6.7:1. No blur: it costs frames.

## 1.4 The reveal *(Proposal)*

- The title lands, then each part rises in turn, a third of a second apart; the score, kills and credits count up in 0.9 s.
  About three seconds in all. **A click or a key ends it at once;** a click on Continue always continues.
- *(Ruling)* You die with keys held: a key repeat, and any key in the first half second, is ignored, and the key that ends
  the reveal does not also press Continue.
- With reduced motion, or for a saved run shown on opening the page, it is simply there. Only opacity and transform move,
  and nothing runs a frame once the count is done.

## 1.5 Data *(Ruling)*

- A pure `src/ui/summarymodel.js`: `summaryModel(s)` gives the parts of §1.3 and the Details. `summaryRows`, `warRows` and
  `summaryMaps` go; the words they hold that are still used (`MOVERS`, `FATES`, `NEWS`) move into it.
- `endRun`'s summary gains `was`, the best before this run, and `mergeSummary` repairs it (absent: no "more than" line).
- The chat build gives the summary `word: { callsign, side, text }` or null; this build draws it if it is there.

# Part 2: messages in flight

## 2.1 Why they are hard to read

- **One slot** (`hud.js` `message`): each message replaces the last at once, so a rogue bounty wipes BEAM CHARGING.
- **Too long,** in wide-spaced capitals. A squadron sector opens with 149 characters on four lines at 1280
  (`flight-arrival-before.jpg`), gone in 3 s; a docking fighter's 67 cross the enemy you are aiming at
  (`flight-battle-before.jpg`).
- **No backing:** a pale planet takes them, and the pilots' chat worse (11 px, 1.4 to 1.6:1 there).

## 2.2 The rule: five homes

| Home | What belongs there |
|---|---|
| **Centre** | A chapter or a danger. Short and rare. |
| **Reticle** (the warnings under it) | What is on *you* now and how to shake it, for as long as it is true; a shot or ability refused. |
| **Kit** (bottom right, over the consumables) | What your own gear did or would not do; what you picked up. |
| **Goal** (the status line, top left) | What to do here. It is always up, so a goal never needs a message. |
| **Log** (bottom left) | What happened: the pilots' voices, and the news. |

**Is the chat a good home?** For what has *happened*, yes: you read it when you have a second, and it does not cross your
aim. For what is *about to* happen, no: it is as far from your eyes as the screen allows, so nothing you must act on goes
there alone. And not as it is today: it must be made readable first (§2.4).

## 2.3 The centre *(Proposal)*

- **A small card,** 15% down (under the boss bar, further from your aim), on a soft dark backing: a small line over, a
  **head of 24 characters at most**, a line under of 44 at most. A test holds every head and line to it.
- **Three kinds:** a *chapter* in white; a *danger* in red between two arrowheads; a *hail* (§2.5).
- **One at a time, by weight:** your death (clears all), danger, turning point (sector clear, boss inbound, battle lost, a
  hail), chapter (the sector, a wave, the gate). A heavier one replaces what is up at once. The rest wait: one waiting at
  most, the heavier kept, dropped after 4 s or if no longer true. What was cut is not shown again.
- **How long:** chapters 2.5 s, a hail 3.5, dangers 1.8, death until the screen after it.

## 2.4 The log *(Proposal)*

**One shared list or two groups?** Two, in one column: **voices** next to the roster, **news** above them. In one list a
bounty lands between a taunt and its answer, and three pickups push out a farewell. Apart, neither can.

- **Voices:** 14 to 16 px, on a dark strip, 372 px wide. Every line opens with the speaker's side mark (the radar's
  shapes: your dot, the Compact's triangle, the Hegemony's inverted one, the Bloom's lozenge) and CALLSIGN.
  **Friend:** azure, a solid edge. **Foe:** the side's own colour, a *dashed red* edge, a red-brown strip, a star for a rival
  of yours. Shape, edge and star each say it without colour.
- **News:** 12 px capitals in the HUD's mono, no speaker, a coloured edge: green good, red bad, amber money, cyan plain.
- **On screen at most three voice lines and two of news.** News stays 4 s and never waits: late news is not news.
- **News joins:** the same news again within its time updates its line and moves it last: "TARGET DESTROYED · 3 LEFT" then
  "2 LEFT"; "ROGUE BOUNTY · +120 CREDITS ×2"; "3 WINGMEN DOWN".
- **An exchange stays whole:** two or three lines of one `talk` are one block, each line appearing as it is said, the whole
  block leaving together 5 s after its last. The next line or block waits (one at most, the weightier kept) until 2.5 s
  after the last line of this one. Nothing is put inside it.

**Limits the chat spec holds to** *(Proposal)*. More than this is noise; at it, a player reads about 20 s in a minute.

- **A line:** 44 characters to aim for, 72 at most (two rows). **A hail:** one a sector.
- **Voices:** 8 lines in any minute, 3 in any ten seconds; a mate's death is always heard. News: about 6 a minute.
- **An exchange:** 3 lines at most, 1.2 s or more apart, then 8 s of quiet.

**Where it must not go** *(Ruling)*: it stands on the roster, as the chat does, so it cannot cover the roster, radar or
gauges, and being wider than they are it must not widen them. When a line joins or the window changes (never each frame)
it is measured, and lines leave (news first, then the oldest voice, never the last) until its top is under the centre
card's foot. At 1280x720 with four wingmen all five lines fit; at 800x600 one voice does; 580 wide or less, it takes half
the width.

## 2.5 A rival's hail *(Proposal)*

A rival with a score to settle jumps in: the centre shows their side's mark and tier, DIREWOLF ★ in their colour, and one
sentence. As it leaves, the line goes to the voices, where your squadmate answers it (`flight-hail-after.jpg`, then
`flight-exchange-after-1600x900.jpg`). Until the chat build, a rival's card says their ship in place of the sentence.
Other named pilots arrive as news, and the enemy roster shows them.

## 2.6 Every message, and its new home

62 of the 83 `hud.message` lines in `main.js`; the other 21 are debug's. Length is today's longest usual text.

| Today | Length | New |
|---|---|---|
| Arrival: sector, place, squadron, mission, twist | 149 | **Centre:** SECTOR 9 · WRECK FIELD over SQUADRON DEFENCE (or ATTACK, ESCORT, DEFEND, INTERCEPT, PLANET SECTOR; an ordinary one is SECTOR 9 with its place under). **Goal:** what to do, in place of ARRIVING. **News:** who attacks, the twist. Dropped: who flies with you (the roster), no boss (the route card said) |
| Wave, attack, final wave; boss inbound | 31 | Centre: WAVE 2/4, ELITE WAVE 3/4, FINAL WAVE; ATTACK 2/3 with from where under; in red, DREADNOUGHT over INBOUND |
| Beam, lance, rail, leviathan charging; prism shattered, fusing, fused | 36 | Centre, danger: BEAM CHARGING, DESTROY THE SHARDS, SHARDS FUSING. Fused: news |
| Boss phase | 29 | The boss bar's tag, lit for 3 s. ALL GUNS, COLLAPSE and their like describe the boss, so show it on the boss |
| Sector clear, what cleared it, pay, flawless | 61 | Centre: SECTOR CLEAR with +12,250 · FLAWLESS under. News: what did it, and any deduction |
| Gate open; warp hole open; descend | 57 | Centre: WARP GATE OPEN; WARP HOLE OPEN with "or stay and fight" under; DESCEND |
| Fleet battle opens; is lost | 77 | Centre: FLEET BATTLE, "Compact against Hegemony"; BATTLE LOST, "Your capital is down". Reticle: FIRE TO LAUNCH while you wait in the bay |
| Capital raid opens | 61 | Centre: CAPITAL RAID, its ship under. Goal: DOWN ITS GUNS AND EVERY BAY |
| First fighter docks; fighters lost in a bay | 67 | News: FIGHTER DOCKING · IT RETURNS REPAIRED; BAY DOWN · 3 FIGHTERS LOST |
| Named pilot arrives | 49 | A rival: the hail (§2.5). Others: news, VESPER ARRIVES · VETERAN |
| Pilot, mate or wingman down; wing leaving; elite, Reaver, rogue raid; bounties; relay or tender down | 39 | News, joined for the unnamed and the rogues' bounties |
| Distress; freighter through, safe or lost; convoy through or lost | 40 | News. DISTRESS CALL: centre too, "Protect the freighter" |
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

The goal line in a fleet battle runs under the two hull bars today; it becomes BREAK ITS DEFENCES, then FINISH ITS CORE.
The delays that kept messages off each other (`GATE_NOTE_DELAY` and its like) go where the queue now does it.

## 2.7 Data *(Ruling)*

- A pure `src/ui/messages.js`: `messageFor(ev, sim)` gives `{ centre?, news?, kit?, reticle? }` for an event, and the queue,
  the news and the voices as plain state stepped by `dt`. `hud.js` draws them; `main.js`'s switch keeps its sounds and
  makes one call. `hud.message` goes; `hud.debug(text)` is debug's.
- A `callout` event today is `{ what, id, name, text }`. The voices read four more, each optional until the chat build
  sends it: `side`, `foe`, `rival`, and `talk` (an exchange's id, and whether this is its last line). `hail: true` sends a line
  to the centre first.

# Both parts

## 3. Accessibility

- With pure white behind them: voices 10:1 (callsigns 5.2 and 6.8), news 6.8, a danger 4.5 at 30 px.
- **One hidden live region** in flight, in place of the chat's: centre heads, voices, and news that is bad or ends a goal,
  at most one line in two seconds, the lightest dropped. Joined counts, pickups and refusals are never read out.
- The run-over screen is read once, in its final values, not as they count. Details keeps Tab inside it.

## 4. Tests and performance

- **Summary model:** nothing earned; every part at once; the war won, lost and held; a rank and a mastery reached, and at
  their tops; several ships; mates of every fate; unaligned; credits below zero; a saved summary without `was`.
- **Summary screen:** the first key ends the reveal and does not continue; repeats do nothing; a click on Continue does at
  once; Details opens, traps and returns the focus; reduced motion shows final values.
- **Messages:** every event with words has its home; every centre line within its length over the longest names; the
  queue's weights, its one waiting, its 4 s; joining; an exchange never split; never more than five lines.
- **HUD:** the reticle follows the leech and the rider; the log stays clear of the card and the roster.
- `npm run shot` gains `summary` (poor, record) and `messages` (an arrival, a full log). The page is touched only when a
  line joins, changes or leaves, and a quiet frame allocates nothing; the perf tests run with the message build.

## 5. PR plan *(Ruling)*

1. **The run-over screen** (small, Sonnet): new `summarymodel.js`; `screens.js`, `index.template.html`, `warmodel.js`,
   `frontmapmodel.js`, `run.js` (`was`). Tests: `screens`, `screensdom`, `rankui`, `warui`, `frontmap`, `distress`, a new
   `summarymodel`.
2. **Messages in flight** (small, Sonnet): new `messages.js`; `hud.js`, `main.js`, `index.template.html`. Tests: `hud`,
   `comms`, `hudnames`, `baydom`, `squadron`, `escort`, `defend`, `intercept`, a new `messages`. **Before the chat's builds,**
   which speak through it.

Each brings a changelog fragment and checklist lines. A **minor** version bump.

## For the owner

1. **The cinematic column (A) or the debrief board (B)?** *Recommended: A.*
2. **May the front map leave the run-over screen,** a sentence and a thin bar in its place? *Recommended: yes.*
3. **May a rival's hail take the centre for 3.5 seconds, once a sector?** *Recommended: yes*: it is a story, not a notice.
4. **Voices and news as two groups, not one list?** *Recommended: yes*, so a bounty never cuts a conversation.
