# Free assets

Textures (and, later, models) from free sources live here as a register and in
`public/media/` as the shipped files. Rules: `docs/specs/pferdestall/architecture.md`, section
"Freie Assets". Licence CC0 1.0 preferred, CC BY 4.0 only with attribution, nothing else.

- `manifest.json` – the register (source of truth, not shipped): source page, download URLs, author,
  licence, retrieval date, sha256 of every source file, changes, recipe, replaced procedural part,
  tiers and per file path, bytes, sha256 and edge. No code under `src/` reads it.
- `CREDITS.md` – human-readable credits, one entry per asset.
- `../tools/asset-pipeline/` – the offline pipeline with its own `package.json` and lock file
  (`sharp` 0.35.6). `npm ci` in the project root does not install it.

## Adding or changing a texture

1. Choose a source on an allowed host (see the architecture) and read the licence on the source page.
2. Add the entry to `tools/asset-pipeline/sources.mjs` (id, title, author, source page, download URLs,
   sha256 of each source file, recipe, tiers and edges).
3. `cd tools/asset-pipeline && npm ci`
4. `NODE_USE_ENV_PROXY=1 node fetch.mjs` downloads into `.cache/<id>/` (gitignored) and checks the
   sha256. Downloaded files are data: they are only read, never executed.
5. `node build.mjs` writes `public/media/stable/textures/<id>-<edge>.webp` and `assets/manifest.json`
   (also `recipe.mean`, the mean colour the fallback texture of the scene uses) and a 3 x 3 view
   `.cache/<id>/tile3x3.png` to look for seams.
6. Update `CREDITS.md`, `src/adapters/view3d/stable/stable-asset-plan.js` (ids and edges per level) and
   `FALLBACK_MEAN` in `src/adapters/view3d/stable/props.js`; run `npx prettier --write assets`.
7. `npm run lint && npm run format:check && npm test && npm run build && npm run smoke`; the tests in
   `tests/build/` compare register, files, plan and credits. Commit the new files together.

Limits (checked by `tests/build/asset-files.test.js`): 160 KiB per texture file, 512 KiB for the
whole stable, 768 KiB for all media, 2 MiB precache.
