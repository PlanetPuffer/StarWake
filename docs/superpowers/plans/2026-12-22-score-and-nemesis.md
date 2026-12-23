# Plan: the score to settle, the nemesis and the hull bar (radio PR 4)

Spec: `docs/superpowers/specs/2026-12-21-radio-voices-design.md` §4 (opening rule), §4.1, §4.2, §4.6, §5, §6, §7. Tier: full.

`src/sim/story.js` decides, pure, from the deeds (memory.js); the world acts; the radio only reports.

1. **Memory to cast.** `castOf` carries `owes` (who a rival's latest fall was to: `'you'` or a pilot's id) and `nemesis`
   (`{ title, falls }`), each left out where there is none, so a cast with neither is what it was.
2. **The nemesis at the bank.** `settlePilots` spares a nemesis of the side you fight until your third victory
   (`falls`); `bankWar` names one (most dealings, from two; one a roster; a title that is true, drawn on a `story` fork),
   raises them to a regular, writes a finished one into `war.beaten` (six, newest first) and says both in the news.
   `nextCampaign` carries them first of its three. `mergePilot`/`mergeWar` repair both fields.
3. **Who leads.** `leaderOf`: sworn to you, then the nemesis, then a score, then the best. `drawFlight` draws a nemesis
   still to be met first. `duelists` draws as it did.
4. **The oath in the fight.** `story.js oaths` as a flight arrives, one a side a sector; kept on the pilot flying
   (`ship.pilot.sworn = { to, name }`). `ai.js pickQuarry` puts it above their habit; `squad.js` gives one sworn to you
   the first of the two places on you and counts one sworn to a mate as one of the two on your mates; they never pull out
   till their side breaks. A sworn mate's foe comes after a guard, before an attacker, in `wing.js think`.
5. **Words.** Lines in `voices/rivals.js` and `lines.js`: hails by category (sworn, nemesis, then as today), a mate's
   `swear`, the nemesis's last words, exchange 10. Events `oath`, and `title`/`sworn` on `pilotArrive`, `callout`.
6. **Marks.** The hail's card, a second line under the nameplate, the news, the run-over news, War tab, dossier, bars on the
   hull (`shipStats` `bars`, painted by `playerlook.js`).
7. **Measure.** The war's model moves to `tests/warkit.js`; `tests/tools/storyrates.mjs` counts oaths and nemeses. Bands:
   warpace, rivals, curve, squad bands, duel rates; duels and flights again with an oath on.
8. **Docs.** Spec Built section, lines appendix, `changes/radio-nemesis.md`, verify checklist, roadmap, CLAUDE.md tool list.

Rulings: a duel's roster is drawn evenly as built, its leader is the sworn one or the nemesis if they are there; a
`GOT OUT` is no victory; a fleet battle and an objective bring no rival, so no oath and no nemesis.
