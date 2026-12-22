# HUD names: readable names over ships, kit in the rosters, the enemy's elites on the right

Builds on `2026-11-23-allies-design.md` (the wing, its chevrons and the roster), the ally elites' and named pilots'
HUD lines (the war design, §2), `2026-11-26-radar-sides-design.md` (the side marks) and
`2026-12-07-squad-voices-design.md` (the comms feed atop the left column).

## Intent (the owner's words, 2026-12-07)

> Squads/allied ships or even enemy elites: I see their entire kit on their named ships, which is a huge mess. Can we
> make their names more viewable, whilst removing the kit items. Also make the left hand side show their kit a bit
> better, right now its cluttered. For enemy like elites (named), can we have them on the right, similarly styled to
> our ally, of their kit, name, and health too?

The brief's points: over-ship labels are the name only, clearly readable (size, weight, contrast or an outline),
short (a callsign, or rank and callsign for an ace), in the side's colour, with sensible distance and declutter
behaviour. The left roster: one compact card a ship (name, a mate's tier as a small tag, hull and shield bars, the kit
compactly as icons or short abbreviations), freighters as now, fitting with the comms feed at 800×600 and under 560 px
tall. A new right roster for the enemy's elites and named aces, mirrored and styled like the ally roster, in the
enemy's side mark; only kitted or named ships, capped and ordered sensibly, the dead dropped, clear of the score, the
secondaries, the boss bars, a fleet battle's hull bars and a capital raid's readouts. Accessibility as the HUD does
today. Pure presentation: no sim or balance change.

## Rulings (the builder's)

- **Over a ship: its name alone.** A wingman's chevron says its callsign (a mate's too: the roster card tags their
  tier, as the brief asks, and says their full name in its words for a screen reader; the War tab shows it); an ace's marker says `ACE VEX`; a named pilot's says their callsign, a rival starred, as before.
  The target bracket's line, which listed a kitted target's whole kit, now names an anonymous elite by rank and role
  (`ELITE STRAFER`) and says nothing for an ace or a named pilot (their marker under it names them); its ward line
  stays.
- **Readable:** bold 12 px mono (11 px for the bracket's line), a dark outline painted under the fill
  (`paint-order: stroke`), so a name reads over a bright nebula or a capital's lit hull.
- **Side colours:** your wing's names stay the ally azure; an ace's, a named pilot's and the bracket's line wear the
  enemy's side mark (sidemarks.js), as the bracket itself already did. Their diamonds stay red: the danger marker.
- **Distance:** a name is at full strength out to 500 from you and dims to 45% at 2000 and beyond (LABEL_NEAR,
  LABEL_FAR, LABEL_FAR_ALPHA). Never hidden by distance alone: there are at most four wingmen and two named pilots, and
  a far name still says who an edge of the fight is.
- **Declutter:** each frame the names drawn over ships (wingmen, the ace, named pilots) are taken nearest first; one
  whose box would overlap a nearer one's hides its name, its marker staying. The bracket's line is never hidden.
- **Left roster cards:** a card a ship, on a dark backing with a stripe in the side's colour: the callsign, the hull
  bar with a thin shield line, and a beacon's or a freighter's seconds on the first line; under them a small tag (a
  mate's tier, an anonymous elite's ELITE) and the kit as chips. A plain wingman's or a freighter's card is its one
  line. Chips: a gun, a secondary and a shield by a short name of at most four letters (`KIT_ABBR`; a shield's in the
  shield blue), a module by its HUD icon (`MODULE_ICONS`), a flares module with its throws left as dots. No new icons
  were drawn: guns, secondaries and shields have none in the HUD, so they use the short names.
- **Accessibility:** each card is a `role="group"` whose aria-label (and title) says the ship in words (its callsign,
  a mate's name, its rank and kit in full, kitLine); each chip's title is its item's full name. The HUD takes no
  pointer (`#hud` is `pointer-events: none`, so a click always reaches the game), so these titles are never shown as
  tooltips: the short names have to read on their own. The HUD has no other aria on its rosters.
- **The right roster:** the enemy's ships that carry a kit, an ace's name or a pilot, live, hostile (`friendly` ones,
  an NPC on your side, are left out) and not hidden (a disguised or veiled ship is not revealed by it). Order: an ace
  and a veteran pilot first, then a regular, then elites and rookies; ties in the order they came (their id), so the
  cards do not reshuffle as ships move. At most five, a whole rival flight, named pilots getting the places first (rival
  flights PR 2; it was four), three under 561 px tall and two under 481 (`foeCap`, from the window's
  height, so a short window's cards stay clear of the bay); your target, if kitted or named, takes the last place
  rather than be left out, and its card is outlined. Mirrored: the stripe and the name at the right,
  the hull bar draining toward the left. In the enemy's side mark; red where a ship has none.
- **Placement:** the right roster sits at the right edge 150 px down (140 px in a short window), under the score,
  combo and FPS and above the bay, low enough to clear a capital raid's readout at the top left in a narrow window. The
  boss bar and a fleet battle's hull bars are top centre and end above it. The game's centre message (24vh down, full
  width) can cross it for the moment it shows; it is drawn over the cards (`z-index: 1`) rather than narrowed, which
  would wrap long messages onto three lines at 800 wide.

## Built

One PR (`hud-names`), presentation only: src/ui/hud.js and the HUD's CSS in src/index.template.html.

- **hud.js:** `KIT_ABBR` and `kitChips(ship)` (the kit as chips); `LABEL_NEAR`, `LABEL_FAR`, `LABEL_FAR_ALPHA`,
  `labelAlpha`, `labelBox` and `declutter` (the names' strength and overlap); `wingLabel` loses its kit line (and
  `ALLY_KIT_RANGE` goes) and gains `alpha`; `aceName`; `targetLine` (the bracket's line); `rosterRows` gains `tag` and
  `chips`; `foeRows` and `FOE_ROSTER_MAX` (the right roster); `rosterCard` (one card's DOM, both rosters). In the HUD:
  the wing marks lose their kit text; the ace's and pilots' names are tinted in their side's mark and dimmed with
  distance; all names over ships go through declutter each frame; both rosters are drawn by one `drawRoster`, the
  right one (`.roster.foes`) in each card's `--mark`. `kitLine` stays, as the cards' words.
- **CSS:** the names bold and outlined; `.roster-card` and its parts, `.chip`, `.foes` mirrored; the right roster
  hidden outside flight, as the comms feed is; three cards under 560 px tall.
- **Tests:** tests/hudnames.test.js (chips and their short names against every kit pool, the names over ships, the
  dimming and declutter, the bracket's line, the roster rows and a card's DOM, the right roster's choice, order, cap and
  target, the CSS). Updated: tests/allyelites.test.js and tests/squadmates.test.js (no kit line over a wingman, the
  card's tag and chips), tests/wing.test.js and tests/distress.test.js (the rows' new fields).
- **Seen in a browser** at 800×600, 800×520, 560×500 and (after the review) 800×450 on the builder's own build (port 5199): an elite beacon wing,
  an elite wave (darts and strafers of the Rogues and the Hegemony), a bounty's ace, a carrier boss with elites out,
  Shift+X and Shift+Z. Before and after screenshots are in docs/mockups/hud-names/. Not seen: a named pilot, mates
  flying close enough for declutter to act, the comms feed beside the cards (see docs/verify-checklist.md, The HUD).
- **The review** (opus) found, and this PR fixed, each with a test seen failing first: the target card cut by the
  short-window CSS (the cap is now `foeCap` in JS, not an `nth-child` rule); a squadron mate fused by the Bloom
  throwing in the roster and in `kitLine` (`fuseHost` clears `pilot`; the tier is now read from the mate's record,
  `s.mate.tier`: a bug on main too, in `kitLine`); cards left stale after a warp, as a new sector's ship ids start
  again (`rosterLayout` now keys on what a card shows: name, tag, chip ids, side mark); a card's aria-label on a
  role-less div (now `role="group"`); the centre message under the right roster (now over it). Dismissed: a mate's
  full name on the card (the brief asks for the callsign with the tier as a tag). Deferred to the backlog: see
  "HUD names" there. The bracket's text is now `.target-line` (`plateText`), not `.kit-line`.
- **Rebased on main after #213 to #216:** the Bloom's gear (#214) brought two new kit items, so `KIT_ABBR` has
  `ACID` (acid sprayer) and `SPOR` (spore pod); the chips test, which walks every gun, secondary and shield in ITEMS,
  caught them. The player-facing note is `changes/hud-names.md` (the changelog's new fragments).
- **Docs:** the backlog's line under "Squadron upgrades" saying mates do not fly in fleet battles was wrong
  (world.js `openBattle` calls `squadronArrival(MAX_WING, false)`), and is removed.
