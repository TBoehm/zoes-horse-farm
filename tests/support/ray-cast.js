// A small ray caster for the geometry tests of the stable (STA-028): first hit of a ray with a set of
// triangles (plain arrays as outdoorGeometry() makes them; only the front side counts, like the
// material that draws them) and with axis aligned boxes ({ min, max } with { x, y, z } corners).

const EPS = 1e-9;

/** Distance along the ray to the first front-facing triangle of `mesh` ({ position, triangles }), or Infinity. */
export function hitTriangles(mesh, origin, dir, { maxDistance = Infinity } = {}) {
  const p = mesh.position;
  let best = Infinity;
  const [ox, oy, oz] = origin;
  const [dx, dy, dz] = dir;
  for (let t = 0; t < mesh.triangles; t += 1) {
    const i = t * 9;
    const e1x = p[i + 3] - p[i];
    const e1y = p[i + 4] - p[i + 1];
    const e1z = p[i + 5] - p[i + 2];
    const e2x = p[i + 6] - p[i];
    const e2y = p[i + 7] - p[i + 1];
    const e2z = p[i + 8] - p[i + 2];
    // the front side faces the ray: (e1 x e2) . d < 0
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    const facing = nx * dx + ny * dy + nz * dz;
    if (facing >= -EPS) continue;
    // Moeller-Trumbore
    const px = dy * e2z - dz * e2y;
    const py = dz * e2x - dx * e2z;
    const pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < EPS) continue;
    const inv = 1 / det;
    const tx = ox - p[i];
    const ty = oy - p[i + 1];
    const tz = oz - p[i + 2];
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < -1e-7 || u > 1 + 1e-7) continue;
    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < -1e-7 || u + v > 1 + 1e-7) continue;
    const d = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (d > 1e-6 && d < best && d <= maxDistance) best = d;
  }
  return best;
}

/** Distance along the ray to the first box that it enters (slab test), or Infinity. */
export function hitBoxes(boxes, origin, dir) {
  let best = Infinity;
  for (const { min, max } of boxes) {
    let t0 = 0;
    let t1 = Infinity;
    let hit = true;
    for (const [axis, o, d] of [
      ['x', origin[0], dir[0]],
      ['y', origin[1], dir[1]],
      ['z', origin[2], dir[2]],
    ]) {
      if (Math.abs(d) < 1e-12) {
        if (o < min[axis] || o > max[axis]) {
          hit = false;
          break;
        }
        continue;
      }
      let a = (min[axis] - o) / d;
      let b = (max[axis] - o) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) {
        hit = false;
        break;
      }
    }
    if (hit && t0 < best) best = t0;
  }
  return best;
}

/** The unit direction of a camera looking with `yaw` (0 = towards -Z, positive towards +X) and `pitch` (up positive). */
export function lookDirection(yaw, pitch) {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}
