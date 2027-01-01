# The settings page

**Status:** built in PR #750. *(Owner)* marks the owner's words or picks.

**In short.** One page holds what the player sets: sound, graphics and controls, a tab each. It replaces the one sound
button in the corner.

## 1. What was asked (31 December 2026)

- *(Owner)* "we need to have a setting button for a page instead of just one button for sound now. Background music
  loudness / Hits / Etc / All should be configurable sound levels. Maybe move the quality of graphics in the settings"
- *(Owner)* Of two drawn layouts (`docs/mockups/settings`: A three tabs, B one page): A, three tabs.
- *(Owner)* New players still start with sound off: "Keep it off for now."

## 2. The page

- **Sound:** on/off, a slider for the whole game and one for each group below, each with a play button that makes an
  example of it, and Back to normal. The mute key (M) still works.
- **Graphics:** quality, frame rate, strange sights.
- **Controls:** the key bindings, moved from the pause screen.

One card for the three tabs. From a window 720 tall every row is in view; shorter, the rows scroll and the edge that
hides more fades.

Sound groups: Music; Your weapons and abilities; Enemy and friendly weapons (also the ground battle's held sounds);
Hits and explosions; Ships and engines (also engine, wind and burner); Warnings and messages; Menus and pickups.

## 3. Ways in and out

- **Title and pause screen:** a Settings button among their own.
- **Everywhere between runs** (hangar and its tabs, run-over screen, base map, aboard a capital, the warp): a small
  Settings button in the corner, where the sound button was; it says when the sound is off and names the key.
- **Back or Escape** return to where the page was opened from and never start or resume the game. A pause key the page
  has no use of its own for leaves too. No other key reaches the game behind it.
- Aboard and in the warp nothing moves while it is open. The flight display is hidden.
- After Back the corner button keeps no focus, so Space cannot open the page again.

Computer screens only.

## Built (PR #750)

As above. Saves with the two old sliders keep their levels (`mergeVolume`). The pause screen's quality, frame rate,
sound and Controls parts and the corner sound button are gone.
