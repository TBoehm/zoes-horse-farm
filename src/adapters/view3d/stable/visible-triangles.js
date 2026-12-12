// The triangles that three.js draws for the visible objects below a root (STA-033a): the same count as
// `sceneStats` of the tests (tests/support/scene-stats.js), without the frustum, so it is an upper bound
// of one frame. The stable uses it to give the horses of the pasture what is left of the limit.
//
//   visibleTriangles(root)   triangles of the visible meshes (instances counted), sprites 2 each
export function trianglesOf(geometry) {
  const position = geometry?.attributes?.position;
  if (!position) return 0;
  const total = geometry.index ? geometry.index.count : position.count;
  const { start, count } = geometry.drawRange;
  return Math.floor(Math.max(0, Math.min(total - start, count)) / 3);
}

export function visibleTriangles(root) {
  let triangles = 0;
  root.traverseVisible((object) => {
    if (object.isSprite) triangles += 2;
    else if (object.isMesh && object.geometry) {
      triangles += trianglesOf(object.geometry) * (object.isInstancedMesh ? object.count : 1);
    }
  });
  return triangles;
}
