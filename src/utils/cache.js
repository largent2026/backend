/**
 * Cache mémoire TTL simple (sans dépendance externe).
 * Clé : string. Valeur : { value, expiresAt }.
 */
class TtlCache {
  constructor(options = {}) {
    this.ttlMs = options.ttlMs ?? 5 * 60 * 1000; // 5 min
    this.maxSize = options.maxSize ?? 500;
    this._map = new Map();
  }

  get(key) {
    const entry = this._map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this._map.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key, value, ttlMs = this.ttlMs) {
    if (this._map.size >= this.maxSize && !this._map.has(key)) {
      const firstKey = this._map.keys().next().value;
      if (firstKey !== undefined) this._map.delete(firstKey);
    }
    this._map.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
    });
  }

  delete(key) {
    return this._map.delete(key);
  }

  clear() {
    this._map.clear();
  }
}

module.exports = { TtlCache };
