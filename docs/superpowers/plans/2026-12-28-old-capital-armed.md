# Your old capital ship, armed: everything you paid is used against you

The owner, 28 December 2026: "I want to have it so everything we paid IS used against us." Spec: the capital tab design, "What if you
switch sides?" and its Built note "PR 10".

1. `capitalstate.js` `meetShip` gives the ship its numbers (`capitalPerks` of a whole ship with what was bought) and its tougher parts.
2. `capitalguard.js`, `capitalflares.js`, `menddrones.js`, `salvagetug.js` work for either navy: whose fire hurts them, whom the platforms
   shoot. In a raid the plates turn to you.
3. `oldship.js`: the rest, for its fighters and crews (mending, a group more, rails, the ward, spares, Shelter, Pull-back, Foundry, axe plates),
   and what the comms are told, once each.
4. The world asks it where it asks your own ship; nothing is made for a ship with nothing bought (`simtrace`).
5. Look: the pieces laid up on the hull go, plates on its leaders. Comms. The side screen's line.
6. Measured by `fleetwar.mjs --foe` and `raid.mjs --foe`.
