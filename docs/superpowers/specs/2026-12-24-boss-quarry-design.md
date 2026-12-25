# Bosses fight your whole squadron

**The owner, 24 December.** Asked whether bosses go for squadrons, or anything that attacks them, the answer was no: a boss's guns
and attacks went for you alone, and a wingman was hit only by what happened to pass through them. The proposal was that turrets take
whoever is close or hurting the boss, you first, and that big attacks go mostly for you and sometimes for a squadmate. *(Owner)*
**"Yeah I think some shots should still be targeted towards them like you said, otherwise wouldn't the game get easier where we can
sit it out and let the squads who never get targeted hurt the boss?"**

So: **the boss visibly fights the whole squadron**, and **hanging back while it does the work must not pay**. Fleet battles and raids
on capitals keep their own rules.

# 1. The rule

One module, `src/sim/bossquarry.js`, asked by every boss. Marks *(Ruling)* are mine to be judged by the owner.

**Small guns** (a boss's turrets) choose each for itself, every 1.5 s and as soon as its mark goes: of the ships in its sights, the
nearest, where *(Ruling)* your distance counts as 0.6 of what it is, and a ship's distance shrinks by up to half as it does more of
the recent harm to the boss (harm is half forgotten in 5 s). A wingman near a gun, or doing the hurting, draws it. With you out of
its sights it shoots at them.

**An aimed attack** (a broadside, a beam, a lunge, a spit) takes one mark as it starts and keeps it to its end:

- **You three times in four, a wingman one in four** *(Ruling)*, the wingman picked as a gun picks. The share never changes with
  how you fly, so no one way of fighting is rewarded or punished. The Carrier's flak alone goes for them one time in ten: its
  fighters are on them already, and with more it shot down more than one a fight; the Arsenal's waves one in eight (§2).
- **A wingman whenever you are out of its reach or unseen**, where it used to wait for you.
- **It comes on top of yours, not instead** *(Ruling)*: after an attack that went for a wingman in your place the boss rests one second,
  or as long as its next warning needs, and the time that attack took is made up from its rests after yours, at most half of each. The
  debt is the whole boss's, so a shard's outlives it. The Prism does not glide to a new place after a lance at a wingman, and after a
  rest cut short it glides the less far.
- **One fired with you out of its reach leaves it as ready for you** as if it had not been: only the next such one waits the whole rest.
- **A warning never changes hands.** If the wingman goes down, a shot already lined up goes off where they were; a charge, a lunge or a
  piece of debris is given up, as it is when it loses you. If they get out of reach first it is given up too. The next is then yours. An acid stream alone, once lit, goes
  off the way they were.
- **How far off its mark is counts for that mark**: a Dreadnought's broadside for a wingman rests, reaches and flies by their distance.

**With no wing nothing is chosen, drawn or kept**: a solo fight is the same, bit for bit. The draws have a stream of their own.

**It moves as it did**, by where you are: its course, its range and its turns are what you read, and a boss that chased wingmen would
leave you nothing to answer.

# 2. What each boss does with it

| Boss | Guns | Aimed attacks | Not aimed, so as they were |
|---|---|---|---|
| Carrier | turrets | hull flak | side flares; its fighters already chose for themselves |
| Dreadnought | turrets | each side's broadside, racks, beam | |
| Leviathan | | the charge and its lunge, spit | wake, spores |
| Ringfort | ring turrets | core flak | mines, pulse |
| Maelstrom | turrets | flung debris | well, pulse |
| Ovarch | | acid lob, stream | burst ring, births, eggs |
| Prism, its shards | | lance | |
| Arsenal | deck guns | each wave of missiles, each missile of its jammed doors, torpedo, rocket lane | |
| Ironmaw | | rail, spit, each saw's blade | jaws, machines, pulsers |

The Ringfort's fight is to be redrawn: it asks the rule in one place, as the others do. The Prism's lance and the Ovarch's stream
take a wingman only within 70° of dead ahead, so they never fire out of the back of a ship that faces you.

**What crosses a wingman now hurts them.** The beams, the rail shot, the blade, the stream, flung debris and the lunge passed through
everyone but you. They now strike any wingman they touch, as they do you, whoever they were meant for, and go on
to you: a wingman never stops what was coming at you. A piece of debris breaks only on you or on the one it was flung at.

**The Arsenal.** A wave is one attack, from its klaxon to its last missile, so a klaxon has one meaning. Its doors go by their clock
whoever is in reach: after a wave at a wingman in your place the next opens as the last lids shut (4.2 s, not 5.1 or 6), as no two
waves may be open at once; so only one wave in eight *(Ruling)* is theirs, as with one in four an average pilot took 7% less. A wave or a torpedo keeps after a wingman who gets out of reach, and flies on straight if they are down. A lost
hatch's turn goes by as it did, after a wingman's torpedo too. Jammed open, a missile at a wingman goes beside yours, not instead. The lane is laid at a wingman off its bow
as at you. **The side it opens its doors on, and its roll, stay by where you are**: which side you see is what you play by. The klaxon
sounds for every wave, as it tells you doors are open to be hit; `MISSILE` under your reticle counts only those after you, and a
wingman's wave, torpedo and lane are a line in the comms (`MISSILES ON TALLOW`).

# 3. Telling whose it is

- **For you: nothing changed**, sight, sound or word.
- **For a wingman**: the lamps, the charge glow, the line and the ring are where they always are, pointing at them. The centre card
  (`BEAM CHARGING`, `RAIL CHARGING`, `LEVIATHAN CHARGING`), the warning sound and the reticle's `BROADSIDE` stay away: a line in the
  comms says it instead, short, with their callsign (`BEAM ON TALLOW`), one line that the next replaces. *(Owner, 25 December)* "can we ensure that we aren't throwing
  texts in the middle of the screen that often? It should fall in the comms if it's not super deadly". The event carries `mate`, their
  id, and yours carries nothing.
- With one broadside laid on you and the other on a wingman, you are warned. The arrow at the screen's edge does not flash danger for theirs.

# 4. What the squadron does about it

- **They dodge**: a wingman an attack is lit for jinks as they do from a fighter lined up on them, with their own reflexes. The Leviathan's
  spit and a blade have no warning lit: from those they jink once hit, as from any stray shot.
- **Who counts as the squadron**: your named mates and hired wingmen, one a beacon called, and the brood that flies with you (a
  mimic lying shut is left alone).
- **Who does not** *(Ruling)*: allies your capital launched, who never go for the boss and whose hits on it count for nothing, and
  the Shepherd's drones, which are part of your ship.
- A decoy still does not fool a boss.

# 5. Sitting out

Two pilots who never hit the boss, but tap a shot past it so the wing goes on hunting, were flown for 150 s: one 650 to 800 off its
hull, one 380 to 520 off. **No boss fell to the wing, before or after.** Wingmen fly near you, so with you far off they mostly are too.
**No extra rule is needed**, and none is added: nothing here looks at whether you are shooting, resting or far away.

# 6. Measured

`node tests/tools/bossquarry.mjs`, a wing of three regulars, sectors 5, 8 and 12, all eight bosses but the Arsenal (below), 240 s at most (the two who sit it out:
150 s). Today is main with the Dreadnought's long guns. 192 fights a cell for those who fight, 96 for those who sit it out.

| | Boss falls in | Hull left | Mates lost a fight | Harm the wing takes | Harm you take a minute |
|---|---|---|---|---|---|
| A good pilot, today | 169 s | 10% | 0.04 | 181 | 1,092 |
| new | 176 s | 10% | 0.19 | 480 | 1,047 |
| An average pilot, today | 210 s | 28% | 0.04 | 211 | 836 |
| new | 210 s | 28% | 0.17 | 485 | 836 |
| Sitting back, today | never | 88% | 0.00 | 65 | 200 |
| new | never | 88% | 0.06 | 237 | 215 |
| Sitting far off, today | never | 93% | 0.00 | 31 | 193 |
| new | never | 94% | 0.07 | 166 | 174 |

(A fight the boss outlasts counts as 240 s.) Most of the mates lost are the Carrier's, 0.6 to 0.75 a fight against 0.2 to 0.3 today.

**The Arsenal**, measured apart as it joined later (24 fights a cell, 12 for those who sit it out):

| | Falls in | Mates lost a fight | Harm the wing takes | Harm you take a minute |
|---|---|---|---|---|
| Good pilot, today / new | 138 / 141 s | 0.00 / 0.00 | 140 / 388 | 748 / 738 |
| Average pilot, today / new | 189 / 195 s | 0.00 / 0.13 | 221 / 517 | 811 / 835 |
| Sitting back, today / new | never / never | 0.00 / 0.00 | 74 / 359 | 834 / 774 |
| Sitting far off, today / new | never / never | 0.00 / 0.25 | 56 / 285 | 213 / 132 |

Alone it is today's to the last bit, so its own limits stand as they were.

**What comes at you.** Big attacks at you are not quite as many as today, as a debt still open when a stage or a fight ends goes unpaid: a
minute, broadsides 3.7 to 3.3, lances 4.9 to 4.2, rail shots 4.1 to 3.7, the Leviathan's charges 6.9 to 6.4. In harm that is nothing for an
average pilot and 4% for a good one; the most is a good pilot's Prism, 12% less.

# 7. Bosses still to be built

Small guns call `pickGunMark`. An aimed attack calls `markFor` while it may start, holds its mark through its warning, aims at
`attackAim`, and calls `spend` as it fires; its warning's event carries `forMate`. What goes all round is not aimed. One that can hurt
you should hurt a wingman it touches.

| Boss | Small guns | Aimed attacks | Yours always, or all round |
|---|---|---|---|
| Carrier (new) | deck guns | hull flak | flares and keel mines (whoever is at that side or under it); strikes choose for themselves |
| Dreadnought (new) | turrets | broadsides, racks, beam | |
| Ghost | deck turrets | ambush and volleys, spine gun; each pair of torpedoes | mines. **The side it strikes from is always chosen by you**, and the dark's call is yours |
| Ironmaw (new) | each launcher's burst of blades | rail; pull, spit and jaws take whoever is before the bow, you favoured | the machines' waves, all round |
| Maelstrom (new) | turrets, orbs | | aimed beams are **always yours**; up to three of a volley's wild ones may be laid on wingmen, clear of your door and your way to it |
| Prism (new) | Splinter, thin lance | thick lance, the lone Guard's ram | the boosted shot is yours: your distance starts it |
| Ovarch (new) | shoals | arrangements, jets | the burst ring, all round |
| Ringfort (new) | its turrets | whatever has a warning and a line | pulses, mines |

**The Prism's Guard** covers the ship your bracket is on; with it on nothing or on the Guard, the ship the squadron is hurting most.
That is this rule's record of harm read the other way round (`harmShare` keeps who hurt the boss; the Guard needs which ship was
hurt), so it is kept beside it. The Guard answers your aim, not theirs: a squadron left to it does not open a second ship.

**Against §9 of the four-bosses design**, which names this rule, three things to know:

1. *All round, at everyone.* Today's rings (the Ovarch's burst, the pulses) hurt only you: they pass wingmen by. The new fights say
   everyone, so their build changes that; it is not changed here.
2. *Blades.* There each launcher picks its own, as a small gun. Today's one large returning blade is an aimed attack, one in four.
3. *The jaws, the pull and the spit* take whoever is before the bow. Today's jaws are yours alone; today's spit follows the rule.

# 8. Tests

`tests/bossquarry.test.js`: the rule on its own; every boss alone draws, marks and says nothing new; with a squadron each boss goes for it
and for you, a warning for a wingman names one and puts no card up, and they jink from it; a broadside's warning never changes hands and
goes by its mark's distance; the Prism's next lance follows one at a wingman at once; every wave of an Arsenal sends all its missiles, at one ship; each kind of shot strikes a wingman in its way, once, and goes on to you; a pilot who sits far off does not
win. The solo fights were compared with main step for step (`simtrace.mjs`, every boss): the same to the last bit.
`node tests/tools/bossquarry.mjs` gives §6. Every boss time and difficulty test passes untouched.

# Built

As above, on `boss-quarry`. For the release that carries it: a **minor** version.
