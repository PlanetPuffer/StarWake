# Changelog

All notable changes to Starwake are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Checkpoint 1, the flight and combat sandbox, built as one HTML page
  (`dist/starwake.html`):
  - Arcade flight with throttle, roll and boost (Space).
  - Mouse steering works like a virtual joystick. It uses pointer lock where
    the page allows it, and the plain cursor otherwise.
  - A procedurally generated sector from a seed: an asteroid belt, a planet
    (some with rings), a star and a nebula backdrop.
  - Asteroids break apart when shot. Crashing into rocks or the planet
    damages you, and the star's heat burns.
  - Three enemy types, each with its own generated ship design:
    - Darts fly in packs of three.
    - Strafers circle and fire in bursts.
    - Rammers charge and explode.
  - Shields recharge. You respawn after two seconds, and the sector edge
    turns you back.
  - The HUD shows:
    - shield, hull and boost gauges;
    - the steering reticle;
    - a gun sight on the line your shots travel, which leads the screen
      centre while the chase camera lags a turn;
    - a target bracket with a lead marker;
    - arrows to off-screen enemies;
    - directional hit flashes;
    - a kill counter and FPS.
  - Synthesized sound: an ambient drone, engine hum, blasters, hits,
    explosions, boost and a shield-down alarm.
  - Title and pause screens. The pause screen has Resume, Quality (High/Low)
    and Sound options.
  - Tuning panel (`` ` `` key): a slider for every flight, weapon and enemy
    number, plus invert mouse Y and the sector seed. It can copy settings
    as JSON and reset to defaults.
  - Debug keys: `I` invincible, `1`/`2`/`3` spawn enemies ahead, `K` destroy
    all, `N` new sector, `M` mute.
  - Settings (tuning, quality, mute) are remembered in the browser when
    storage is available.

### Changed

- Point-to-fly controls replace the virtual-joystick steering. The mouse
  turns an aim circle at the screen centre, the camera follows it, and the
  ship flies toward it. Without pointer lock, hold the cursor near a window
  edge to keep turning.
- Aim help:
  - the guns converge on the targeted enemy's lead point;
  - inside a small assist cone, shots fly to the lead point;
  - the gun sight lights up while a shot would hit;
  - the target is the enemy nearest the aim within 20°, and it stays
    selected until it leaves the cone or a rival sits much nearer the aim.
- New tuning settings: `mouseSensitivity` (0.1°/pixel) and `aimAssist`
  (2.5°, 0 turns it off).
- Boost moved from Shift to Space.
- Darts no longer joust and boost away. They top out at 70, break off across
  your nose and come back. Strafers circle a point ahead of you.
- A fight's first enemy group arrives from ahead, flying across your path.
- The HUD's steering reticle is gone; the aim circle and gun sight replace
  it.

### Fixed

- Shots that grazed a ship counted the bolt's own size, so near-misses that
  visibly touch now hit.
- A window opened at zero size no longer breaks the HUD.
- Pressing Space after resuming no longer presses the pause screen's focused
  button.
