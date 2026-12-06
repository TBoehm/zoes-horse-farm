// Loading of the free asset files (STA-025a, architecture "Freie Assets"). The only place that turns
// an id and an edge into a url and the only place that loads files for the stable.
//
//   assetUrl({ id, edge })                   'media/stable/textures/<id>-<edge>.webp' (relative: base './')
//   loadAssets({ entries, load, timeoutMs }) pure, parallel, never rejects: { textures, failed }
//   loadTexture(url)                         a three.js texture from an image file
//   loadStableTier(level)                    Promise<{ level, textures, failed }> for the plan of a level
import * as THREE from 'three';
import { stableAssetPlan } from '../stable/stable-asset-plan.js';

/** All files of a level together may take this long; what arrives later is freed at once. */
export const LOAD_TIMEOUT_MS = 8000;

export const assetUrl = ({ id, edge }) => `media/stable/textures/${id}-${edge}.webp`;

const SETTLED = Symbol('settled');

/**
 * Loads `entries` ([{ id, edge }]) with `load(url, entry)` (a promise for something with `dispose`).
 * A missing or broken file, a thrown error and the shared time limit put exactly that id into
 * `failed`; the others stay in `textures`. A texture that arrives after the limit is disposed.
 */
export async function loadAssets({ entries = [], load, timeoutMs = LOAD_TIMEOUT_MS } = {}) {
  const textures = {};
  const failed = [];
  let timedOut = false;
  let timer = null;
  const attempts = entries.map(async (entry) => {
    try {
      const texture = await load(assetUrl(entry), entry);
      if (!texture) throw new Error('empty result');
      if (timedOut) {
        texture.dispose?.();
        return { entry, texture: null };
      }
      return { entry, texture };
    } catch {
      return { entry, texture: null };
    }
  });
  const limit = new Promise((resolve) => {
    timer = setTimeout(() => resolve(SETTLED), timeoutMs);
  });
  const results = new Map();
  attempts.forEach((attempt) => attempt.then((r) => results.set(r.entry.id, r.texture)));
  await Promise.race([Promise.all(attempts), limit]);
  clearTimeout(timer);
  timedOut = true;
  for (const { id } of entries) {
    const texture = results.get(id);
    if (texture) textures[id] = texture;
    else failed.push(id);
  }
  return { textures, failed };
}

const textureLoader = new THREE.TextureLoader();

/** The file as an sRGB texture with repeat wrapping and mipmaps; anisotropy is set by the scene. */
export async function loadTexture(url) {
  const texture = await textureLoader.loadAsync(url);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  return texture;
}

/** The textures of the plan of `level`; never rejects. */
export async function loadStableTier(level) {
  const plan = stableAssetPlan(level);
  const { textures, failed } = await loadAssets({
    entries: plan,
    load: (url) => loadTexture(url),
    timeoutMs: LOAD_TIMEOUT_MS,
  });
  return { level, textures, failed };
}
