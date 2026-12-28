// ============================================================
// ScrapSort — Einrichtung der Halle: Büro, Theke, Werkbank, Regale, Lager
// ============================================================

import * as THREE from 'three';
import { HALL, OFFICE, TERMINAL, CRATE, BENCH, SHOP, PAD, DOOR } from './hall-layout.js';
import { tone, mergeStatic } from './hall-batch.js';
import { art } from './hall-textures.js';
import { createDroneModel, createMachineModel, enableShadows } from './models.js';

const PI = Math.PI;

export function buildProps({ root, b, m, collide, sign, textures, createCrate }) {
  const c = {};
  const matte = (hex) => (c[hex] ||= tone(m.matte, hex));
  const metal = (hex) => (c[`m${hex}`] ||= tone(m.metal, hex));
  const glow = (hex, k = 1.3) => (c[`g${hex}${k}`] ||= tone(m.glow, hex, k));
  const frame = matte('#16455a');
  const dark = matte('#28303a');
  const wood = matte('#cfa069');
  const steel = metal('#8b99a8');
  const yellow = matte('#f5b90f');
  const poster = (name, w, h, x, y, z, ry) => {
    b.at(x, y, z, ry, () => {
      b.box(dark, w + 0.08, h + 0.08, 0.03, 0, 0, 0);
      b.quad(m.print, art(name), w, h, 0, 0, 0.018);
    });
  };

  // ----------------------------------------------------------
  // Büro: verglast, Tür zur Halle
  // ----------------------------------------------------------
  const oh = 2.7;
  const pane = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const alongX = z0 === z1;
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, alongX ? 0 : PI / 2, () => {
      b.box(tone(m.sheet, '#2f93ad'), len, 0.55, 0.12, 0, 0.275, 0);
      b.box(m.glass, len, oh - 0.7, 0.03, 0, 0.55 + (oh - 0.7) / 2, 0);
      b.box(frame, len + 0.1, 0.15, 0.14, 0, oh - 0.075, 0);
      const n = Math.max(1, Math.round(len / 1.5));
      for (let i = 0; i <= n; i++) b.box(frame, 0.07, oh, 0.1, -len / 2 + (len * i) / n, oh / 2, 0);
    });
    collide((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + 0.12, Math.abs(z1 - z0) + 0.12);
  };
  const doorA = -8.5;
  const doorB = -6.5;
  pane(OFFICE.x0, OFFICE.z1, OFFICE.x1, OFFICE.z1);
  pane(OFFICE.x1, OFFICE.z0, OFFICE.x1, doorA);
  pane(OFFICE.x1, doorB, OFFICE.x1, OFFICE.z1);
  b.box(frame, 0.14, 0.15, doorB - doorA, OFFICE.x1, oh - 0.075, (doorA + doorB) / 2);
  // offene Glastür, an die Scheibe geklappt
  b.box(m.glass, 0.03, 2.3, 1.8, OFFICE.x1 - 0.14, 1.2, doorB + 0.95);
  b.box(steel, 0.05, 0.5, 0.05, OFFICE.x1 - 0.2, 1.1, doorB + 1.7);

  // Teppich, Chefschreibtisch mit zwei Bildschirmen
  b.box(matte('#275468'), 5.2, 0.03, 4, -16.6, 0.035, -7);
  b.box(wood, 1.2, 0.08, 2.9, -16.6, 0.78, -7.1);
  b.box(matte('#f1ede4'), 1.0, 0.7, 0.5, -16.6, 0.38, -8.2);
  b.box(matte('#f1ede4'), 1.0, 0.7, 0.5, -16.6, 0.38, -6.0);
  b.box(matte('#e4ddd0'), 0.04, 0.55, 1.8, -16.1, 0.45, -7.1);
  collide(-16.6, -7.1, 1.2, 2.9, 0.85);
  for (const [z, name, a] of [[-7.5, 'chart', 0.18], [-6.6, 'list', -0.18]]) {
    b.at(-16.4, 0, z, -PI / 2 + a, () => {
      b.box(dark, 0.82, 0.48, 0.05, 0, 1.24, 0);
      b.quad(m.screen, art(name), 0.76, 0.42, 0, 1.24, 0.028);
      b.box(dark, 0.06, 0.2, 0.05, 0, 0.92, -0.02);
      b.box(dark, 0.28, 0.02, 0.18, 0, 0.83, 0);
    });
  }
  b.box(dark, 0.2, 0.025, 0.55, -16.9, 0.83, -7.05);
  b.box(matte('#ffffff'), 0.3, 0.03, 0.22, -16.8, 0.835, -8.1);
  b.cyl(matte('#e5484d'), 0.05, 0.11, -16.9, 0.87, -6.2);
  const chair = (x, z, ry, color) =>
    b.at(x, 0, z, ry, () => {
      b.box(matte(color), 0.56, 0.1, 0.54, 0, 0.5, 0);
      b.box(matte(color), 0.54, 0.62, 0.08, 0, 0.92, -0.27);
      b.cyl(steel, 0.035, 0.4, 0, 0.26, 0, { seg: 8 });
      for (let i = 0; i < 5; i++) b.box(dark, 0.05, 0.05, 0.3, Math.sin(i * 1.257) * 0.15, 0.06, Math.cos(i * 1.257) * 0.15, [0, i * 1.257, 0]);
    });
  chair(-17.85, -7.1, PI / 2, '#26323e');
  chair(-15.1, -8.4, -PI / 2, '#2f93ad');
  collide(-17.85, -7.1, 0.6, 0.6, 1.2);
  collide(-15.1, -8.4, 0.6, 0.6, 1.2);
  // Sideboard mit Kaffeemaschine, Aktenregal, Pflanze
  b.box(matte('#f1ede4'), 3, 0.85, 0.5, -17.6, 0.43, -4.62);
  for (const x of [-18.6, -17.6, -16.6]) b.box(steel, 0.3, 0.03, 0.03, x, 0.62, -4.9);
  b.box(dark, 0.36, 0.42, 0.32, -18.6, 1.07, -4.62);
  b.box(glow('#ff8a3c'), 0.05, 0.03, 0.02, -18.5, 1.2, -4.79);
  for (let i = 0; i < 9; i++) b.box(matte(['#e5484d', '#2f93ad', '#f5b90f', '#4b5a68'][i % 4]), 0.09, 0.32, 0.26, -17.7 + i * 0.105, 1.02, -4.62);
  collide(-17.6, -4.62, 3, 0.5, 0.9);
  b.cyl(matte('#d9d3c5'), 0.22, 0.45, -11.6, 0.24, -9.2, { r2: 0.3, seg: 18 });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const tilt = 0.25 + (i % 4) * 0.2;
    b.add(matte(i % 2 ? '#3f9142' : '#57ad4f'), new THREE.ConeGeometry(0.1, 1.1, 5).translate(0, 0.55, 0), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt)).setPosition(-11.6, 0.42, -9.2));
  }
  collide(-11.6, -9.2, 0.55, 0.55, 0.5);
  poster('board', 2.4, 1.2, -19.77, 1.85, -6.6 + 3.2, PI / 2);
  poster('employee', 0.75, 0.75, -13.5, 2.0, -9.74, 0);
  sign('BÜRO [E]', 'DEIN TEAM', 2.2, 0.6, OFFICE.x1 + 0.05, oh + 0.32, (doorA + doorB) / 2, PI / 2, { bg: '#0c2340', fg: '#ffffff', accent: '#38bdf8' });
  // Pendelleuchten
  for (const x of [-17, -14]) {
    b.cyl(dark, 0.012, 3.4, x, 4.7, -7, { seg: 5 });
    b.cyl(matte('#f5b90f'), 0.32, 0.24, x, 2.95, -7, { r2: 0.08, seg: 20 });
    b.cyl(glow('#fff0cf', 1.25), 0.26, 0.02, x, 2.83, -7, { seg: 20 });
  }

  // ----------------------------------------------------------
  // Versandkiste neben dem Tor
  // ----------------------------------------------------------
  const crate = mergeStatic(enableShadows(createCrate()));
  crate.position.set(CRATE.x, 0.02, CRATE.z);
  crate.rotation.y = -PI / 2;
  root.add(crate);
  collide(CRATE.x, CRATE.z - 0.2, 2.35, 2.75, 1.45);
  sign('VERSANDKISTE', 'VERKAUFEN [E]', 3, 0.8, CRATE.x, 2.6, -9.72, 0, { bg: '#14532d', fg: '#ecfccb', accent: '#4ade80' });
  poster('goods', 0.5, 0.5, 9.4, 2.2, -9.76, 0);

  // ----------------------------------------------------------
  // Regale und Paletten
  // ----------------------------------------------------------
  const cardboard = ['#c69c6d', '#b98d5c', '#d8b68a'];
  const carton = (x, y, z, w, h, d, i) => {
    b.box(matte(cardboard[i % 3]), w, h, d, x, y + h / 2, z);
    b.box(matte('#e9d6b4'), 0.07, h + 0.004, d + 0.004, x, y + h / 2, z);
    if (i % 2) b.box(matte('#f8fafc'), 0.18, 0.12, d + 0.006, x + w * 0.24, y + h * 0.4, z);
  };
  const binColors = ['#2f93ad', '#e5484d', '#f5b90f', '#4caf50'];
  const rack = (x, z, len, seed) => {
    for (const px of [-len / 2, 0, len / 2]) {
      for (const pz of [-0.44, 0.44]) b.box(metal('#1f5f9a'), 0.09, 3.7, 0.09, x + px, 1.85, z + pz);
      for (let y = 0.4; y < 3.5; y += 0.8) b.strut(metal('#1f5f9a'), [x + px, y, z - 0.44], [x + px, y + 0.7, z + 0.44], 0.04);
    }
    for (const [lv, y] of [0.18, 1.3, 2.45, 3.55].entries()) {
      for (const pz of [-0.45, 0.45]) b.box(metal('#ef7d22'), len, 0.11, 0.06, x, y, z + pz);
      if (lv === 3) continue;
      b.box(matte('#c3a77f'), len, 0.04, 0.9, x, y + 0.06, z);
      let px = -len / 2 + 0.12;
      for (let k = 0; px < len / 2 - 0.5; k++) {
        const r = ((seed + lv * 5 + k * 3) * 37) % 10;
        const w = 0.46 + (r % 4) * 0.1;
        if (px + w > len / 2 - 0.08) break;
        if (lv === 0 && r < 6) {
          // Sichtlagerkästen mit Schrott
          b.box(matte(binColors[(seed + k) % 4]), w, 0.4, 0.8, x + px + w / 2, y + 0.29, z);
          b.box(metal(['#c86a3a', '#aab4c0', '#d4a13e'][(k + seed) % 3]), w - 0.08, 0.06, 0.7, x + px + w / 2, y + 0.49, z);
        } else if (r !== 3) {
          carton(x + px + w / 2, y + 0.08, z, w, 0.45 + (r % 3) * 0.13, 0.7, k + seed);
          if (r % 5 === 0) carton(x + px + w / 2, y + 0.53 + (r % 3) * 0.13, z, w * 0.75, 0.26, 0.5, k);
        }
        px += w + 0.09;
      }
    }
    collide(x, z, len + 0.1, 1.0);
  };
  rack(-17, 12.9, 4.1, 1);
  rack(-12.4, 12.9, 4.1, 4);
  rack(-7.8, 12.9, 4.1, 7);
  rack(14.7, 12.9, 4.1, 9);

  const pallet = (x, z, fn, top) => {
    for (const dz of [-0.42, -0.14, 0.14, 0.42]) b.box(matte('#b98d5c'), 1.2, 0.03, 0.18, x, 0.15, z + dz);
    for (const dx of [-0.52, 0, 0.52]) b.box(matte('#96703f'), 0.12, 0.12, 1.0, x + dx, 0.08, z);
    fn(0.17);
    collide(x, z, 1.24, 1.06, top);
  };
  const cartons = (x, z, layers, seed) =>
    pallet(x, z, (y) => {
      for (let l = 0; l < layers; l++) for (let i = 0; i < 4; i++) carton(x + (i % 2 ? 0.29 : -0.29), y + l * 0.4, z + (i < 2 ? -0.24 : 0.24), 0.55, 0.39, 0.46, i + l + seed);
    }, 0.17 + layers * 0.4);
  const drum = (x, z, color) => {
    b.cyl(metal(color), 0.29, 0.88, x, 0.45, z, { seg: 20 });
    for (const y of [0.16, 0.45, 0.74, 0.89]) b.cyl(metal(color), 0.305, 0.035, x, y, z, { seg: 20 });
  };
  cartons(17.9, -8.7, 3, 0);
  cartons(19.4, -8.7, 1, 2);
  pallet(20.9, -8.7, (y) => {
    // Metallplatten und Rohre
    for (let i = 0; i < 5; i++) b.box(metal(i % 2 ? '#aab4c0' : '#c7d0d8'), 1.05, 0.04, 0.8, 20.9 + (i % 2) * 0.02, y + 0.03 + i * 0.05, -8.7);
  }, 0.45);
  for (const [x, z, col] of [[23.2, -9.2, '#2563a8'], [23.85, -9.25, '#2563a8'], [23.5, -8.62, '#e0562b']]) drum(x, z, col);
  collide(23.52, -8.95, 1.3, 1.25, 0.92);
  cartons(18.3, 13.0, 2, 1);

  // Gabelstapler
  b.at(14.3, 0, -8.6, 0, () => {
    const o = metal('#f2801e');
    b.box(o, 1.5, 0.5, 1.0, -0.2, 0.55, 0);
    b.box(dark, 0.55, 0.55, 1.0, -0.85, 0.85, 0);
    b.box(o, 0.5, 0.18, 0.96, -0.85, 1.2, 0);
    b.box(dark, 0.5, 0.1, 0.5, -0.2, 0.88, 0);
    b.box(dark, 0.1, 0.5, 0.5, -0.48, 1.1, 0);
    for (const z of [-0.45, 0.45]) {
      b.strut(dark, [0.45, 0.8, z], [0.2, 2.0, z], 0.06);
      b.strut(dark, [-0.95, 1.2, z], [-0.75, 2.0, z], 0.06);
      b.box(dark, 0.1, 2.1, 0.09, 0.72, 1.12, z * 0.6);
      b.box(steel, 1.0, 0.05, 0.13, 1.27, 0.16, z * 0.55);
      for (const [x, r] of [[0.42, 0.28], [-0.75, 0.22]]) {
        b.cyl(matte('#15181c'), r, 0.2, x, r, z * 1.08, { seg: 20, rot: [PI / 2, 0, 0] });
        b.cyl(yellow, r * 0.5, 0.21, x, r, z * 1.08, { seg: 14, rot: [PI / 2, 0, 0] });
      }
    }
    b.box(dark, 1.05, 0.05, 1.0, -0.27, 2.02, 0);
    b.box(steel, 0.06, 0.4, 0.75, 0.8, 0.4, 0);
    b.box(dark, 0.06, 0.06, 0.66, 0.72, 2.14, 0);
    b.strut(steel, [0.4, 0.8, 0], [0.18, 1.12, 0], 0.04);
    b.cyl(dark, 0.17, 0.03, 0.16, 1.14, 0, { seg: 16, rot: [0, 0, 0.6] });
    b.cyl(glow('#ffa51f', 1.5), 0.06, 0.1, -0.5, 2.1, 0, { seg: 10 });
  });
  collide(14.15, -8.6, 2.2, 1.2);
  collide(15.55, -8.6, 0.9, 0.7, 0.2);

  // ----------------------------------------------------------
  // Technik-Theke: kleiner Ausstellungsraum
  // ----------------------------------------------------------
  const sx = SHOP.x;
  b.box(matte('#e8edf0'), 8.2, 1.12, 1.0, sx, 0.56, 13.25);
  b.box(wood, 8.3, 0.07, 1.1, sx, 1.15, 13.24);
  collide(sx, 13.24, 8.3, 1.1);
  b.box(matte('#1f3b49'), 4.4, 0.98, 0.7, sx, 0.49, SHOP.z);
  b.box(wood, 4.6, 0.08, 0.86, sx, 1.02, SHOP.z);
  b.box(glow('#ffb02e', 1.4), 4.4, 0.05, 0.04, sx, 0.86, SHOP.z - 0.36);
  for (let i = 0; i < 7; i++) b.box(matte('#2c5263'), 0.5, 0.6, 0.03, sx - 1.86 + i * 0.62, 0.45, SHOP.z - 0.36);
  collide(sx, SHOP.z + 0.1, 4.6, 1.1);
  // Kasse, Klingel, Prospekte
  b.at(sx - 1.5, 1.06, SHOP.z, PI - 0.25, () => {
    b.box(dark, 0.5, 0.12, 0.4, 0, 0.06, 0);
    b.box(dark, 0.44, 0.32, 0.05, 0, 0.32, -0.05, [-0.25, 0, 0]);
    b.quad(m.screen, art('list'), 0.4, 0.27, 0, 0.325, -0.02, [-0.25, 0, 0]);
  });
  b.cyl(metal('#e0b340'), 0.09, 0.07, sx + 0.3, 1.1, SHOP.z - 0.15, { r2: 0.03, seg: 16 });
  for (let i = 0; i < 4; i++) b.box(matte(binColors[i]), 0.2, 0.02 + i * 0.012, 0.28, sx + 1.2 + (i % 2) * 0.32, 1.07 + i * 0.006, SHOP.z, [0, 0.2 * i, 0]);
  // Lochwand mit Werkzeug und Ersatzteilen
  b.box(matte('#2f93ad'), 6.6, 1.35, 0.05, sx + 0.4, 3.05, 13.74);
  for (let i = 0; i < 21; i++) for (let j = 0; j < 4; j++) b.box(dark, 0.03, 0.03, 0.01, sx - 2.6 + i * 0.3, 2.52 + j * 0.34, 13.708);
  for (let i = 0; i < 7; i++) {
    const x = sx - 2.4 + i * 0.93;
    if (i % 4 === 0) b.add(metal('#d5dde5'), new THREE.TorusGeometry(0.22, 0.06, 8, 12), new THREE.Matrix4().setPosition(x, 3.1, 13.66));
    else if (i % 4 === 1) for (let k = 0; k < 3; k++) b.box(metal(['#e5484d', '#d5dde5', '#f5b90f'][k]), 0.07, 0.65 - k * 0.12, 0.05, x - 0.2 + k * 0.2, 3.1, 13.68);
    else if (i % 4 === 2) for (let k = 0; k < 3; k++) b.add(matte('#ef7d22'), new THREE.TorusGeometry(0.26 - k * 0.055, 0.03, 8, 20), new THREE.Matrix4().setPosition(x, 3.1, 13.68));
    else {
      b.box(metal('#d5dde5'), 0.09, 0.7, 0.05, x, 3.05, 13.68);
      b.add(metal('#d5dde5'), new THREE.TorusGeometry(0.11, 0.045, 6, 10, 4.6), new THREE.Matrix4().makeRotationZ(-0.7).setPosition(x, 3.45, 13.68));
    }
  }
  // Ausstellungsstücke auf beleuchteten Podesten
  const exhibits = ['conveyor', 'extractor', 'drill_rig', 'shipper'].map((id, i) => {
    const x = sx - 3.15 + i * 2.1;
    b.cyl(matte('#ffffff'), 0.72, 0.1, x, 1.23, 13.1, { seg: 32 });
    b.cyl(glow('#ffb02e', 1.4), 0.735, 0.03, x, 1.2, 13.1, { seg: 32 });
    const g = new THREE.Group();
    const model = createMachineModel(id, textures);
    g.add(model);
    model.scale.setScalar(0.42);
    g.position.set(x, 1.28, 13.1);
    root.add(g);
    // Schienenstrahler
    b.cyl(dark, 0.07, 0.22, x, 4.1, 12.7, { seg: 12, rot: [-0.5, 0, 0] });
    b.cyl(glow('#fff0cf', 1.4), 0.06, 0.02, x, 4.0, 12.74, { seg: 12, rot: [-0.5, 0, 0] });
    return { g, model, view: { running: true, speed: 0.8, pose: 0, grip: 0, progress: 0, filter: null, pulse: 0 }, base: { extractor: PI / 2 + 0.2, shipper: 0.6 }[id] ?? PI - 0.65 };
  });
  b.box(dark, 8, 0.06, 0.06, sx, 4.2, 12.68);
  for (const x of [-3.9, 3.9]) b.box(dark, 0.05, 0.05, 1.1, sx + x, 4.2, 13.2);
  sign('TECHNIK-THEKE [E]', 'MASCHINEN · BOHRKOPF · HALLE', 5.4, 1.05, sx, 4.8, 12.6, PI, { bg: '#111827', fg: '#fef9c3', accent: '#f59e0b' });
  poster('belt', 1.5, 1.5, 10.83, 1.95, 10.5, -PI / 2);

  // ----------------------------------------------------------
  // Werkbank mit Drohnen-Hologramm
  // ----------------------------------------------------------
  b.box(wood, 2.9, 0.12, 1.2, BENCH.x, 0.98, BENCH.z);
  b.box(metal('#33546a'), 0.7, 0.86, 1.05, BENCH.x - 1.0, 0.49, BENCH.z);
  for (let i = 0; i < 3; i++) b.box(steel, 0.4, 0.03, 0.03, BENCH.x - 1.0, 0.3 + i * 0.25, BENCH.z - 0.54);
  for (const z of [-0.5, 0.5]) b.box(metal('#33546a'), 0.1, 0.92, 0.1, BENCH.x + 1.35, 0.46, BENCH.z + z);
  b.box(metal('#33546a'), 2, 0.05, 0.9, BENCH.x + 0.3, 0.25, BENCH.z);
  b.box(matte('#24414f'), 2.9, 1.3, 0.05, BENCH.x, 1.72, BENCH.z + 0.6);
  for (let i = 0; i < 9; i++) {
    b.box(metal(i % 3 ? '#d5dde5' : '#e5484d'), 0.06, 0.3 + (i % 4) * 0.08, 0.04, BENCH.x - 1.25 + i * 0.31, 1.95, BENCH.z + 0.55);
    b.box(matte(binColors[i % 4]), 0.25, 0.16, 0.2, BENCH.x - 1.25 + i * 0.31, 1.45, BENCH.z + 0.48);
  }
  b.box(metal('#e5484d'), 0.24, 0.2, 0.3, BENCH.x + 1.15, 1.14, BENCH.z - 0.4);
  b.box(steel, 0.3, 0.06, 0.34, BENCH.x + 1.15, 1.27, BENCH.z - 0.4);
  b.cyl(glow('#38bdf8', 1.1), 0.5, 0.02, BENCH.x, 1.05, BENCH.z - 0.1, { seg: 28 });
  b.cyl(dark, 0.44, 0.03, BENCH.x, 1.05, BENCH.z - 0.1, { seg: 28 });
  collide(BENCH.x, BENCH.z + 0.02, 2.9, 1.22);
  const holoDrone = createDroneModel();
  const rotors = holoDrone.userData.rotors || [];
  // Nur die Rotoren bleiben beweglich, der Rest wird zusammengefasst
  for (const r of rotors) r.removeFromParent();
  mergeStatic(holoDrone);
  for (const r of rotors) holoDrone.add(mergeStatic(r));
  holoDrone.position.set(BENCH.x, 1.65, BENCH.z - 0.1);
  root.add(holoDrone);
  sign('WERKBANK [E]', 'DROHNE BAUEN', 2.8, 0.7, BENCH.x, 2.9, BENCH.z + 0.56, PI, { bg: '#0b182c', fg: '#e0f2fe', accent: '#38bdf8' });

  // ----------------------------------------------------------
  // Linke Wand: Spinde, Erste Hilfe, Feuerlöscher, Poster
  // ----------------------------------------------------------
  const wx = HALL.x0 + 0.24;
  for (let i = 0; i < 6; i++) {
    const z = 6.2 + i * 0.62;
    b.box(metal(i % 3 === 1 ? '#f0a63a' : '#4d9db4'), 0.52, 1.95, 0.6, wx + 0.28, 1.03, z);
    b.box(dark, 0.02, 0.05, 0.04, wx + 0.55, 1.05, z + 0.2);
    for (let k = 0; k < 3; k++) b.box(dark, 0.012, 0.02, 0.3, wx + 0.545, 1.7 + k * 0.06, z);
  }
  b.box(dark, 0.5, 0.08, 3.72, wx + 0.28, 0.04, 7.75);
  collide(wx + 0.28, 7.75, 0.56, 3.72);
  poster('layers', 1.25, 1.25, wx, 1.95, -1.2, PI / 2);
  poster('safety', 1.0, 1.0, wx, 1.95, 0.5, PI / 2);
  poster('hallMap', 1.65, 1.1, wx, 1.95, 2.3, PI / 2);
  poster('fire', 0.4, 0.4, wx, 2.0, 3.8, PI / 2);
  const extinguisher = (x, z) => {
    b.cyl(metal('#d92626'), 0.11, 0.5, x, 0.85, z, { seg: 16 });
    b.add(metal('#d92626'), new THREE.SphereGeometry(0.11, 14, 8), new THREE.Matrix4().setPosition(x, 1.1, z));
    b.box(dark, 0.08, 0.1, 0.14, x, 1.25, z);
    b.strut(dark, [x, 1.22, z + 0.07], [x + 0.03, 0.8, z + 0.16], 0.035, true);
  };
  extinguisher(wx + 0.14, 3.8);
  b.box(matte('#ffffff'), 0.16, 0.42, 0.42, wx + 0.08, 1.55, 11.2);
  b.quad(m.print, art('aid'), 0.36, 0.36, wx + 0.165, 1.55, 11.2, [0, PI / 2, 0]);
  poster('exit', 1.7, 0.85, -2, 5.15, -9.77, 0);

  // ----------------------------------------------------------
  // Große Halle: Drohnen-Landeplatz, Ladestation, Schaltschrank
  // ----------------------------------------------------------
  b.cyl(matte('#1e2f3d'), PAD.r, 0.08, PAD.x, 0.05, PAD.z, { seg: 48 });
  b.cyl(matte('#f5f7f8'), PAD.r * 0.52, 0.01, PAD.x, 0.095, PAD.z, { seg: 40 });
  b.cyl(matte('#1e2f3d'), PAD.r * 0.46, 0.012, PAD.x, 0.095, PAD.z, { seg: 40 });
  for (const x of [-0.45, 0.45]) b.box(matte('#f5f7f8'), 0.2, 0.012, 1.2, PAD.x + x, 0.098, PAD.z);
  b.box(matte('#f5f7f8'), 0.8, 0.012, 0.2, PAD.x, 0.098, PAD.z);
  for (let i = 0; i < 12; i++) b.cyl(glow('#7fe0ff', 1.3), 0.06, 0.05, PAD.x + Math.sin((i / 12) * PI * 2) * (PAD.r - 0.12), 0.1, PAD.z + Math.cos((i / 12) * PI * 2) * (PAD.r - 0.12), { seg: 10 });
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(PAD.r * 0.7, PAD.r * 0.82, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, depthWrite: false })
  );
  padRing.rotation.x = -PI / 2;
  padRing.position.set(PAD.x, 0.105, PAD.z);
  root.add(padRing);
  // Ladestation
  b.box(metal('#33546a'), 3.6, 1.1, 0.45, PAD.x, 0.55, 13.5);
  b.box(wood, 3.7, 0.06, 0.5, PAD.x, 1.13, 13.48);
  for (let i = 0; i < 6; i++) {
    b.box(dark, 0.4, 0.3, 0.3, PAD.x - 1.4 + i * 0.56, 1.31, 13.5);
    b.box(glow(i % 3 === 2 ? '#ffb02e' : '#4ade80', 1.3), 0.24, 0.04, 0.02, PAD.x - 1.4 + i * 0.56, 1.38, 13.34);
  }
  collide(PAD.x, 13.48, 3.7, 0.5, 1.16);
  sign('DROHNEN', 'START UND LANDUNG', 2.8, 0.65, PAD.x, 2.3, 13.7, PI, { bg: '#0b2540', fg: '#e0f2fe', accent: '#38bdf8' });
  const ex = HALL.x1 - 0.24;
  poster('drone', 1.3, 1.3, ex, 2.1, 7.4, -PI / 2);
  b.box(metal('#c4ced6'), 0.4, 1.9, 1.5, ex - 0.18, 0.97, -9.0);
  b.box(dark, 0.01, 1.7, 0.02, ex - 0.385, 0.97, -9.0);
  b.quad(m.print, art('volt'), 0.4, 0.4, ex - 0.39, 1.4, -9.35, [0, -PI / 2, 0]);
  for (let i = 0; i < 3; i++) b.box(glow(['#4ade80', '#4ade80', '#f87171'][i]), 0.02, 0.06, 0.06, ex - 0.385, 1.7, -8.8 + i * 0.14);
  collide(ex - 0.18, -9.0, 0.42, 1.5);
  extinguisher(ex - 0.14, 6.3);
  poster('fire', 0.4, 0.4, ex, 2.0, 6.3, -PI / 2);
  // Plan an der Trennwand, gut sichtbar beim Verkaufen
  poster('hallMap', 2.4, 1.6, HALL.divX - 0.18, 2.1, -7, -PI / 2);
  poster('safety', 1.3, 1.3, HALL.divX + 0.18, 2.1, 11.6, PI / 2);

  // ----------------------------------------------------------
  // Bohr-Terminal (Bildschirm beschreibt warehouse.js)
  // ----------------------------------------------------------
  b.at(TERMINAL.x, 0, TERMINAL.z, PI, () => {
    b.box(dark, 1.3, 0.12, 0.9, 0, 0.06, 0);
    b.box(matte('#f0a21f'), 1.1, 0.85, 0.6, 0, 0.52, -0.05);
    b.box(dark, 1.14, 0.1, 0.72, 0, 1.0, 0.04, [0.3, 0, 0]);
    b.box(glow('#4ade80', 1.3), 0.12, 0.05, 0.12, -0.35, 1.06, 0.1, [0.3, 0, 0]);
    b.box(glow('#ff5252', 1.3), 0.12, 0.05, 0.12, -0.12, 1.06, 0.1, [0.3, 0, 0]);
    b.cyl(dark, 0.02, 0.24, 0.25, 1.13, 0.08, { seg: 8 });
    b.add(matte('#e5484d'), new THREE.SphereGeometry(0.055, 12, 8), new THREE.Matrix4().setPosition(0.25, 1.26, 0.08));
    for (const x of [-0.6, 0.6]) b.box(dark, 0.07, 1.5, 0.07, x, 1.35, -0.3);
    b.box(dark, 1.5, 0.82, 0.1, 0, 1.75, -0.24);
    b.cyl(glow('#ffa51f', 1.6), 0.07, 0.14, 0.6, 2.18, -0.3, { seg: 12 });
  });
  collide(TERMINAL.x, TERMINAL.z, 1.3, 0.9);

  function update(dt, elapsed) {
    holoDrone.rotation.y = elapsed * 0.9;
    holoDrone.position.y = 1.65 + Math.sin(elapsed * 2.2) * 0.06;
    for (const r of rotors) r.rotation.y += dt * 14;
    padRing.material.opacity = 0.55 + Math.sin(elapsed * 2.6) * 0.3;
    for (const [i, e] of exhibits.entries()) {
      // Die Ausstellungsstücke laufen im Vorführbetrieb
      e.g.rotation.y = e.base + Math.sin(elapsed * 0.5 + i) * 0.22;
      const swing = 0.5 - 0.5 * Math.cos(elapsed * 1.3);
      e.view.pose = swing;
      e.view.grip = Math.sin(elapsed * 1.3) > 0 ? 1 : 0;
      e.model.userData.update?.(dt, elapsed, e.view);
    }
  }
  return { update };
}
