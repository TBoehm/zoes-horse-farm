// Shared horse geometry (STA-005): horses of the same size and detail level draw with one
// geometry object, so it is uploaded to the GPU once however many horses use it. Pure: no three.js,
// no state at module level.
//
//   const cache = createGeometryCache({ release, retain: false });
//   const g = cache.acquire({ part: 'body', detail: 'low', size: 'horse' }, () => build());
//   cache.release({ part: 'body', detail: 'low', size: 'horse' });
//   cache.count(key)   // users of a key
//   cache.entries()    // [{ part, detail, size, count }] in insertion order
//   cache.dispose()    // the owner calls it after the horses are disposed
//
// Parts: 'body', 'tack', 'calmBody'. A geometry is freed through `release` (the hook of the GPU
// epoch, never `dispose()` directly) when the last user lets go. With `retain` the object stays in
// its entry for the next user (its GPU buffers are freed all the same, three.js uploads them again
// when it is drawn again), so a change of the horse in front of the camera builds nothing anew.
import { releaseNow } from '../resilience.js';

function keyOf({ part, detail, size }) {
  return `${size}/${part}/${detail}`;
}

export function createGeometryCache({ release = releaseNow, retain = false } = {}) {
  const items = new Map(); // key string → { part, detail, size, geometry, count }

  return {
    /** The geometry of `key` (+1 user); `build()` makes it when it is not there yet. */
    acquire(key, build) {
      const id = keyOf(key);
      let item = items.get(id);
      if (!item) {
        if (typeof build !== 'function') {
          throw new Error(`No geometry cached for ${id} and nothing to build it with`);
        }
        const { part, detail, size } = key;
        item = { part, detail, size, geometry: build(), count: 0 };
        items.set(id, item);
      }
      item.count += 1;
      return item.geometry;
    },
    /** One user less; the last one frees the geometry. A release without a user is ignored. */
    release(key) {
      const id = keyOf(key);
      const item = items.get(id);
      if (!item || item.count <= 0) return;
      item.count -= 1;
      if (item.count > 0) return;
      release(item.geometry);
      if (!retain) items.delete(id);
    },
    count(key) {
      return items.get(keyOf(key))?.count ?? 0;
    },
    entries() {
      return [...items.values()].map(({ part, detail, size, count }) => ({
        part,
        detail,
        size,
        count,
      }));
    },
    /** Frees every geometry still held (also the retained ones) and empties the cache. */
    dispose() {
      for (const item of items.values()) release(item.geometry);
      items.clear();
    },
  };
}
