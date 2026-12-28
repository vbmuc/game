// ============================================================
// ScrapSort — Warehouse an der Strandstraße, Straße & Büro
// Alles steht in derselben Welt wie der Strand.
// ============================================================

import * as THREE from 'three';
import { BOREHOLE_LAYERS, WORLD_CONFIG } from './data.js';
import { enableShadows } from './models.js';
import { Batch, mergeStatic } from './hall-batch.js';
import { canvasTex, createFloor, createHallMaterials } from './hall-textures.js';
import { HALL, GATE, DOOR, HOLE, TERMINAL, CRATE, BENCH, SHOP, PAD, isBuildLocal } from './hall-layout.js';
import { buildShell } from './hall-building.js';
import { buildProps } from './hall-props.js';
import { buildShaft } from './hall-shaft.js';

export { canvasTex };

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
  // height = Oberkante über dem Boden, wenn man drüberspringen kann
  const collide = (lx, lz, w, d, height = null) => {
    const c = { minX: WH.x + lx - w / 2, maxX: WH.x + lx + w / 2, minZ: WH.z + lz - d / 2, maxZ: WH.z + lz + d / 2 };
    if (height !== null) c.top = WH.y + height;
    colliders.push(c);
    return c;
  };
  const disable = (c) => {
    c.minX = c.maxX = 99999;
  };
  const sign = (text, sub, w, h, x, y, z, ry, opts = {}) => {
    const mesh = createSignMesh(text, sub, w, h, { emissive: 0.55, ...opts });
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    root.add(mesh);
    return mesh;
  };

  const m = createHallMaterials();
  const b = new Batch(root);
  const ctx = { root, b, m, collide, sign, textures, createSignMesh, createCrate };
  const floor = createFloor();
  root.add(floor.mesh);
  const { gateMesh, doorMesh } = buildShell(ctx);
  const props = buildProps(ctx);
  const shaft = buildShaft(ctx);
  b.flush();

  const gateCol = collide(GATE.x, HALL.z0, GATE.w, 0.4);
  const hallCol = collide(HALL.divX, DOOR.z, 0.3, DOOR.w);
  const forSale = sign('ZU VERKAUFEN', `${WORLD_CONFIG.factoryBuyCost.toLocaleString('de-DE')} € · [E]`, 3.6, 1.15, GATE.x, 2.4, HALL.z0 - 0.3, Math.PI, {
    bg: '#7f1d1d', fg: '#ffffff', accent: '#facc15',
  });

  // --- Anzeige am Bohr-Terminal ---
  const display = document.createElement('canvas');
  display.width = 512;
  display.height = 256;
  const dctx = display.getContext('2d');
  const dtex = new THREE.CanvasTexture(display);
  dtex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshBasicMaterial({ map: dtex }));
  scr.position.set(TERMINAL.x, 1.75, TERMINAL.z + 0.18);
  scr.rotation.y = Math.PI;
  root.add(scr);
  sign('BOHRER [E]', 'TIEFER BOHREN', 1.5, 0.45, TERMINAL.x, 2.45, TERMINAL.z + 0.24, Math.PI, { bg: '#1c1917', fg: '#fef08a', accent: '#f59e0b' });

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
    shaft.setState(borehole, layer);
  }

  let gateT = 0;
  let hallT = 0;
  let paintedHall = false;
  function update(dt, elapsed, owned, bigHall, drillAnim) {
    gateT += ((owned ? 1 : 0) - gateT) * Math.min(1, dt * 2.5);
    gateMesh.scale.y = 1 - gateT * 0.95;
    forSale.visible = !owned;
    if (owned) disable(gateCol);
    hallT += ((bigHall ? 1 : 0) - hallT) * Math.min(1, dt * 2.5);
    doorMesh.scale.y = 1 - hallT * 0.95;
    if (bigHall) disable(hallCol);
    // Bauraster der Großen Halle erst zeigen, wenn dort gebaut werden darf
    if (!!bigHall !== paintedHall) {
      paintedHall = !!bigHall;
      floor.paint(paintedHall);
    }
    shaft.update(dt, elapsed, drillAnim);
    props.update(dt, elapsed);
  }

  return {
    floorY: WH.y,
    boreholePos: P(HOLE.x, HOLE.z),
    boreholeRadius: HOLE.r,
    drillTerminalPos: P(TERMINAL.x, TERMINAL.z),
    shippingPos: P(CRATE.x, CRATE.z),
    workbenchPos: P(BENCH.x, BENCH.z - 0.8),
    shopCounterPos: P(SHOP.x, SHOP.z - 1.2),
    officeDeskPos: P(-15, -7),
    gatePos: P(GATE.x, HALL.z0 - 1.5),
    dronePadPos: P(PAD.x, PAD.z),
    droneExit: P(GATE.x, -16),
    contains: (x, z) => x > WH.x + HALL.x0 && x < WH.x + HALL.x1 && z > WH.z + HALL.z0 && z < WH.z + HALL.z1,
    // Passt genau zu den hell markierten Feldern auf dem Boden
    isBuildableCell: (gx, gz, bigHallUnlocked) => isBuildLocal(gx - WH.x, gz - WH.z, bigHallUnlocked),
    updateDrillDisplay,
    update,
  };
}

// ------------------------------------------------------------
// Strandstraße mit Laternen und fahrenden Autos
// ------------------------------------------------------------
export function buildRoad(scene) {
  const y = WH.y;
  const still = new THREE.Group(); // unbewegte Teile, werden zusammengefasst
  const asphalt = std(0x3a4049, 0.85, 0.1);
  const white = std(0xf1f5f9, 0.7);
  const road = addBox(still, 320, 0.08, ROAD.width, asphalt, 0, y - 0.01, ROAD.z);
  road.receiveShadow = true;
  for (let x = -150; x < 150; x += 6) addBox(still, 3, 0.02, 0.18, white, x, y + 0.04, ROAD.z);
  for (const s of [-1, 1]) {
    addBox(still, 320, 0.02, 0.16, white, 0, y + 0.04, ROAD.z + s * (ROAD.width / 2 - 0.3));
    addBox(still, 320, 0.14, 1.8, std(0xd6cbb4, 0.9), 0, y - 0.01, ROAD.z + s * (ROAD.width / 2 + 0.9)).receiveShadow = true;
  }
  for (let z = -3; z <= 3; z += 1) addBox(still, 4, 0.02, 0.55, white, -6, y + 0.045, ROAD.z + z);

  const pole = std(0x1f5566, 0.45, 0.6);
  const bulb = std(0xfff3d1, 0.4, 0, { emissive: 0xffdc8a, emissiveIntensity: 1.2 });
  for (let x = -66; x <= 66; x += 22) {
    addCyl(still, 0.09, 4.4, pole, x, y + 2.2, ROAD.z + 5.4, 8);
    addBox(still, 0.14, 0.12, 1.2, pole, x, y + 4.4, ROAD.z + 4.9);
    addBox(still, 0.4, 0.16, 0.5, bulb, x, y + 4.3, ROAD.z + 4.35);
  }
  scene.add(mergeStatic(still));

  const cars = [0xef4444, 0x0ea5e9, 0xfacc15, 0x22c55e].map((color, i) => {
    const car = new THREE.Group();
    const paint = std(color, 0.25, 0.5);
    addBox(car, 3.6, 0.7, 1.8, paint, 0, 0.75, 0);
    addBox(car, 1.8, 0.62, 1.65, std(0x1e293b, 0.15, 0.6), -0.2, 1.4, 0);
    addBox(car, 1.5, 0.12, 1.7, paint, -0.25, 1.77, 0);
    for (const x of [-1.15, 1.15]) {
      for (const z of [-0.9, 0.9]) addCyl(car, 0.38, 0.28, std(0x0b0f17, 0.8), x, 0.42, z, 16).rotation.x = Math.PI / 2;
    }
    enableShadows(mergeStatic(car));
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
