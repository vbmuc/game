// ============================================================
// ScrapSort — Gebäudehülle: Wände, Fenster, Dach, Technik unter der Decke
// ============================================================

import * as THREE from 'three';
import { WORLD_CONFIG } from './data.js';
import { HALL, GATE, DOOR } from './hall-layout.js';
import { tone } from './hall-batch.js';
import { hazardTexture } from './hall-textures.js';

const { x0, x1, z0, z1, eave, ridge, ridgeZ, divX } = HALL;
const T = 0.4; // Wandstärke
const TRUSSES = [-19.7, -13.6, -7.2, -2, 3.3, 11, 18.5, 25.7];

export function buildShell({ root, b, m, collide, sign }) {
  const white = tone(m.sheet, '#f3f6f7');
  const teal = tone(m.sheet, '#2f93ad');
  const frame = tone(m.matte, '#16455a');
  const steel = tone(m.metal, '#4f6b80');
  const yellow = tone(m.matte, '#f5b90f');
  const black = tone(m.matte, '#22272e');
  const galva = tone(m.metal, '#c4ced6');

  // Wand entlang x (axis 'x') oder z mit Öffnungen { a, b, y: [[unten, oben], ...], door }
  function wall(axis, at, from, to, openings) {
    const put = (paint, a, e, ya, yb, thick = T) => {
      const mid = (a + e) / 2;
      const y = (ya + yb) / 2;
      if (axis === 'x') b.box(paint, e - a, yb - ya, thick, mid, y, at);
      else b.box(paint, thick, yb - ya, e - a, at, y, mid);
    };
    const solid = (a, e) => {
      if (axis === 'x') collide((a + e) / 2, at, e - a, T);
      else collide(at, (a + e) / 2, T, e - a);
    };
    let pos = from;
    let run = from;
    const base = (a, e) => {
      put(teal, a, e, 0, 1.1, T + 0.05);
      put(frame, a, e, 1.1, 1.18, T + 0.1);
      put(frame, a, e, 0, 0.12, T + 0.1);
    };
    for (const o of openings) {
      if (o.a > pos) put(white, pos, o.a, 0, eave);
      let y = 0;
      for (const [ya, yb] of o.y) {
        if (ya > y) put(white, o.a, o.b, y, ya);
        y = yb;
        if (o.door) continue;
        // Rahmen, Sprossen, Scheibe
        put(m.glass, o.a, o.b, ya, yb, 0.05);
        put(frame, o.a - 0.06, o.b + 0.06, ya - 0.08, ya + 0.04, T + 0.12);
        put(frame, o.a - 0.06, o.b + 0.06, yb - 0.04, yb + 0.08, T + 0.12);
        const n = Math.max(2, Math.round((o.b - o.a) / 1.4));
        for (let i = 0; i <= n; i++) {
          const p = o.a + ((o.b - o.a) * i) / n;
          put(frame, p - 0.035, p + 0.035, ya, yb, i % n ? 0.12 : T + 0.12);
        }
        if (yb - ya > 1.6) put(frame, o.a, o.b, (ya + yb) / 2 - 0.03, (ya + yb) / 2 + 0.03, 0.12);
      }
      put(white, o.a, o.b, y, eave);
      if (o.door) {
        base(run, o.a);
        solid(run, o.a);
        run = o.b;
      }
      pos = o.b;
    }
    if (to > pos) put(white, pos, to, 0, eave);
    base(run, to);
    solid(run, to);
  }

  const gate = { a: GATE.x - GATE.w / 2, b: GATE.x + GATE.w / 2, y: [[0, GATE.h]], door: true };
  wall('x', z0, x0, x1, [
    { a: -19, b: -14.2, y: [[1.3, 3.1], [4, 5.7]] },
    { a: -13, b: -8, y: [[4, 5.7]] },
    gate,
    { a: 4, b: 10.2, y: [[3.4, 5.7]] },
    { a: 12, b: 17.8, y: [[3, 5.7]] },
    { a: 19.2, b: 25, y: [[3, 5.7]] },
  ]);
  wall('x', z1, x0, x1, [
    { a: -19, b: -14.2, y: [[4.2, 5.7]] },
    { a: -13, b: -7.9, y: [[4.2, 5.7]] },
    { a: -6.5, b: -2.6, y: [[4.2, 5.7]] },
    { a: -1.4, b: 2.7, y: [[4.2, 5.7]] },
    { a: 12, b: 17.8, y: [[4.2, 5.7]] },
    { a: 19.2, b: 25, y: [[3, 5.7]] },
  ]);
  wall('z', x0, z0, z1, [
    { a: -9, b: -5, y: [[1.3, 3.1], [4, 5.7]] },
    { a: -2, b: 4, y: [[3, 5.7]] },
    { a: 6, b: 12, y: [[3, 5.7]] },
  ]);
  wall('z', x1, z0, z1, [
    { a: -8, b: -2, y: [[2, 5.7]] },
    { a: -0.5, b: 5.5, y: [[2, 5.7]] },
  ]);

  // Giebeldreiecke links und rechts
  for (const x of [x0, x1]) {
    const s = new THREE.Shape();
    s.moveTo(-z0, eave);
    s.lineTo(-z1, eave);
    s.lineTo(-ridgeZ, ridge);
    const geo = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false });
    b.add(white, geo, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(x - T / 2, 0, 0));
  }

  // --- Trennwand zur Großen Halle mit breitem Rolltor ---
  const dA = DOOR.z - DOOR.w / 2;
  const dB = DOOR.z + DOOR.w / 2;
  for (const [a, e] of [[z0 + T / 2, dA], [dB, z1 - T / 2]]) {
    b.box(white, 0.3, eave, e - a, divX, eave / 2, (a + e) / 2);
    b.box(teal, 0.34, 1.1, e - a, divX, 0.55, (a + e) / 2);
    collide(divX, (a + e) / 2, 0.3, e - a);
  }
  b.box(white, 0.3, eave - DOOR.h, DOOR.w, divX, (eave + DOOR.h) / 2, DOOR.z);
  b.box(frame, 0.5, 0.5, DOOR.w, divX, DOOR.h + 0.1, DOOR.z);
  for (const z of [dA, dB]) {
    for (let i = 0; i < 6; i++) b.box(i % 2 ? black : yellow, 0.4, 0.4, 0.16, divX, 0.2 + i * 0.4, z + (z < 0 ? -0.075 : 0.075));
  }

  // --- Dach: helle Platten mit Glasstreifen, darunter Fachwerkbinder ---
  const slopeLen = Math.hypot(ridgeZ - z0, ridge - eave) + 0.5;
  const ang = Math.atan2(ridge - eave, ridgeZ - z0);
  for (const side of [-1, 1]) {
    const zm = ridgeZ + side * ((ridgeZ - z0) / 2 + 0.24);
    const ym = (ridge + eave) / 2 + 0.06;
    const rot = [side * ang, 0, 0];
    const panel = (paint, xa, xb, from, to, thick = 0.1) => {
      // from/to: Anteil vom First (0) bis zur Traufe (1)
      const off = ((from + to) / 2 - 0.5) * slopeLen * side;
      b.box(paint, xb - xa, thick, (to - from) * slopeLen, (xa + xb) / 2, ym - Math.sin(ang) * off * side, zm + Math.cos(ang) * off, rot);
    };
    let x = x0 - 0.4;
    for (let i = 0; i < TRUSSES.length - 1; i++) {
      const a = TRUSSES[i] + 0.9;
      const e = TRUSSES[i + 1] - 0.9;
      panel(white, x, a, 0, 1);
      panel(white, a, e, 0, 0.12);
      panel(white, a, e, 0.82, 1);
      panel(m.glass, a, e, 0.12, 0.82, 0.04);
      for (const f of [0.12, 0.353, 0.587, 0.82]) panel(frame, a, e, f - 0.004, f + 0.004, 0.14);
      const n = Math.round((e - a) / 1.3);
      for (let k = 0; k <= n; k++) panel(frame, a + ((e - a) * k) / n - 0.03, a + ((e - a) * k) / n + 0.03, 0.12, 0.82, 0.12);
      x = e;
    }
    panel(white, x, x1 + 0.4, 0, 1);
    // Traufe mit Regenrinne
    b.box(teal, x1 - x0 + 0.9, 0.34, 0.24, (x0 + x1) / 2, eave + 0.02, side < 0 ? z0 - 0.42 : z1 + 0.42);
  }
  b.box(frame, x1 - x0 + 0.8, 0.16, 0.6, (x0 + x1) / 2, ridge + 0.1, ridgeZ);

  const chordY = eave - 0.05;
  const roofY = (z) => ridge - 0.12 - Math.abs(z - ridgeZ) * Math.tan(ang);
  for (const x of TRUSSES) {
    b.box(steel, 0.16, 0.2, z1 - z0 - T, x, chordY, ridgeZ);
    for (const s of [-1, 1]) b.strut(steel, [x, eave + 0.02, ridgeZ + s * 11.7], [x, ridge - 0.14, ridgeZ], 0.16);
    const zs = [-9.8, -6.8, -3.8, -0.9, 2, 4.9, 7.8, 10.8, 13.8];
    for (let i = 1; i < zs.length - 1; i++) {
      b.strut(steel, [x, chordY, zs[i]], [x, roofY(zs[i]), zs[i]], 0.09);
      const to = zs[i] < ridgeZ ? zs[i + 1] : zs[i - 1];
      if (zs[i] !== ridgeZ) b.strut(steel, [x, chordY, zs[i]], [x, roofY(to), to], 0.08);
    }
    // Stützen mit Anfahrschutz
    if (x === divX) continue;
    const cx = Math.max(x0 + 0.38, Math.min(x1 - 0.38, x));
    for (const [z, open] of [[z0 + 0.36, Math.abs(x - GATE.x) < GATE.w / 2], [z1 - 0.36, false]]) {
      if (open) continue;
      b.box(steel, 0.34, eave, 0.34, cx, eave / 2, z);
      for (let i = 0; i < 4; i++) b.box(i % 2 ? black : yellow, 0.4, 0.28, 0.4, cx, 0.14 + i * 0.28, z);
      collide(cx, z, 0.4, 0.4);
    }
  }
  for (const z of [-7, -2.6, 6.6, 11]) b.box(steel, x1 - x0 - T, 0.12, 0.1, (x0 + x1) / 2, roofY(z), z);

  // --- Technik unter der Decke ---
  // Lüftungskanal mit Auslässen
  b.cyl(galva, 0.36, 44, 3, 5.95, 11.2, { seg: 20, rot: [0, 0, Math.PI / 2] });
  for (let x = -18; x < 25; x += 3) b.cyl(steel, 0.385, 0.08, x, 5.95, 11.2, { seg: 20, rot: [0, 0, Math.PI / 2] });
  for (const x of [-12, -4, 4, 15, 22]) {
    b.box(galva, 0.7, 0.4, 0.4, x, 5.6, 11.0);
    b.box(black, 0.6, 0.02, 0.3, x, 5.39, 11.0);
  }
  // Kabelbühne
  for (const dz of [-0.2, 0.2]) b.box(galva, 45, 0.1, 0.03, 3, 6.15, -7.6 + dz);
  for (let x = -19; x < 26; x += 0.9) b.box(galva, 0.05, 0.02, 0.4, x, 6.12, -7.6);
  ['#1f2937', '#dc2626', '#1d4ed8'].forEach((c, i) => b.box(tone(m.matte, c), 45, 0.05, 0.06, 3, 6.17, -7.7 + i * 0.1));
  // Sprinklerleitung
  const red = tone(m.metal, '#d02b2b');
  b.cyl(red, 0.06, 45, 3, 6.36, 4.6, { seg: 10, rot: [0, 0, Math.PI / 2] });
  for (let x = -18; x < 26; x += 3.6) b.cyl(red, 0.035, 0.2, x, 6.24, 4.6, { seg: 8 });
  // Rohre an der linken Wand
  for (const [i, c] of ['#d02b2b', '#2563eb', '#94a3b8'].entries()) {
    const p = tone(m.metal, c);
    b.cyl(p, 0.05, 5.9, x0 + 0.32, 2.95, 5 + i * 0.16 - 0.16, { seg: 10 });
    b.box(steel, 0.1, 0.05, 0.6, x0 + 0.3, 1.6 + i, 5);
  }

  // Hallenstrahler
  const shade = tone(m.metal, '#24485a');
  const bulb = tone(m.glow, '#fff0cf', 1.25);
  for (const [x, z] of [[-15, -1], [-4.5, -1.5], [3, -1.5], [-16.4, 8.5], [-4.5, 6.5], [3, 6.5], [8, 2.5], [15.5, -2], [21, -2], [15.5, 6.5], [21, 6.5]]) {
    b.cyl(shade, 0.015, 0.9, x, 6.0, z, { seg: 5 });
    b.cyl(shade, 0.16, 0.24, x, 5.5, z);
    b.cyl(shade, 0.48, 0.3, x, 5.26, z, { r2: 0.16, seg: 24, open: true });
    b.cyl(bulb, 0.42, 0.03, x, 5.13, z, { seg: 24 });
  }
  // Drei Lichter ohne Schatten reichen für die ganze Halle
  for (const [x, z] of [[-10, 1], [3.5, 3], [18.5, 2]]) {
    const light = new THREE.PointLight(0xffe6c0, 46, 26, 1.45);
    light.position.set(x, 5, z);
    root.add(light);
  }

  // Brückenkran in der Großen Halle
  for (const x of [11.7, 25.2]) b.box(yellow, 0.22, 0.34, 23, x, 5.55, 2);
  for (const dz of [-0.5, 0.5]) b.box(yellow, 13.4, 0.42, 0.2, 18.45, 5.9, 3 + dz);
  b.box(black, 0.9, 0.36, 1.3, 16.5, 6.2, 3);
  b.cyl(black, 0.02, 1.2, 16.5, 5.4, 3, { seg: 6 });
  b.box(yellow, 0.3, 0.34, 0.2, 16.5, 4.75, 3);
  b.add(black, new THREE.TorusGeometry(0.13, 0.035, 8, 16, 4.4), new THREE.Matrix4().makeRotationZ(-2.6).setPosition(16.5, 4.45, 3));

  // --- Fassade ---
  b.box(tone(m.matte, '#767e87'), 46, 0.06, 6.2, 3, -0.02, z0 - 3.1);
  for (const x of [gate.a, gate.b]) {
    for (let i = 0; i < 11; i++) b.box(i % 2 ? black : yellow, 0.22, GATE.h / 11, T + 0.14, x, (i + 0.5) * (GATE.h / 11), z0);
  }
  // Vordach über dem Tor
  b.box(frame, GATE.w + 1.2, 0.12, 0.8, GATE.x, 4.76, z0 - 0.6);
  b.box(yellow, GATE.w + 1.2, 0.12, 0.05, GATE.x, 4.76, z0 - 1.02);
  for (const x of [-5, -2, 1]) b.box(bulb, 1.4, 0.03, 0.14, x, 4.69, z0 - 0.7);
  // Wandlampen, Fallrohre, Lüftungsgitter
  for (const x of [-16.6, -10.5, 7.1, 14.9, 22.1]) {
    b.box(shade, 0.12, 0.12, 0.4, x, 3.62, z0 - 0.35);
    b.cyl(shade, 0.24, 0.16, x, 3.56, z0 - 0.55, { r2: 0.08, seg: 16 });
    b.cyl(bulb, 0.17, 0.02, x, 3.47, z0 - 0.55, { seg: 16 });
  }
  for (const x of [x0 + 0.3, 11, x1 - 0.3]) b.cyl(galva, 0.07, eave, x, eave / 2, z0 - 0.3, { seg: 10 });
  // Poller schützen die Torecken, Pflanzkübel lockern die Front auf
  for (const x of [gate.a - 0.5, gate.b + 0.5]) {
    for (let i = 0; i < 4; i++) b.cyl(i % 2 ? black : yellow, 0.13, 0.25, x, 0.125 + i * 0.25, z0 - 0.75, { seg: 16 });
    collide(x, z0 - 0.75, 0.26, 0.26, 1.0);
  }
  const leaf = [tone(m.matte, '#3f9142'), tone(m.matte, '#56a94c')];
  for (const x of [-16.6, -11, 7.4, 15, 22]) {
    b.box(tone(m.matte, '#c9b48f'), 2.6, 0.55, 0.7, x, 0.27, z0 - 0.75);
    b.box(tone(m.matte, '#5b4230'), 2.4, 0.04, 0.5, x, 0.55, z0 - 0.75);
    for (let i = 0; i < 7; i++) {
      b.add(leaf[i % 2], new THREE.IcosahedronGeometry(0.26 + (i % 3) * 0.05, 1), new THREE.Matrix4().makeRotationY(i).setPosition(x - 1 + i * 0.33, 0.72 + (i % 2) * 0.08, z0 - 0.75 + (i % 3) * 0.07));
    }
    collide(x, z0 - 0.75, 2.6, 0.7, 0.95);
  }
  sign('SCRAP-WAREHOUSE', 'HANDEL · BOHRUNG · LOGISTIK', 9.4, 1.35, GATE.x, 5.82, z0 - 0.33, Math.PI, {
    bg: '#0b3a4a', fg: '#ffffff', accent: '#facc15',
  });

  // --- Bewegliche Tore (oben fest, werden beim Öffnen kürzer) ---
  const slat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.3, vertexColors: false, map: slatTexture() });
  const gateMesh = new THREE.Mesh(new THREE.BoxGeometry(GATE.w, GATE.h, 0.2).translate(0, -GATE.h / 2, 0), slat);
  gateMesh.position.set(GATE.x, GATE.h, z0);
  gateMesh.castShadow = true;
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, DOOR.h, DOOR.w).translate(0, -DOOR.h / 2, 0),
    new THREE.MeshStandardMaterial({ roughness: 0.6, map: doorTexture() })
  );
  doorMesh.position.set(divX, DOOR.h, DOOR.z);
  doorMesh.castShadow = doorMesh.receiveShadow = true;
  root.add(gateMesh, doorMesh);
  sign('GROSSE HALLE', `${WORLD_CONFIG.bigHallCost.toLocaleString('de-DE')} € AN DER TECHNIK-THEKE`, 4.4, 1.1, divX - 0.22, 5.75, DOOR.z, -Math.PI / 2, {
    bg: '#111827', fg: '#fef08a', accent: '#ef4444',
  });
  return { gateMesh, doorMesh };
}

function slatTexture() {
  const t = hazardTexture(1, 1);
  const c = t.image;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 128; y += 32) {
    const g = ctx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, '#eef2f5');
    g.addColorStop(0.75, '#c4ced6');
    g.addColorStop(1, '#7f8c98');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 128, 32);
  }
  t.repeat.set(1, 5);
  return t;
}

// Rolltor: helle Lamellen, unten ein Warnstreifen
function doorTexture() {
  const t = hazardTexture(1, 1);
  const src = t.image;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  for (let y = 0; y < 512; y += 26) {
    const g = ctx.createLinearGradient(0, y, 0, y + 26);
    g.addColorStop(0, '#f1f4f6');
    g.addColorStop(0.8, '#cbd5dc');
    g.addColorStop(1, '#8a97a3');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 1024, 26);
  }
  for (let x = 0; x < 1024; x += 64) ctx.drawImage(src, x, 440, 64, 72);
  ctx.fillStyle = '#0e6f8e';
  ctx.font = 'bold 120px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GROSSE HALLE', 512, 270);
  t.image = c;
  t.needsUpdate = true;
  return t;
}
