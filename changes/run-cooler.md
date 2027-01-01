### Added

- **A frame-rate limit, so the computer runs cooler.** The settings page has
  `Frame rate: 60` beside Quality, and it is the default. On a display faster
  than 60 Hz the game draws every second (third, fourth) refresh, evenly
  spaced: 60 frames a second on a 120 or 240 Hz screen, 72 on 144, 55 on 165,
  50 on 100. `Frame rate: Display` draws at every refresh, as before. The
  choice is kept in your save. On a 60 or 75 Hz display flight is drawn the
  same on both.

### Changed

- **Less work nobody sees.** The route tunnel and the dock's turning ship draw
  30 frames a second with the limit on, and stand still while the game's
  window is not the one you are using. The flight display redraws only what
  changed.
- **High quality uses less graphics memory**, and a little less of each frame.
