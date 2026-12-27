// ============================================================
// ScrapSort: Beach to Factory — Strand- & Fabrik-3D-Welten
// ============================================================

import * as THREE from 'three';
import { BOREHOLE_LAYERS } from './data.js';
import { enableShadows, clonePBR, createItemModel, createDroneModel } from './models.js';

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
    ctx.fillText(text, w / 2, subText ? h * 0.41 : h * 0.52);

    if (subText) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 26px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(subText, w / 2, h * 0.76);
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

// Kompaktes Twilight-PMREM-Environment (lässt Metall, Pfützen & Lack glänzen)
function createTwilightEnvMap(renderer) {
  if (!renderer) return null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0c1422);

    const sky = createSkyDome('#0b162c', '#1c2f4f', '#59423a', new THREE.Vector3(-0.35, 0.12, -1), '#ff9c54');
    envScene.add(sky);

    const strips = [
      { pos: [-18, 12, -25], col: 0xffd7a1, sx: 14, sy: 2 },
      { pos: [20, 10, -25], col: 0x6ecbff, sx: 16, sy: 2 },
      { pos: [0, 16, 12], col: 0xffe4bd, sx: 22, sy: 2 },
    ];
    for (const s of strips) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(s.sx, s.sy),
        new THREE.MeshBasicMaterial({ color: s.col, side: THREE.DoubleSide })
      );
      m.position.set(s.pos[0], s.pos[1], s.pos[2]);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    }

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  } catch (err) {
    return null;
  }
}

// ------------------------------------------------------------
// 1. STRAND-WELT (Kapitel 1 & 2 — Story-Mode)
// ------------------------------------------------------------

export function getBeachHeight(x, z) {
  const slope = Math.max(-2.2, Math.min(2.6, (z + 2.5) * 0.085));
  const backDune = z > 18 ? Math.pow((z - 18) * 0.14, 1.55) * 1.15 : 0;
  const sideDune = Math.abs(x) > 20 ? Math.pow((Math.abs(x) - 20) * 0.16, 1.4) * 0.9 : 0;
  const ripple = Math.sin(x * 0.14) * Math.cos(z * 0.17) * 0.16 + Math.sin(x * 0.31 + z * 0.22) * 0.06;

  const flatKiosk = Math.max(0, 1 - Math.hypot(x - 10, z - 8.5) / 6.5);
  const flatSpawn = Math.max(0, 1 - Math.hypot(x, z - 9) / 7.5);
  const damp = 1 - Math.min(1, Math.max(flatKiosk, flatSpawn));
  return slope + (backDune + sideDune + ripple) * damp;
}

export function buildBeachWorld(textures) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88c9f0);
  scene.fog = new THREE.FogExp2(0xc7e6f5, 0.0085);

  const rnd = seededRand(12345);
  const colliders = [];

  const sunDir = new THREE.Vector3(-0.45, 0.38, -0.82).normalize();
  scene.add(createSkyDome('#1f78c1', '#69b9ec', '#fce4c0', sunDir, '#fff1c1'));

  const hemi = new THREE.HemisphereLight(0xdff3ff, 0xd8bc8c, 0.9);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.25);
  sun.position.set(-42, 34, -68);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 160;
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // --- Sand-Gelände ---
  const sandGeo = new THREE.PlaneGeometry(140, 120, 72, 60);
  sandGeo.rotateX(-Math.PI / 2);
  const posAttr = sandGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i) - 4;
    posAttr.setZ(i, z);
    posAttr.setY(i, getBeachHeight(x, z));
  }
  sandGeo.computeVertexNormals();

  const sandPbr = textures && textures.sand ? clonePBR(textures.sand, 22, 18) : null;
  const sandMat = new THREE.MeshStandardMaterial({
    color: sandPbr ? 0xfbf2dc : 0xe5cca0,
    map: sandPbr ? sandPbr.map : null,
    normalMap: sandPbr ? sandPbr.normalMap : null,
    roughnessMap: sandPbr ? sandPbr.roughnessMap : null,
    roughness: sandPbr ? 1.0 : 0.92,
    metalness: 0.02,
  });
  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.receiveShadow = true;
  scene.add(sandMesh);

  // --- Animiertes Meer ---
  const waterGeo = new THREE.PlaneGeometry(240, 130, 64, 38);
  waterGeo.rotateX(-Math.PI / 2);
  const baseWaterY = new Float32Array(waterGeo.attributes.position.count);
  for (let i = 0; i < baseWaterY.length; i++) baseWaterY[i] = 0;

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b7fa8,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.set(0, -0.02, -66);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Schaumlinie am Ufer
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xf0fbff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const foamStrip = new THREE.Mesh(new THREE.PlaneGeometry(110, 2.2), foamMat);
  foamStrip.rotation.x = -Math.PI / 2;
  foamStrip.position.set(0, 0.04, -2.1);
  scene.add(foamStrip);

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
    }
  }
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.95 });
  for (const ox of [-1.52, 1.52]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 14.5, 8), ropeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(pierX + ox, 1.24, -7.25);
    pierGroup.add(rail);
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
  colliders.push({
    minX: kioskPos.x - 2.9,
    maxX: kioskPos.x + 2.9,
    minZ: kioskPos.z - 2.1,
    maxZ: kioskPos.z + 1.85,
  });

  // --- Palmen mit leicht wiegenden Wedeln ---
  const palmCrowns = [];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5b3b, roughness: 0.92 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f8f46, roughness: 0.72, side: THREE.DoubleSide });
  const palmSpots = [
    [-16, 11], [-19, 17], [-6, 19], [4, 21], [17, 13],
    [22, 18], [15, 22], [-24, 9], [24, 7], [-12, 23],
  ];
  for (const [px, pz] of palmSpots) {
    const py = getBeachHeight(px, pz);
    const palm = new THREE.Group();
    palm.position.set(px, py, pz);
    const h = 5.4 + rnd() * 2.2;
    const lean = (rnd() - 0.5) * 0.22;

    const segs = 5;
    let cx = 0; let cy = 0;
    for (let s = 0; s < segs; s++) {
      const sh = h / segs;
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16 - s * 0.015, 0.22 - s * 0.015, sh + 0.12, 9),
        trunkMat
      );
      seg.position.set(cx + lean * sh * 0.5, cy + sh * 0.5, 0);
      seg.rotation.z = -lean * (0.6 + s * 0.18);
      palm.add(seg);
      cx += lean * sh;
      cy += sh * 0.96;
    }

    const crown = new THREE.Group();
    crown.position.set(cx, cy, 0);
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2 + rnd() * 0.35;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.75, 4), frondMat);
      frond.scale.set(1, 1, 0.18);
      frond.rotation.z = Math.PI * 0.48 + rnd() * 0.24;
      frond.position.set(Math.cos(ang) * 1.15, -0.15, Math.sin(ang) * 1.15);
      frond.rotation.y = -ang;
      crown.add(frond);
    }
    palm.add(crown);
    palm.rotation.y = rnd() * Math.PI * 2;
    palmCrowns.push({ group: crown, phase: rnd() * Math.PI * 2 });
    enableShadows(palm);
    scene.add(palm);
    colliders.push({ minX: px - 0.42, maxX: px + 0.42, minZ: pz - 0.42, maxZ: pz + 0.42 });
  }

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
    [-22, 2, 1.8], [-26, 6, 2.3], [21, 1, 2.1], [27, 4, 2.5],
    [-14, 15, 1.1], [19, 17, 1.4], [-3, 24, 1.8], [8, 25, 2.0],
  ];
  for (const [rx, rz, sc] of rockSpots) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), rockMat);
    m.scale.set(1.2, 0.62, 1.0);
    m.position.set(rx, getBeachHeight(rx, rz) + sc * 0.16, rz);
    m.rotation.set(rnd(), rnd(), rnd());
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    colliders.push({ minX: rx - sc, maxX: rx + sc, minZ: rz - sc * 0.85, maxZ: rz + sc * 0.85 });
  }

  // --- Instanzierte Dünengras-Büschel ---
  const grassCount = 160;
  const grassGeo = new THREE.ConeGeometry(0.14, 0.65, 5);
  grassGeo.translate(0, 0.3, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x6ea04c, roughness: 0.85 });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const gx = (rnd() - 0.5) * 66;
    const gz = 14 + rnd() * 20;
    const gy = getBeachHeight(gx, gz);
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.25);
    const s = 0.7 + rnd() * 0.9;
    dummy.scale.set(s, s * (0.8 + rnd() * 0.7), s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(0.24 + (rnd() - 0.5) * 0.04, 0.38, 0.36 + (rnd() - 0.5) * 0.12);
    grassInst.setColorAt(i, cTmp);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  scene.add(grassInst);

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

  function update(dt, elapsed) {
    const wp = waterGeo.attributes.position;
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i);
      const wz = wp.getZ(i);
      const wave =
        Math.sin(wx * 0.14 + elapsed * 1.4) * 0.14 +
        Math.cos(wz * 0.22 + elapsed * 1.9) * 0.12;
      wp.setY(i, baseWaterY[i] + wave);
    }
    wp.needsUpdate = true;
    waterGeo.computeVertexNormals();

    foamStrip.position.z = -2.1 + Math.sin(elapsed * 1.25) * 0.7;
    foamMat.opacity = 0.4 + Math.sin(elapsed * 1.25) * 0.2;

    boat.position.y = 0.12 + Math.sin(elapsed * 1.1) * 0.15;
    boat.rotation.z = Math.sin(elapsed * 0.9) * 0.05;
    boat.rotation.x = Math.cos(elapsed * 1.2) * 0.03;

    buoy.position.y = 0.06 + Math.sin(elapsed * 1.8) * 0.18;
    buoy.rotation.z = Math.sin(elapsed * 1.4) * 0.12;
    buoyLight.material.emissiveIntensity = Math.sin(elapsed * 3.5) > 0.2 ? 2.2 : 0.35;

    for (const p of palmCrowns) {
      p.group.rotation.z = Math.sin(elapsed * 1.3 + p.phase) * 0.045;
      p.group.rotation.x = Math.cos(elapsed * 0.95 + p.phase) * 0.03;
    }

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
    starterPos,
    starterPickup,
    kioskPos,
    beachBounds: { minX: -26, maxX: 26, minZ: -1.2, maxZ: 22.5 },
    playerBounds: { minX: -28, maxX: 28, minZ: -2.8, maxZ: 25 },
    colliders,
    getHeight: (x, z) => getSurface(x, z).y,
    getSurface,
    update,
  };
}

// ------------------------------------------------------------
// 2. FABRIK-WELT (Kapitel 3 bis 6 — Industrial Twilight)
// ------------------------------------------------------------

export function buildFactoryWorld(textures, renderer = null) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101827);
  scene.fog = new THREE.FogExp2(0x131c2e, 0.0082);

  const envTex = createTwilightEnvMap(renderer);
  if (envTex) scene.environment = envTex;

  const rnd = seededRand(98765);
  const colliders = [];

  scene.add(createSkyDome('#07101f', '#172742', '#4a3531', new THREE.Vector3(-0.35, 0.14, -1), '#ff9c54'));

  const hemi = new THREE.HemisphereLight(0x8bb4e8, 0x2b2d34, 0.65);
  scene.add(hemi);

  const duskLight = new THREE.DirectionalLight(0xffcaa0, 1.35);
  duskLight.position.set(-28, 38, -42);
  duskLight.castShadow = true;
  duskLight.shadow.mapSize.set(2048, 2048);
  duskLight.shadow.camera.near = 5;
  duskLight.shadow.camera.far = 140;
  duskLight.shadow.camera.left = -52;
  duskLight.shadow.camera.right = 52;
  duskLight.shadow.camera.top = 52;
  duskLight.shadow.camera.bottom = -52;
  duskLight.shadow.bias = -0.0005;
  scene.add(duskLight);

  // --- PBR-Materialien ---
  const asphaltPbr = textures && textures.asphalt ? clonePBR(textures.asphalt, 18, 14) : null;
  const yardMat = new THREE.MeshStandardMaterial({
    color: asphaltPbr ? 0xcfd6de : 0x2f343c,
    map: asphaltPbr ? asphaltPbr.map : null,
    normalMap: asphaltPbr ? asphaltPbr.normalMap : null,
    roughnessMap: asphaltPbr ? asphaltPbr.roughnessMap : null,
    roughness: asphaltPbr ? 1.0 : 0.72,
    metalness: 0.12,
    envMapIntensity: 1.35,
  });

  const roadPbr = textures && textures.asphalt ? clonePBR(textures.asphalt, 24, 3) : null;
  const roadMat = new THREE.MeshStandardMaterial({
    color: roadPbr ? 0xb8c0cc : 0x22262e,
    map: roadPbr ? roadPbr.map : null,
    normalMap: roadPbr ? roadPbr.normalMap : null,
    roughnessMap: roadPbr ? roadPbr.roughnessMap : null,
    roughness: roadPbr ? 1.0 : 0.55,
    metalness: 0.15,
    envMapIntensity: 1.6,
  });

  const concretePbr = textures && textures.concrete ? clonePBR(textures.concrete, 6, 6) : null;
  const hallFloorMat = new THREE.MeshStandardMaterial({
    color: concretePbr ? 0xbcc2c8 : 0x565c64,
    map: concretePbr ? concretePbr.map : null,
    normalMap: concretePbr ? concretePbr.normalMap : null,
    roughnessMap: concretePbr ? concretePbr.roughnessMap : null,
    roughness: concretePbr ? 1.0 : 0.85,
    metalness: 0.08,
  });

  const brickPbr = textures && textures.brick ? clonePBR(textures.brick, 4, 2) : null;
  const brickMat = new THREE.MeshStandardMaterial({
    color: brickPbr ? 0xe6d6cb : 0x7b4c3d,
    map: brickPbr ? brickPbr.map : null,
    normalMap: brickPbr ? brickPbr.normalMap : null,
    roughnessMap: brickPbr ? brickPbr.roughnessMap : null,
    roughness: brickPbr ? 1.0 : 0.9,
    metalness: 0.02,
  });

  const steelPbr = textures && textures.rustMetal ? clonePBR(textures.rustMetal, 2, 2) : null;
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: steelPbr ? steelPbr.map : null,
    normalMap: steelPbr ? steelPbr.normalMap : null,
    roughnessMap: steelPbr ? steelPbr.roughnessMap : null,
    roughness: steelPbr ? 1.0 : 0.48,
    metalness: 0.82,
  });

  const hazardPbr = textures && textures.hazard ? clonePBR(textures.hazard, 4, 1) : null;
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardPbr ? hazardPbr.map : null,
    roughnessMap: hazardPbr ? hazardPbr.roughnessMap : null,
    color: hazardPbr ? 0xffffff : 0xeab308,
    roughness: 0.55,
    metalness: 0.2,
  });

  // --- Außen-Gelände & Asphaltstraße ---
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 280),
    new THREE.MeshStandardMaterial({ color: 0x1b2620, roughness: 0.98 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  scene.add(outerGround);

  const yardFloor = new THREE.Mesh(new THREE.PlaneGeometry(92, 74), yardMat);
  yardFloor.rotation.x = -Math.PI / 2;
  yardFloor.position.set(0, -0.02, -4);
  yardFloor.receiveShadow = true;
  scene.add(yardFloor);

  const roadZ = -38;
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 11.4), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.0, roadZ);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xd9dce0 });
  const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 0.22), stripeMat, 36);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    dummy.position.set(-108 + i * 6.2, 0.015, roadZ);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  dashes.instanceMatrix.needsUpdate = true;
  scene.add(dashes);

  for (const rz of [roadZ - 5.2, roadZ + 5.2]) {
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(240, 0.16), stripeMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(0, 0.015, rz);
    scene.add(edge);
  }

  // Zaunpfosten & Querlatten rund um den Betriebshof
  const fencePosts = [];
  for (let x = -42; x <= 42; x += 6) {
    fencePosts.push([x, -31]);
    fencePosts.push([x, 30]);
  }
  for (let z = -25; z <= 24; z += 6) {
    fencePosts.push([-42, z]);
    fencePosts.push([42, z]);
  }
  const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), steelMat, fencePosts.length);
  fencePosts.forEach(([fx, fz], idx) => {
    dummy.position.set(fx, 1.1, fz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  scene.add(postInst);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.45 });
  const fenceWalls = [
    [0, -31, 84, 0.14],
    [0, 30, 84, 0.14],
    [-42, -0.5, 0.14, 61],
    [42, -0.5, 0.14, 61],
  ];
  for (const [fx, fz, fw, fd] of fenceWalls) {
    const lowRail = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.25, fd), railMat);
    lowRail.position.set(fx, 1.0, fz);
    const highRail = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.12, fd), railMat);
    highRail.position.set(fx, 2.1, fz);
    scene.add(lowRail, highRail);
  }

  // --- Start-Werkstatt (X: -12..12, Z: -8..16) mit Loch für das Bohrloch ---
  const workshopFloorShape = new THREE.Shape();
  workshopFloorShape.moveTo(-12, -16);
  workshopFloorShape.lineTo(12, -16);
  workshopFloorShape.lineTo(12, 8);
  workshopFloorShape.lineTo(-12, 8);
  workshopFloorShape.closePath();

  const holePath = new THREE.Path();
  const boreholePos = { x: 0, z: 6 };
  const boreholeRadius = 2.35;
  holePath.absarc(boreholePos.x, -boreholePos.z, boreholeRadius, 0, Math.PI * 2, true);
  workshopFloorShape.holes.push(holePath);

  const wsFloorGeo = new THREE.ShapeGeometry(workshopFloorShape, 36);
  wsFloorGeo.rotateX(-Math.PI / 2);
  const wsUv = wsFloorGeo.attributes.uv;
  for (let i = 0; i < wsUv.count; i++) {
    wsUv.setXY(i, wsUv.getX(i) * 0.12, wsUv.getY(i) * 0.12);
  }
  const wsFloor = new THREE.Mesh(wsFloorGeo, hallFloorMat);
  wsFloor.position.y = 0.02;
  wsFloor.receiveShadow = true;
  scene.add(wsFloor);

  const addWall = (x, y, z, w, h, d, mat = brickMat, withCol = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    if (withCol) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
      });
    }
    return m;
  };

  addWall(-8.1, 3.1, -8, 7.8, 6.2, 0.5);
  addWall(8.1, 3.1, -8, 7.8, 6.2, 0.5);
  addWall(0, 5.3, -8, 8.6, 1.8, 0.5, steelMat, false);
  addWall(0, 3.1, 16, 24.5, 6.2, 0.5);
  addWall(-12, 3.1, 4, 0.5, 6.2, 24.5);
  addWall(12, 3.1, -4, 0.5, 6.2, 8.2);
  addWall(12, 3.1, 12, 0.5, 6.2, 8.2);
  addWall(12, 5.4, 4, 0.5, 1.6, 8.4, steelMat, false);

  const wsRoof = new THREE.Mesh(new THREE.BoxGeometry(24.8, 0.4, 24.8), steelMat);
  wsRoof.position.set(0, 6.4, 4);
  wsRoof.castShadow = true;
  wsRoof.receiveShadow = true;
  scene.add(wsRoof);
  for (const bz of [-3, 4, 11]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(23.8, 0.36, 0.38), steelMat);
    beam.position.set(0, 6.0, bz);
    scene.add(beam);
  }

  // Emissive Hallenlampen + volumetrische Lichtkegel
  const wsLampPos = [
    [-5.5, 5.85, 0], [5.5, 5.85, 0],
    [-5.5, 5.85, 10], [5.5, 5.85, 10],
    [0, 5.85, 6],
  ];
  for (const [lx, ly, lz] of wsLampPos) {
    const bulb = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.14, 0.34),
      new THREE.MeshStandardMaterial({ color: 0xfff0d4, emissive: new THREE.Color(0xffcf87), emissiveIntensity: 2.2 })
    );
    bulb.position.set(lx, ly, lz);
    scene.add(bulb);
    const cone = createVolumetricCone(4.0, 5.8, 0xffd194, 0.065);
    cone.position.set(lx, ly, lz);
    scene.add(cone);
  }
  const wsMainLight = new THREE.PointLight(0xffd7a3, 18, 28, 1.35);
  wsMainLight.position.set(0, 5.1, 4);
  scene.add(wsMainLight);

  const hallHeader = createSignMesh('SCHROTT-WERKSTATT', 'BOHRLOCH · SORTIERUNG · DROHNEN', 5.8, 1.15, {
    bg: '#101827',
    fg: '#f8fafc',
    accent: '#f59e0b',
    emissive: 1.3,
  });
  hallHeader.position.set(0, 5.2, -8.36);
  hallHeader.rotation.y = Math.PI;
  scene.add(hallHeader);

  // --- Rolltor zur Großen Fabrikhalle (X = 12, Z = 0..8) ---
  const hallDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 4.6, 8.0),
    hazardMat
  );
  hallDoorMesh.position.set(12, 2.3, 4);
  hallDoorMesh.castShadow = true;
  scene.add(hallDoorMesh);
  const hallDoorCollider = { minX: 11.6, maxX: 12.4, minZ: 0.0, maxZ: 8.0 };
  colliders.push(hallDoorCollider);

  const hallDoorSign = createSignMesh('GROSSE HALLE', 'FREISCHALTEN: 1.800 €', 3.4, 0.85, {
    bg: '#1b1e26',
    fg: '#fef08a',
    accent: '#ef4444',
    emissive: 1.1,
  });
  hallDoorSign.position.set(11.65, 5.05, 4);
  hallDoorSign.rotation.y = -Math.PI / 2;
  scene.add(hallDoorSign);

  // --- Große Fabrikhalle (X: 12..40, Z: -8..18) ---
  const bigFloor = new THREE.Mesh(new THREE.PlaneGeometry(28, 26), hallFloorMat);
  bigFloor.rotation.x = -Math.PI / 2;
  bigFloor.position.set(26, 0.02, 5);
  bigFloor.receiveShadow = true;
  scene.add(bigFloor);

  addWall(26, 4.1, -8, 28.5, 8.2, 0.5);
  addWall(26, 4.1, 18, 28.5, 8.2, 0.5);
  addWall(40, 4.1, 5, 0.5, 8.2, 26.5);
  const bigRoof = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.45, 26.6), steelMat);
  bigRoof.position.set(26, 8.3, 5);
  scene.add(bigRoof);

  const winMat = new THREE.MeshStandardMaterial({
    color: 0xbfe7ff,
    emissive: new THREE.Color(0x52a8e8),
    emissiveIntensity: 1.5,
  });
  for (const wz of [-2, 5, 12]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.4), winMat);
    win.position.set(39.7, 6.2, wz);
    win.rotation.y = -Math.PI / 2;
    scene.add(win);
  }
  const bigLight = new THREE.PointLight(0x9bd6ff, 22, 34, 1.3);
  bigLight.position.set(26, 7.2, 5);
  scene.add(bigLight);
  for (const bx of [20, 32]) {
    const bigBulb = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.16, 0.45),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 2.0 })
    );
    bigBulb.position.set(bx, 7.9, 5);
    scene.add(bigBulb);
    const bigCone = createVolumetricCone(6.0, 7.7, 0x7dd3fc, 0.055);
    bigCone.position.set(bx, 7.9, 5);
    scene.add(bigCone);
  }

  // Drohnen-Landeplatz in der großen Halle
  const dronePadPos = { x: 26, z: 5 };
  const padBase = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 3.3, 0.09, 32),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 })
  );
  padBase.position.set(dronePadPos.x, 0.05, dronePadPos.z);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(2.35, 2.7, 36),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.set(dronePadPos.x, 0.11, dronePadPos.z);
  const padH = createSignMesh('DROHNEN-PAD', 'AUTOMATISCHER START', 3.4, 0.85, {
    bg: '#091524',
    fg: '#e0f2fe',
    accent: '#38bdf8',
    emissive: 1.4,
  });
  padH.position.set(dronePadPos.x, 6.4, 17.6);
  padH.rotation.y = Math.PI;
  scene.add(padBase, padRing, padH);

  // --- DAS BOHRLOCH (endliche Erdschichten in Start-Werkstatt) ---
  const rockPbr = textures && textures.rock ? clonePBR(textures.rock, 5, 6) : null;
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: rockPbr ? rockPbr.map : null,
    normalMap: rockPbr ? rockPbr.normalMap : null,
    roughnessMap: rockPbr ? rockPbr.roughnessMap : null,
    roughness: 0.94,
    side: THREE.BackSide,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(boreholeRadius, boreholeRadius, 16, 32, 1, true), shaftMat);
  shaft.position.set(boreholePos.x, -8.0, boreholePos.z);
  scene.add(shaft);

  const boreholeFloorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(BOREHOLE_LAYERS[0].color),
    normalMap: rockPbr ? rockPbr.normalMap : null,
    roughness: 0.95,
  });
  const boreholeFloor = new THREE.Mesh(new THREE.CircleGeometry(boreholeRadius + 0.05, 32), boreholeFloorMat);
  boreholeFloor.rotation.x = -Math.PI / 2;
  boreholeFloor.position.set(boreholePos.x, -0.85, boreholePos.z);
  scene.add(boreholeFloor);

  const pitScrapGroup = new THREE.Group();
  pitScrapGroup.position.set(boreholePos.x, -0.8, boreholePos.z);
  const pitMiniMat = [
    new THREE.MeshStandardMaterial({ color: 0xc86a3a, metalness: 0.9, roughness: 0.28 }),
    new THREE.MeshStandardMaterial({ color: 0x6e7681, metalness: 0.82, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xd4a13e, metalness: 0.9, roughness: 0.24 }),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, metalness: 0.5, roughness: 0.38 }),
  ];
  const pitPieces = [];
  for (let i = 0; i < 16; i++) {
    const piece = new THREE.Mesh(
      i % 2 === 0 ? new THREE.BoxGeometry(0.45, 0.26, 0.55) : new THREE.DodecahedronGeometry(0.3, 0),
      pitMiniMat[i % pitMiniMat.length]
    );
    const ang = (i / 16) * Math.PI * 2 + rnd() * 0.3;
    const rad = 0.45 + rnd() * 1.45;
    piece.position.set(Math.cos(ang) * rad, 0.14 + rnd() * 0.25, Math.sin(ang) * rad);
    piece.rotation.set(rnd(), rnd(), rnd());
    pitScrapGroup.add(piece);
    pitPieces.push(piece);
  }
  scene.add(pitScrapGroup);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(boreholeRadius + 0.12, 0.17, 12, 40), hazardMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(boreholePos.x, 0.08, boreholePos.z);
  scene.add(collar);
  colliders.push({
    minX: boreholePos.x - 1.9,
    maxX: boreholePos.x + 1.9,
    minZ: boreholePos.z - 1.9,
    maxZ: boreholePos.z + 1.9,
  });

  // Überkopf-Bohrturm direkt über dem Bohrloch
  const gantry = new THREE.Group();
  gantry.position.set(boreholePos.x, 0, boreholePos.z);
  for (const sx of [-2.55, 2.55]) {
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.4, 0.24), steelMat);
    leg1.position.set(sx, 2.7, -0.5);
    const leg2 = leg1.clone();
    leg2.position.z = 0.5;
    gantry.add(leg1, leg2);
  }
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.38, 1.35), steelMat);
  crossBeam.position.set(0, 5.3, 0);
  gantry.add(crossBeam);

  const mainAuger = new THREE.Group();
  mainAuger.position.set(0, 2.6, 0);
  const shaftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 5.6, 16), steelMat);
  mainAuger.add(shaftRod);
  for (let i = 0; i < 12; i++) {
    const f = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.055, 8, 22), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.22 }));
    f.rotation.x = Math.PI / 2 + 0.22;
    f.position.y = -2.2 + i * 0.34;
    mainAuger.add(f);
  }
  const headTip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 8), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.18 }));
  headTip.rotation.x = Math.PI;
  headTip.position.y = -2.8;
  mainAuger.add(headTip);
  gantry.add(mainAuger);

  const pitGlow = new THREE.PointLight(0xf59e0b, 6.5, 10);
  pitGlow.position.set(0, 0.9, 0);
  gantry.add(pitGlow);
  enableShadows(gantry);
  scene.add(gantry);

  // Live-Bohrer-Terminal am Rand des Lochs
  const drillTerminalPos = { x: -3.5, z: 6 };
  const terminal = new THREE.Group();
  terminal.position.set(drillTerminalPos.x, 0, drillTerminalPos.z);
  const termBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.35, 0.75),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 })
  );
  termBase.position.y = 0.68;
  terminal.add(termBase);

  const displayCanvas = document.createElement('canvas');
  displayCanvas.width = 512;
  displayCanvas.height = 256;
  const displayCtx = displayCanvas.getContext('2d');
  const displayTex = new THREE.CanvasTexture(displayCanvas);
  displayTex.colorSpace = THREE.SRGBColorSpace;
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.44),
    new THREE.MeshStandardMaterial({
      map: displayTex,
      emissiveMap: displayTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.25,
    })
  );
  screenMesh.position.set(-0.49, 1.18, 0);
  screenMesh.rotation.y = -Math.PI / 2;
  terminal.add(screenMesh);
  const screenMeshBack = screenMesh.clone();
  screenMeshBack.position.x = 0.49;
  screenMeshBack.rotation.y = Math.PI / 2;
  terminal.add(screenMeshBack);

  const termSign = createSignMesh('BOHRER [E]', 'TIEFER BOHREN', 1.4, 0.42, {
    bg: '#1c1917',
    fg: '#fef08a',
    accent: '#f59e0b',
    emissive: 1.3,
  });
  termSign.position.set(0, 1.82, 0);
  terminal.add(termSign);
  scene.add(terminal);
  colliders.push({ minX: drillTerminalPos.x - 0.65, maxX: drillTerminalPos.x + 0.65, minZ: drillTerminalPos.z - 0.55, maxZ: drillTerminalPos.z + 0.55 });

  function updateDrillDisplay(borehole) {
    const layer = BOREHOLE_LAYERS[borehole.layerIndex] || BOREHOLE_LAYERS[0];
    const rem = borehole.layerRemaining[borehole.layerIndex] || 0;

    displayCtx.fillStyle = '#07111e';
    displayCtx.fillRect(0, 0, 512, 256);
    displayCtx.strokeStyle = '#f59e0b';
    displayCtx.lineWidth = 8;
    displayCtx.strokeRect(4, 4, 504, 248);

    displayCtx.fillStyle = '#facc15';
    displayCtx.font = 'bold 34px monospace';
    displayCtx.fillText(`TIEFE: ${borehole.depth.toFixed(1)} m  (T${borehole.drillTier})`, 26, 56);

    displayCtx.fillStyle = '#38bdf8';
    displayCtx.font = 'bold 26px sans-serif';
    displayCtx.fillText(layer.name.toUpperCase(), 26, 108);

    displayCtx.fillStyle = rem > 0 ? '#4ade80' : '#f87171';
    displayCtx.font = 'bold 28px monospace';
    displayCtx.fillText(`SCHICHT-VORRAT: ${rem}`, 26, 158);

    displayCtx.fillStyle = '#f8fafc';
    displayCtx.font = 'bold 26px monospace';
    displayCtx.fillText(`LOSE IM LOCH: ${borehole.exposedScrap} Teile`, 26, 206);
    displayTex.needsUpdate = true;

    const depthY = -0.85 - Math.min(80, borehole.depth) * 0.145;
    boreholeFloor.position.y = depthY;
    boreholeFloorMat.color.set(layer.color);
    pitScrapGroup.position.y = depthY + 0.05;
    pitPieces.forEach((p, idx) => {
      p.visible = idx < Math.max(0, borehole.exposedScrap);
    });
  }

  // --- Versandkiste in der Start-Werkstatt ---
  const shippingPos = { x: -9.6, z: -1.5 };
  const shipper = new THREE.Group();
  shipper.position.set(shippingPos.x, 0, shippingPos.z);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 2.4), hazardMat);
  sBase.position.y = 0.12;
  const sBox = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.3, 2.1), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.45, metalness: 0.4 }));
  sBox.position.y = 0.85;
  const sSign = createSignMesh('VERSANDKISTE', 'HAND-VERKAUF [E]', 2.2, 0.58, {
    bg: '#052e16',
    fg: '#bbf7d0',
    accent: '#22c55e',
    emissive: 1.4,
  });
  sSign.position.set(0.3, 2.15, 0);
  sSign.rotation.y = Math.PI / 2;
  shipper.add(sBase, sBox, sSign);
  enableShadows(shipper);
  scene.add(shipper);
  colliders.push({ minX: shippingPos.x - 1.15, maxX: shippingPos.x + 1.15, minZ: shippingPos.z - 1.25, maxZ: shippingPos.z + 1.25 });

  // --- Drohnen-Werkbank in der Start-Werkstatt ---
  const workbenchPos = { x: 9.6, z: -1.5 };
  const bench = new THREE.Group();
  bench.position.set(workbenchPos.x, 0, workbenchPos.z);
  const bTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 2.9), new THREE.MeshStandardMaterial({ color: 0x3b4453, metalness: 0.55, roughness: 0.4 }));
  bTop.position.y = 1.02;
  for (const ox of [-0.72, 0.72]) {
    for (const oz of [-1.25, 1.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), steelMat);
      leg.position.set(ox, 0.5, oz);
      bench.add(leg);
    }
  }
  const holoDrone = createDroneModel();
  holoDrone.position.set(0, 1.55, 0);
  holoDrone.scale.setScalar(0.88);
  bench.add(bTop, holoDrone);

  const bSign = createSignMesh('WERKBANK [E]', 'DROHNE BAUEN', 2.4, 0.6, {
    bg: '#0b182c',
    fg: '#e0f2fe',
    accent: '#38bdf8',
    emissive: 1.5,
  });
  bSign.position.set(-0.2, 2.45, 0);
  bSign.rotation.y = -Math.PI / 2;
  bench.add(bSign);
  const benchLight = new THREE.PointLight(0x38bdf8, 5, 7);
  benchLight.position.set(-0.5, 2.0, 0);
  bench.add(benchLight);
  enableShadows(bench);
  scene.add(bench);
  colliders.push({ minX: workbenchPos.x - 1.0, maxX: workbenchPos.x + 1.0, minZ: workbenchPos.z - 1.55, maxZ: workbenchPos.z + 1.55 });

  // --- Begehbarer SCRAP-TECH SHOP auf dem Hof ---
  const shopPos = { x: -12, z: -20 };
  const shopCounterPos = { x: -12, z: -17.0 };
  const shop = new THREE.Group();
  shop.position.set(shopPos.x, 0, shopPos.z);

  const sFloor = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.18, 5.8), hallFloorMat);
  sFloor.position.y = 0.08;
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.0, 0.35), brickMat);
  sBack.position.set(0, 2.1, -2.7);
  const sLeft = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.0, 5.6), brickMat);
  sLeft.position.set(-4.05, 2.1, 0);
  const sRight = sLeft.clone();
  sRight.position.x = 4.05;
  const sRoof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.36, 6.6), steelMat);
  sRoof.position.set(0, 4.2, 0.25);

  const sCounter = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.15, 1.0), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 }));
  sCounter.position.set(0, 0.68, 1.75);
  const sGlowEdge = new THREE.Mesh(
    new THREE.BoxGeometry(6.25, 0.09, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: new THREE.Color(0xf59e0b), emissiveIntensity: 2.0 })
  );
  sGlowEdge.position.set(0, 1.24, 2.25);

  const shopSign = createSignMesh('SCRAP-TECH SHOP', 'MASCHINEN · BOHRKOPF · HALLE [E]', 6.2, 1.25, {
    bg: '#111827',
    fg: '#fef9c3',
    accent: '#f59e0b',
    emissive: 1.7,
  });
  shopSign.position.set(0, 4.8, 3.05);

  const shopLight = new THREE.PointLight(0xffcf87, 14, 16);
  shopLight.position.set(0, 3.4, 1.8);
  const shopCone = createVolumetricCone(3.4, 3.7, 0xffd089, 0.085);
  shopCone.position.set(0, 3.9, 1.8);

  const shelf = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.4, 0.65), steelMat);
  shelf.position.set(0, 1.35, -2.0);
  shop.add(sFloor, sBack, sLeft, sRight, sRoof, sCounter, sGlowEdge, shopSign, shopLight, shopCone, shelf);
  enableShadows(shop);
  scene.add(shop);
  colliders.push({ minX: shopPos.x - 4.3, maxX: shopPos.x + 4.3, minZ: shopPos.z - 2.9, maxZ: shopPos.z + 2.15 });

  // --- Instanzierte Industrie-Umgebung ---
  const lampCount = 16;
  const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 7.2, 8), steelMat, lampCount);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe8bf, emissive: new THREE.Color(0xffb85c), emissiveIntensity: 2.3 });
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.2, 0.42), bulbMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const side = i < 8 ? 1 : -1;
    const lx = -66 + (i % 8) * 19;
    const lz = side > 0 ? roadZ + 6.2 : roadZ - 6.2;
    dummy.position.set(lx, 3.6, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, 7.2, lz - side * 1.1);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    if (i % 2 === 0) {
      const cone = createVolumetricCone(3.6, 7.2, 0xffca7a, 0.06);
      cone.position.set(lx, 7.1, lz - side * 1.1);
      scene.add(cone);
    }
  }
  poleInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  scene.add(poleInst, bulbInst);

  const bCount = 26;
  const bMat = new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.88, metalness: 0.22 });
  const bInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bMat, bCount);
  const wInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.14, 1.02), winMat, bCount * 2);
  const col = new THREE.Color();
  let wi = 0;
  for (let i = 0; i < bCount; i++) {
    const ang = (i / bCount) * Math.PI * 2;
    const dist = 62 + rnd() * 34;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist - 6;
    if (Math.abs(bz - roadZ) < 12) continue;
    const bw = 11 + rnd() * 14;
    const bh = 8 + rnd() * 16;
    const bd = 10 + rnd() * 12;
    dummy.position.set(bx, bh / 2 - 0.1, bz);
    dummy.rotation.set(0, rnd() * Math.PI * 0.5, 0);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    bInst.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.6 + (rnd() - 0.5) * 0.05, 0.18, 0.2 + rnd() * 0.1);
    bInst.setColorAt(i, col);

    for (let f = 0; f < 2; f++) {
      dummy.position.set(bx, 3 + f * (bh * 0.35), bz);
      dummy.scale.set(bw * 0.88, 1.0, bd * 0.98);
      dummy.updateMatrix();
      wInst.setMatrixAt(wi++, dummy.matrix);
    }
  }
  bInst.instanceMatrix.needsUpdate = true;
  if (bInst.instanceColor) bInst.instanceColor.needsUpdate = true;
  wInst.count = wi;
  wInst.instanceMatrix.needsUpdate = true;
  scene.add(bInst, wInst);

  const treeSpots = [];
  for (let i = 0; i < 190; i++) {
    const tx = (rnd() - 0.5) * 185;
    const tz = (rnd() - 0.5) * 145 - 6;
    if (tx > -45 && tx < 45 && tz > -33 && tz < 33) continue;
    if (Math.abs(tz - roadZ) < 9) continue;
    treeSpots.push([tx, tz]);
  }
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 7), new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.94 }), treeSpots.length);
  const pineInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.75, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0x264b34, roughness: 0.88 }), treeSpots.length);
  treeSpots.forEach(([tx, tz], idx) => {
    const s = 0.72 + rnd() * 0.88;
    dummy.position.set(tx, 1.15 * s, tz);
    dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 4.1 * s, tz);
    dummy.scale.set(s, s * (0.9 + rnd() * 0.4), s);
    dummy.updateMatrix();
    pineInst.setMatrixAt(idx, dummy.matrix);
    col.setHSL(0.35 + (rnd() - 0.5) * 0.06, 0.34, 0.22 + rnd() * 0.1);
    pineInst.setColorAt(idx, col);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  pineInst.instanceMatrix.needsUpdate = true;
  if (pineInst.instanceColor) pineInst.instanceColor.needsUpdate = true;
  scene.add(trunkInst, pineInst);

  const crateSpots = [
    [-26, -10], [-28, -10], [-27, -12], [-34, 8], [-34, 10],
    [16, -24], [18, -24], [24, -18], [32, -26], [-24, 18],
  ];
  const crateInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), new THREE.MeshStandardMaterial({ color: 0x8b6239, roughness: 0.88 }), crateSpots.length);
  crateSpots.forEach(([cx, cz], idx) => {
    dummy.position.set(cx, 0.65, cz);
    dummy.rotation.set(0, rnd() * 0.6, 0);
    dummy.scale.setScalar(0.88 + rnd() * 0.26);
    dummy.updateMatrix();
    crateInst.setMatrixAt(idx, dummy.matrix);
  });
  crateInst.instanceMatrix.needsUpdate = true;
  scene.add(crateInst);

  const drumSpots = [
    [-19, -12], [-20, -13], [-21, -11.5], [15, -14], [16.2, -14.4],
    [35, -12], [35.9, -13.2], [-30, 14], [-31, 15.1],
  ];
  const drumInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.42, 1.15, 14), steelMat, drumSpots.length);
  drumSpots.forEach(([dx, dz], idx) => {
    dummy.position.set(dx, 0.58, dz);
    dummy.rotation.set(0, rnd() * Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    drumInst.setMatrixAt(idx, dummy.matrix);
    col.setHSL(rnd() > 0.5 ? 0.04 : 0.58, 0.55, 0.36);
    drumInst.setColorAt(idx, col);
  });
  drumInst.instanceMatrix.needsUpdate = true;
  if (drumInst.instanceColor) drumInst.instanceColor.needsUpdate = true;
  scene.add(drumInst);

  // --- Vorbeifahrende Autos & LKW auf der Hauptstraße ---
  const traffic = [];
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xfff4c2), emissiveIntensity: 2.8 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: new THREE.Color(0xef4444), emissiveIntensity: 2.6 });
  const carColors = [0xdc2626, 0x2563eb, 0xe2e8f0, 0x16a34a, 0xf59e0b, 0x334155];

  for (let i = 0; i < 8; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const isTruck = i % 4 === 0;
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({
      color: carColors[i % carColors.length],
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    });
    const len = isTruck ? 7.6 : 4.2;
    const hBody = isTruck ? 1.45 : 0.78;
    const body = new THREE.Mesh(new THREE.BoxGeometry(len, hBody, 1.95), paint);
    body.position.y = 0.72;
    car.add(body);

    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, isTruck ? 1.35 : 0.65, 1.78),
      new THREE.MeshStandardMaterial({ color: isTruck ? 0xf8fafc : 0x1e293b, roughness: 0.25, metalness: 0.6 })
    );
    cab.position.set(isTruck ? 2.2 : -0.1, isTruck ? 1.75 : 1.32, 0);
    car.add(cab);

    if (isTruck) {
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.2, 2.02), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55 }));
      cargo.position.set(-1.15, 2.05, 0);
      car.add(cargo);
    }

    for (const sz of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.34), headMat);
      hl.position.set(len / 2 + 0.04, 0.76, sz);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.38), tailMat);
      tl.position.set(-len / 2 - 0.03, 0.76, sz);
      car.add(hl, tl);
    }
    const beam = createVolumetricCone(1.5, 6.2, 0xfff1c4, 0.08);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(len / 2 + 0.15, 0.72, 0);
    car.add(beam);

    car.rotation.y = dir > 0 ? 0 : Math.PI;
    const laneZ = dir > 0 ? roadZ + 2.6 : roadZ - 2.6;
    const startX = -95 + i * 24;
    car.position.set(startX, 0, laneZ);
    scene.add(car);
    traffic.push({ group: car, dir, speed: isTruck ? 10.5 : 14 + rnd() * 5 });
  }

  // --- Feine Staubpartikel in den Lichtkegeln ---
  const moteCount = 650;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (rnd() - 0.5) * 66 + 10;
    motePos[i * 3 + 1] = 0.6 + rnd() * 6.5;
    motePos[i * 3 + 2] = (rnd() - 0.5) * 44;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const dust = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffdfad, size: 0.09, transparent: true, opacity: 0.42, depthWrite: false })
  );
  scene.add(dust);

  function isBuildableCell(gx, gz, bigHallUnlocked) {
    const inStart = gx >= -10 && gx <= 10 && gz >= -6 && gz <= 14;
    const inBig = bigHallUnlocked && gx >= 14 && gx <= 38 && gz >= -6 && gz <= 16;
    if (!inStart && !inBig) return false;

    if (Math.hypot(gx - boreholePos.x, gz - boreholePos.z) < 2.55) return false;
    if (Math.hypot(gx - drillTerminalPos.x, gz - drillTerminalPos.z) < 1.35) return false;
    if (Math.hypot(gx - shippingPos.x, gz - shippingPos.z) < 1.9) return false;
    if (Math.hypot(gx - workbenchPos.x, gz - workbenchPos.z) < 2.0) return false;
    if (Math.abs(gx) <= 2 && gz <= -6) return false;
    if (Math.hypot(gx - dronePadPos.x, gz - dronePadPos.z) < 2.2) return false;
    return true;
  }

  let doorProgress = 0;
  function update(dt, elapsed, bigHallUnlocked = false, drillAnim = 0) {
    for (const t of traffic) {
      t.group.position.x += t.dir * t.speed * dt;
      if (t.dir > 0 && t.group.position.x > 106) t.group.position.x = -106;
      if (t.dir < 0 && t.group.position.x < -106) t.group.position.x = 106;
    }

    const targetDoor = bigHallUnlocked ? 1 : 0;
    doorProgress += (targetDoor - doorProgress) * Math.min(1, dt * 3.5);
    hallDoorMesh.position.y = 2.3 + doorProgress * 4.7;
    if (bigHallUnlocked) {
      hallDoorCollider.minX = 9999;
      hallDoorCollider.maxX = 9999;
    }

    const spinSpeed = drillAnim > 0.05 ? 11.5 : 0.6;
    mainAuger.rotation.y += dt * spinSpeed;
    mainAuger.position.y = 2.6 - drillAnim * 1.45 + Math.sin(elapsed * 22) * (drillAnim * 0.04);

    holoDrone.rotation.y = elapsed * 0.9;
    holoDrone.position.y = 1.55 + Math.sin(elapsed * 2.2) * 0.08;
    for (const r of holoDrone.userData.rotors || []) {
      r.rotation.y += dt * 14;
    }

    padRing.material.opacity = 0.55 + Math.sin(elapsed * 2.6) * 0.3;
    dust.position.y = Math.sin(elapsed * 0.25) * 0.25;
  }

  return {
    scene,
    spawn: { x: 0, z: -4.2, yaw: Math.PI },
    playerBounds: { minX: -40.5, maxX: 40.5, minZ: -29.5, maxZ: 28.5 },
    colliders,
    hallDoorCollider,
    boreholePos,
    boreholeRadius,
    drillTerminalPos,
    shippingPos,
    workbenchPos,
    shopPos,
    shopCounterPos,
    dronePadPos,
    isBuildableCell,
    updateDrillDisplay,
    update,
  };
}
