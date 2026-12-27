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

    // Helle Lichtstreifen als Reflexions-Anker für nassen Asphalt & Metall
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
  } catch {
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

  // Himmel & Licht (sonniger Küstenmorgen)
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

  const sandPbr = textures?.sand ? clonePBR(textures.sand, 22, 18) : null;
  const sandMat = new THREE.MeshStandardMaterial({
    color: sandPbr ? 0xfbf2dc : 0xe5cca0,
    map: sandPbr?.map || null,
    normalMap: sandPbr?.normalMap || null,
    roughnessMap: sandPbr?.roughnessMap || null,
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
  const woodPbr = textures?.wood ? clonePBR(textures.wood, 2, 6) : null;
  const woodMat = new THREE.MeshStandardMaterial({
    color: woodPbr ? 0xffffff : 0x9b724d,
    map: woodPbr?.map || null,
    normalMap: woodPbr?.normalMap || null,
    roughnessMap: woodPbr?.roughnessMap || null,
    roughness: woodPbr ? 1.0 : 0.84,
  });
  const pierGroup = new THREE.Group();
  const pierX = -8.0;
  const pierDeckY = 0.62;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 15.5), woodMat);
  deck.position.set(pierX, pierDeckY - 0.08, -7.25);
  pierGroup.add(deck);

  // Rampe vom Sand auf den Steg (z = 0.5 -> z = 3.2)
  const rampLen = 3.1;
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, rampLen), woodMat);
  ramp.position.set(pierX, 0.48, 1.85);
  ramp.rotation.x = 0.11;
  pierGroup.add(ramp);

  // Pfähle & Seile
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
  // Geländer-Seile
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc9b38c, roughness: 0.95 });
  for (const ox of [-1.52, 1.52]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 14.5, 8), ropeMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(pierX + ox, 1.24, -7.25);
    pierGroup.add(rail);
  }
  // Laterne am Stegende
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

  // Theke (Richtung +Z offen zum Spieler)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 0.85), woodMat);
  counter.position.set(0, 0.68, 1.25);
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(5.05, 0.1, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  counterTop.position.set(0, 1.22, 1.25);
  kiosk.add(counter, counterTop);

  // Gestreifte Markise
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

  // Kleine Kasse & Kisten auf der Theke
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
  const rockPbr = textures?.rock ? clonePBR(textures.rock, 1, 1) : null;
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x8f8a80,
    map: rockPbr?.map || null,
    normalMap: rockPbr?.normalMap || null,
    roughnessMap: rockPbr?.roughnessMap || null,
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

  // Wellen-Animation
  function update(dt, elapsed) {
    // Ozean sanft wellen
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

    // Boot & Boje schaukeln
    boat.position.y = 0.12 + Math.sin(elapsed * 1.1) * 0.15;
    boat.rotation.z = Math.sin(elapsed * 0.9) * 0.05;
    boat.rotation.x = Math.cos(elapsed * 1.2) * 0.03;

    buoy.position.y = 0.06 + Math.sin(elapsed * 1.8) * 0.18;
    buoy.rotation.z = Math.sin(elapsed * 1.4) * 0.12;
    buoyLight.material.emissiveIntensity = Math.sin(elapsed * 3.5) > 0.2 ? 2.2 : 0.35;

    // Palmenkronen im Wind
    for (const p of palmCrowns) {
      p.group.rotation.z = Math.sin(elapsed * 1.3 + p.phase) * 0.045;
      p.group.rotation.x = Math.cos(elapsed * 0.95 + p.phase) * 0.03;
    }

    // Möwen
    for (const g of gulls) {
      const a = elapsed * g.speed + g.phase;
      g.group.position.set(Math.cos(a) * g.radius, g.height + Math.sin(elapsed * 1.2 + g.phase) * 0.7, -14 + Math.sin(a) * (g.radius * 0.65));
      g.group.rotation.y = -a;
      const flap = Math.sin(elapsed * 6.5 + g.phase) * 0.38;
      g.wingL.rotation.y = flap;
      g.wingR.rotation.y = -flap;
    }

    // Start-Relikt glitzern lassen
    if (starterPickup.visible) {
      relicMesh.rotation.y = elapsed * 1.8;
      relicMesh.position.y = 0.32 + Math.sin(elapsed * 2.8) * 0.1;
      const pulse = 1.0 + Math.sin(elapsed * 3.4) * 0.18;
      haloRing.scale.setScalar(pulse);
    }
  }

  function getSurface(x, z) {
    // Holzsteg inkl. Rampe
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

  // Twilight-Himmel
  scene.add(createSkyDome('#07101f', '#172742', '#4a3531', new THREE.Vector3(-0.35, 0.14, -1), '#ff9c54'));

  // Beleuchtung (warmes Industrielicht gegen kühlen Abendhimmel)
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
  const asphaltPbr = textures?.asphalt ? clonePBR(textures.asphalt, 18, 14) : null;
  const yardMat = new THREE.MeshStandardMaterial({
    color: asphaltPbr ? 0xcfd6de : 0x2f343c,
    map: asphaltPbr?.map || null,
    normalMap: asphaltPbr?.normalMap || null,
    roughnessMap: asphaltPbr?.roughnessMap || null,
    roughness: asphaltPbr ? 1.0 : 0.72,
    metalness: 0.12,
    envMapIntensity: 1.35,
  });

  const roadPbr = textures?.asphalt ? clonePBR(textures.asphalt, 24, 3) : null;
  const roadMat = new THREE.MeshStandardMaterial({
    color: roadPbr ? 0xb8c0cc : 0x22262e,
    map: roadPbr?.map || null,
    normalMap: roadPbr?.normalMap || null,
    roughnessMap: roadPbr?.roughnessMap || null,
    roughness: roadPbr ? 1.0 : 0.55,
    metalness: 0.15,
    envMapIntensity: 1.6,
  });

  const concretePbr = textures?.concrete ? clonePBR(textures.concrete, 6, 6) : null;
  const hallFloorMat = new THREE.MeshStandardMaterial({
    color: concretePbr ? 0xbcc2c8 : 0x565c64,
    map: concretePbr?.map || null,
    normalMap: concretePbr?.normalMap || null,
    roughnessMap: concretePbr?.roughnessMap || null,
    roughness: concretePbr ? 1.0 : 0.85,
    metalness: 0.08,
  });

  const brickPbr = textures?.brick ? clonePBR(textures.brick, 4, 2) : null;
  const brickMat = new THREE.MeshStandardMaterial({
    color: brickPbr ? 0xe6d6cb : 0x7b4c3d,
    map: brickPbr?.map || null,
    normalMap: brickPbr?.normalMap || null,
    roughnessMap: brickPbr?.roughnessMap || null,
    roughness: brickPbr ? 1.0 : 0.9,
    metalness: 0.02,
  });

  const steelPbr = textures?.rustMetal ? clonePBR(textures.rustMetal, 2, 2) : null;
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    map: steelPbr?.map || null,
    normalMap: steelPbr?.normalMap || null,
    roughnessMap: steelPbr?.roughnessMap || null,
    roughness: steelPbr ? 1.0 : 0.48,
    metalness: 0.82,
  });

  const hazardPbr = textures?.hazard ? clonePBR(textures.hazard, 4, 1) : null;
  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardPbr?.map || null,
    roughnessMap: hazardPbr?.roughnessMap || null,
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

  // Hauptstraße entlang X bei Z = -38
  const roadZ = -38;
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 11.4), roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.0, roadZ);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  // Gestrichelte Mittellinie + Randlinien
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

  // Halbtransparente Zaungitter oben auf Beton-Rand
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
  workshopFloorShape.moveTo(-12, -16); // -Y im 2D Shape -> +Z nach Rotation
  workshopFloorShape.lineTo(12, -16);
  workshopFloorShape.lineTo(12, 8);
  workshopFloorShape.lineTo(-12, 8);
  workshopFloorShape.closePath();

  // Loch bei (x=0, z=6) -> Shape-Koordinate (0, -6)
  const holePath = new THREE.Path();
  const boreholePos = { x: 0, z: 6 };
  const boreholeRadius = 2.35;
  holePath.absarc(boreholePos.x, -boreholePos.z, boreholeRadius, 0, Math.PI * 2, true);
  workshopFloorShape.holes.push(holePath);

  const wsFloorGeo = new THREE.ShapeGeometry(workshopFloorShape, 36);
  wsFloorGeo.rotateX(-Math.PI / 2);
  // UV skalieren für saubere Kachelung
  const wsUv = wsFloorGeo.attributes.uv;
  for (let i = 0; i < wsUv.count; i++) {
    wsUv.setXY(i, wsUv.getX(i) * 0.12, wsUv.getY(i) * 0.12);
  }
  const wsFloor = new THREE.Mesh(wsFloorGeo, hallFloorMat);
  wsFloor.position.y = 0.02;
  wsFloor.receiveShadow = true;
  scene.add(wsFloor);

  // Hilfsfunktion: Wand + optionaler Collider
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

  // Start-Werkstatt Wände (Höhe 6.2 m)
  addWall(-8.1, 3.1, -8, 7.8, 6.2, 0.5);  // Nord links
  addWall(8.1, 3.1, -8, 7.8, 6.2, 0.5);   // Nord rechts
  addWall(0, 5.3, -8, 8.6, 1.8, 0.5, steelMat, false); // Sturz über Einfahrt
  addWall(0, 3.1, 16, 24.5, 6.2, 0.5);    // Süd
  addWall(-12, 3.1, 4, 0.5, 6.2, 24.5);   // West
  // Ostwand mit Durchgang Z: [0, 8] zur Großen Fabrikhalle
  addWall(12, 3.1, -4, 0.5, 6.2, 8.2);
  addWall(12, 3.1, 12, 0.5, 6.2, 8.2);
  addWall(12, 5.4, 4, 0.5, 1.6, 8.4, steelMat, false);

  // Dach Start-Werkstatt + Stahlträger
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
      new THREE.BoxGeometry(1.9, 0.14, 0.3
