// The free texture sources of the stable (STA-025a) and how each becomes the shipped files. This is
// the input of fetch.mjs and build.mjs; build.mjs writes the result into assets/manifest.json.
// Licence per source checked on the source page (Poly Haven: polyhaven.com/license, "all CC0";
// OpenGameArt: licence field of the page), author via api.polyhaven.com/info/<id>.
const PH = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k';
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const RETRIEVED = '2026-12-06';

/** Poly Haven: the diffuse map and the `arm` map (its red channel is the ambient occlusion). */
const polyHaven = (slug) => ({
  download: [`${PH}/${slug}/${slug}_diff_1k.jpg`, `${PH}/${slug}/${slug}_arm_1k.jpg`],
  inputs: { color: `${slug}_diff_1k.jpg`, arm: `${slug}_arm_1k.jpg` },
  source: `https://polyhaven.com/a/${slug}`,
});

export const SOURCES = [
  {
    id: 'stable-wood',
    title: 'Hinoki Planks',
    author: 'Charlotte Baglioni',
    ...polyHaven('hinoki_planks'),
    sourceSha256: [
      'a0166cad69a255971bf25f336c9947d2853b4dae5707c84a86f25f79aec347a5',
      '3142bd3cb9ad4d55b714a71925435dca06d367ec8e89ca64c6b55e73d5ec84ae',
    ],
    recipe: { ao: 0.5, brightness: 1, contrast: 0.8 },
    replaces: 'canvas wood texture of STA-012 (woodCanvas)',
    edges: { low: 128, medium: 256, high: 512 },
    changes:
      'Base colour with half of the ambient occlusion multiplied in, contrast about the mean lowered to 0.8, scaled to 128/256/512 px over a 3x3 tile, WebP q80.',
  },
  {
    id: 'stable-straw',
    title: 'Hay',
    author: 'RedBirdTheCardinal',
    source: 'https://opengameart.org/content/hay-0',
    download: ['https://opengameart.org/sites/default/files/haytexture_loopable.png'],
    inputs: { color: 'haytexture_loopable.png' },
    sourceSha256: ['4c2e2c6e6a7d0a3b810866404bd528b65270555d7f22135b6220c21f83bc0431'],
    // the source has a blurred band at its top and bottom edge (rows 0-40 and 488-512): cut it with a margin and
    // cross-fade 10 rows so the result loops without a visible seam
    recipe: {
      ao: 0,
      brightness: 1,
      contrast: 1,
      healVertical: { trimTop: 64, trimBottom: 32, blend: 10 },
    },
    replaces: 'canvas straw texture of STA-012 (strawCanvas)',
    edges: { low: 128, medium: 256, high: 512 },
    changes:
      'Blurred top and bottom rows cut away (64 and 32 of 512) and 10 rows cross-faded so it loops vertically, scaled to 128/256/512 px over a 3x3 tile, WebP q80.',
  },
  {
    id: 'stable-paving',
    title: 'Rectangular Paving',
    author: 'Dimitrios Savva',
    ...polyHaven('rectangular_paving'),
    sourceSha256: [
      '23f3da5644a95fbcc1916165c8b03ac74d0836ce4b6f5bf2a28b0266dcdf84c5',
      '3d08e42a6c743c1c9c0e288cdf662f9462e412225fef0b622f703063d7c49f2c',
    ],
    recipe: { ao: 0.5, brightness: 1, contrast: 1 },
    replaces: 'vertex colour of the aisle floor (plain 4 x 4 texture in the mean colour)',
    edges: { low: 128, medium: 256, high: 512 },
    changes:
      'Base colour with half of the ambient occlusion multiplied in, scaled to 128/256/512 px over a 3x3 tile, WebP q80.',
  },
  {
    id: 'stable-brick',
    title: 'Large Red Bricks',
    author: 'Rob Tuytel',
    ...polyHaven('large_red_bricks'),
    sourceSha256: [
      'f9f1f0f2c0302c13741b92e2382c5c0e34beee32628fb1d6853a27a3071e05a9',
      'ccc903e5e18a3f64d8e782dd39150071e938dd5f2bcb7f7e4554e70562b386cd',
    ],
    recipe: { ao: 0.5, brightness: 1, contrast: 0.8 },
    replaces: 'vertex colour of the brick plinth (plain 4 x 4 texture in the mean colour)',
    edges: { low: 128, medium: 256, high: 512 },
    changes:
      'Base colour with half of the ambient occlusion multiplied in, contrast about the mean lowered to 0.8, scaled to 128/256/512 px over a 3x3 tile, WebP q80.',
  },
  {
    id: 'stable-plaster',
    title: 'Painted Plaster Wall',
    author: 'Amal Kumar',
    ...polyHaven('painted_plaster_wall'),
    sourceSha256: [
      '440310f05af089f2c93353167573403cbc3f805948203237b5d26431eeb9e19c',
      '2f13ed444e3e8f13087bca0890969d30795ed074bcfb11737d1ad6f5f0b53992',
    ],
    recipe: { ao: 0.5, brightness: 1.15, contrast: 1 },
    replaces: 'vertex colour of the plaster walls (plain 4 x 4 texture in the mean colour)',
    edges: { medium: 256, high: 256 },
    changes:
      'Base colour with half of the ambient occlusion multiplied in, brightened by 1.15, scaled to 256 px over a 3x3 tile, WebP q80.',
  },
  {
    id: 'stable-tiles',
    title: 'Long White Tiles',
    author: 'Jenelle van Heerden, Sergej Majboroda',
    ...polyHaven('long_white_tiles'),
    sourceSha256: [
      '0aa70e14117e9b1fbf726868675f6afa8fd62a2691f7ba3964f47796df06cd9c',
      '6bbaa09ff62436dd839a211d946ea2b09a07f1b5430408a415fd37bec594f829',
    ],
    recipe: {
      ao: 0.5,
      brightness: 1,
      contrast: 0.3,
      crop: { left: 15, top: 10, width: 498, height: 512 },
      rotate: 90,
    },
    replaces: 'vertex colour of the wash bay walls (plain 4 x 4 texture in the mean colour)',
    edges: { medium: 256, high: 256 },
    changes:
      'Cropped to 16 grout-aligned columns and 5 rows of the source (498 x 512 px) so a tile is about 16 px wide at 256 px, base colour with half of the ambient occlusion multiplied in, turned by 90 degrees so the tiles lie down like in a real wash bay, contrast about the mean lowered to 0.3 (very soft grout), scaled to 256 px over a 3x3 tile, WebP q80.',
  },
  {
    id: 'stable-rubber',
    title: 'Rubber Tiles',
    author: 'Amal Kumar',
    ...polyHaven('rubber_tiles'),
    sourceSha256: [
      '07c66caf17f14b1eae8a60bfd11a3b00a88af0101d51aab370609a2f13bb8c04',
      'b4fdb4b7c569a114ccc353c1c2a01f2266412aa244d10a61026df94547d33439',
    ],
    recipe: { ao: 0.5, brightness: 3, contrast: 1, quality: 90 },
    replaces: 'vertex colour of the wash bay floor (plain 4 x 4 texture in the mean colour)',
    edges: { medium: 256, high: 256 },
    changes:
      'Base colour with half of the ambient occlusion multiplied in, brightened by 3 to mid grey, scaled to 256 px over a 3x3 tile, WebP q90.',
  },
].map((s) => ({
  license: 'CC0-1.0',
  licenseUrl: CC0,
  retrieved: RETRIEVED,
  kind: 'texture',
  ...s,
}));

export const OUT_DIR = 'public/media/stable/textures';
