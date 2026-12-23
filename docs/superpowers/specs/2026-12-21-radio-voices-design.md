# Voices on the radio

Squadmates with something to say, rivals who remember you, and what it changes in the fight. Drafted 2026-12-21 from the
owner's requests of that day; **approved by the owner on 2026-12-21** with the recommended answers. Builds on `2026-12-07-squad-voices-design.md`,
`2026-11-26-war-campaign-design.md` (§2, §3), `2026-12-08-rival-flights-design.md` (its PRs 2 and 3 still to build) and
the screens spec (`2026-12-21-run-over-and-messages-design.md`, branch `spec-screens`, itself a draft). The finished
lines, ten exchanges and the builders' notes are in `2026-12-21-radio-voices-lines.md`: **read that first to judge the
voices.** Marks: *(Owner)* decided by the owner; *(Proposal)* awaits approval with this spec; *(Ruling)* a detail this
spec settles. Numbers in a proposal are starting points the builder measures.

## Intent
*(Owner, 2026-12-21)* "The pilot chat is very repetitive. A certain pilot always says the same thing on a new wave."
"Spec the enemy pilots into our chat as well... they know when they downed you last, when x downed them last, seeking
vengeance. If it achieves anything also chat." "Overall just want the chat content overhaul." "Feel free to build more
mechanic behind the chats."

Not here: the log's look (the screens spec's), voice audio, a key to answer with, rivals who change an ordinary sector.

## 1. What it is today
Read from the code on main after #249, and measured (§2.4).

- **The same pilot opens every sector.** All your mates warp in on the same instant, in the order you picked them, and
  each asks to speak. The radio keeps 3.5 s between lines, so the first pick speaks and the rest are dropped, every
  time, from a pool of two or three lines. That is the line you keep hearing.
- **A habit's pool replaces the others** (`radio.js` `poolFor`): a wingmate has 2 arrivals and 2 all-clears, however
  bold or shaky. There are 112 lines in all.
- **Nothing is remembered.** A pilot avoids only their own last line, and the radio is made anew for every sector and
  every leg of a planet sector.
- **Kills drown the rest**: 88% of what was said in 18 recorded sectors. `clear` is said once a sector, not each wave
  (`payClear`), and no line marks a new wave: what you hear then is a kill.
- **Only squadmates speak**, in the sectors a wing flies: about 2 of an ordinary run, 4 of a deep one. **Rivals are
  silent and rare**: 0.63 met a run (the war's model) until rival flights PR 2. A record keeps counts only
  (`record.you`), and a downing "by you" or "by another", not which squadmate.

## 2. Your squadron
### 2.1 A voice made of layers *(Proposal)*
A pilot's voice is **everything true of them**, not one pool: their **habit** (as today), their **temper** (bold, shaky
or neither, by today's rule) and a **background** drawn once from their seed, so nothing is saved. Compact: raised in a
**choir**, among **charts**, at **cards**, in an orbital **garden** or on the **stage**. Hegemony: from the **yard**, a
**galley**, a **mine**, the **ledger**, or a writer of **letters** home. A line may come from any layer, and a pilot who
flew your wing keeps their background when they hail you from the other side.

### 2.2 Lines from facts *(Owner; the list a Proposal)*
A line may ask for facts and is offered only when all are true: the twist, the place, whose space, the front line, your
capital, the wave's make-up, runs flown with you, back from recovery, just promoted, a streak, who saved whom, who is
missing, a flawless sector, a rival's name and what is between you. A fact line is three times as likely as a general
one, a personal one twice. The few facts the sim does not have yet are listed in the appendix's builders' notes.

### 2.3 Never the same line twice *(Proposal)*
- **Not twice in a run.** A line heard this run is out of the draw. If nothing else fits, nobody speaks; only a downing
  and a story line (§3, §4) may fall back on the one heard longest ago.
- **A memory across runs.** The last 800 lines heard are saved (400 until PR 8), and unheard ones go first, then the one heard longest
  ago. The small talk (kills, waves, arrivals, hits, coming back) stays silent rather than repeat the last three runs.
- **Saved cheaply** *(Ruling)*: `progress.heard`, one string, four characters a line (a hash of its words) with a mark
  between runs, 3.3 KB at most. A reworded line counts as new; a save without it starts empty; a test refuses a hash
  clash.
- **Turns**: when someone speaks for the wing (an arrival, a wave, a clear, a loss), it is whoever has spoken least. An
  arrival is one call for the whole wing, not one a mate.
- **Silence is a choice**: arrivals are said 7 times in 10, waves 5, clears 7, plain kills 1 in 8. Never over eight
  lines in a minute or three in ten seconds; a mate's death is always heard.
- **The radio lasts the run** *(Ruling)*: what was heard and who has spoken pass from sector to sector and leg to leg;
  its clocks do not, as the sim's time starts again.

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
repeating; the number of lines decides how long it stays fresh. So a words-only PR later doubles the squad's part. PR 1
commits the measure (`tests/tools/radiorepeat.mjs`, with its recordings) and a test: no repeat inside a run, at most 60
in ten ordinary ones.

## 3. Rivals on the air
### 3.1 When they speak *(Owner; the odds a Proposal)*
- **A hail** as they arrive, from the strongest thing between you: sworn, a debt, a score with you, one with a
  squadmate, your changing sides, else their own voice. The first history in a sector gets the centre; any other rival's
  is said in the log.
- **In the fight**, once a sector each: a taunt (one rival in three), a hard hit (a quarter of their hull in 3 s, one in
  two), breaking off (one in two). Always: a flight mate lost, a squadmate of yours or you shot down, last words. Now
  and then, after a hail, a remark that you never answer.
- **Last words never promise**: whether a pilot lived is rolled only when the run banks, and the run-over screen says
  it. One who burned may mention a pod; one who broke up may not.
- **From the ward** *(Proposal)*: once a run at most, entering a sector of theirs, a rival you know who is recovering
  calls anyway. It costs the fight nothing and keeps a rare enemy present. `castFor` passes these pilots apart from the
  cast, so they can never be drawn to fly.
- **Exchanges** *(Owner)*: two or three lines, written whole so they always make sense, between a rival and the
  squadmate it concerns, or your silence; the turns about 1.8 s apart, then 8 s of quiet. Only a downing cuts in; a
  speaker shot down does not finish. One a sector.

### 3.2 The voices *(Proposal)*
- **The Compact**: courteous, exact, dry; the politeness is the threat. **The Hegemony**: blunt, heavy, workmanlike.
- **The bounty ace** (a rogue): greedy, cheerful, insulted to the last. The **Reaver** says a line about the metal.
  Neither is remembered.
- **The Bloom does not speak** *(Proposal)*. But a squadmate it fuses goes on transmitting **their own last line of the
  run**, broken, once, and the others hear it.
- **Everyone else is silent** *(Ruling)*: anonymous wingmen, raiders, elites, bosses. A voice means a name.

### 3.3 What they remember *(Owner; the shape a Ruling)*
- **A deed**: at most four a pilot of either side, newest first: they shot someone down, were shot down, lost a friend,
  or were let go; with whom, which run, which front and sector, and by slugs, a beam or a blast (the hit does not know
  the weapon). The same deed again raises its count and takes the new date. Only a named pilot or you can be behind one.
  Its shape, and what must be logged for it, are in the appendix's builders' notes.
- **Across campaigns**: the war counts the runs you have flown in it, so a line can say how long ago; a front older than
  the history's five is only "sector eight"; and it keeps the side you last flew for, for **changing sides**.
- **Size**: 6.5 KB with all 16 pilots full. **Old saves**: no deeds; the counts still speak ("You shot me down once").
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
  If the squadmate they want is not in the sector (or sits in your capital's bay), they only talk.
- **A sworn mate** goes for that rival whenever within their roam, ahead of an attacker or a hunt, behind a guard or the
  leash. They still break off as they do today, and an escort or a defend keeps its own orders.
- **You see** the hail's card, and `SWORN · YOU` or `SWORN · KITE` under their nameplate.
- **Difficulty**: on you, the hunter the harness already flies; on a squadmate, a rival off you and that mate at risk.

### 4.2 The nemesis
- **Trigger**: at the bank, the living rival with the most dealings with you (by the record's counts: downings either
  way, and quarter given), from two. One at a time.
- **In the sim**: they get a **title** from what you have done to each other, are drawn before any other rival with a
  score, lead their flight, and go on to the next front whatever their tier (in one of its three veteran places). At
  least a regular, they grow by experience as any pilot does. Once named, they live through your first two victories
  over them; **the third is the last.** A squadmate's kill or a death you had no part in counts for nothing: they come
  back.
- **If you change sides**, the title sleeps while they are a colleague (they may even fly your wing) and wakes if you
  change back; meanwhile the new enemy may earn one.
- **You see** the title on the card, nameplate, War tab and dossier; at the end, last words of their own, a line in the
  war's history, and a painted **bar on your ship** (six at most).
- **How often** (the war's model, 40 careers of 30 runs): 9 in 10 have one, the first at about run 10, met about 5 times
  in 30 runs, finished in every other career. Rival flights PR 2 raises all of it.

### 4.3 A duel, and quarter
- **The duel. Trigger**: a rival with a history and steady nerve (0.5 or more), the only named rival left flying, sworn to
  you or to nobody, about one in two *(widened by the owner, 2026-12-22: it was about one in three, and never one sworn)*. **You accept** by hitting them within 20 s. Then your wing, your called strikes and your
  capital's guns no longer count them as a target, a stray hit aside, and they fight only you and never break off. **It
  is off** if you down anyone else, or stay 1,400 away for 8 s; what your wing downs does not matter. The wave does not
  stop: the cost is flying under its fire with your guns on one ship. **The reward** is `50 × the sector` credits.
  Letting it pass costs nothing.
- **A one on one with one sworn to you settles the oath** once one of you downs the other in it: they do not swear over
  that fall. Let pass or called off, the oath stands.
- **Quarter. Trigger**: a rival pulling out of the fight, on their nerve or their flight's order, under half their hull,
  asks to go *(widened by the owner, 2026-12-22: it was only a nervous one breaking off, half the time)*; never one sworn
  or a nemesis, and once each. **You accept** by leaving them unhit for the 4 s they already fly
  away holding fire (what was in the air when they asked does not count); your side stops firing on them. Then they
  jump, as an intercept's courier does, and count as gone for the wave. Hit them, and it is today's fight.
- **What quarter is worth**: no kill or points, half a downing for the war (`MOVES.rivalLet` 3, against 6), out three
  runs. And a debt, paid once: next time they hold fire on you for 30 s, or until you hit them.

### 4.4 A call for help, and trust
- **Trigger**: a mate goes under half hull, and whoever hit them last did so within 3 s and is within 600 of them. One
  call open at a time, one a mate a sector. The attacker is marked `ON KITE` for 12 s; **you answer** by hitting or
  downing it in time.
- **Trust** (0 to 3, on the pilot) rises by one for a call answered, once a sector, and falls by one only if nobody came
  and they were shot down for it.
- **What it changes**: a mate at 2 or more, once a sector as your hull goes under a third, drops their fight and guards
  you for 8 s, by the guardian's own rule. Never better aim or more hull. At 0 a mate flies as today.

### 4.5 The warning
- **Trigger**: an enemy whose quarry is you closes within 400 from behind (more than 110° off your nose, whatever the
  camera shows), with a mate within 600 of you, who calls it after 0 to 1.5 s by their reflexes. One in 25 s; checked
  four times a second.
- **You see** its edge arrow and radar mark pulse amber for 3 s. The builder measures how long before its first shot,
  and drops the mechanic if that is under a second. It changes only what you know.

### 4.6 The bands
None is loosened. **The war's pace** is touched by §4.2 and §4.3 only, and barely: in the war's own model
(`tests/warpace.test.js`, copied and patched for this spec) ordinary play takes 9.55 runs today, 9.54 with the nemesis,
9.48 with quarter given to everyone who could ask and 9.47 with both (6 to 10 allowed), and weak play loses 17 wars of
30 in every case (over 15 needed). Re-measured in their PRs.

- **The rival's time to kill** (`RIVAL_FLOOR`), threat, and rival flights' ceiling *K*: the reference pilot fights alone
  and never gives quarter, so only the oath and a leading nemesis reach them. Measured with both on, inside *K*. A duel
  is your choice: reported, not held.
- **The squad bands** (closest: 0.904 against 0.9, 1.999 against 2.0): only trust and the warning reach a sector with no
  rival. A squadron at full trust is measured paired, seed by seed, as the guardian was; if its fire moves past the
  error the 8 s shorten, and if that is not enough trust becomes words only.
- **A sector with no rival and no squadmates plays out exactly as today** (tested).

**Left out**: rivals who defect in mid-run, squadmates who disobey or quit (it punishes a weak pilot), trust that
sharpens aim (no room in the bands), rivals calling reinforcements (relays do), choosing a reply (needs a key).

## 5. Writing
**Style.** Spoken, not written. A squadmate's line is 60 characters at most, a rival's 72 with its names filled in, and
most are under 44. One idea a line; the joke or the chill comes last. A line may invent colour, never a fact of the
fight. They/them for every pilot (three of today's lines say "he", and go). No real-world places, faiths, brands or
dates; nothing from any film. No swearing, and nothing cruel about bodies or families: cold is distance, not relish.
Your ship never speaks, and everyone has noticed.

**The bank** is the appendix: 402 finished lines (263 squad, 124 rivals, 14 others), ten titles, ten exchanges. A test
checks every line: its length, no "he" or "she", its facts known, its placeholders filled, no two alike. The triggers
are its headings, and relaunch, guard and grudge, which keep today's lines without the "he".

## 6. What the display must do
The look belongs to the screens spec. This spec holds to its limits: 72 characters, three voice lines up at once, eight
a minute and three in ten seconds, exchanges of three lines kept whole and followed by 8 s of quiet, one centre hail a
sector for 3.5 s, news in a group of its own. Its message build comes first. What the content needs from it:

1. **`callout` events** as it asks: `what, id, name, text`, and `side`, `foe`, `rival`, `talk: { id, last }`, `hail`.
   Two more, each optional: **`title`**, a nemesis's, shown beside the callsign, and **`echo`**, a broken look in the
   Bloom's colour under the lost pilot's name.
2. **A turn may come late.** In a duel or quarter the last line waits on what you do; it starts a new block.
3. **Under a nameplate**, for as long as it is true: `SWORN · YOU`, `SWORN · KITE`, `DUEL`, `ON KITE`. The hail's card
   names which it is.
4. **The run-over screen's one quoted line** (`word: { callsign, side, text }`): the rival who shot you down, else a
   mate who came home. Its pilot news says **who** did it: "KITE shot down ANVIL. Anvil lives."

**No portrait** *(Ruling)*: the side's mark is enough at this size.

**Elsewhere** *(Proposal)*. *The War tab*: the nemesis at the head of the rival pilots with the title and the score; a
mark on rivals sworn to you or a squadmate; finished nemeses in the history. *The dossier*: "Remembers", up to four
lines ("Shot down by you at the Varga Gulf, sector 8, two runs back"); for your own pilots also their background and
trust.

**A radio blip** *(Proposal)*: none for ordinary lines, as ruled on 2026-12-07 (every short tone already means
something). One for the centre hail, which asks for your eyes: two low soft notes, a chime for the Compact, a hammer on
plate for the Hegemony, well away from the lock and missile tones.

## 7. Tests and performance *(Ruling)*
- **Talk changes nothing**: a sector with the radio on, silenced, and with another `heard` ends identically; the same
  seed and save say the same lines and bring the same story.
- **Selection** over many seeds, with a line for every trigger and every kind of pilot; **each deed** through a run, a
  planet's legs, the bank and an old save; **each mechanic's** trigger, effect, limit and end.
- **Performance**: a line is chosen a few times a minute, never per frame; the warning allocates nothing; the bars are
  paint. The perf tests run.

## 8. PR plan *(Ruling)*

| PR | What | Size, model | When |
|---|---|---|---|
| 1 | Voices for the squad: layers, facts, selection and its memory, the wing's one arrival and the new calls, the squad's lines but those of PRs 2 to 5, the measuring tool | full, Opus | after the screens spec's message build (it only needs today's chat, so it could start sooner if that one waits) |
| 2 | Memory: who shot whom down, deeds, the clock, old saves, the dossier and War tab lines, the squad's lines about the past | full, Opus | after 1 |
| 3 | Rivals on the air: hails, exchanges, the ward, the ace, the Reaver, the echo, the hail's tone, the run-over line | full, Opus | after 2 and the screens spec's run-over build |
| 4 | The score to settle and the nemesis, the hull bar | full, Opus | after 3 and rival flights PR 2 |
| 5 | Help, trust and the warning, with their lines | full, Opus | after 1 (better after 3); not beside any build on the squad bands |
| 6 | The duel and quarter | full, Opus | after 4 |
| 7 | More lines: the squad's part doubled, the owner reading them in the PR | small, Opus | any time after 3 |

One at a time (they share `world.js` and `radio.js`), and PRs 3, 4 and 6 never beside a rival flights PR or the bounty
ace's build, which works on the same pilot code. Rival flights PR 3 keeps its survival odds and Encounters; **its
callouts and radio move here**, to PR 3. A changelog fragment, checklist lines and a Built section each; a **minor**
version bump: new behaviour, and old saves read unchanged.

## For the owner *(answered 2026-12-21: the recommendation in each)*
1. **All the mechanics of §4, or a shorter list?** *Recommended: all, in the order above.* Stopping after PR 3 gives the
   whole chat overhaul with no change to the fight. If one goes, cut the duel.
2. **May a nemesis survive until you have beaten them three times?** *Recommended: yes*, or a dice roll ends the story.
3. **Should letting a rival go count in the war?** *Recommended: yes, half a kill* (3 against 6), so mercy is a choice.
4. **Should trust ever change how a squadmate fights?** *Recommended: only the one rescue a sector*; the squad's
   difficulty has almost no room for better aim.
5. **Is the Bloom's echo right?** *Recommended: yes*: it never speaks, and a pilot it takes repeats their last words.
6. **A short tone for the centre hail?** *Recommended: yes, that one only*; ordinary lines stay silent, as ruled before.

## Built: voices for the squad (PR #278, branch `radio-voices`)

§2 as written, for squadmates only. The lines are `src/sim/voices/lines.js`, the facts `facts.js`, the backgrounds
`background.js`, the saved memory `heard.js` (`progress.heard`), and the choosing `src/sim/radio.js`.

**Measured** (200 careers of ten runs, `tests/tools/radiorepeat.mjs`; and 8 careers flown whole in the sim by a bot, old radio
and new on the same seeds, `tests/tools/radiorun.mjs`):

| Ten runs of | | Lines said | Repeats inside a run | Repeats over the ten |
|---|---|---|---|---|
| Ordinary play, replayed | before | 223 | 100 | 187 |
| | target | | 0 | at most 60 |
| | **built** | 159 | **0** | **59** |
| Deep play, replayed | before | 483 | 282 | 442 |
| | **built** | 296 | **0** | 165 |
| Ordinary play, flown by a bot | before | 161 | 95 | 136 |
| | **built** | 98 | **0** | **28** |

The replay's rarer moments (hits, saves, bosses) come at assumed odds (`tests/radiokit.js`), so a player's own count will
differ; the flown runs have a bot that never dies until its last sector. §2.4's recording had no guardian or
grudge-holder in it, so its figures (today's and the prototype's) leave out their calls; the built rows count them, which
is why they stand near the limit of 60 and above the prototype's 47.

**Rulings while building**
- Which PR a line is for: the help, warning, trust and memory lines are not in yet, nor a mate's lines as a rival arrives
  (PR 3 owns that moment). "A rival falls" is in, and is also said when you down them.
- A streak, a count, your spree and a boss's fall are calls of their own, with the appendix's fact lines under kill and boss
  as their words. A boss's fall is said 4 times in 10: the all-clear comes in the same moment, and one is said.
- No approved line was reworded. The guard, grudge and relaunch lines are today's, as sentences, and "I see him, lead" is
  "I see them, lead".
- **Some lines the appendix gives as general state something**, so they ask for it: "You're clear, lead" that nothing near
  is heading for you, "Your six is clear" that nothing is behind you, "Got the one on your tail" that it was there, "One of
  them guessed right" that a shot did it and not a rock, "You're on fire" that the hull is low enough to burn, and some
  twenty more (every `needs` in `lines.js`).
- A wave's sniper, minelayer or leader is called only if it comes in with the wave's first group.
- "Just promoted", "back from recovery" and "they saw you fall" are kept as each pilot's `last`, written as a run banks.
  Clocks and deeds are PR 2's.
- A part shot off a ship is no kill to speak of. "One squadron, present and counted" needs all who launched to be flying,
  and "Not a mark on you" a whole hull.
- A mate fit but left behind for a run forgets how their last one with you went, so nobody is "back from the ward" late.
- A run in which nobody spoke does not count towards the last three.
- **The fight is unchanged**: 12 sectors of six kinds flown for two minutes on `main` and here gave the same events, ships
  and random numbers.

## Built: memory (branch `radio-memory`)

§3.3's memory, the dossier's part of §6 and the squad's lines about the past. Rivals say nothing yet. `src/sim/memory.js`
holds the deeds, the clock and what the radio and the dossier read of them.

**Measured** (200 careers of ten runs, `tests/tools/radiorepeat.mjs`, which now also asks for the new lines at assumed
odds): ordinary play 0 repeats in a run and **58** over ten (58.6 before; at most 60); deep play 0 and 166 (164.5 before).

**Saved**: `deeds` on a pilot, `war.flown` and `war.lastSide`, `lost` and `with` on a dead squadmate. All 16 pilots with four deeds
each come to about 7 KB of JSON, under 10 KB with every field at its longest; the rest under 1 KB. A save from before
loads unchanged (`tests/fixtures/save-before-memory.json`, written on `main`).

**Rulings while building**
- A squadmate's word as a rival arrives is built here, not left to PR 3 as PR 1 ruled: it is a line about the past. Only
  a mate with a deed between them and that rival says anything, "I know that paint" and "Everyone act natural" included,
  so an unknown rival still arrives in silence. It is asked from when they finish jumping in until the air is clear of
  the arrival's or the wave's call, for at most `RADIO_GAP`. PR 3's hail comes before it.
- The appendix's "shot them down before" is the rival having shot the speaker down ("put me in the ward"), and "they
  shot it down before" the speaker having shot the rival down.
- "A friend avenged" is said by a mate whose own deed says that rival killed their friend.
- A squadmate missed is one killed in a run they flew with you, in this campaign. "{who}'s slot is empty" is said only
  while a place in your squadron is unpicked, by a mate who flew that run with them (the dead keep their ids, `with`), and
  no mate names a lost friend whose callsign another pilot now flies under.
- "The side you last flew for" is kept as `war.lastSide`; the run it changed is not, as nothing reads it.
- A rival's lost friends are those of their own flight, and a flight is one pilot until rival flights PR 2.
- Deeds hold the damage kind (`kinetic`, `energy`, `explosive`) for the hails of PR 3. A deed of letting go comes with
  quarter (PR 6).
- The War tab's lines are the dossier's "Remembers" there; its sworn mark and nemesis come with PR 4. Trust comes with PR 5.

**How often it is heard: seldom.** The bot's careers (`tests/tools/radiorun.mjs`, 120 runs) met about two dozen rivals
and none came back to a mate who remembered them, so none of the new lines was said. With met rivals brought back
(`--return`) they read as intended. Rival flights PR 2 (more rivals, more often) is what would let this be heard.

## Built: rivals on the air (branch `radio-rivals`)

§3.1 and §3.2 but what belongs to later PRs, the hail's tone and the run-over line of §6. `src/sim/voices/rivals.js`
holds the lines, exchanges and odds, `onair.js` who speaks when; `radio.js` chooses among them under the same gaps, limits
and no-repeat rule as the squad's. The fight is unchanged, and tests keep it so.

**The owner, 2026-12-22**: a guardian's "on the one shooting at you" is said half as often (odds 1/2, in this PR); the
extra lines (PR 7) are the next radio build.

**Rulings while building**
- A rival's line is never said twice in a run; with nothing unheard left for them the moment passes in silence.
- Your death is as urgent as a mate's, so their word on it is said. A rival already gone when their bolt lands says
  nothing.
- A squadmate whose line with a rival opens an exchange says it there, in place of "as a remembered rival arrives"; with
  the sector's exchange had, the hail comes first and the mate's word after it, as PR 2 ruled.
- A line that a long callsign would carry past 72 characters is not offered to that speaker.
- The answer to a hail waits for the card to go (3.6 s); one that is said sooner sends the card's line to the log first.
- The ward: a rival you have a history with who is recovering, once a run, 6 s into a sector of their side's space.
- The run-over line: the rival who shot you down, else the last thing said of what was done (the sector cleared, a boss or
  rival down, a count) by a squadmate who came home, else nothing.
- Left out, with the PRs they belong to: a sworn score, a debt, the duel, quarter and the nemesis (exchanges 4, 5 and 10).
  The lines of a flight's leader are not written in; "a flight mate lost" is built and cannot happen until rival flights
  PR 2 flies more than one.
- "We met at {there}" and "I put you down {since}" were renamed from the appendix's one place and time, so your downing of
  them and theirs of you each name their own.
- §6's pilot news saying who did it was not part of this PR.
- The Bloom does not speak: a rival it has turned or taken is silent while it has them.
- "Good shot", "Oh. Well flown." and the hit lines need the blow to be yours or your side's.
- "Looks empty" needs the place unpicked (as "{who}'s slot is empty" does), "not flying today" a mate who did not launch,
  and "a long way from home" a sector that is neither navy's.
- A rival with nothing left unsaid between you hails in their own voice.
- A hail and last words cut in on the squad's small talk; a hail's words hold the card 2.5 s at least.
- On the centre's card a hail yields to every turning point of the fight (a boss inbound, LAST STAND, a sector clear): it
  is cut to the log rather than holding one back or pushing one out.
- "Only you turned up" needs nobody flying beside you; "a flight mate lost" needs the downing to be yours or your wing's,
  as every one of its lines answers you for it.
- The echo needs the taken mate to have said something in the run; one who never spoke sends nothing back (13 of 18
  takings echoed in scripted sectors, the other 5 had never spoken).

**Adding lines**: a line goes in its call's list in `rivals.js` or `lines.js` (an exchange in `EXCHANGES`); the tests hold
each to its facts, its length and no "he" or "she".

**Measured**: 200 careers of ten runs (`radiorepeat.mjs`): 0 repeats in a run, 58 of the squad's lines heard again over ten
(at most 60). Eight sets of ten flown runs (`radiorun.mjs`), with the wing in: rivals said 139 lines, none twice in a run,
26 heard again over its ten. On the base before the wing the squad said 766 lines with rivals on the air and 773 without.

**How often a rival is heard: in about 3 or 4 runs of 10** (28 of 80; from none in ten to seven), the bounty ace or a
Reaver in about 3 of 10. Who flies against you is not changed here: that is rival flights' job.

## Built: more lines (PR #285, branch `squad-lines`)

The squad's lines go from 258 to 531 (273 new), and rivals' last words from 7 to 19. Every new one is under "More lines
(PR 7)" in `2026-12-21-radio-voices-lines.md`, by call and voice. No approved line is changed, and no rule of the
radio's: who speaks, how often and the no-repeat memory are as built.

**Measured** (200 careers of ten runs, `tests/tools/radiorepeat.mjs`; and the same seeds flown whole, `radiorun.mjs`):

| Ten runs of | | Lines said | Repeats inside a run | Repeats over the ten |
|---|---|---|---|---|
| Ordinary play, replayed | before | 161 | 0 | 57.8 |
| | **built** | 203 | **0** | **23.5** |
| Deep play, replayed | before | 301 | 0 | 165.4 |
| | **built** | 420 | **0** | 147.5 |
| Flown by a bot, Compact, seed 1 | before | 119 | 0 | 46 |
| | **built** | 143 | **0** | **23** |
| Flown by a bot, Hegemony, seed 2 | before | 114 | 0 | 41 |
| | **built** | 152 | **0** | **35** |

The test's limit on ten ordinary runs is now 30 (it was 60). More is said, as fewer moments pass in silence for want of
a line: kills, streaks, counts and a guardian's calls most.

**Where the lines went.** Measured by call first: the repeats were in plain kills, saves of either kind, waves, bosses
and hits, and hardly at all in arrivals, which had lines enough. So arrivals got few, and the calls of one or two lines
(a streak, a count, your spree, a boss's fall) got several.

**Rulings**
- A line that says something was behind you, that a mate is beside you, that a shot did it or that the boss is no
  creature asks for that fact. No new fact was needed.
- A boss's fall knows nothing of what fell, so none of its lines says which.
- A stubborn pilot never breaks off, so has no lines for it or for coming back (tested).
- Deep play still hears much again, mostly anyone's lines for a kill, a save and a streak: the next words would go there.

## Built: plain lines (branch `plain-lines`)

The owner, 2026-12-22, on PR 7: approved but for three lines, and asked for more that are less "jokey", so the talk never
feels repetitive. 362 squad lines and 51 rivals' are new, all plain talk: every one is under "Plain lines (PR 8)" in
`2026-12-21-radio-voices-lines.md`, by call and voice. No earlier line is reworded.

**Measured** (200 careers of ten runs, `tests/tools/radiorepeat.mjs`):

| Ten runs of | | Lines said | Repeats inside a run | Repeats over the ten | Plain |
|---|---|---|---|---|---|
| Ordinary play | before | 203 | 0 | 23.5 | |
| | **built** | 195 | **0** | **1.9** | 76% |
| Deep play | before | 419 | 0 | 147.5 | |
| | **built** | 428 | **0** | **27.2** | 73% |

Flown whole (`radiorun.mjs`, ten runs each, squad and others together) 64 to 76% of what is heard is plain. The test's
limits are 5 and 32 repeats, and two squad lines in three plain.

**Rulings**
- A line with a joke, a boast or a turn of phrase is marked `wry` (earlier ones too); a plain line is twice as likely as
  a wry one like it (`PLAIN_WEIGHT`). Rivals keep their voice, so fewer of theirs are plain (38 to 70% flown).
- Plain lines say more of the fight, so there are new facts (facts.js): where a kill was from you, what it was, how many
  enemies are in sight, who is hurt, how far into the run. "In sight" counts what has arrived, so no such line says a
  wave is nearly over.
- Called less often: a mate's third kill (0.5 to 0.2), your spree (0.35 to 0.25), a grudge (1 to 0.6) and a guardian
  turning on your attacker (0.5 to 0.3). The last is the owner's number: with more lines it is seldom silent, so at 0.3
  it is heard about as often as it was after "half as often" (10.0 and 20.3 calls in ten runs, against 9.6 and 14.2; at
  0.5 it was about 16 and 29).
- The memory holds 800 lines, not 400; an old save loads as it is.

## Built: a score to settle and the nemesis (branch `radio-nemesis`)

§4.1, §4.2 and their share of §6. `src/sim/story.js` decides and is pure; the bank (`pilots.js`, `campaign.js`), the
flights (`seating.js`, `squad.js`), the pilots' heads (`ai.js`, `wing.js`) and the world act on it; `voices/onair.js`
says it. Nothing in the fight reads the radio: silenced, a sworn flight against a sworn wing ends the same, to the last
bit (tested). The 74 new lines (59 plain) and two exchanges are in the appendix, "A score to settle and the nemesis (PR 4)".

**The oath in the fight.** Sworn as the flight comes, nothing drawn, one a side a sector. One sworn to you holds the first of
the two places on you; one sworn to a squadmate keeps to them and is one of the two who may pick on yours, so no more
come for anybody than did. Neither breaks off alone. It is over, mark and all, once whoever it was sworn to is out.

**A duel, a battle, a flight** *(Rulings; the duel is newer than this design)*
- **A squadron duel** draws both rosters as it did; if whoever is sworn, or the nemesis, is among theirs, they lead it. A
  sworn rival does not pull out for a wound, but leaves with the rest when their side breaks. At most two pilots a side
  are out for it, and the nerve, are as built. Shot down in a duel counts as a victory over your nemesis; `GOT OUT` does not,
  and neither does pulling out.
- **A fleet battle, a capital raid, an objective and a planet's surface** bring no rival pilots, so nobody is sworn there and
  no nemesis comes.
- **A rival flight** is led by one sworn to you, else the nemesis, else as before. A nemesis still to be met is drawn first.

**Other rulings**
- A mate's oath waits for their turn in a squadron sector (the wing's turns, `pairs.js`); on a hold, an escort or a defend
  they keep their orders.
- A nemesis is not named in the bank that ended one, and none takes a title the war remembers (the Other One when no
  other is true and free).
- The run's news leads with the nemesis. The bank counts victories from the naming, not those before.
- One with a score to settle, or the nemesis, who does not lead speaks after their leader, in the log: no new centre card.
- The hail says their oath or title before anything else between you; with all of that said in the run, what it said before.
- After the last victory: their last words (always heard), eight seconds of nothing, then a squadmate.
- The bars are on the left wing where it is clearest; along the hull where the wing has no room (the Mattock has none, and
  the Bloom's growth can cover one). A dull terracotta: plain on the Compact's ivory, quiet on the Hegemony's graphite.
  From the chase camera they are almost edge-on: they are for the dock and for a ship seen from above.
- "Beaten 2 of 3 times" counts from the naming, as the lives do, so the dossier says "since named" and no line says "three".
- A rival is sworn to whoever they *last fell to*, even if they have shot that pilot down since, as §4.1 reads; so no line
  of an oath says "last time".
- One whose squadmate sits in your capital's bay as they arrive swears nothing and says nothing of it (§4.1 had them
  talk): the hail's own lines about a mate need one flying.
- A nemesis killed while the Bloom has them is finished all the same: no last words, a squadmate's line.
- The flight mind (`squad.js`) now holds two on you for those you draw off a mate as well: on main they came whatever the
  count, so two drawn and one covering made three. This holds with no oath too; no scripted flight or duel met it.
- "Leading a flight, you alone" is in; the appendix's *Unfinished* title comes with quarter (PR 6).

**How often** (`storyrates.mjs`, the war's model, 40 careers of 30 runs): at ordinary play a rival is sworn to you in 0.29
runs of flying alone and 0.50 with three mates picked, a mate swears back in 0.04; a nemesis in 39 and 40 careers of 40,
first at run 10, met 4.8 and 5.5 times, finished 0.72 times. Strong play: first at run 7 and 5, met 6.0 and 7.2, finished 1.18 and
1.68. Weak play: 16 of 40, met 0.6 times, never finished. The model credits every rival shot down to you, so it never
swears one to a mate.

**The bands, none loosened**

| | Before | Built |
|---|---|---|
| A war at ordinary play (6 to 10 runs) | 8.99 | 8.99 |
| Weak play loses (over 15 of 30) | 17 | 17 |
| Theirs under four fit, ordinary and strong (at most 20%) | 1.4%, 6.5% | 1.6%, 5.5% |
| Deaths a run, theirs, strong (at most 0.45) | 0.34 | 0.36 |
| `RIVAL_FLOOR`, threat | | the reference rival is stubborn and always on you: one sworn is met to the bit the same (tested) |
| Flights' *K* | 7 | 7: its model reads neither habit nor oath |

With nobody remembered every fight flown was the same as main's, step for step (`simtrace.mjs`, 32 scenarios, two seeds of 40 s: solo,
squadron with and without mates, and rivals).

**A flight with its leader sworn to you and a mate sworn to them** (`flightfight.mjs --sworn`, sector 8, 24 seeds): alone,
as before (average hands won 48 and 45 of 120, good 98 and 97). With three mates the fight is shorter (a flight of five: 77 s to 48 s
at average hands, 42 to 28 at good) and you go down more often: 19 of 240 fights before, 31 with it.

**A duel with the same** (`duelfight.mjs --sworn`, 192 a row; the design reports a duel, it does not hold it): good hands win
80% (74% before), average 57% (49%), weak 39% (30%); fewer end drawn; you are shot down more: 12%, 21% and 37% (before 8%,
16%, 22%), most for weak hands against veterans (69%, before 42%).

## Built: a call for help, trust and the warning (branch `radio-trust`)

§4.4, §4.5 and their share of §6. `src/sim/story.js` has the numbers and the pure rules, `src/sim/aid.js` flies them, `wing.js`
gives the one who comes for you their duty, and the pilot, the bank and the save carry trust. The world tells `aid.js` what happened;
the radio only says it: silenced, a flight with a call, an answer, a rescue and a warning in it ends the same, to the last bit (tested).
Nothing is drawn at random. The 164 new lines (151 plain) are in the appendix, "A call for help, trust and the warning (PR 5)".

**What you see.** Whoever is on a mate who called is marked `ON KITE`, in view and on its edge arrow, as a rival's prey already was;
the squad list says `NEEDS HELP`, and so does the news when the radio has no room for the line; the news says `YOU CAME FOR KITE · TRUST 2 OF 3`, or `· NOBODY CAME` on the loss. The one who comes
for you is named `KITE · GUARDING YOU`. The warned enemy's edge arrow and radar mark blink amber for 3 s. The dossier has a
Trust row. No centre card and no key.

**Where it leaves the design, and why**
- **The trigger** is a mate with no shield hit in the hull twice within 3 s by the same ship, not one under half hull: mates go
  under half in one squadron sector of 40, and are hit in the hull in two of five. Built as designed, it would hardly ever have been heard.
- **The rescue lasts 5 s, not 8** (§4.6's own dial): see the bands below.
- **The warning** is given as an enemy *comes inside* 400, not of one already there, and one in 90 s, not 25. At 25 s it came 5 to 8
  times a sector, and a third of the first shots followed it in under a second.
- Trust falls only for a mate *shot down* at least 4 s after they called: sooner, nobody could have come.
- A warning is not given of the ship that has just shot you: you know. Nor of one flying to its post, its bay or its gate.
- Your hit on their attacker answers; acid of yours already burning on it does not.

**How each fight takes it** *(Rulings)*
- **A squadron duel.** Calls, answers, rescues and warnings as anywhere; a pilot who gets out alive costs no trust. The design's
  own `ON KITE` and answer marks (a duel's rivals say who they are on) are unchanged, and a call shares them.
- **A rival flight, an oath, a nemesis.** A call may be about a named rival, and names them. A rescue goes before a mate's oath, for
  its 5 s. Words wait out a nemesis's hush, the mark does not.
- **A fleet battle.** The same, for your picked mates and against ships that fly on their own: never a capital's guns or parts.
- **An escort, a defend, a hold.** Calls and warnings, no rescue: they guard the charge.
- A boss is never the subject of a call or a warning; anonymous wingmen neither call nor come; nor does a mate still in a bay.
- A call, and the rescue, stay used on a planet sector's later legs. Trust
  earned counts at once: you came for them, and they can come for you in the same sector.

**How often**

| A fight, wing of three, full trust, 16 seeds | Calls | Answered by a pilot who goes / does not | Rescues | Warnings |
|---|---|---|---|---|
| Squadron sector, Compact (sectors 4, 8, 12) | 0.13, 0.13, 0.13 | five in six / a third | 0, 0.19, 0.19 | 1.3, 2.1, 1.9 |
| Squadron sector, Hegemony | 0.38, 0.81, 0.38 | nine in ten / a third | 0, 0.25, 0.06 | 1.4, 2.2, 2.3 |
| Duel (sectors 6, 10) | 1.5 to 1.7 | two in three / one in eight | 0.1 to 0.6 | 0.2 to 0.4 |
| Rival flight (sectors 6, 10) | 0.9 to 1.6 | three in four / one in four | 0 to 0.2 | under 0.1 |

Whole runs (`radiorun.mjs`, whose pilot goes for nobody in particular): to sector 4 to 10, 20 runs, 1.2 calls and 2.4 warnings a run,
no rescue; to 10 to 16, 10 runs, 2.6 calls, 5 warnings and 0.6 rescues. **From the warning to that enemy's first shot**: quarters 1.5,
2.0 and 2.7 s, 4 of 78 under a second; as many again never fired within 15 s.

**Repeats.** No line was said twice in a run in any of those 30, nor one of your squad's in the ten of a career. In the model
(`radiorepeat.mjs`): 1.4 again over ten ordinary runs (at most 5) and 30.7 over ten deep ones (at most 32); 79% and 77% plain.

**The bands, none loosened.** Full trust against none, the same flight and seed, 720 pairs (both sides, wings of 2, 3 and 4, sectors 4, 8
and 12, the first 90 s of the waves), your hull taken under a third in every one so that somebody always came, which is far more often than they do:

| The rescue | The wing's fire | |
|---|---|---|
| 8 s, as designed | ×1.020 ± 0.009 | past the error, so shortened |
| **5 s, built** | ×1.006 ± 0.010 | |
| 3 s | ×0.994 ± 0.009 | |

`squadmix.mjs` with every mate trusting you fully, modelled at ×1.06 of their fire (over the highest of any side and wing), every reachable squad,
no case failing:

| | Floor (0.9), no trust, full | Kill time (at most 2.0), no trust, full |
|---|---|---|
| Compact | 0.9015, 0.9007 | 1.9955, 1.9923 |
| Compact, with your capital | 0.9508, 0.9508 | 1.9386, 1.9363 |
| Hegemony | 0.9487, 0.9478 | 1.9789, 1.9754 |
| Hegemony, with your capital | 0.9277, 0.9260 | 1.9339, 1.9306 |

The tightest is now held by the suite (`squadbands.js`, `'regular+!'`). With 16 duels a side for each roster and pilot, full trust moves no win rate
by more than two duels of 32. Every fight with no squadmate, and every one with some in which nobody called, came or warned, is the same as
main's step for step (`simtrace.mjs`, 71 scenarios: 68 the same, the other three differing first in a call or a warning).

## Built: quarter and the one on one (branch `radio-duel`)

§4.3 and its share of §3.3, §4.2 and §6. `src/sim/story.js` has the numbers and who may, `src/sim/parley.js` flies them, and a ship
your side is to leave alone carries `terms`, which the wing, your called strikes, your capital's turrets, flares, the Bloom's allies of
yours, a call for help and a rival flight's mind read. The radio only says it: silenced, the fight is the same (tested). The draws are two
a rival, from the sector's `story` stream. The new lines are in the appendix, "Quarter and the one on one (PR 6)".

**What you see.** News lines; under the rival's nameplate `ONE ON ONE?`, `ONE ON ONE`, `ASKS QUARTER` or `HOLDING FIRE`; their line, and
for an ask or a call sometimes your pilot's answer (the appendix's exchanges 4 and 5). The dossier says `Let go by you ...` and `you let
them go`; the run-over screen `was let go, out 3 runs`. No new centre card (a debtor's hail uses the hail card, one a sector) and no key.

**Where it leaves the design, and why**
- **Its name is "one on one"** on screen and `parley` in the code, not `DUEL`: the squadron duel (`duel.js`) has that name.
- **A call comes 8 s after they arrive** (`CHALLENGE.after`), so their hail has been heard, once a sector.
- **The last of a flight may call**, as "the only named rival left flying".
- **Squadron duels have none of it**: nobody asks, calls or holds fire there, and a debt waits for the next meeting.
- **What was in the air**: no hit of yours counts until every shot of yours then flying, and every missile of yours after them, has had
  its life, and never sooner than a bolt's (1.1 s).
- **Your drone and flares leave** one who asks, calls or holds fire to your own hand, so they cannot answer for you.
- **One who owes you swears nothing at you**, to them or on their dossier, until the debt is paid.
- **A rival's last words are now always heard** (priority 3, was 2.5): the parley's own lines would otherwise hold them back.
- **The owed hail** is split: "You let me go. I dislike owing. Have a head start." and a second line naming the place, for length (72).

**How often** (`tests/tools/parleyrates.mjs`: who is met from the war's model, 40 careers of 30 runs, and 200 of those flights fought in
the sim by scripted hands with every draw made to come out, then scaled by the odds). **Both are very rare.**

| Hands, mates | Quarter asked a run | One on one called a run |
|---|---|---|
| average, 0 | 0.006 | 0.001 |
| good, 0 | 0.010 | 0.005 |
| average, 3 | 0.010 | 0.012 |
| good, 3 | 0.010 | 0.014 |

That is quarter about once in 100 runs and a call once in 70 or less often, under 0.2% of sectors. Why: a rival flies in about one
sector in nine; quarter needs one who breaks off on their nerve (below 0.5, and low on hull) and lives to; a call needs a lone rival with a
history, a steady nerve and no oath, and most with a history last fell to you and so are sworn. The odds cannot mend it (both at 1 would
about double quarter and treble the call): the triggers are the owner's to widen.

**The bands.** None changed. Fights with no parley are as before: `flightfight.mjs` and `duelfight.mjs` print the same lines as main. The
squad bands and the repeat model reach no rival. **The war's pace** was not re-modelled: at one quarter in 100 runs, worth 3 on a 100-point
line, it cannot move; `tests/warpace.test.js` holds as before.


## Built: quarter and the one on one more often (branch `parley-often`)

The owner, 2026-12-22: "Sure happen more often", to: any hurt rival who pulls out may ask to be let go, not only a nervous
one breaking off; a lone steady rival may call you out even with a score sworn against you; aiming for one of these moments
every few runs.

**The rules now**
- **Quarter**: a rival who pulls out, on their nerve or their flight's order (their own wound or the flight breaking), with
  less than half their hull (`QUARTER.hurt`), asks, every time (`QUARTER.odds` 1, was a half). Once each. Never one sworn or
  your nemesis. `rivalsquad.js` marks a ship its flight pulls out as `wing.js` marks a nerve break.
- **One on one**: the last named rival flying, with a history and a nerve of 0.5 or more, sworn to you or to nobody (a
  nemesis too), calls one time in two (`CHALLENGE.odds`, was a third), 5 s after they arrive (was 8: strong hands had often
  killed them by then; the hail's card, 3.5 s, is still clear, though an exchange begun by the hail may still be running). One sworn to a squadmate does not: it is that mate they came for.
- **The oath** (ruling): a one on one with one sworn to you that either of you wins settles it for good: their fall to you
  is marked `square` on the deed (memory.js, kept in the save; old saves have none), and `story.js owes` reads nobody in it.
  A later fall to you is a new score. Let pass or called off (you down another ship, or stay away), the oath stands and
  they fight on sworn. An unsworn rival beaten in a one on one may swear as before. A nemesis's victories count as ever.
- A rival let go still owes you, and swears nothing at you while they do. Squadron duels still have none of it.

**Lines** (new, all plain; the 51 approved lines are said as before beside them): in the appendix, "Sworn, and calling you
out".

**How often** (`parleyrates.mjs`, every flight of 40 careers of 30 runs fought, 1,000 of the deep ones; a "moment" is a
sector with an ask or a call; before is main at `b058f2e`)

| To sector | Quarter a run, before / now | One on one a run, before / now | A moment, one in N runs, before / now |
|---|---|---|---|
| 1 to 4 | 0.000 to 0.003 / 0.003 to 0.007 | 0.003 to 0.004 / 0.023 to 0.032 | 171 to 343 / 29 to 38 |
| 4 to 10 | 0.007 to 0.011 / 0.07 to 0.13 | 0.004 to 0.014 / 0.14 to 0.17 | 42 to 73 / 3.7 to 4.4 |
| 10 to 16 | 0.016 to 0.032 / 0.27 to 0.47 | 0.006 to 0.026 / 0.23 to 0.26 | 21 to 32 / 1.7 to 2.2 |

By sector: a moment in 1.0 to 1.3% of sectors to 4, 3.3 to 3.9% to 10, 3.5 to 4.5% to 16 (before 0.1 to 0.4%). What each
dial did, at 4 to 10: the flight's order alone about trebled the asks; the quarter odds to 1 doubled them; a call from the
sworn and the odds raised from a third to a half are most of the calls (about ten times); 8 s to 5 s matters only to strong hands (calls 75 to 135 in
300 fights); a hurt share of three quarters or a whole hull in place of a half added a tenth or so of asks and was not taken,
as the approved lines speak of a ship that is done. **Early runs stay rare**: a flight to sector 4 is 6% of sectors, and a
call needs a history. Reaching one in five there would need a trigger the owner has not agreed to (a call from a rival with
no history, or an unsteady one).

**The war's pace.** `tests/warkit.js` now lets rivals go (`spared`: every one who asks, at the rate above, of any who were
met, shot down or not without it: six in ten who ask would have been shot down had they not, measured in the sim) and
settles oaths.

| | Before | Now |
|---|---|---|
| A war at ordinary play (6 to 10 runs) | 8.90 | 8.65 |
| Weak play loses (over 15 of 30) | 17 | 17 |
| All bought from the start (6 or more; none under 4) | 6.21, 4 | 6.12, 4 |
| Theirs under four fit, ordinary and strong (at most 20%) | 2.1%, 10.2% | 3.6%, 14.0% |
| Deaths a run, theirs, strong (at most 0.45) | 0.25 | 0.25 |
| Sworn to you a run, ordinary and strong, flying alone | 0.31, 0.48 | 0.26, 0.22 |
| A nemesis met in 30 runs, ordinary and strong (moves by ±1 with the draws) | 5.1, 6.3 | 5.1, 6.8 |

**Oaths are fewer**, chiefly because one let go has not fallen to you and owes you: that follows from letting more go.
The bought-roster figure has little room (6.12 of 6).

**Flights and repeats.** `flightfight.mjs`, won of 360 fights a row, before and now: average hands 229 and 227, good 312 and
310; with `--sworn` 227 and 225, 303 and 303. The repeat model, which hears no parley: 1.4 and 30.7, as before.
The squad bands reach no rival.

**Not modelled**: that a person lets more or fewer go than the model's every one; a look at any of it in a browser.
