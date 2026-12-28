// ============================================================
// ScrapSort — Grundriss des Warehouse (lokale Koordinaten zur Mitte WH)
// Rasterfelder sind 2 x 2 groß, ihre Mitten liegen auf geraden Zahlen.
//
//   z=14  Regale ........ Werkbank ... Technik-Theke | Regale   Drohnen
//         Spinde  [ Bohrloch 3x3 ]  Baufläche ...... Rolltor .. Baufläche
//   z=-10 Büro ........... TOR ........ Versandkiste | Stapler, Paletten
// ============================================================

export const HALL = { x0: -20, x1: 26, z0: -10, z1: 14, eave: 6.6, ridge: 8.6, ridgeZ: 2, divX: 11 };
export const GATE = { x: -2, w: 10, h: 4.6 };
export const DOOR = { z: 2, w: 14, h: 5 }; // Rolltor zur Großen Halle
export const HOLE = { x: -10, z: 4, r: 2.85, half: 3 }; // belegt genau 3 x 3 Felder, Greifarme reichen auch von den Seitenfeldern hinein
export const OFFICE = { x0: -19.8, x1: -11, z0: -9.8, z1: -4.2 };
export const TERMINAL = { x: -14, z: 0 }; // Eckfeld am Bohrloch, dort passt keine Maschine sinnvoll hin
export const CRATE = { x: 7.2, z: -8.15 };
export const BENCH = { x: -1.6, z: 12.8 };
export const SHOP = { x: 6.6, z: 12.1 };
export const PAD = { x: 22.8, z: 10.5, r: 2.4 };

export function isBuildLocal(x, z, bigHall) {
  if (z > 10) return false;
  if (x >= 12) {
    // Große Halle
    if (!bigHall || x > 22 || z < -6) return false;
    if (x === 12) return z >= -4 && z <= 8; // neben den Torpfeilern frei lassen
    return !(x >= 20 && z >= 8); // Drohnen-Landeplatz
  }
  if (x === 10) return bigHall && z >= -4 && z <= 8; // Durchgang im offenen Rolltor
  if (x < -16 || z < -4) return false;
  if (x < -8 && z < -2) return false; // Gang am Büro
  if (Math.abs(x - HOLE.x) < 4 && Math.abs(z - HOLE.z) < 4) return false;
  if (x === TERMINAL.x && z === TERMINAL.z) return false;
  if (x >= 2 && z >= 10) return false; // Platz vor der Theke
  return true;
}
