# Key rebinding

Starwake is played with mouse and keyboard, and its keys have been fixed. This lets a player move any game key to
the key they want, from the pause menu.

## Intent

A player whose hand, keyboard or habits do not suit W A S D, Q E C, F R and X can put each action where they want it,
and every place the game names a key names theirs. Nothing about how the game plays changes.

## Rules (the owner's)

- A **Controls section in the pause menu** lists every action with its current key.
- **Click an action and press a key** to rebind it. If the key is taken, **the two swap**.
- A **reset-to-defaults** button. Bindings **save with your settings**.
- **The mouse stays as it is;** only keys are remapped. **Debug keys are not remappable.**

## Builder's calls (mine)

- **One table of actions** (`src/input/bindings.js`), each with its default key. The game reads actions, never raw
  key codes, wherever a remappable key is read, and every hint names the bound key: the title and pause screen's
  controls list, the HUD's module, ability, secondary and consumable keys, the dock's and hangar's slot titles, the
  sound toggles and the tuning panel's key list.
- **The actions** (18): throttle up / down, roll left / right, boost, modules 1–3, the side ability, use consumable,
  next consumable, secondaries 1–4, pause, sound on / off, the tuning panel. Defaults are today's keys.
- **Bound by physical key** (`KeyboardEvent.code`), so a binding stays on the same key whatever the layout; the label
  is the US-layout name of that key (`KeyQ` shows as Q, `Backquote` as `` ` ``, `ArrowUp` as Up).
- **Esc always pauses**, whatever pause is bound to, so a player can never lock themselves out; it also cancels a
  rebind and closes the Controls section. Esc can be given only to pause (its default); a swap that would hand Esc to
  another action is refused and says so.
- **Refused keys**, each with its reason in the Controls section: a modifier alone (Shift, Ctrl, Alt, Meta, Caps Lock
  and the like); a key with Shift, Ctrl, Alt or Meta held (bindings are single keys, and Shift+key is the debug
  layer); Tab (moves between buttons, so the list stays keyboard-usable); F1–F12 (the browser's); the debug keys I, K,
  J, L, T, Y, O, N and P. A refusal leaves the action waiting for another key.
- **Left fixed**: the mouse; Esc as above; the debug keys and their Shift layer; the route screen's 1–3 (a menu, read
  only there, where no flight key is live); the dock's arrow keys between tabs (a menu). A Shift+key debug chord
  (Shift+C, Shift+R, Shift+X, Shift+1–8 and the rest) stays on its physical key whatever is bound there; the
  remappable presses that ignored Shift (modules, ability, consumables, secondary picks) still do.
- **Saved** under its own settings key (`bindings`) beside `tuning`, `quality` and the mute. Read back per action the
  way `mergeProgress` merges: an older save, a missing, unknown, refused or doubled entry falls back to that action's
  default, and where the default is already taken by a kept binding, to the first free default key, so the merged
  bindings never share a key.
- **Accessible**: the list is real buttons in a list, each named with its action and key; the "press a key" state
  is set on the button (`aria-pressed`) and said in a polite live region with how to cancel (Esc, or moving away);
  refusals and swaps are said there too.

## Built

One PR, as the rules and calls above say. What it is, and the rulings made while building:

- **`src/input/bindings.js`** holds the table (`ACTIONS`), the model (`keyLabel`, `pressRefusal`, `rebind`,
  `defaultBindings`, `mergeBindings`) and the live bindings (`setBindings`, `currentBindings`, `keyOf`, `keyText`,
  `actionOf`). Ruling: the live bindings are one module-level value, set at boot and by the Controls section, rather
  than threaded through every HUD, dock and hangar function; those read `keyText` as they draw.
- **`input.js`** reads actions only; `MODULE_KEYS`, `ABILITY_KEY`, `USE_KEY` and `NEXT_KEY` are gone. Space, the
  arrows and the tuning key are still kept from scrolling the page.
- **main.js**: Esc, or the pause action, pauses; the tuning and sound actions replace the raw ` and M. `pause()`
  now lets go of the pointer lock itself (Esc let go of it as a side effect; a rebound pause key would not, leaving
  the cursor hidden on the pause screen). The tuning panel's key list is drawn as it opens, so its sound and panel
  keys are the bound ones; M and ` left the static debug list.
- **Merge ruling**: an action whose default a kept key took waits until every other action has its own default, then
  takes the first free one, so no action is pushed off a free default. The one save no rebind can make (pause on
  another action's key, leaving only Esc for that action) falls back to the defaults whole.
- **Swap ruling**: rebinding pause from Esc to a key another action holds is refused, since the swap would give that
  action Esc; the message says to move that action first.
- **Controls section** (`src/ui/controls.js`, behind a Controls button beside Loadout on the pause screen; the screen's
  big heading reads CONTROLS while it is open). While open it hears keys in the capture phase ahead of the game, so a
  key pressed for a binding never reaches the flight or the pause handler. Esc with nothing waiting, or Done, goes back
  to the pause face. Clicking the waiting button again, moving focus away or Tab cancels.
- **Labels** are US-layout names of the physical key. A player on AZERTY sees Q for the key printed A. Reading the
  layout (`navigator.keyboard.getLayoutMap`, Chromium only) is left for later: backlog.
- **The route screen's 1–3** stay fixed and its hint still says 1–n; it is a menu with no flight key live.
- **After review**: a key press is its action only when no modifier is held (`pressAction`), so a rebound pause, sound
  or tuning key leaves that key's Shift debug chord alone. Every bound key is now kept from its browser default in
  flight (a `/` binding would have opened Firefox's Quick Find), not only Space, the arrows and the tuning key. A save
  must name a real key code (`'banana'` falls back). Opening the section focuses its first action, and closing it gives
  focus back to the Controls button. The keyup of the key that made a binding is swallowed, so Space bound to the
  focused button cannot click it back into waiting. On the route screen, 1–3 pick cards before sound or tuning is
  read, whatever those are bound to. The "not bindable" note is built from the debug key table.
- **After rebasing on landing PR 2**: aboard with the dock open, the pause key pauses as Esc does. Esc alone still
  closes the dock over the pause screen, since closing a menu is Esc's job.
- **Not checked**: screen-reader speech (the live region and `aria-pressed` are in place; a real reader was not run).
  Checked in a browser on the bench build: open Controls, swap Module 1 onto W, a debug key refused with its reason,
  Esc cancelling then closing, the HUD module key showing W in flight, and a pause key rebound to Z pausing. The
  review fixes (focus on open and close, the swallowed keyup) are covered by tests but were not looked at in a
  browser: backlog.
