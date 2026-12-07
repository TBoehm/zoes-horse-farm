// Builds the shipped texture files from the cached sources (run fetch.mjs first) and writes the
// register assets/manifest.json (see assets/README.md). Same versions on the same platform give the
// same bytes; the committed hashes in the register are what counts.
// usage (from tools/asset-pipeline): node build.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, statSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ALLOWED_LICENSES, CAPS } from '../../scripts/assets/asset-register.mjs';
import { OUT_DIR, SOURCES } from './sources.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '../..');
const outDir = join(root, OUT_DIR);
const clamp = (v) => Math.max(0, Math.min(255, v));

/**
 * Makes an image loop vertically: cuts the blurred rows at both edges (`trim`) and cross-fades the
 * first `blend` rows with the rows that follow the last one, so that the bottom runs on into the top.
 */
function healVertical({ data, info }, { trimTop, trimBottom, blend }) {
  const { width, channels } = info;
  const keep = info.height - trimTop - trimBottom; // rows after the cut
  const height = keep - blend; // rows of the result
  const row = width * channels;
  const out = Buffer.alloc(height * row);
  for (let y = 0; y < height; y += 1) {
    const here = (trimTop + y) * row;
    // the first `blend` rows fade from the rows beyond the end (above the seam) into the original
    const wrapped = (trimTop + height + y) * row;
    const t = y < blend ? y / blend : 1;
    for (let i = 0; i < row; i += 1) {
      out[y * row + i] =
        t === 1 ? data[here + i] : Math.round(data[wrapped + i] * (1 - t) + data[here + i] * t);
    }
  }
  return { data: out, info: { ...info, height } };
}

/** Base colour with the ambient occlusion multiplied in by `ao` (0..1), brightness and contrast. */
async function recipeImage(asset) {
  const dir = join(here, '.cache', asset.id);
  const crop = asset.recipe.crop;
  const source = sharp(join(dir, asset.inputs.color));
  const raw = await (crop ? source.extract(crop) : source)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = asset.recipe.healVertical
    ? healVertical(raw, asset.recipe.healVertical)
    : raw;
  const { width, height } = info;
  const pixels = new Float32Array(width * height * 3);
  let occlusion = null;
  if (asset.inputs.arm && asset.recipe.ao > 0) {
    const arm = sharp(join(dir, asset.inputs.arm));
    occlusion = await (crop ? arm.extract(crop) : arm)
      .resize(width, height)
      .extractChannel(0)
      .raw()
      .toBuffer();
  }
  for (let p = 0; p < width * height; p += 1) {
    const f = occlusion ? 1 - asset.recipe.ao + (asset.recipe.ao * occlusion[p]) / 255 : 1;
    for (let c = 0; c < 3; c += 1)
      pixels[p * 3 + c] = data[p * 3 + c] * f * asset.recipe.brightness;
  }
  const mean = [0, 0, 0];
  for (let p = 0; p < width * height; p += 1)
    for (let c = 0; c < 3; c += 1) mean[c] += pixels[p * 3 + c];
  for (let c = 0; c < 3; c += 1) mean[c] /= width * height;
  const k = asset.recipe.contrast;
  const out = Buffer.alloc(width * height * 3);
  for (let p = 0; p < width * height; p += 1) {
    for (let c = 0; c < 3; c += 1) {
      out[p * 3 + c] = Math.round(clamp(mean[c] + k * (pixels[p * 3 + c] - mean[c])));
    }
  }
  const roundedMean = mean.map((m) => Math.round((m / 255) * 1000) / 1000);
  if (asset.recipe.rotate) {
    // a quarter turn makes upright source tiles lie down; the mean colour is unchanged
    const turned = await sharp(out, { raw: { width, height, channels: 3 } })
      .rotate(asset.recipe.rotate)
      .raw()
      .toBuffer({ resolveWithObject: true });
    return {
      width: turned.info.width,
      height: turned.info.height,
      data: turned.data,
      mean: roundedMean,
    };
  }
  return { width, height, data: out, mean: roundedMean };
}

/** A 3 x 3 mosaic of the tile, scaled to 3 * edge, cropped to the middle tile: no seams. */
async function wrapAwareResize({ width, height, data }, edge) {
  const tile = await sharp(data, { raw: { width, height, channels: 3 } })
    .png()
    .toBuffer();
  const mosaic = await sharp({
    create: { width: width * 3, height: height * 3, channels: 3, background: '#000' },
  })
    .composite(
      Array.from({ length: 9 }, (_, i) => ({
        input: tile,
        left: (i % 3) * width,
        top: Math.floor(i / 3) * height,
      })),
    )
    .png()
    .toBuffer();
  const scaled = await sharp(mosaic)
    .resize(edge * 3, edge * 3, { kernel: 'lanczos3' })
    .toBuffer();
  return sharp(scaled).extract({ left: edge, top: edge, width: edge, height: edge });
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
const assets = [];
for (const asset of SOURCES) {
  const image = await recipeImage(asset);
  const edges = [...new Set(Object.values(asset.edges))].sort((a, b) => a - b);
  const files = [];
  for (const edge of edges) {
    const name = `${asset.id}-${edge}.webp`;
    const buffer = await (
      await wrapAwareResize(image, edge)
    )
      .webp({ quality: asset.recipe.quality ?? 80 })
      .toBuffer();
    writeFileSync(join(outDir, name), buffer);
    files.push({
      path: `media/stable/textures/${name}`,
      bytes: buffer.length,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      edge,
    });
  }
  // 3 x 3 view of the biggest file to look for seams by eye
  const biggest = edges.at(-1);
  const one = await (await wrapAwareResize(image, biggest)).png().toBuffer();
  const view = await sharp({
    create: { width: biggest * 3, height: biggest * 3, channels: 3, background: '#000' },
  })
    .composite(
      Array.from({ length: 9 }, (_, i) => ({
        input: one,
        left: (i % 3) * biggest,
        top: Math.floor(i / 3) * biggest,
      })),
    )
    .png()
    .toBuffer();
  writeFileSync(join(here, '.cache', asset.id, 'tile3x3.png'), view);
  const tiers = Object.keys(asset.edges);
  assets.push({
    id: asset.id,
    kind: asset.kind,
    title: asset.title,
    source: asset.source,
    download: asset.download,
    author: asset.author,
    license: asset.license,
    licenseUrl: asset.licenseUrl,
    retrieved: asset.retrieved,
    sourceSha256: asset.sourceSha256,
    changes: asset.changes,
    recipe: { ...asset.recipe, mean: image.mean },
    replaces: asset.replaces,
    tiers,
    files,
  });
  console.log(asset.id, files.map((f) => `${f.edge}:${f.bytes}B`).join(' '), 'mean', image.mean);
}
const register = {
  version: 1,
  allowedLicenses: [...ALLOWED_LICENSES],
  caps: { ...CAPS },
  assets,
};
writeFileSync(join(root, 'assets/manifest.json'), `${JSON.stringify(register, null, 2)}\n`);
const total = readdirSync(outDir).reduce((n, f) => n + statSync(join(outDir, f)).size, 0);
console.log('total bytes', total);
