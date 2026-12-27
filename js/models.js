// ============================================================
// ScrapSort: 3D-Modelle und Texturen
// ============================================================

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ITEMS } from './data.js';

// ------------------------------------------------------------
// Prozedurale Texturen (werden beim Start auf Canvas gemalt)
// ------------------------------------------------------------

const TEX_SIZE = 256;

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = TEX_SIZE;
  c.height = TEX_SIZE;
  return c;
}

function speckle(ctx, count, colors, minR, maxR) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.beginPath();
    ctx.arc(Math.random() * TEX_SIZE, Math.random() * TEX_SIZE, minR + Math.random() * (maxR - minR), 0, Math.PI * 2);
    ctx.fill();
  }
}

// Normal-Map aus der Helligkeit des Bildes berechnen
function normalFromCanvas(source, strength) {
  const src = source.getContext('2d').getImageData(0, 0, TEX_SIZE, TEX_SIZE).data;
  const out = makeCanvas();
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(TEX_SIZE, TEX_SIZE);
  const height = (x, y) => {
    const i = (((y + TEX_SIZE) % TEX_SIZE) * TEX_SIZE + ((x + TEX_SIZE) % TEX_SIZE)) * 4;
    return (src[i] + src[i + 1] + src[i + 2]) / 765;
  };
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const dx = (height(x - 1, y) - height(x + 1, y)) * strength;
      const dy = (height(x, y + 1) - height(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * TEX_SIZE + x) * 4;
      img.data[i] = (dx / len) * 127 + 128;
      img.data[i + 1] = (dy / len) * 127 + 128;
      img.data[i + 2] = (1 / len) * 127 + 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

function toTexture(canvas, isColor) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function pbrSet(base, paint, roughness, bump) {
  const color = makeCanvas();
  const ctx = color.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  paint(ctx);

  const rough = makeCanvas();
  const rctx = rough.getContext('2d');
  const g = Math.round(roughness * 255);
  rctx.fillStyle = `rgb(${g},${g},${g})`;
  rctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  speckle(rctx, 500, ['rgba(255,255,255,0.12)', 'rgba(0,0,0,0.12)'], 1, 5);

  return {
    map: toTexture(color, true),
    normalMap: toTexture(normalFromCanvas(color, bump), false),
    roughnessMap: toTexture(rough, false),
  };
}

export function createPBRTextures() {
  return {
    sand: pbrSet('#dcc394', (ctx) => {
      speckle(ctx, 4200, ['#cfb37f', '#e8d2a6', '#d6bb8a', '#f1e0bb'], 0.5, 1.8);
      ctx.strokeStyle = 'rgba(150,115,70,0.18)';
      ctx.lineWidth = 3;
      for (let y = 8; y < TEX_SIZE; y += 32) {
        ctx.beginPath();
        for (let x = 0; x <= TEX_SIZE; x += 8) ctx.lineTo(x, y + Math.sin((x / TEX_SIZE) * Math.PI * 4) * 5);
        ctx.stroke();
      }
    }, 0.95, 2.2),

    wood: pbrSet('#8a5a34', (ctx) => {
      for (let x = 0; x < TEX_SIZE; x += 64) {
        ctx.fillStyle = ['#94623a', '#83532f', '#8d5c36', '#9a6a40'][x / 64];
        ctx.fillRect(x, 0, 64, TEX_SIZE);
        ctx.fillStyle = '#3f2716';
        ctx.fillRect(x, 0, 3, TEX_SIZE);
        for (let i = 0; i < 16; i++) {
          ctx.strokeStyle = 'rgba(60,35,18,0.35)';
          ctx.lineWidth = 0.5 + Math.random() * 1.5;
          const gx = x + 6 + Math.random() * 52;
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.bezierCurveTo(gx + 5, 80, gx - 5, 170, gx, TEX_SIZE);
          ctx.stroke();
        }
      }
    }, 0.75, 2.5),

    rock: pbrSet('#77736d', (ctx) => {
      speckle(ctx, 260, ['#65615c', '#8a867f', '#595651', '#9b968e'], 4, 18);
      speckle(ctx, 1600, ['#4b4844', '#aaa59c'], 0.5, 1.6);
    }, 0.9, 3.5),

    asphalt: pbrSet('#565b63', (ctx) => {
      speckle(ctx, 3800, ['#454a52', '#6a7079', '#3c4047', '#7b818a'], 0.5, 2);
    }, 0.7, 2),

    concrete: pbrSet('#a5a8a9', (ctx) => {
      speckle(ctx, 180, ['rgba(80,85,90,0.12)', 'rgba(230,230,225,0.14)'], 6, 30);
      speckle(ctx, 1400, ['#8d9092', '#babdbd'], 0.4, 1.4);
      ctx.fillStyle = '#6f7375';
      ctx.fillRect(0, 0, TEX_SIZE, 3);
      ctx.fillRect(0, 0, 3, TEX_SIZE);
    }, 0.82, 1.5),

    brick: pbrSet('#b9aea0', (ctx) => {
      const colors = ['#9c4f38', '#a85a40', '#8e4633', '#b06346', '#944c39'];
      for (let row = 0; row < 8; row++) {
        const shift = row % 2 ? 32 : 0;
        for (let x = -64; x < TEX_SIZE; x += 64) {
          ctx.fillStyle = colors[(row * 3 + Math.floor((x + 64) / 64)) % colors.length];
          ctx.fillRect(x + shift + 2, row * 32 + 2, 60, 28);
        }
      }
      speckle(ctx, 1200, ['rgba(0,0,0,0.18)', 'rgba(255,225,200,0.14)'], 0.5, 1.8);
    }, 0.9, 4),

    rustMetal: pbrSet('#9aa0a6', (ctx) => {
      speckle(ctx, 90, ['rgba(150,80,40,0.35)', 'rgba(120,60,30,0.25)'], 4, 22);
      speckle(ctx, 700, ['rgba(120,62,30,0.5)', 'rgba(215,220,225,0.35)'], 0.5, 2.5);
      for (let x = 20; x < TEX_SIZE; x += 72) {
        for (let y = 20; y < TEX_SIZE; y += 72) {
          ctx.fillStyle = '#c9ced3';
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }, 0.5, 2),

    hazard: pbrSet('#f2b705', (ctx) => {
      ctx.fillStyle = '#1d1f23';
      for (let x = -TEX_SIZE; x < TEX_SIZE * 2; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 32, 0);
        ctx.lineTo(x + 32 - TEX_SIZE, TEX_SIZE);
        ctx.lineTo(x - TEX_SIZE, TEX_SIZE);
        ctx.fill();
      }
      speckle(ctx, 600, ['rgba(0,0,0,0.2)', 'rgba(255,255,255,0.12)'], 0.5, 2);
    }, 0.55, 1),
  };
}

export function clonePBR(set, repeatX = 1, repeatY = 1) {
  const out = {};
  for (const key of ['map', 'normalMap', 'roughnessMap']) {
    const t = set[key].clone();
    t.repeat.set(repeatX, repeatY);
    t.needsUpdate = true;
    out[key] = t;
  }
  return out;
}

export function enableShadows(object) {
  object.traverse((o) => {
    if (o.isMesh && !(o.material && o.material.transparent)) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return object;
}

// ------------------------------------------------------------
// Hilfsfunktionen für Formen und Materialien
// ------------------------------------------------------------

const matCache = new Map();
let itemEnv = null;

export function setItemEnvMap(texture) {
  itemEnv = texture;
}

function mat(color, metalness = 0.5, roughness = 0.45, extra = {}) {
  const key = JSON.stringify([color, metalness, roughness, extra]);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, metalness, roughness, envMap: itemEnv, envMapIntensity: 1.1, ...extra }));
  }
  return matCache.get(key);
}

function glow(color, intensity = 1.6) {
  return mat(color, 0.2, 0.35, { emissive: color, emissiveIntensity: intensity });
}

function add(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

// Abgerundete Kanten fangen Licht ein und wirken hochwertiger
const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.18);
const cyl = (rt, rb, h, seg = 24) => new THREE.CylinderGeometry(rt, rb, h, seg);
const torus = (r, tube, seg = 32) => new THREE.TorusGeometry(r, tube, 12, seg);
const sphere = (r, seg = 20) => new THREE.SphereGeometry(r, seg, seg);

function gear(parent, material, radius, thickness, teeth) {
  add(parent, cyl(radius, radius, thickness), material);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    add(parent, box(radius * 0.28, thickness * 0.9, radius * 0.22), material,
      Math.cos(a) * radius, 0, Math.sin(a) * radius, 0, -a, 0);
  }
  add(parent, torus(radius * 0.45, radius * 0.08), material, 0, thickness / 2, 0, Math.PI / 2);
  add(parent, cyl(radius * 0.18, radius * 0.18, thickness * 1.3), mat('#20252c', 0.7, 0.4));
}

// Unregelmäßiger Gesteinsbrocken (immer gleich geformt)
function rockGeometry(radius, seed) {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const n = Math.sin(x * 61 + seed) * Math.sin(y * 47 + seed * 2) * Math.sin(z * 53 + seed * 3);
    const f = 1 + n * 0.38;
    p.setXYZ(i, x * f, y * f * 0.72, z * f);
  }
  geo.computeVertexNormals();
  return geo;
}

// Erzbrocken: dunkles Gestein mit glänzenden Metallkristallen
function ore(g, metal, stone, seed) {
  add(g, rockGeometry(0.15, seed), mat(stone, 0.15, 0.85, { flatShading: true }));
  const crystal = new THREE.OctahedronGeometry(0.05, 0);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + seed;
    const h = 1 - (i / 11) * 1.3;
    const r = Math.sqrt(Math.max(0, 1 - h * h));
    const c = add(g, crystal, metal, Math.cos(a) * r * 0.14, h * 0.105, Math.sin(a) * r * 0.14, a, a * 1.7, 0);
    const s = 0.65 + ((i * 7 + seed) % 5) * 0.17;
    c.scale.set(s * 0.8, s * 1.35, s * 0.8);
  }
}

// Metalldetektor: Armstütze, Griff, Bedienteil, Gestänge und Suchspule
function detector(g, pro) {
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.2 });
  g.userData.ledMat = ledMat;
  const black = mat('#16181d', 0.4, 0.55);
  const rubber = mat('#0c0d10', 0.0, 0.95);
  const accent = mat(pro ? '#f59e0b' : '#38bdf8', 0.5, 0.3);
  const tube = mat(pro ? '#2a2e35' : '#c3ccd8', 0.9, 0.22);
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  const pipe = (points, radius, material, segments = 40) =>
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 10, false), material);

  // S-förmiges Gestänge
  pipe([point(0, 0.02, 0.3), point(0, 0.03, 0.14), point(0, 0.12, 0.04), point(0, 0.11, -0.07), point(0, -0.01, -0.22), point(0, -0.16, -0.46)], 0.014, tube);
  for (const [y, z] of [[-0.035, -0.26], [-0.09, -0.35]]) add(g, cyl(0.022, 0.022, 0.035, 14), accent, 0, y, z, -1.0);
  // Schaumstoffgriff
  pipe([point(0, 0.075, 0.09), point(0, 0.12, 0.04), point(0, 0.12, -0.02)], 0.027, rubber);
  // Armstütze mit Gurt
  add(g, new THREE.CylinderGeometry(0.062, 0.062, 0.09, 24, 1, true, -1.35, 2.7),
    mat('#1d2027', 0.35, 0.6, { side: THREE.DoubleSide }), 0, 0.07, 0.29, Math.PI / 2, 0, 0);
  add(g, box(0.075, 0.018, 0.11), rubber, 0, 0.025, 0.29);
  add(g, torus(0.063, 0.007), accent, 0, 0.065, 0.29);
  // Bedienteil mit Display und Tasten
  add(g, box(0.12, 0.085, 0.1), black, 0, 0.16, -0.075, 0.35);
  add(g, box(0.128, 0.014, 0.106), accent, 0, 0.118, -0.06, 0.35);
  add(g, box(0.085, 0.05, 0.008), mat('#8fd4c0', 0.1, 0.2, { emissive: '#1f7a68', emissiveIntensity: 0.9 }), 0, 0.175, -0.022, 0.35);
  for (let i = 0; i < 5; i++) add(g, box(0.008, 0.008 + i * 0.006, 0.004), black, -0.024 + i * 0.012, 0.165 + i * 0.003, -0.016, 0.35);
  for (const x of [-0.035, 0, 0.035]) add(g, cyl(0.011, 0.011, 0.012, 12), accent, x, 0.133, -0.018, Math.PI / 2 + 0.35);
  add(g, sphere(0.012, 12), ledMat, 0.04, 0.215, -0.08);
  // Spiralkabel zur Spule
  const wire = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const a = t * Math.PI * 16;
    wire.push(point(Math.cos(a) * 0.022, 0.1 - t * 0.26 + Math.sin(a) * 0.022, -0.09 - t * 0.36));
  }
  pipe(wire, 0.0045, rubber, 220);
  // Suchspule
  const coil = new THREE.Group();
  coil.position.set(0, -0.19, -0.52);
  const size = pro ? 1.2 : 1;
  coil.scale.set(size, 1, size * 1.18);
  add(coil, torus(0.125, 0.02, 48), black, 0, 0, 0, Math.PI / 2);
  add(coil, torus(0.125, 0.007, 48), accent, 0, 0.017, 0, Math.PI / 2);
  add(coil, torus(0.062, 0.012, 32), black, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) add(coil, box(0.25, 0.014, 0.018), black, 0, 0, 0, 0, (i / 3) * Math.PI + 0.25, 0);
  add(coil, cyl(0.038, 0.038, 0.022), accent, 0, 0.008, 0);
  for (const x of [-0.026, 0.026]) add(coil, box(0.012, 0.055, 0.035), black, x, 0.035, 0.03);
  g.add(coil);
}

// ------------------------------------------------------------
// Gegenstände
// ------------------------------------------------------------

const itemCache = new Map();

export function createItemModel(id, textures) {
  if (id.startsWith('detector') || ITEMS[id]?.placeable) return buildItemModel(id, textures);
  if (!itemCache.has(id)) itemCache.set(id, buildItemModel(id, textures));
  return itemCache.get(id).clone(true);
}

function buildItemModel(id, textures) {
  const def = ITEMS[id] || {};
  if (def.placeable) {
    const small = new THREE.Group();
    const machine = createMachineModel(id, textures);
    machine.scale.setScalar(0.2);
    small.add(machine);
    return small;
  }

  const g = new THREE.Group();
  const main = mat(def.color || '#9ca3af', def.metalness ?? 0.6, def.roughness ?? 0.4);
  const dark = mat('#1f242b', 0.6, 0.45);
  const steel = mat('#cbd5e1', 0.9, 0.25);

  switch (id) {
    case 'detector_basic':
    case 'detector_pro':
      detector(g, id === 'detector_pro');
      break;
    case 'shiny_relic':
      add(g, new THREE.OctahedronGeometry(0.15, 0), main, 0, 0.03, 0);
      add(g, torus(0.21, 0.022), main, 0, 0.03, 0, Math.PI / 2.4);
      add(g, torus(0.17, 0.014), steel, 0, 0.03, 0, 0, Math.PI / 2);
      add(g, sphere(0.045), glow('#fde047', 1.4), 0, 0.2, 0);
      break;
    case 'old_coin':
      add(g, cyl(0.17, 0.17, 0.035, 36), main);
      add(g, torus(0.145, 0.014), main, 0, 0.02, 0, Math.PI / 2);
      add(g, cyl(0.07, 0.07, 0.05, 6), mat('#b45309', 0.9, 0.35));
      break;
    case 'brass_compass':
      add(g, cyl(0.18, 0.18, 0.08, 36), main);
      add(g, cyl(0.15, 0.15, 0.012, 36), mat('#f5f0dc', 0.1, 0.5), 0, 0.045, 0);
      add(g, box(0.022, 0.012, 0.22), mat('#dc2626', 0.5, 0.4), 0, 0.058, 0, 0, 0.6, 0);
      add(g, torus(0.05, 0.012), main, 0, 0, -0.22, Math.PI / 2);
      add(g, torus(0.16, 0.015), main, 0, 0.055, 0, Math.PI / 2);
      break;
    case 'silver_watch':
      gear(g, main, 0.14, 0.04, 16);
      add(g, torus(0.05, 0.012), steel, 0, 0, -0.21, Math.PI / 2);
      break;
    case 'gold_turbo':
      add(g, cyl(0.07, 0.09, 0.14), main);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        add(g, box(0.14, 0.09, 0.016), main, Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12, 0.6, -a, 0);
      }
      add(g, torus(0.2, 0.016), main, 0, 0, 0, Math.PI / 2);
      break;
    case 'pearl':
      add(g, new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#fbcfe8', 0.2, 0.35), 0, 0.06, 0);
      add(g, sphere(0.085), mat('#fdf4ff', 0.6, 0.08), 0, 0.05, 0);
      break;
    case 'anchor_old':
      add(g, cyl(0.028, 0.028, 0.36, 10), main, 0, 0.03, 0);
      add(g, box(0.2, 0.04, 0.04), main, 0, 0.13, 0);
      add(g, torus(0.055, 0.018), main, 0, 0.26, 0);
      add(g, new THREE.TorusGeometry(0.16, 0.032, 8, 20, Math.PI), main, 0, 0.0, 0, 0, 0, Math.PI);
      break;
    case 'treasure_chest': {
      const wood = mat('#7c3f12', 0.15, 0.7);
      const gold = mat('#fbbf24', 0.95, 0.22);
      add(g, box(0.38, 0.18, 0.26), wood, 0, 0, 0);
      add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.38, 16, 1, false, 0, Math.PI), wood, 0, 0.09, 0, 0, 0, Math.PI / 2);
      for (const x of [-0.14, 0.14]) add(g, box(0.045, 0.2, 0.275), gold, x, 0.005, 0);
      add(g, box(0.07, 0.07, 0.02), gold, 0, 0.07, 0.14);
      break;
    }
    case 'eisen':
      ore(g, mat('#a7adb8', 0.95, 0.35), '#5a3a2c', 1);
      add(g, torus(0.055, 0.018, 6), mat('#8b5a3c', 0.8, 0.6), 0.14, -0.06, 0.09, 1.2);
      break;
    case 'alu':
      ore(g, mat('#eef4fb', 0.95, 0.18), '#7d8288', 2);
      break;
    case 'kupfer':
      ore(g, mat('#e8833f', 1.0, 0.2, { emissive: '#4a1d05', emissiveIntensity: 0.6 }), '#3f4a45', 3);
      for (let i = 0; i < 4; i++) add(g, torus(0.05, 0.009), mat('#d9743a', 0.95, 0.25), 0.15, -0.07 + i * 0.018, 0.08, Math.PI / 2);
      break;
    case 'messing':
      ore(g, mat('#f2c14e', 1.0, 0.22, { emissive: '#3d2a00', emissiveIntensity: 0.6 }), '#4b4034', 4);
      break;
    case 'titan_gear':
      ore(g, mat('#b9c8e6', 1.0, 0.12, { emissive: '#1e2a55', emissiveIntensity: 0.8 }), '#2b2f3a', 5);
      {
        const top = new THREE.Group();
        gear(top, main, 0.09, 0.035, 12);
        top.position.y = 0.15;
        g.add(top);
      }
      break;
    case 'gold_cpu':
      add(g, box(0.3, 0.035, 0.3), mat('#166534', 0.4, 0.5));
      add(g, box(0.18, 0.035, 0.18), main, 0, 0.03, 0);
      add(g, box(0.09, 0.012, 0.09), dark, 0, 0.052, 0);
      for (let i = -3; i <= 3; i++) {
        for (const s of [-1, 1]) {
          add(g, box(0.018, 0.012, 0.06), main, i * 0.038, 0, s * 0.17);
          add(g, box(0.06, 0.012, 0.018), main, s * 0.17, 0, i * 0.038);
        }
      }
      break;
    case 'ruby_lens':
      add(g, new THREE.IcosahedronGeometry(0.11, 1),
        mat('#f43f5e', 0.3, 0.05, { emissive: '#9f1239', emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }));
      add(g, torus(0.15, 0.028), steel);
      add(g, box(0.05, 0.1, 0.05), dark, 0, -0.19, 0);
      break;
    case 'platine':
      add(g, box(0.36, 0.025, 0.26), main);
      add(g, box(0.1, 0.04, 0.1), dark, -0.06, 0.03, 0);
      for (let i = 0; i < 4; i++) {
        add(g, cyl(0.022, 0.022, 0.06, 12), mat('#1d4ed8', 0.5, 0.3), 0.06 + (i % 2) * 0.06, 0.04, -0.07 + Math.floor(i / 2) * 0.09);
        add(g, box(0.16, 0.005, 0.01), mat('#eab308', 0.9, 0.3), -0.04, 0.016, -0.09 + i * 0.06);
      }
      add(g, sphere(0.015, 8), glow('#4ade80'), -0.15, 0.03, 0.09);
      break;
    case 'elektromotor':
      add(g, cyl(0.13, 0.13, 0.16), main);
      add(g, cyl(0.135, 0.135, 0.025), steel, 0, 0.09, 0);
      add(g, cyl(0.135, 0.135, 0.025), steel, 0, -0.09, 0);
      add(g, torus(0.132, 0.012), mat('#c86a3a', 0.9, 0.3), 0, 0, 0, Math.PI / 2);
      add(g, cyl(0.02, 0.02, 0.14, 12), steel, 0, 0.17, 0);
      break;
    case 'akkuzelle':
      for (const x of [-0.08, 0.08]) {
        add(g, cyl(0.075, 0.075, 0.28), main, x, 0, 0);
        add(g, cyl(0.03, 0.03, 0.03, 12), steel, x, 0.155, 0);
      }
      add(g, box(0.32, 0.07, 0.16), dark);
      add(g, box(0.08, 0.02, 0.01), glow('#22d3ee'), 0, 0, 0.085);
      break;
    case 'alu_rahmen':
      for (const a of [Math.PI / 4, -Math.PI / 4]) add(g, box(0.48, 0.03, 0.045), main, 0, 0, 0, 0, a, 0);
      add(g, box(0.15, 0.045, 0.15), dark);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(g, torus(0.04, 0.012), main, x * 0.17, 0, z * 0.17, Math.PI / 2);
      break;
    default:
      add(g, new THREE.DodecahedronGeometry(0.16, 0), main);
  }

  return enableShadows(g);
}

// ------------------------------------------------------------
// Fabrik-Maschinen (Raster 2 x 2 m, Vorderseite zeigt nach +z)
// ------------------------------------------------------------

function beltTexture() {
  const c = makeCanvas();
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#23272e';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  ctx.strokeStyle = '#e5b80b';
  ctx.lineWidth = 12;
  for (let y = 0; y <= TEX_SIZE; y += 128) {
    ctx.beginPath();
    ctx.moveTo(78, y + 20);
    ctx.lineTo(128, y + 64);
    ctx.lineTo(178, y + 20);
    ctx.stroke();
  }
  const t = toTexture(c, true);
  t.repeat.set(1, 2);
  return t;
}

function addBelt(g) {
  const frame = mat('#475569', 0.8, 0.35);
  const beltTex = beltTexture();
  g.userData.beltTex = beltTex;
  g.userData.rollers = [];
  add(g, box(1.36, 0.12, 2.0), frame, 0, 0.36, 0);
  const top = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.7, metalness: 0.15 });
  add(g, new THREE.PlaneGeometry(1.2, 2.0), top, 0, 0.425, 0, -Math.PI / 2, 0, Math.PI);
  for (const x of [-0.68, 0.68]) {
    add(g, box(0.09, 0.16, 2.0), mat('#94a3b8', 0.9, 0.25), x, 0.47, 0);
    for (const z of [-0.8, 0.8]) add(g, box(0.1, 0.34, 0.1), frame, x * 0.95, 0.17, z);
  }
  for (const z of [-0.93, 0.93]) {
    const roller = new THREE.Group();
    roller.position.set(0, 0.36, z);
    add(roller, cyl(0.075, 0.075, 1.44, 16), mat('#cbd5e1', 0.9, 0.2), 0, 0, 0, 0, 0, Math.PI / 2);
    add(roller, box(1.46, 0.03, 0.16), frame);
    g.add(roller);
    g.userData.rollers.push(roller);
  }
}

function addBase(g, color) {
  add(g, box(1.8, 0.14, 1.8), mat('#2b3038', 0.75, 0.4), 0, 0.07, 0);
  add(g, box(1.5, 0.05, 1.5), mat(color, 0.55, 0.38), 0, 0.165, 0);
  for (const x of [-0.78, 0.78]) {
    for (const z of [-0.78, 0.78]) add(g, cyl(0.06, 0.06, 0.05, 8), mat('#cbd5e1', 0.9, 0.25), x, 0.165, z);
  }
}

export function createMachineModel(id, textures) {
  const g = new THREE.Group();
  const color = (ITEMS[id] && ITEMS[id].color) || '#64748b';
  const paint = mat(color, 0.55, 0.35);
  const dark = mat('#1f242b', 0.7, 0.4);
  const steel = mat('#cbd5e1', 0.9, 0.25);

  if (id === 'conveyor') {
    addBelt(g);
  } else if (id === 'drill_rig') {
    addBase(g, color);
    for (const x of [-0.6, 0.6]) {
      for (const z of [-0.6, 0.6]) add(g, cyl(0.06, 0.06, 1.9, 12), steel, x, 1.1, z);
    }
    add(g, box(1.45, 0.2, 1.45), paint, 0, 2.1, 0);
    add(g, cyl(0.34, 0.34, 0.42), dark, 0, 1.78, 0);
    add(g, sphere(0.1), glow('#f97316'), 0, 2.32, 0);
    const auger = new THREE.Group();
    auger.position.set(0, 0.75, 0);
    add(auger, cyl(0.09, 0.09, 1.4, 16), steel, 0, 0.3, 0);
    for (let i = 0; i < 5; i++) add(auger, torus(0.2 - i * 0.02, 0.035), paint, 0, 0.5 - i * 0.2, 0, Math.PI / 2 + 0.22);
    add(auger, new THREE.ConeGeometry(0.16, 0.3, 16), steel, 0, -0.5, 0, Math.PI);
    g.add(auger);
    g.userData.auger = auger;
  } else if (id === 'extractor') {
    addBase(g, color);
    add(g, cyl(0.42, 0.52, 0.34), dark, 0, 0.36, 0);
    const turret = new THREE.Group();
    turret.position.set(0, 0.55, 0);
    add(turret, cyl(0.34, 0.34, 0.18), paint);
    const arm1 = new THREE.Group();
    arm1.position.set(0, 0.08, 0);
    arm1.rotation.x = 0.25;
    add(arm1, box(0.18, 0.9, 0.18), paint, 0, 0.45, 0);
    add(arm1, cyl(0.14, 0.14, 0.3), dark, 0, 0.9, 0, 0, 0, Math.PI / 2);
    const arm2 = new THREE.Group();
    arm2.position.set(0, 0.9, 0);
    arm2.rotation.x = -0.3;
    add(arm2, box(0.14, 0.14, 0.85), paint, 0, 0, -0.42);
    add(arm2, cyl(0.1, 0.1, 0.2), dark, 0, 0, -0.85);
    for (const x of [-0.11, 0.11]) add(arm2, box(0.05, 0.3, 0.07), steel, x, -0.22, -0.85, 0, 0, x * 1.8);
    arm1.add(arm2);
    turret.add(arm1);
    g.add(turret);
    Object.assign(g.userData, { turret, arm1, arm2 });
    add(g, box(0.7, 0.08, 0.4), steel, 0, 0.42, 0.72);
  } else if (id === 'magnet_sorter' || id === 'optical_sorter') {
    addBelt(g);
    for (const x of [-0.82, 0.82]) add(g, box(0.14, 1.35, 0.3), paint, x, 0.68, 0);
    add(g, box(1.8, 0.26, 0.5), paint, 0, 1.46, 0);
    add(g, sphere(0.08), glow(color), 0, 1.66, 0);
    if (id === 'magnet_sorter') {
      add(g, cyl(0.34, 0.34, 0.24), dark, 0, 1.2, 0);
      for (let i = 0; i < 3; i++) add(g, torus(0.35, 0.03), mat('#c86a3a', 0.9, 0.3), 0, 1.12 + i * 0.08, 0, Math.PI / 2);
    } else {
      add(g, box(0.5, 0.2, 0.36), dark, 0, 1.24, 0);
      add(g, cyl(0.08, 0.08, 0.1), steel, 0, 1.1, 0);
      const laserMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
      g.userData.laser = add(g, new THREE.PlaneGeometry(1.2, 0.66), laserMat, 0, 0.76, 0);
    }
  } else if (id === 'shipper') {
    addBelt(g);
    for (const x of [-0.82, 0.82]) add(g, box(0.16, 1.2, 1.1), paint, x, 0.62, 0.3);
    add(g, box(1.8, 0.45, 1.1), paint, 0, 1.4, 0.3);
    add(g, box(1.5, 0.95, 0.1), dark, 0, 0.92, 0.84);
    add(g, box(0.9, 0.2, 0.04), glow('#4ade80', 1.3), 0, 1.42, -0.27);
    for (let i = -3; i <= 3; i++) add(g, box(0.15, 0.4, 0.02), mat('#14532d', 0.1, 0.8), i * 0.17, 0.98, -0.24);
  } else {
    addBase(g, color);
    add(g, box(1, 1, 1), paint, 0, 0.7, 0);
  }

  return enableShadows(g);
}

// ------------------------------------------------------------
// Lieferdrohne
// ------------------------------------------------------------

export function createDroneModel() {
  const g = new THREE.Group();
  const body = mat('#e2e8f0', 0.6, 0.25);
  const carbon = mat('#1f242b', 0.6, 0.4);
  const accent = mat('#f59e0b', 0.5, 0.35);
  const rotors = [];

  const shell = add(g, sphere(0.22, 28), body);
  shell.scale.set(1.1, 0.55, 1.35);
  add(g, box(0.2, 0.04, 0.42), accent, 0, 0.11, 0);
  add(g, sphere(0.07), mat('#0ea5e9', 0.7, 0.08), 0, -0.03, 0.3);
  for (const a of [Math.PI / 4, -Math.PI / 4]) add(g, box(1.1, 0.04, 0.07), carbon, 0, 0, 0, 0, a, 0);

  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const px = x * 0.39;
    const pz = z * 0.39;
    add(g, cyl(0.06, 0.07, 0.1, 16), carbon, px, 0.04, pz);
    add(g, torus(0.22, 0.014), accent, px, 0.09, pz, Math.PI / 2);
    const rotor = new THREE.Group();
    rotor.position.set(px, 0.11, pz);
    add(rotor, box(0.4, 0.008, 0.035), carbon);
    add(rotor, box(0.035, 0.008, 0.4), carbon);
    g.add(rotor);
    rotors.push(rotor);
    add(g, sphere(0.025, 10), glow(z > 0 ? '#22c55e' : '#ef4444', 2), px, -0.035, pz);
  }

  for (const x of [-0.17, 0.17]) {
    add(g, box(0.025, 0.2, 0.025), carbon, x, -0.18, 0);
    add(g, box(0.035, 0.025, 0.44), carbon, x, -0.28, 0);
  }

  const cargoMount = new THREE.Group();
  cargoMount.position.set(0, -0.26, 0);
  g.add(cargoMount);

  g.userData.rotors = rotors;
  g.userData.cargoMount = cargoMount;
  return enableShadows(g);
}
