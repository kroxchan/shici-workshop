(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RestorationMotion = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const ease = t => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4);
  function create(reduced) {
    const tracks = new Map();
    return {
      to(key, from, to, duration = .4) {
        const old = tracks.get(key);
        const origin = old && old.elapsed < old.duration ? this.value(key) : from;
        tracks.set(key, { from: { ...origin }, to: { ...to }, elapsed: 0,
          duration: reduced ? 0 : duration });
      },
      value(key) {
        const t = tracks.get(key);
        if (!t) return null;
        const p = t.duration ? ease(t.elapsed / t.duration) : 1;
        return Object.fromEntries(Object.entries(t.to).map(([k, v]) =>
          [k, (t.from[k] ?? v) + (v - (t.from[k] ?? v)) * p]));
      },
      active(key) {
        const t = tracks.get(key);
        return !!t && t.elapsed < t.duration;
      },
      step(dt) {
        for (const t of tracks.values()) t.elapsed = Math.min(t.duration, t.elapsed + dt);
      },
      setReduced(value) {
        reduced = !!value;
        if (reduced) for (const t of tracks.values()) t.duration = 0;
      },
      clear(key) { tracks.delete(key); }
    };
  }
  return { create, ease };
});
