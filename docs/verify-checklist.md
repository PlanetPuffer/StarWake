# Verify checklist

**New items go in `docs/verify/`, one file a PR (see `docs/verify/README.md`), not here.**

Things built without anyone looking at them in a browser, for the owner to check on the bench build (port 5182). The
owner cannot use a browser until about 2026-12-05, so everything built until then lands here. Tick an item or note what was wrong.

How to reach things: start a run for a side; the debug keys are listed in the tuning panel (`DEBUG_ROWS` in
`src/input/debugkeys.js`): hold Tab for the ones written Tab+, in flight; in the dock the credits key is Shift+C.
The ones used below: Tab+H your side's capital, Tab+X a full fleet battle, Tab+Z a capital
raid (J cripples it), O a battle-size sector, Y cycle the sector's territory, Tab+Y an Aegis, Tab+U a Tether,
Tab+' a Reaver.

## Browser pass, 2026-12-06 (partial, by Claude)

A partial pass on main at 9391944 (#199), on a fresh save served on a spare port, in an 800×600 and a 1024×768
window, driving the debug keys and reading the sim through `window.starwake`. It checked that each flow starts, says
what the items below expect and throws nothing; it did not judge looks, sound, feel or balance, and the pane was hidden,
so no frame-rate reading means anything. The items below stay unticked for the owner's eye.

**Seen working (messages, state, no console errors):**

- The side-choice screen on a fresh save; switching sides in the Shop repaints the ship and changes the refit stats.
- Escort: the arrival line, `ESCORT · 0/3 THROUGH · N%`, attacks from ahead and the right, `FREIGHTER LOST · n LEFT`,
  `FREIGHTER THROUGH`, `CONVOY LOST · …`, `ESCORT WON · 2/3 THROUGH · …`. Idle, the convoy crossed at about 110 s.
  With a wing, the first two squadron mates guard it.
- Defend: the arrival line with `2 ELITE WINGMEN GUARD IT`, `ATTACK n/3 · ON THE STATION`, `STATION AT 50%`,
  `STATION HELD · CLEAR THE ATTACKERS`, the clear with `2/3 STANDING`.
- Intercept: the arrival line with `1:15`, `ITS ESCORT` then `ITS REARGUARD`, `COURIER CHARGING ITS JUMP`, both
  `COURIER ESCAPED` lines and the clear.
- Fleet battles: both hull bars, the opening's `FIRE TO LAUNCH`, the core's countdown, `BATTLE WON · SECTOR CLEAR`, the
  break-up; Tab+J's `BATTLE LOST · YOUR CAPITAL IS DOWN · NO CLEAR BONUS`, the phase line, `WARP HOLE OPEN · FLY
  THROUGH TO LEAVE · OR STAY AND FIGHT`; J after it, `MERIDIAN CARRIER CRIPPLED · HALF CLEAR BONUS`. The Meridian
  against the Bastion as a Compact pilot, the mates (Cirrus, Zephyr) jumping in with you.
- Capital raids on the Meridian and the Bastion (fighters out and aboard on the HUD, J cripples), Tab+H's Bastion and
  its bay cue, a landing through bay 1 and the hangar panel (repair, rearm, loadout, launch).
- Y through every kind: the arrival lines, including `… LAUNCH FROM THE BASTION` with your capital. O's battle arena.
- L through every biome, the alien world included (veins, spore weather); the squadron follows you down.
- The Tether: tractor lock, boosting breaks it at exactly 1 s, hull 110 and arms 50. The rider takes a gunboat (it turns
  Bloom, then is overgrown about 15 s on). Tab+K: `WRECK WAKING · SHOOT THE GROWTH`, the 6 s count, `WRECK WOKEN`.
- Key rebinding: a swap (`Throttle down swapped to W`), a refused debug key, reset to defaults.
- The War tab's map, campaign and squadron; the Encounters page bar with pages per side and the Pilots pages.

**Found wrong:**

- [ ] **A paused screen with nothing on it.** Mid-run, twice, the game ended up `paused` with the dock and the pause
      screen both hidden, and Esc did not bring either back. Once by scripted clicks (pause, Loadout, Encounters, then
      a page button: the dock vanished on the page click); once after a reload with real clicks (Launch, Esc, the
      pause menu's Loadout: nothing showed). The exact cause was not pinned down.
- [ ] At 800 wide: aboard, the `SOUND OFF · M` button covers the score; in a fleet battle the hull bars' labels overlap
      the sector line; the squadron roster's hull bars overlap its wrapped pilot names; after switching sides the Shop's
      Compact card sits half off the left edge.

**For the owner:**

- A held defend paid `STATION HELD · 2/3 STANDING · SECTOR CLEAR · +4,567 · −178`: what is the −178?
- With your ship idle, the station held (it fell to about half) on its two wingmen alone.
- Debug-key runs now move the war and earn standing like any other (owner, 2026-12-08), so promotions, the
  summary's war, squadron and map rows, and old mates returning as rivals can be reached with the keys.
- Debug I (invincible) ends with the sector: every rebuild (N, Y, O, Tab+X …) turns it off.

## Sides

- [ ] The side-choice screen on a fresh save, and switching sides in the Shop's Side section.
- [ ] Your ship's and your wingmen's paint for each side; the refits feel different (Compact shield, Hegemony hull).
- [ ] Your wingmen in your side's refit (Tab+B for a beacon wing): flying for the Compact their roster shield bars
      outlast a plain wing's a little and their hull gives sooner; for the Hegemony their hull lasts longer.
- [ ] A wing over a surface (L to drop to the planet, again for the next biome; rocky is the hardest, then Tab+B):
      fly low, dive at the ground and run along a canyon or between spires. The wing should follow and climb out of
      the ground's way, never scrape it; does a wingman's climb-out look abrupt or twitchy? Enemies diving at you
      there should pull out too.
- [ ] Each side's raider looks in play: Compact (ivory, blade wings, ring emitters), Hegemony (graphite, bronze,
      prongs), rogues (black and yellow, a sound symmetrical airframe with patched panels, a red bounty ring).
- [ ] Rivals fighting each other and creatures in a border sector: does it read, and is it fair?
- [ ] Side gear in the Shop and in play: beam carbine, refractor shield (Compact); mass driver, siege mortar (Hegemony).
- [ ] The six abilities per side on key X: each one's effect, look and sound (many sounds are reused ones).
      Compact: arc burst, phase blink, beam surge, aegis bubble, call Needles, barrier.
      Hegemony: tractor clamp, armour surge, mortar strike, ram prow, call Talons, siege lock.
- [ ] The Aegis (Tab+Y): the ring's ward on nearby ships, the beam lance's warning, the "WARDED · AEGIS" line.
- [ ] The Tether (Tab+U): the tractor's warning and pull, boosting free in about a second, shooting an arm off. It
      is now tougher (110 hull, 30 shield; arms 50): it should take noticeably longer to kill than an Aegis (Tab+Y)
      and less than a gunboat, and an arm should still come off quickly. Its waves bring fewer other ships.
- [ ] The Reaver's size (Tab+', with a gunboat beside it, Tab+8): half as big again as it was (its plates with it),
      it should read as a frigate among the raiders; whether it now feels too easy to hit, mostly for a scatter gun up
      close (its hull went from 110 to 130 so that other guns take as long as before).
- [ ] The Reaver (Tab+'): stripping a wreck and a derelict hulk, plates appearing, its escorts coming for you within
      about 450 without being shot, the bounty.

## Territory, the route and ranks

- [ ] Route cards showing who holds a sector; a rogue raid arriving.
- [ ] The sector mix on the route cards (flying for a side, from sector 3): `HEGEMONY SPACE · SQUADRON · ATTACK` with
      its `N WINGMEN FLY WITH YOU` line, a defence's `X ATTACKS · N WINGMEN` line and their icons and colours; `· SOLO`
      on the rest; a long line on a narrow window.
- [ ] A squadron in play: the wingmen fly the whole sector with you, down to the surface and back; the arrival line
      of an attack and of a defence; the bigger waves feel fair. Debug Y cycles the kinds (squadron defence, squadron
      attack, rival space, Bloom space, border, open space), and its help text lists them.
- [ ] How often squadrons come up over a few runs (about three sectors in ten from sector 3, more as the war nears
      either end), and whether attacks follow your side pushing forward and defences it being pushed back.
- [ ] The radar's markers by side (colour and shape), the legend, off-screen arrows; a dangerous arrow's red outline.
- [ ] The ten ranks' ladder in the Shop's Side cards (is it too tall?), the standing line, the title in the dock.
- [ ] A Colonel's dress paint and marking on all six ships; a Brigadier's fourth route card (now only after a squadron's
      defence, the one sector in your own space: does it come up often enough?).
- [ ] The run summary announcing a promotion.
- [ ] An escort (Tab+O flying for a side; again for one with a wing of two; again for a plain sector): the arrival
      line `ESCORT · GET THE CONVOY THROUGH`, the three freighters in your side's paint warping in beside you, their
      boxes and hull bars, their edge arrows, their radar squares, the roster's `FREIGHTER 1` to `3` with the share of
      the route flown; the HUD line `ESCORT · 0/3 THROUGH · N%`; each `ATTACK n/N · FROM …` message, the attackers
      jumping in ahead and off the flanks; a freighter's warp flash as it goes through and `FREIGHTER THROUGH · 1/3`;
      a freighter lost, `CONVOY LOST · …` and the clear's `ESCORT LOST · … · −N` once the attackers are down; the
      clear's `ESCORT WON · n/3 THROUGH · …`. Does the convoy's pace feel slow but not dull (about 90 to 140 s across)?
      Is the fair start fair (nothing hits the convoy in its first seconds), and with the wing, do its two wingmen
      stay on the convoy and only engage what comes near it?
- [ ] An escort's route card: `HEGEMONY SPACE · ESCORT` (or `OPEN SPACE · ROGUES · ESCORT`), `2 WINGMEN GUARD THE
      CONVOY` when it brings one, and `3 FREIGHTERS · N CREDITS AT STAKE` in the boss's place, with their icons and
      colours (the convoy's in the ally azure, the stake's in the gate's colour).
- [ ] A defend (Tab+O flying for a side, the third press; again for a plain sector): the station in your side's look
      (the Compact's ring-and-spine station, the Hegemony's terraced keep: does each read clearly as a station and not
      a ship, at high and low quality?), you starting beside it facing out; the arrival line `DEFEND · HOLD THE
      STATION 2:30 · 2 WINGMEN GUARD IT`; the HUD line `DEFEND · m:ss · STATION n%` counting down; the station's box,
      hull bar, edge arrow and radar square, and the roster's `STATION` line with its seconds; the first attack
      coming only 12 s in, from ahead; each `ATTACK n/N · ON THE STATION`, the attackers jumping in round it and
      going for it and for you; its turrets' bolts (drawn and heard as your capital's cover); `STATION AT 50%` and
      `25%`; `STATION HELD · CLEAR THE ATTACKERS` as the timer runs out, and the clear's `STATION HELD · … · +N` (with
      `n/3 STANDING` when hurt); letting it fall, its break-up, `STATION LOST · …` and the clear's `STATION LOST · … ·
      −N`. Flying into it pushes you out; you cannot land on it. Do its two wingmen keep near it and only engage what
      comes at it? Does 2:30 feel right, and the station's health (does it fall without you, hold with you)? Frame rate
      round the station with an attack out.
- [ ] A defend's route card: `YOUR SPACE · DEFEND`, `2 WINGMEN GUARD THE STATION`, `THE STATION · N CREDITS AT STAKE`
      (its icon is still the convoy's vee: see docs/backlog.md).
- [ ] An intercept (Tab+O flying for a side, the fourth press; again for a plain sector): you start off the
      courier's line facing where it warps in; the arrival line `INTERCEPT · DESTROY THE COURIER BEFORE IT JUMPS ·
      1:15`; the courier warping in with its escort, in the rival's kit and paint (does it read as a courier, long and
      gunless with its cargo racks and jump ring, not as a fighter, at high and low quality?); the HUD line `INTERCEPT
      · m:ss · COURIER n%` and its bar, its box, its edge arrow at any range, its radar diamond kept at the rim; the
      escort's darts flying guard on it and breaking off at you; each `ATTACK n/N · ITS REARGUARD` coming in behind it;
      its mines dropped astern only while you are near; `COURIER CHARGING ITS JUMP` once it reaches its warp point;
      destroying it, `COURIER DOWN · CLEAR THE ESCORT` and the clear's `COURIER DOWN · SECTOR CLEAR · +N`; letting it
      go, its warp flash, `COURIER ESCAPED · NO BONUS · KILL PAY HALVED` and the clear's `COURIER ESCAPED · … · −N`.
      Does 75 s feel tight but fair in the slowest ship (the mattock)? Do the mines bite without making the chase
      pointless? With a wing of two (a drawn card), do the wingmen fight the escort and leave the courier to you?
- [ ] An intercept's route card: `HEGEMONY SPACE · INTERCEPT` (or `BORDER · …`, `OPEN SPACE · ROGUES · INTERCEPT`),
      `2 WINGMEN FLY WITH YOU` when it brings one, `THE COURIER · N CREDITS AT STAKE`; its front-map point tagged
      `INTERCEPT`.

## The war

- [ ] The war caption under the warp screen's title.
- **The front map (war PR 4).** Only the War tab was looked at in a browser, at 800×450 (it read clearly: grounds,
  flanks, the line, rosters and a dossier). Not looked at:
  - [ ] The warp screen's map (fly through a gate; for a squadron card, a side and sector 3+): the destinations where
        their kinds say (defence left of the line, attack just right of it, rival space deeper, a raid at the rival's
        edge, open space on the top flank, a Bloom border on the foot), their tags readable, the card under the map on
        hover and focus, keys 1 to 4 (a Brigadier in your territory gets four), the shop beside it. Does it read at a
        glance, and is the pick as quick as the cards were?
  - [ ] The pending line (dashed, cyan) and its label; the side labels in their colours; a rival pilot's red mark where
        you met them (and DOWN once downed), your recovering pilots on your edge.
  - [ ] A narrow window (about 375 wide): the map under the title, keys only on the points, the card under the map,
        the shop under that; a tap on a phone shows a destination's card and a second tap chooses it. A short window
        (about 500 tall): the map shrinks with the height and the hint stays on screen.
  - [ ] The War tab at a narrow width: the rail as a strip of two pages (Front, Squadron); the Front's map, campaign,
        both rosters and a dossier in one scrolling column; the line's slide plays once when the dock opens, not on
        every click.
  - [ ] Map text at small sizes (labels are drawn in map units, so they are about 7 px on a phone).
- **Your squadron (war PR 3).** Nothing of it was looked at in a browser.
  - [ ] The War tab's Squadron page: a row per pilot of your side, the picked ones' "Fly with you" pressed and marked
        FLIES, the others' greyed once your slots are full, a recovering one marked OUT and not pickable; a click picks
        or unpicks at once and survives a reload. A Lieutenant sees three slots, a Marshal four.
  - [ ] A dossier of one of your pilots: the "With your wing", "Wing kit" and "On your wing" lines.
  - [ ] A squadron sector (Y to cycle to one, or a squadron card): your mates warp in first, in your side's paint with
        a band of the marking colour (gold for the Compact, crimson for the Hegemony) round the hull; the roster names
        each ("KITE · ANWEN SOLL"); close up, a mate's marker shows their name over the kit line; the arrival note
        names them ("KITE, ORCA AND A WINGMAN FLY WITH YOU").
  - [ ] Do mates feel like themselves? A skittish one breaking off hurt and coming back after about four seconds; a
        jinker weaving with an enemy on its tail; a hunter on your target.
  - [ ] A mate shot down: "KITE DOWN · ANWEN SOLL · BURNING" (or BROKE UP); they do not come back in the next
        squadron sector of the run; the run-over screen's card for them ("Came home", "Shot down, back in 2 runs", "Killed").
  - [ ] A fleet battle (Tab+X): your mates jump in with you, no anonymous wingmen.
  - [ ] A squadron sector with your capital: your mates launch from its bays first ("KITE AND ORCA LAUNCH FROM THE
        MERIDIAN"); one hurt flies in, and comes out again as themselves.
  - [ ] An escort that brings a wing: your first two mates hold stations on the convoy.
  - [ ] A defend: your first two mates launch as its wing and guard the station.
  - [ ] A rider on a mate: freed, they fly on; fused, "KITE · ANWEN SOLL LOST TO THE BLOOM", and the summary says
        what the survival roll made of it.
- **Squad voices (your mates' callouts, the guardian habit).** Nothing of it was looked at in a browser.
  - [ ] Three or four whole runs with two or more mates picked, for the talk itself (the voices of `radio-voices`): one
        arrival for the wing and not every time, new waves, kills now and then, a save, your thanks when you shoot one
        off a mate, hits, one breaking off and back, a boss, your hull nearly gone, a mate down, and the sector clear.
        Does it read like people? Did you hear any line twice in a run (you should not)? Does any line say something
        that was not so, or come at the wrong moment? Is it ever too much, or too quiet?
  - [ ] Can you tell your pilots apart by what they say, after a few runs with the same ones?
  - [ ] The feed never hides a gameplay message (the centre message slot) and fades out line by line; at about
        800×600 and 800×450 the left column (feed, roster, radar, gauges) stays clear of the status at the top left
        (on a short window the feed shows two lines).
  - [ ] A guardian mate (a War tab dossier's "On your wing: Goes after whoever is shooting at you"): do they visibly
        peel off to whatever is shooting you, and call it ("on the one shooting at you")?
  - [ ] A guardian rival (a dossier's "Goes for whoever is hurting a wingmate"): shoot one of their wingmates and
        they come for you.
- **Squadron upgrades (the War tab's Squadron page).** See the PR for what a browser check covered.
  - [ ] The War tab's rail (Front, Squadron with `2/2`); Squadron: a row per pilot of your side (callsign, name, tier
        and any upgrades, FLIES / OUT n / NO SLOT, and "Fly with you" pressed for the picked), the chosen pilot's detail
        beside the rows (their dossier, Upgrades with pips and a price, the line on what becomes of it). Does it read
        as one place to tend your squadron, and is the pick toggle clear?
  - [ ] The detail's Upgrades: five rows (Training, Wing kit, Armour, Ejection seat, Field medic), each with its pips
        (Training's three, the tiers; the Field medic's three), what it does and its button. Is the list easy to read,
        and is it clear that Training is the one that makes a mate hit harder?
  - [ ] Buy a rookie a Wing kit level, an Armour level, an Ejection seat level and a Field medic level (credits from a
        few runs, or a save with credits): the price is taken, the pips fill, the row's line says
        `kit 2 · armour 2 · seat 2 · medic 2`, the dossier gains its Armour, Ejection seat and Field medic lines and its
        Wing kit line says the shield's level and the guns' and module's, and the focus stays on the button, also on the last level
        (it turns to Max) and when the credits run out. A veteran's Wing kit says Max ("A veteran flies a level 5
        kit."), and so does every mate's of a Grand Marshal. Mid-run (the pause screen's dock) the buttons say Between
        runs.
  - [ ] Train a rookie (Train 1250): they are a regular on the row, the roster and the dossier, flying
        a regular's kit; train again to a veteran; a veteran's Training says Max ("A veteran: nothing left to train.").
  - [ ] Fly a squadron sector with an upgraded mate (Y to cycle to one): they warp in tougher (their hull bar holds
        longer under fire). Over a few runs, a mate with an ejection seat and a field medic comes back more often and
        sooner. Lose one for good and their replacement, a rookie, starts with nothing.
  - [ ] Reset progress (the dock's foot): the confirm says your squadron's upgrades go and your pilots' experience
        stays; after it, the Squadron page shows no upgrades, the trained tiers kept.
  - [ ] A narrow window (about 375 wide): the rows, then the detail under them; the rows' buttons fit; a short window
        keeps the Buy buttons reachable by scrolling.
  - [ ] Flying for the Bloom: the Squadron page says to fly for a side at war, with no rows.
- **Switching sides in a campaign (war PR 5).** Nothing of it was looked at in a browser.
  - [ ] The Shop's Side section, flying for a side at war: the other side's card has the line "Switching keeps the
        war: you fight it from the …'s end, where the line stands at …", naming your pilots who know you ("KITE and ORCA know you: they will come for you"); it reads
        clearly under the refit line and does not crowd the ladder. Your own side's card has no such line.
  - [ ] Fly a run or two with your squadron, then switch sides: the War tab's map shows your new side on the left and
        the line from its end; the Squadron section shows the new side's pilots and its pick; your old mates are
        starred under Rival pilots, and a dossier says "Flew N runs with you".
  - [ ] In the next run for the new side (from sector 4, in your old side's sectors), an old mate warps in as a rival
        ("RIVAL · KITE · …"), starred on their marker. Switch back: your old pick is still there.

## Creatures

- **Flying for the Bloom (creature expansion PR 4a).** Nothing of it was looked at in a browser.
  - [ ] The side-choice screen's third card (its swatches, refit line), and the Shop's Side section with three cards: does
        it fit an 800-wide window?
  - [ ] Your ship as a fusion: its flesh lumps and veins over each of the six ships, the violet and sea-green paint,
        the living green engines; the same in the dock's ship view. A Colonel's dress paint and marking for the Bloom.
  - [ ] Your wingmen (Tab+B) overgrown and fused, in the ally colour's lights; the roster's hull bars with their flesh.
  - [ ] The HUD's hull bar with flesh on top: does +40% read as more hull, and does its healing (once unhit for the
        shield's wait) show?
  - [ ] A run: no creature in the waves; Tab+H, Tab+X and Tab+O each refuse (the Bloom has no capital, no
        objectives); no distress call; the War tab and the Shop's cards saying the war waits.
- **The Bloom's first three abilities (creature expansion PR 4b).** Nothing of it was looked at in a browser. Fly for
  the Bloom (Shop, Switch side), Shift+C for credits, buy Rider and Wake (rank 1) and Shoal (rank 2: standing from a
  run or two) in the Shop's side category, and fit one in the Loadout's ability slot (key X).
  - [ ] The three HUD icons (an arrow leaping under a hook, a broken hull with an arrow rising, three small mantas):
        readable at the ability row's size? The Loadout's numbers for each (Rides, Fights, Rises at, Skimmers).
  - [ ] Rider (Tab+2 for a strafer ahead, target it, X): the lime-green leap, the rider on its hull with its slow
        throb, the ship turning on its mates in the ally mark, and letting go after 6 s. Too far, a boss (Tab+9) or
        nothing targeted: the refusal lines. Does a ship of yours read as yours (no target bracket, the ally colour)?
  - [ ] Wake (Tab+1 for a dart pack, shoot one, X within 20 s): the burst, the overgrown dart rising and fighting
        for you, then falling apart after 10 s. Is 20 s long enough to use it, and is "NO FRESH WRECK NEAR" clear?
  - [ ] Shoal (X in a wave): three skimmers bursting from your tail, hunting, keeping about you with nothing to hunt
        (do they swarm you in a way that reads as an attack?), scattering at the end. Their kills' +points.
  - [ ] A Bloom pilot's navies' border (Y to the border, from sector 7): about one more ship a wave; does it still feel
        fair?
- **The Bloom's last three abilities (creature expansion PR 4c).** Nothing of it was looked at in a browser. Fly for
  the Bloom, Shift+C for credits, earn ranks 3 to 5, buy Regrow, Acid spit and Shed in the Shop's side category (it
  should list all six, after the two gear items, under "Bloom gear" since PR 5), and fit one in the Loadout's ability slot (key X).
  - [ ] The three HUD icons (a cross knitting in a ring, droplets fanning from a mouth, a hollow shell behind a
        chevron): readable at the ability row's size? The Loadout's numbers for each (Hull regrown, Burn, Husk lasts).
  - [ ] Regrow (take some hits, X): the green ring and fling of droplets, the hull bar filling, "REGROW"; X again at full:
        "NOTHING TO REGROW". Does a quarter of the hull every minute feel worth the slot?
  - [ ] Acid spit (Tab+1 for a dart pack, face it close, X): the green gout out to its reach, the darts struck and
        fuming for 3 s after (green droplets every 0.4 s), the kills yours. Does its reach (200 to 260) read from the
        gout? Is the cone forgiving enough to hit with?
  - [ ] Shed (Tab+1, let them come, X): the husk tumbling behind you (a violet lattice over a green glow), the darts
        turning on it for 2.5 to 3 s, then fading. In a leviathan's acid cloud (Tab+−): no damage while it runs.
        Many darts burning at once (a gout through a pack): does the fuming hold the frame rate?
        (Nothing latches onto a Bloom pilot today, so its shedding of leeches and riders cannot be seen on one.)
- **The Bloom's gear (creature expansion PR 5).** Nothing of it was looked at in a browser. Fly for the Bloom, Shift+C
  for credits, earn ranks 2 and 4, buy the Acid sprayer and the Spore pod in the Shop's side category (now named "Bloom
  gear", its two gear items before its six abilities), and fit them in the Loadout (its numbers for each: Fire rate,
  Damage per droplet, Droplets, Burn, Burns for, Range; Damage a second inside, Cloud radius, Lingers, Range, Charges,
  Recharge).
  - [ ] The sprayer (Tab+1 for a dart pack): the fat green droplets and the green muzzle flash, the wet hiss (does it
        tire the ear at 9 to 12 pulls a second?), its short reach (380: does it read as a stream, not a gun?), the darts
        fuming green as they burn on after you sweep off them, the kills yours.
  - [ ] Against shields (Tab+Y for an Aegis, or a navy's border): the shield bar going fast.
  - [ ] The spore pod (right click, a pack ahead): the pulsing mauve sac, the flak's thump, the burst (a mauve ring, a
        soft burst sound), the mauve cloud hanging 5 s and fading, never read as a leviathan's green acid cloud; ships
        inside losing their shields and not getting them back. With your wing (Tab+B) flying through it: no harm.
  - [ ] The Encounters tab: every layer's weakness line now shows acid (strong on shields, weak on armour).

- [ ] The alien world (a planet descent; about one in ten from sector 3 until Bloom space ties it to Bloom territory):
      the ground, the glowing veins, spore weather, the growths, the creature ground defences; its frame rate.
- **The alien world's look fix (Bloom descent spec PR 1).** Seen in a browser by Claude at High quality (screenshots
  in `docs/mockups/alien-look/`), but only as stills in a hidden pane, so not in motion. Launch, I, then L until the
  alien surface (sector 1: rocky, ice, desert, lava, ocean, alien):
  - [ ] The veins in motion: thin aqua lines in stretches, breathing slowly; do they read as faint at their peak, and
        do the far ones settle into a soft haze rather than shimmer?
  - [ ] The three skies (the seed picks one: violet, deep green, green over violet): dusky, not garish? The thinner
        haze: do the stalk groves read at distance, and does the fog's far edge stay soft (it now starts at 800)?
  - [ ] The frame rate on the alien world at High and Low against lava's (one more noise per ground pixel there only).
- **A Bloom pilot's own ground (Bloom descent spec PR 2).** Seen by Claude only as stills (`npm run shot -- home-ground`),
  High and Low, both navies. As a Bloom pilot, the sector debug key until `HOME DEFENCE`, then L:
  - [ ] A dropship's way down: does it read as a landing, and is there time to catch it before it sets its guns down?
  - [ ] The burner's sound near and far (never listened to), and its flames and spreading fire in motion.
  - [ ] The clock by hand: is the ground lost too soon, or never in danger, with no brood and with four?
  - [ ] The markers with two landings and four nests in view: is it clear which nest to go to?
- [ ] Creatures going for rival ships (rare by design until Bloom space lands: they prefer you strongly).
- [ ] The rider (Tab+E, a gunboat beyond it): its look (claws, veins, lime light) and its slow throb while it holds
      a ship; the gunboat going limp, turning on you, and overgrown after 15 s (the refit); shooting the rider off.
- [ ] A rider on your wingman (Tab+B for a wing, then Tab+E): the TAKEN / FREED / LOST messages, the chevron,
      roster line and radar dot in the Bloom's aqua.
- [ ] A rider on you: the aim drift (does it feel like a fight for the controls, not a broken stick?), the misfire
      clunk, boosting it off in about a second.
- [ ] Wrecks waking (Tab+K: a gunboat and a dart ahead, wrecked for the Bloom): the growth swelling and glowing over
      the dart's spot and on the gunboat's largest drifting hulk (showing over the hulk from the first second?), the
      WAKING ring and its seconds, the edge arrow's warning, the HUD's WRECK WAKING / WRECK WOKEN / WAKE STOPPED, the rise (a burst, the ship back overgrown and
      flying erratically). Is 6 s long enough to turn and shoot it, and is the growth easy to see and hit? In a real
      border (Y to the border, from sector 7), wingmen's wrecks rising against you (Tab+B, let one die).

## Capital ships, landing and fleet battles

- [ ] The Meridian carrier at 900 long (Tab+H): does it feel big enough, is the detail right, frame rate around it.
- [ ] Landing: flying into a bay at cruise speed, "TOO FAST TO LAND" when boosting, the HUD's bay cue.
- [ ] Aboard: repair, rearm, refit (new gear arrives spent), changing ship, launching; the panel on a short window.
- [ ] The capital raid (Tab+Z): turrets firing, ring emitters shielding their section, fighters launching in view
      and returning to repair, the fighter count on the HUD, the crippled look; frame rate with everything out.
- [ ] A fleet battle (Tab+X, flying for a side; again for a plain sector): your capital jumping in beside you and
      the rival's far off, the THE FLEETS CLOSE card, both hull bars at the top (yours azure on the left, theirs red on
      the right) through the battle, broadsides, both fleets launching and docking, the job marks (`BOMBER`, `BREAKER`,
      `RAIDER`, `AEGIS`, `TETHER`; azure yours, red theirs), your fleet's ships never bracketed as targets, the exposed core's glow,
      its finisher, the break-up, the beaten fleet warping out, BATTLE WON (and, letting your bar fall, BATTLE LOST);
      landing aboard mid-battle (the strip shows both bars); frame rate with both fleets out (the sim's step: about
      1.6 to 1.8 times the prism's fight with 18 a side out).
- [ ] The commanders (Tab+X, flying for a side): the message list saying what the rival sends as it leaves (`ENEMY BOMBERS
      AWAY`, `BREAKERS INBOUND`, `RAIDERS AT OUR BAYS`): enough, or too many? Do the waves feel chosen, with something
      always at your capital to stop? The `RESERVES OUT` card once, saying Ours or Theirs, the other side's in the list.
- [ ] Break three parts of the rival's capital within thirty seconds: `INTERCEPTORS AFTER YOU`, then three strafers that stay on
      you. Fair, and can you shake them or shoot them down?
- [ ] A fleet battle on the route (flying for a side, from sector 7; Tab+X for one at once): the card's FLEET BATTLE ·
      AGAINST line and two-hull icon, YOUR CAPITAL AND FLEET WITH YOU, RIVAL CAPITAL · its design · credits TO WIN;
      on the front map, the destination on the line in the middle, tagged FLEET BATTLE, in the boost colour with its
      heavier border. Does one in about ten sectors from 7 feel "not rare, not frequent"?
- [ ] The opening: your capital dropping out of warp seen from outside (your ship hidden), the cut to you in its bay
      with the rival capital framed in the bay mouth far off, FIRE TO LAUNCH on the message, then the launch (a
      Bastion's door opening for it); about 4 s in all. Fire, boost or secondary skips it at once, mid-warp too. Does
      the outside shot frame the capital well for both the Meridian and the Bastion?
- [ ] Winning: BATTLE WON · SECTOR CLEAR with the credits, and · YOU FINISHED IT when you finished the core yourself;
      the standing and mastery after the run; the Encounters tab's side page saying "Fleet battles won against the …".
- [ ] The sector after a fleet battle (fly one from the route, then warp on): it should feel one sector harder than
      the one before the battle, not two; its SECTOR number on the HUD still counts the battle.
- [ ] Losing (Tab+J in a battle drops your capital's bar): BATTLE LOST · YOUR CAPITAL IS DOWN · NO CLEAR BONUS, then
      the news WARP HOLE OPEN · OR STAY AND FIGHT; the warp hole (violet, no struts, its disc throbbing)
      and its WARP HOLE marker or edge arrow; the phase line BATTLE LOST · LEAVE BY THE WARP HOLE · OR CRIPPLE THEIR
      CAPITAL; the fight going on round you (your fleet's ships fighting on, none docking, the rival's still
      launching); your capital breaking up about 20 s later. Fly through the hole:
      the next sector's route, no clear, the front line moved back after the run. Again, landed aboard as it falls
      (land, then Tab+J): launched at once, BATTLE LOST · YOUR CAPITAL IS DOWN · LAUNCHED, and no bay cue on it after. Again,
      staying: J (or breaking every turret and bay yourself) cripples the rival: BASTION (or MERIDIAN CARRIER)
      CRIPPLED · HALF CLEAR BONUS · +N, the phase line WARP HOLE OPEN, the hole where it was. Does staying feel worth
      it, and is half a raid's clear right?
- [ ] Does a battle feel like the game's biggest fight with 14 of a side out, and 18 from the turning point (`FLEET_OUT`, `FLEET_OUT_MOST`), and does breaking
      the rival's parts visibly move the bars?
- [ ] A battle-size sector (O): does the bigger space feel right and run smoothly.
- [ ] The Bastion (Tab+H as a Hegemony pilot): the terraced fortress's look and detail at high and low quality, the
      forge glowing in its canyon, the terrace batteries' size on their roofs; frame rate around it. Land through a
      door it opens for you as you line up on a bay.
- [ ] A Bastion raid (Tab+Z as a Compact pilot): the doors sliding open to launch and shut a few seconds after, a
      shut bay sparking off your fire, a battery destroyed jamming its door open; frame rate with everything out.
- [ ] The Meridian against the Bastion in a fleet battle (Tab+X; as a Compact pilot the rival is the Bastion):
      broadsides from the Bastion's flank, its doors opening for its fleet, its forge core struck from above once
      exposed, its break-up; frame rate. Also the Encounters show's framing of the Bastion.
- [ ] No flicker on a capital's hull (Tab+H for your side's, Tab+Z for the other's; Tab+X for both at once):
      fly slowly along the Meridian's back between its rings (its plates and the blue stripe on a pale hull, no dark
      patches shimmering through), past its flanks' windows and stripes, its rings' ribs and spokes, its gun muzzles
      and its stern's engine mouths; along the Bastion's flanks, into a bay (its back wall's glow, the lamp over its
      mouth) and past a door sliding open and shut (a Bastion raid, Tab+Z as a Compact pilot), over its forge
      canyon's glowing floor; and from a fleet battle's far side, the rival's hull at about 2000 (some shimmer may
      return past that: see the backlog). Markings now stand 1.5 off the hull and an open door leaves a 1-unit lip at
      its mouth's top and bottom: check neither looks wrong at a glancing angle.
- [ ] Your side's capital in a squadron sector (Y, the first two entries; as a Compact pilot the Meridian, as a
      Hegemony pilot the Bastion): the route card's YOUR CAPITAL line and the arrival line; the wing flying out of its
      bays (a Bastion's doors opening for them); a hurt wingman flying back in and out again after its repair; the
      turrets' bolts (drawn and heard as the wing's) reading as your capital's; enemies not waiting at the bay's mouth
      while you are aboard; frame rate through the waves and the boss.
- [ ] Your capital's traffic (a squadron sector with your capital, its waves shot down; `npm run shot -- capital-traffic`
      shows stills): does it feel alive in motion from 200 and 600, without clutter or glitter? Tugs, shuttles into the
      Meridian's bays (onto the Bastion's sponson roofs), trams, cranes, barges into the forge, hull crews. Does anything
      ever read as an enemy or something to shoot? Fly at a tug (it slides away), line up on a bay (its shuttle goes),
      bring an enemy close (they clear off); land while it is all out. Heat and frame rate on the laptop.
- [ ] Capitals clear of the bodies (Tab+H facing a planet or a corona's star from near it; Tab+Z and Tab+X in a
      sector with a planet near the middle, Tab+N for a ringed giant or a corona): the capital arrives clear of the
      body, its nose flipped or turned away when the plain broadside would not be, and still in view; crawling, it turns
      off a planet ahead and slides past it; crippled (J in a raid) beside a planet, its drift stops short of it. Does a
      capital turned well off your heading still read as arriving ahead of you?

- [ ] Read the fight (Tab+X flying for a side, then again from the other side for the other design): does a first look say
      what to shoot and why? The one amber `NEXT` mark (with what breaking it gives) holding still as you circle the
      capital; the goal line and steps matching it; pointing at a gun behind a shield or a bay's shut door, the dashed
      bracket with what to break, and the spark on hitting it; `BROADSIDE ×n` under each hull bar, counting and flashing
      when a part falls, and the loser's bar blinking; the news at the bottom left (`FORE SECTION OPEN`, `THEIR BAY IS
      GONE`, `WE LOST AN ENGINE`); the centre saying only `THE FLEETS CLOSE`, `RESERVES OUT`, `CORE EXPOSED` and how it
      ended. Is `NEXT` easy to find against the hull, and the mark's two lines too much on a small window? Frame rate.
- [ ] The fleet as a war (Tab+X flying for a side, from both sides; play one to its end): groups leaving the bays about
      every 14 s; do you see two fleets meet in the middle, ships die, and bombing runs go in? A bomber you shoot from near
      turns on you, then goes back to its run. At half a hull bar `RESERVES OUT`, and more ships than before. The six job
      marks: useful, or clutter? An outlined red arrow at the edge for a breaker or raider at your own capital. An Aegis
      beside its bombing run (Tab+X from sector 8): is it clear that it must die first? Does breaking parts with half your
      damage still feel worth it? Frame rate and heat at the fullest, on High.
- [ ] Living capitals (a squadron sector with your capital, a raid with Tab+Z, a battle with Tab+X, each side): from 600
      and from 200, does each read as a warship with some lights on, not an apartment block and not dead; is the
      Hegemony's shape clear on its shaded side; at battle stations, is the dim red at the bays and bridge enough warning; crippled and falling, does the power dying read; the Meridian's sunlit side, too glary?
- [ ] A raid's frame rate and the Mac's heat alongside a capital on High, against before.
- [ ] Capital damage in motion (a raid, Tab+Z, each design; then a battle, Tab+X): break parts and fly off to 500 and
      more, on the lit and the shaded side. Do the fires and smoke move like fire; is a finished section plain; is
      anything too orange? Close by: the torn edge, the crew that comes out after a few seconds, its welding.
- [ ] A capital falling (a battle, wear its bar down; a raid's finisher): the power going section by section, the
      pods streaming off both flanks and flying on after the split. Are pods ever taken for missiles or enemy fire? Fly
      through them: they slide aside. The same at Low.
- [ ] The Hive-ark in motion (`npm run shot` shows stills only): raid it and watch 200 off. Do its seams of
  light swell slowly, without swimming or flickering on the plates?
- [ ] The Hive-ark (a raid card from sector 8 flying for the Compact or Hegemony; `npm run shot -- hive-ark`): does it
      look alive and readable, the membrane thin enough; do the sacs' roots read and is 8 s fair; do they grow back
      noticeably; the maw's breath (is it dodgeable); its sounds (all reused); how long the raid takes a person.

## Main batteries (main-batteries)

- [ ] In a fleet battle, watch a capital's big guns as it jumps in: they finish turning to the rival over a few
      seconds. Does the turn feel heavy enough (10° a second)?
- [ ] Stand off a flank through a few broadsides: the flashes roll bow to stern, barrels run back and come home, shells
      leave the barrels. Epic, or cluttered?
- [ ] Break a section: its battery sags, darker, and stays silent. When the rival falls the rest swing to the nearest enemy, else home.
- [ ] Fly close along a swung battery: the old barrel line still stops you (see the backlog). Noticeable?

## Guns that turn (living capitals PR 2)

- [ ] A squadron sector with your capital, each side, close to a small gun as fighters attack: does it snap to its shot
      and then follow smoothly, or twitch? Is it noticeable from your usual distance?
- [ ] Clear the sector and watch the big guns: do they swing slowly to a lone enemy and back fore and aft, never to you?
- [ ] The red beacons on the turrets: calm enough, visible enough? They go out with the turret (a raid, Tab+Z).
- [ ] A fleet battle (Tab+X) watched from a kilometre off, over dark and over the star, High and Low: does a broadside
      read, without glare? Are the larger shells right close by too?
- [ ] Break a capital: do its guns stay as they lay as the hull splits?

## The Shepherd (side ships PR 1)

- Buy and fly it for the Compact: does the pack read as your drones and not as a second squadron, with wingmen and
  without?
- The drones are small: can you see them go out and come home against a bright planet, a star and a nebula?
- Firing on and off: does the pack's turning out and coming home feel right?
- One drone's shot sounds for the pack: enough, or too little?
- A rival calling you out one on one: the pack holds off. Is that what you expect?

## The Shepherd's perks (side ships PR 2)

- Fly each pair in turn: can you tell from the chase view which one you chose? The drones are small, and the pictures
  show them best against dark sky.
- Finish the job and Picket: is a pack that fights on after you let go a help, or does it take the fight from you?
- Wingman's mind: does "your target is a hint" feel like a wingman, or like a pack that will not listen?
- Pack tactics: do the drones read as spread over the enemies, and does one breaking off to your side show?
- The drones hit much softer once taught (about a quarter to two fifths of their damage at three perks): does a perk still feel like a gain?

## The Ironclad (side ships PR 3)

- Fly it for the Hegemony: do the turrets read as yours, firing from the flanks and never ahead? Do the charges' spray
  and the broadside feel like a battleship's, or like noise?
- Can you turn a flank to a target on purpose, and do the two HUD pips tell you when that side's broadside is ready?
- The sound: a low thud a charge and a shell. Heavy enough, and too much with four turrets?
- Hull and turrets against a dark sky, a bright nebula and a star; the muzzles' faint glow when a flank is loaded.
- It turns as the Wayfarer does: does it still feel heavy, and is a fast dart that circles you a chore to kill?
- From the chase view, do the engines' flames hide the stern?

## Sector environments

- [ ] Close calls (close-calls): boost past a big rock or along a capital ship, a few units off. Is the whoosh loud enough
  over the engine, on the right side, and is the view's small roll felt but not noticed while aiming? With wingmen and
  raiders about, do the whooshes from passing ships come too often?

- [ ] Pilots and a star's heat (Tab+N to a corona; fly along the edge of the star's heat with enemies on you, then
      with a squadron): enemies and your wing turn off the heat rather than chase you through it, at most grazing it,
      and none burns up in it; one turned back at the arena's edge beyond the star goes round the heat, and so does
      your own autopilot home from past the edge. Does a fight by the star still feel fair (none of them hiding in it)?

## The HUD

- **HUD names (names over ships, roster cards, the enemy's roster).** Seen in a browser by the builder at 800×600,
  800×520 and 560×500 (an elite beacon wing, an elite wave, a bounty's ace, a boss with elites out, Tab+X, Tab+Z):
  see docs/mockups/hud-names/. Not seen:
  - [ ] A squadron sector (Y) with three or four mates and anonymous wingmen flying close together: do the callsigns
        over them stay readable, and does a name hide cleanly (its chevron staying) when two would overlap?
  - [ ] A named pilot of the rival's (their marker reads their callsign, a rival starred, in their side's colour) and
        their card on the right (VETERAN / REGULAR tag, their kit as chips), most dangerous first.
  - [ ] The comms feed with the roster cards at 800×450: feed, cards, radar and gauges still clear of the status.
  - [ ] Do the chips' short names (PLS, SCAT, SEEK, BULW...) and the module icons read without a tooltip (the HUD
        takes no pointer, so none shows)? With a screen reader, a card reads its name and kit in words.
  - [ ] A short window (about 800×450) with a ship carrying several secondaries and modules (seen with one secondary
        and three consumables: two enemy cards, clear of the bay; docs/mockups/hud-names/after-elites-800x450.jpg).
  - [ ] A capital raid in a window under about 760 px wide with a named pilot out: the right roster clear of the
        raid's readout at the top left.

## Controls

- **The dock redesign** (seen by the builder at 1280×800 and 700×800 on a fresh save; not at a phone's width, not with a
  full fleet and arsenal owned).
  - [ ] The Shop's rail, rows and pane with many items owned and levelled: do the pips, prices and the detail read?
  - [ ] The rank track's dots (every other one named) at your own window size; a dot's perks in the pane.
  - [ ] The foot with your side, title and Switch side at a narrow width; the Switch side dialog's three cards.
  - [ ] The Loadout's choices column with a full arsenal: does it stay in view while the blueprint scrolls?
  - [ ] The Encounters rail flying for each side, and on a phone's width.

- [ ] Key rebinding in the pause menu's Controls: swapping two keys, a refused key's message, reset, hints following.
- [ ] Controls in Firefox, and with a screen reader, if either matters to you.

## Encounters

- [ ] The Encounters tab's page bar (Compact … Capital ships, each with its met count): its look, the pressed page,
      and how it wraps on a narrow window. Reach it from the dock between runs, or mid-run from pause.
- [ ] A side's opening (who they are, how they fight, what beats them) above the tiles, once something on its page is
      met: does it read, or does it push the tiles too far down?
- [ ] A tile's second line (Compact ×5) and the card's "Destroyed ×12 · Compact ×5".
- [ ] Each side's show of a shared type (a dart, a gunboat, a buzzsaw on the Compact's, the Hegemony's and the Rogues'
      pages): the ship in that side's look, its pack and anything it guards flying with it. Only the DOM was checked
      in a browser: the shows were never seen drawn.
- [ ] The Bloom's page: the skimmer and the other creatures, and their shows as before.
- [ ] The Pilots pages (fly for the Compact or the Hegemony): on the rival's, their pilots as tiles, a rival starred
      and one recovering marked OUT, the dossier in the pane, and a pilot whose ship you know shown in their side's
      look; on your own side's, the note pointing to the War tab. Never opened in a browser: they landed with war
      PR 2 during the rebase.
- [ ] The rider's show on the Bloom's page: the gunboat it takes, now in the Rogues' look.

## Look and rendering

- [ ] No black square when an enemy missile lands (the owner's report, 2026-12-07): from sector 3, or Tab+6 a few
      times for missile frigates, let their missiles land on your shield and on your hull; no black square, the shield
      bubble flashes blue as before. Also glance at a planet's rim, a city's shield domes (L until a city biome), a danger
      zone's shell and the sea (L until a sea biome): their edge glow looks as before. Not reproducible on the M2 Pro it was built on, so a missing square there
      proves less than one on the machine that showed it.

## Ground sites PR 1 (readable targets)

- [ ] Start a run, `I`, `N` to sector 5, `L` to a surface and `L` again to cycle: on open ground a site's required
  targets stand about 1.6× their old size with a slow red beacon on top; its optional flak and other guards, the
  tanks, silos and walls have none. Fly at it from about 100 up: the targets read from a distance, and a shot that
  looks on one lands.
- [ ] Cycle to a city (sector 5 or later): each dome's target stands on a roof, a raised plaza or a tower top, with
  its beacon; the dome still covers it; the generator outside is twice its old size with a beacon. Flying into a
  stand once its dome is down crashes into it as into any building.
- [ ] The beacons look like a soft glow, not a hard dot, and stay red over the bright desert and the white ice (the
  dish generator's sits over its own purple core and reads fainter there).

## The ground radar readable (ground-guards-scale)

- [ ] Start a run, `I`, `N` to sector 9, `L` to a surface and `L` again to cycle: a site's radar dish stands a little
  bigger (1.15×) with a slow amber beacon on its top, and the HUD marks it `RADAR <distance>` (an amber diamond like a
  target's, an edge arrow out of view). Its flak guns, batteries, mortars, beam towers and point defence grow as much,
  and every one stays smaller than the site's red-beaconed targets. Say whether the radar now reads, or should grow
  more (it can only grow past 1.15 by standing bigger than the smallest flak gun or battery targets).
  `npm run shot -- radar --sector 12 --seed 1` takes the stills.
- [ ] In a city (sector 9 or later) the district guards stand 1.45×, a district's radar with its beacon and marker;
  the guards stay clear of the stands, the generators and the buildings.
- [ ] The amber beacon reads apart from the targets' red over the desert and lava, and the radar markers do not crowd
  the HUD when several radars stand (a city has stood up to six).

## Ground sites PR 2 (shields you can trace, breakable shields)

- [ ] Start a run, `I`, `N` to sector 5 or later, `L` until a city. From normal height, each generator's power line
  reads as a line on the street, its cyan pulses running into the dome, and the socket where it meets the dome glows.
  The generator's core and coils read as the dome's colour (screenshots: `docs/mockups/ground-shields/`).
- [ ] Shoot a dome once: the message "SHIELDED · DESTROY ITS GENERATOR / OR BREAK IT WITH HEAVY FIRE" (two lines),
  and its generator's marker (or edge arrow) blinks for about 4 s. Once a run only.
- [ ] Keep firing at the dome with a maxed primary: it brightens and its bands quicken, then breaks within about 4–6 s
  ("SHIELD DOME BROKEN · STRIKE BEFORE IT RETURNS"); a level-1 pulse never breaks it. Its line runs fast while it is
  down; over its last 2.5 s it flickers back, and it comes up ("SHIELD DOME BACK UP") only once you are out from
  under it. Does 10 s down feel right?
- [ ] Shoot a generator: its line flickers and its dome shimmers. Each hit on the dome sends a bright pulse back down
  the line to the generator, which flashes as it arrives. Kill the generator: the line goes dark out to the dome in
  0.6 s, then the dome falls and "SHIELD DOME DOWN" follows.
- [ ] The radar: a faint cyan line from each live generator toward its dome (clipped at the rim), gone with the
  generator; the generator's square is cyan.
- [ ] Frame rate in a sector-15 city with five domes (the lines are one mesh; the dome shader does a little more).

## Decisions recorded 2026-11-27 (no check needed)

- Key labels stay as a US keyboard layout.
- The pause screen's Loadout affects only the current run; saved loadouts change only in the hangar.
- A boss's own fighters keep their side's radar marker.
- The Tether is to be made tougher, not rarer (done: see the sides design, "The Tether, tougher").
- The Compact's abilities are to be tuned up if they are still obviously weaker once Bloom space is in.

## Save slots (save-files)

- [ ] Run `node serve.mjs` (any port), open the dock between runs: the foot has a **Saves** button next to Reset progress; it is absent mid-run (pause screen) and in the published single-file build. Make a **New save**, change something (spend credits), **Overwrite** it, then open a second port and **Load** it: the progress matches, and Load and Overwrite each ask first. Look at the dialog's layout in a narrow window, and that Esc closes it. Finish a run and check the **Autosave** row appears with the run's credits.

## Quiet jets (quiet-jets)

- [ ] Fly any ship and steer gently (small stick): no side jets light. Turn hard, dodge, strafe or brake (throttle cut from speed): jets fire as short, fairly dim puffs. Watch a few AI ships in a fight too: they should fire only on hard turns.

## Boss odds (boss-odds)

- [ ] The route screen over a few warps: about half the ordinary cards name a boss with its pay (`BOSS · <NAME> ·
      <PAY> CREDITS`), the rest `NO BOSS · ELITE-LED FINAL WAVE` with its own icon (a star over two chevrons, violet).
      On the map a boss card's destination shows the red boss diamond beside its tag and `· BOSS` in the tag; a
      boss-less one shows neither. Check the mark does not crowd a tag on a narrow window (under 600 px the tag hides;
      the mark stays).
- [ ] Fly a boss-less sector (take a `NO BOSS` card; or debug N until one comes): the arrival says `· NO BOSS`, the last
      wave starts with `FINAL WAVE · ELITE-LED`, the phase line reads `FINAL WAVE n/n`, an elite (named on the right
      roster) leads it; once it is down the sector clears at once (`FINAL WAVE DOWN · SECTOR CLEAR`), the supply drop
      arrives and the gate opens, with no boss warning. Does the bigger final wave feel like a climax, not a slog?
- [ ] After two boss-less sectors in a row, every ordinary card of the next warp names a boss.
- [ ] Encounters: a boss's Found line reads `The boss of about half the sectors from N; the route card says which`.
- [ ] Boss weights: over a few runs, do the Carrier and Dreadnought come often enough, and the Leviathan, Maelstrom,
      Ovarch and Prism seldom enough without feeling gone?

## Planet flow (planet-flow)

Checked in a browser by the builder (2026-12-07, port 5210, through `window.starwake`): a straight-down boss sector
(arrival `SECTOR n · PLANET SECTOR · DESCEND`, the planet filling the side of the view, the dive), a two-wave
boss-less sector (both waves, the dive, the ceiling turning the ship back, the last target down clearing it, the gate
ring over an alien surface, the warp, the sector counted cleared), a one-wave boss sector (L down, the climb, the orbit
boss) and L on a boss-less ordinary sector (its surface ends it). After the rebase on #227, `npm run shot -- planet-down`,
`-- planet-waves` and `-- surface-gate` (new scenarios, `--sector 6 --seed 42`) gave the straight-down arrival, the
3-wave arrival line and the gate ring over the ground with GATE OPEN. Not looked at:

- [ ] The route screen over a few warps with a planet card: its planet line ends `· STRAIGHT DOWN` or
      `· n WAVE(S), THEN DOWN`; a boss-less planet card's last line reads `NO BOSS · ENDS ON THE SURFACE` with its own
      icon (a ring over a ridge). Does the icon read at a glance beside the boss diamond and the final-wave star?
- [ ] A straight-down sector by hand (take a `STRAIGHT DOWN` card): you arrive beside the planet, not facing it; is the
      turn down obvious, and does the squadron's wing come down with you?
- [ ] A two- or three-wave planet sector: the descent marker reads `OPENS AFTER THE WAVES` until the last is down.
- [ ] A boss-less planet surface by hand: climbing to the ceiling, the phase line warns `CEILING · IT TURNS YOU BACK`
      and the ship is turned back down (`LEAVING THE SECTOR — TURNING BACK`); once the last target falls, the clear, the
      supply drop and the gate in the air ahead, under the fog; is it easy to find in thick fog (the gate marker)?

## Boss arrival spot

- [ ] A boss reached in a run (the sector's boss timer; the Tab+9 etc. debug keys still place one 350 dead ahead on purpose) arrives in view but off your cursor, to a different side each
      time, never dead ahead; the warning, the warp-in flash and the arrival message are as before.

## Screenshot tool (shot-tool)

- [ ] On Windows, run `npm run shot -- route --seed 7` (Chrome in Program Files, or `CHROME` set): three PNGs in `shots/`, not blank. The route screen's lower detail card runs past the bottom edge at 1280x720; check it in a real window.

## New primaries PR 1 (the Needle gun, the flak retuned)

- [ ] Shop, flying for a side below rank 1: the Needle gun sits in Primaries after the rail driver, locked as side gear
      looks ("Primary · from rank 1 with any side", "Rank 1 first · 500"). To reach rank 1 on a fresh save, pick a
      side, then in the console `starwake.progress.standing = { <side>: { points: 10 } }` and press Shift+C (it saves
      and refreshes the dock). The Ranks page lists "Needle gun" at Corporal on every side's ladder.
- [ ] Fly the Needle gun: a fast stream of thin silver darts with a light high tick. Fire just off a weaving dart or
      strafer with it under your sights: do near misses curve in and land, "a little" and never a lock-on? Does the
      sound sit softer than the pulse blasters' at 16 a second?
- [ ] From sector 7, an elite dart or strafer on the Needle gun (the roster card's `NDL`): its darts in the enemy colour,
      curving a little onto you. An elite wingman's on it (your rank 1 and up) in the ally colour.
- [ ] The flak cannon: two or three heavy shells, each burst visibly wider; with a pack bunched up, one shell catches
      several. Does the 3–4 s recharge feel like a weapon to save for a pack rather than a nuisance?

## Six kinds of ground site (site-layouts)

- [ ] Press L on a surface to cycle biomes (I for invincible) and fly over each site, or look at the screenshots in
      `docs/mockups/site-layouts/`: a **fortified base** (walls on an uneven outline, a gate with two bunkers, the
      targets off centre), a **ridge battery** (guns on ledges along a ridge or a cliff edge), a **canyon run** (targets
      down a gully's floor), a **spread outpost** (4–6 small emplacements joined by trenches, roads or pipes), a **shield
      network** (a dome over the targets, two or three marked relays outside it, each with its line; destroy them one by
      one: the dome dims a step each, and drops with the last), **islands** on an ocean and **shelves** on lava, and an
      alien world's **nests** (spires and pods joined by glowing root-veins). Does each read as its kind from attack
      height, and can every target be shot from its way in? Is a network's relay hunt a fair price (it adds about 10–17 s
      of firing to a surface; see the spec's Built: PR 3), or should breaking the dome be the usual way through?
- [ ] A city from sector 7 (N to advance): about half have one district with rooftop relays, their lines running over
      the roof, down its side and along the street to the dome.

## Moving targets (ground-sites-4)

- [ ] From sector 5 (N to advance, L to cycle biomes, I invincible), find a surface with a convoy (or look at
      `docs/mockups/ground-sites-4/`, or `npm run shot -- convoy --gpu`): a column of three armoured trucks (one with a
      flak gun on its back) driving a track toward a hangar, on rocky, ice, lava or desert ground; a desert's or a city's
      train on its rail (two cars in a city, along the avenues); an alien brood of crawling sacs along a glowing trail to
      a burrow. Does the road read on each biome's ground, so you can see where it goes and cut it off? Do the vehicles
      ride their road well over bumps, up slopes, round bends and over bridges (no sinking, floating or jitter), and do
      the bridges (decks on piers, not solid: you can fly through one) look right? Does a vehicle entering its shelter
      vanish cleanly? Do the columns read as coloured vehicles (navy, oxblood, rust, bottle green, teal, plum), not black
      blocks, on each ground?
- [ ] Let a vehicle escape: the HUD says "CONVOY ESCAPED · −600 BONUS" (sector 9, six targets), the objective's line
      and a boss-less surface's clear line show the cost, and the sector is not flawless. Is the cost right?
- [ ] Is the pressure right? The column sets off at once and takes 1–3 minutes to its shelter (trucks 14 a second on
      the flat, the train 18, the brood 9); clearing a surface with a convoy takes a pilot with perfect aim about a
      minute. Should it be faster, or wait until you are near?

## Dock mid-run (dock-midrun-crash)

- [ ] Land aboard a capital ship, press Loadout in the bay panel: the dock opens on the Loadout tab. Then pause (Esc), press Loadout: the dock opens over the paused game; Back resumes. Try once with a fleet battle won this run.

## Bay clock (bay-timer)

- [ ] Land on your capital (Tab+H's carrier): the bay panel shows "Bay clears you out in 60 s" and counts down once a
      second. Open Loadout: the same countdown shows in the dock's header. Does it read clearly, and is a minute enough to
      repair, rearm and refit without feeling rushed?
- [ ] Let it run out in the bay panel and, again, in the Loadout: you are flung out as with Launch, the panel closes,
      `THE BAY CLEARED YOU OUT · LAUNCHED` shows, a refit made beforehand is still fitted. Pause (Esc) while aboard and
      wait: the clock must not move.
- [ ] A fleet battle's opening (Tab+X-style battle sector) still launches you by itself after about 1.5 s with no
      bay panel.

## Objective markers (objective-markers)

- [ ] An intercept in a nebula (Tab+O to the intercept, Tab+N until the environment is a nebula): with the courier
      in view, is the red ring with four ticks unmistakable against the gas, with COURIER and its distance under it? Turn
      away: the larger red edge arrow carries the same label. Does it read at the very start, when it is far?
- [ ] An escort (Tab+O): each freighter's azure box shows FREIGHTER 1 to 3 and its distance; turn away and each
      azure arrow carries its name. Do the names crowd when the three fly close together, and does the one that gives
      way (a nearer name covering it) matter?
- [ ] An edge arrow's label in the lower-left corner can sit over the radar: does that bother you?

## Rival flights PR 1 (rival-flights-1)

- [ ] A rival flight: with a war on and sector 4 or later in the rival's space, a rival with a score to settle arrives at
      the head of a group in the middle wave (or press N to step sectors; chance flights are 1 in 15 at sector 1). Check
      the nameplate (`RIVAL · CALLSIGN · NAME · TIER SHIP`), that they fly one of the six player ships in the Hegemony's or
      the Compact's paint with a personal marking, and that the wave around them is no smaller.
- [ ] Their dodging: line one up in your sights and watch them react. A jinker weaves and keeps firing, a hunter
      corkscrews around your line of fire, the rest break hard across it. A quick pilot dodges sooner, a pushy one turns
      back in sooner. Say whether it reads as a pilot dodging, and whether a fight feels about 12 s for a rookie, 18 for a
      regular, 25 to 30 for a veteran with a maxed rail driver.
- [ ] The long tail: some regular and veteran duels ran past a minute in the harness (5 and 13 of 48). Feel whether a long
      one drags.
- [ ] The war: a rival you shoot down now moves the front line (a `rival shot down` line in the war summary).
- [ ] The War tab's pilot dossier: `Flies` reads tier · ship (Veteran · Gunship), and the kit is the rival kit.
- [ ] A rival's kit at your wing: in a squadron sector with a rival flight, watch a rival fighting one of your wingmen or
      mates. Their missiles and flak should go for that wingman (no lock warning for you), and a wingman carrying flares
      should throw them.

## Gate clear of wrecks (gate-clear)

- [ ] A fleet battle: take the rival capital's finisher while looking at it. The warp gate opens clear of the
      ship and its breaking sections (turned off your nose if need be), and no section drifts through it while you
      fly to it. The same for a raid capital crippled while you face it.

## Encounters fixes (encounters-fixes)

- [ ] Dock, Encounters, Capital ships (both destroyed at least once): the Meridian's and the Bastion's previews show the
      whole ship, centred and large once it has jumped in, as the view turns round it, and hold the frame rate.
- [ ] Flying for the Bloom: both navies' Pilots pages show their rosters, and a tile opens its dossier.
- [ ] Encounters, Bosses: the carrier and the dreadnought read as command ships.

## Capital and boss parts, and the Bastion's hull (capital-parts)

- [ ] Tab+Z (a capital raid), at attack range (300 to 600): do the Meridian's azure and the Bastion's bronze turrets,
      bays, engines and emitters stand out from the hull at a glance, without looking like a required target's beacon? The Bastion's parts glow
      nearly the amber of a ship that hurts on contact (a Rammer): confusing on guns bolted to a hull, or not?
- [ ] The Bastion from its star's side and from its shaded side, near and 900 out: its terraces, buttresses, bronze
      bands and doors read, and it still feels like the Hegemony's, heavier and darker than the Meridian.
- [ ] The same in a nebula: past about 500 its gas still hides the ship (on purpose); is that right for a capital?
- [ ] The bigger point-defence turrets and terrace batteries: easier to hit, and not too big for the hull.
- [ ] A ringfort, a leviathan, a maelstrom and a dreadnought: their bigger turrets, pylons, nodes and broadside batteries
      sit well on them, and the fights last about as long as before.

## High quality's cost (high-perf)

- [ ] High quality on the MacBook Pro, full screen: a space sector, a fleet battle (Tab+X), a surface (L) and a city
      hold the frame rate; P shows the worst frame, its GPU part well under 16 ms.
- [ ] The sky while turning slowly all the way round and over the top, on High and Low: no seams between its parts, no
      steps in the dark clouds, the stars as sharp as before; the same in a nebula sector (Tab+N until one).
- [ ] A planet sector's opening, flying down to the planet: its ground stays as sharp as before right up to the clouds.
- [ ] Switching High and Low back and forth in the pause screen, and resizing the window, on both: no black or stretched frame.

## Walls of dust and tornadoes (dust-storms)

Start a run, `I`, `N` to sector 5, `L` to a surface and `L` again until a desert. Its two walls of dust and two tornadoes
are there from the start.

- [ ] From across the arena: each wall reads as a wall of dust, no corner or straight edge in its outline, its billows
      rolling slowly. Two tornadoes stand out as columns, leaning and swaying.
- [ ] A wall crossing a mesa: dust stands on the sand and rolls over the top at once; rock sticks out of it, and the wall
      does not jump up or down as it crosses.
- [ ] Boost straight into a wall: the view closes smoothly over the edge, with no flash of clear air and no hard line,
      and opens as smoothly on the way out. Inside, enemies lose you.
- [ ] Follow a tornado for a minute: it keeps to the sand, turning back from mesas, sites and walls. Touch it: a little
      hurt, thrown up and spun, not again at once. It should not hide you.
- [ ] High and Low both: the same shapes and colours (Low has no wisps and softer light), the frame rate steady with a
      wall filling the screen.

## The bounty ace buffed (bounty-ace)

- [ ] A bounty sector (`T` cycles this sector's twist; `N` for a later sector): the opening note reads "BOUNTY · AN ACE IS
      HUNTING YOU", and in the middle wave the ace's arrival is called, "ACE VEX · GUNBOAT". Seen in `npm run shot -- ace`.
- [ ] Hold the ace in your sights (sector 8 on; seldom from sector 4, never in 2 and 3): it rolls off your line on its
      boost, its domes still firing, and the dodge reads as a rival's does. Not seen in motion.
- [ ] The feel of the fight at your own upgrades: about 19 s at full upgrades in sector 4 and 34 in sector 12 in the
      harness, 36 s with nothing upgraded in sector 4, and far longer in a light ship from sector 7 (see the backlog).
      Hard but fair, or a slog?
- [ ] The rest of its wave leaves the ace alone and it stays on you (cloak, and it may turn on them).
- [ ] From sector 10 its roster card shows both secondaries (seen in the shot), and you are locked or shelled by both.
- [ ] The Encounters tab's Elite badge on the gunboat (after you have downed a kitted one) reads well with the ace's levels.

## Bosses that last (boss-staying)

Stills: `npm run shot -- braced --gpu` (a carrier and an ovarch, soft, hardened, sealing, sealed, cooled).

- [ ] Fight a carrier with your own ship (Tab+9 brings one): does it feel like a boss now, and is it over in half a
      minute to a minute? Does the hull hardening read as the boss bracing (its seams glowing hot, HARDENED), and never
      as your gun being broken?
- [ ] Take it to 60%: the bar stops at the mark and turns blue, SEALED counts 5 down, the hull flares white. Is it plain
      that you should turn on its parts or get into place, and does 5 s feel right?
- [ ] With the sound on: the knock of a hit on a sealed hull against a plain hit's crunch, and the slam and low note as
      it seals.
- [ ] A creature (leviathan or ovarch): its hide paling reads as the same thing. The ringfort, the maelstrom and the
      prism in motion: their seams glow without shimmering as they turn.
- [ ] Break a vent or a bay while it is SEALED: panels tear off and the bar drops as the seal ends.
- [ ] Encounters, Bosses, any boss: the Hull line reads well under Weaknesses.
- [ ] With a fully upgraded ship a boss's hull is HARDENED for most of the fight: a strong and a weak weapon still look
      and sound like it, and with a strong one's bright sparks the glowing seams still show.

## The brake, and the debug keys on Tab (shift-brake)

- [ ] Hold Shift at full throttle, and from a boost: the ship slows hard to its least speed, the two retro jets by the
      nose burn the whole time it slows, and the engine's note falls (sound on). Let go: it picks up to the speed you
      had. Is twice the usual rate enough to make a chaser overshoot, and not too much for an ordinary slow-down?
- [ ] On a planet (L), hold Shift flying level near the ground: the ship slows and keeps its height, never dropping.
- [ ] Shift held while you fight: the mouse, Q, E, C, X, F, R, 1 to 4, right click and the wheel (a mouse's, and a
      trackpad's two-finger swipe) all still answer. A sideways swipe on a trackpad now changes the secondary too.
- [ ] Safari, by hand: Shift slows the ship, the wheel picks a secondary with it held, and Tab+X starts a fleet battle
      without the focus leaving the game.
- [ ] Firefox, by hand: the same, and braking with a right click: its menu may open (a page cannot stop it); neither the
      brake nor the secondary stays stuck on after. Tab+' and Tab+/ open no Quick Find.
- [ ] Tab as the debug layer under your hand: Tab+X, Tab+9, Tab+1 (little finger on Tab). Letting go of Tab before the
      letter fires no ability or module.
- [ ] On Windows: both Shift keys pressed and let go one at a time leave no brake stuck on.

## The carrier, whole (carrier-course)

- [ ] Tab+9 brings a carrier (sector 1 is a good place). Fly beside it: does it read as a great ship going somewhere,
      its plume long on a straight and short in the turn? At 400 off it is small on the screen: is that far enough away
      to be stately, or too far to be grand?
- [ ] The flak ring: does it appear in time to turn off it, and is a ring round you too thick or in the way of the
      fight? With the sound on, the falling whistle comes with it and is not tiresome at a shell every 1.5 s.
- [ ] Sit still and let the flak land for a minute, then dodge it for a minute. Is the difference plain?
- [ ] Fly in along its flank: the flares come off the side you are on, chase you a little and give up. Fire a missile at it: the flares meet it.
- [ ] Shoot both bays: LAST STAND, the hatches underneath open, an elite dart leads the reserve out, and the
      carrier draws off. Is it a finish, or does it drag?
- [ ] Park in front of its bow: it goes round you.
- [ ] Encounters, Bosses, Carrier: the page and its tip fit and read well.

## Ground targets lit (lit-targets)

- [ ] A convoy (L to a surface with one, sector 9 up; alien for a brood) from its shaded side and its lit side, at
      attack range: the trucks, rail cars and sacs read as vehicles at a glance, the paints serious, not toy-like. Is
      the brick on rock, and each paint on snow and in a city's rain, clear enough?
- [ ] The lamps and windows: small and warm, no bloom washing the paint out, at boost and on Low quality.
- [ ] The brood against its glowing alien ground: the brighter flesh not too pale.
- [ ] Fixed targets and guards (guns, hives, generators, spitters) on each biome: lit, still their own colours, and not
      so bright they look like lamps.
- [ ] The beacon (and the radar's amber one), smaller and higher: still findable from far off.
- [ ] The first convoy of a sector arrives without a stall (its programs are compiled with the view's).

## The run-over screen (run-over-screen)

Seen by the builder only as stills (`npm run shot -- run-over`, software WebGL; `--fonts` for the real typeface).

- [ ] Die in a run: does the reveal (about three seconds: the title landing, each part rising, the numbers counting)
      feel good, and is it smooth over the live backdrop?
- [ ] Die with keys held (boost, throttle, fire): the screen does not skip or continue by itself; one press ends the
      reveal, the next is Continue. A click on Continue continues at once.
- [ ] A real record run, a war won and a war lost: does the hero line carry the moment?
- [ ] Details: open, read, Esc and Close; Tab stays inside. With a screen reader, the screen reads once, in final values.
- [ ] Close the page mid-run and reopen it: the screen is simply there, with no reveal.

## Engine flames (engine-flames)

- [ ] In flight, hold W to full, let go to slow with S, boost, brake with Shift: the flame grows with the speed, is a
      third longer while you are gaining, and draws in at once as you slow. Nothing flickers on a knock.
- [ ] Your own flame and glow at boost: the target ahead is as easy to see as before (the glow is never bigger or
      brighter than it was at the same speed).
- [ ] Hold Shift: your hull is readable, the glow and nozzles small and dim, and they come back smoothly with speed.
      In the dock's bay, are the softer engines right?
- [ ] The six ships in the dock's bay and in flight: is a bigger ship's flame clearly bigger? (Among yours the
      difference is small: the rule changes their length by under a fifth.)
- [ ] Enemies and wingmen (a dart, a gunboat, a frigate, your squadron): flames that follow what they do.
- [ ] Tab+H or Tab+Z: a Meridian's and a Bastion's flames from astern and abeam: long enough, not too long; J cripples
      it and they go out; break one engine and its mouth is dark.
- [ ] The wingman drone and the warp tunnel: the drone's flame follows it; the tunnel's is the full one.

## Messages in flight (flight-messages)

Seen by the builder only as stills with injected events (`npm run shot -- messages`).

- [ ] Fly some waves: is the centre quiet enough? Does anything you needed (a mate down, a station at 25%, a convoy
      freighter lost, a dome back up) get missed now that it is bottom left?
- [ ] The log in a fight: readable at a glance, friend and foe told apart, lines not gone before they are read.
- [ ] Dangers (beam, rail, TURN BACK) still catch the eye; a rider or leech warning stays under the reticle while it lasts.
- [ ] A rival arrives: the card reads as a story beat, not an interruption.
- [ ] On an 800×600 window: is the narrower log still easy to read?
- [ ] With a screen reader, cards and dangers are read, not every news line at once.
- [ ] Refuse the mouse lock (Esc, then click at once): the notice, now at the foot of the window, reads clear of the gauges.

## The frame-rate limit (run-cooler)

- [ ] `Frame rate: 60` on the MacBook's own screen (120 Hz) and on the monitor, full screen: evenly smooth in a turning
      fight, no stutter every few frames. The FPS in the corner reads about 60 (50 on a 100 Hz monitor, 72 on 144, 55 on 165).
- [ ] The same after dragging the window from one screen to the other without a reload, and on battery with Low Power
      Mode on (it holds the built-in screen at 60 Hz).
- [ ] `Frame rate: Display` (pause screen, beside Quality) draws as before; the choice is still there after a reload.
- [ ] Aiming with 60: does the ship feel any later to the mouse than with Display? If so, by how much is it worth the heat?
- [ ] A quarter of an hour of play on each setting: is the computer cooler and its fan quieter?
- [ ] The route tunnel and the dock's turning ship at 30: smooth enough, or should they run at 60?
- [ ] Click into another app from the route screen and from the dock: the tunnel and the ship stand still, and go on when
      you come back; nothing jumps.
- [ ] Low quality: ship edges and thin struts as smooth as before.
- [ ] An ion storm: the static still crawls over the screen while it lasts. A missile homing on you: its warning still blinks.

## Radio memory (radio-memory)

Seen by the builder as stills (`npm run shot -- memory`) and as transcripts; not heard in play.

- [ ] After a few runs at war, open a pilot's dossier (War tab): do the "Remembers" lines read as that pilot's history, and
      are they true of what you saw happen?
- [ ] When a rival who shot a mate down comes back, does the mate's line land? Did you ever hear one?
- [ ] Switch sides and fly: does anyone remark on your paint?
- [ ] An older save: it loads as it was, with nothing remembered.

## Rivals on the air (radio-rivals)

Seen by the builder as stills (`npm run shot -- rivals`) and as transcripts; not heard in play.

- [ ] A rival with a history arrives: is the card at the centre rare and short enough, and its two notes soft enough under
      the lock and missile tones? Compact and Hegemony should sound apart.
- [ ] An exchange in the log: can you follow who is answering whom while fighting?
- [ ] After being shot down by a rival: does their quoted line on the run-over screen fit?
- [ ] After a run no rival ended, the screen quotes a squadmate who came home: their last remark about something done (a
      sector cleared, a boss or rival down, a count). Keep it, or quote only the rival? (Left for your play, 2026-12-22.)
- [ ] A carrier's LAST STAND or a boss inbound takes the centre from a hail at once (the hail goes to the log): right?
- [ ] Lose a mate to the Bloom for good: does the echo read as theirs, and as wrong?
- [ ] A dozen runs: how often did a rival say anything at all, and did any line wear thin?

## Your wing waits for you (squad-wing)

In a squadron sector (the route's SQUADRON card), with three or four mates:

- [ ] Let go of the trigger for ten seconds: they close up on your shoulders and the fight waits. Does it read as
      waiting for you, or as their being broken?
- [ ] Fight as you like to: do they feel like help, neither idle nor doing it for you? Is the sector now too long?
- [ ] `GOING IN` on a mate's card as their turn comes: noticed, and gone soon enough (2.5 s)? Does the shorter hull bar
      beside it look right?
- [ ] An enemy on your tail: the mate covering you turns on it.
- [ ] A mate with an enemy behind them dodges, without flying into you or a rock.
- [ ] Land on your capital mid-fight (a squadron sector with it): the wing fights on while you are aboard.
- [ ] An escort with a wing, and a beacon wing: just as before.

## Rival flights PR 2

Fly a squadron sector from 15 on, then bring a flight of five from the browser console:
`starwake.sim.spawnFlight(starwake.run.war.pilots.slice(0,5))`.

- They arrive together in a vee ahead of you, one news line (`FLIGHT OF 5`) and one hail; all five have a card at the right.
- With a wingmate badly hurt, two of them turn on them within 12 s, marked `ON <NAME>`; hitting one of the two draws it off.
- With no wingmates, two come for you and the rest circle without firing.
- One shot down to under a quarter of its hull says `PULLS OUT`, turns away and jumps; no kill counts.
- Downing the leader and one more brings `THEY BREAK OFF`; the rest jump about 4 s later and the sector can clear.
- Does it read as a team that has come for you? Is five too much alone, and too little with four wingmates?

## Capital raid: sections and steps (raid-sections)

In a capital raid (Tab+Z; flying for either side, both ships):

- [ ] At any moment, does the line at the top tell you what to break next and can you find it without marks?
- [ ] One section at a time: does it read as three stages rather than one long list?
- [ ] The guns: big enough to pick out and hit, and few enough? Do the bursting shells feel fair?
- [ ] Fly close over the hull: are the guns unable to reach you there, and does that feel like a way in?
- [ ] A section falls: do you notice it go quiet, slow down and roll?
- [ ] The fire control's node: recognisable as the thing to hit (it borrows a generator's look until the look PR)?
- [ ] A squadron sector with your own capital: does it still cover you about as much?

## The city's structure (city-structure)

On a city surface (debug Tab+L draws it in the next palette):

- [ ] Fly it high, then low over downtown, the flats, the works and the spaceport. Is it still bland or empty? Too
      busy? The works and the spaceport are low and open by design: too open?
- [ ] A target's beacon and its HUD marker at attack height over a Neon noir downtown and a White and teal one.
- [ ] Fly under and along the elevated rail; chase the train to its station.
- [ ] Skybridges, pipe runs, hangars: does anything you hit differ from what you see?
- [ ] Sandstone is close to one colour (browns). Enough?

## More lines (squad-lines)

- [ ] Read the new lines (`docs/superpowers/specs/2026-12-21-radio-voices-lines.md`, "More lines (PR 7)") and strike any
  that do not sound like the pilot who says them.
- [ ] Two or three runs with two or more mates picked: whether the squad now talks too much (more moments find a line, a
  third kill in a moment above all).

## Plain lines (plain-lines)

- [ ] Read the new lines (`docs/superpowers/specs/2026-12-21-radio-voices-lines.md`, "Plain lines (PR 8)") and strike any
  that do not sound right.
- [ ] Two or three runs with a guardian and others picked: whether the talk feels less jokey, and whether the guardian's
  call comes about as often as before.

## Capital raid: marks and the scramble (raid-scramble)

In a capital raid (Tab+Z; flying for either side, both ships):

- [ ] Without reading anything first, can you tell from the screen what to shoot next, near and far?
- [ ] The amber brackets and labels: too loud, too small, or in the way in a fight?
- [ ] A dashed bracket with `AT THE BOW` or `UNDERNEATH`: do you know which way to fly?
- [ ] The bay's red flare and siren: seen and heard in time, and calm enough?
- [ ] Do you see the fighters leave, and does the raid feel alive without being crowded? Do you ever look round and miss
      them?
- [ ] The scramble card at each new section: welcome, or one card too many?
- [ ] The frame rate and the Mac's heat with eight fighters out beside the capital on High.

## The city's life (city-life)

Reach a city: in flight, L until the biome is a city (sector 5 up); Tab+L turns it to the next palette.

- **Traffic**: does it read as traffic, never as an enemy, a shot or a target? Is there enough downtown? Fly into a
  lane: the craft should part round you and never fill the screen.
- **A target's beacon and HUD marker** at attack height over a Neon noir downtown and a White and teal one.
- **Street lamps** by night and at dusk: the posts, and the pools on the road, from street level and from high up.
- **Searchlights** (Neon noir, Sandstone): quiet enough? **Steam** over the works: smoke, not beads or blobs?
- **Heat and frame rate** on the MacBook: ten minutes in a Neon noir city, on High.

## The squadron duel (squadron-duel)

Fly squadron sectors from sector 4 until a route card reads `SQUADRON DUEL` (about one squadron card in two).

- Does it feel like squadron against squadron, or like you against a few ships?
- Can you always tell who is left on each side and how near each is to breaking? The bar, the tick, the names.
- Their pilots are 2.2 times as tough as anywhere else. Too spongy? A duel you win by pulling your weight, or a slog?
- Some duels end within seconds (their leader shot down at once). Welcome, or a let-down?
- `BREAK OFF`: do you find the hole astern when you want it, and never fly through it by mistake?
- The nine new lines your squad says as it breaks off.

## The dreadnought's course (dreadnought-course)

- [ ] Tab+0 brings a dreadnought. Fly beside it: does it move like a heavy warship, and unlike the carrier?
- [ ] The steadying: its plume shortens and it holds its line before the lance. Is that a tell you can read in time?
- [ ] Stay on its flank without dodging: the batteries now speak nearly all the fight. Deadly, or too much?
- [ ] In its last phase it turns bow-on and bears in while it lances: fair, and can you get out of its way?
- [ ] As its hull seals it swings its broadside to you.

## The capital raid's finishers (raid-finishers)

Reach a raid (a route card with a capital), then J cripples the ship and its finisher opens.

- Ring run (as the Hegemony or unaligned): is the line of light plain to follow, and does flying through the rings feel
  like the ending? Do the flashing rings read in time to wait them out?
- The forge (as the Compact): can you tell a column about to rise from one burning? Is it too easy?
- Does the break-up chase you out, and does a ship jumping away read as a miss and not a bug?

## The finishers in the fleet battle (battle-finishers)

In a fleet battle (Tab+X, flying for a side), J brings the rival's bar down to one broadside; J again, once its finisher
is open, takes it.

- Is it plain, in the middle of a fight, that the finisher is open and where to go? Is 30 s enough from where you were?
- Leave it: do your capital's last shells and the rings going one by one read as your guns finishing it?
- Does the ring run still read with both fleets about, and do they get in the way?
- Your own capital falling (hold fire and let it lose): do its rings going, with nothing for you to do, read well?

## Honest targeting (honest-targeting)

In a capital raid (Tab+Z), against a boss (its Tab key) and over a city (L to a city):

- [ ] Flying round a capital, does the bracket stay on things you could shoot, without jumping about?
- [ ] Aim plainly at a part in the open: is it ever refused?
- [ ] `SHIELDED`, `DOOR SHUT`, `DOMED`, `FAR SIDE`: read at a glance, and is the dashed bracket clear enough?
- [ ] A fighter passing in front of a shielded turret: does your lock stay on the fighter?
- [ ] A ship flying behind a hull or a hill: is losing it after most of a second right, or annoying?

## The leviathan and clinging acid (leviathan-offence)

Tab+- brings a leviathan.

- [ ] The lunge: when it stops and goes dark but for its jaws, do you see it in time, and know which way to turn?
- [ ] The rising growl: heard over the fight, and not annoying by the tenth time?
- [ ] Does the strike feel like a proper boss's heavy hit?
- [ ] ACID on the shield gauge and the green fumes on your ship: is it plain why your shield is not coming back?
- [ ] The globs: is it worth shooting them far off, and are the clouds they leave fair?
- [ ] In its frenzy (all four nodes gone) it lunges twice: exciting, or too much?
- [ ] Do not dodge for a while: a stock ship lasts about 15 to 25 seconds. Right for this boss?

## The capital raid's look (raid-look)

In a raid (Tab+Z), and J to open its finisher.

- [ ] From about 500 off the Meridian: can you tell the shielded, open and dead sections apart at a glance?
- [ ] The Bastion (fly for the Compact): does a dead section read as dead, and still as a ship? It has no sleeve.
- [ ] Shoot a shielded turret: does the ripple say "turned away" without glaring?
- [ ] Close to a ring on the ring run: are the light line and the coupling easy to pick out?
- [ ] The forge's fires and the wreck after the break-up: alive, and not too orange?

## A score to settle and the nemesis (radio-nemesis)

Fly for a navy until a rival has shot you down and you have shot them down (two dealings make a nemesis at the bank).

- [ ] Meet a rival you last shot down: do the hail's card (`RIVAL · SWORN · YOU`) and the words under their name say
      plainly that they are after you, without clutter in a flight of five?
- [ ] They do not break off when hurt. Fair, alone against a flight?
- [ ] A squadmate they once shot down swears back: can you see them go for that rival?
- [ ] The War tab after a run that names a nemesis: the title at the head of the rivals, the news on the run-over screen.
- [ ] The third victory over a nemesis: their last words, a few quiet seconds, then one of yours. Does it land?
- [ ] The bars on your hull afterwards, in the dock and from behind in flight: seen, and not too bright, on your ships?
- [ ] The new lines, listed in the PR: any you would cut or reword?

## A call for help, trust and the warning (radio-trust)

Fly a squadron sector or two, and a rival flight or a duel, with two or more mates picked.

- [ ] A mate calls: do the words, the `ON KITE` mark and its edge arrow tell you where to go in time to go there?
- [ ] Hit that ship: is it plain that you answered (their thanks, `YOU CAME FOR KITE · TRUST 1 OF 3` in the news)?
- [ ] Often enough to matter, seldom enough not to nag? A call comes in about one squadron sector in three, more than one a duel.
- [ ] The warning: one or two a squadron sector. Useful, or chatter? Is the amber arrow seen without looking for it?
- [ ] At trust 2 or more, let your hull go under a third: does somebody come, and do you notice who?
- [ ] The dossier's Trust row, in the War tab's squadron page: clear what it does?
- [ ] The new lines, listed in the PR: any you would cut or reword?

## Rival flights PR 3 (rival-survival)

Dock, Encounters, the rival's pilots page (fly for a navy). Seen as stills (`npm run shot -- encounters`), not in motion.

- [ ] Choose a few pilots: is the ship easy to make out in the pane while it flies and fights? An EMP or nova pilot's
      burst fills the pane for a moment every ten seconds or so: too much?
- [ ] Over a long war: do rivals you shot down come back often enough to notice, and do flights still turn up full?

## The ovarch's body (boss-offence PR 3)

Stills: `npm run shot -- ovarch --gpu --sheet` and `npm run shot -- ovarchline --gpu`. Seen as stills, not in motion.

- [ ] Fight it (Tab+key for the ovarch): does it read as big as a capital ship, and is the sac plainly its centre?
- [ ] Do the tendrils, the sac's swell before a birth and the jaw before a lob read in motion?
- [ ] Break a plate, then its gland: is the bared gland easy to see and hit, and do its veins going dark tell you?
- [ ] Is it too bright anywhere up close on High, or too dark on Low?
- [ ] Encounters, Bosses, the ovarch: does it fit its pane?
- [ ] On your MacBook: any more heat than before?

## Quarter and the one on one (radio-duel)

Fly rival territory for a few runs; `npm run shot -- parley --sheet` shows the moments staged. Seen as stills, not flown by hand.

- [ ] A rival asks for quarter: is four seconds enough to read it and stop firing? Do your guns, missiles or drone spoil it by themselves?
- [ ] Let one go: does the next meeting, their guns cold for half a minute, feel like something owed?
- [ ] A rival calls you out: is it plain that hitting them accepts, and that doing nothing declines?
- [ ] Often your wing has them dead or breaking off before you answer. Does the call come early enough?
- [ ] 50 credits a sector for winning: worth trying?
- [ ] The new lines, listed in the PR: any you would cut or reword?
- [ ] (parley-often) Over a few runs to sector 4 to 10, does one of the two come up about every four runs? Flights are commoner later; `N` skips sectors.
- [ ] (parley-often) A flight that breaks: do two or three asks at once read, or is it a clutter of nameplates and lines?
- [ ] (parley-often) One sworn to you calls you out: does `SWORN · YOU · ONE ON ONE?` fit under the nameplate, and do the six new lines sound like it?

## Hangar command: the panel and calling home

`npm run shot -- bay --gpu --sheet` shows it staged. Seen as stills, not flown by hand.

- [ ] Land with a hurt wing: are the rows and `3 All hurt` plain without reading anything twice?
- [ ] On your MacBook and the 2K monitor: is the panel the right size, and is anything behind it that you wanted to see?
- [ ] Call a ship and watch it: does `coming home`, `aboard 9 s`, then back out read well, with the news lines?
- [ ] In a fleet battle, do the two bars in the panel tell you enough to decide when to launch?
- [ ] Is `Hurry` worth its price, or never pressed?

## The ovarch's attacks (boss-offence PR 4)

Stills: `npm run shot -- ovarchburst --gpu --sheet`. Not flown by hand, not heard.

- [ ] Fight it (Tab+[): does the green sac and the whine give you time to turn and boost out?
- [ ] As the wall reaches you: is it plain enough that it is a wall coming, and not only a green tint?
- [ ] Break a plate and its gland: is the hole in the shell plain, and can you fly through it?
- [ ] Are the marks `under its plate` readable and not clutter?
- [ ] Is the stream's tell (the maw) enough now that it comes in phase 2?
- [ ] Is it too hard? A pilot who never dodges now sometimes dies with a fully fitted ship.
- [ ] Is the burst enough warned when you face away from it (sound only)?
- [ ] On your MacBook: any more heat during a burst?

## A duel that lasts (branch `duel-length`)

- Fly a squadron duel (a `SQUADRON DUEL` card, sector 4 up): does a pilot who falls back read as that (`KITE FALLS BACK`,
  the italic, dotted name on the bar), and can you chase them down without it becoming tedious?
- Does the last ship or two of a side make a fight or a hunt?
- Are rivals spongy at 2.2 to 2.5 times their usual hull and shield, and does their fire still feel like a threat?
- Four and a half minutes: too long for a duel you are not winning?
- Does a mate who falls back say so without sounding as if they have left?

## Fleet war build 4: an enemy that competes

`npm run shot -- warrivals --sector 8 --gpu --sheet` shows it staged. Seen as stills, not flown by hand.

- [ ] Play a few battles for each side: do they feel contested, and can you lose one without it feeling unfair?
- [ ] At 1:00, is their squadron's arrival noticeable enough (news for a pilot with no history, a hail for a rival)?
- [ ] Their pilots all go for your capital unless you hit them or one is sworn: do you miss being hunted?
- [ ] A rival goes home hurt and returns: does `<callsign> PULLS OUT` read right?
- [ ] Lose a battle: is the card and the way out clear?

## The Bastion's doors (living capitals §5.4)
- [ ] A Hegemony squadron sector with your capital: from a few hundred off its flank, the eight bay doors standing open
      and lit with no enemy near, two shuttles flying in and out without popping, the doors shutting about 4 s after an
      enemy comes within 200 and opening again after it leaves (does that flap in a busy fight, against the shutters?).
      Land, launch and call a wingman home with the doors shut.

## The ringfort's last phase and boss damage (boss offence PR 5)

- [ ] The minefield in a real fight: do the pale, red-lamped mines read from station distance in every sector, and are the
  faster blink and the arming sound enough to tell that one has woken behind you?
- [ ] Whether its waking mines ever reach a pilot who circles at gun range.
- [ ] The ringfort at a first meeting with its harder flak.
- [ ] A deep sector (14 up): the bosses' harder hits, the Ironmaw's among them.

## The prism and the Ironmaw move

- [ ] The Ironmaw's haul: the roar is heard, and being hauled at feels like a threat you can fly out of.
- [ ] The ring closing on its maw: seen in time to turn off the spit and the jaws, with the sound.
- [ ] The prism's glide reads as stately, not as a dart; its lance still leaves time to get out.
- [ ] Firing on the prism's face while moving across it: the returned shots are something you can dodge.
- [ ] Both at a first meeting with a half-fitted ship.

## The scatter gun (scatter-gun)

Buy the scatter gun in the Shop's Weapons and fit it in the Loadout, then start a run; `npm run shot -- scatter` shows
its states.

- [ ] The pellets read heavy up close and thin far off, against a gunboat at about 100, 250 and 400.
- [ ] A close kill: the boost bar's flash is seen without looking for it, and reads as "boost back".
- [ ] The feel of closing in: does a fighter die soon enough at the range you can hold, and does the refill carry you to
  the next.

## New primaries PR 2 (the Arc caster)

`npm run shot -- arc --sheet` shows the stills; these need eyes and ears on a real run.

- [ ] Shop, flying for a side below rank 3: the Arc caster sits in Primaries after the Needle gun, locked ("Rank 3
      first · 800"). The Ranks page lists it at rank 3 on every side's ladder. Its Loadout rows read plainly.
- [ ] Against one ship, trigger held: a violet strike from the firing muzzle to the hit, a spark there and a dry zap.
      No strobing at 8 a second, the target still clear? On nothing it runs out dimmer toward the end of its reach.
- [ ] Into a pack of darts or a needlefin shoal: the violet lightning jumping ship to ship, and one soft crackle after
      the zap. Readable at speed, and not too much at level 5?
- [ ] Over bright ground (ice): each arc has a darker edge in its side's colour. Yours is the palest, and your strike
      on nothing is faint there. Good enough to tell yours, allies' and enemies' apart?
- [ ] From sector 9, an elite strafer with `ARC`: its red arcs leaping from you to your wingmen.
- [ ] From your rank 3, a wingman or mate carrying it: blue arcs, never onto a rival you have terms with.

## The Brood (PR 2 and 3)

- [ ] The mimic in flight: does it read as a rock shut, and is its opening seen? From the chase camera you see its back.
- [ ] The jelly's beat and the mimic's shell in motion (the stills cannot show them).
- [ ] A seed pod in a busy fight: is it noticed and worth flying for?
- [ ] Falls now come about one every two or three sectors: does a loss feel fair, and the brood still worth having?
- [ ] The spore call's two creatures: told apart from your own?

## The Brood (PR 1)

- [ ] A Bloom run: do the pale creatures read as yours at a glance in a busy fight, against enemy creatures?
- [ ] Do they feel like help, not the fight done for you? Is a veilwing elder (wider than your ship) in the way?
- [ ] Whether one ever falls in real play (scripted flights almost never lose one).
- [ ] The comms lines ("Vael shrieks: hurt", "Sisk feeds"): often enough, and not too often?
- The Brood's look in motion (`npm run shot -- brood --side bloom` shows stills): wingbeats and tail at chase view, the
  swallow when one feeds, the flinch, whether a hatchling and a grown one are told apart in a fight.

## New primaries PR 3 (the Ricochet gun)

`npm run shot -- ricochet --sheet` shows the stills; these need eyes and ears on a real run.

- [ ] Shop, flying for a side below rank 5: the Ricochet gun sits in Primaries after the Arc caster, locked ("Rank 5
      first · 1,000"). The Ranks page lists it at rank 5. Its Loadout rows read plainly.
- [ ] Trigger held on a pack: heavy shots with a short crack, a copper streak that turns off one ship into the next, a
      star of spikes and a falling whine at the turn. Readable at speed, and not too much at 3 a second with level 5?
- [ ] In an asteroid field and low over ice: slugs glancing off rock and ground. Is the leg after the bounce seen?
- [ ] Over bright ice: yours, an enemy's red and your wing's colour told apart.
- [ ] The two sounds against the rail driver's and the pulse blasters': told apart, and the whine not tiring.
- [ ] From sector 11, an elite gunboat with `RICO` banking slugs between you and your wingmen.
- [ ] From your rank 5, a wingman or mate carrying it.

## New primaries PR 4 (the Beam carbine redesigned)

`npm run shot -- beam --side compact --sheet` shows the stills; these need eyes and ears on a real run.

- [ ] Trigger held: does the beam read at once from behind the ship? It goes straight ahead, so it is short on screen.
- [ ] The warm-up: is it seen (wider, a white core) and heard (the hum climbing) at level 1? And at level 5?
- [ ] Over bright ice on High and on Low: seen without glare, and no flicker while you hold it.
- [ ] Sweep from one ship to the next: it stays warm. Tap the trigger off and on: little is lost.
- [ ] The hum over a long fight: not tiring, and it stops when you let go, pause or die.
- [ ] The BEAM bar above your secondaries: noticed, not in the way.

## Bloom incursions (PR 1)

- [ ] The route: does the incursion card read at a glance as the dangerous, better-paying choice?
- [ ] Do incursions feel like chaos (clumps, numbers) and worth the half again? Too hard, or easy on kinetic guns in
      sectors 6 to 9?
- [ ] A Hegemony incursion has fewer bodies and more fusions than the others': does it still feel like a swarm?

## The penetration missile chains

`npm run shot -- chain --sheet` shows it staged. Seen as stills, not flown or heard.

- [ ] Fire one into a tight wave: does the arc read as jumping ship to ship, and can you tell the breached ones apart?
- [ ] Do the little rising pings after the hit sound like a chain, or like noise in a busy fight?
- [ ] Is it worth taking over the seeker? It measured a little behind on waves, even on bosses and raids.

## Hangar command: sending ships

`npm run shot -- hangar --gpu --sheet` shows it staged. Seen as stills, not flown by hand or heard.

- [ ] Land and send two fighters: do they read as lifting off past you, and is 2 s then 5 s the right pace?
- [ ] `9` to choose `With me`, `Attack` or `Cover the capital`: found without being told?
- [ ] Fly each way once in a fleet battle: is the difference visible?
- [ ] The bombers: can you pick yours out from the fleet's, and do you feel what they did?
- [ ] `THE ENEMY ANSWERS` in a squadron sector: does it read as fair?
- [ ] The prices, after a few runs: ever bought, always bought, or about right?
- [ ] On the 2K monitor the panel is small (as it was): bigger?

## Hangar command: named pilots and the shuttle

`npm run shot -- hangar --gpu --sheet` shows it staged (`7` to `11` of each sky). Seen as stills, not flown by hand or heard.

- [ ] Land as a Sergeant: is it clear that the row under the three orders is a person, and that `8` shows the next?
- [ ] The prices (a rookie 700, a regular 980, a veteran 1,400 or so at sector 8): ever worth it, and dear enough?
- [ ] A hired pilot in a battle: do you notice them, and care when they go down?
- [ ] A mate shot down near your capital: do you see `POD ADRIFT`, the ring and its distance, and think of the bay?
- [ ] Is flying home to press `Fetch` worth the time, or should the shuttle be sent from the cockpit?
- [ ] The shuttle came home in every probe flown (89 of 89): does it feel at risk at all?

## Hive-ark, PR 2: your capital at home

`npm run shot -- ark-home` shows it; or fly for the Bloom and press Tab+Y for `HOME DEFENCE · HIVE-ARK`.

- [ ] The route's home card: does it read as your space and your capital?
- [ ] The ark beside you: alive, stately, its spitters turning to what they shoot, its skimmers about it.
- [ ] Fly into the maw: the HUD's `MAW` line, the glide, the view out past its claws, the launch.
- [ ] The maw panel: repair, rearm, change ship, call your brood home, hurry the mending.
- [ ] A hurt brood creature breaks off to the maw and comes out again.
- [ ] In a thick nebula from far off: is the ark still found?

## The Nightjar goes dark by itself

`npm run shot -- nightjar --sheet` shows it staged. Seen as stills, not flown or heard.

- [ ] Fly it and stop firing: do you learn the rhythm (hold fire, vanish, move, strike) without reading about it?
- [ ] The thin bar under the boost: can you tell at a glance whether you are dark, and why not?
- [ ] The tone each time it goes dark and lights up: does it wear over a long run, in calm flight above all?
- [ ] Is 2 seconds the right wait? And does the strike's 3 seconds feel long enough to be worth the hold?
- [ ] An old save with the cloak in its Nightjar's slot: the slot is empty, and the cloak is still there for your other ships.

## Choosing your ship in the Loadout (loadout-ships)

- [ ] Dock, Loadout, pick your ship's name at the top: does it read as pickable, and is picking a ship (and the Shop's
      Choose in Loadout) where you would look for it? On a narrow window the list is under the ship, as a slot's is.

## Mines that hunt

`npm run shot -- mines --sheet` and `-- minefield --sheet` show them staged. Seen as stills, not flown or heard.

- [ ] A minelayer crosses ahead of you: do you see and hear a mine wake in time to boost, shoot it or turn inside it?
- [ ] One that wakes behind you: do the arrow, `MINE` with its time and the red blip tell you what it is and where?
- [ ] The courier's chase: is a mine every 8 seconds that comes for you more fun than one every 2.5 that lay still?
- [ ] Fly the mine dropper with someone on your tail: is it worth a slot beside the seeker now?
- [ ] Every enemy's mine is pale with red lamps now, not only the ringfort's: do they read against rocks and dark sky?
- [ ] The double pip as one wakes, when several do at once in the ringfort's last phase: too much?

## Regrow, in the Hive-ark's maw

`npm run shot -- ark-regrow --gpu --sheet` shows it staged. Seen as stills, not flown by hand or heard.

- [ ] Lose a creature at home, land, press `7`: do you see it come out over you, and know it for the one you lost?
- [ ] The price (470 at sector 8, before your discount): ever worth it, for a hatchling where an elder was?
- [ ] `None fallen`, most of the times you land: useful to know the shop is there, or clutter?
- [ ] Do creatures fall often enough beside the ark for this to matter at all?

## Fleet war build 6: the spectacle

`npm run shot -- broadsides --gpu` and `npm run shot -- battle-wrecks --gpu` show it staged. Seen as stills, not flown by hand or heard.

- [ ] Fly between the two capitals: do you see the lanes light, and know at once what they mean?
- [ ] In one, is two seconds enough to get out without boost? With a slow ship?
- [ ] `BROADSIDE` under the reticle: seen in time, and never when you are clear?
- [ ] Take a shell on purpose: does 60 and the throw feel like a capital's gun, and fair?
- [ ] The lanes' colour, amber edges and a dark red haze: serious enough? Do they ever hide a ship you are after?
- [ ] The burning wrecks, near and from across the field: burning ships at a glance, and never one still flying, a pickup
      or a target? Do they make the middle of the field feel fought over? Do you mind flying through them?
- [ ] Their smoke: does it ever hide a ship you are after? On Low, are the shorter trails enough?
- [ ] A long battle on your Mac: no hotter than before?

## Repairs to your capital in a fleet battle (battle-repairs)

`npm run shot -- capital-repair --gpu --sheet` shows it staged. Seen as stills, not flown by hand or heard.

- [ ] Land in a battle after your capital has lost something: do you see the repair, and know what it does, without help?
- [ ] `0` to buy and `-` for the next: do your fingers find them?
- [ ] The repair put forward: the one you would have picked, most times?
- [ ] After you launch, `REPAIR · FORE SHIELD 18 S` under your bar: enough to know it goes on, and easy to read?
- [ ] Fly past the part: the crew, the welding and the damped fire; a bay's lights stuttering. Do you see them in a fight?
- [ ] `OUR FORE SHIELD REPAIRED`, and `REPAIR LOST · … CREDITS BACK`: both seen, and clear?
- [ ] The repair sound as it is bought and as it is done.
- [ ] Is it worth its price to you? It should be very little for a lot.

## A smoother jump between sectors (smooth-jump)

`npm run shot -- jump --gpu` steps through it. Seen as stills and measured in headless Chrome; the motion was not felt.

- [ ] Fly through a gate: do the stars pull you in, or does it still feel like a cut?
- [ ] Pick a course: is the answer immediate, and is a second from the card to flying the right length?
- [ ] The light: bright enough to be the way out, not a flash that hurts in a dark room?
- [ ] The drop: does the ship seem to brake into its place, and do the controls answer as soon as you see the sector?
- [ ] The way in and out with the sound on: do the rush at the gate and the one at the drop fit what is seen?
- [ ] A jump into a fleet battle and into a raid: any hitch as it opens?
- [ ] With wingmen: do they drop in beside you as you do?
- [ ] With "reduce motion" on in the system's settings: a plain dark fade, nothing rushing?
- [ ] On a slower machine and on Low: still smooth?

## The sound's mix (sound-mix)

The owner has heard the recordings of a dogfight and a fleet battle ("good to go in"); not yet flown with it.

- [ ] Headphones, a dogfight: do you turn towards a shot by ear alone? Is anything too far to one side?
- [ ] A fleet battle: is it clearer, or has it gone thin? Do you still feel in the middle of it?
- [ ] A missile on you, a boss's tell, a capital arriving, a boss breaking up: does the rest stepping back help, or do you hear it pump?
- [ ] The two volumes on the pause screen (`Esc`): found at once? Does moving one tell you enough about how loud it now is?
- [ ] Any one sound too loud or lost beside the others: its number is in `src/audio/sheet.js`.
- [ ] Safari and Firefox: is there sound, does it stop on a hidden tab, and come back?

## The flight deck (hud-deck)

Seen by the builder in headless shots at 1280×720, 1728×1117 and 2560×1440, not flown by hand:

- [ ] In a fight, do you find shield, hull and the next thing to press without looking away from your ship for long?
- [ ] Do the short words and icons on the tiles (SEEKER, PIERCER, CLAMP, RIDER...), and the consumables' bare icons, read at once on your screen?
- [ ] Do the ticks beside the sight tell you the missiles left without getting in the way of aiming?
- [ ] A tile counting down and one running: told apart at a glance?
- [ ] Aboard your capital: the deck shows your health only, left of the bay panel. Do you miss your tiles there?

## The Hive-ark's three prows (ark-look-build)

`npm run shot -- hive-ark ark-home raid-finisher` steps through it. Seen as stills; the motion was not felt.

- [ ] Coming in to land in its maw: do the iris blades open in good time, and close again without drawing the eye?
- [ ] Its finisher: is the heart plain to see and hit once the blades are back?
- [ ] Flying between its prows and under its stays: does anything catch you that you cannot see?
- [ ] Its break-up: do three ships and the growth read as such, at their speeds?

## The new Wayfarer and Ironclad (ship-hulls)

`npm run shot -- hulls` steps through them. Checked in headless Chrome on one Mac; not flown by hand.

- [ ] Flying the Wayfarer: is it plain what moves (canards, lips, tail), and does any of it draw the eye from the fight?
- [ ] A boost: is the fire strong enough now it is soft, and does it hide nothing you aim at?
- [ ] Braking: does the flap under its fire read as a brake?
- [ ] Do the bolts look like they leave your guns, at close range and when turning hard?
- [ ] A rival or wingman arriving mid-fight: any hitch, or a ship seen to appear late out of its jump?
- [ ] On the MacBook Pro: no warmer than before in a long fight?

## The other six ships (ship-hulls-two)

`npm run shot -- hulls-more` steps through them, from behind, from the side and at each one's own motion. Checked in headless
Chrome on one Mac; not flown by hand.

- [ ] The Nightjar in a dark sector: can you find your own ship, not cloaked, against the sky?
- [ ] The Mattock: do its bays swinging out as you hold a secondary's key help, or get in the way of what you aim at?
- [ ] The Tender's shots start at guns well over the sim's line: does it show, close up or turning hard?
- [ ] The Gunship in a long fight: do its plates clamping at every hit read as bracing, or as a twitch?
- [ ] The Shepherd: does its deck opening read when a lost drone is rebuilt?
- [ ] On the MacBook Pro: no warmer than before in a long fight, four wingmen along?

## Weapons and hits sounds (sound-weapons)

- [ ] Your guns: can you tell which you are firing with your eyes shut, and is any tiring held down?
- [ ] A weapon at level 5 against level 1: heavier, without being harsher?
- [ ] Hits: shield, hull, flesh and "armour shrugs it off" told apart in a busy fight?
- [ ] A boss's growl: does its end fall where the attack lands?
- [ ] A fleet battle: a broadside, a capital breaking up, a squadmate lost: heard over everything else?

## The Snare (jump-trap)

`npm run shot -- snare` steps through it. Seen as stills and a film from headless Chrome; not flown by a person.

- [ ] The tear: does the lean and the crack read as being pulled out, and is two seconds the right length?
- [ ] The sound: the hum bending down, the crack, the quiet, the alarm; a taut hum a claw, too loud or too quiet?
- [ ] The joints: easy to find by following the lines, and fair to hit without flying into the arms?
- [ ] The fighters come all at once: deadly, or too deadly?
- [ ] After the gate: does it feel like carrying on to the sector you picked?

## Ships out of view, drawn for less (lighter battles, PR 2)

The pictures were compared with the build before by machine and are the same; how it feels, and the heat, were not.

- [ ] Tab+X, then turn about quickly in the thick of the battle: no ship, flame, beacon or wreck piece appears late or goes missing at the edge of the view.
- [ ] On a quiet machine, `npm run heat -- --scenes space,fullbattle --html before=...,after=...`: the watts and the main thread's time, before and after.

## The dead ship, step 1 (dead-ship-one)

Tab+D in flight puts one in this sector. Not flown by a person.

- [ ] Fly bow to stern: do you ever feel lost, and is the tight way thrilling or just annoying?
- [ ] Do you hit anything that looks open, or fly through anything that looks solid?
- [ ] From where you drop in: does its size read, and do you want to go and look?

## The dead ship, step 2: the guide (dead-ship-two)

Tab+D in flight puts one in this sector. Not flown by a person.

- [ ] Fly bow to stern with a wave on your tail: do they follow you through, and does it feel like a chase or like a queue?
- [ ] Hold in the middle hall for a minute: do they come at you in there from more than one side, and does it feel too safe?
- [ ] Watch one come round a corner: does it turn as a pilot would, or does it brake and wander?
- [ ] Your wing in there with you: do they keep up and fight, or do they only find their way?

## The Grafter (grafter-one)

The Bloom's ship: 3,000 credits at rank 3 (Shift+C in the dock gives credits). `npm run shot -- grafter` steps through it.
Checked in headless Chrome on one Mac; not flown by hand, and its sounds measured, not listened to.

- [ ] Close on a hurt ship: do the lids opening tell you that you are near enough, and is the tear plain at full speed?
- [ ] Does going in for a gun feel worth the risk, once all three places are full too?
- [ ] An enemy without its gun: do you notice that it no longer fires?
- [ ] Do the stolen guns' green shots read as yours? Are they too quiet, or too much, beside your own gun?
- [ ] The three marks over your shield and hull: do you know which guns you wear without looking at the ship?
- [ ] Are your own secondaries plain from the chase camera, under three stolen guns?

## Arrows, labels and warnings (hud-warnings)

`npm run shot -- hud-warnings --gpu --fonts` shows a wave, a fleet battle, a boss and every warning at once. Seen as
stills; not flown by a person.

- [ ] A missile coming: do you see it at once, and is the steady red panel enough without the blinking?
- [ ] LOCK coming and going beside MISSILE shifts the row a little: does that bother you?
- [ ] A crowded battle: does an arrow beside the comms or the cards still say plainly which way to turn?
- [ ] On the 2K monitor: are the names over ships large enough?

## Your capital ship's damage, and its tab (capital-tab-one)

`npm run shot -- capital-tab --side compact` (or `hegemony`, `bloom`) steps through it. Seen as stills from headless Chrome.

- [ ] The tab: plain at a glance what is broken, what it costs you and what to press?
- [ ] A fix: the crew at work, then the fire going out. Too quick, too slow?
- [ ] 800 a part: fair, against what your runs bank?
- [ ] After a fleet battle: is what the run's end calls broken what you saw broken?
- [ ] With the bays broken, `Bays broken` in the bay panel once you have sent all you may: clear enough?
- [ ] On your phone: the five tabs in one row, easy to press?

## Improving your capital ship (capital-tab-two)

`npm run shot -- capital-tab --side compact` (or `hegemony`) steps through the tab, `-- capital-improved` through the ship in
flight plain, improved once and improved twice. Seen as stills from headless Chrome; no improvement has been flown by a person.

- [ ] The tab: plain what an improvement does, what it costs and which you have?
- [ ] A second one still closed: is "Opens when you win a war for the Compact." enough to know why?
- [ ] In flight: do you see what you bought on your own ship, and does it look built on, not stuck on?
- [ ] Landing and lifting off between a landing deck and its crane: does it feel in the way? Nothing there can be hit.
- [ ] 5,000 and 10,000: do they come at the right pace?
- [ ] With the bays improved, your fleet's hurt ships are back sooner in every battle: do you notice?
- [ ] A pilot shot down who `GOT OUT`, with no pod to fetch: is it clear the ward has them?

## The solar flare (space-events-two)

`npm run shot -- flare` steps through it, and `Tab+P` in flight brings one now. Seen as stills and a film from headless
Chrome; not flown by a person.

- [ ] The comms line: do you notice it in a fight, and is the side it names the side you look to?
- [ ] Its faint course: plain enough to steer clear of, without being taken for the fire itself?
- [ ] Inside it: do the shimmer and the hiss tell you at once, and can you still see who you are fighting?
- [ ] Cutting across it with a raider behind you: does it follow, and does it burn?
- [ ] The hiss: loud enough under the guns and the music, and gone the moment you are out?
- [ ] Is it worth flying near at all, at 2.5% a second?

## Rank 10's words (story-rank-ten)

Read and tested only, not flown. Needs Grand Marshal (400 standing) with the side flown, and a rival met.

- [ ] Do the rivals' words about your rank read plainly, and not too often (at most twice a run)?
- [ ] In the dock, rank 10 in the Shop's ladder: "Rivals speak of your rank when they meet you", with nothing coming.

## The cruisers' looks (cruisers-one)

`Tab+M` in flight steps through both, whole, hurt and breaking up; `npm run shot -- cruisers` takes the pictures. Seen as stills from
headless Chrome; not flown round by a person.

- [ ] The Vigil's four guns: do they look built into the hull, and is it plain which are guns and which are lamps?
- [ ] The Bombard's guns on its cheeks and shoulders: the same?
- [ ] Flying round each: does any side look bare or unfinished?
- [ ] The break-up as it moves: three small blasts, two big ones, three pieces drifting apart. Too quick, too slow?
- [ ] The Bombard without the fifth gun under its chin: a fair side to come in from, or a hole?

## New clouds and signs of war (planet-clouds)

`npm run shot -- skies --gpu` shows every planet's, and `L` in flight goes round the planets. Seen as stills and a film from
headless Chrome; not flown by a person.

- [ ] Fly down through a cloud: does it feel like one, and does the air clear soon enough to pick a target?
- [ ] Fighting level with the clouds: do they ever hide a raider so long that it annoys?
- [ ] The smoke, flashes and tracer: do you notice them, and do you ever take them for something to go and shoot?
- [ ] A city at night: do the clouds show enough, and is the war round it too much with the lights?
- [ ] An alien world's veils: right for it?
- [ ] On the MacBook, a few minutes over the sea on High: any hotter than before?

## The Carrier and the Dreadnought in stages (boss-stages)

`npm run shot -- carrier` shows a shut bay (`shut`) and the turrets going at the mark (`guns-gone`). Seen as stills and in scripted fights; not flown by a person.

- [ ] A Carrier at sector 1: is it plain that the turrets come first and the bays next?
- [ ] `SHUT` in the bracket on a bay or a vent: do you understand it without being told?
- [ ] At 65% the turrets or batteries you missed blow off: does it read as the ship losing them, and as your doing?
- [ ] `ITS BAYS ARE OPEN` and `ITS HULL IS BARE` on the boss bar: seen in the fight?
- [ ] The Dreadnought once its batteries are gone: too quiet, until its new attacks come?
