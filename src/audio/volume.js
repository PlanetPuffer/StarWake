// How loud the player has the sound: `{ music, effects, off }`, the two sliders of the pause screen (0 to 1) and whether
// it is all off (M, or the button in the corner of the menus), which leaves the sliders to come back to.

/** Where it is saved. */
export const VOLUME_KEY = 'volume';
const FULL = Object.freeze({ music: 1, effects: 1 });
const share = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1);

/**
 * A saved volume made good. A save from before the sliders has only `muted` (false for on): on is both of them full, as
 * loud as it was; off, or nothing saved at all, is off, with both full to come back to.
 */
export function mergeVolume(saved, muted) {
  if (saved === null || typeof saved !== 'object') return { ...FULL, off: muted !== false };
  return { music: share(saved.music), effects: share(saved.effects), off: saved.off !== false };
}

const LOUDNESS = 2; // a gain is the slider's square, so its low half is not all loud
/** What the sliders stand at: nothing, while it is off. */
export const shown = ({ music, effects, off }) => (off ? { music: 0, effects: 0 } : { music, effects });
/** The gains `volume` asks for (see mix.js `hear`). */
export const gainsOf = (volume) => {
  const { music, effects } = shown(volume);
  return { music: music ** LOUDNESS, effects: effects ** LOUDNESS };
};
/** Whether nothing at all is to be heard. */
export const silent = (volume) => volume.off || volume.music + volume.effects === 0;

/** Off, or back on as it was (both full, had both been turned down to nothing). */
export function toggled(volume) {
  if (!silent(volume)) return { ...volume, off: true };
  return volume.music + volume.effects === 0 ? { ...FULL, off: false } : { ...volume, off: false };
}
/** Slider `which` moved to `to`: from off, it comes on alone. */
export const moved = (volume, which, to) => ({ ...shown(volume), [which]: share(to), off: false });
