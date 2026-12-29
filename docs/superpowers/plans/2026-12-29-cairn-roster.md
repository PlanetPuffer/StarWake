# The attack on Cairn's ground: the navy's whole roster (cairn-roster)

Owner, 29 December: "For the fight at cairn - make sure it comes with variety of ships to come with the dropship".

1. `src/sim/baseroster.js`: who the next lot is. Three jobs: a raid at the base (as now), an escort beside a dropship, whoever comes for you and your ships. Never the kind that came last; kinds not met yet
   first, till four have come. A ledger holds the load: a lot that weighs more than main's mean puts the next one off by as much.
2. `groundfliers.js` takes a `roster` (none: as it is, so the front lines' fights stay the same to the last bit).
3. `basefight.js`: each wave's first dropship on its glide gets its escort, in place of one of the lots that come anyway. They keep beside it, turn on whoever comes near it, and go free as it settles.
4. The comms name who flies beside the first of them, once.
5. Unit tests, then `basefight` against main, tune, film, docs, review, PR.
