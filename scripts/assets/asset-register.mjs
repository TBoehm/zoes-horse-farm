// Pure check of the asset register (assets/manifest.json, see docs/specs/pferdestall/architecture.md,
// "Freie Assets"). No file access: the caller hands in the parsed register and the list of files
// that really exist under public/ as [{ path, bytes }] (paths relative to public/).
//
//   validateRegister(register, files)   array of error strings, empty when the register is fine

/** Page hosts of an asset (`source`) and download hosts (`download`), each compared exactly. */
const SOURCE_HOSTS = Object.freeze([
  'polyhaven.com',
  'ambientcg.com',
  'kenney.nl',
  'quaternius.com',
  'opengameart.org',
  'poly.pizza',
  'github.com',
]);
const DOWNLOAD_HOSTS = Object.freeze({
  'dl.polyhaven.org': '/',
  'opengameart.org': '/sites/default/files/',
});

const REQUIRED = Object.freeze([
  'id',
  'kind',
  'title',
  'source',
  'download',
  'author',
  'license',
  'licenseUrl',
  'retrieved',
  'sourceSha256',
  'changes',
  'recipe',
  'replaces',
  'tiers',
  'files',
]);

const SHA256 = /^[0-9a-f]{64}$/;

// The rules live here, not in the register that is checked: a register must not widen its own
// licence list or size caps. The register's own copies are only compared with these.
export const ALLOWED_LICENSES = Object.freeze(['CC0-1.0', 'CC-BY-4.0']);
export const CAPS = Object.freeze({ textureBytes: 163840, sceneBytes: 524288, totalBytes: 786432 });
const STABLE_PREFIX = 'media/stable/';
/** The value when it is a non-empty list of strings, otherwise null. */
const stringList = (v) =>
  Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string') ? v : null;
const unit = (n) => typeof n === 'number' && n >= 0 && n <= 1;

function parseHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

function sourceOk(value) {
  const url = parseHttps(value);
  return Boolean(url) && SOURCE_HOSTS.includes(url.hostname);
}

function downloadOk(value) {
  const url = parseHttps(value);
  if (!url || !Object.hasOwn(DOWNLOAD_HOSTS, url.hostname)) return false;
  return url.pathname.startsWith(DOWNLOAD_HOSTS[url.hostname]);
}

/** @returns {string[]} one message per problem. */
export function validateRegister(register, files) {
  const errors = [];
  const assets = Array.isArray(register?.assets) ? register.assets : [];
  const present = new Map((files ?? []).map((f) => [f.path, f.bytes]));
  const registered = new Set();
  const ids = new Set();
  let stableBytes = 0;
  let totalBytes = 0;

  const listed = register?.allowedLicenses;
  if (JSON.stringify(listed) !== JSON.stringify(ALLOWED_LICENSES)) {
    errors.push(`allowedLicenses differs from the rule ${ALLOWED_LICENSES.join(', ')}`);
  }
  for (const key of Object.keys(CAPS)) {
    if (register?.caps?.[key] !== CAPS[key]) {
      errors.push(`caps.${key} differs from the rule ${CAPS[key]}`);
    }
  }

  for (const asset of assets) {
    const name = asset?.id ?? '(no id)';
    for (const field of REQUIRED) {
      if (asset?.[field] === undefined || asset[field] === null || asset[field] === '') {
        errors.push(`${name}: missing field ${field}`);
      }
    }
    if (ids.has(asset?.id)) errors.push(`${name}: duplicate id`);
    ids.add(asset?.id);
    if (asset?.license !== undefined && !ALLOWED_LICENSES.includes(asset.license)) {
      errors.push(`${name}: licence ${String(asset.license)} is not allowed`);
    }
    if (asset?.source !== undefined && !sourceOk(asset.source)) {
      errors.push(`${name}: source host not allowed (${String(asset.source)})`);
    }
    const downloads = stringList(asset?.download);
    if (asset?.download !== undefined && !downloads) {
      errors.push(`${name}: download needs a non-empty list of https links`);
    }
    for (const url of downloads ?? []) {
      if (!downloadOk(url)) errors.push(`${name}: download host not allowed (${String(url)})`);
    }
    if (asset?.sourceSha256 !== undefined) {
      const hashes = stringList(asset.sourceSha256);
      if (!hashes) {
        errors.push(`${name}: sourceSha256 needs a non-empty list of hashes`);
      } else {
        if (downloads && hashes.length !== downloads.length) {
          errors.push(`${name}: sourceSha256 needs one hash per download`);
        }
        if (!hashes.every((h) => SHA256.test(h))) {
          errors.push(`${name}: sourceSha256 has a bad form`);
        }
      }
    }
    const mean = asset?.recipe?.mean;
    if (
      asset?.recipe !== undefined &&
      !(Array.isArray(mean) && mean.length === 3 && mean.every(unit))
    ) {
      errors.push(`${name}: recipe.mean needs three numbers from 0 to 1`);
    }
    for (const file of Array.isArray(asset?.files) ? asset.files : []) {
      registered.add(file.path);
      if (typeof file.bytes !== 'number') errors.push(`${file.path}: bytes is missing`);
      if (typeof file.edge !== 'number') errors.push(`${file.path}: edge is missing`);
      if (!SHA256.test(file.sha256 ?? '')) errors.push(`${file.path}: sha256 has a bad form`);
      if (!present.has(file.path)) {
        errors.push(`${file.path}: file is missing (entry ${name})`);
        continue;
      }
      const bytes = present.get(file.path);
      totalBytes += bytes;
      if (file.path.startsWith(STABLE_PREFIX)) stableBytes += bytes;
      if (bytes > CAPS.textureBytes) {
        errors.push(`${file.path}: ${bytes} bytes is over the per-file cap ${CAPS.textureBytes}`);
      }
    }
  }

  for (const path of present.keys()) {
    if (!registered.has(path)) errors.push(`${path}: file has no entry in the register`);
  }
  if (stableBytes > CAPS.sceneBytes) {
    errors.push(
      `stable files add up to ${stableBytes} bytes, over the scene cap ${CAPS.sceneBytes}`,
    );
  }
  if (totalBytes > CAPS.totalBytes) {
    errors.push(`files add up to ${totalBytes} bytes, over the total cap ${CAPS.totalBytes}`);
  }
  return errors;
}
