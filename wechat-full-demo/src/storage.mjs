// Synchronous Web Storage contract for native wx, browser storage and Map.
export function createStorage(source = globalThis.wx ?? globalThis.localStorage ?? new Map()) {
  let read, write, remove, keys;
  if (source instanceof Map) {
    read = key => source.get(key) ?? null;
    write = (key, value) => source.set(key, value);
    remove = key => source.delete(key);
    keys = () => [...source.keys()];
  } else if (typeof source?.getStorageSync === 'function') {
    read = key => {
      const value = source.getStorageSync(key);
      return value === '' || value == null ? null : String(value);
    };
    write = (key, value) => source.setStorageSync(key, value);
    remove = key => source.removeStorageSync(key);
    keys = () => source.getStorageInfoSync().keys;
  } else if (typeof source?.getItem === 'function' &&
             typeof source.setItem === 'function' &&
             typeof source.removeItem === 'function') {
    read = key => source.getItem(key);
    write = (key, value) => source.setItem(key, value);
    remove = key => source.removeItem(key);
    keys = () => Array.from({length: source.length}, (_, i) => source.key(i));
  } else {
    throw new TypeError('Expected wx storage, localStorage or Map');
  }
  const storage = {
    get length() { return keys().length; },
    key(index) { return keys()[index] ?? null; },
    getItem(key) { return read(String(key)); },
    setItem(key, value) {
      key = String(key);
      const before = read(key);
      try {
        if (write(key, String(value)) === false) throw new Error('Storage save failed');
      } catch (error) {
        // Some backends can mutate before reporting failure.
        try {
          if (read(key) !== before) {
            if (before == null) remove(key);
            else write(key, before);
          }
        } catch (rollbackError) {
          const failure = new Error('Storage save and rollback failed');
          failure.cause = error;
          failure.rollbackError = rollbackError;
          throw failure;
        }
        throw error;
      }
    },
    removeItem(key) { return remove(String(key)); },
  };
  storage.setItems = entries => {
    const values = new Map(entries.map(([key, value]) => [String(key), String(value)]));
    const before = new Map([...values.keys()].map(key => [key, read(key)]));
    try {
      for (const [key, value] of values) storage.setItem(key, value);
    } catch (error) {
      try {
        for (const [key, value] of [...before].reverse()) {
          if (read(key) === value) continue;
          if (value == null) remove(key);
          else write(key, value);
          if (read(key) !== value) throw new Error('Storage rollback failed');
        }
      } catch (rollbackError) {
        const failure = new Error('Storage save and rollback failed');
        failure.cause = error;
        failure.rollbackError = rollbackError;
        throw failure;
      }
      throw error;
    }
  };
  return storage;
}
