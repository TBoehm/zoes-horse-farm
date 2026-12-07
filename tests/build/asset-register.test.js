import { describe, expect, it } from 'vitest';
import { validateRegister } from '../../scripts/assets/asset-register.mjs';

const SHA = 'a'.repeat(64);

const entry = (overrides = {}) => ({
  id: 'stable-wood',
  kind: 'texture',
  title: 'Hinoki Planks',
  source: 'https://polyhaven.com/a/hinoki_planks',
  download: ['https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/hinoki_planks/x_diff_1k.jpg'],
  author: 'Charlotte Baglioni',
  license: 'CC0-1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  retrieved: '2026-12-06',
  sourceSha256: [SHA],
  changes: 'Scaled, contrast lowered',
  recipe: { contrast: 0.8, mean: [0.6, 0.47, 0.32] },
  replaces: 'canvas wood',
  tiers: ['low'],
  files: [
    { path: 'media/stable/textures/stable-wood-128.webp', bytes: 2000, sha256: SHA, edge: 128 },
  ],
  ...overrides,
});

const register = (assets = [entry()], extra = {}) => ({
  version: 1,
  allowedLicenses: ['CC0-1.0', 'CC-BY-4.0'],
  caps: { textureBytes: 163840, sceneBytes: 524288, totalBytes: 786432 },
  assets,
  ...extra,
});

const files = (list = [{ path: 'media/stable/textures/stable-wood-128.webp', bytes: 2000 }]) =>
  list;

describe('validateRegister', () => {
  it('accepts a complete register', () => {
    expect(validateRegister(register(), files())).toEqual([]);
  });

  it('reports a file without an entry', () => {
    const errors = validateRegister(
      register(),
      files([
        { path: 'media/stable/textures/stable-wood-128.webp', bytes: 2000 },
        { path: 'media/stable/textures/stray-128.webp', bytes: 10 },
      ]),
    );
    expect(errors.join('\n')).toMatch(/stray-128\.webp.*no entry/);
  });

  it('reports an entry without its file', () => {
    const errors = validateRegister(register(), files([]));
    expect(errors.join('\n')).toMatch(/stable-wood-128\.webp.*missing/);
  });

  it.each(['CC-BY-NC-4.0', 'CC-BY-ND-4.0', 'CC-BY-SA-4.0', 'MIT', 'unknown'])(
    'rejects the licence %s',
    (license) => {
      const errors = validateRegister(register([entry({ license })]), files());
      expect(errors.join('\n')).toMatch(/licen[cs]e/i);
    },
  );

  it('accepts CC-BY-4.0', () => {
    expect(validateRegister(register([entry({ license: 'CC-BY-4.0' })]), files())).toEqual([]);
  });

  it.each([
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
  ])('reports a missing field %s', (field) => {
    const asset = entry();
    delete asset[field];
    const errors = validateRegister(register([asset]), files());
    expect(errors.join('\n')).toContain(field);
  });

  it('reports a file over the per-file cap', () => {
    const big = entry({
      files: [
        {
          path: 'media/stable/textures/stable-wood-128.webp',
          bytes: 163841,
          sha256: SHA,
          edge: 128,
        },
      ],
    });
    const errors = validateRegister(register([big]), files([{ ...files()[0], bytes: 163841 }]));
    expect(errors.join('\n')).toMatch(/over the per-file cap/);
  });

  it('reports a sum over the scene cap and the total cap', () => {
    const many = (n) =>
      Array.from({ length: n }, (_, i) => ({
        path: `media/stable/textures/stable-wood-${i + 1}.webp`,
        bytes: 150000,
        sha256: SHA,
        edge: 128,
      }));
    const asset = entry({ files: many(4) });
    const errors = validateRegister(
      register([asset]),
      many(4).map(({ path, bytes }) => ({ path, bytes })),
    );
    expect(errors.join('\n')).toMatch(/scene cap/);
    const five = Array.from({ length: 5 }, (_, i) => ({
      path: `media/stable/textures/stable-wood-${i + 1}.webp`,
      bytes: 163840,
      sha256: SHA,
      edge: 128,
    }));
    const total = validateRegister(
      register([entry({ files: five })]),
      five.map(({ path, bytes }) => ({ path, bytes })),
    );
    expect(total.join('\n')).toMatch(/total cap/);
  });

  it('counts only files under media/stable/ against the scene cap', () => {
    const other = Array.from({ length: 6 }, (_, i) => ({
      path: `media/arena/textures/arena-${i + 1}.webp`,
      bytes: 150000,
      sha256: SHA,
      edge: 128,
    }));
    const errors = validateRegister(
      register([entry({ files: other })]),
      other.map(({ path, bytes }) => ({ path, bytes })),
    ).join('\n');
    expect(errors).not.toMatch(/scene cap/);
    expect(errors).toMatch(/total cap/);
  });

  it.each([
    ['a string download', { download: 'http://evil.example.org/x.jpg' }, /download needs/],
    ['an empty download list', { download: [], sourceSha256: [] }, /download needs/],
    ['a non-string download entry', { download: [5] }, /download needs/],
    ['a string sourceSha256', { sourceSha256: 'nothex' }, /sourceSha256 needs a non-empty list/],
    ['an empty sourceSha256 list', { sourceSha256: [] }, /sourceSha256 needs a non-empty list/],
  ])('reports %s', (_name, overrides, pattern) => {
    expect(validateRegister(register([entry(overrides)]), files()).join('\n')).toMatch(pattern);
  });

  it('does not let the register widen the licence list or the caps', () => {
    const big = { path: 'media/stable/textures/stable-wood-128.webp', bytes: 200000 };
    const widened = register(
      [entry({ license: 'CC-BY-NC-4.0', files: [{ ...big, sha256: SHA, edge: 128 }] })],
      {
        allowedLicenses: ['CC0-1.0', 'CC-BY-NC-4.0'],
        caps: { textureBytes: 9e9, sceneBytes: 9e9, totalBytes: 9e9 },
      },
    );
    const text = validateRegister(widened, [big]).join('\n');
    expect(text).toMatch(/licence CC-BY-NC-4\.0 is not allowed/);
    expect(text).toMatch(/over the per-file cap 163840/);
    expect(text).toMatch(/allowedLicenses differs/);
    expect(text).toMatch(/caps\.textureBytes differs/);
  });

  it('reports a register without the licence list or caps', () => {
    const bare = { version: 1, assets: [entry()] };
    expect(validateRegister(bare, files()).join('\n')).toMatch(/allowedLicenses differs/);
  });

  it.each([undefined, [0.5, 0.5], [0.5, 0.5, 1.2], ['a', 0, 0]])(
    'reports a malformed recipe.mean %j',
    (mean) => {
      const asset = entry({ recipe: { contrast: 1, mean } });
      expect(validateRegister(register([asset]), files()).join('\n')).toMatch(/recipe\.mean/);
    },
  );

  it.each(['bytes', 'edge'])('reports a file without %s', (field) => {
    const file = {
      path: 'media/stable/textures/stable-wood-128.webp',
      bytes: 2000,
      sha256: SHA,
      edge: 128,
    };
    delete file[field];
    const errors = validateRegister(register([entry({ files: [file] })]), files());
    expect(errors.join('\n')).toMatch(new RegExp(`${field} is missing`));
  });

  it('reports a sha256 in a wrong form', () => {
    const bad = entry({
      files: [
        {
          path: 'media/stable/textures/stable-wood-128.webp',
          bytes: 2000,
          sha256: 'xyz',
          edge: 128,
        },
      ],
    });
    expect(validateRegister(register([bad]), files()).join('\n')).toMatch(/sha256/);
    const badSource = entry({ sourceSha256: ['ABC'] });
    expect(validateRegister(register([badSource]), files()).join('\n')).toMatch(/sourceSha256/);
  });

  it('reports a duplicate id', () => {
    const errors = validateRegister(register([entry(), entry()]), files());
    expect(errors.join('\n')).toMatch(/duplicate/i);
  });

  it('reports sourceSha256 that does not match download in length', () => {
    const errors = validateRegister(register([entry({ sourceSha256: [SHA, SHA] })]), files());
    expect(errors.join('\n')).toMatch(/sourceSha256/);
  });
});

describe('validateRegister hosts', () => {
  const withHosts = (source, download) =>
    validateRegister(register([entry({ source, download: [download] })]), files());
  const okDownload = 'https://dl.polyhaven.org/file/x.jpg';
  const okSource = 'https://polyhaven.com/a/x';

  it('accepts a download on dl.polyhaven.org and a source on polyhaven.com', () => {
    expect(withHosts(okSource, okDownload)).toEqual([]);
  });

  it('accepts the OpenGameArt download path', () => {
    expect(
      withHosts(
        'https://opengameart.org/content/hay-0',
        'https://opengameart.org/sites/default/files/haytexture_loopable.png',
      ),
    ).toEqual([]);
  });

  it('rejects a source on dl.polyhaven.org', () => {
    expect(withHosts('https://dl.polyhaven.org/a/x', okDownload).join('\n')).toMatch(/source/);
  });

  it.each([
    'https://polyhaven.com.example.org/file/x.jpg',
    'https://x.dl.polyhaven.org/file/x.jpg',
    'http://dl.polyhaven.org/file/x.jpg',
    'https://opengameart.org/content/hay-0',
    'https://opengameart.org/sites/default/other/x.png',
    'not a url',
  ])('rejects the download %s', (download) => {
    expect(withHosts(okSource, download).join('\n')).toMatch(/download/);
  });

  it('compares the host exactly and ignores case', () => {
    expect(withHosts(okSource, 'https://DL.PolyHaven.org/file/x.jpg')).toEqual([]);
    expect(withHosts('http://polyhaven.com/a/x', okDownload).join('\n')).toMatch(/source/);
  });
});
