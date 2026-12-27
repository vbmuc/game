// ============================================================
// ScrapSort — Helfer: sichtbare Menschen, die für dich graben
// ============================================================

import * as THREE from 'three';
import { BEACH_FINDS, HELPER_ZONES, ITEMS, pickWeighted } from './data.js';
import { distanceTo, floorAt, hitsAny, moveAround } from './collide.js';
import { createItemModel, enableShadows } from './models.js';

const std = (color, roughness = 0.7) => new THREE.MeshStandardMaterial({ color, roughness });

export function createPerson(seed) {
  const g = new THREE.Group();
  const skin = std([0xf1c7a3, 0xd9a06f, 0xa86b45, 0xf5d5b8][seed % 4]);
  const shirt = std([0xef4444, 0x0ea5e9, 0x22c55e, 0xf59e0b, 0x8b5cf6, 0xec4899][seed % 6]);
  const pants = std([0x1e3a5f, 0x44403c, 0x0f766e][seed % 3]);
  const part = (parent, geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const limb = (x, y, len, r, mat) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    part(pivot, new THREE.CapsuleGeometry(r, len, 4, 8), mat, 0, -len / 2 - r * 0.5, 0);
    g.add(pivot);
    return pivot;
  };
  const legs = [limb(-0.13, 0.82, 0.6, 0.1, pants), limb(0.13, 0.82, 0.6, 0.1, pants)];
  const body = new THREE.Group();
  body.position.y = 0.82;
  g.add(body);
  part(body, new THREE.CapsuleGeometry(0.24, 0.32, 6, 12), shirt, 0, 0.35, 0);
  part(body, new THREE.SphereGeometry(0.2, 18, 14), skin, 0, 0.86, 0);
  for (const x of [-0.07, 0.07]) part(body, new THREE.SphereGeometry(0.025, 8, 8), std(0x111827), x, 0.89, 0.185);
  part(body, new THREE.CylinderGeometry(0.34, 0.34, 0.03, 20), std(0xe9c46a), 0, 0.99, 0);
  part(body, new THREE.CylinderGeometry(0.14, 0.19, 0.14, 16), std(0xe9c46a), 0, 1.06, 0);
  const arms = [limb(-0.32, 1.36, 0.44, 0.07, skin), limb(0.32, 1.36, 0.44, 0.07, skin)];

  const shovel = new THREE.Group();
  shovel.position.y = -0.58;
  part(shovel, new THREE.CylinderGeometry(0.022, 0.022, 0.8, 8), std(0x8a5a34), 0, -0.2, 0.12);
  part(shovel, new THREE.BoxGeometry(0.2, 0.26, 0.03), std(0x9aa4b2, 0.3), 0, -0.68, 0.12);
  arms[1].add(shovel);
  enableShadows(g);
  return { group: g, legs, arms, body };
}

const RADIUS = 0.3;
const zoneOf = (h) => HELPER_ZONES[h.zone] || HELPER_ZONES.near;
const walkSpeed = (h) => 4.4 + h.level * 0.5;
const digTime = (h) => (6.5 - h.level * 0.8) / h.speed;
// Chance auf einen zweiten und danach auf einen dritten Fund im selben Loch
const secondChance = (h) => Math.min(1, zoneOf(h).extra + h.level * 0.12);
const thirdChance = (h) => h.level * 0.1;

// Welche Funde sind für Können (Stufe), Gespür und Gebiet möglich?
function findPool(h) {
  const luck = zoneOf(h).luck + h.luck + h.level * 0.1;
  return BEACH_FINDS.filter((f) => f.tier <= h.level + 2).map((f) => ({ id: f.id, weight: f.weight + f.proWeight * luck }));
}

function rollFinds(h) {
  const n = Math.random() >= secondChance(h) ? 1 : Math.random() >= thirdChance(h) ? 2 : 3;
  return Array.from({ length: n }, () => pickWeighted(findPool(h)).id);
}

// Ehrliche Schätzung fürs Büro: Hin- und Rückweg, Graben, Mehrfachfunde
export function helperForecast(h, home) {
  const z = zoneOf(h);
  let path = 0;
  for (let i = 0; i < 100; i++) {
    const x = z.minX + ((i % 10) + 0.5) * 0.1 * (z.maxX - z.minX);
    const y = z.minZ + (Math.floor(i / 10) + 0.5) * 0.1 * (z.maxZ - z.minZ);
    path += Math.hypot(x - home.x, y - home.z) / 100;
  }
  const seconds = (2 * path * 1.03) / walkSpeed(h) + digTime(h);
  const perHole = 1 + secondChance(h) * (1 + thirdChance(h));
  const finds = (60 / seconds) * perHole;
  const pool = findPool(h);
  const sum = pool.reduce((a, f) => a + f.weight, 0);
  return { finds, value: (finds * pool.reduce((a, f) => a + f.weight * ITEMS[f.id].value, 0)) / sum };
}

export function createHelperCrew({ scene, getHeight, colliders, home, onDeliver, canDig, onDigStrike }) {
  const crew = new Map();

  const blocked = (x, z) => hitsAny(colliders, x, z, 0.6);

  function randomSpot(zoneId) {
    const z = HELPER_ZONES[zoneId] || HELPER_ZONES.near;
    let p = { x: z.minX, z: z.minZ };
    for (let i = 0; i < 20; i++) {
      p = { x: z.minX + Math.random() * (z.maxX - z.minX), z: z.minZ + Math.random() * (z.maxZ - z.minZ) };
      if (!blocked(p.x, p.z)) break;
    }
    return p;
  }

  function sync(helpers) {
    for (const [id, c] of crew) {
      if (!helpers.some((h) => h.id === id)) {
        scene.remove(c.mesh.group);
        crew.delete(id);
      }
    }
    helpers.forEach((h, i) => {
      if (crew.has(h.id)) return;
      const mesh = createPerson(h.look);
      const x = home.x + (i % 4) * 0.9;
      const z = home.z + Math.floor(i / 4) * 0.9;
      mesh.group.position.set(x, getHeight(x, z), z);
      scene.add(mesh.group);
      crew.set(h.id, { mesh, mode: 'choose', target: null, t: 0, carry: null, strike: 0, side: 1, best: Infinity, stuck: 0 });
    });
  }

  function walk(c, target, speed, dt) {
    const p = c.mesh.group.position;
    const dx = target.x - p.x;
    const dz = target.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.35) {
      c.goal = null;
      return true;
    }
    // Neues Ziel oder näher dran als je zuvor: alles gut, sonst steckt er fest
    if (c.goal !== target.x + target.z || d < c.best - 0.3) {
      c.goal = target.x + target.z;
      c.best = d;
      c.stuck = 0;
    } else c.stuck += dt;

    const step = Math.min(d, speed * dt);
    const aim = Math.atan2(dx, dz);
    let dir = aim;
    if (c.stuck > 6) {
      // Notlösung: geradewegs hindurch, damit niemand für immer hängen bleibt
      p.x += Math.sin(aim) * step;
      p.z += Math.cos(aim) * step;
    } else {
      dir = steer(c, p, aim, Math.min(d, 1.1));
      moveAround(colliders, p, Math.sin(dir) * step, Math.cos(dir) * step, RADIUS, p.y);
    }
    p.y = floorAt(colliders, p.x, p.z, 0.1, p.y, getHeight(p.x, p.z));
    const turn = Math.atan2(Math.sin(dir - c.mesh.group.rotation.y), Math.cos(dir - c.mesh.group.rotation.y));
    c.mesh.group.rotation.y += turn * Math.min(1, dt * 10);
    return false;
  }

  // Schaut voraus und weicht zur Seite aus, die zuletzt frei war
  function steer(c, p, aim, look) {
    const near = colliders.filter((k) => distanceTo(k, p.x, p.z) < look + RADIUS && !(k.top < p.y + 0.35));
    const free = (a) => [0.45, 1].every((f) => !hitsAny(near, p.x + Math.sin(a) * look * f, p.z + Math.cos(a) * look * f, RADIUS + 0.05));
    if (!near.length || free(aim)) return aim;
    for (let k = 1; k <= 8; k++) {
      for (const side of [c.side, -c.side]) {
        // Erst nach einer Weile die andere Seite versuchen, sonst pendelt er
        if (side !== c.side && k < 5) continue;
        const a = aim + side * k * 0.35;
        if (!free(a)) continue;
        c.side = side;
        return a;
      }
    }
    return aim;
  }

  function update(dt, elapsed, helpers) {
    for (const h of helpers) {
      const c = crew.get(h.id);
      if (!c) continue;
      const { legs, arms, body, group } = c.mesh;
      let walking = false;
      let digging = false;
      const speed = walkSpeed(h);

      if (h.paused || !canDig()) {
        walking = !walk(c, { x: home.x + (h.look % 5) * 0.7, z: home.z }, speed, dt);
        c.mode = c.carry ? 'deliver' : 'choose';
      } else if (c.mode === 'choose') {
        c.target = randomSpot(h.zone);
        c.zone = h.zone;
        c.mode = 'go';
      } else if (c.mode === 'go') {
        walking = true;
        if (c.zone !== h.zone) c.mode = 'choose';
        else if (walk(c, c.target, speed, dt)) {
          c.mode = 'dig';
          c.t = 0;
          c.strike = 0;
        }
      } else if (c.mode === 'dig') {
        digging = true;
        c.t += dt;
        const strike = Math.floor(c.t / 0.5);
        if (strike > c.strike) {
          c.strike = strike;
          onDigStrike(group.position);
        }
        if (c.t >= digTime(h)) {
          c.carry = rollFinds(h);
          c.carryMesh = new THREE.Group();
          c.carry.forEach((id, i) => {
            const m = createItemModel(id);
            m.position.set(0, 1.0 + i * 0.28, 0.42);
            c.carryMesh.add(m);
          });
          group.add(c.carryMesh);
          c.mode = 'deliver';
        }
      } else if (c.mode === 'deliver') {
        walking = true;
        if (walk(c, home, speed, dt)) {
          if (c.carry) c.carry.forEach((id) => onDeliver(id, h));
          if (c.carryMesh) group.remove(c.carryMesh);
          c.carry = null;
          c.carryMesh = null;
          c.mode = 'choose';
        }
      }

      const swing = walking ? Math.sin(elapsed * (5 + speed * 1.1) + h.look) * 0.6 : 0;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      const chop = digging ? Math.sin(elapsed * 12.6) : 0;
      body.rotation.x = digging ? 0.38 + chop * 0.14 : 0;
      arms[0].rotation.x = digging ? -0.9 + chop * 0.5 : -swing * 0.8;
      arms[1].rotation.x = digging ? -0.9 + chop * 0.6 : c.carry ? -1.2 : swing * 0.8;
      if (c.carry) arms[0].rotation.x = -1.2;
    }
  }

  return { sync, update, positions: () => Array.from(crew.values(), (c) => c.mesh.group.position) };
}
