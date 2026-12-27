// ============================================================
// ScrapSort: Beach to Factory — Strandwelt (mit Straße und Warehouse)
// ============================================================

import * as THREE from 'three';
import { enableShadows, clonePBR, createItemModel } from './models.js';
import { decorateBeach } from './nature.js';
import { WH, ROAD, isBuiltArea, buildWarehouse, buildRoad, canvasTex, addBox } from './warehouse.js';

// ------------------------------------------------------------
// Kleine Hilfsfunktionen
// ------------------------------------------------------------

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(w, h, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createSignMesh(text, subText, width, height, opts = {}) {
  const {
    bg = '#0f172a',
    fg = '#f8fafc',
    accent = '#f59e0b',
    emissive = 1.2,
  } = opts;

  const tex = makeCanvasTexture(512, 160, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w - 10, h - 10);

    ctx.fillStyle = fg;
    ctx.font = 'bold 54px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, subText ? h * 0.41 : h * 0.52, w - 40);

    if (subText) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 26px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(subText, w / 2, h * 0.76, w - 40);
    }
  });

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: emissive,
    roughness: 0.3,
    metalness: 0.2,
  });
  return new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.14), mat);
}

// Additiver, weicher volumetrischer Lichtkegel
function createVolumetricCone(radiusBottom, height, colorHex, opacity = 0.11) {
  const geo = new THREE.ConeGeometry(radiusBottom, height, 20, 1, true);
  geo.translate(0, -height / 2, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fadeY = smoothstep(0.0, 0.92, vUv.y);
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.35);
        float alpha = fadeY * edge * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// Gradient-Himmelkuppel (für sonnigen Strand & Industrial Twilight)
function createSkyDome(topColor, midColor, horizonColor, sunDir = null, sunColor = '#fff7d6') {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topColor) },
      uMid: { value: new THREE.Color(midColor) },
      uHorizon: { value: new THREE.Color(horizonColor) },
      uSunDir: { value: sunDir ? sunDir.clone().normalize() : new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(sunColor) },
      uHasSun: { value: sunDir ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uHasSun;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        if (uHasSun > 0.5) {
          float sunDot = max(dot(d, uSunDir), 0.0);
          col += uSunColor * pow(sunDot, 220.0) * 1.4;
          col += uSunColor * pow(sunDot, 12.0) * 0.28;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(210, 32, 18), mat);
}

// ------------------------------------------------------------
// 1. STRAND-WELT (Kapitel 1 & 2 — Story-Mode)
// ------------------------------------------------------------

export function getBeachHeight(x, z) {
  const ease = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const slope = Math.max(-2.2, Math.min(2.6, (z + 2.5) * 0.085));
  const dunes = ease(17, 36, z) * (Math.sin(x * 0.085) * Math.cos(z * 0.07) * 1.1 + Math.sin(x * 0.17 + z * 0.11) * 0.45 + 0.5);
  const edge = Math.max(0, z - 74) * 0.24 + Math.max(0, Math.abs(x) - 72) * 0.28 * ease(-3, 8, z);
  const ripple = Math.sin(x * 0.14) * Math.cos(z * 0.17) * 0.16 + Math.sin(x * 0.31 + z * 0.22) * 0.06;

  const flatKiosk = Math.max(0, 1 - Math.hypot(x - 10, z - 8.5) / 6.5);
  const flatSpawn = Math.max(0, 1 - Math.hypot(x, z - 9) / 7.5);
  const damp = 1 - Math.min(1, Math.max(flatKiosk, flatSpawn));
  const h = slope + edge + (dunes + ripple) * damp;
  // Hinter dem Strand ist alles eben: Straße und Warehouse
  const flat = ease(22, 26.5, z) * (1 - ease(70, 75, z));
  const street = Math.max(0, 1 - Math.max(0, Math.abs(z - ROAD.z) - 6) / 3);
  const lot = Math.max(flat * (1 - ease(34, 44, Math.abs(x))), ease(22, 26.5, z) * street);
  return h + (WH.y - h) * lot;
}

// Box-Hindernis aus Mitte und Größe; top = Oberkante, falls man darüber springen darf
const boxCollider = (x, z, w, d, top) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top });

// Kreise, die genau zum sichtbaren Felsen passen: eine breite untere Stufe
// (Umriss am Boden) und eine schmalere obere (Umriss auf 60 % Höhe)
function rockColliders(mesh) {
  mesh.updateMatrixWorld(true);
  const p = mesh.geometry.attributes.position;
  const points = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(p, i + k).applyMatrix4(mesh.matrixWorld));
    for (let a = 0; a <= 4; a++) {
      for (let b = 0; b <= 4 - a; b++) {
        const q = new THREE.Vector3().addScaledVector(v[0], a / 4).addScaledVector(v[1], b / 4).addScaledVector(v[2], (4 - a - b) / 4);
        const h = q.y - getBeachHeight(q.x, q.z);
        if (h > 0.06) points.push({ x: q.x, y: q.y, z: q.z });
      }
    }
  }
  const peak = Math.max(...points.map((q) => q.y));
  const ledge = peak - (peak - getBeachHeight(mesh.position.x, mesh.position.z)) * 0.4;
  return [...coverWithCircles(points, ledge), ...coverWithCircles(points.filter((q) => q.y > ledge), peak)];
}

// Länglichen Umriss mit wenigen Kreisen abdecken
function coverWithCircles(points, top) {
  let best = null;
  for (let a = 0; a < Math.PI / 2; a += Math.PI / 24) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const us = points.map((q) => q.x * c + q.z * s);
    const ws = points.map((q) => q.z * c - q.x * s);
    const box = { a, u0: Math.min(...us), u1: Math.max(...us), w0: Math.min(...ws), w1: Math.max(...ws) };
    box.area = (box.u1 - box.u0) * (box.w1 - box.w0);
    if (!best || box.area < best.area) best = box;
  }
  const lenU = best.u1 - best.u0;
  const lenW = best.w1 - best.w0;
  const r = Math.min(lenU, lenW) / 2;
  const reach = Math.max(lenU, lenW) / 2 - r;
  const u = (best.u0 + best.u1) / 2;
  const w = (best.w0 + best.w1) / 2;
  const n = reach < 0.08 ? 0 : 1;
  const circles = [];
  for (let i = -n; i <= n; i++) {
    const cu = u + (lenU >= lenW ? i * reach : 0);
    const cw = w + (lenU >= lenW ? 0 : i * reach);
    // Außen etwas kleiner, weil der Umriss dort oval zuläuft
    circles.push({ x: cu * Math.cos(best.a) - cw * Math.sin(best.a), z: cu * Math.sin(best.a) + cw * Math.cos(best.a), r: i ? r * 0.92 : r, top });
  }
  return circles;
}

// ------------------------------------------------------------
// Strand-Büro mit Helfer-Kiste
// ------------------------------------------------------------
function buildBeachOffice(scene, colliders, woodMat, postMat) {
  const x = -13;
  const z = 11.5;
  const y = getBeachHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const white = new THREE.MeshStandardMaterial({ color: 0xfdfaf0, roughness: 0.7 });
  const teal = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.6 });
  addBox(g, 4.4, 0.2, 3.4, woodMat, 0, 0.06, 0);
  addBox(g, 4.2, 2.5, 0.16, white, 0, 1.4, -1.55);
  for (const s of [-2.05, 2.05]) {
    addBox(g, 0.16, 2.5, 1.7, white, s, 1.4, -0.8);
    addBox(g, 0.16, 2.5, 0.16, postMat, s, 1.4, 1.5);
  }
  const roof = addBox(g, 5, 0.18, 4.2, teal, 0, 2.8, 0.1);
  roof.rotation.x = 0.1;
  addBox(g, 2.2, 0.1, 0.9, woodMat, 0, 1.0, 0.5);
  for (const s of [-0.95, 0.95]) addBox(g, 0.1, 0.9, 0.7, woodMat, s, 0.52, 0.5);
  addBox(g, 0.6, 0.4, 0.05, new THREE.MeshStandardMaterial({ color: 0x1f2937, emissive: 0x38bdf8, emissiveIntensity: 0.5 }), 0.4, 1.28, 0.35);
  addBox(g, 0.35, 0.03, 0.45, white, -0.5, 1.07, 0.55);
  const sign = createSignMesh('STRAND-BÜRO', 'HELFER EINSTELLEN [E]', 3.4, 0.85, { bg: '#0c2340', fg: '#ffffff', accent: '#facc15', emissive: 0.6 });
  sign.position.set(0, 3.4, 1.6);
  g.add(sign);
  enableShadows(g);
  scene.add(g);
  // Bodenplatte, Wände, Pfosten und Schreibtisch einzeln: vorne ist das Büro offen
  colliders.push(boxCollider(x, z, 4.4, 3.4, y + 0.16), boxCollider(x, z - 1.55, 4.2, 0.16), boxCollider(x, z + 0.5, 2.2, 0.9));
  for (const s of [-2.05, 2.05]) colliders.push(boxCollider(x + s, z - 0.8, 0.16, 1.7), boxCollider(x + s, z + 1.5, 0.16, 0.16));

  // Helfer-Kiste
  const cx = x + 4.3;
  const cz = z + 1;
  const chest = new THREE.Group();
  chest.position.set(cx, getBeachHeight(cx, cz), cz);
  const iron = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.9 });
  addBox(chest, 1.5, 0.75, 1.0, woodMat, 0, 0.38, 0);
  for (const s of [-0.55, 0.55]) addBox(chest, 0.1, 0.8, 1.04, iron, s, 0.39, 0);
  const lid = new THREE.Group();
  lid.position.set(0, 0.76, -0.5);
  addBox(lid, 1.54, 0.16, 1.04, woodMat, 0, 0.08, 0.52);
  lid.rotation.x = -0.9;
  chest.add(lid);
  const loot = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.9, emissive: 0x7a4f00, emissiveIntensity: 0.4 });
  for (let i = 0; i < 30; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), gold);
    coin.position.set(Math.sin(i * 2.1) * 0.55, 0.62 + (i / 30) * 0.3, Math.cos(i * 3.3) * 0.32);
    coin.rotation.set(Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5);
    loot.add(coin);
  }
  chest.add(loot);
  const tag = createSignMesh('HELFER-KISTE', 'FUNDE VERKAUFEN [E]', 1.6, 0.42, { bg: '#3f2a10', fg: '#fef9c3', accent: '#facc15', emissive: 0.6 });
  tag.position.set(0, 0.34, 0.58);
  chest.add(tag);
  enableShadows(chest);
  scene.add(chest);
  colliders.push(boxCollider(cx, cz, 1.54, 1.04, chest.position.y + 1.55));

  return {
    deskPos: { x, z: z + 1.8 },
    chestPos: { x: cx, z: cz },
    home: { x: cx - 0.3, z: cz + 1.3 },
    setFill: (ratio) => {
      loot.children.forEach((c, i) => (c.visible = i < Math.ceil(ratio * 30)));
    },
  };
}

// ------------------------------------------------------------
// Zusätzliche Stranddeko
// ------------------------------------------------------------
function decorateShore(scene, colliders, woodMat, postMat) {
  const std = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });
  const place = (x, z, ry = 0) => {
    const g = new THREE.Group();
    g.position.set(x, getBeachHeight(x, z), z);
    g.rotation.y = ry;
    scene.add(g);
    return g;
  };
  const block = (x, z, w, d, top) => colliders.push(boxCollider(x, z, w, d, top));
  const round = (x, z, r, top) => colliders.push({ x, z, r, top });

  // Rettungsturm
  const tower = place(-30, 6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const leg = addBox(tower, 0.18, 3.2, 0.18, postMat, x, 1.5, z);
    leg.rotation.z = x * 0.08;
    block(-30 + x * 1.08, 6 + z, 0.24, 0.18);
  }
  addBox(tower, 2.8, 0.16, 2.8, woodMat, 0, 3.1, 0);
  addBox(tower, 2.2, 1.6, 2.0, std(0xfafaf5), 0, 4.0, 0.2);
  addBox(tower, 2.8, 0.18, 2.6, std(0xdc2626), 0, 4.9, 0.2);
  addBox(tower, 1.6, 0.7, 0.05, std(0x1e3a5f, 0.2), 0, 4.1, -0.83);
  enableShadows(tower);

  // Bunte Strandhäuschen
  [0xef4444, 0x0ea5e9, 0xfacc15, 0x10b981].forEach((color, i) => {
    const x = 27 + i * 4.2;
    const hut = place(x, 21.5);
    addBox(hut, 3, 2.5, 2.4, std(color), 0, 1.25, 0);
    for (let k = -1; k <= 1; k++) addBox(hut, 0.35, 2.5, 0.04, std(0xfafaf5), k * 0.9, 1.25, -1.22);
    for (const s of [-1, 1]) {
      const roof = addBox(hut, 1.95, 0.14, 2.8, std(0xfafaf5), s * 0.8, 2.92, 0);
      roof.rotation.z = -s * 0.52;
    }
    addBox(hut, 0.9, 1.6, 0.06, std(0x7c4a21), 0, 0.8, -1.25);
    enableShadows(hut);
    block(x, 21.5, 3, 2.5);
  });

  // Surfbretter im Sand
  [[20, 9, 0xf97316], [21.2, 9.4, 0x06b6d4], [22.3, 9.1, 0xec4899]].forEach(([x, z, color], i) => {
    const g = place(x, z, 0.3 * i);
    const board = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), std(color, 0.3));
    board.scale.set(0.34, 1.35, 0.07);
    board.position.y = 1.0;
    board.rotation.z = (i - 1) * 0.12;
    g.add(board);
    enableShadows(g);
    for (const s of [-0.18, 0.18]) round(x + Math.cos(0.3 * i) * s, z - Math.sin(0.3 * i) * s, 0.12);
  });

  // Volleyballnetz
  const court = place(-32, 17);
  const netTex = canvasTex(256, 64, (ctx, w, h) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 12) ctx.strokeRect(x, 0, 12, h);
    for (let y = 0; y <= h; y += 12) ctx.strokeRect(0, y, w, 12);
  });
  const net = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 1.1),
    new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  net.position.y = 1.9;
  court.add(net);
  for (const x of [-4, 4]) {
    addBox(court, 0.12, 2.6, 0.12, postMat, x, 1.3, 0);
    round(-32 + x, 17, 0.08);
  }

  // Lagerfeuer mit Sitzstämmen
  const fire = place(4, 19);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    addBox(fire, 0.24, 0.18, 0.24, std(0x6b7280), Math.cos(a) * 0.7, 0.08, Math.sin(a) * 0.7).rotation.y = a;
  }
  for (const a of [0, 2.1, 4.2]) {
    const log = addBox(fire, 0.9, 0.14, 0.14, postMat, 0, 0.14, 0);
    log.rotation.y = a;
  }
  const flames = [0xf97316, 0xfbbf24, 0xfde68a].map((color, i) => {
    const f = new THREE.Mesh(
      new THREE.ConeGeometry(0.32 - i * 0.09, 0.8 - i * 0.14, 9),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    f.position.y = 0.45 + i * 0.03;
    fire.add(f);
    return f;
  });
  const glowLight = new THREE.PointLight(0xff9b42, 7, 9);
  glowLight.position.y = 1;
  fire.add(glowLight);
  for (const s of [-1.7, 1.7]) {
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.8, 12), woodMat);
    seat.rotation.x = Math.PI / 2;
    seat.position.set(s, 0.24, 0);
    fire.add(seat);
    block(4 + s, 19, 0.48, 1.8, fire.position.y + 0.48);
  }
  // Steinring zum Hineinsteigen, die Flammen selbst muss man überspringen
  round(4, 19, 0.84, fire.position.y + 0.17);
  round(4, 19, 0.3, fire.position.y + 0.8);

  // Lichterkette über dem Weg zum Kiosk
  const bulbs = [0xfde047, 0xfb7185, 0x5eead4].map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const poles = [[5, 13.5], [10, 14.2], [15, 13.5]];
  for (const [x, z] of poles) {
    const g = place(x, z);
    addBox(g, 0.1, 3, 0.1, postMat, 0, 1.5, 0);
    round(x, z, 0.07);
  }
  for (let s = 0; s < 2; s++) {
    const [ax, az] = poles[s];
    const [bx, bz] = poles[s + 1];
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), bulbs[i % 3]);
      bulb.position.set(x, getBeachHeight(x, z) + 2.95 - Math.sin(t * Math.PI) * 0.4, z);
      scene.add(bulb);
    }
  }

  // Blumenbüsche entlang der Straße
  const leaf = std(0x2f9e44, 0.85);
  const blooms = [std(0xf472b6, 0.6), std(0xfb923c, 0.6), std(0xa78bfa, 0.6)];
  const bushGeo = new THREE.IcosahedronGeometry(0.55, 1);
  const bloomGeo = new THREE.SphereGeometry(0.09, 8, 6);
  for (let x = -60, i = 0; x <= 60; x += 5, i++) {
    if (Math.abs(x + 6) < 6) continue;
    const bush = place(x, 25.6);
    const body = new THREE.Mesh(bushGeo, leaf);
    body.scale.y = 0.75;
    body.position.y = 0.3;
    body.castShadow = true;
    bush.add(body);
    for (let k = 0; k < 7; k++) {
      const f = new THREE.Mesh(bloomGeo, blooms[i % 3]);
      f.position.set(Math.cos(k * 2.3) * 0.45, 0.45 + (k % 3) * 0.14, Math.sin(k * 2.3) * 0.45);
      bush.add(f);
    }
  }

  const update = (elapsed) => {
    flames.forEach((f, i) => {
      f.scale.y = 1 + Math.sin(elapsed * (9 + i * 3) + i) * 0.2;
      f.rotation.y = elapsed * (1 + i);
    });
    glowLight.intensity = 7 + Math.sin(elapsed * 11) * 1.5;
  };
  return { update, firePos: fire.position };
}

export function buildBeachWorld(textures) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88c9f0);
  scene.fog = new THREE.FogExp2(0xc7e6f5, 0.0062);

  const rnd = seededRand(12345);
  const colliders = [];

  const sunDir = new THREE.Vector3(-0.45, 0.38, -0.82).normalize();
  scene.add(createSkyDome('#1f78c1', '#69b9ec', '#fce4c0', sunDir, '#fff1c1'));

  const hemi = new THREE.HemisphereLight(0xdff3ff, 0xd8bc8c, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.25);
  sun.position.set(-42, 34, -68);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 230;
  sun.shadow.camera.left = -85;
  sun.shadow.camera.right = 85;
  sun.shadow.camera.top = 85;
  sun.shadow.camera.bottom = -85;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // --- Sand-Gelände ---
  const sandGeo = new THREE.PlaneGeometry(320, 240, 190, 150);
  sandGeo.rotateX(-Math.PI / 2);
  const posAttr = sandGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) + 56;
    posAttr.setZ(i, z);
    posAttr.setY(i, getBeachHeight(x, z));
  }
  sandGeo.computeVertexNormals();

  const shade = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const wet = Math.max(0, Math.min(1, (1.8 - posAttr.getZ(i)) / 3.2));
    shade.set([1 - wet * 0.45, 1 - wet * 0.47, 1 - wet * 0.48], i * 3);
  }
  sandGeo.setAttribute('color', new THREE.BufferAttribute(shade, 3));

  // Unter dem Warehouse-Boden kein Sand, sonst wäre der Bohrschacht verdeckt
  const idx = sandGeo.index.array;
  const keep = [];
  for (let i = 0; i < idx.length; i += 3) {
    const inside = [idx[i], idx[i + 1], idx[i + 2]].every((v) => {
      const lx = posAttr.getX(v) - WH.x;
      const lz = posAttr.getZ(v) - WH.z;
      return lx > -20 && lx < 26 && lz > -10 && lz < 14;
    });
    if (!inside) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  }
  sandGeo.setIndex(keep);

  const sandPbr = textures && textures.sand ? clonePBR(textures.sand, 50, 38) : null;
  const sandMat = new THREE.MeshStandardMaterial({
    color: sandPbr ? 0xfbf2dc : 0xe5cca0,
    map: sandPbr ? sandPbr.map : null,
    normalMap: sandPbr ? sandPbr.normalMap : null,
    roughnessMap: sandPbr ? sandPbr.roughnessMap : null,
    roughness: sandPbr ? 1.0 : 0.92,
    metalness: 0.02,
    vertexColors: true,
  });
  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.receiveShadow = true;
  scene.add(sandMesh);

  // --- Animiertes Meer ---
  const waterGeo = new THREE.PlaneGeometry(420, 130, 210, 90);
  waterGeo.rotateX(-Math.PI / 2);
  const waterUniforms = {
    uTime: { value: 0 },
    uSun: { value: sunDir.clone() },
  };
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float calm = smoothstep(-1.0, -14.0, wp.z);
        float a = wp.x * 0.14 + uTime * 1.3;
        float b = wp.z * 0.23 + uTime * 1.8;
        float c = (wp.x + wp.z) * 0.41 + uTime * 2.3;
        wp.y += (sin(a) * 0.13 + cos(b) * 0.11 + sin(c) * 0.04) * (0.25 + calm * 0.75);
        vNormalW = normalize(vec3(
          -(cos(a) * 0.018 + cos(c) * 0.016),
          1.0,
          sin(b) * 0.025 - cos(c) * 0.016));
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSun;
      varying vec3 vWorld;
      varying vec3 vNormalW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        float depth = clamp((-vWorld.z - 2.0) / 34.0, 0.0, 1.0);
        vec3 col = mix(vec3(0.16, 0.66, 0.62), vec3(0.015, 0.20, 0.38), pow(depth, 0.65));
        vec2 p = vWorld.xz;
        vec3 n = normalize(vNormalW + vec3(noise(p * 0.9 + uTime * 0.5) - 0.5, 0.0, noise(p * 1.1 - uTime * 0.4) - 0.5) * 0.35);
        vec3 view = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(dot(view, n), 0.0), 3.0);
        col = mix(col, vec3(0.48, 0.70, 0.86), fres * 0.42);
        float glint = pow(max(dot(reflect(-uSun, n), view), 0.0), 90.0);
        col += vec3(1.0, 0.92, 0.72) * glint * 1.3;
        // Schaum: Uferkante und zwei anrollende Wellen
        float shore = -vWorld.z - 2.0 + sin(vWorld.x * 0.21 + uTime * 0.6) * 0.7;
        float ragged = noise(p * 2.2 + vec2(0.0, uTime));
        float foam = smoothstep(1.3, 0.0, shore + ragged * 0.8);
        float band = fract(shore / 6.5 + uTime * 0.16);
        foam += smoothstep(0.84, 1.0, band) * smoothstep(15.0, 2.0, shore) * smoothstep(0.3, 0.7, ragged);
        col = mix(col, vec3(0.93, 0.98, 1.0), clamp(foam, 0.0, 1.0) * 0.9);
        float alpha = mix(0.62, 0.97, smoothstep(0.0, 0.25, depth)) + foam * 0.3;
        float fogD = length(cameraPosition - vWorld) * 0.0062;
        col = mix(col, vec3(0.57, 0.79, 0.91), 1.0 - exp(-fogD * fogD));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -0.02, -66);
  scene.add(waterMesh);

  // --- Holzsteg (Pier) ---
  const woodPbr = textures && textures.wood ? clonePBR(textures.wood, 2, 6) : null;
  const woodMat = new THREE.MeshStandardMaterial({
    color: woodPbr ? 0xffffff : 0x9b724d,
    map: woodPbr ? woodPbr.map : null,
    normalMap: woodPbr ? woodPbr.normalMap : null,
    roughnessMap: woodPbr ? woodPbr.roughnessMap : null,
    roughness: woodPbr ? 1.0 : 0.84,
  });
  const pierGroup = new THREE.Group();
  const pierX = -8.0;
  const pierDeckY = 0.62;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 15.5), woodMat);
  deck.position.set(pierX, pierDeckY - 0.08, -7.25);
  pierGroup.add(deck);

  const rampLen = 3.1;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, rampLen), woodMat);
  ramp.position.set(pierX, 0.48, 1.85);
  ramp.rotation.x = 0.11;
  pierGroup.add(ramp);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x5c422a, roughness: 0.9 });
  for (let pz = 0; pz >= -14.5; pz -= 3.6) {
    for (const ox of [-1.52, 1.52]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.0, 10), postMat);
      post.position.set(pierX + ox, 0.05, pz);
      pierGroup.add(post);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), woodMat);
      cap.position.set(pierX + ox, 1.52, pz);
      pierGroup.add(cap);
      colliders.push({ x: pierX + ox, z: pz, r: 0.16, top: 1.58 });
    }
  }
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.95 });
  for (const ox of [-1.52, 1.52]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 14.5, 8), ropeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(pierX + ox, 1.24, -7.25);
    pierGroup.add(rail);
    colliders.push(boxCollider(pierX + ox, -7.25, 0.1, 14.5, 1.27));
  }
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.4, 10), postMat);
  lampPost.position.set(pierX + 1.45, 1.8, -14.2);
  const lampBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: new THREE.Color(0xfbbf24), emissiveIntensity: 1.6 })
  );
  lampBulb.position.set(pierX + 1.45, 3.05, -14.2);
  pierGroup.add(lampPost, lampBulb);

  enableShadows(pierGroup);
  scene.add(pierGroup);

  // --- Kleines Fischerboot & rote Boje draußen auf dem Wasser ---
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.72, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.24, 0.2, 5.24),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 })
  );
  stripe.position.y = 0.2;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.15, 1.7),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
  );
  cabin.position.set(0, 0.85, -0.4);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 8), postMat);
  mast.position.set(0, 1.8, 0.6);
  boat.add(hull, stripe, cabin, mast);
  boat.position.set(-22, 0.12, -26);
  boat.rotation.y = 0.6;
  enableShadows(boat);
  scene.add(boat);

  const buoy = new THREE.Group();
  buoy.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.9, 14), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })));
  const buoyTop = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xfef2f2, roughness: 0.5 }));
  buoyTop.position.y = 0.8;
  const buoyLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: new THREE.Color(0xf59e0b), emissiveIntensity: 1.8 })
  );
  buoyLight.position.y = 1.32;
  buoy.add(buoyTop, buoyLight);
  buoy.position.set(14, 0.1, -18);
  scene.add(buoy);

  // Ferner Leuchtturm als Silhouette auf Landzunge
  const cape = new THREE.Mesh(
    new THREE.ConeGeometry(16, 6.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x56645a, roughness: 0.95 })
  );
  cape.position.set(52, 0.5, -56);
  scene.add(cape);
  const lhTower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.7, 11, 14), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 }));
  lhTower.position.set(52, 8.2, -56);
  const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.52, 3.0, 14), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65 }));
  lhBand.position.set(52, 7.6, -56);
  const lhLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfff8cc, emissive: new THREE.Color(0xfde047), emissiveIntensity: 2.0 })
  );
  lhLamp.position.set(52, 14.1, -56);
  scene.add(lhTower, lhBand, lhLamp);

  // --- Strand-Kiosk (Kauf & Verkauf im Story-Mode) ---
  const kioskPos = { x: 10, z: 7.5 };
  const kioskY = getBeachHeight(kioskPos.x, kioskPos.z);
  const kiosk = new THREE.Group();
  kiosk.position.set(kioskPos.x, kioskY, kioskPos.z);

  const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.25, 4.4), woodMat);
  floorDeck.position.y = 0.08;
  kiosk.add(floorDeck);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.9, 0.22), woodMat);
  backWall.position.set(0, 1.58, -1.75);
  kiosk.add(backWall);

  for (const sx of [-2.48, 2.48]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 1.8), woodMat);
    side.position.set(sx, 1.58, -0.95);
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.75, 0.18), postMat);
    frontPost.position.set(sx, 1.5, 1.6);
    kiosk.add(side, frontPost);
  }

  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 0.85), woodMat);
  counter.position.set(0, 0.68, 1.25);
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(5.05, 0.1, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  counterTop.position.set(0, 1.22, 1.25);
  kiosk.add(counter, counterTop);

  const awningTex = makeCanvasTexture(256, 64, (ctx, w, h) => {
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = (x / 32) % 2 === 0 ? '#0284c7' : '#f8fafc';
      ctx.fillRect(x, 0, 32, h);
    }
  });
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(5.85, 0.16, 4.9),
    new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.72 })
  );
  awning.position.set(0, 3.02, 0.1);
  awning.rotation.x = 0.12;
  kiosk.add(awning);

  const kioskSign = createSignMesh('STRAND-KIOSK', 'SCHÄTZE & DETEKTOR [E]', 4.2, 1.05, {
    bg: '#0c2340',
    fg: '#fef9c3',
    accent: '#38bdf8',
    emissive: 0.9,
  });
  kioskSign.position.set(0, 3.8, 1.65);
  kiosk.add(kioskSign);

  const register = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.46), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.35 }));
  register.position.set(-1.3, 1.48, 1.15);
  const kLight = new THREE.PointLight(0xffdfb0, 6.5, 11);
  kLight.position.set(0, 2.55, 1.2);
  kiosk.add(register, kLight);

  enableShadows(kiosk);
  scene.add(kiosk);
  // Holzboden als Stufe, dazu Rückwand, Seitenwände, Pfosten und Theke
  const kioskPart = (x, z, w, d, top) => colliders.push(boxCollider(kioskPos.x + x, kioskPos.z + z, w, d, top));
  kioskPart(0, 0, 5.6, 4.4, kioskY + 0.205);
  kioskPart(0, -1.75, 5.2, 0.22);
  kioskPart(0, 1.25, 5.05, 1.1);
  for (const sx of [-2.48, 2.48]) kioskPart(sx, -0.95, 0.22, 1.8);

  // --- Palmen, Gras, Muscheln, Schirme, Wrack ---
  const updateNature = decorateBeach(scene, { rnd, getHeight: getBeachHeight, colliders, isBuilt: isBuiltArea });

  // --- Küstenfelsen & Treibholz ---
  const rockPbr = textures && textures.rock ? clonePBR(textures.rock, 1, 1) : null;
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x8f8a80,
    map: rockPbr ? rockPbr.map : null,
    normalMap: rockPbr ? rockPbr.normalMap : null,
    roughnessMap: rockPbr ? rockPbr.roughnessMap : null,
    roughness: 0.92,
  });
  const rockSpots = [
    // Auf den Laufwegen klein genug zum Überspringen, große Brocken nur am Rand
    [-22, 2, 1.2], [-26, 6, 1.4], [21, 1, 1.3], [27, 4, 1.45],
    [-14, 15, 1.1], [19, 17, 1.1], [-3, 24, 1.1], [8, 25, 1.2],
    [-52, 3, 2.8], [-61, 24, 3.4], [58, 2, 3.1], [64, 40, 3.6], [-34, 48, 1.45], [27, 58, 2.6], [-8, 66, 3.0],
  ];
  const rocks = [];
  for (const [rx, rz, sc] of rockSpots) {
    if (isBuiltArea(rx, rz)) continue;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), rockMat);
    m.scale.set(1.2, 0.62, 1.0);
    m.position.set(rx, getBeachHeight(rx, rz) + sc * 0.16, rz);
    m.rotation.set(rnd() * 0.35, rnd() * Math.PI * 2, rnd() * 0.35); // liegt flach im Sand
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    const parts = rockColliders(m);
    colliders.push(...parts);
    rocks.push({ x: rx, z: rz, size: sc, mesh: m, parts });
  }

  // --- Kreisende Möwen ---
  const gulls = [];
  const gullMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const gull = new THREE.Group();
    const wingL = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.22), gullMat);
    wingL.position.x = -0.46;
    wingL.rotation.x = Math.PI / 2;
    const wingR = wingL.clone();
    wingR.position.x = 0.46;
    gull.add(wingL, wingR);
    scene.add(gull);
    gulls.push({
      group: gull,
      wingL,
      wingR,
      radius: 14 + rnd() * 14,
      speed: 0.28 + rnd() * 0.16,
      height: 11 + rnd() * 7,
      phase: rnd() * Math.PI * 2,
    });
  }

  // --- Das glitzernde Start-Relikt im Sand ---
  const starterPos = { x: 0, z: 6.5 };
  const starterY = getBeachHeight(starterPos.x, starterPos.z);
  const starterPickup = new THREE.Group();
  starterPickup.position.set(starterPos.x, starterY, starterPos.z);

  const relicMesh = createItemModel('shiny_relic', textures);
  relicMesh.scale.setScalar(1.45);
  relicMesh.position.y = 0.24;
  starterPickup.add(relicMesh);

  const haloRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 32),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
  );
  haloRing.rotation.x = -Math.PI / 2;
  haloRing.position.y = 0.05;
  starterPickup.add(haloRing);

  const relicBeam = createVolumetricCone(0.62, 4.6, 0xfde047, 0.18);
  relicBeam.position.y = 4.6;
  relicBeam.rotation.x = Math.PI;
  starterPickup.add(relicBeam);

  const relicLight = new THREE.PointLight(0xfacc15, 2.4, 6);
  relicLight.position.y = 0.6;
  starterPickup.add(relicLight);
  scene.add(starterPickup);

  // Im Wasser kommt man bis zu den Knien, tiefer hinaus nur über den Steg
  const deepZ = -7;
  colliders.push(
    { minX: -999, maxX: pierX - 1.7, minZ: -999, maxZ: deepZ },
    { minX: pierX + 1.7, maxX: 999, minZ: -999, maxZ: deepZ }
  );

  const extras = decorateShore(scene, colliders, woodMat, postMat);
  const office = buildBeachOffice(scene, colliders, woodMat, postMat);
  const warehouse = buildWarehouse(scene, textures, colliders, createSignMesh);
  const updateRoad = buildRoad(scene);

  function update(dt, elapsed) {
    updateRoad(dt);
    extras.update(elapsed);
    waterUniforms.uTime.value = elapsed;

    boat.position.y = 0.12 + Math.sin(elapsed * 1.1) * 0.15;
    boat.rotation.z = Math.sin(elapsed * 0.9) * 0.05;
    boat.rotation.x = Math.cos(elapsed * 1.2) * 0.03;

    buoy.position.y = 0.06 + Math.sin(elapsed * 1.8) * 0.18;
    buoy.rotation.z = Math.sin(elapsed * 1.4) * 0.12;
    buoyLight.material.emissiveIntensity = Math.sin(elapsed * 3.5) > 0.2 ? 2.2 : 0.35;

    updateNature(elapsed);

    for (const g of gulls) {
      const a = elapsed * g.speed + g.phase;
      g.group.position.set(
        Math.cos(a) * g.radius,
        g.height + Math.sin(elapsed * 1.2 + g.phase) * 0.7,
        -14 + Math.sin(a) * (g.radius * 0.65)
      );
      g.group.rotation.y = -a;
      const flap = Math.sin(elapsed * 6.5 + g.phase) * 0.38;
      g.wingL.rotation.y = flap;
      g.wingR.rotation.y = -flap;
    }

    if (starterPickup.visible) {
      relicMesh.rotation.y = elapsed * 1.8;
      relicMesh.position.y = 0.32 + Math.sin(elapsed * 2.8) * 0.1;
      const pulse = 1.0 + Math.sin(elapsed * 3.4) * 0.18;
      haloRing.scale.setScalar(pulse);
    }
  }

  function getSurface(x, z) {
    if (x >= pierX - 1.72 && x <= pierX + 1.72 && z >= -15.0 && z <= 3.35) {
      if (z <= 0.45) return { y: pierDeckY, surface: 'wood' };
      const t = (z - 0.45) / (3.35 - 0.45);
      const groundAtEnd = getBeachHeight(x, 3.35);
      return { y: pierDeckY * (1 - t) + groundAtEnd * t, surface: 'wood' };
    }
    return { y: getBeachHeight(x, z), surface: 'sand' };
  }

  return {
    scene,
    spawn: { x: 0, z: 12.2, yaw: 0 },
    office,
    warehouse,
    starterPos,
    starterPickup,
    kioskPos,
    beachBounds: { minX: -58, maxX: 58, minZ: -0.6, maxZ: 23 },
    // Vorne endet der Steg, hinten beginnt der dichte Wald
    playerBounds: { minX: -72.5, maxX: 72.5, minZ: -14.6, maxZ: 76 },
    colliders,
    rocks,
    firePos: extras.firePos,
    getHeight: (x, z) => getSurface(x, z).y,
    getSurface,
    update,
  };
}

