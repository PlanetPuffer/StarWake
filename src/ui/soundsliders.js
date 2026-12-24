// The pause screen's two volumes, music and effects. `onMove(which, to)` as one is moved, `to` 0 to 1; `set` puts them
// where the volume now stands. The pause screen lets go of their focus as it closes (screens.js).
export function createSoundSliders(root, onMove) {
  const sliders = ['music', 'effects'].map((which) => [which, root.querySelector(`[name="${which}"]`)]);
  for (const [which, slider] of sliders) slider.addEventListener('input', () => onMove(which, slider.value / 100));
  return {
    set(volume) {
      for (const [which, slider] of sliders) slider.value = Math.round(volume[which] * 100);
    },
  };
}
