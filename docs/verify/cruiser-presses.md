## The rogue cruiser presses you (cruiser-presses)

From sector 7 on, or Tab+Space in flight (the debug key), best with a fully upgraded ship. Nothing here was looked at in a browser while it was built.

- [ ] Shoot its three engines off first, as you did: it cannot run, and has most of its hull left to fight on with.
- [ ] Shoot nothing for a while, only dodge: some 15 seconds after it first opens two attacks come together now and then, and from 40 seconds always. Is there a way out of each?
- [ ] Dodge two of its attacks running: the next comes quicker and is another kind.
- [ ] Get hit by every one: it waits a little longer between them.
- [ ] Shoot every gun off it: it should not be dead yet, and has only its beams or nothing left.
- [ ] With a half-upgraded ship: hard, but not hopeless?
- [ ] The encounters list, at the rogue cruiser: it says that time makes it attack more too.

Measured (`tests/tools/roguecruiserfight.mjs --gear full|half --hands average --sectors 7,8,10 --ways raid --seeds 24 --aim engines --without 0 --by`), sectors 7 / 8 / 10, before and after this change:

| | Full gear before | after | Half gear before | after |
|---|---|---|---|---|
| First hit to its end, s | 45 / 44 / 39 | 59 / 59 / 58 | | |
| Harm it did you | 49 / 53 / 59 | 88 / 68 / 78 | 130 / 141 / 170 | 222 / 190 / 307 |
| Sector won, % | 96 / 92 / 83 | 88 / 92 / 79 | 63 / 33 / 29 | 63 / 33 / 29 |

Harm a minute after it, by stage:

| | Stage 1 | Stage 2 | Stage 3 |
|---|---|---|---|
| Full gear | 74 / 71 / 49 | 86 / 71 / 101 | 33 / 50 / 56 |
| …with 3 guns or more | 74 / 71 / 49 | 82 / 76 / 103 | 88 / 105 / 69 |
| Half gear | 32 / 29 / 31 | 56 / 48 / 79 | 60 / 54 / 83 |

**Against a fully upgraded ship the last stage hurts least, because it has been disarmed by then.** It spends 57 to 74% of that stage with two guns or fewer, and 9 to 31% of it with nothing left to fight with. It does not wait for two attacks that can go together: with a gun left, that is 0 to 1% of its time (sectors 7 and 10).

- [ ] With a fully upgraded ship: is the end, with its guns shot off, a fair reward or a lull?
