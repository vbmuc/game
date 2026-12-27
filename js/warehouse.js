// ============================================================
// ScrapSort — Warehouse an der Strandstraße, Straße & Büro
// Alles steht in derselben Welt wie der Strand.
// ============================================================

import * as THREE from 'three';
import { BOREHOLE_LAYERS } from './data.js';
import { enableShadows, createDroneModel } from './models.js';

// Lage in der Welt (gerade Zahlen, damit das Bauraster passt)
export const WH = { x: -4, z: 52, y: 2.6 };
export const ROAD = { z: 32, width: 8 };

// Bereiche, in denen keine Natur (Palmen, Gras, Felsen) stehen darf
export function isBuiltArea(x, z) {
  if (Math.abs(z - ROAD.z) < 6.5) return true; // Straße + Gehweg
  if (x > -28 && x < 28 && z > 26 && z < 70) return true; // Warehouse-Grundstück
  if (x > -19 && x < -6 && z > 8 && z < 19) return true; // Strand-Büro & Helfer-Kiste
  return false;
}

export function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

const std = (color, roughness = 0.6, metalness = 0.1, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export function addBox(parent, w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function addCyl(parent, r, h, mat, x, y, z, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ------------------------------------------------------------
// Versandkiste: Holzlatten, Stahlecken, offener Deckel, Inhalt
// ------------------------------------------------------------
export function createCrate() {
  const g = new THREE.Group();
  const plankTex = canvasTex(256, 256, (ctx, w, h) => {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = ['#c08a4e', '#b07b42', '#c8935a', '#a9743d', '#bd864a'][i];
      ctx.fillRect(0, (i * h) / 5, w, h / 5);
      ctx.fillStyle = 'rgba(60,30,10,0.55)';
      ctx.fillRect(0, (i * h) / 5, w, 4);
      for (let k = 0; k < 14; k++) {
        ctx.fillStyle = 'rgba(90,50,20,0.25)';
        ctx.fillRect((k * 53 + i * 31) % w, (i * h) / 5 + 8 + ((k * 7) % 34), 26, 2);
      }
    }
  });
  const stencil = canvasTex(256, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(25,20,15,0.88)';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VERSAND', w / 2, 56);
    ctx.font = 'bold 26px monospace';
    ctx.fillText('▲ OBEN ▲  №07', w / 2, 100);
  });
  const wood = std(0xffffff, 0.75, 0.02, { map: plankTex });
  const trim = std(0x6b4423, 0.8);
  const iron = std(0x94a3b8, 0.3, 0.9);
  const pallet = std(0x8a6236, 0.9);

  for (const z of [-0.85, 0, 0.85]) addBox(g, 2.3, 0.1, 0.34, pallet, 0, 0.19, z);
  for (const x of [-1.0, 0, 1.0]) addBox(g, 0.24, 0.14, 2.04, pallet, x, 0.07, 0);

  // Wände (oben offen)
  addBox(g, 2.0, 1.15, 0.1, wood, 0, 0.82, -0.92);
  addBox(g, 2.0, 1.15, 0.1, wood, 0, 0.82, 0.92);
  addBox(g, 0.1, 1.15, 1.76, wood, -0.95, 0.82, 0);
  addBox(g, 0.1, 1.15, 1.76, wood, 0.95, 0.82, 0);
  addBox(g, 1.82, 0.08, 1.76, trim, 0, 0.3, 0);

  // Rahmenleisten, Kreuzstreben und Stahlecken
  for (const x of [-0.97, 0.97]) {
    for (const z of [-0.94, 0.94]) {
      addBox(g, 0.14, 1.2, 0.14, trim, x, 0.84, z);
      addBox(g, 0.18, 0.18, 0.18, iron, x, 1.4, z);
      addBox(g, 0.18, 0.18, 0.18, iron, x, 0.32, z);
    }
  }
  for (const z of [-0.98, 0.98]) {
    addBox(g, 2.0, 0.1, 0.04, trim, 0, 1.36, z);
    const brace = addBox(g, 2.1, 0.09, 0.03, trim, 0, 0.82, z);
    brace.rotation.z = 0.48;
  }
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.65),
    new THREE.MeshStandardMaterial({ map: stencil, transparent: true, roughness: 0.8 })
  );
  label.position.set(1.01, 0.8, 0);
  label.rotation.y = Math.PI / 2;
  g.add(label);

  // Deckel lehnt an der Seite
  const lid = addBox(g, 0.09, 1.7, 1.9, wood, -1.3, 0.92, 0);
  lid.rotation.z = -0.3;

  // Stroh und Ware
  const straw = std(0xe9c46a, 0.95);
  for (let i = 0; i < 70; i++) {
    const s = addBox(g, 0.34, 0.02, 0.025, straw, Math.sin(i * 2.3) * 0.68, 1.0 + (i % 7) * 0.02, Math.cos(i * 3.7) * 0.66);
    s.rotation.set(Math.sin(i) * 0.4, i * 1.7, Math.cos(i) * 0.3);
  }
  const copper = std(0xc86a3a, 0.28, 0.9);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.09, 12, 24), copper);
  coil.position.set(0.3, 1.2, 0.2);
  coil.rotation.x = 1.2;
  g.add(coil);
  addBox(g, 0.55, 0.12, 0.22, std(0xcbd5e1, 0.25, 0.9), -0.3, 1.2, -0.25).rotation.y = 0.6;
  addCyl(g, 0.14, 0.34, std(0xd4a13e, 0.25, 0.9), -0.35, 1.24, 0.35).rotation.z = 1.1;
  return g;
}

// ------------------------------------------------------------
export function buildWarehouse(scene, textures, colliders, createSignMesh) {
  const root = new THREE.Group();
  root.position.set(WH.x, WH.y, WH.z);
  scene.add(root);

  const P = (lx, lz) => ({ x: WH.x + lx, z: WH.z + lz });
  const collide = (lx, lz, w, d) => {
    const c = { minX: WH.x + lx - w / 2, maxX: WH.x + lx + w / 2, minZ: WH.z + lz - d / 2, maxZ: WH.z + lz + d / 2 };
    colliders.push(c);
    return c;
  };
  const disable = (c) => {
    c.minX = c.maxX = 99999;
  };
  const sign = (text, sub, w, h, x, y, z, ry, opts = {}) => {
    const m = createSignMesh(text, sub, w, h, { emissive: 0.55, ...opts });
    m.position.set(x, y, z);
    m.rotation.y = ry;
    root.add(m);
    return m;
  };

  // --- Materialien ---
  const corrugated = (base, dark) =>
    canvasTex(128, 128, (ctx, w, h) => {
      for (let x = 0; x < w; x += 16) {
        const gr = ctx.createLinearGradient(x, 0, x + 16, 0);
        gr.addColorStop(0, dark);
        gr.addColorStop(0.5, base);
        gr.addColorStop(1, dark);
        ctx.fillStyle = gr;
        ctx.fillRect(x, 0, 16, h);
      }
    }, 6, 1);
  const wallMat = std(0xffffff, 0.55, 0.3, { map: corrugated('#e8eef2', '#aebbc6') });
  const trimMat = std(0x0e6f8e, 0.45, 0.4);
  const steel = std(0x5b6778, 0.4, 0.75);
  const floorTex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#9aa1a8';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect((i * 97) % w, (i * 223) % h, 3, 3);
    }
    ctx.strokeStyle = 'rgba(40,48,56,0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, w, h);
  }, 0.25, 0.25);
  const floorMat = std(0xffffff, 0.62, 0.1, { map: floorTex });
  const yellow = std(0xfacc15, 0.6);

  // --- Boden mit echtem Loch für den Bohrschacht ---
  const hole = { x: -1, z: 4, r: 2.5 };
  const shape = new THREE.Shape();
  shape.moveTo(-20, -14);
  shape.lineTo(26, -14);
  shape.lineTo(26, 10);
  shape.lineTo(-20, 10);
  shape.closePath();
  const path = new THREE.Path();
  path.absarc(hole.x, -hole.z, hole.r, 0, Math.PI * 2, true);
  shape.holes.push(path);
  const floorGeo = new THREE.ShapeGeometry(shape, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  root.add(floor);

  // Vorplatz bis zur Straße und gelbe Fahrspuren
  addBox(root, 46, 0.06, 6.2, std(0x6b7280, 0.85), 3, -0.02, -13.1).receiveShadow = true;
  for (const x of [-7.2, 3.2]) addBox(root, 0.16, 0.02, 12, yellow, x, 0.045, -4);

  // --- Außenwände ---
  const H = 6;
  const wall = (x, z, w, d, h = H, y = h / 2, solid = true) => {
    const m = addBox(root, w, h, d, wallMat, x, y, z);
    m.castShadow = m.receiveShadow = true;
    addBox(root, w + 0.08, 0.5, d + 0.08, trimMat, x, y - h / 2 + 0.25, z);
    if (solid) collide(x, z, w, d);
    return m;
  };
  wall(3, 14, 46.4, 0.4);
  wall(-20, 2, 0.4, 24);
  wall(26, 2, 0.4, 24);
  wall(-13.5, -10, 13, 0.4); // vorne links
  wall(14.5, -10, 23, 0.4); // vorne rechts
  addBox(root, 10, 1.6, 0.4, wallMat, -2, 5.2, -10); // Sturz über dem Tor

  // Fensterband
  const glass = std(0xbfe9ff, 0.08, 0.3, { transparent: true, opacity: 0.6, emissive: 0x3b82a6, emissiveIntensity: 0.5 });
  for (const x of [-17, -12, 8, 13, 18, 23]) addBox(root, 3, 1.3, 0.46, glass, x, 4.2, -10);
  for (const x of [-15, -8, -1, 6, 13, 20]) addBox(root, 3.4, 1.3, 0.46, glass, x, 4.4, 14);

  // Dachträger (offenes Glasdach, damit es drinnen hell bleibt)
  for (let x = -20; x <= 26; x += 5.75) {
    addBox(root, 0.28, 0.45, 24, steel, x, H + 0.15, 2).castShadow = true;
  }
  for (const z of [-10, -2, 6, 14]) addBox(root, 46.4, 0.3, 0.28, steel, 3, H + 0.4, z);
  addBox(root, 46.8, 0.5, 0.6, trimMat, 3, H + 0.2, -10);
  addBox(root, 46.8, 0.5, 0.6, trimMat, 3, H + 0.2, 14);

  // Hängelampen
  const lampGlow = std(0xfff3d1, 0.4, 0.1, { emissive: 0xffd58a, emissiveIntensity: 1.6 });
  for (const [x, z] of [[-13, 4], [-6, -3], [4, -3], [4, 9], [18, -3], [18, 8]]) {
    addCyl(root, 0.02, 1.0, steel, x, H - 0.4, z, 6);
    addCyl(root, 0.42, 0.14, steel, x, H - 0.95, z, 20);
    addCyl(root, 0.3, 0.06, lampGlow, x, H - 1.04, z, 20);
  }
  for (const [x, z] of [[-8, 2], [6, 2], [18, 2]]) {
    const light = new THREE.PointLight(0xffdfb0, 26, 20, 1.5);
    light.position.set(x, 4.6, z);
    root.add(light);
  }

  sign('SCRAP-WAREHOUSE', 'HANDEL · BOHRUNG · LOGISTIK', 9.4, 1.6, -2, 6.9, -10.35, Math.PI, {
    bg: '#0b3a4a', fg: '#ffffff', accent: '#facc15',
  });

  // --- Haupttor (bleibt zu, bis das Warehouse gekauft ist) ---
  const gateMat = std(0xffffff, 0.45, 0.55, { map: canvasTex(64, 256, (ctx, w, h) => {
    for (let y = 0; y < h; y += 24) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, y, w, 24);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(0, y + 20, w, 4);
    }
  }) });
  const gate = addBox(root, 10, 4.4, 0.24, gateMat, -2, 2.2, -10);
  gate.castShadow = true;
  const gateCol = collide(-2, -10, 10, 0.5);
  const forSale = sign('ZU VERKAUFEN', '2.500 € · [E]', 3.6, 1.15, -2, 2.4, -10.3, Math.PI, {
    bg: '#7f1d1d', fg: '#ffffff', accent: '#facc15',
  });

  // --- Trennwand & Rolltor zur Großen Halle ---
  const divider = (z, d) => {
    addBox(root, 0.3, H, d, wallMat, 10, H / 2, z).castShadow = true;
    collide(10, z, 0.3, d);
  };
  divider(-6, 8);
  divider(10, 8);
  addBox(root, 0.3, 1.4, 8, trimMat, 10, 5.3, 2);
  const hazardTex = canvasTex(128, 128, (ctx) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#1f2937';
    for (let i = -128; i < 256; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 24, 0);
      ctx.lineTo(i - 104, 128);
      ctx.lineTo(i - 128, 128);
      ctx.fill();
    }
  }, 3, 2);
  const hallDoor = addBox(root, 0.26, 4.6, 8, std(0xffffff, 0.55, 0.2, { map: hazardTex }), 10, 2.3, 2);
  const hallCol = collide(10, 2, 0.4, 8);
  sign('GROSSE HALLE', '4.000 € AN DER TECHNIK-THEKE', 3.8, 0.95, 9.8, 5.3, 2, -Math.PI / 2, {
    bg: '#111827', fg: '#fef08a', accent: '#ef4444',
  });

  // --- Großes Büro (vorne links, verglast) ---
  const officeGlass = std(0xdbeafe, 0.05, 0.2, { transparent: true, opacity: 0.22 });
  const oWall = (x, z, w, d) => {
    addBox(root, w, 2.6, d, officeGlass, x, 1.7, z);
    addBox(root, w + 0.04, 0.4, d + 0.04, trimMat, x, 0.2, z);
    addBox(root, w + 0.04, 0.12, d + 0.04, trimMat, x, 3.05, z);
    collide(x, z, w, d);
  };
  oWall(-15.5, -2, 9, 0.12);
  oWall(-11, -8.6, 0.12, 2.8);
  oWall(-11, -3.1, 0.12, 2.2);
  addBox(root, 8.8, 0.04, 7.8, std(0x1e5f74, 0.95), -15.5, 0.05, -6);
  const desk = std(0xc99a62, 0.55);
  const dark = std(0x1f2937, 0.5, 0.4);
  addBox(root, 3, 0.12, 1.3, desk, -16, 1.0, -6);
  for (const x of [-17.35, -14.65]) addBox(root, 0.12, 0.95, 1.1, desk, x, 0.5, -6);
  collide(-16, -6, 3, 1.3);
  addBox(root, 0.95, 0.6, 0.07, dark, -16, 1.5, -5.7);
  const screen = std(0x7dd3fc, 0.3, 0.1, { emissive: 0x38bdf8, emissiveIntensity: 0.9 });
  addBox(root, 0.85, 0.5, 0.02, screen, -16, 1.5, -5.75);
  addBox(root, 0.12, 0.2, 0.12, dark, -16, 1.14, -5.7);
  addBox(root, 0.7, 0.04, 0.24, dark, -16, 1.08, -6.3);
  addBox(root, 0.8, 0.12, 0.8, dark, -16, 0.6, -4.8);
  addBox(root, 0.8, 1.0, 0.12, dark, -16, 1.15, -4.4);
  addCyl(root, 0.09, 0.18, std(0xef4444, 0.4), -14.9, 1.16, -6.2);
  addCyl(root, 0.28, 0.45, std(0xb45309, 0.8), -19, 0.25, -3);
  const leaves = std(0x2f9e44, 0.8);
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), leaves);
    leaf.position.set(-19 + Math.sin(i * 2.1) * 0.2, 0.85, -3 + Math.cos(i * 2.1) * 0.2);
    leaf.rotation.set(Math.cos(i * 2.1) * 0.6, 0, -Math.sin(i * 2.1) * 0.6);
    root.add(leaf);
  }
  const boardTex = canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('TEAM-PLAN', 24, 48);
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    [[30, 220], [130, 180], [220, 196], [330, 120], [470, 72]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), std(0xffffff, 0.4, 0, { map: boardTex }));
  board.position.set(-19.75, 2.2, -6);
  board.rotation.y = Math.PI / 2;
  root.add(board);
  sign('BÜRO [E]', 'DEIN TEAM', 2.4, 0.66, -10.9, 3.55, -6, Math.PI / 2, { bg: '#0c2340', fg: '#ffffff', accent: '#38bdf8' });

  // --- Versandkiste ---
  const crate = createCrate();
  crate.position.set(-17, 0, 4);
  crate.scale.setScalar(1.15);
  enableShadows(crate);
  root.add(crate);
  collide(-17.2, 4, 3.0, 2.5);
  addBox(root, 3.6, 0.02, 3.2, yellow, -17, 0.035, 4);
  addBox(root, 3.3, 0.02, 2.9, floorMat, -17, 0.042, 4);
  sign('VERSANDKISTE', 'VERKAUFEN [E]', 3, 0.8, -19.7, 3, 4, Math.PI / 2, { bg: '#14532d', fg: '#ecfccb', accent: '#4ade80' });

  // --- Regale mit Kartons ---
  const cardboard = [std(0xc69c6d, 0.9), std(0xb58a5a, 0.9), std(0xd6b185, 0.9)];
  for (const rx of [-16, -10.5, -5, 0.5]) {
    for (const px of [-2.1, 2.1]) addBox(root, 0.12, 3.6, 1.1, trimMat, rx + px, 1.8, 13);
    for (const [i, y] of [0.5, 1.75, 3.0].entries()) {
      addBox(root, 4.4, 0.1, 1.2, yellow, rx, y, 13);
      for (let k = 0; k < 4; k++) {
        if ((i + k + Math.round(rx)) % 4 === 0) continue;
        const s = 0.6 + ((k * 7 + i * 3) % 4) * 0.08;
        addBox(root, s, s, 0.8, cardboard[(k + i) % 3], rx - 1.55 + k * 1.02, y + s / 2 + 0.05, 13).castShadow = true;
      }
    }
    collide(rx, 13, 4.4, 1.3);
  }

  // --- Technik-Theke (Maschinen & Ausbau) ---
  addBox(root, 4.6, 1.15, 1.1, dark, 6.5, 0.6, 10).castShadow = true;
  addBox(root, 4.8, 0.1, 1.3, std(0xe2e8f0, 0.3, 0.3), 6.5, 1.22, 10);
  addBox(root, 4.6, 0.09, 0.08, std(0xf59e0b, 0.4, 0.2, { emissive: 0xf59e0b, emissiveIntensity: 1.6 }), 6.5, 1.0, 9.43);
  for (const x of [4.3, 8.7]) addCyl(root, 0.07, 3, steel, x, 1.5, 10.4);
  collide(6.5, 10, 4.8, 1.3);
  sign('TECHNIK-THEKE [E]', 'MASCHINEN · BOHRKOPF · HALLE', 4.6, 0.95, 6.5, 3.2, 10.4, Math.PI, {
    bg: '#111827', fg: '#fef9c3', accent: '#f59e0b',
  });

  // --- Werkbank mit Drohnen-Hologramm ---
  addBox(root, 1.7, 0.14, 2.8, std(0x475569, 0.4, 0.55), 7.8, 1.02, -4);
  for (const x of [7.1, 8.5]) for (const z of [-5.2, -2.8]) addBox(root, 0.14, 1, 0.14, steel, x, 0.5, z);
  const holoDrone = createDroneModel();
  holoDrone.position.set(7.8, 1.55, -4);
  root.add(holoDrone);
  collide(7.8, -4, 1.8, 3);
  sign('WERKBANK [E]', 'DROHNE BAUEN', 2.6, 0.65, 9.7, 2.8, -4, -Math.PI / 2, { bg: '#0b182c', fg: '#e0f2fe', accent: '#38bdf8' });

  // --- Drohnen-Landeplatz ---
  addCyl(root, 3.1, 0.08, std(0x1e293b, 0.55, 0.45), 18, 0.05, 2, 40);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(2.35, 2.7, 40),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(18, 0.11, 2);
  root.add(padRing);

  // ----------------------------------------------------------
  // BOHRSCHACHT — man sieht, wie es nach unten geht
  // ----------------------------------------------------------
  const PER_M = 0.27; // sichtbare Tiefe pro Bohrmeter
  const yOf = (depthM) => -1.6 - depthM * PER_M;
  const shaftRoot = new THREE.Group();
  shaftRoot.position.set(hole.x, 0, hole.z);
  root.add(shaftRoot);

  const maxDepth = BOREHOLE_LAYERS[BOREHOLE_LAYERS.length - 1].depthTo;
  BOREHOLE_LAYERS.forEach((layer, i) => {
    const top = i === 0 ? 0.02 : yOf(layer.depthFrom);
    const bottom = i === BOREHOLE_LAYERS.length - 1 ? yOf(maxDepth) - 1.5 : yOf(layer.depthTo);
    const rockTex = canvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = layer.color;
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 240; k++) {
        ctx.fillStyle = k % 2 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse((k * 89) % w, (k * 151) % h, 3 + (k % 11), 2 + (k % 6), k, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 4, Math.max(1, (top - bottom) / 3.5));
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(hole.r, hole.r, top - bottom, 40, 1, true),
      std(0xffffff, 0.95, 0, { map: rockTex, emissive: 0xffffff, emissiveMap: rockTex, emissiveIntensity: 0.28, side: THREE.BackSide })
    );
    seg.position.y = (top + bottom) / 2;
    shaftRoot.add(seg);

    // Tiefenschild an der Rückwand des Schachts
    const label = createSignMesh(`${layer.depthFrom} m`, layer.name, 1.7, 0.55, {
      bg: '#0f172a', fg: '#ffffff', accent: '#facc15', emissive: 1.0,
    });
    label.position.set(0, (i === 0 ? -0.3 : yOf(layer.depthFrom)) - 0.45, hole.r - 0.1);
    label.rotation.y = Math.PI;
    shaftRoot.add(label);
  });

  const bandMat = std(0x64748b, 0.4, 0.8);
  const shaftLamp = std(0xfff1b8, 0.4, 0, { emissive: 0xffc94d, emissiveIntensity: 2.4 });
  for (let y = -2.6; y > yOf(maxDepth); y -= 2.6) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(hole.r - 0.06, 0.06, 6, 48), bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    shaftRoot.add(band);
    for (const a of [0.7, 2.45, 3.85, 5.6]) {
      addBox(shaftRoot, 0.14, 0.14, 0.14, shaftLamp, Math.cos(a) * (hole.r - 0.14), y, Math.sin(a) * (hole.r - 0.14));
    }
  }
  // Leiter
  const ladderH = -yOf(maxDepth) + 1;
  for (const x of [1.55, 2.05]) addBox(shaftRoot, 0.06, ladderH, 0.06, yellow, x, -ladderH / 2 + 1, 1.45 - (x - 1.55) * 0.55);
  for (let y = 0.7; y > yOf(maxDepth); y -= 0.45) {
    addBox(shaftRoot, 0.62, 0.05, 0.05, yellow, 1.8, y, 1.31).rotation.y = 0.5;
  }

  const bottomMat = std(new THREE.Color(BOREHOLE_LAYERS[0].color), 0.95);
  const bottom = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(hole.r, 40), bottomMat);
  disc.rotation.x = -Math.PI / 2;
  bottom.add(disc);
  for (let i = 0; i < 40; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + (i % 5) * 0.035, 0), bottomMat);
    const r = 0.5 + ((i * 37) % 19) / 10;
    rock.position.set(Math.cos(i * 2.4) * r, 0.05, Math.sin(i * 2.4) * r);
    rock.rotation.set(i, i * 2, i * 3);
    bottom.add(rock);
  }
  const scrapMats = [std(0xc86a3a, 0.28, 0.9), std(0x9aa4b2, 0.45, 0.85), std(0xd4a13e, 0.25, 0.9), std(0x16a34a, 0.4, 0.5)];
  const pieces = [];
  for (let i = 0; i < 24; i++) {
    const piece = new THREE.Mesh(i % 2 ? new THREE.BoxGeometry(0.4, 0.22, 0.5) : new THREE.TorusGeometry(0.2, 0.08, 8, 14), scrapMats[i % 4]);
    const r = 0.4 + ((i * 13) % 16) / 10;
    piece.position.set(Math.cos(i * 1.9) * r, 0.2 + (i % 3) * 0.08, Math.sin(i * 1.9) * r);
    piece.rotation.set(i, i * 1.3, i * 0.7);
    bottom.add(piece);
    pieces.push(piece);
  }
  const bottomLight = new THREE.PointLight(0xffb347, 22, 11, 1.3);
  bottomLight.position.set(0, 2.2, 0);
  bottom.add(bottomLight);
  shaftRoot.add(bottom);

  // Bohrturm, Gestänge und Bohrkopf
  for (const x of [-3.1, 3.1]) {
    for (const z of [-0.6, 0.6]) addBox(shaftRoot, 0.22, 5.2, 0.22, trimMat, x, 2.6, z).castShadow = true;
    collide(hole.x + x, hole.z, 0.35, 1.5);
  }
  addBox(shaftRoot, 6.5, 0.45, 1.5, trimMat, 0, 5.3, 0).castShadow = true;
  addBox(shaftRoot, 1.2, 0.8, 1.1, yellow, 0, 4.75, 0);
  const rodMat = std(0xaab4c2, 0.3, 0.85);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 14), rodMat);
  shaftRoot.add(rod);
  const head = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.34 - i * 0.02, 0.06, 8, 22), rodMat);
    f.rotation.x = Math.PI / 2 + 0.22;
    f.position.y = 0.45 + i * 0.26;
    head.add(f);
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 8), std(0xf59e0b, 0.2, 0.9));
  tip.rotation.x = Math.PI;
  tip.position.y = 0.1;
  head.add(tip);
  shaftRoot.add(head);

  // Kragen und Geländer
  const collar = new THREE.Mesh(new THREE.TorusGeometry(hole.r + 0.08, 0.12, 10, 56), std(0xffffff, 0.55, 0.2, { map: hazardTex }));
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.08;
  shaftRoot.add(collar);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(hole.r + 0.24, 0.035, 8, 56), yellow);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 0.95;
  shaftRoot.add(rail);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addCyl(shaftRoot, 0.03, 0.95, yellow, Math.cos(a) * (hole.r + 0.24), 0.48, Math.sin(a) * (hole.r + 0.24), 6);
  }
  collide(hole.x, hole.z, 4.6, 4.6);

  let targetY = yOf(0);
  let currentY = targetY;

  // --- Bohr-Terminal ---
  const term = { x: -6.6, z: 2.5 };
  addBox(root, 0.95, 1.3, 0.75, dark, term.x, 0.65, term.z).castShadow = true;
  const display = document.createElement('canvas');
  display.width = 512;
  display.height = 256;
  const dctx = display.getContext('2d');
  const dtex = new THREE.CanvasTexture(display);
  dtex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshBasicMaterial({ map: dtex }));
  scr.position.set(term.x, 1.68, term.z - 0.1);
  scr.rotation.set(0.25, Math.PI, 0, 'YXZ');
  root.add(scr);
  sign('BOHRER [E]', 'TIEFER BOHREN', 1.5, 0.45, term.x, 2.35, term.z, Math.PI, { bg: '#1c1917', fg: '#fef08a', accent: '#f59e0b' });
  collide(term.x, term.z, 1.1, 0.95);

  function updateDrillDisplay(borehole) {
    const layer = BOREHOLE_LAYERS[borehole.layerIndex] || BOREHOLE_LAYERS[0];
    const rem = borehole.layerRemaining[borehole.layerIndex] || 0;
    dctx.fillStyle = '#07111e';
    dctx.fillRect(0, 0, 512, 256);
    dctx.strokeStyle = '#f59e0b';
    dctx.lineWidth = 8;
    dctx.strokeRect(4, 4, 504, 248);
    dctx.fillStyle = '#facc15';
    dctx.font = 'bold 40px monospace';
    dctx.fillText(`TIEFE ${borehole.depth.toFixed(1)} m  T${borehole.drillTier}`, 24, 62);
    dctx.fillStyle = '#38bdf8';
    dctx.font = 'bold 30px sans-serif';
    dctx.fillText(layer.name.toUpperCase(), 24, 116);
    dctx.fillStyle = rem > 0 ? '#4ade80' : '#f87171';
    dctx.font = 'bold 30px monospace';
    dctx.fillText(`VORRAT: ${rem}`, 24, 168);
    dctx.fillStyle = '#f8fafc';
    dctx.fillText(`LOSE: ${borehole.exposedScrap} Teile`, 24, 216);
    dtex.needsUpdate = true;

    targetY = yOf(borehole.depth);
    bottomMat.color.set(layer.color);
    pieces.forEach((p, i) => {
      p.visible = i < borehole.exposedScrap;
    });
  }

  // --- Bauraster ---
  const terminalPos = P(term.x, term.z);
  const boreholePos = P(hole.x, hole.z);
  function isBuildableCell(gx, gz, bigHallUnlocked) {
    const lx = gx - WH.x;
    const lz = gz - WH.z;
    const inMain = lx >= -18 && lx <= 8 && lz >= -8 && lz <= 11;
    const inHall = bigHallUnlocked && lx >= 12 && lx <= 24 && lz >= -8 && lz <= 12;
    if (!inMain && !inHall) return false;
    if (lx <= -10 && lz <= -1) return false; // Büro
    if (Math.hypot(lx - hole.x, lz - hole.z) < 3.2) return false;
    if (Math.hypot(lx - term.x, lz - term.z) < 1.4) return false;
    if (Math.hypot(lx + 17, lz - 4) < 2.6) return false; // Kiste
    if (lx >= 6 && lz >= -6 && lz <= -2) return false; // Werkbank
    if (lx >= 3 && lx <= 9 && lz >= 9) return false; // Theke
    if (lx >= -6 && lx <= 2 && lz <= -8) return false; // Einfahrt
    return true;
  }

  let gateT = 0;
  let hallT = 0;
  function update(dt, elapsed, owned, bigHall, drillAnim) {
    gateT += ((owned ? 1 : 0) - gateT) * Math.min(1, dt * 2.5);
    gate.position.y = 2.2 + gateT * 3.9;
    gate.scale.y = 1 - gateT * 0.85;
    forSale.visible = !owned;
    if (owned) disable(gateCol);
    hallT += ((bigHall ? 1 : 0) - hallT) * Math.min(1, dt * 2.5);
    hallDoor.position.y = 2.3 + hallT * 4.3;
    hallDoor.scale.y = 1 - hallT * 0.85;
    if (bigHall) disable(hallCol);

    currentY += (targetY - currentY) * Math.min(1, dt * 1.4);
    const sinking = Math.abs(targetY - currentY) > 0.03;
    bottom.position.y = currentY;
    const busy = drillAnim > 0.05;
    const headY = currentY + (busy || sinking ? 0.12 + Math.sin(elapsed * 24) * 0.05 : 1.1);
    head.position.y = headY;
    head.rotation.y += dt * (busy || sinking ? 12 : 0.5);
    rod.position.y = (headY + 2.0 + 4.6) / 2;
    rod.scale.y = Math.max(0.1, 4.6 - (headY + 2.0));

    holoDrone.rotation.y = elapsed * 0.9;
    holoDrone.position.y = 1.55 + Math.sin(elapsed * 2.2) * 0.08;
    for (const r of holoDrone.userData.rotors || []) r.rotation.y += dt * 14;
    padRing.material.opacity = 0.55 + Math.sin(elapsed * 2.6) * 0.3;
  }

  return {
    floorY: WH.y,
    boreholePos,
    boreholeRadius: hole.r,
    drillTerminalPos: terminalPos,
    shippingPos: P(-17, 4),
    workbenchPos: P(7.8, -4),
    shopCounterPos: P(6.5, 8.8),
    officeDeskPos: P(-16, -7.2),
    gatePos: P(-2, -11.5),
    dronePadPos: P(18, 2),
    droneExit: P(-2, -16),
    contains: (x, z) => x > WH.x - 20 && x < WH.x + 26 && z > WH.z - 10 && z < WH.z + 14,
    isBuildableCell,
    updateDrillDisplay,
    update,
  };
}

// ------------------------------------------------------------
// Strandstraße mit Laternen und fahrenden Autos
// ------------------------------------------------------------
export function buildRoad(scene) {
  const y = WH.y;
  const asphalt = std(0x3a4049, 0.85, 0.1);
  const white = std(0xf1f5f9, 0.7);
  const road = addBox(scene, 320, 0.08, ROAD.width, asphalt, 0, y - 0.01, ROAD.z);
  road.receiveShadow = true;
  for (let x = -150; x < 150; x += 6) addBox(scene, 3, 0.02, 0.18, white, x, y + 0.04, ROAD.z);
  for (const s of [-1, 1]) {
    addBox(scene, 320, 0.02, 0.16, white, 0, y + 0.04, ROAD.z + s * (ROAD.width / 2 - 0.3));
    addBox(scene, 320, 0.14, 1.8, std(0xd6cbb4, 0.9), 0, y - 0.01, ROAD.z + s * (ROAD.width / 2 + 0.9)).receiveShadow = true;
  }
  for (let z = -3; z <= 3; z += 1) addBox(scene, 4, 0.02, 0.55, white, -6, y + 0.045, ROAD.z + z);

  const pole = std(0x1f5566, 0.45, 0.6);
  const bulb = std(0xfff3d1, 0.4, 0, { emissive: 0xffdc8a, emissiveIntensity: 1.2 });
  for (let x = -66; x <= 66; x += 22) {
    addCyl(scene, 0.09, 4.4, pole, x, y + 2.2, ROAD.z + 5.4, 8);
    addBox(scene, 0.14, 0.12, 1.2, pole, x, y + 4.4, ROAD.z + 4.9);
    addBox(scene, 0.4, 0.16, 0.5, bulb, x, y + 4.3, ROAD.z + 4.35);
  }

  const cars = [0xef4444, 0x0ea5e9, 0xfacc15, 0x22c55e].map((color, i) => {
    const car = new THREE.Group();
    const paint = std(color, 0.25, 0.5);
    addBox(car, 3.6, 0.7, 1.8, paint, 0, 0.75, 0);
    addBox(car, 1.8, 0.62, 1.65, std(0x1e293b, 0.15, 0.6), -0.2, 1.4, 0);
    addBox(car, 1.5, 0.12, 1.7, paint, -0.25, 1.77, 0);
    for (const x of [-1.15, 1.15]) {
      for (const z of [-0.9, 0.9]) addCyl(car, 0.38, 0.28, std(0x0b0f17, 0.8), x, 0.42, z, 16).rotation.x = Math.PI / 2;
    }
    enableShadows(car);
    const dir = i % 2 ? -1 : 1;
    car.rotation.y = dir > 0 ? 0 : Math.PI;
    car.position.set(-120 + i * 62, y, ROAD.z + dir * 1.9);
    scene.add(car);
    return { car, dir, speed: 9 + i * 1.3 };
  });

  return (dt) => {
    for (const c of cars) {
      c.car.position.x += c.dir * c.speed * dt;
      if (c.car.position.x > 140) c.car.position.x = -140;
      if (c.car.position.x < -140) c.car.position.x = 140;
    }
  };
}
