// ============================================================
// ScrapSort — Texturen und Sammelmaterialien der Halle
// ============================================================

import * as THREE from 'three';
import { BOREHOLE_LAYERS } from './data.js';
import { HALL, GATE, DOOR, HOLE, OFFICE, CRATE, SHOP, PAD, isBuildLocal } from './hall-layout.js';

export function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

export function stripes(ctx, x, y, w, h, step = 24) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#f5b90f';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#22272e';
  for (let i = -h; i < w + h; i += step * 2) {
    ctx.beginPath();
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i + step, y);
    ctx.lineTo(x + i + step - h, y + h);
    ctx.lineTo(x + i - h, y + h);
    ctx.fill();
  }
  ctx.restore();
}

export const hazardTexture = (rx, ry) => canvasTex(128, 128, (ctx) => stripes(ctx, 0, 0, 128, 128, 32), rx, ry);

// Sammelmaterialien: Farbe steckt in den Eckpunkten, siehe tone() in hall-batch.js
export function createHallMaterials() {
  // Wellblech: 1 Texturbreite = 1 m
  const sheet = canvasTex(128, 128, (ctx, w, h) => {
    for (let x = 0; x < w; x += 32) {
      const gr = ctx.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, '#c3ccd3');
      gr.addColorStop(0.25, '#f6f8f9');
      gr.addColorStop(0.6, '#eef1f3');
      gr.addColorStop(0.8, '#a9b4bd');
      gr.addColorStop(1, '#c3ccd3');
      ctx.fillStyle = gr;
      ctx.fillRect(x, 0, 32, h);
    }
  });
  const m = {
    sheet: new THREE.MeshStandardMaterial({
      map: sheet, roughness: 0.6, metalness: 0.1, vertexColors: true, emissive: 0xffffff, emissiveMap: sheet, emissiveIntensity: 0.16,
    }),
    matte: new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.02, vertexColors: true }),
    metal: new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.35, vertexColors: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xd7f0fa, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide,
      emissive: 0xbfe6f5, emissiveIntensity: 0.12,
    }),
  };
  const atlas = createPosterAtlas();
  m.print = new THREE.MeshStandardMaterial({ map: atlas, emissiveMap: atlas, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 });
  m.screen = new THREE.MeshBasicMaterial({ map: atlas });
  return m;
}

// ------------------------------------------------------------
// Hallenboden: ein großes Bild mit Bauraster, Gehwegen und Markierungen
// ------------------------------------------------------------
export function createFloor() {
  const W = HALL.x1 - HALL.x0;
  const D = HALL.z1 - HALL.z0;
  const S = 64; // Pixel pro Meter
  const c = document.createElement('canvas');
  c.width = W * S;
  c.height = D * S;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;

  // Betonstruktur einmal malen und beim Umbau wiederverwenden
  const grain = document.createElement('canvas');
  grain.width = grain.height = 512;
  const gc = grain.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const r = 30 + ((i * 47) % 80);
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    for (const [ox, oy] of [[0, 0], [512, 0], [0, 512], [512, 512], [-512, 0], [0, -512], [-512, -512]]) {
      const g = gc.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(30,40,50,0.05)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      gc.fillStyle = g;
      gc.fillRect(0, 0, 512, 512);
    }
  }
  for (let i = 0; i < 9000; i++) {
    gc.fillStyle = i % 2 ? 'rgba(255,255,255,0.09)' : 'rgba(20,30,40,0.09)';
    gc.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  const X = (x) => (x - HALL.x0) * S;
  const Z = (z) => (z - HALL.z0) * S;
  const rect = (x0, z0, x1, z1, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(X(x0), Z(z0), (x1 - x0) * S, (z1 - z0) * S);
  };
  const text = (t, x, z, size, color, ry = 0) => {
    ctx.save();
    ctx.translate(X(x), Z(z));
    ctx.rotate(ry);
    ctx.fillStyle = color;
    ctx.font = `bold ${size * S}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, 0, 0);
    ctx.restore();
  };

  function paint(bigHall) {
    // Gehwege: grün gestrichen, wie in echten Werkhallen
    rect(HALL.x0, HALL.z0, HALL.x1, HALL.z1, '#6f9583');
    rect(OFFICE.x0, OFFICE.z0, OFFICE.x1, OFFICE.z1, '#3f6f80');
    // Randstreifen ohne Durchgang (Regale, Werkbank, Theke, Stapler)
    const bare = '#8d959c';
    rect(-20, 12.3, 0.6, 14, bare);
    rect(2, 11.4, 11, 14, bare);
    rect(11, 12.2, 20, 14, bare);
    rect(11, -10, 26, -7.2, bare);
    rect(4.6, -10, 11, -6.9, bare);

    // Baufelder
    const cell = (x, z) => isBuildLocal(x, z, bigHall);
    for (let x = -20; x <= 26; x += 2) {
      for (let z = -10; z <= 14; z += 2) {
        if (cell(x, z)) rect(x - 1, z - 1, x + 1, z + 1, '#aab1b7');
      }
    }
    // Rasterlinien, Eckkreuze und gelber Rand der Baufläche
    for (let x = -20; x <= 26; x += 2) {
      for (let z = -10; z <= 14; z += 2) {
        if (!cell(x, z)) continue;
        ctx.strokeStyle = 'rgba(58,74,88,0.28)';
        ctx.lineWidth = 2;
        ctx.strokeRect(X(x - 1), Z(z - 1), 2 * S, 2 * S);
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          rect(x + sx - 0.14, z + sz - 0.02, x + sx + 0.14, z + sz + 0.02, 'rgba(40,58,74,0.65)');
          rect(x + sx - 0.02, z + sz - 0.14, x + sx + 0.02, z + sz + 0.14, 'rgba(40,58,74,0.65)');
        }
        ctx.fillStyle = 'rgba(40,58,74,0.22)';
        ctx.beginPath();
        ctx.arc(X(x), Z(z), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let x = -20; x <= 26; x += 2) {
      for (let z = -10; z <= 14; z += 2) {
        if (!cell(x, z)) continue;
        const y = '#f5b90f';
        if (!cell(x - 2, z)) rect(x - 1.06, z - 1.06, x - 0.94, z + 1.06, y);
        if (!cell(x + 2, z)) rect(x + 0.94, z - 1.06, x + 1.06, z + 1.06, y);
        if (!cell(x, z - 2)) rect(x - 1.06, z - 1.06, x + 1.06, z - 0.94, y);
        if (!cell(x, z + 2)) rect(x - 1.06, z + 0.94, x + 1.06, z + 1.06, y);
      }
    }

    // Bohrloch-Rahmen
    const H = HOLE.half;
    stripes(ctx, X(HOLE.x - H), Z(HOLE.z - H), 2 * H * S, 2 * H * S, 20);
    // Schwellen an Tor und Rolltor
    stripes(ctx, X(GATE.x - GATE.w / 2), Z(-10), GATE.w * S, 0.45 * S, 20);
    if (!bigHall) stripes(ctx, X(HALL.divX - 0.5), Z(DOOR.z - DOOR.w / 2), 1 * S, DOOR.w * S, 20);
    // Versandbucht
    ctx.strokeStyle = '#f5b90f';
    ctx.lineWidth = 0.1 * S;
    ctx.strokeRect(X(CRATE.x - 1.75), Z(-9.7), 3.5 * S, 2.85 * S);
    text('VERSAND', CRATE.x, -6, 0.55, '#f4f7f5');
    // Laufrichtung ab dem Tor
    for (const z of [-8.6, -7]) {
      ctx.fillStyle = 'rgba(244,247,245,0.85)';
      ctx.beginPath();
      ctx.moveTo(X(-2), Z(z + 0.9));
      ctx.lineTo(X(-1.3), Z(z + 0.1));
      ctx.lineTo(X(-2.7), Z(z + 0.1));
      ctx.fill();
    }
    text('TECHNIK', SHOP.x, 10.2, 0.6, '#f4f7f5', Math.PI);
    text('GEHWEG FREIHALTEN', -18.1, 4, 0.4, 'rgba(244,247,245,0.8)', Math.PI / 2);
    text('GEHWEG FREIHALTEN', 24.4, 0, 0.4, 'rgba(244,247,245,0.8)', -Math.PI / 2);
    // Staplerbucht
    stripes(ctx, X(12), Z(-7.3), 13 * S, 0.14 * S, 12);
    // Landeplatz-Umrandung
    ctx.fillStyle = bare;
    ctx.beginPath();
    ctx.arc(X(PAD.x), Z(PAD.z), (PAD.r + 0.35) * S, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ctx.createPattern(grain, 'repeat');
    ctx.fillRect(0, 0, c.width, c.height);
    // Dehnfugen
    ctx.fillStyle = 'rgba(50,60,70,0.3)';
    for (let x = -14.25; x < 26; x += 5.75) ctx.fillRect(X(x), 0, 2, c.height);
    // Weiche Verschattung an den Wänden
    for (const [x0, z0, x1, z1] of [[0, 0, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, 0]]) {
      const g = ctx.createLinearGradient(x0 * c.width, z0 * c.height, x1 * c.width, z1 * c.height);
      g.addColorStop(0, 'rgba(20,30,40,0.28)');
      g.addColorStop(z0 !== z1 ? 0.06 : 0.03, 'rgba(20,30,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    tex.needsUpdate = true;
  }
  paint(false);

  // Bodenfläche mit rundem Loch für den Bohrschacht
  const shape = new THREE.Shape();
  shape.moveTo(HALL.x0, -HALL.z1);
  shape.lineTo(HALL.x1, -HALL.z1);
  shape.lineTo(HALL.x1, -HALL.z0);
  shape.lineTo(HALL.x0, -HALL.z0);
  shape.closePath();
  const path = new THREE.Path();
  path.absarc(HOLE.x, -HOLE.z, HOLE.r, 0, Math.PI * 2, true);
  shape.holes.push(path);
  const geo = new THREE.ShapeGeometry(shape, 64);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - HALL.x0) / W, (uv.getY(i) + HALL.z1) / D);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12 })
  );
  mesh.position.y = 0.02;
  mesh.receiveShadow = true;
  return { mesh, paint };
}

// ------------------------------------------------------------
// Bilder-Atlas: Poster, Schilder, Whiteboard und Bildschirme
// ------------------------------------------------------------
const CELLS = {
  belt: [0, 0, 1, 1],
  layers: [1, 0, 1, 1],
  safety: [2, 0, 1, 1],
  employee: [3, 0, 1, 1],
  board: [0, 1, 2, 1],
  chart: [2, 1, 1, 0.5],
  list: [2, 1.5, 1, 0.5],
  exit: [3, 1, 1, 0.5],
  fire: [3, 1.5, 0.5, 0.5],
  aid: [3.5, 1.5, 0.5, 0.5],
  hallMap: [0, 2, 1.5, 1],
  drone: [1.5, 2, 1, 1],
  volt: [2.5, 2, 0.5, 0.5],
  phone: [3, 2, 0.5, 0.5],
  goods: [3.5, 2, 0.5, 0.5],
};
const CELL = 384;
const ROWS = 3;

// UV-Bereich eines Bildes im Atlas
export function art(name) {
  const [x, y, w, h] = CELLS[name];
  const e = 0.004;
  return [x / 4 + e, 1 - (y + h) / ROWS + e, (x + w) / 4 - e, 1 - y / ROWS - e];
}

function createPosterAtlas() {
  return canvasTex(CELL * 4, CELL * ROWS, (ctx) => {
    const cell = (name, bg, draw) => {
      const [x, y, w, h] = CELLS[name].map((v) => v * CELL);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.translate(x, y);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      draw(w, h);
      ctx.restore();
    };
    const t = (s, x, y, size, color, max) => {
      ctx.fillStyle = color;
      ctx.font = `bold ${size}px sans-serif`;
      ctx.fillText(s, x, y, max);
    };
    const arrow = (x, y, color, s = 1) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - 26 * s, y - 14 * s);
      ctx.lineTo(x + 4 * s, y - 14 * s);
      ctx.lineTo(x + 4 * s, y - 30 * s);
      ctx.lineTo(x + 34 * s, y);
      ctx.lineTo(x + 4 * s, y + 30 * s);
      ctx.lineTo(x + 4 * s, y + 14 * s);
      ctx.lineTo(x - 26 * s, y + 14 * s);
      ctx.fill();
    };

    cell('belt', '#f8fafc', (w) => {
      ctx.fillStyle = '#0e6f8e';
      ctx.fillRect(0, 0, w, 74);
      t('SO LÄUFT DEIN BAND', w / 2, 38, 31, '#ffffff', w - 30);
      ctx.fillStyle = '#2b3038';
      ctx.fillRect(40, 130, w - 80, 86);
      ctx.fillStyle = '#4b5563';
      for (let x = 52; x < w - 50; x += 22) ctx.fillRect(x, 138, 8, 70);
      arrow(78, 173, '#f97316');
      arrow(w - 86, 173, '#22c55e');
      ctx.fillStyle = '#c86a3a';
      ctx.fillRect(w / 2 - 30, 146, 56, 50);
      t('ORANGE', 88, 248, 25, '#c2410c');
      t('= EINGANG', 88, 276, 20, '#334155');
      t('GRÜN', w - 88, 248, 25, '#15803d');
      t('= AUSGANG', w - 88, 276, 20, '#334155');
      t('[R] dreht die Maschine', w / 2, 336, 25, '#0f172a');
    });
    cell('layers', '#1f2937', (w) => {
      t('UNSER BOHRLOCH', w / 2, 34, 30, '#fef08a', w - 30);
      const max = BOREHOLE_LAYERS[BOREHOLE_LAYERS.length - 1].depthTo;
      for (const l of BOREHOLE_LAYERS) {
        const y0 = 66 + (l.depthFrom / max) * 300;
        const hh = ((l.depthTo - l.depthFrom) / max) * 300;
        ctx.fillStyle = l.color;
        ctx.fillRect(24, y0, w - 48, hh);
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(24, y0, w - 48, hh);
        t(`${l.depthFrom}–${l.depthTo} m`, 84, y0 + hh / 2, 21, '#fde68a');
        t(l.name, w / 2 + 52, y0 + hh / 2, 21, '#ffffff', 215);
      }
    });
    cell('safety', '#facc15', (w, h) => {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 12;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.beginPath();
      ctx.moveTo(w / 2, 48);
      ctx.lineTo(w / 2 + 96, 208);
      ctx.lineTo(w / 2 - 96, 208);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.stroke();
      t('!', w / 2, 146, 110, '#111827');
      t('SICHERHEIT', w / 2, 264, 47, '#111827', w - 60);
      t('GEHT VOR', w / 2, 318, 47, '#111827', w - 60);
    });
    cell('employee', '#fff7ed', (w) => {
      t('MITARBEITER', w / 2, 40, 36, '#9a3412');
      t('DES MONATS', w / 2, 78, 28, '#c2410c');
      ctx.fillStyle = '#7c4a1e';
      ctx.fillRect(w / 2 - 98, 104, 196, 200);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(w / 2 - 86, 116, 172, 176);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(w / 2, 292, 66, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#f2c49b';
      ctx.beginPath();
      ctx.arc(w / 2, 202, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(w / 2, 190, 46, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(w / 2 - 58, 186, 116, 9);
      ctx.fillStyle = '#1f2937';
      for (const s of [-15, 15]) ctx.fillRect(w / 2 + s - 4, 204, 8, 10);
      ctx.fillRect(w / 2 - 14, 226, 28, 5);
      t('Du!', w / 2, 342, 42, '#0f172a');
    });
    cell('board', '#fbfdff', (w) => {
      ctx.textAlign = 'left';
      t('TEAM-PLAN', 28, 44, 42, '#0f172a');
      t('Strand West    ✓', 32, 112, 28, '#0369a1');
      t('Strand Ost      ✓', 32, 154, 28, '#0369a1');
      t('Halle: neues Band!', 32, 196, 28, '#b91c1c');
      t('Freitag: Kuchen', 32, 238, 28, '#15803d');
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(400, 60);
      ctx.lineTo(400, 320);
      ctx.lineTo(w - 40, 320);
      ctx.stroke();
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 9;
      ctx.beginPath();
      [[405, 300], [480, 262], [545, 272], [625, 180], [715, 92]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.stroke();
      t('Umsatz', 430, 88, 28, '#15803d');
      ['#fde047', '#f9a8d4', '#86efac'].forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(40 + i * 92, 288, 74, 70);
      });
    });
    cell('chart', '#07182b', (w, h) => {
      t('SCRAP-ZENTRALE', w / 2, 26, 24, '#7dd3fc');
      [52, 80, 66, 104, 92, 124].forEach((v, i) => {
        ctx.fillStyle = i === 5 ? '#4ade80' : '#38bdf8';
        ctx.fillRect(40 + i * 54, h - 16 - v, 34, v);
      });
    });
    cell('list', '#0b1220', (w) => {
      t('AUFTRÄGE', 90, 28, 24, '#fbbf24');
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#4ade80', '#4ade80', '#fbbf24', '#f87171'][i];
        ctx.fillRect(26, 54 + i * 33, 18, 18);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(58, 58 + i * 33, w - 150 + ((i * 41) % 70), 10);
      }
    });
    cell('exit', '#15803d', (w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(28, 36, 74, 120);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(40, 48, 50, 108);
      arrow(142, h / 2, '#ffffff', 1.1);
      t('AUSGANG', 282, h / 2, 40, '#ffffff', 180);
    });
    cell('fire', '#dc2626', (w) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(72, 52, 44, 92);
      ctx.fillRect(84, 34, 20, 20);
      ctx.fillRect(100, 34, 40, 9);
      t('LÖSCHER', w / 2, 168, 27, '#ffffff');
    });
    cell('aid', '#15803d', (w) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(78, 34, 36, 104);
      ctx.fillRect(44, 68, 104, 36);
      t('ERSTE HILFE', w / 2, 166, 24, '#ffffff');
    });
    cell('hallMap', '#eef6f8', (w, h) => {
      t('HALLENPLAN', w / 2, 34, 34, '#0e6f8e');
      const s = 10.6;
      const px = (x) => w / 2 + (x - 3) * s;
      const pz = (z) => 206 - (z - 2) * s;
      ctx.fillStyle = '#cfe0d6';
      ctx.fillRect(px(-20), pz(14), 46 * s, 24 * s);
      ctx.fillStyle = '#ffffff';
      for (let x = -20; x <= 26; x += 2) for (let z = -10; z <= 14; z += 2) if (isBuildLocal(x, z, true)) ctx.fillRect(px(x - 1) + 1, pz(z + 1) + 1, 2 * s - 2, 2 * s - 2);
      ctx.fillStyle = '#0b0f17';
      ctx.beginPath();
      ctx.arc(px(HOLE.x), pz(HOLE.z), 2.8 * s, 0, 7);
      ctx.fill();
      t('BÜRO', px(-15.4), pz(-7), 19, '#0e6f8e');
      t('TOR', px(-2), pz(-8.7), 19, '#b45309');
      t('THEKE', px(6.6), pz(12.6), 19, '#b45309');
      t('DROHNEN', px(21.5), pz(12.6), 17, '#0369a1');
      t('VERSAND', px(7.2), pz(-8.2), 17, '#15803d');
      t('Weiße Felder = hier kannst du bauen', w / 2, h - 26, 25, '#334155');
    });
    cell('drone', '#0b2540', (w) => {
      t('DROHNEN-SERVICE', w / 2, 44, 34, '#7dd3fc', w - 30);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(110, 130);
      ctx.lineTo(w - 110, 250);
      ctx.moveTo(w - 110, 130);
      ctx.lineTo(110, 250);
      ctx.stroke();
      for (const x of [110, w - 110]) {
        for (const y of [130, 250]) {
          ctx.beginPath();
          ctx.arc(x, y, 42, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(w / 2 - 30, 166, 60, 50);
      t('Liefert Aufträge von allein', w / 2, 336, 25, '#ffffff', w - 30);
    });
    cell('volt', '#facc15', (w) => {
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      [[108, 22], [58, 100], [92, 100], [78, 146], [134, 74], [98, 74]].forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.fill();
      t('400 VOLT', w / 2, 168, 28, '#111827');
    });
    cell('phone', '#f1f5f9', () => {});
    cell('goods', '#e2e8f0', (w) => {
      t('WARE', w / 2, 60, 40, '#334155');
      ctx.fillStyle = '#334155';
      for (let i = 0; i < 20; i++) ctx.fillRect(30 + i * 7, 95, 2 + (i % 3) * 1.6, 60);
    });
  });
}
