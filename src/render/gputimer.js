// GPU time per frame through EXT_disjoint_timer_query_webgl2, for the frame probe. Results arrive a few
// frames late, so each carries the id of the frame it measured. Browsers without the extension get a timer
// that does nothing and says it is unavailable.

export function createGpuTimer(gl) {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending = []; // { id, query }, oldest first
  let active = null;
  return {
    available: !!ext,
    begin(id) {
      if (!ext || active) return;
      active = { id, query: gl.createQuery() };
      gl.beginQuery(ext.TIME_ELAPSED_EXT, active.query);
    },
    end() {
      if (!active) return;
      gl.endQuery(ext.TIME_ELAPSED_EXT);
      pending.push(active);
      active = null;
    },
    /** The frames measured since the last poll, `[{ id, ms }]`. A disjoint GPU spoils them all, so they are dropped. */
    poll() {
      if (!ext) return [];
      if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
        for (const p of pending) gl.deleteQuery(p.query);
        pending.length = 0;
        return [];
      }
      const out = [];
      while (pending.length && gl.getQueryParameter(pending[0].query, gl.QUERY_RESULT_AVAILABLE)) {
        const p = pending.shift();
        out.push({ id: p.id, ms: gl.getQueryParameter(p.query, gl.QUERY_RESULT) / 1e6 });
        gl.deleteQuery(p.query);
      }
      return out;
    },
    /** Free every query still in flight. */
    dispose() {
      if (!ext) return;
      for (const p of pending) gl.deleteQuery(p.query);
      pending.length = 0;
      if (active) gl.deleteQuery(active.query);
      active = null;
    },
  };
}
