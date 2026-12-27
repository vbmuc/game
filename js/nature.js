// ============================================================
// ScrapSort: Palmen, Gras und Stranddeko
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function geometryFrom(positions, colors) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Ein gebogener Palmwedel aus vielen einzelnen Blättchen
function addFrond(pos, col, angle, length, lift, rnd) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const spine = (t) => [t * length, Math.sin(t * Math.PI * 0.6) * lift - t * t * 1.7, 0];
  const push = (p, c) => {
    pos.push(p[0] * cos - p[2] * sin, p[1], p[0] * sin + p[2] * cos);
    col.push(c.r, c.g, c.b);
  };
  const color = new THREE.Color();
  const n = 26;
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const a = spine(t - 0.022);
    const b = spine(t + 0.022);
    const leaf = Math.sin(Math.PI * (t * 0.85 + 0.1)) * 0.95;
    for (const side of [-1, 1]) {
      const tip = [b[0] + leaf * 0.55, b[1] - leaf * (0.3 + rnd() * 0.15), side * leaf];
      color.setHSL(0.29 + rnd() * 0.04, 0.58, 0.24 + t * 0.14 + rnd() * 0.05);
      push(a, color);
      push(b, color);
      push(tip, color);
    }
    // Mittelrippe
    color.setHSL(0.2, 0.45, 0.34);
    const next = spine(t + 1 / n);
    push([a[0], a[1], -0.025], color);
    push([a[0], a[1], 0.025], color);
    push([next[0], next[1], 0], color);
  }
}

function crownGeometry(rnd) {
  const pos = [];
  const col = [];
  for (let f = 0; f < 11; f++) {
    const angle = (f / 11) * Math.PI * 2 + rnd() * 0.35;
    addFrond(pos, col, angle, 2.6 + rnd() * 1.1, f % 2 ? 0.7 + rnd() * 0.3 : 1.35 + rnd() * 0.4, rnd);
  }
  return geometryFrom(pos, col);
}

// Gekrümmter Stamm aus Ringen
function trunkGeometry(height, lean) {
  const parts = [];
  const segments = 16;
  const offset = (t) => lean * t * t;
  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments;
    const r = 0.27 - t * 0.12;
    const seg = new THREE.CylinderGeometry(r * 0.92, r * 1.12, height / segments + 0.04, 10);
    seg.rotateZ(-Math.atan((2 * lean * t) / height));
    seg.translate(offset(t), t * height, 0);
    parts.push(seg);
  }
  return mergeGeometries(parts);
}

function grassGeometry(rnd) {
  const pos = [];
  const col = [];
  const color = new THREE.Color();
  for (let b = 0; b < 22; b++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 0.22;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const h = 0.35 + rnd() * 0.5;
    const bend = 0.12 + rnd() * 0.3;
    const w = 0.018;
    const px = -Math.sin(a) * w;
    const pz = Math.cos(a) * w;
    const mx = bx + Math.cos(a) * bend * 0.35;
    const mz = bz + Math.sin(a) * bend * 0.35;
    const tip = [bx + Math.cos(a) * bend, h * 0.92, bz + Math.sin(a) * bend];
    const points = [
      [bx - px, 0, bz - pz], [bx + px, 0, bz + pz], [mx + px * 0.7, h * 0.65, mz + pz * 0.7],
      [bx - px, 0, bz - pz], [mx + px * 0.7, h * 0.65, mz + pz * 0.7], [mx - px * 0.7, h * 0.65, mz - pz * 0.7],
      [mx - px * 0.7, h * 0.65, mz - pz * 0.7], [mx + px * 0.7, h * 0.65, mz + pz * 0.7], tip,
    ];
    for (const p of points) {
      pos.push(p[0], p[1], p[2]);
      color.setHSL(0.19 + rnd() * 0.05, 0.42, 0.27 + (p[1] / h) * 0.28);
      col.push(color.r, color.g, color.b);
    }
  }
  return geometryFrom(pos, col);
}

export function decorateBeach(scene, { rnd, getHeight, colliders, isBuilt }) {
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.95 });
  const nutMat = new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: 0.8 });
  const nutGeo = new THREE.SphereGeometry(0.19, 12, 10);

  // Freie Flächen: Startpunkt, Kiosk und Steg
  const isFree = (x, z) =>
    !isBuilt(x, z) && Math.hypot(x, z - 9) > 6 && Math.hypot(x - 10, z - 8) > 6 && !(Math.abs(x + 8) < 4 && z < 7);

  // --- Palmen ---
  const variants = [0, 1, 2].map((i) => {
    const height = 5.2 + i * 0.9;
    const lean = 0.7 + i * 0.45;
    return { height, lean, trunk: trunkGeometry(height, lean), crown: crownGeometry(rnd) };
  });
  const spots = [[-16, 11], [-19, 17], [-6, 19], [0.5, 22.5], [17, 13], [22, 18], [15, 22], [-24, 9], [24, 7], [-12, 23]];
  for (let tries = 0; spots.length < 48 && tries < 600; tries++) {
    const x = (rnd() - 0.5) * 136;
    const z = 6 + rnd() * 64;
    if (isFree(x, z) && spots.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 6)) spots.push([x, z]);
  }
  const crowns = [];
  spots.filter(([x, z]) => !isBuilt(x, z)).forEach(([x, z], i) => {
    const v = variants[i % variants.length];
    const palm = new THREE.Group();
    palm.position.set(x, getHeight(x, z) - 0.1, z);
    palm.rotation.y = rnd() * Math.PI * 2;
    const trunk = new THREE.Mesh(v.trunk, trunkMat);
    const crown = new THREE.Group();
    crown.position.set(v.lean, v.height, 0);
    crown.add(new THREE.Mesh(v.crown, leafMat));
    for (let n = 0; n < 4; n++) {
      const nut = new THREE.Mesh(nutGeo, nutMat);
      nut.position.set(Math.cos(n * 1.6) * 0.24, -0.22, Math.sin(n * 1.6) * 0.24);
      crown.add(nut);
    }
    palm.add(trunk, crown);
    palm.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    scene.add(palm);
    crowns.push({ crown, phase: rnd() * Math.PI * 2 });
    colliders.push({ x, z, r: 0.29 });
  });

  // --- Gras, Muscheln, Kiesel und Seesterne ---
  const dummy = new THREE.Object3D();
  function scatter(geometry, material, count, minZ, maxZ, lift, scale) {
    const inst = new THREE.InstancedMesh(geometry, material, count);
    for (let i = 0; i < count; i++) {
      const x = (rnd() - 0.5) * 140;
      const z = minZ + rnd() * (maxZ - minZ);
      dummy.position.set(x, getHeight(x, z) + lift, z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.setScalar(isBuilt(x, z) || Math.hypot(x - 4, z - 19) < 1.7 ? 0 : scale * (0.65 + rnd() * 0.8));
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.receiveShadow = true;
    scene.add(inst);
  }

  scatter(grassGeometry(rnd), leafMat, 700, 17, 82, -0.03, 1.1);

  const shell = new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  shell.scale(1.2, 0.5, 1);
  scatter(shell, new THREE.MeshStandardMaterial({ color: 0xfbe9dc, roughness: 0.35 }), 260, -0.8, 18, 0.01, 1);

  const pebble = new THREE.DodecahedronGeometry(0.07, 0);
  pebble.scale(1.3, 0.55, 1);
  scatter(pebble, new THREE.MeshStandardMaterial({ color: 0x8f877a, roughness: 0.85 }), 420, -1.5, 30, 0.01, 1);

  const arms = [];
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.ConeGeometry(0.055, 0.22, 6);
    arm.translate(0, 0.11, 0);
    arm.rotateX(Math.PI / 2);
    arm.scale(1, 0.45, 1);
    arm.rotateY((i / 5) * Math.PI * 2);
    arms.push(arm);
  }
  scatter(mergeGeometries(arms), new THREE.MeshStandardMaterial({ color: 0xe8662f, roughness: 0.7 }), 40, -0.9, 8, 0.035, 1);

  // --- Sonnenschirme ---
  for (const [x, z, color] of [[17, 4, 0xe11d48], [-18, 4, 0x0ea5e9], [34, 9, 0xf59e0b], [-38, 14, 0x22c55e]]) {
    const set = new THREE.Group();
    set.position.set(x, getHeight(x, z), z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 8), trunkMat);
    pole.position.y = 1.25;
    set.add(pole);
    colliders.push({ x, z, r: 0.05 });
    for (let i = 0; i < 8; i++) {
      const slice = new THREE.Mesh(
        new THREE.ConeGeometry(1.6, 0.6, 3, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4),
        new THREE.MeshStandardMaterial({ color: i % 2 ? color : 0xfafaf5, roughness: 0.75, side: THREE.DoubleSide })
      );
      slice.position.y = 2.6;
      slice.castShadow = true;
      set.add(slice);
    }
    const towel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 2.1), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
    towel.position.set(1.5, 0.06, 0.4);
    set.add(towel);
    scene.add(set);
  }

  // --- Altes Schiffswrack weit hinten rechts ---
  const wreck = new THREE.Group();
  const wx = 48;
  const wz = 20;
  wreck.position.set(wx, getHeight(wx, wz), wz);
  wreck.rotation.set(0, 0.5, 0.16);
  const plank = new THREE.MeshStandardMaterial({ color: 0x5a3d27, roughness: 0.95 });
  const ribs = [];
  // Zwischen den Rippen ist genug Platz zum Hindurchgehen
  for (let i = -4; i <= 4; i += 2) {
    const radius = 2.2 - Math.abs(i) * 0.2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.14, 8, 18, Math.PI), plank);
    rib.rotation.set(Math.PI, Math.PI / 2, 0);
    rib.position.set(i * 0.9, 1.7, 0);
    wreck.add(rib);
    ribs.push({ rib, radius });
  }
  const keel = new THREE.Mesh(new THREE.BoxGeometry(9, 0.35, 0.45), plank);
  keel.position.y = 0.1;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 5.5, 10), plank);
  mast.position.set(1, 2.6, 0);
  mast.rotation.z = -0.3;
  wreck.add(keel, mast);
  wreck.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  scene.add(wreck);
  // Kleine Kreise genau entlang von Rippen, Kiel und Mast
  wreck.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  const follow = (mesh, local, r, thick, tall) => {
    mesh.localToWorld(p.copy(local));
    const ground = getHeight(p.x, p.z);
    if (p.y + thick < ground + 0.05 || p.y - thick > ground + 1.85) return;
    colliders.push({ x: p.x, z: p.z, r, top: tall ? undefined : p.y + thick });
  };
  for (const { rib, radius } of ribs) {
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI;
      follow(rib, new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0), 0.14, 0.14);
    }
  }
  for (let k = 0; k <= 24; k++) follow(keel, new THREE.Vector3(-4.35 + k * 0.3625, 0, 0), 0.24, 0.175);
  for (let y = -2.7; y < 2.7; y += 0.2) follow(mast, new THREE.Vector3(0, y, 0), 0.18, 0.05, true);

  // --- Dichter Wald hinter der Grenze, damit die Insel nicht einfach aufhört ---
  const outside = () => {
    for (;;) {
      const x = (rnd() - 0.5) * 310;
      const z = 1 + rnd() * 165;
      if (Math.abs(x) > 73.5 || z > 77.5) return [x, z];
    }
  };
  function place(inst, i, x, y, z, turn, scale) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, turn, 0);
    dummy.scale.setScalar(isBuilt(x, z) ? 0 : scale);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  variants.forEach((v) => {
    const count = 170;
    const trunks = new THREE.InstancedMesh(v.trunk, trunkMat, count);
    const tops = new THREE.InstancedMesh(v.crown, leafMat, count);
    for (let i = 0; i < count; i++) {
      const [x, z] = outside();
      const y = getHeight(x, z) - 0.2;
      const turn = rnd() * Math.PI * 2;
      const s = 0.8 + rnd() * 0.7;
      place(trunks, i, x, y, z, turn, s);
      place(tops, i, x + Math.cos(turn) * v.lean * s, y + v.height * s, z - Math.sin(turn) * v.lean * s, turn, s);
    }
    scene.add(trunks, tops);
  });
  const bushGeo = crownGeometry(rnd);
  bushGeo.scale(0.55, 0.55, 0.55);
  const bushes = new THREE.InstancedMesh(bushGeo, leafMat, 900);
  for (let i = 0; i < 900; i++) {
    // Die ersten 300 Büsche stehen direkt an der Grenze
    let [x, z] = outside();
    if (i < 100) [x, z] = [-73.5 - rnd() * 3, rnd() * 78];
    else if (i < 200) [x, z] = [73.5 + rnd() * 3, rnd() * 78];
    else if (i < 300) [x, z] = [(rnd() - 0.5) * 150, 77.5 + rnd() * 3];
    place(bushes, i, x, getHeight(x, z) + 0.35, z, rnd() * Math.PI * 2, 0.7 + rnd() * 0.8);
  }
  scene.add(bushes);

  // Grüne Berge am Horizont
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3f7a4a, roughness: 1 });
  const hillGeo = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  for (const [x, z, r, h] of [[-150, 40, 45, 26], [-140, 120, 55, 34], [-70, 170, 60, 30], [20, 185, 70, 42], [105, 165, 55, 32], [150, 100, 50, 36], [152, 30, 40, 22]]) {
    const hill = new THREE.Mesh(hillGeo, hillMat);
    hill.position.set(x, -1, z);
    hill.scale.set(r, h, r);
    scene.add(hill);
  }

  return (elapsed) => {
    for (const p of crowns) {
      p.crown.rotation.z = Math.sin(elapsed * 1.2 + p.phase) * 0.05;
      p.crown.rotation.x = Math.cos(elapsed * 0.9 + p.phase) * 0.035;
    }
  };
}
