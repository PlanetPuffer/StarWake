# The sky fortress's launches: 2 to 6 varied ships, up to eight times

Spec: `docs/superpowers/specs/2026-12-24-planet-fights-design.md`, "Built: what the sky fortress launches".

1. `src/sim/fortlaunch.js`: what each of the eight launches brings, drawn as the sector is made from the fight's own seed (`planLaunches`), and the deck that sends them out (`createDeck`), taken out of `fortattacks.js`.
2. They run out of the black hangar behind the jaws down two rails (`FORT.jaws.rails`), flown by the fortress till they are clear of its bow, as an airfield's are down its strip. The rest of a launch cut short stays aboard.
3. The world: such a ship counts toward the field from the moment it is made; `room()` says how many more may fly.
4. Pay: the first two of each launch pay, up to eight in a fight, as its eight did. The rest pay and drop nothing.
5. The comms say each launch in one line, and the last. The mouth stays lit until the last is out.
6. `raidersahead.js` asks for every kind it carries before the fight.
7. Balance by `tests/tools/fortfight.mjs`, which gains the launches, the ships and the pay of a fight, and a pilot who only farms them.
