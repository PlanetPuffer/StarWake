// The debug keys: which key is which command in which mode, and the list the tuning panel shows. main.js holds what
// each command does. The plain keys are never bound to an action (bindings.js DEBUG_CODES); the rest are chords with
// Tab held, in flight only, on their physical keys whatever is bound there (input.js keeps those presses from the
// game's actions). In the dock between runs Tab moves the focus, so the keys there are Shift+C (credits) and Shift+B (the base).

export const CHEAT_CREDITS = 1000;

/** Each row its label, what it does, and its keys, code to command (`[name, argument]`); `tab`: a chord with Tab; `dock`: one with Shift, in the dock between runs. */
export const DEBUG_ROWS = Object.freeze([
  { label: 'I', keys: { KeyI: ['invincible'] }, text: 'Invincible on / off' },
  { tab: true, label: 'Tab+1', keys: { Digit1: ['spawn', 'dart'] }, text: 'Spawn a dart pack ahead' },
  { tab: true, label: 'Tab+2', keys: { Digit2: ['spawn', 'strafer'] }, text: 'Spawn a strafer ahead' },
  { tab: true, label: 'Tab+3', keys: { Digit3: ['spawn', 'rammer'] }, text: 'Spawn a rammer ahead' },
  { tab: true, label: 'Tab+4–8', keys: { Digit4: ['spawn', 'sniper'], Digit5: ['spawn', 'minelayer'], Digit6: ['spawn', 'frigate'], Digit7: ['spawn', 'shielder'], Digit8: ['spawn', 'gunboat'] }, text: 'Spawn a sniper, minelayer, missile frigate, shield drone or gunboat ahead' },
  { tab: true, label: 'Tab+, / Tab+. / Tab+/', keys: { Comma: ['spawn', 'pulsedrone'], Period: ['spawn', 'scavenger'], Slash: ['spawn', 'buzzsaw'] }, text: 'Spawn a pulse drone / a scavenger / a buzzsaw ahead' },
  { tab: true, label: 'Tab+Down', keys: { ArrowDown: ['spawn', 'grazer'] }, text: 'Spawn a pair of grazers ahead (over a planet)' },
  { tab: true, label: 'Tab+Up', keys: { ArrowUp: ['spawn', 'warden'] }, text: 'Spawn a warden ahead, keeping the place it stands at (over a planet)' },
  { tab: true, label: 'Tab+Y', keys: { KeyY: ['spawn', 'aegis'] }, text: "Spawn an Aegis ahead: the Compact's, whoever the raiders are (an ally while you fly for the Compact)" },
  { tab: true, label: 'Tab+F', keys: { KeyF: ['spawn', 'skimmer'] }, text: "Spawn a skimmer shoal ahead: the Bloom's own fighters" },
  { tab: true, label: 'Tab+E', keys: { KeyE: ['rider'] }, text: 'Spawn a rider ahead, with a gunboat of the raiders beyond it for it to take (it rides you if it reaches you first)' },
  { tab: true, label: 'Tab+K', keys: { KeyK: ['wake'] }, text: "Wreck a gunboat and a dart of the raiders ahead for the Bloom, anywhere in space: their growth creeps over the wrecks for 6 s, then they rise as fusions unless you shoot it first" },
  { tab: true, label: "Tab+'", keys: { Quote: ['reaver'] }, text: 'Spawn a Reaver ahead with its two escorts, a Compact and a Hegemony wreck beside it to strip' },
  { tab: true, label: 'Tab+U', keys: { KeyU: ['spawn', 'tether'] }, text: "Spawn a Tether ahead: the Hegemony's, whoever the raiders are (an ally while you fly for the Hegemony)" },
  { tab: true, label: 'Tab+9 / Tab+0 / Tab+− / Tab+[ / Tab+] / Tab+\\ / Tab+;', keys: { Digit9: ['boss', 'carrier'], Digit0: ['boss', 'dreadnought'], Minus: ['boss', 'devilfish'], BracketLeft: ['boss', 'ovarch'], BracketRight: ['boss', 'ironmaw'], Backslash: ['boss', 'maelstrom'], Semicolon: ['boss', 'prism'] }, text: 'Bring in a carrier / a dreadnought / a Devilfish / an ovarch / an Ironmaw / a maelstrom / a prism (no gate when it dies)' },
  { tab: true, label: 'Tab+=', keys: { Equal: ['boss', 'droneswarm'] }, text: 'Bring in a Swarm (no gate when it dies): the first time with a fourth command drone that hides, then with four from the start, then with three, and round again' },
  { tab: true, label: 'Tab+M', keys: { KeyM: ['boss', 'arsenal'] }, text: 'Bring in an Arsenal, the missile ship (no gate when it dies)' },
  { tab: true, label: 'Tab+T', keys: { KeyT: ['boss', 'stormfort'] }, text: 'Bring in a Storm Fort (no gate when it dies)' },
  { tab: true, label: 'Tab+Q', keys: { KeyQ: ['boss', 'organ'] }, text: 'Bring in an Organ, the fort of horns: its sound, its guns, its satellites and the guards in its keel (no gate when it dies)' },
  { tab: true, label: 'Tab+End', keys: { End: ['boss', 'barge'] }, text: "Bring in the prison barge, the rogues' own: its beam, scrap guns, rockets, riot line, broadside and fire drums (no gate when it dies)" },
  { tab: true, label: 'Tab+S', keys: { KeyS: ['boss', 'ghost'] }, text: 'Bring in a Ghost, the ship that dogfights you and hides (no gate when it dies)' },
  { tab: true, label: 'Tab+Right', keys: { ArrowRight: ['gate'] }, text: 'Bring in the Gate, the last boss; again for its next stage (no gate when it dies)' },
  { tab: true, label: 'Tab+PgDn', keys: { PageDown: ['duel'] }, text: 'Rebuild this sector as the last duel: the Starwake against you alone, in the breaking wreck, inside the jump and in open dark, with your guns, its boost, its answers, its dash, its light, its last pass and its ending; again for a plain sector' },
  { tab: true, label: 'Tab+H', keys: { KeyH: ['capital'] }, text: "Warp in your side's capital ship ahead (the Compact's Meridian carrier, the Hegemony's Bastion; unaligned, a Meridian), broadside, crawling across your view: fly into one of its bays at anything short of boost to land (a Bastion opens its door for you)" },
  { tab: true, label: 'Tab+Z', keys: { KeyZ: ['raid'] }, text: "Rebuild this sector as a capital raid in your rival's space: its capital (a Compact pilot meets the Bastion, the others the Meridian) and its fighters, no waves and no boss; again for a plain sector" },
  { tab: true, label: 'Tab+X', keys: { KeyX: ['battle'] }, text: "Rebuild this sector as a fleet battle against your first rival, in a battle-size sector: your side's capital jumps in beside you, the rival's beyond it, each with its fleet and its destroyers (a battle on the route has none yet); break its defences, and take its finisher once its bar is down (you must fly for a side); again for a plain sector" },
  { tab: true, label: 'Tab+O', keys: { KeyO: ['objective'] }, text: "Rebuild this sector as an escort in your rival's space: your side's convoy of three to bring through, no waves and no boss; again with a wing of two guarding it; again as a defend in your space: your side's station to hold against your rival for 2:30, a wing of two guarding it; again as an intercept in your rival's space: its courier to destroy before it jumps; again as the story's first beacon; again as its living hull; again for a plain sector (with no side, or for the Bloom: the story's two alone)" },
  { tab: true, label: 'Tab+Backspace', keys: { Backspace: ['cruiser'] }, text: "Bring in a cruiser from the way you face: in the Compact's space a Vigil, in the Hegemony's a Bombard, anywhere else the Bloom's Crescent, which hauls in the wrecks of what dies near it and sends them back awake" },
  { tab: true, label: 'Tab+Space', keys: { Space: ['rogueCruiser'] }, text: "Bring in the rogues' cruiser from behind you: it runs at you, opens and glides round you on its fins' jets and fires: burning light, thorns, acid and lightning" },
  { tab: true, label: 'Tab+F2 F4', keys: { F2: ['destroyer', 'hegemony'], F4: ['destroyer', 'compact'] }, text: "Bring in the Hegemony's (F2) or the Compact's (F4) destroyer ahead of you, its nose your way; again: another (in space)" },
  { tab: true, label: 'Tab+D', keys: { KeyD: ['deadShip'] }, text: 'Rebuild this sector as an ordinary one with a dead ship adrift in it, a huge wreck you can fly inside; again without it' },
  { label: 'K', keys: { KeyK: ['killAll'] }, text: 'Destroy all enemies' },
  { label: 'J', keys: { KeyJ: ['skipWave'] }, text: "Skip this wave (or bring in, or destroy, the boss; in a capital raid, cripple it, then finish it off; in a fleet battle, drop the rival capital's bar to its last broadside, then finish it off, or once yours has fallen cripple it; in an escort, a defend or an intercept, win it if it is not lost yet, and clear the attackers)" },
  { tab: true, label: 'Tab+J', keys: { KeyJ: ['loseBattle'] }, text: "In a fleet battle, drop your capital's bar to its last broadside, so it falls in moments: the battle lost, the warp hole open" },
  { label: 'N', keys: { KeyN: ['nextSector'] }, text: 'Jump to the next sector, by its first route card that is no incursion (no clear bonus)' },
  { tab: true, label: 'Tab+N', keys: { KeyN: ['environment'] }, text: 'Rebuild this sector as the next environment type' },
  { label: 'T', keys: { KeyT: ['twist'] }, text: 'Rebuild this sector with the next twist (ion storm, elite wave, bounty, salvage field, ambush, none)' },
  { label: 'Y', keys: { KeyY: ['territory'] }, text: "Rebuild this sector as the next kind (squadron defence and attack with your side's capital launching your wing, the two without it, rival space, Bloom space, border, open space)" },
  { label: 'O', keys: { KeyO: ['arena'] }, text: "Rebuild this sector in a fleet battle's larger arena; again: back to the normal one" },
  { tab: true, label: 'Tab+Home', keys: { Home: ['rogueSpace'] }, text: "Rebuild this sector as the rogues' space: big ships come apart, adrift (again: laid out anew)" },
  { label: 'L', keys: { KeyL: ['surface'] }, text: "Drop to this sector's planet surface as a planet sector (again: the next biome); climb out for its boss (a sector with none, a raid's, a battle's or an objective's included, ends on the surface, its gate over the ground once the targets are down), or N or Tab+N for space" },
  { tab: true, label: 'Tab+Enter', keys: { Enter: ['gasGiant'] }, text: "This sector's surface over a gas giant, whatever its planet is, but where every planet is alien (L: on to the next kind of ground)" },
  { tab: true, label: 'Tab+`', keys: { Backquote: ['walker'] }, text: "This sector's planet surface with a great walker on it, on an ocean the diving warship, or over a city, lava or a gas giant the sky fortress (again: the next)" },
  { tab: true, label: 'Tab+Left', keys: { ArrowLeft: ['airfield'] }, text: "This sector's planet surface with an airfield on it, from sector 4 (again: the next ground that has them)" },
  { tab: true, label: 'Tab+A', keys: { KeyA: ['baseFight'] }, text: 'Your base under attack, a usual set of defences on it (again: with their cruiser over it, fought above and below: climb to go up, dive at Cairn to come down; from sector 7 their destroyer comes into that fight over it, which it does not yet in play): beat it and the gate opens, lose the tower and the run ends (its vehicles are stand-ins, and your own base is untouched); N leaves it' },
  { tab: true, label: 'Tab+Delete', keys: { Delete: ['bloomAttack'] }, text: "The Bloom's raid on your base, a usual set of defences on it: pods in two waves, soldiers and its flyers, on the ground; again there: its assault, with the Crescent far up in the sky and eight of its pods coming down from it, then its siege; then the assault and the siege fought above and below at once: climb to go above" },
  { tab: true, label: 'Tab+Insert', keys: { Insert: ['bloomAttack', 'space'] }, text: "…and in space over it: six pods on their way down, its ships and a navy's it has fused with; again there: its assault, with the Crescent and eight pods in its seats, then its siege" },
  { tab: true, label: 'Tab+I', keys: { KeyI: ['satellite'] }, text: 'An attack on your base with its satellite over it: levels I to IV, then each broken, then none (in space, or over its ground if you are in a fight there)' },
  { tab: true, label: 'Tab+PgUp', keys: { PageUp: ['groundWar'] }, text: 'Two armies fighting over a strip of desert, yours and the other navy\'s, both pushing (again: you attack, you defend): nothing is won or paid yet; N leaves it' },
  { tab: true, label: 'Tab+C', keys: { KeyC: ['credits'] }, text: `+${CHEAT_CREDITS.toLocaleString('en')} credits (between runs, in the dock: Shift+C)` },
  { dock: true, label: 'Shift+B', keys: { KeyB: ['base'] }, text: 'In the dock between runs: your base behind it as it starts, then in the middle, full and broken, then as it starts again' },
  { tab: true, label: 'Tab+W', keys: { KeyW: ['given'] }, text: 'The Starwake yours, and this sector again flying it; again: not yours, in the Wayfarer' },
  { dock: true, label: 'Shift+I', keys: { KeyI: ['satellite'] }, text: 'In the dock between runs: the next satellite over your base (View city, Satellite), levels I to IV, each broken, none; your own base is untouched' },
  { dock: true, label: 'Shift+W', keys: { KeyW: ['given'] }, text: 'In the dock between runs: the Starwake yours and chosen, as the end of the story will give it; again: not yours' },
  { tab: true, label: 'Tab+R', keys: { KeyR: ['fill'] }, text: 'Fill the consumables carry: as many kinds as the ship carries, the most of each (what is left banks with the run)' },
  { tab: true, label: 'Tab+B', keys: { KeyB: ['beacon', {}] }, text: 'Call a beacon wing, spending no beacon (an elite one at its odds)' },
  { tab: true, label: 'Tab+V', keys: { KeyV: ['beacon', { elite: true }] }, text: 'Call an elite beacon wing, spending no beacon' },
  { tab: true, label: 'Tab+G', keys: { KeyG: ['distress'] }, text: 'Bring a distress call now: a freighter and its raid (in a sector, in space)' },
  { tab: true, label: 'Tab+P', keys: { KeyP: ['spaceEvent'] }, text: 'Bring the space event of this sector now, a solar flare or a comet; with none, a flare in a star corona, a comet anywhere else (in space)' },
  { tab: true, label: 'Tab+L', keys: { KeyL: ['look'] }, text: 'On a city surface, redraw it in the next palette (the view only)' },
  { label: 'P', keys: { KeyP: ['probe'] }, text: 'Frame probe on / off: the worst recent frame, split by part' },
]);

/** The list as the tuning panel shows it: [keys, what they do]. */
export const DEBUG_KEYS = DEBUG_ROWS.map(({ label, text }) => [label, text]);

const keysOf = (tab) => Object.assign({}, ...DEBUG_ROWS.filter((r) => !r.dock && (r.tab === true) === tab).map((r) => r.keys));
const PLAIN = keysOf(false), CHORDS = keysOf(true);
const DOCK = { KeyC: CHORDS.KeyC, ...Object.assign({}, ...DEBUG_ROWS.filter((r) => r.dock).map((r) => r.keys)) };

/**
 * The debug command key press `e` is in `mode` (main.js), with Tab held or not (`tab`): `[name, argument]`, or null.
 * With Tab, a key with no chord is its plain command.
 */
export function debugCommand(e, mode, tab) {
  if (mode === 'hangar') return (e.shiftKey && DOCK[e.code]) || null;
  if (mode !== 'playing') return null;
  return (tab ? CHORDS[e.code] : null) ?? PLAIN[e.code] ?? null;
}
