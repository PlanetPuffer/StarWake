// Browser storage (localStorage) that never throws: private windows and sandboxed frames can
// refuse it, and the game must still run (it just won't remember settings).

function defaultBacking() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function createStorage(namespace, backing = defaultBacking()) {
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
        backing?.setItem(key(k), JSON.stringify(value));
      } catch {
        // Storage refused: keep running without persistence.
      }
    },
  };
}
