// ============================================================
// ScrapSort: Animationen und Effekte
// ============================================================

import * as THREE from 'three';

function std(color, roughness = 0.6, metalness = 0.1) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

// Schaufel für die Grab-Animation (zeigt nach vorne unten)
export function createShovel() {
  const g = new THREE.Group();
  const wood = std(0x8a5a34, 0.7);
  const steel = std(0x9aa4b2, 0.3, 0.85);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), wood);
  shaft.rotation.x = Math.PI / 2;
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.014, 8, 18), wood);
  grip.position.z = 0.36;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.22), steel);
  blade.position.z = -0.41;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.09, 4), steel);
  tip.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  tip.scale.set(1, 1, 0.12);
  tip.position.z = -0.56;
  g.add(shaft, grip, blade, tip);
  return g;
}

// Fliegende Körner (Sand, Funken, Münzen)
export function createParticles() {
  const list = [];
  const geo = new THREE.BoxGeometry(0.06, 0.06, 0.06);
  const mats = new Map();

  function burst(scene, x, y, z, color, count = 16, power = 2.2) {
    if (!mats.has(color)) mats.set(color, std(color, 0.85));
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(geo, mats.get(color));
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(0.6 + Math.random());
      scene.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * power * 0.6;
      list.push({ mesh, scene, floor: y - 0.05, vx: Math.cos(a) * r, vz: Math.sin(a) * r, vy: power * (0.6 + Math.random()), life: 0.9 });
    }
  }

  function update(dt) {
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      p.vy -= 9.8 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(p.floor, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 7;
      if (p.life <= 0) {
        p.scene.remove(p.mesh);
        list.splice(i, 1);
      }
    }
  }

  return { burst, update };
}

// Ziehende Wolken über dem Strand
export function createClouds(scene) {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0x8fa9bd, emissiveIntensity: 0.45, fog: false });
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const puff = new THREE.Mesh(geo, material);
      puff.position.set((k - 2.5) * 2.4, Math.random() * 1.1, Math.random() * 2);
      const s = 1.6 + Math.random() * 2.1;
      puff.scale.set(s * 1.3, s * 0.65, s);
      cloud.add(puff);
    }
    cloud.position.set(-100 + i * 24 + Math.random() * 10, 27 + Math.random() * 14, -75 - Math.random() * 45);
    scene.add(cloud);
    clouds.push(cloud);
  }
  return (dt) => {
    for (const c of clouds) {
      c.position.x += dt * 0.9;
      if (c.position.x > 115) c.position.x = -115;
    }
  };
}

// Schwebender Pfeil über dem aktuellen Ziel
export function createMarker() {
  const material = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.92, depthTest: false });
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.55, 4), material);
  head.rotation.x = Math.PI;
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.16), material);
  stem.position.y = 0.45;
  head.renderOrder = 999;
  stem.renderOrder = 999;
  g.add(head, stem);
  return g;
}

// Federnder "Plopp" beim Aufstellen (t von 0 bis 1)
export function easeOutBack(t) {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
}
