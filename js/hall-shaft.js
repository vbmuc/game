// ============================================================
// ScrapSort — Bohrschacht: Gesteinsschichten, Bohrturm, Bohrkopf
// ============================================================

import * as THREE from 'three';
import { BOREHOLE_LAYERS } from './data.js';
import { HOLE } from './hall-layout.js';
import { Batch, tone } from './hall-batch.js';
import { canvasTex } from './hall-textures.js';

const PER_M = 0.27; // sichtbare Tiefe pro Bohrmeter
const TOP = -1.6;
const yOf = (depthM) => TOP - depthM * PER_M;
const MAX_DEPTH = BOREHOLE_LAYERS[BOREHOLE_LAYERS.length - 1].depthTo;
const END = -yOf(MAX_DEPTH) + 1.5; // Schachtlänge
const R = HOLE.r;
const TAU = Math.PI * 2;
const CROWN = 5.7;

// Gesteinstöne je Schicht (gemischt mit der Schichtfarbe aus data.js)
const PALETTES = [
  ['#86603f', '#a5815a', '#6f4f35', '#9c5f3c', '#8d8272', '#b39a72', '#77695a'],
  ['#7d766c', '#5f584f', '#948a7b', '#8a5137', '#6f6a62', '#4c4741', '#a39a86'],
  ['#66758a', '#4e5b6d', '#7c8ca1', '#58677c', '#435062', '#8797ab'],
  ['#5d4a7d', '#46385f', '#745c9c', '#392d50', '#634b8c', '#50406e'],
];

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// Bänder unterschiedlicher Dicke von oben nach unten
const BANDS = (() => {
  const list = [];
  let y = 0;
  let i = 0;
  while (y < END + 1) {
    const depth = (y + TOP) / PER_M;
    let layer = BOREHOLE_LAYERS.findIndex((l) => depth < l.depthTo);
    if (layer < 0) layer = BOREHOLE_LAYERS.length - 1;
    const limit = -yOf(BOREHOLE_LAYERS[layer].depthTo);
    let h = 0.1 + hash(i) ** 2 * 0.62;
    if (y + h > limit && layer < BOREHOLE_LAYERS.length - 1) h = Math.max(0.05, limit - y);
    const pal = PALETTES[layer];
    list.push({ from: y, to: y + h, layer, color: new THREE.Color(pal[Math.floor(hash(i + 50) * pal.length)]), out: hash(i + 90) * 0.24, i });
    y += h;
    i++;
  }
  return list;
})();

// Die Schichten liegen schräg und wellig, u = 0..1 rund um den Schacht (nahtlos)
const warp = (u, y) =>
  Math.sin(u * TAU + 0.6) * 0.2 +
  Math.sin(u * TAU * 2 + 1.9 + y * 0.35) * 0.08 +
  Math.sin(u * TAU * 5 + y * 1.3) * 0.035 +
  Math.sin(u * TAU * 11 + y * 2.9) * 0.015;

function bandAt(u, y) {
  const v = Math.max(0, Math.min(END + 0.9, y + warp(u, y) * Math.min(1, y / 0.8)));
  let lo = 0;
  let hi = BANDS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (BANDS[mid].to <= v) lo = mid + 1;
    else hi = mid;
  }
  return { band: BANDS[lo], v };
}

const LAMP_ROWS = [];
for (let y = 2.3; y < END - 1; y += 3.1) LAMP_ROWS.push(y);
const LAMP_U = [0.13, 0.4, 0.63, 0.88];

function rockTexture() {
  const W = 1536;
  const H = 2048;
  const px = W / (TAU * R); // Pixel pro Meter in der Breite
  const py = H / END;
  return canvasTex(W, H, (ctx) => {
    // 1. Gesteinsbänder Pixel für Pixel: oben hell, unten dunkle Fuge
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const srgb = BANDS.map((b) => b.color.getHex(THREE.SRGBColorSpace)).map((c) => [c >> 16, (c >> 8) & 255, c & 255]);
    let seed = 7;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const { band, v } = bandAt(x / W, y / py);
        const t = (v - band.from) / (band.to - band.from);
        const edge = (band.to - v) * py;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const grain = ((seed >> 12) & 63) / 63 - 0.5;
        // Fels: grobe Flecken und Risse, je nach Band körnig (Kies) oder glatt (Ton)
        const a = (x / W) * TAU;
        const blotch = Math.sin(a * 23 + Math.sin(v * 9) * 2) * Math.sin(v * 17 + Math.sin(a * 13) * 2.2);
        const crack = Math.abs(Math.sin(a * 17 + band.i * 2.3 + Math.sin(v * 21) * 0.5)) < 0.022 && band.i % 3 ? 0.72 : 1;
        const gravel = band.i % 4 === 1 ? 0.42 : 0.14;
        let k = (1.08 - t * 0.24 + grain * gravel + blotch * 0.09) * crack;
        if (edge < 3) k *= 0.55;
        else if ((v - band.from) * py < 3) k *= 1.16;
        const c = srgb[band.i];
        const o = (y * W + x) * 4;
        d[o] = c[0] * k;
        d[o + 1] = c[1] * k;
        d[o + 2] = c[2] * k;
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const layerSpan = (i) => [(i ? -yOf(BOREHOLE_LAYERS[i].depthFrom) : 0) * py, (i === 3 ? END : -yOf(BOREHOLE_LAYERS[i].depthTo)) * py];
    const each = (i, n, fn) => {
      const [a, b] = layerSpan(i);
      for (let k = 0; k < n; k++) fn(hash(i * 100 + k) * (W - 140) + 70, a + 24 + hash(i * 100 + k + 0.5) * (b - a - 60), hash(i * 100 + k + 0.7), k);
    };
    const shadowed = (fn) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 4;
      fn();
      ctx.restore();
    };
    const stone = (x, y, r, color, s) => {
      shadowed(() => {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let a = 0; a < 7; a++) {
          const rr = r * (0.75 + hash(s * 50 + a) * 0.4);
          ctx.lineTo(x + Math.cos((a / 7) * TAU) * rr * 1.3, y + Math.sin((a / 7) * TAU) * rr * 0.8);
        }
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y - r * 0.28, r * 0.6, r * 0.24, 0, 0, TAU);
      ctx.fill();
    };

    // 2. Oberboden: dunkler Humus mit Wurzeln, darunter Kiesel
    const humus = ctx.createLinearGradient(0, 0, 0, 1.1 * py);
    humus.addColorStop(0, 'rgba(58,36,18,0.95)');
    humus.addColorStop(0.6, 'rgba(70,44,24,0.75)');
    humus.addColorStop(1, 'rgba(80,52,30,0)');
    ctx.fillStyle = humus;
    ctx.fillRect(0, 0, W, 1.1 * py);
    ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      let x = hash(i + 0.2) * W;
      let y = 0.3 * py;
      ctx.strokeStyle = i % 2 ? '#c9a878' : '#8f6a42';
      for (let s = 0; s < 9; s++) {
        ctx.lineWidth = 5 - s * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        x += (hash(i * 9 + s) - 0.5) * 34;
        y += 6 + hash(i * 5 + s) * 14;
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    each(0, 26, (x, y, s) => stone(x, y, 7 + s * 13, ['#cdbb9c', '#a58c6d', '#857259'][Math.floor(s * 3)], s));

    // 3. Werkstattschicht: Ziegelreste, Rohrenden, Zahnräder
    each(1, 11, (x, y, s) => {
      shadowed(() => {
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            if (hash(s * 90 + r * 4 + c) < 0.25) continue;
            ctx.fillStyle = ['#a8553a', '#93452e', '#b8674a'][(r + c) % 3];
            ctx.fillRect(x + c * 31 + (r % 2) * 15 - 60, y + r * 15 - 20, 28, 12);
          }
        }
      });
    });
    each(1, 12, (x, y, s, k) => {
      const r = 13 + s * 9;
      shadowed(() => {
        ctx.fillStyle = k % 2 ? '#b27a4a' : '#8d9aa5';
        ctx.beginPath();
        if (k % 3 === 0) {
          for (let a = 0; a < 20; a++) {
            const rr = a % 4 < 2 ? r * 1.35 : r * 1.05;
            ctx.lineTo(x + Math.cos((a / 20) * TAU) * rr, y + 30 + Math.sin((a / 20) * TAU) * rr);
          }
        } else ctx.arc(x, y + 30, r, 0, TAU);
        ctx.fill();
      });
      ctx.fillStyle = '#1b1713';
      ctx.beginPath();
      ctx.arc(x, y + 30, r * 0.62, 0, TAU);
      ctx.fill();
    });
    // 4. Industrieschicht: Stahlträger, Nietplatten, Kabel
    each(2, 9, (x, y, s) => {
      shadowed(() => {
        ctx.fillStyle = '#9a5a3a';
        ctx.fillRect(x - 26, y, 52, 9);
        ctx.fillRect(x - 5, y + 9, 10, 32);
        ctx.fillRect(x - 26, y + 41, 52, 9);
      });
      ctx.fillStyle = '#b9c4ce';
      shadowed(() => ctx.fillRect(x + 90, y + 20 * s, 66, 40));
      ctx.fillStyle = '#5b6876';
      for (const [a, b] of [[8, 8], [58, 8], [8, 32], [58, 32]]) {
        ctx.beginPath();
        ctx.arc(x + 90 + a, y + 20 * s + b, 3, 0, TAU);
        ctx.fill();
      }
    });
    each(2, 14, (x, y, s, k) => {
      ctx.strokeStyle = ['#e07b39', '#2bb3c0', '#d8c24a'][k % 3];
      ctx.lineWidth = 5;
      shadowed(() => {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 30, y + 50 * s, x + 50, y - 30, x + 60 + 50 * s, y + 34);
        ctx.stroke();
      });
    });
    // 5. Kernschicht: leuchtende Kristalle und Goldadern
    each(3, 9, (x, y, s) => {
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 70, y);
      for (let k = 1; k < 7; k++) ctx.lineTo(x - 70 + k * 26, y + (hash(s * 70 + k) - 0.5) * 40);
      ctx.stroke();
    });
    each(3, 24, (x, y, s, k) => {
      const c = k % 3 === 0 ? ['#7df3ff', '#2aa9c9'] : ['#d9a8ff', '#8a4fd0'];
      ctx.save();
      ctx.shadowColor = c[0];
      ctx.shadowBlur = 22;
      for (let j = -1; j <= 1; j++) {
        const len = 26 + s * 26 - Math.abs(j) * 9;
        ctx.save();
        ctx.translate(x + j * 11, y);
        ctx.rotate(j * 0.45);
        ctx.fillStyle = c[1];
        ctx.beginPath();
        [[-7, 6], [-7, -len * 0.7], [0, -len], [7, -len * 0.7], [7, 6]].forEach(([a, b]) => ctx.lineTo(a, b));
        ctx.fill();
        ctx.fillStyle = c[0];
        ctx.fillRect(-5, -len * 0.68, 4, len * 0.68);
        ctx.restore();
      }
      ctx.restore();
    });

    // 6. Tiefe wird dunkler, die Lampen werfen warme Lichthöfe
    const dark = ctx.createLinearGradient(0, 0, 0, H);
    dark.addColorStop(0, 'rgba(8,8,14,0)');
    dark.addColorStop(1, 'rgba(8,8,14,0.45)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'soft-light';
    for (const y of LAMP_ROWS) {
      for (const u of LAMP_U) {
        for (const wrapX of [-W, 0, W]) {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.7 * px);
          g.addColorStop(0, 'rgba(255,226,160,1)');
          g.addColorStop(1, 'rgba(255,200,120,0)');
          ctx.save();
          ctx.translate(u * W + wrapX, y * py);
          ctx.fillStyle = g;
          ctx.fillRect(-2 * px, -2 * px, 4 * px, 4 * px);
          ctx.restore();
        }
      }
    }
  });
}

// Schachtwand mit echten Absätzen zwischen den Schichten
function rockWall() {
  const SEG = 72;
  const ROWS = 230;
  const geo = new THREE.CylinderGeometry(R, R, END, SEG, ROWS, true);
  const pos = geo.attributes.position;
  for (let r = 0; r <= ROWS; r++) {
    for (let s = 0; s <= SEG; s++) {
      const i = r * (SEG + 1) + s;
      const u = (s % SEG) / SEG;
      const y = (r / ROWS) * END;
      const { band } = bandAt(u, y);
      const rough = Math.sin(u * TAU * 9 + y * 5) * Math.sin(y * 7.3 + u * TAU * 4) * 0.05;
      const k = (R + 0.04 + (band.out + rough) * Math.min(1, y / 0.7)) / R;
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
  }
  geo.computeVertexNormals();
  // Naht glätten
  const n = geo.attributes.normal;
  for (let r = 0; r <= ROWS; r++) {
    const a = r * (SEG + 1);
    const v = new THREE.Vector3().fromBufferAttribute(n, a).add(new THREE.Vector3().fromBufferAttribute(n, a + SEG)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(a + SEG, v.x, v.y, v.z);
  }
  geo.translate(0, -END / 2, 0);
  return geo;
}

// Punkt auf der Wand: u wie in der Textur (CylinderGeometry: x = sin, z = cos)
const onWall = (u, r) => [Math.sin(u * TAU) * r, Math.cos(u * TAU) * r];

export function buildShaft({ root, m, collide, createSignMesh }) {
  const g = new THREE.Group();
  g.position.set(HOLE.x, 0, HOLE.z);
  root.add(g);
  const b = new Batch(g);
  const H = HOLE.half;

  const yellow = tone(m.metal, '#f5b90f');
  const teal = tone(m.metal, '#1c7f9c');
  const steel = tone(m.metal, '#8b99a8');
  const dark = tone(m.metal, '#2b343f');
  const lamp = tone(m.glow, '#ffdf9a', 1.7);
  const cable = tone(m.matte, '#1b1f26');

  const tex = rockTexture();
  const wall = new THREE.Mesh(
    rockWall(),
    new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.36, roughness: 0.95, side: THREE.BackSide })
  );
  g.add(wall);

  // Stahlkragen, Ringe, Lampen und Kabel
  const ring = (y, t, paint) => b.add(paint, new THREE.TorusGeometry(R - 0.02, t, 8, 56), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0));
  ring(0.04, 0.07, yellow);
  ring(-0.35, 0.05, steel);
  for (const y of LAMP_ROWS) {
    ring(-y, 0.045, steel);
    for (const u of LAMP_U) {
      const [x, z] = onWall(u, R - 0.1);
      b.at(x, -y, z, u * TAU, () => {
        b.box(dark, 0.3, 0.2, 0.12, 0, 0.02, 0.04);
        b.box(lamp, 0.2, 0.11, 0.06, 0, 0.02, -0.04);
      });
    }
  }
  for (const u of LAMP_U) {
    const [x, z] = onWall(u, R + 0.02);
    b.box(cable, 0.05, END, 0.05, x, -END / 2, z);
  }

  // Leiter
  const lu = 0.2;
  const [lx, lz] = onWall(lu, R - 0.24);
  b.at(lx, 0, lz, lu * TAU, () => {
    for (const x of [-0.26, 0.26]) b.box(yellow, 0.06, END + 0.7, 0.06, x, -END / 2 + 0.35, 0);
    for (let y = 0.3; y > -END; y -= 0.32) b.box(yellow, 0.5, 0.045, 0.045, 0, y, 0);
    for (let y = -0.8; y > -END; y -= 2) for (const x of [-0.26, 0.26]) b.box(steel, 0.04, 0.04, 0.3, x, y, 0.14);
  });

  // Maßband: jeder Meter ein Strich, alle fünf Meter eine Zahl
  const gu = 0.915;
  const [gx, gz] = onWall(gu, R - 0.05);
  const nums = [];
  for (let d = 0; d <= MAX_DEPTH; d += 5) nums.push(d);
  const numTex = canvasTex(256, 64 * nums.length, (ctx) => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 50px sans-serif';
    nums.forEach((n, i) => {
      ctx.fillStyle = '#f5b90f';
      ctx.fillRect(0, i * 64, 256, 64);
      ctx.fillStyle = '#15191f';
      ctx.fillText(`${n} m`, 128, i * 64 + 34);
    });
  });
  const numMat = new THREE.MeshBasicMaterial({ map: numTex });
  b.at(gx, 0, gz, gu * TAU + Math.PI, () => {
    b.box(tone(m.matte, '#f3f5f6'), 0.16, MAX_DEPTH * PER_M + 0.2, 0.03, -0.42, (yOf(0) + yOf(MAX_DEPTH)) / 2, 0);
    for (let d = 0; d <= MAX_DEPTH; d++) b.box(dark, d % 5 ? 0.09 : 0.16, 0.03, 0.045, -0.42, yOf(d), 0);
    nums.forEach((n, i) => b.quad(numMat, [0, 1 - (i + 1) / nums.length, 1, 1 - i / nums.length], 0.72, 0.24, 0.06, yOf(n), 0.03));
  });

  // Schichtschilder an der Rückwand (vom Tor aus lesbar)
  BOREHOLE_LAYERS.forEach((layer, i) => {
    const label = createSignMesh(layer.name, `AB ${layer.depthFrom} m`, 1.9, 0.6, { bg: '#0f172a', fg: '#ffffff', accent: '#facc15', emissive: 0.9 });
    const [x, z] = onWall(0.03, R - 0.12);
    label.position.set(x, (i ? yOf(layer.depthFrom) : yOf(0) + 0.55) - 0.5, z);
    label.rotation.y = 0.03 * TAU + Math.PI;
    g.add(label);
  });

  // --- Oben: flacher Rand, damit Greifarme von allen vier Seiten hineinreichen ---
  const curb = H - 0.1;
  const hazard = [tone(m.matte, '#f5b90f'), tone(m.matte, '#22272e')];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const p = -curb + ((i + 0.5) * 2 * curb) / 10;
      b.box(hazard[i % 2], (2 * curb) / 10, 0.24, 0.16, p, 0.12, s * curb);
      b.box(hazard[(i + 1) % 2], 0.16, 0.24, (2 * curb) / 10, s * curb, 0.12, p);
    }
    b.strut(yellow, [-curb, 0.5, s * curb], [curb, 0.5, s * curb], 0.05, true);
    b.strut(yellow, [s * curb, 0.5, -curb], [s * curb, 0.5, curb], 0.05, true);
    for (const p of [-1, 1]) {
      b.box(yellow, 0.05, 0.5, 0.05, p, 0.25, s * curb);
      b.box(yellow, 0.05, 0.5, 0.05, s * curb, 0.25, p);
    }
  }
  collide(HOLE.x, HOLE.z, 2 * curb + 0.16, 2 * curb + 0.16);

  // Bohrturm: vier Beine genau auf den Ecken des Rahmens
  const knee = 3.7;
  const c = H - 0.14;
  const t = 0.75;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(dark, 0.26, 0.12, 0.26, sx * c, 0.3, sz * c);
      b.strut(teal, [sx * c, 0.24, sz * c], [sx * c, knee, sz * c], 0.2);
      b.strut(teal, [sx * c, knee, sz * c], [sx * t, CROWN, sz * t], 0.18);
      b.box(lamp, 0.12, 0.24, 0.12, sx * (c - 0.13), 2.7, sz * (c - 0.13));
    }
  }
  for (const s of [-1, 1]) {
    b.strut(teal, [-c, knee, s * c], [c, knee, s * c], 0.18);
    b.strut(teal, [s * c, knee, -c], [s * c, knee, c], 0.18);
    b.strut(teal, [-t, CROWN, s * t], [t, CROWN, s * t], 0.18);
    b.strut(teal, [s * t, CROWN, -t], [s * t, CROWN, t], 0.18);
    // Aussteifung über Kopfhöhe
    b.strut(steel, [-c, knee, s * c], [t, CROWN, s * t], 0.06);
    b.strut(steel, [s * c, knee, c], [s * t, CROWN, -t], 0.06);
  }
  b.box(dark, 1.7, 0.16, 1.7, 0, CROWN + 0.14, 0);
  b.box(yellow, 0.8, 0.7, 0.8, 0, CROWN - 0.45, 0);
  b.box(dark, 0.5, 0.4, 0.9, 0.62, CROWN - 0.4, 0);
  b.cyl(steel, 0.28, 0.2, 0, CROWN - 0.9, 0, { seg: 20 });
  b.flush();

  // --- Grund: Geröll und lose Teile ---
  const bottomMat = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const bottom = new THREE.Group();
  const mound = new THREE.CircleGeometry(R + 0.3, 40, 0, TAU);
  mound.rotateX(-Math.PI / 2);
  bottom.add(new THREE.Mesh(mound, bottomMat));
  const dummy = new THREE.Object3D();
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.2, 0), bottomMat, 110);
  for (let i = 0; i < 110; i++) {
    const r = Math.sqrt(hash(i)) * (R - 0.05);
    const a = hash(i + 0.3) * TAU;
    dummy.position.set(Math.cos(a) * r, 0.02 + (r / R) * 0.12, Math.sin(a) * r);
    dummy.rotation.set(i, i * 2, i * 3);
    dummy.scale.setScalar(0.4 + hash(i + 0.6) * (0.5 + r / R));
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    rocks.setColorAt(i, new THREE.Color().setScalar(0.75 + hash(i + 0.9) * 0.6));
  }
  bottom.add(rocks);
  const scrap = [
    [new THREE.TorusGeometry(0.22, 0.09, 8, 16), '#c86a3a'],
    [new THREE.BoxGeometry(0.42, 0.22, 0.52), '#aab4c0'],
    [new THREE.TorusGeometry(0.22, 0.07, 8, 6), '#d4a13e'],
    [new THREE.BoxGeometry(0.5, 0.08, 0.38), '#21a35a'],
  ].map(([geo, color], k) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.4 }), 6);
    for (let j = 0; j < 6; j++) {
      const i = j * 4 + k;
      const r = 0.7 + ((i * 13) % 16) / 10;
      dummy.position.set(Math.cos(i * 1.9) * r, 0.22 + (i % 3) * 0.08, Math.sin(i * 1.9) * r);
      dummy.rotation.set(i, i * 1.3, i * 0.7);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(j, dummy.matrix);
    }
    mesh.count = 0;
    bottom.add(mesh);
    return mesh;
  });
  const light = new THREE.PointLight(0xffd3a0, 12, 11, 1.2);
  light.position.set(0, 2.4, 0);
  bottom.add(light);
  g.add(bottom);

  // --- Bohrgestänge und Bohrkopf ---
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x8e9aa7, roughness: 0.35, metalness: 0.35 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 14), rodMat);
  g.add(rod);
  const head = new THREE.Group();
  const hb = new Batch(head);
  const auger = tone(m.metal, '#8e9aa7');
  for (let i = 0; i < 8; i++) {
    hb.add(auger, new THREE.TorusGeometry(0.44 - (7 - i) * 0.015, 0.06, 8, 24), new THREE.Matrix4().makeRotationX(Math.PI / 2 + 0.2).setPosition(0, 0.45 + i * 0.22, 0));
  }
  hb.cyl(auger, 0.17, 2.1, 0, 1.2, 0);
  hb.cyl(yellow, 0.2, 0.7, 0, 0.1, 0, { r2: 0.42, seg: 12 });
  hb.cyl(dark, 0.02, 0.3, 0, -0.38, 0, { r2: 0.2, seg: 8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    hb.box(dark, 0.14, 0.2, 0.14, Math.cos(a) * 0.36, 0.1, Math.sin(a) * 0.36, [0, -a, 0.5]);
  }
  hb.flush();
  g.add(head);

  // --- Förderkübel am Seil ---
  const bucket = new THREE.Group();
  const bb = new Batch(bucket);
  bb.cyl(yellow, 0.24, 0.5, 0, 0, 0, { r2: 0.33, seg: 18, open: true });
  bb.cyl(dark, 0.24, 0.03, 0, -0.24, 0, { seg: 18 });
  bb.cyl(tone(m.matte, '#8a6a4a'), 0.29, 0.06, 0, 0.12, 0, { seg: 18 });
  bb.add(dark, new THREE.TorusGeometry(0.3, 0.02, 6, 18, Math.PI), new THREE.Matrix4().setPosition(0, 0.24, 0));
  bb.flush();
  bucket.position.set(-1.45, 0, -1.45);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), new THREE.MeshStandardMaterial({ color: 0x20262e }));
  rope.position.set(-1.45, 0, -1.45);
  g.add(bucket, rope);
  const ropeTop = 5; // hier kreuzt die Strebe des Turms

  // --- Staub beim Bohren ---
  const DUST = 60;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST * 3);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const puff = canvasTex(64, 64, (ctx) => {
    const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,0.8)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 64, 64);
  });
  const dustMat = new THREE.PointsMaterial({ map: puff, size: 0.9, transparent: true, opacity: 0, depthWrite: false, color: 0xd8c3a0 });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.visible = false;
  g.add(dust);

  let targetY = yOf(0);
  let currentY = targetY;
  let spin = 0;
  let bucketT = 0;

  function setState(borehole, layer) {
    targetY = yOf(borehole.depth);
    bottomMat.color.set(layer.color).lerp(new THREE.Color(PALETTES[layer.index][1]), 0.6);
    dustMat.color.copy(bottomMat.color).lerp(new THREE.Color('#ffffff'), 0.45);
    scrap.forEach((mesh, k) => {
      mesh.count = Math.max(0, Math.min(6, Math.floor((borehole.exposedScrap - k + 3) / 4)));
    });
  }

  function update(dt, elapsed, drillAnim) {
    currentY += (targetY - currentY) * Math.min(1, dt * 1.4);
    const busy = drillAnim > 0.05 || Math.abs(targetY - currentY) > 0.03;
    bottom.position.y = currentY;
    spin += ((busy ? 12 : 0) - spin) * Math.min(1, dt * 3);
    const lift = busy ? 0.35 + Math.sin(elapsed * 24) * 0.04 : 1.3;
    head.position.y += (currentY + lift - head.position.y) * Math.min(1, dt * 5);
    head.rotation.y -= dt * spin;
    rod.rotation.y = head.rotation.y;
    const from = head.position.y + 2.1;
    rod.position.y = (from + CROWN - 0.9) / 2;
    rod.scale.y = Math.max(0.1, CROWN - 0.9 - from);

    // Kübel pendelt zwischen Grund und Rand, beim Bohren schneller
    bucketT += dt * (busy ? 0.7 : 0.16);
    const k = 0.5 - 0.5 * Math.cos(bucketT);
    bucket.position.y = currentY + 0.8 + (-0.7 - currentY - 0.8) * k;
    const rb = bucket.position.y + 0.54;
    rope.position.y = (rb + ropeTop) / 2;
    rope.scale.y = ropeTop - rb;

    dustMat.opacity += ((busy ? 0.42 : 0) - dustMat.opacity) * Math.min(1, dt * 2.5);
    dust.visible = dustMat.opacity > 0.01;
    if (dust.visible) {
      for (let i = 0; i < DUST; i++) {
        const life = (elapsed * (0.35 + hash(i) * 0.3) + hash(i + 0.4)) % 1;
        const a = hash(i + 0.7) * TAU + life * 2;
        const r = 0.4 + life * 1.9;
        dustPos[i * 3] = Math.cos(a) * r;
        dustPos[i * 3 + 1] = currentY + 0.15 + life * (1.2 + hash(i + 0.2) * 1.6);
        dustPos[i * 3 + 2] = Math.sin(a) * r;
      }
      dustGeo.attributes.position.needsUpdate = true;
    }
  }
  head.position.y = currentY + 1.3;

  return { setState, update };
}
