// Browser storage (localStorage) that never throws: private windows and sandboxed frames can
// refuse it, and the game must still run (it just won't remember settings).

export function defaultBacking() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** `onChange()` runs after a value is written that differs from what was stored (the save slots use it to know the game changed). */
export function createStorage(namespace, backing = defaultBacking(), { onChange } = {}) {
  const key = (k) => `${namespace}:${k}`;
  return {
    get(k, fallback) {
      try {
        const raw = backing?.getItem(key(k));
        return raw == null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(k, value) {
      try {
        const text = JSON.stringify(value);
        if (onChange && backing?.getItem(key(k)) === text) return;
        backing?.setItem(key(k), text);
        onChange?.();
      } catch {
        // Storage refused: keep running without persistence.
      }
    },
  };
}
