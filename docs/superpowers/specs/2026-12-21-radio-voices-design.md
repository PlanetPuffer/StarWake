# Voices on the radio

Squadmates with something to say, rivals who remember you, and what it changes in the fight. Drafted 2026-12-21 from the
owner's requests of that day; **awaiting the owner**. Builds on `2026-12-07-squad-voices-design.md`,
`2026-11-26-war-campaign-design.md` (§2, §3) and `2026-12-08-rival-flights-design.md` (its PRs 2 and 3 still to build).
The finished lines and ten exchanges are in `2026-12-21-radio-voices-lines.md`: **read that first to judge the voices.**
Marks: *(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this spec
settles. Numbers in a proposal are starting points the builder measures.

## Intent
*(Owner, 2026-12-21)* "The pilot chat is very repetitive. A certain pilot always says the same thing on a new wave."
"Spec the enemy pilots into our chat as well... they know when they downed you last, when x downed them last, seeking
vengeance. If it achieves anything also chat." "Overall just want the chat content overhaul." "Feel free to build more
mechanic behind the chats."

Not here: the log itself (the screens spec's, branch `spec-screens`), voice audio, a key to answer with, rivals who
change how hard an ordinary sector is.

## 1. What it is today
Read from the code on main after #249, and measured (§2.4).

- **The same pilot opens every sector.** All your mates warp in on the same instant, in the order you picked them, and
  each asks to speak. The radio keeps 3.5 s between lines, so the first pick speaks and the rest are dropped, every
  time. With a habit whose arrival pool has two or three lines, that is the line you keep hearing.
- **A habit's pool replaces the others** (`radio.js` `poolFor`): a wingmate has 2 arrivals and 2 all-clears, however
  bold or shaky. There are 112 lines in all.
- **Nothing is remembered.** A pilot avoids only their own last line, and the radio is made anew for every sector and
  every leg of a planet sector.
- **Kills drown the rest**: 88% of what was said in 18 recorded sectors, from pools of two to four.
- `clear` is said once a sector, not each wave (`payClear`), and no line marks a new wave: what you hear then is a kill.
- **Only squadmates speak**, in the sectors a wing flies: about 2 of an ordinary run, 4 of a deep one. **Rivals are
  silent and rare**: 0.63 met a run (the war's model) until rival flights PR 2. A record keeps counts only
  (`record.you`), and a downing "by you" or "by another", not which squadmate.

## 2. Your squadron

### 2.1 A voice made of layers *(Proposal)*
A pilot's voice is **everything true of them**, not one pool: their **habit** (as today), their **temper** (bold, shaky
or neither, by today's rule) and a **background** drawn once from their seed, so nothing is saved. Five a side:

- Compact: **choir** (sang in one), **charts** (a navigator's child), **cards** (a gambler), **garden** (raised in an
  orbital one), **stage** (an actor, not a good one).
- Hegemony: **yard** (a welder), **galley** (a cook), **mine** (a miner), **ledger** (a clerk), **letters** (writes
  home).

A line may come from any layer. A pilot who flew your wing keeps their background when they hail you from the other
side.

### 2.2 Lines from facts *(Owner; the list a Proposal)*
A line may ask for facts and is offered only when all are true: the twist, the place, whose space, the front line, your
capital, the wave's make-up, runs flown with you, back from recovery, just promoted, a streak, who saved whom, who is
missing, a flawless sector, a rival's name and what is between you. A fact line is three times as likely as a general
one, a personal one twice.

### 2.3 Never the same line twice *(Proposal)*
- **Not twice in a run.** A line heard this run is out of the draw. If nothing else fits, nobody speaks; only a downing
  and a story line (§3, §4) may fall back on the one heard longest ago.
- **A memory across runs.** The last 400 lines heard are saved, and unheard ones go first, then the one heard longest
  ago. The small talk (kills, waves, arrivals, hits, coming back) stays silent rather than repeat the last three runs.
- **Saved cheaply** *(Ruling)*: `progress.heard`, one string, four characters a line (a hash of its words), 1.6 KB at
  most. A reworded line counts as new; a save without it starts empty; a test refuses a hash clash.
- **Turns**: when someone speaks for the wing (an arrival, a wave, a clear, a loss), it is whoever has spoken least.
- **Silence is a choice**: arrivals are said 7 times in 10, waves 5, clears 7, plain kills 1 in 8; no more than eight
  lines in any minute, a story line or a downing apart.
- **The radio lasts the run** *(Ruling)*: carried from sector to sector as the pilots' log is, saved when the run banks.

### 2.4 Measured
18 squadron sectors recorded from the sim, replayed through today's radio and through a prototype of §2.3 reading the
appendix's own lines (the method and its limits are at the appendix's end). The mean of 60 careers of ten runs:

| Ten runs of | | Lines said | Repeats inside a run | Repeats over the ten |
|---|---|---|---|---|
| Ordinary play (to sector 4–10) | today | 223 | 100 | 187 |
| | proposed, the appendix's 263 squad lines | 140 | **0** | 47 |
| | proposed, twice as many lines | 156 | **0** | **25** |
| Deep play (to sector 10–16) | today | 483 | 282 | 442 |
| | proposed, the appendix | 259 | **0** | 139 |
| | proposed, twice as many lines | 305 | **0** | **108** |

Today 44% of arrivals are the same pilot with the same line as the last one; proposed, none. The rule stops the
repeating; the number of lines decides how long it stays fresh. So PR 1 ships the appendix, and a words-only PR later
doubles the squad's part. PR 1 commits the measure (`tests/tools/radiorepeat.mjs`) with a test: no repeat inside a run,
at most 60 in ten ordinary ones.

## 3. Rivals on the air

### 3.1 When they speak *(Owner; the odds a Proposal)*
- **A hail** as they arrive, always, from the strongest thing between you: sworn, a debt, a score with you, one with a
  squadmate, your changing sides, else their own voice. Then, seldom: a taunt, a hard hit, a flight mate lost, a
  squadmate of yours or you shot down, breaking off, last words; and a remark that you never answer.
- **Last words never promise**: whether a pilot lived is rolled only when the run banks. One who burned may mention a
  pod; one who broke up may not. The run-over screen says who lived.
- **From the ward** *(Proposal)*: once a run at most, entering a sector of theirs, a rival you know who is recovering
  calls anyway. It costs the fight nothing and keeps a rare enemy present. `castFor` passes these pilots apart from the
  cast, so they can never be drawn to fly.
- **Exchanges** *(Owner)*: two or three lines, written whole so they always make sense, between a rival and the
  squadmate it concerns, or your silence; the turns about 1.8 s apart. One holds the air: other talk is dropped and only
  a downing cuts in; a speaker shot down does not finish. One a sector, two with a nemesis.

### 3.2 The voices *(Proposal)*
- **The Compact**: courteous, exact, dry; the politeness is the threat. **The Hegemony**: blunt, heavy, workmanlike.
- **The bounty ace** (a rogue): greedy, cheerful, insulted to the last. The **Reaver** says a line about the metal.
  Neither is remembered.
- **The Bloom does not speak** *(Proposal)*. But a squadmate it fuses goes on transmitting **their own last line of the
  run**, broken, once, and the others hear it.
- **Everyone else is silent** *(Ruling)*: anonymous wingmen, raiders, elites, bosses. A voice means a name.

### 3.3 What they remember *(Owner; the shape a Ruling)*
- **A deed**: `record.past`, at most four a pilot of either side, newest first: `what` (`got`: they shot them down;
  `fell`: were shot down by them; `lost`: a friend killed beside them; `let`: let go), `who` (you, or a pilot) and the
  callsign, `at` (the run), `front` (its number), `sector`, `kind` (the last blow's damage kind, said as slugs, a beam
  or a blast: the hit does not know the weapon) and `n`, how often. The same deed again raises `n` and takes the new
  date.
- **How long ago** needs a clock over campaigns: `war.flown`, runs banked at war; an old save starts it at its
  campaign's runs plus its history's. A front's name comes from its number, the current one or the history's five;
  older, only the sector is said. For **changing sides** the campaign keeps the side last flown for and since when.
- **What must be logged**: `pilotLog` gains `downed.who`, a list `felled`, the sector and the kind, all known where the
  blow lands (`world.js` `hurt`); `foldMet` and `settlePilots` turn them into deeds.
- **Size**: about 100 bytes a deed, 6.5 KB with all 16 pilots full. **Old saves**: no `past` reads as empty; the counts
  still speak ("two ships I've lost to you"), without when or where.
- **Forgotten**: a fifth deed pushes out the oldest not about you; a deed fades after 20 runs; a dead pilot's go with
  them.

## 4. What the words change *(Owner asked for more; each a Proposal)*
**What keeps it honest** *(Ruling)*: a new module, `src/sim/story.js`, decides what happens (from the deeds and a
`story` fork of the sector's seed, always the same draws); the world acts on it; the radio only reports. Nothing in the
fight reads the radio. A mechanic always has its line, a mark on the ship and its place in the log, so talk with no mark
is only talk. You answer by flying: no new key.

### 4.1 A score to settle
- **Trigger**: a rival arrives whose latest fall was to you, or to a squadmate flying here. A squadmate swears too: at
  the rival who shot them down or killed a friend beside them. One oath a side in a sector.
- **In the sim**: they take the sworn pilot as their quarry above their habit whenever they see them, as a hunter does
  you, and do not break off, as a stubborn one does not: two behaviours the game has, with no more hull, fire or skill.
  A sworn mate goes for that rival within their roam. If the squadmate a rival wants is not here, they only talk.
- **You see** the hail's card, and `SWORN · YOU` or `SWORN · KITE` under their nameplate.
- **Difficulty**: on you, the hunter the harness already flies; on a squadmate, a rival off you and that mate at risk.

### 4.2 The nemesis
- **Trigger**: at the bank, the living rival with the most dealings with you (downings either way and quarter given),
  from two. One at a time.
- **In the sim**: they get a **title** from what you have done to each other, are drawn before any other rival with a
  score, lead their flight, and go on to the next front (in one of its three veteran places). At least a regular, they
  grow by experience as any pilot does. They live through your first two victories; **the third is the last.**
- **You see** the title on the card, nameplate, War tab and dossier; at the end, last words of their own, a line in the
  war's history, and a painted **bar on your ship** (six at most).
- **How often** (the war's model, 40 careers of 30 runs): 9 in 10 have one, the first at about run 10, met about 5 times
  in 30 runs, finished in every other career. Rival flights PR 2 raises all of it.

### 4.3 A duel, and quarter
- **The duel. Trigger**: a rival with a history and steady nerve (0.5 or more), alone and not sworn, about one in three.
  **You accept** by hitting them within 20 s, before you or your wing down anyone else. Your wing then leaves them to
  you (more strictly than an ace, which it joins once you target it), and they fight only you and never break off. **It
  is off** if you down anyone else, your wing hits them, or you stay 1,400 away for 8 s. The wave does not stop: the
  cost is flying under its fire with your guns on one ship. **The reward** is `50 × the sector` credits. Letting it pass
  costs nothing.
- **Quarter. Trigger**: a rival breaking off hurt on their nerve (today once a sector, and only a nervous one) asks to
  go, half the time; never one sworn or a nemesis. **You accept** by leaving them unhit for the 4 s they already fly
  away holding fire; your wing holds off too, and they jump out. Hit them, and it is today's fight.
- **What quarter is worth**: no kill or points, half a downing for the war (`MOVES.rivalLet` 3, against 6), out three
  runs. And a debt, paid once: next time they hold fire on you for 30 s, or until you hit them.

### 4.4 A call for help, and trust
- **Trigger**: a mate goes under half hull with the one who did it still on them. One call open at a time, one a mate a
  sector. The attacker is marked `ON KITE` for 12 s; **you answer** by hitting or downing it in time.
- **Trust** (`trust`, 0 to 3, on the pilot, 0 in an old save) rises by one a sector at most, and falls by one only if
  nobody came and they were shot down for it.
- **What it changes**: a mate at 2 or more, once a sector as your hull goes under 35%, drops their fight and guards you
  for 8 s, by the guardian's own rule. Never better aim or more hull. At 0 a mate flies as today.

### 4.5 The warning
- **Trigger**: an enemy whose quarry is you closes within 400 from behind, out of view, with a mate within 600 of you,
  who calls it after 0 to 1.5 s by their reflexes. One in 25 s; checked four times a second.
- **You see** its edge arrow and radar mark pulse amber for 3 s. The builder measures how long before its first shot,
  and drops the mechanic if that is under a second. It changes only what you know.

### 4.6 The bands
None is loosened. **The war's pace** is touched by §4.2 and §4.3 only, and barely: in the war's own model
(`tests/warpace.test.js`, copied and patched for this spec) ordinary play takes 9.55 runs today, 9.54 with the nemesis,
9.48 with quarter given to everyone who could ask and 9.47 with both (6 to 10 allowed), and weak play loses 17 wars of
30 in every case (over 15 needed). Re-measured in their PRs.

- **The rival's time to kill** (`RIVAL_FLOOR`) and threat: the reference pilot fights alone and never gives quarter, so
  only the oath reaches it (no breaking off). Measured with it on.
- **Rival flights' ceiling *K***: the oath and a leading nemesis are inside it. A duel is your choice: reported, not
  held.
- **The squad bands** (closest: 0.904 against 0.9, 1.999 against 2.0): only trust and the warning reach a sector with no
  rival. A squadron at full trust is measured paired, seed by seed, as the guardian was; if its fire moves past the
  error the 8 s shorten, and if that is not enough trust becomes words only.
- **A sector with no rival and no squadmates plays out exactly as today** (tested).

**Left out**: rivals who defect in mid-run, squadmates who disobey or quit (it punishes a weak pilot), trust that
sharpens aim (no room in the bands), rivals calling reinforcements (relays do), choosing a reply (needs a key).

## 5. Writing
**Style.** Spoken, not written. Squadmates 60 characters at most, rivals 90. One idea a line; the joke or the chill
comes last. A line may invent colour, never a fact of the fight. They/them for every pilot (three of today's lines say
"he", and go). No real-world places, faiths, brands or dates; nothing from any film. No swearing, and nothing cruel
about bodies or families: cold is distance, not relish. Your ship never speaks, and everyone has noticed.

**The bank** is the appendix: 399 finished lines (263 squad, 122 rivals, 14 others), ten titles, ten exchanges. A test
checks every line: its length, no "he" or "she", its facts known, its placeholders filled, no two alike. The full
trigger list is the appendix's headings; relaunch, guard and grudge keep today's lines without the "he".

## 6. What the display must do
**From the message log** (the screens spec owns its look; its mock-ups already show most of this):

1. A speaker's **name, side colour and mark**, the mark differing by shape too; a star for a rival with a history, the
   title beside a nemesis's name.
2. **An exchange stays together**, in order, never split by a system line, and leaves as one.
3. **How long**: a line 6 s, a rival's 8 s, an exchange until 6 s after its last turn. Room for four spoken lines of up
   to two rows (90 characters).
4. **Load**: about 3 spoken lines a minute, never over 8 but for a downing or a story. Crowded, drop a system line, not
   a turn.
5. **A bigger showing for a story hail** (sworn, nemesis, duel, quarter): the centre band, name, title and line, about 3
   s, two a sector at most, and in the log as well. A warning about a boss or a lock wins the centre.
6. A broken look for **the echo**, in the Bloom's colour under the lost pilot's name. **No portrait** *(Ruling)*: the
   mark is enough at this size. A screen reader hears each line once, name first.

The log gets a `callout` event: `{ key, exchange, turn, id, name, title, side, story, text }`.

**Elsewhere** *(Proposal)*. *The run-over screen*: if a rival shot you down, their line, large, with their name; under
it at most three facts of the night ("Anvil lives. Kite shot them down."), carried by `endRun`'s summary. *The War tab*:
the nemesis at the head of the rival pilots with the title and the score; a mark on rivals sworn to you or a squadmate;
finished nemeses in the history. *The dossier*: "Remembers", up to four lines ("Shot down by you at the Varga Gulf,
sector 8, two runs back"); for your own pilots also their background and how far they trust you.

**A radio blip** *(Proposal)*: none for ordinary lines, as ruled on 2026-12-07 (every short tone already means
something). One for a story hail, which asks for your eyes: two low soft notes, a chime for the Compact and a hammer on
plate for the Hegemony, well away from the lock and missile tones.

## 7. Tests and performance *(Ruling)*
- **Talk changes nothing**: a sector with the radio on, silenced, and with another `heard` ends identically; the same
  seed and save say the same lines, and a retry brings the same story.
- **Selection** (§2.3, over many seeds; every trigger has a line for every kind of pilot), **memory** (each deed through
  a run, a planet's legs and the bank; merged, faded, pushed out; an old save read whole) and **each mechanic's**
  trigger, effect, limit and end.
- **Performance**: a line is chosen a few times a minute, never per frame; the warning's check allocates nothing; the
  bars are paint. The perf tests run.

## 8. PR plan *(Ruling)*

| PR | What | Size, model | When |
|---|---|---|---|
| 1 | Voices for the squad: layers, facts, selection and its memory, the appendix's squad lines, the measuring tool | full, Opus | now; today's feed can show it |
| 2 | Memory: who shot whom down, deeds, the clock, old saves, the dossier and War tab lines | full, Opus | after 1 |
| 3 | Rivals on the air: hails, exchanges, the ward, the ace, the Reaver, the echo, the hail's card and tone, the run-over line | full, Opus | after 2 **and** the message-log build |
| 4 | The score to settle and the nemesis, the hull bar | full, Opus | after rival flights PR 2 |
| 5 | Help, trust and the warning | full, Opus | after 1; not beside any build on the squad bands |
| 6 | The duel and quarter | full, Opus | after 4 |
| 7 | More lines: the squad's part doubled, the owner reading them in the PR | small, Opus | any time after 3 |

One at a time (they share `world.js` and `radio.js`), and PRs 4 and 6 never beside a rival flights PR. Rival flights PR
3 keeps its survival odds and Encounters; **its callouts and radio move here**, to PR 3. A changelog fragment, checklist
lines and a Built section each; a **minor** version bump: new behaviour, and old saves read unchanged.

## For the owner
1. **All the mechanics of §4, or a shorter list?** *Recommended: all, in the order above.* Stopping after PR 3 gives the
   whole chat overhaul with no change to the fight. If one goes, cut the duel.
2. **May a nemesis survive until you have beaten them three times?** *Recommended: yes*, or a dice roll ends the story.
3. **Should letting a rival go count in the war?** *Recommended: yes, half a kill* (3 against 6), so mercy is a choice.
4. **Should trust ever change how a squadmate fights?** *Recommended: only the one rescue a sector*; the squad's
   difficulty has almost no room for better aim.
5. **Is the Bloom's echo right?** *Recommended: yes*: it never speaks, and a pilot it takes repeats their last words.
6. **A short tone for a story hail?** *Recommended: yes, that one only*; ordinary lines stay silent, as ruled before.
