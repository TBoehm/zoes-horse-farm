// Downloads the source files of every asset in sources.mjs into .cache/<id>/ and checks their sha256.
// Downloaded files are data: they are only read (by build.mjs), never executed.
// usage (from tools/asset-pipeline): node fetch.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES } from './sources.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

let bad = 0;
for (const asset of SOURCES) {
  const dir = join(here, '.cache', asset.id);
  mkdirSync(dir, { recursive: true });
  for (const [i, url] of asset.download.entries()) {
    const target = join(dir, basename(new URL(url).pathname));
    let bytes = existsSync(target) ? readFileSync(target) : null;
    if (!bytes || sha256(bytes) !== asset.sourceSha256[i]) {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
      writeFileSync(target, bytes);
    }
    const ok = sha256(bytes) === asset.sourceSha256[i];
    console.log(`${ok ? 'ok ' : 'BAD'} ${asset.id} ${basename(target)} ${bytes.length} B`);
    if (!ok) bad += 1;
  }
}
if (bad) {
  console.error(`${bad} file(s) do not match their sha256 in sources.mjs`);
  process.exit(1);
}
