import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { validateRegister } from '../../scripts/assets/asset-register.mjs';
import { assetUrl } from '../../src/adapters/view3d/assets/asset-loader.js';
import { FALLBACK_MEAN } from '../../src/adapters/view3d/stable/props.js';
import {
  STABLE_ASSET_IDS,
  stableAssetPlan,
} from '../../src/adapters/view3d/stable/stable-asset-plan.js';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const read = (path) => readFileSync(join(root, path));
const register = JSON.parse(read('assets/manifest.json').toString('utf8'));

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

const mediaFiles = walk(join(root, 'public/media')).map((file) => ({
  path: relative(join(root, 'public'), file),
  bytes: statSync(file).size,
}));

/** Width and height of a WebP file from its header: VP8X (24 bit "minus one"), VP8L, VP8. */
function webpSize(buffer) {
  expect(buffer.toString('ascii', 0, 4)).toBe('RIFF');
  expect(buffer.toString('ascii', 8, 12)).toBe('WEBP');
  const kind = buffer.toString('ascii', 12, 16);
  if (kind === 'VP8X') {
    return [buffer.readUIntLE(24, 3) + 1, buffer.readUIntLE(27, 3) + 1];
  }
  if (kind === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  expect(kind).toBe('VP8 ');
  expect(buffer.subarray(23, 26).toString('hex')).toBe('9d012a');
  return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff];
}

describe('asset register and files', () => {
  it('has no validation errors', () => {
    expect(validateRegister(register, mediaFiles)).toEqual([]);
  });

  it('carries only CC0-1.0 assets (the scope of STA-025a; a CC-BY asset needs credits first)', () => {
    expect(register.assets.map((a) => [a.id, a.license])).toEqual(
      register.assets.map((a) => [a.id, 'CC0-1.0']),
    );
  });

  it('contains exactly the seven stable textures and no model', () => {
    expect(register.assets.map((a) => a.id)).toEqual(STABLE_ASSET_IDS);
    expect(register.assets.every((a) => a.kind === 'texture')).toBe(true);
    expect(mediaFiles.every((f) => f.path.endsWith('.webp'))).toBe(true);
    expect(mediaFiles.some((f) => /\.(glb|gltf|ktx2)$/.test(f.path))).toBe(false);
  });

  it('matches bytes and sha256 of every file', () => {
    for (const file of register.assets.flatMap((a) => a.files)) {
      const bytes = read(join('public', file.path));
      expect(bytes.length, file.path).toBe(file.bytes);
      expect(createHash('sha256').update(bytes).digest('hex'), file.path).toBe(file.sha256);
    }
  });

  it('gives every WebP file the edge of its name and of the register', () => {
    for (const file of register.assets.flatMap((a) => a.files)) {
      const [w, h] = webpSize(read(join('public', file.path)));
      expect([w, h], file.path).toEqual([file.edge, file.edge]);
      expect(file.path.endsWith(`-${file.edge}.webp`)).toBe(true);
      expect(file.edge).toBeLessThanOrEqual(512);
    }
  });

  it('agrees with stableAssetPlan in both directions', () => {
    const files = new Map(register.assets.flatMap((a) => a.files).map((f) => [f.path, f]));
    for (const level of ['low', 'medium', 'high']) {
      const plan = stableAssetPlan(level);
      for (const entry of plan) {
        const asset = register.assets.find((a) => a.id === entry.id);
        expect(asset, entry.id).toBeDefined();
        expect(asset.tiers, `${entry.id} tiers`).toContain(level);
        expect(files.has(assetUrl(entry)), assetUrl(entry)).toBe(true);
      }
      const planned = new Set(plan.map((e) => e.id));
      for (const asset of register.assets) {
        expect(planned.has(asset.id), `${asset.id} on ${level}`).toBe(asset.tiers.includes(level));
      }
    }
  });

  it('registers exactly the files that some level of stableAssetPlan requests', () => {
    const registered = register.assets.flatMap((a) => a.files.map((f) => f.path)).sort();
    const planned = ['low', 'medium', 'high']
      .flatMap((level) => stableAssetPlan(level).map((entry) => assetUrl(entry)))
      .filter((path, i, all) => all.indexOf(path) === i)
      .sort();
    expect(registered).toEqual(planned);
  });

  it('lists every id and source in CREDITS.md', () => {
    const credits = read('assets/CREDITS.md').toString('utf8');
    for (const asset of register.assets) {
      expect(credits).toContain(asset.id);
      expect(credits).toContain(asset.source);
      expect(credits, `${asset.id} changes`).toContain(asset.changes);
    }
  });

  it('keeps the size limits', () => {
    const sizes = mediaFiles.map((f) => f.bytes);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(160 * 1024);
    const stable = mediaFiles
      .filter((f) => f.path.startsWith('media/stable/'))
      .reduce((n, f) => n + f.bytes, 0);
    expect(stable).toBeLessThanOrEqual(512 * 1024);
    expect(sizes.reduce((n, b) => n + b, 0)).toBeLessThanOrEqual(768 * 1024);
  });

  it('keeps the mean colour of every fallback texture equal to the one of its file', () => {
    for (const asset of register.assets) {
      const mean = FALLBACK_MEAN[asset.id];
      expect(mean, asset.id).toBeDefined();
      asset.recipe.mean.forEach((value, i) => {
        expect(Math.abs(mean[i] - value), `${asset.id}[${i}]`).toBeLessThanOrEqual(1 / 255);
      });
    }
  });

  it('keeps the pipeline apart: own lock file, sharp not in the project', () => {
    const lock = JSON.parse(read('tools/asset-pipeline/package-lock.json').toString('utf8'));
    expect(lock.packages['node_modules/sharp'].version).toBe('0.35.6');
    const pipeline = JSON.parse(read('tools/asset-pipeline/package.json').toString('utf8'));
    expect(pipeline.dependencies.sharp).toBe('0.35.6');
    const project = JSON.parse(read('package.json').toString('utf8'));
    const all = { ...project.dependencies, ...project.devDependencies };
    expect(all.sharp).toBeUndefined();
    expect(existsSync(join(root, 'assets/README.md'))).toBe(true);
  });

  it('is not read by any code under src', () => {
    const offenders = walk(join(root, 'src')).filter(
      (file) => /\.(js|mjs)$/.test(file) && readFileSync(file, 'utf8').includes('manifest.json'),
    );
    expect(offenders).toEqual([]);
  });
});
