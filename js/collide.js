// ============================================================
// ScrapSort: Kollisionen
// Box:   { minX, maxX, minZ, maxZ, top? }
// Kreis: { x, z, r, top? }
// step = so hoch darf man hier ohne Sprung steigen (sonst STEP)
// top = Oberkante in Weltkoordinaten (man kann darüber springen und
// darauf stehen). Ohne top ist das Hindernis unendlich hoch.
// ============================================================

// So hohe Kanten steigt man ohne Sprung hinauf
export const STEP = 0.35;

// Abstand eines Punktes zum Hindernis (negativ = innen)
export function distanceTo(c, x, z) {
  if (c.r !== undefined) return Math.hypot(x - c.x, z - c.z) - c.r;
  const dx = Math.max(c.minX - x, x - c.maxX);
  const dz = Math.max(c.minZ - z, z - c.maxZ);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}

const isWall = (c, feet) => c.top === undefined || feet < c.top - (c.step ?? STEP);

// Steht hier etwas im Weg? Ohne feet zählt jedes Hindernis.
export function hitsAny(colliders, x, z, r, feet = -Infinity) {
  return colliders.some((c) => isWall(c, feet) && distanceTo(c, x, z) < r);
}

// Höchste Fläche unter den Füßen: Boden oder Oberkante eines Hindernisses
export function floorAt(colliders, x, z, r, feet, ground) {
  let y = ground;
  for (const c of colliders) {
    if (c.top > y && !isWall(c, feet) && distanceTo(c, x, z) < r) y = c.top;
  }
  return y;
}

// Richtung vom Hindernis weg
function pushDir(c, x, z) {
  if (c.r !== undefined) {
    const d = Math.hypot(x - c.x, z - c.z) || 1;
    return [(x - c.x) / d, (z - c.z) / d];
  }
  const dx = Math.max(c.minX - x, x - c.maxX);
  const dz = Math.max(c.minZ - z, z - c.maxZ);
  const sx = x - c.minX < c.maxX - x ? -1 : 1;
  const sz = z - c.minZ < c.maxZ - z ? -1 : 1;
  if (dx > 0 && dz > 0) {
    const d = Math.hypot(dx, dz);
    return [(sx * dx) / d, (sz * dz) / d];
  }
  return dx > dz ? [sx, 0] : [0, sz];
}

// Verschiebt pos um (dx, dz) und gleitet an Hindernissen entlang.
// Wer schon in einem Hindernis steckt, darf immer hinaus, nur nicht tiefer hinein.
export function moveAround(colliders, pos, dx, dz, r, feet) {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.15);
  for (let s = 0; s < steps; s++) {
    const sx = dx / steps;
    const sz = dz / steps;
    const near = [];
    for (const c of colliders) {
      const gap = distanceTo(c, pos.x, pos.z) - r;
      if (gap < 0.3 && isWall(c, feet)) near.push({ c, limit: Math.min(0, gap) });
    }
    const free = (x, z) => near.every((n) => distanceTo(n.c, x, z) - r >= n.limit - 0.0001);
    let x = pos.x + sx;
    let z = pos.z + sz;
    for (let i = 0; i < 4 && !free(x, z); i++) {
      for (const n of near) {
        const depth = n.limit - (distanceTo(n.c, x, z) - r);
        if (depth <= 0) continue;
        const [px, pz] = pushDir(n.c, x, z);
        x += px * depth;
        z += pz * depth;
      }
    }
    if (free(x, z)) {
      pos.x = x;
      pos.z = z;
    } else if (free(pos.x + sx, pos.z)) pos.x += sx;
    else if (free(pos.x, pos.z + sz)) pos.z += sz;
    else return;
  }
}
