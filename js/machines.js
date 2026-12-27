// ============================================================
// ScrapSort: 3D-Modelle der Fabrik-Maschinen (Raster 2 x 2 m)
//
// Lokale Achsen: Ausgang/Vorderseite = +z, Eingang = -z, Seitenausgang = +x.
// Jede Maschine hat userData.update(dt, elapsed, view).
//
// Damit auch 200 Bänder flüssig laufen, werden alle festen Teile einer
// Maschine zu einem einzigen Mesh verschmolzen. Farbe, Rauheit und
// Metallglanz stecken in den Eckpunkten, deshalb reicht ein Material.
// ============================================================

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS } from './data.js';

const BELT_Y = 0.58; // Oberkante des Gummis
const BELT_W = 1.2;
const TILE = 0.5; // ein Pfeil je halbem Meter, geht in 2 m genau auf
const STRIPES = 4.5; // Warnstreifen je Meter
const UP = new THREE.Vector3(0, 1, 0);

// c = Farbe, r = Rauheit, m = Metall, s = Warnstreifen
const S = {
  teal: { c: '#12809f', r: 0.42, m: 0.3 },
  tealDark: { c: '#0b566d', r: 0.5, m: 0.3 },
  yellow: { c: '#f7b10a', r: 0.4, m: 0.15 },
  orange: { c: '#ee6c12', r: 0.42, m: 0.15 },
  red: { c: '#d92c2c', r: 0.36, m: 0.2 },
  blue: { c: '#2387d8', r: 0.38, m: 0.25 },
  green: { c: '#1f9d55', r: 0.42, m: 0.2 },
  white: { c: '#c3ccd3', r: 0.6, m: 0.05 },
  steel: { c: '#a4afbb', r: 0.46, m: 0.75 },
  iron: { c: '#69747f', r: 0.56, m: 0.5 },
  cap: { c: '#8f9ba7', r: 0.75, m: 0.15 },
  dark: { c: '#2f3843', r: 0.66, m: 0.25 },
  black: { c: '#15181d', r: 0.6, m: 0.2 },
  rubber: { c: '#1b1e22', r: 0.92, m: 0 },
  copper: { c: '#d9743a', r: 0.28, m: 0.9 },
  brick: { c: '#9a4a34', r: 0.9, m: 0 },
  soil: { c: '#7a5b41', r: 1, m: 0 },
  card: { c: '#c69c6d', r: 0.9, m: 0 },
  tape: { c: '#e8d9b4', r: 0.6, m: 0 },
  hazard: { c: '#f7b10a', r: 0.5, m: 0.1, s: 1 },
};

// ------------------------------------------------------------
// Materialien (alle geteilt)
// ------------------------------------------------------------

let env = null;
const materials = new Map();

export function setMachineEnvMap(texture) {
  env = texture;
}

function shared(key, make) {
  if (!materials.has(key)) {
    const m = make();
    m.userData.machine = true;
    materials.set(key, m);
  }
  return materials.get(key);
}

function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}

function texture(source, color = true) {
  const t = new THREE.CanvasTexture(source);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Ein Material für alle festen Teile
function bodyMaterial() {
  return shared('body', () => {
    // Leichte Gebrauchsspuren, damit große Flächen nicht nach Plastik aussehen
    const wear = canvas(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#f4f4f4';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.012)' : 'rgba(255,255,255,0.05)';
        ctx.beginPath();
        ctx.ellipse((i * 89) % w, (i * 151) % h, 8 + (i % 9) * 4, 5 + (i % 5) * 4, i, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 60; i++) {
        ctx.strokeStyle = i % 3 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 0.8;
        const x = (i * 67) % w;
        const y = (i * 113) % h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(i * 2.4) * 14, y + Math.sin(i * 2.4) * 14);
        ctx.stroke();
      }
    });
    const m = new THREE.MeshStandardMaterial({
      map: texture(wear), vertexColors: true, metalness: 0.5, roughness: 0.5, envMap: env, envMapIntensity: 0.8,
    });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 surf;\nvarying vec3 vSurf;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSurf;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float band = abs(fract((vMapUv.x + vMapUv.y) * ${STRIPES}) - 0.5) - 0.25;
          float soft = fwidth((vMapUv.x + vMapUv.y) * ${STRIPES}) + 0.001;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), vSurf.z * smoothstep(-soft, soft, band));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;');
    };
    return m;
  });
}

function glow(color, intensity = 0.9) {
  return shared(`glow${color}${intensity}`, () => new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.45), emissive: color, emissiveIntensity: intensity, roughness: 0.6,
  }));
}

// Glut: hinten weißglühend, zum Rand hin dunkel, mit Kohlenstücken
let embers = null;
function fire(level) {
  return shared(`fire${level}`, () => {
    embers = embers || texture(canvas(128, 128, (ctx, w, h) => {
      const gr = ctx.createRadialGradient(w / 2, h * 0.62, 4, w / 2, h / 2, w * 0.62);
      gr.addColorStop(0, '#ffe27a');
      gr.addColorStop(0.35, '#ff9420');
      gr.addColorStop(0.75, '#e2420a');
      gr.addColorStop(1, '#6a1404');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        ctx.fillStyle = i % 3 ? 'rgba(70,14,4,0.6)' : 'rgba(255,214,110,0.55)';
        ctx.beginPath();
        ctx.ellipse((i * 53) % w, h - ((i * i * 7) % (h * 0.42)), 4 + (i % 5) * 2, 3 + (i % 4) * 1.6, i, 0, Math.PI * 2);
        ctx.fill();
      }
    }));
    return new THREE.MeshStandardMaterial({ color: '#2a1008', roughness: 0.9, emissive: '#ffffff', emissiveMap: embers, emissiveIntensity: level });
  });
}

const lampOff = (color) => shared(`off${color}`, () => new THREE.MeshStandardMaterial({
  color: new THREE.Color(color).multiplyScalar(0.22), roughness: 0.35,
}));

// Die Bauvorschau ersetzt Materialien: dann nichts mehr umschalten
function setMat(mesh, material) {
  if (mesh.material !== material && mesh.material.userData.machine) mesh.material = material;
}

// ------------------------------------------------------------
// Bandoberfläche
// Alle Bänder mit gleichem Tempo teilen sich eine laufende Textur.
// v wächst in Laufrichtung, der Pfeil zeigt nach +v.
// ------------------------------------------------------------

let beltImages = null;

function beltCanvases() {
  if (beltImages) return beltImages;
  const paint = (ctx, w, h, rubber, ribLight, ribDark, arrow) => {
    ctx.fillStyle = rubber;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const y = (i * h) / 4;
      ctx.fillStyle = ribLight;
      ctx.fillRect(0, y, w, 7);
      ctx.fillStyle = ribDark;
      ctx.fillRect(0, y + 7, w, 5);
    }
    if (!arrow) return;
    // Winkel mit Spitze nach oben (= Laufrichtung)
    ctx.fillStyle = arrow;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.12);
    ctx.lineTo(w * 0.76, h * 0.56);
    ctx.lineTo(w * 0.76, h * 0.86);
    ctx.lineTo(w * 0.5, h * 0.42);
    ctx.lineTo(w * 0.24, h * 0.86);
    ctx.lineTo(w * 0.24, h * 0.56);
    ctx.fill();
    ctx.fillStyle = 'rgba(30,32,36,0.35)';
    for (let i = 0; i < 90; i++) ctx.fillRect((i * 97) % w, (i * 59) % h, 3 + (i % 5), 2);
    ctx.fillStyle = '#8b95a1';
    ctx.fillRect(w * 0.035, 0, 5, h);
    ctx.fillRect(w * 0.965 - 5, 0, 5, h);
  };
  const color = canvas(256, 128, (ctx, w, h) => paint(ctx, w, h, '#343b44', '#48515c', '#20252b', '#f5b414'));
  // Rippen als Normal-Map: erst hell zur einen, dann zur anderen Seite geneigt
  const normal = canvas(256, 128, (ctx, w, h) => paint(ctx, w, h, 'rgb(128,128,255)', 'rgb(128,205,215)', 'rgb(128,50,215)', null));
  beltImages = { map: texture(color), normalMap: texture(normal, false) };
  return beltImages;
}

function makeBeltMaterial(phase) {
  const src = beltCanvases();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0 });
  for (const key of ['map', 'normalMap']) {
    m[key] = src[key].clone(); // teilt sich das Bild auf der Grafikkarte
    m[key].needsUpdate = true;
    m[key].offset.y = -phase;
  }
  return m;
}

const PHASES = 16;
const stoppedBelt = (i) => shared(`belt-stop${i}`, () => makeBeltMaterial(i / PHASES));

function runBelt(mesh, speed = 0, elapsed = 0) {
  const v = Math.round(speed * 20) / 20;
  if (v <= 0) {
    // Angehaltene Bänder bleiben (fast) genau dort stehen, wo sie waren
    setMat(mesh, stoppedBelt(Math.round((mesh.userData.phase || 0) * PHASES) % PHASES));
    return;
  }
  const phase = ((elapsed * v) / TILE) % 1;
  const m = shared(`belt${v}`, () => makeBeltMaterial(0));
  m.map.offset.y = m.normalMap.offset.y = -phase;
  mesh.userData.phase = phase;
  setMat(mesh, m);
}

// ------------------------------------------------------------
// Baukasten: sammelt Formen und verschmilzt sie zu einem Mesh
// ------------------------------------------------------------

function flatUV(geo) {
  // Textur-Maß in Metern, je Fläche auf die passende Achse gelegt
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    const a = ax > ay && ax > az ? p.getZ(i) : p.getX(i);
    const b = ay >= ax && ay >= az ? p.getZ(i) : p.getY(i);
    uv[i * 2] = a;
    uv[i * 2 + 1] = b;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Runde Teile: Textur einmal herum, Warnstreifen gehen dabei genau auf
function roundUV(geo, r, h) {
  const uv = geo.attributes.uv;
  const around = Math.max(1, Math.round(Math.PI * 2 * r * STRIPES)) / STRIPES;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * h);
  geo.userData.keepUV = true;
  return geo;
}

class Kit {
  constructor() {
    this.parts = [];
    this.base = null; // optionales Koordinatensystem für die nächsten Teile
  }

  add(st, geometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    geo.clearGroups();
    if (!geometry.userData.keepUV) flatUV(geo);
    for (const key of Object.keys(geo.attributes)) {
      if (!['position', 'normal', 'uv'].includes(key)) geo.deleteAttribute(key);
    }
    const n = geo.attributes.position.count;
    if (st) {
      const c = new THREE.Color(st.c);
      const color = new Float32Array(n * 3);
      const surf = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        color.set([c.r, c.g, c.b], i * 3);
        surf.set([st.r, st.m, st.s || 0], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
      geo.setAttribute('surf', new THREE.BufferAttribute(surf, 3));
    }
    geo.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      new THREE.Vector3(1, 1, 1)
    ));
    if (this.base) geo.applyMatrix4(this.base);
    this.parts.push(geo);
    return this;
  }

  // Kasten mit gebrochenen Kanten
  box(st, w, h, d, x, y, z, rx, ry, rz) {
    return this.add(st, new RoundedBoxGeometry(w, h, d, 1, Math.min(0.035, Math.min(w, h, d) * 0.22)), x, y, z, rx, ry, rz);
  }

  // Einfacher Kasten für kleine, häufige Teile
  brick(st, w, h, d, x, y, z, rx, ry, rz) {
    return this.add(st, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
  }

  cyl(st, rt, rb, h, x, y, z, rx, ry, rz, seg = 20) {
    return this.add(st, roundUV(new THREE.CylinderGeometry(rt, rb, h, seg), rb, h), x, y, z, rx, ry, rz);
  }

  torus(st, r, tube, x, y, z, rx, ry, rz, seg = 28) {
    return this.add(st, roundUV(new THREE.TorusGeometry(r, tube, 8, seg), r, tube * 6), x, y, z, rx, ry, rz);
  }

  ball(st, r, x, y, z, seg = 14) {
    return this.add(st, new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), x, y, z);
  }

  // Schlauch oder Kabel durch Punkte
  pipe(st, r, points, seg = 18) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(st, new THREE.TubeGeometry(curve, seg, r, 7, false));
  }

  // Stange von a nach b
  rod(st, r, a, b, seg = 8) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const dir = to.clone().sub(from);
    const geo = new THREE.CylinderGeometry(r, r, dir.length(), seg).toNonIndexed();
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
    return this.add(st, geo, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }

  mesh(parent, material, name) {
    const geo = mergeGeometries(this.parts);
    const m = new THREE.Mesh(geo, material);
    m.name = name || '';
    m.castShadow = m.receiveShadow = !material.transparent;
    parent.add(m);
    return m;
  }
}

function solid(parent, name, draw) {
  const kit = new Kit();
  draw(kit);
  return kit.mesh(parent, bodyMaterial(), name);
}

// Leuchtende oder durchsichtige Einzelteile (ohne Eckpunktfarben)
function plain(parent, name, material, draw) {
  const kit = new Kit();
  draw(kit);
  const m = kit.mesh(parent, material, name);
  m.castShadow = false;
  return m;
}

function group(parent, name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// ------------------------------------------------------------
// Bandverlauf: at(t) liefert Ort, Querrichtung und Laufrichtung
// v0..v1 ist die Texturstrecke. An Zellgrenzen ist sie immer ganzzahlig,
// dadurch laufen die Pfeile ohne Sprung ins nächste Band.
// ------------------------------------------------------------

function line(x0, z0, x1, z1, v0, v1) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const fx = (x1 - x0) / len;
  const fz = (z1 - z0) / len;
  return { at: (t) => ({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, fx, fz }), seg: 1, len, v0, v1 };
}

function curve(side) {
  // side = +1: Eingang bei +x, -1: Eingang bei -x. Drehpunkt ist die Zellenecke.
  return {
    at: (t) => {
      const a = (t * Math.PI) / 2;
      return { x: side * (1 - Math.sin(a)), z: 1 - Math.cos(a), fx: -side * Math.cos(a), fz: Math.sin(a) };
    },
    seg: 14,
    len: Math.PI / 2,
    v0: 0,
    v1: 3,
  };
}

const PATHS = {
  straight: line(0, -1, 0, 1, 0, 4),
  fromPX: curve(1),
  fromNX: curve(-1),
};
const SIDE_PX = line(0.6, 0, 1, 0, 0.2, 1);
const SIDE_NX = line(-0.6, 0, -1, 0, 0.2, 1);

// Querrichtung = Laufrichtung um 90 Grad gedreht (bei Lauf nach +z ist das +x)
function frameAt(path, t) {
  const f = path.at(t);
  return new THREE.Matrix4().set(
    f.fz, 0, f.fx, f.x,
    0, 1, 0, 0,
    -f.fx, 0, f.fz, f.z,
    0, 0, 0, 1
  );
}

// Zieht ein Profil aus Punkten [quer, hoch] (gegen den Uhrzeigersinn) am Verlauf entlang
function sweep(path, profile, t0 = 0, t1 = 1, open = false) {
  const pos = [];
  const nor = [];
  const uv = [];
  const steps = Math.max(1, Math.ceil(path.seg * (t1 - t0)));
  const frames = Array.from({ length: steps + 1 }, (_, i) => path.at(t0 + ((t1 - t0) * i) / steps));
  const push = (f, s, y, ns, ny, nf, u, v) => {
    pos.push(f.x + f.fz * s, y, f.z - f.fx * s);
    nor.push(f.fz * ns + f.fx * nf, ny, -f.fx * ns + f.fz * nf);
    uv.push(u, v);
  };
  const edges = open ? profile.length - 1 : profile.length;
  for (let e = 0; e < edges; e++) {
    const [s0, y0] = profile[e];
    const [s1, y1] = profile[(e + 1) % profile.length];
    const len = Math.hypot(s1 - s0, y1 - y0);
    const ns = (y1 - y0) / len;
    const ny = -(s1 - s0) / len;
    for (let i = 0; i < steps; i++) {
      const a = frames[i];
      const b = frames[i + 1];
      const ta = t0 + ((t1 - t0) * i) / steps;
      const tb = t0 + ((t1 - t0) * (i + 1)) / steps;
      const va = open ? path.v0 + (path.v1 - path.v0) * ta : ta * path.len;
      const vb = open ? path.v0 + (path.v1 - path.v0) * tb : tb * path.len;
      const u0 = open ? 0.5 + s0 / BELT_W : s0 + y0;
      const u1 = open ? 0.5 + s1 / BELT_W : s1 + y1;
      push(a, s0, y0, ns, ny, 0, u0, va);
      push(a, s1, y1, ns, ny, 0, u1, va);
      push(b, s1, y1, ns, ny, 0, u1, vb);
      push(a, s0, y0, ns, ny, 0, u0, va);
      push(b, s1, y1, ns, ny, 0, u1, vb);
      push(b, s0, y0, ns, ny, 0, u0, vb);
    }
  }
  if (!open) {
    // Stirnseiten
    for (let i = 1; i < profile.length - 1; i++) {
      const [p, q, r] = [profile[0], profile[i], profile[i + 1]];
      for (const k of [p, r, q]) push(frames[0], k[0], k[1], 0, 0, -1, k[0], k[1]);
      for (const k of [p, q, r]) push(frames[steps], k[0], k[1], 0, 0, 1, k[0], k[1]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.userData.keepUV = true;
  return geo;
}

const rect = (s0, s1, y0, y1) => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];

// Seitenwange mit gefasten Kanten; side = +1 oder -1
function railProfile(side) {
  const p = [[0.62, 0.38], [0.72, 0.38], [0.74, 0.4], [0.74, 0.64], [0.72, 0.665], [0.62, 0.665]];
  return side > 0 ? p : p.map(([s, y]) => [-s, y]).reverse();
}
const capProfile = (side) => (side > 0 ? rect(0.605, 0.755, 0.665, 0.69) : rect(-0.755, -0.605, 0.665, 0.69));

// Gestell: Wange, Metallkante, Unterbau und Umlenkrollen
function beltFrame(kit, path, { left = [[0, 1]], right = [[0, 1]], rail = S.teal, from = 0, to = 1 } = {}) {
  kit.add(S.dark, sweep(path, rect(-0.62, 0.62, 0.42, 0.55), from + 0.03, to - 0.03));
  for (const [side, runs] of [[1, right], [-1, left]]) {
    for (const [a, b] of runs) {
      kit.add(rail, sweep(path, railProfile(side), a, b));
      kit.add(S.cap, sweep(path, capProfile(side), a, b));
    }
  }
}

// Rolle quer zum Band mit Achsköpfen außen an der Wange
function beltRoller(kit, path, t) {
  kit.base = frameAt(path, t);
  kit.cyl(S.rubber, 0.068, 0.068, 1.18, 0, 0.51, 0, 0, 0, Math.PI / 2, 14);
  kit.cyl(S.steel, 0.045, 0.045, 1.53, 0, 0.51, 0, 0, 0, Math.PI / 2, 6);
  kit.base = null;
}

function leg(kit, path, t, sides = [-1, 1]) {
  kit.base = frameAt(path, t);
  for (const s of sides) {
    kit.brick(S.iron, 0.09, 0.42, 0.12, s * 0.66, 0.22, 0);
    kit.brick(S.dark, 0.18, 0.035, 0.22, s * 0.66, 0.018, 0);
  }
  if (sides.length === 2) kit.brick(S.iron, 1.24, 0.06, 0.06, 0, 0.2, 0);
  kit.base = null;
}

const beltTop = (path, a, b) => sweep(path, [[BELT_W / 2, BELT_Y], [-BELT_W / 2, BELT_Y]], a, b, true);

function beltMesh(parent, runs) {
  const m = plain(parent, 'belt', stoppedBelt(0), (k) => {
    for (const [path, a = 0, b = 1] of runs) k.add(null, beltTop(path, a, b));
  });
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------
// Richtungspfeile: Grün = Ausgang, Orange = Eingang
// ------------------------------------------------------------

const ARROW_IN = '#ff7a0a';

function arrowGeometry(w, l, thick = 0.02) {
  const s = new THREE.Shape();
  const n = w * 0.24;
  s.moveTo(0, l / 2);
  s.lineTo(-w / 2, l / 2 - l * 0.52);
  s.lineTo(-n, l / 2 - l * 0.52);
  s.lineTo(-n, -l / 2);
  s.lineTo(n, -l / 2);
  s.lineTo(n, l / 2 - l * 0.52);
  s.lineTo(w / 2, l / 2 - l * 0.52);
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false });
  geo.rotateX(Math.PI / 2); // Spitze nach +z, liegt flach
  geo.translate(0, thick, 0);
  return geo;
}

// Pfeile: [x, y, z, Drehung, Breite, Länge]
function arrows(parent, name, list) {
  const color = name === 'arrow-out' ? '#0fc24a' : ARROW_IN;
  return plain(parent, name, glow(color, 0.6), (k) => {
    for (const [x, y, z, ry, w, l, rx = 0] of list) {
      k.base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
      k.add(null, arrowGeometry(w, l), 0, 0, 0, rx);
    }
  });
}

// Pfeile auf den Metallkanten eines Bandes
function beltArrows(parent, outs, ins) {
  const spots = (list, t) => list.flatMap((path) => {
    const f = path.at(t(path));
    const ry = Math.atan2(f.fx, f.fz);
    return [-1, 1].map((s) => [f.x + f.fz * s * 0.68, 0.69, f.z - f.fx * s * 0.68, ry, 0.15, 0.24]);
  });
  if (outs.length) arrows(parent, 'arrow-out', spots(outs, (p) => 1 - 0.17 / p.len));
  // Eingang: schlichte Marke statt Pfeil, sonst wirken lange Bänder unruhig
  plain(parent, 'arrow-in', glow(ARROW_IN, 0.6), (k) => {
    for (const [x, y, z, ry] of spots(ins, (p) => 0.07 / p.len)) k.brick(null, 0.152, 0.03, 0.07, x, y, z, 0, ry, 0);
  });
}

// ------------------------------------------------------------
// Gemeinsame Bauteile
// ------------------------------------------------------------

function basePlate(k, trim) {
  k.box(S.dark, 1.88, 0.1, 1.88, 0, 0.05, 0);
  k.box(trim, 1.7, 0.05, 1.7, 0, 0.115, 0);
  for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) {
    k.cyl(S.steel, 0.05, 0.05, 0.05, x, 0.15, z, 0, 0, 0, 6);
  }
}

// Rahmen auf vier Eckpfosten, der alle Bandrichtungen frei lässt
function portal(k, paint, h) {
  for (const x of [-0.87, 0.87]) for (const z of [-0.87, 0.87]) {
    k.box(paint, 0.15, h, 0.15, x, h / 2, z);
    k.box(S.dark, 0.22, 0.05, 0.22, x, 0.025, z);
    k.box(S.hazard, 0.165, 0.3, 0.165, x, 0.86, z);
  }
  for (const s of [-0.87, 0.87]) {
    k.box(paint, 1.89, 0.16, 0.16, 0, h, s);
    k.box(paint, 0.16, 0.16, 1.89, s, h, 0);
  }
}

const SPLIT_RAIL = [[0, 0.13], [0.87, 1]]; // Lücke für den Seitenausgang

function sideOutput(k, path) {
  k.add(S.dark, sweep(path, rect(-0.62, 0.62, 0.42, 0.55), 0, 0.9));
  for (const s of [1, -1]) {
    k.add(S.teal, sweep(path, railProfile(s)));
    k.add(S.cap, sweep(path, capProfile(s)));
  }
  beltRoller(k, path, 0.83);
}

// Kleiner Bildschirm: zeigt, was aussortiert wird
function filterMaterial(id) {
  return shared(`filter${id}`, () => {
    const def = ITEMS[id];
    const c = canvas(256, 96, (ctx, w, h) => {
      ctx.fillStyle = '#0b1420';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = def ? def.color || '#94a3b8' : '#475569';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      if (def) {
        ctx.fillStyle = def.color || '#94a3b8';
        ctx.beginPath();
        ctx.arc(50, h / 2, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = def ? '#f1f5f9' : '#94a3b8';
      ctx.font = 'bold 34px sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = def ? 'left' : 'center';
      ctx.fillText(def ? def.shortName || def.name : 'KEIN FILTER', def ? 90 : w / 2, h / 2 + 2, def ? 152 : 224);
    });
    return new THREE.MeshBasicMaterial({ map: texture(c) });
  });
}

function screens(parent, y) {
  return plain(parent, 'screen', filterMaterial(null), (k) => {
    for (const s of [1, -1]) {
      const geo = new THREE.PlaneGeometry(0.8, 0.3);
      geo.userData.keepUV = true;
      k.add(null, geo, 0, y, s * 1.005, 0, s > 0 ? 0 : Math.PI, 0);
    }
  });
}

// Druckluft-Schieber für die Sortierer (drückt nach +x)
function pusher(parent) {
  const g = group(parent, 'pusher');
  solid(g, '', (k) => {
    k.box(S.yellow, 0.05, 0.2, 0.78, -0.55, 0.73, 0);
    k.box(S.rubber, 0.03, 0.17, 0.74, -0.52, 0.72, 0);
    k.cyl(S.steel, 0.03, 0.03, 0.42, -0.77, 0.79, 0, 0, 0, Math.PI / 2, 10);
  });
  return g;
}

function pusherBody(k) {
  k.box(S.dark, 0.26, 0.2, 0.3, -0.83, 0.79, 0);
  k.cyl(S.iron, 0.06, 0.06, 0.34, -0.78, 0.79, 0, 0, 0, Math.PI / 2, 14);
}

function smooth(x, a, b) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// ------------------------------------------------------------
// Maschinen: build(g) baut einmal, animate(g) liefert update()
// ------------------------------------------------------------

const MACHINES = {
  conveyor: {
    build(g, shape) {
      const path = PATHS[shape];
      const bent = shape !== 'straight';
      solid(g, 'frame', (k) => {
        beltFrame(k, path);
        beltRoller(k, path, bent ? 0.045 : 0.035);
        beltRoller(k, path, bent ? 0.955 : 0.965);
        if (bent) {
          const outer = shape === 'fromPX' ? -1 : 1;
          leg(k, path, 0.18, [outer]);
          leg(k, path, 0.82, [outer]);
          leg(k, path, 0.5, [-outer]);
        } else {
          leg(k, path, 0.16);
          leg(k, path, 0.84);
        }
      });
      beltMesh(g, [[path]]);
      beltArrows(g, [path], [path]);
    },
    animate(g) {
      const belt = g.getObjectByName('belt');
      return (dt, elapsed, view) => runBelt(belt, view.speed, elapsed);
    },
  },

  splitter: {
    build(g) {
      solid(g, 'frame', (k) => {
        beltFrame(k, PATHS.straight, { left: SPLIT_RAIL, right: SPLIT_RAIL });
        beltRoller(k, PATHS.straight, 0.035);
        beltRoller(k, PATHS.straight, 0.965);
        sideOutput(k, SIDE_PX);
        sideOutput(k, SIDE_NX);
        portal(k, S.yellow, 1.38);
        k.box(S.dark, 0.5, 0.42, 0.5, 0, 0.21, 0);
        // Haube mit Drehweiche
        k.box(S.dark, 1.62, 0.06, 1.62, 0, 1.4, 0);
        k.cyl(S.iron, 0.16, 0.2, 0.14, 0, 1.31, 0);
        // Verteilplatte mit Kugelrollen
        k.cyl(S.iron, 0.44, 0.46, 0.02, 0, 0.585, 0, 0, 0, 0, 28);
        for (let i = 0; i < 12; i++) {
          const r = i < 4 ? 0.14 : 0.32;
          const a = i < 4 ? i * 1.571 + 0.78 : i * 0.785;
          k.add(S.steel, new THREE.SphereGeometry(0.035, 8, 6), Math.cos(a) * r, 0.592, Math.sin(a) * r);
        }
      });
      const flap = group(g, 'flap', 0, 1.0, 0);
      solid(flap, '', (k) => {
        k.cyl(S.steel, 0.035, 0.035, 0.5, 0, 0.05, 0, 0, 0, 0, 10);
        k.cyl(S.yellow, 0.09, 0.09, 0.05, 0, -0.18, 0);
      });
      beltMesh(g, [[PATHS.straight], [SIDE_PX], [SIDE_NX]]);
      beltArrows(g, [PATHS.straight, SIDE_PX, SIDE_NX], [PATHS.straight]);
      // Drei große Pfeile auf der Haube
      const q = Math.PI / 2;
      const out = g.getObjectByName('arrow-out');
      arrows(out, 'arrow-out', [[0, 1.43, 0.42, 0, 0.38, 0.52], [0.42, 1.43, 0, q, 0.38, 0.52], [-0.42, 1.43, 0, -q, 0.38, 0.52]]);
      arrows(g.getObjectByName('arrow-in'), 'arrow-in', [[0, 1.43, -0.46, 0, 0.38, 0.48]]);
    },
    animate(g) {
      const belt = g.getObjectByName('belt');
      const flap = g.getObjectByName('flap');
      return (dt, elapsed, view) => {
        runBelt(belt, view.speed, elapsed);
        if (view.running) flap.rotation.y += dt * 3;
      };
    },
  },

  magnet_sorter: {
    build(g) {
      solid(g, 'frame', (k) => {
        beltFrame(k, PATHS.straight, { right: SPLIT_RAIL });
        beltRoller(k, PATHS.straight, 0.035);
        beltRoller(k, PATHS.straight, 0.965);
        sideOutput(k, SIDE_PX);
        pusherBody(k);
        portal(k, S.red, 1.86);
        // Laufschiene für den Magneten
        for (const z of [-0.2, 0.2]) k.box(S.iron, 1.7, 0.1, 0.07, 0, 1.88, z);
        k.box(S.dark, 0.95, 0.42, 0.06, 0, 1.88, 0.965);
        k.box(S.dark, 0.95, 0.42, 0.06, 0, 1.88, -0.965);
        k.box(S.white, 0.24, 0.34, 0.3, -0.87, 1.3, 0.62);
        k.pipe(S.black, 0.022, [[-0.87, 1.46, 0.62], [-0.8, 1.7, 0.6], [-0.6, 1.98, 0.35], [-0.25, 1.99, 0.05]]);
      });
      const magnet = group(g, 'magnet');
      solid(magnet, '', (k) => {
        // Hufeisen: Bogen, Schenkel und blanke Pole
        k.box(S.iron, 0.34, 0.12, 0.56, 0, 1.96, 0);
        const shape = new THREE.Shape();
        shape.moveTo(0.4, -0.12);
        shape.absarc(0, 0, 0.4, 0, Math.PI, false);
        shape.lineTo(-0.4, -0.12);
        shape.lineTo(-0.19, -0.12);
        shape.absarc(0, 0, 0.19, Math.PI, 0, true);
        shape.lineTo(0.19, -0.12);
        k.add(S.red, new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 18 }), 0, 1.48, -0.12);
        for (const s of [-1, 1]) {
          k.box(S.copper, 0.29, 0.14, 0.34, s * 0.295, 1.31, 0);
          for (let i = 0; i < 3; i++) k.box(S.copper, 0.31, 0.03, 0.36, s * 0.295, 1.265 + i * 0.045, 0);
        }
      });
      plain(magnet, 'poles', lampOff('#dbeafe'), (k) => {
        for (const s of [-1, 1]) k.box(null, 0.22, 0.13, 0.26, s * 0.295, 1.17, 0);
      });
      pusher(g);
      screens(g, 1.88);
      beltMesh(g, [[PATHS.straight], [SIDE_PX]]);
      beltArrows(g, [PATHS.straight, SIDE_PX], [PATHS.straight]);
      arrows(g.getObjectByName('arrow-out'), 'arrow-out', [[0.87, 1.94, 0, Math.PI / 2, 0.42, 0.24]]);
    },
    animate(g) {
      const [belt, magnet, poles, push, screen] = ['belt', 'magnet', 'poles', 'pusher', 'screen'].map((n) => g.getObjectByName(n));
      let p = 0;
      return (dt, elapsed, view) => {
        runBelt(belt, view.speed, elapsed);
        p += ((view.pulse || 0) - p) * Math.min(1, dt * 14);
        push.position.x = p * 0.36;
        magnet.position.x = p * 0.34;
        magnet.position.y = view.running ? Math.sin(elapsed * 9) * 0.006 : 0;
        setMat(poles, view.running ? glow('#9cc9ff', p > 0.25 ? 1.5 : 0.45) : lampOff('#dbeafe'));
        setMat(screen, filterMaterial(view.filter || null));
      };
    },
  },

  optical_sorter: {
    build(g) {
      solid(g, 'frame', (k) => {
        beltFrame(k, PATHS.straight, { right: SPLIT_RAIL });
        beltRoller(k, PATHS.straight, 0.035);
        beltRoller(k, PATHS.straight, 0.965);
        sideOutput(k, SIDE_PX);
        pusherBody(k);
        portal(k, S.white, 1.7);
        // Scannerhaube mit Linse
        k.box(S.blue, 1.56, 0.34, 0.86, 0, 1.72, 0);
        k.box(S.white, 1.1, 0.1, 0.6, 0, 1.92, 0);
        k.box(S.black, 1.3, 0.05, 0.6, 0, 1.54, 0);
        k.cyl(S.dark, 0.17, 0.22, 0.2, 0, 1.44, 0, 0, 0, 0, 24);
        k.torus(S.steel, 0.155, 0.022, 0, 1.34, 0, Math.PI / 2);
        for (const x of [-0.5, 0.5]) {
          k.box(S.dark, 0.2, 0.16, 0.2, x, 1.46, 0, 0, 0, x * 0.7);
        }
        k.box(S.dark, 0.95, 0.42, 0.06, 0, 1.72, 0.965);
        k.box(S.dark, 0.95, 0.42, 0.06, 0, 1.72, -0.965);
        for (let i = 0; i < 5; i++) k.box(S.dark, 0.05, 0.03, 0.42, -0.32 + i * 0.16, 1.975, 0);
      });
      plain(g, 'lens', lampOff('#38bdf8'), (k) => {
        k.add(null, new THREE.SphereGeometry(0.13, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, 1.36, 0);
        for (const x of [-0.5, 0.5]) k.box(null, 0.12, 0.03, 0.12, x * 0.96, 1.372, 0, 0, 0, x * 0.7);
      });
      // Laserfächer: Dreieck von der Linse bis zum Band
      const laser = group(g, 'laser', 0, 1.3, 0);
      const fan = new THREE.BufferGeometry();
      fan.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.56, -0.7, 0, 0.56, -0.7, 0], 3));
      fan.computeVertexNormals();
      laser.add(new THREE.Mesh(fan, shared('laser', () => new THREE.MeshBasicMaterial({
        color: '#3bb8ff', transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }))));
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.012, 0.03), shared('beam', () => new THREE.MeshBasicMaterial({ color: '#7fd6ff' })));
      beam.position.y = -0.705;
      laser.add(beam);
      pusher(g);
      screens(g, 1.72);
      beltMesh(g, [[PATHS.straight], [SIDE_PX]]);
      beltArrows(g, [PATHS.straight, SIDE_PX], [PATHS.straight]);
      arrows(g.getObjectByName('arrow-out'), 'arrow-out', [[0.87, 1.78, 0, Math.PI / 2, 0.42, 0.24]]);
    },
    animate(g) {
      const [belt, laser, lens, push, screen] = ['belt', 'laser', 'lens', 'pusher', 'screen'].map((n) => g.getObjectByName(n));
      let p = 0;
      return (dt, elapsed, view) => {
        runBelt(belt, view.speed, elapsed);
        p += ((view.pulse || 0) - p) * Math.min(1, dt * 14);
        push.position.x = p * 0.36;
        laser.visible = !!view.running;
        laser.rotation.x = Math.sin(elapsed * 3.2) * 0.42;
        setMat(lens, view.running ? glow('#38bdf8', p > 0.25 ? 1.8 : 0.9) : lampOff('#38bdf8'));
        setMat(screen, filterMaterial(view.filter || null));
      };
    },
  },
};

// ------------------------------------------------------------
// Greifarm
// ------------------------------------------------------------

const ARM = {
  shoulder: 0.98, // Höhe der Schulterachse
  upper: 1.55,
  fore: 1.7,
  hand: 0.78, // Handgelenk bis Greifpunkt
};

// Weg des Greifpunkts: Winkel um den Sockel, Abstand und Höhe
function armTarget(pose) {
  const lift = smooth(pose, 0, 0.34);
  const swing = smooth(pose, 0.24, 0.82);
  const drop = smooth(pose, 0.72, 1);
  return {
    angle: Math.PI * (1 - swing), // hinten -> über +x -> vorne
    r: 2.2 - 0.5 * smooth(pose, 0.12, 0.45) + 0.3 * smooth(pose, 0.6, 0.95),
    y: -0.8 + 2.55 * lift - 1.0 * drop,
  };
}

// Kolben: Zylinder sitzt an a, Stange an b, beide zeigen aufeinander
function aimPiston(barrel, rod, ay, az, by, bz) {
  const a = -Math.atan2(by - ay, bz - az);
  barrel.position.y = ay;
  barrel.position.z = az;
  barrel.rotation.x = a;
  rod.position.y = by;
  rod.position.z = bz;
  rod.rotation.x = a + Math.PI;
}

function piston(parent, name, xs, length) {
  const barrel = group(parent, `${name}-barrel`);
  solid(barrel, '', (k) => {
    for (const x of xs) {
      k.cyl(S.dark, 0.058, 0.058, length, x, 0, length / 2, Math.PI / 2, 0, 0, 14);
      k.cyl(S.steel, 0.066, 0.066, 0.05, x, 0, length - 0.02, Math.PI / 2, 0, 0, 14);
      k.cyl(S.iron, 0.07, 0.07, 0.11, x, 0, 0, 0, 0, Math.PI / 2, 12);
    }
  });
  const rod = group(parent, `${name}-rod`);
  solid(rod, '', (k) => {
    for (const x of xs) {
      k.cyl(S.steel, 0.03, 0.03, length, x, 0, length / 2, Math.PI / 2, 0, 0, 10);
      k.cyl(S.iron, 0.062, 0.062, 0.1, x, 0, 0, 0, 0, Math.PI / 2, 12);
    }
  });
}

MACHINES.extractor = {
  build(g) {
    solid(g, 'frame', (k) => {
      basePlate(k, S.dark);
      k.cyl(S.hazard, 0.74, 0.8, 0.13, 0, 0.2, 0, 0, 0, 0, 36);
      k.cyl(S.iron, 0.6, 0.66, 0.26, 0, 0.38, 0, 0, 0, 0, 36);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        k.cyl(S.steel, 0.034, 0.034, 0.04, Math.cos(a) * 0.7, 0.28, Math.sin(a) * 0.7, 0, 0, 0, 6);
      }
      // Zahnkranz
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        k.brick(S.steel, 0.07, 0.07, 0.055, Math.cos(a) * 0.6, 0.54, Math.sin(a) * 0.6, 0, -a, 0);
      }
      // Schaltkasten mit Kabel
      k.box(S.white, 0.3, 0.5, 0.24, -0.76, 0.4, -0.72);
      k.box(S.dark, 0.2, 0.14, 0.02, -0.76, 0.5, -0.595);
      k.pipe(S.black, 0.026, [[-0.62, 0.26, -0.72], [-0.45, 0.18, -0.78], [-0.3, 0.24, -0.66], [-0.24, 0.32, -0.55]]);
    });
    plain(g, 'lamp', lampOff('#22d15f'), (k) => k.cyl(null, 0.05, 0.05, 0.09, -0.76, 0.69, -0.72, 0, 0, 0, 14));
    arrows(g, 'arrow-out', [[0, 0.14, 0.845, 0, 0.6, 0.17], [-0.6, 0.14, 0.72, 0, 0.26, 0.34], [0.6, 0.14, 0.72, 0, 0.26, 0.34]]);
    arrows(g, 'arrow-in', [[0, 0.14, -0.845, 0, 0.6, 0.17]]);

    // Ab hier dreht sich alles; +z ist die Greifrichtung
    const turret = group(g, 'turret');
    solid(turret, '', (k) => {
      k.cyl(S.yellow, 0.52, 0.56, 0.16, 0, 0.64, 0, 0, 0, 0, 32);
      k.box(S.yellow, 0.72, 0.2, 0.78, 0, 0.78, -0.08);
      // Schulterwangen mit Lagerdeckeln
      for (const s of [-1, 1]) {
        k.box(S.yellow, 0.12, 0.5, 0.44, s * 0.27, 0.96, 0);
        k.cyl(S.dark, 0.2, 0.2, 0.08, s * 0.35, ARM.shoulder, 0, 0, 0, Math.PI / 2, 24);
        k.cyl(S.steel, 0.09, 0.09, 0.1, s * 0.36, ARM.shoulder, 0, 0, 0, Math.PI / 2, 6);
      }
      // Gegengewicht und Antrieb
      k.box(S.hazard, 0.7, 0.36, 0.24, 0, 0.94, -0.52);
      k.cyl(S.dark, 0.13, 0.13, 0.3, 0.0, 1.22, -0.46, 0, 0, Math.PI / 2, 18);
      k.pipe(S.black, 0.025, [[0.17, 1.22, -0.46], [0.3, 1.24, -0.42], [0.42, 1.12, -0.24], [0.4, 0.99, -0.04]]);
      // Lager für den Hauptkolben
      for (const s of [-1, 1]) k.box(S.dark, 0.05, 0.14, 0.16, s * 0.12, 0.92, 0.36);
    });

    const upper = group(turret, 'upper', 0, ARM.shoulder, 0);
    solid(upper, '', (k) => {
      const L = ARM.upper;
      k.cyl(S.iron, 0.18, 0.18, 0.4, 0, 0, 0, 0, 0, Math.PI / 2, 24);
      // Kastenträger, zur Mitte dicker
      const side = new THREE.Shape();
      [[-0.12, -0.15], [0.45, -0.19], [L, -0.12], [L, 0.12], [0.5, 0.19], [-0.12, 0.15]].forEach(([z, y], i) => (i ? side.lineTo(z, y) : side.moveTo(z, y)));
      const geo = new THREE.ExtrudeGeometry(side, { depth: 0.24, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
      geo.rotateY(-Math.PI / 2); // Längsachse x -> z
      k.add(S.yellow, geo, 0.12, 0, 0);
      for (const s of [-1, 1]) {
        k.box(S.black, 0.02, 0.17, 0.62, s * 0.146, 0, 0.72);
        k.cyl(S.steel, 0.022, 0.022, 0.3, s * 0.0, 0.0, 0.28 + (s + 1) * 0.42, 0, 0, Math.PI / 2, 6);
      }
      // Ellbogengabel
      for (const s of [-1, 1]) {
        k.box(S.yellow, 0.07, 0.3, 0.34, s * 0.2, 0, L - 0.04);
        k.cyl(S.dark, 0.17, 0.17, 0.07, s * 0.255, 0, L, 0, 0, Math.PI / 2, 24);
        k.cyl(S.steel, 0.07, 0.07, 0.09, s * 0.265, 0, L, 0, 0, Math.PI / 2, 6);
      }
      // Haltebock für den Unterarmkolben und Schlauch zum Ellbogen
      for (const s of [-1, 1]) k.box(S.dark, 0.04, 0.15, 0.16, s * 0.08, 0.23, 0.48);
      k.pipe(S.black, 0.026, [[0.36, 0.02, 0.02], [0.32, 0.2, 0.2], [0.21, 0.2, 0.45], [0.2, 0.16, 0.85], [0.34, 0.2, 1.15], [0.36, 0.04, L]], 24);
      k.pipe(S.red, 0.018, [[0.36, -0.03, 0.02], [0.36, 0.14, 0.24], [0.21, 0.14, 0.45], [0.2, 0.1, 0.85], [0.37, 0.14, 1.18], [0.36, 0, L]], 24);
    });

    const fore = group(upper, 'fore', 0, 0, ARM.upper);
    solid(fore, '', (k) => {
      const L = ARM.fore;
      k.cyl(S.iron, 0.15, 0.15, 0.34, 0, 0, 0, 0, 0, Math.PI / 2, 24);
      const side = new THREE.Shape();
      [[-0.3, -0.03], [-0.05, -0.14], [0.3, -0.13], [L, -0.065], [L, 0.065], [0.2, 0.14], [-0.05, 0.15], [-0.3, 0.08]].forEach(([z, y], i) => (i ? side.lineTo(z, y) : side.moveTo(z, y)));
      const geo = new THREE.ExtrudeGeometry(side, { depth: 0.17, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 2 });
      geo.rotateY(-Math.PI / 2);
      k.add(S.yellow, geo, 0.085, 0, 0);
      k.box(S.hazard, 0.235, 0.21, 0.2, 0, 0, 1.36);
      k.cyl(S.iron, 0.05, 0.05, 0.26, 0, 0.03, -0.28, 0, 0, Math.PI / 2, 12);
      for (const s of [-1, 1]) {
        k.box(S.dark, 0.05, 0.2, 0.24, s * 0.12, 0, L - 0.03);
        k.cyl(S.steel, 0.1, 0.1, 0.06, s * 0.155, 0, L, 0, 0, Math.PI / 2, 18);
      }
      k.pipe(S.black, 0.024, [[0.36, 0.04, 0], [0.33, 0.12, 0.2], [0.17, 0.1, 0.4], [0.13, 0.06, 0.9], [0.17, 0.12, 1.25], [0.17, 0.02, L]], 24);
      k.pipe(S.red, 0.017, [[0.36, 0, 0], [0.36, 0.06, 0.2], [0.17, 0.05, 0.4], [0.13, 0.01, 0.9], [0.2, 0.06, 1.25], [0.17, 0, L]], 24);
    });
    piston(turret, 'boom', [0], 0.5);
    piston(upper, 'stick', [0], 0.42);

    // Hand hängt immer senkrecht
    const hand = group(fore, 'hand', 0, 0, ARM.fore);
    solid(hand, '', (k) => {
      k.cyl(S.iron, 0.075, 0.075, 0.24, 0, 0, 0, 0, 0, Math.PI / 2, 18);
      k.box(S.dark, 0.17, 0.17, 0.17, 0, -0.08, 0);
      k.cyl(S.yellow, 0.12, 0.12, 0.13, 0, -0.21, 0, 0, 0, 0, 24);
      k.cyl(S.steel, 0.055, 0.055, 0.16, 0, -0.33, 0, 0, 0, 0, 16);
      k.cyl(S.dark, 0.15, 0.17, 0.1, 0, -0.44, 0, 0, 0, 0, 24);
      k.torus(S.steel, 0.165, 0.014, 0, -0.485, 0, Math.PI / 2);
      k.pipe(S.black, 0.016, [[0.13, -0.02, 0], [0.2, -0.12, 0.02], [0.2, -0.28, 0.03], [0.13, -0.4, 0.02]]);
    });
    for (let i = 0; i < 3; i++) {
      const mount = group(hand, `mount${i}`, 0, -0.49, 0);
      mount.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const finger = group(mount, `finger${i}`, 0, 0, 0.13);
      solid(finger, '', (k) => {
        // Außen gebogen, Spitze nach innen
        k.cyl(S.steel, 0.036, 0.036, 0.11, 0, 0, 0, 0, 0, Math.PI / 2, 12);
        k.box(S.yellow, 0.07, 0.2, 0.05, 0, -0.085, 0.045, -0.45);
        k.cyl(S.dark, 0.032, 0.032, 0.085, 0, -0.175, 0.09, 0, 0, Math.PI / 2, 10);
        k.box(S.steel, 0.06, 0.2, 0.038, 0, -0.26, 0.055, 0.4);
        k.box(S.rubber, 0.055, 0.09, 0.025, 0, -0.29, 0.02, 0.4);
      });
    }
    group(hand, 'claw', 0, -ARM.hand, 0);
  },
  animate(g) {
    const n = (name) => g.getObjectByName(name);
    const [turret, upper, fore, hand, lamp] = ['turret', 'upper', 'fore', 'hand', 'lamp'].map(n);
    const pistons = ['boom-barrel', 'boom-rod', 'stick-barrel', 'stick-rod'].map(n);
    const fingers = [0, 1, 2].map((i) => n(`finger${i}`));
    g.userData.claw = n('claw');
    const set = (pose, grip) => {
      const t = armTarget(pose);
      const dy = t.y + ARM.hand - ARM.shoulder;
      const d = Math.min(ARM.upper + ARM.fore - 0.001, Math.hypot(t.r, dy));
      // Zwei-Knochen-IK in der Armebene (Kosinussatz), Ellbogen immer oben
      const { upper: a, fore: b } = ARM;
      const up = Math.atan2(dy, t.r) + Math.acos((a * a + d * d - b * b) / (2 * a * d));
      const bend = Math.PI - Math.acos((a * a + b * b - d * d) / (2 * a * b));
      turret.rotation.y = t.angle;
      upper.rotation.x = -up;
      fore.rotation.x = bend;
      hand.rotation.x = up - bend;
      const cos = Math.cos(up);
      const sin = Math.sin(up);
      aimPiston(pistons[0], pistons[1], 0.94, 0.38, ARM.shoulder + 0.62 * sin - 0.17 * cos, 0.62 * cos + 0.17 * sin);
      // Kolben 2 rechnet im Oberarm: hinteres Ende des Unterarms
      const e = -bend;
      aimPiston(pistons[2], pistons[3], 0.27, 0.48, -0.28 * Math.sin(e) + 0.03 * Math.cos(e), ARM.upper - 0.28 * Math.cos(e) - 0.03 * Math.sin(e));
      for (const f of fingers) f.rotation.x = -0.62 + grip * 0.66;
    };
    set(0.5, 0);
    return (dt, elapsed, view) => {
      set(Math.min(1, Math.max(0, view.pose ?? 0.5)), Math.min(1, Math.max(0, view.grip || 0)));
      setMat(lamp, view.running ? glow('#0fc24a', 1) : glow('#ff8a1c', 0.7));
    };
  },
};

// ------------------------------------------------------------
// Bohranlage
// ------------------------------------------------------------

// Schneckenwendel, von beiden Seiten sichtbar
function helix(r0, r1, height, turns) {
  const pos = [];
  const steps = Math.round(turns * 18);
  const at = (i, r) => {
    const a = (i / steps) * turns * Math.PI * 2;
    return [Math.cos(a) * r, (i / steps) * height, Math.sin(a) * r];
  };
  for (let i = 0; i < steps; i++) {
    const [a, b, c, d] = [at(i, r0), at(i, r1), at(i + 1, r1), at(i + 1, r0)];
    pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    const low = (p) => [p[0], p[1] - 0.025, p[2]];
    pos.push(...low(a), ...low(b), ...low(c), ...low(a), ...low(c), ...low(d));
    pos.push(...b, ...c, ...low(c), ...b, ...low(c), ...low(b));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

MACHINES.drill_rig = {
  build(g) {
    solid(g, 'frame', (k) => {
      basePlate(k, S.tealDark);
      // Bohrloch-Kragen mit Erdaushub
      k.cyl(S.black, 0.3, 0.3, 0.03, 0, 0.17, 0, 0, 0, 0, 28);
      k.torus(S.hazard, 0.34, 0.06, 0, 0.19, 0, Math.PI / 2, 0, 0, 32);
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4;
        const r = 0.46 + (i % 4) * 0.06;
        k.add(S.soil, new THREE.DodecahedronGeometry(0.05 + (i % 3) * 0.025, 0), Math.cos(a) * r, 0.16, Math.sin(a) * r, i, i * 2, 0);
      }
      // Bohrturm: vier schräge Beine mit Kreuzstreben
      const H = 2.75;
      const at = (sx, sz, y) => {
        const w = 0.76 - (y / H) * 0.44;
        return [sx * w, y + 0.12, sz * w];
      };
      const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
      corners.forEach(([x, z], i) => {
        const [nx, nz] = corners[(i + 1) % 4];
        k.rod(S.teal, 0.055, at(x, z, 0), at(x, z, H), 10);
        for (const [y0, y1] of [[0.95, 1.75], [1.75, 2.45]]) {
          k.rod(S.steel, 0.02, at(x, z, y0), at(nx, nz, y1), 6);
          k.rod(S.steel, 0.02, at(nx, nz, y0), at(x, z, y1), 6);
        }
        for (const y of [0.95, 1.75, 2.45]) k.rod(S.teal, 0.032, at(x, z, y), at(nx, nz, y), 8);
        k.box(S.dark, 0.2, 0.08, 0.2, x * 0.76, 0.17, z * 0.76);
      });
      // Krone mit Seilrolle
      k.box(S.yellow, 0.84, 0.14, 0.84, 0, H + 0.14, 0);
      k.torus(S.dark, 0.11, 0.035, 0, H + 0.32, 0, 0, Math.PI / 2, 0);
      for (const s of [-1, 1]) k.box(S.dark, 0.04, 0.26, 0.14, s * 0.09, H + 0.29, 0);
      // Motoraggregat hinten am Turm
      k.box(S.yellow, 0.6, 0.34, 0.3, 0, 0.34, -0.78);
      k.cyl(S.dark, 0.05, 0.05, 0.34, 0.2, 0.66, -0.78);
      for (let i = 0; i < 4; i++) k.box(S.dark, 0.44, 0.025, 0.02, 0, 0.24 + i * 0.06, -0.935);
    });
    // Bohrkopf-Schlitten mit Motor, fährt auf und ab
    const sled = group(g, 'sled');
    solid(sled, '', (k) => {
      k.box(S.dark, 0.72, 0.12, 0.3, 0, 1.86, 0);
      k.cyl(S.yellow, 0.21, 0.21, 0.36, 0, 2.06, 0, 0, 0, 0, 24);
      for (let i = 0; i < 4; i++) k.torus(S.dark, 0.212, 0.014, 0, 1.94 + i * 0.08, 0, Math.PI / 2, 0, 0, 24);
      k.cyl(S.steel, 0.1, 0.15, 0.1, 0, 2.29, 0);
      k.cyl(S.steel, 0.018, 0.018, 0.7, 0, 2.66, 0, 0, 0, 0, 8);
      k.cyl(S.iron, 0.12, 0.09, 0.14, 0, 1.74, 0);
      k.pipe(S.black, 0.025, [[0.2, 2.1, 0.05], [0.42, 2.2, -0.1], [0.46, 1.6, -0.45], [0.36, 0.9, -0.66], [0.2, 0.5, -0.72]], 24);
    });
    const auger = group(sled, 'auger');
    solid(auger, '', (k) => {
      k.cyl(S.steel, 0.065, 0.065, 1.7, 0, 0.92, 0, 0, 0, 0, 14);
      k.add(S.iron, helix(0.05, 0.225, 1.3, 5.5), 0, 0.12, 0);
      k.add(S.orange, new THREE.ConeGeometry(0.16, 0.24, 8), 0, 0.04, 0, Math.PI);
    });
    plain(g, 'lamp', lampOff('#ff8a1c'), (k) => {
      for (const s of [-1, 1]) {
        k.cyl(null, 0.06, 0.075, 0.13, s * 0.3, 3.02, 0, 0, 0, 0, 14);
        k.box(null, 0.1, 0.05, 0.02, s * 0.18, 0.44, -0.935);
      }
    });
  },
  animate(g) {
    const [sled, auger, lamp] = ['sled', 'auger', 'lamp'].map((n) => g.getObjectByName(n));
    let depth = 0;
    return (dt, elapsed, view) => {
      const run = !!view.running;
      depth += ((run ? -0.2 + Math.sin(elapsed * 1.6) * 0.14 : 0.1) - depth) * Math.min(1, dt * 4);
      sled.position.y = depth + (run ? Math.sin(elapsed * 40) * 0.004 : 0);
      if (run) auger.rotation.y += dt * 9; // Wendel wandert sichtbar nach oben und fördert
      setMat(lamp, run && elapsed % 0.9 < 0.55 ? glow('#ff8a1c', 1.5) : lampOff('#ff8a1c'));
    };
  },
};

// ------------------------------------------------------------
// Schmelzofen
// ------------------------------------------------------------

const LAMPS = 5;

MACHINES.smelter = {
  build(g) {
    const intake = line(0, -1, 0, -0.5, 0, 1);
    const outlet = line(0, 0.5, 0, 1, 0, 1);
    solid(g, 'frame', (k) => {
      for (const p of [intake, outlet]) {
        beltFrame(k, p, { from: p === outlet ? 0 : 0.05, to: p === intake ? 1 : 0.95 });
      }
      beltRoller(k, intake, 0.14);
      beltRoller(k, outlet, 0.86);
      // Ofenkörper: Sockel, gemauerter Bauch, Stahlmantel, Haube
      k.box(S.dark, 1.88, 0.3, 1.36, 0, 0.15, 0);
      const body = [[-0.88, 0.28, 0.5], [0.88, 0.28, 0.5]];
      for (const [x] of body) k.box(S.brick, 0.34, 1.0, 1.16, x * 0.86, 0.8, 0);
      k.box(S.black, 1.2, 1.0, 0.7, 0, 0.8, 0);
      for (const z of [-0.5, 0.5]) k.box(S.brick, 1.5, 0.28, 0.2, 0, 1.2, z);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(S.dark, 0.35, 0.018, 1.17, s * 0.757, 0.5 + i * 0.2, 0);
      for (const s of [-1, 1]) for (const z of [-0.55, 0.55]) k.box(S.orange, 0.14, 1.12, 0.14, s * 0.88, 0.84, z);
      k.box(S.orange, 1.9, 0.18, 1.32, 0, 1.44, 0);
      k.box(S.dark, 1.62, 0.2, 1.08, 0, 1.62, 0);
      k.cyl(S.iron, 0.34, 0.56, 0.32, 0, 1.86, 0, 0, 0, 0, 28);
      k.torus(S.steel, 0.35, 0.03, 0, 2.02, 0, Math.PI / 2);
      // Kamin und Abgasrohr
      k.cyl(S.dark, 0.15, 0.17, 0.95, 0, 2.45, 0, 0, 0, 0, 22);
      k.cyl(S.hazard, 0.162, 0.162, 0.16, 0, 2.55, 0, 0, 0, 0, 22);
      k.torus(S.steel, 0.155, 0.028, 0, 2.92, 0, Math.PI / 2);
      k.pipe(S.copper, 0.05, [[-0.72, 1.6, 0.3], [-0.72, 1.86, 0.3], [-0.62, 1.98, 0.24], [-0.3, 2.0, 0.1]]);
      // Fensterrahmen an den Seiten
      for (const s of [-1, 1]) {
        k.torus(S.steel, 0.25, 0.045, s * 0.925, 0.84, 0, 0, Math.PI / 2, 0);
        for (const a of [-0.09, 0.09]) k.box(S.dark, 0.04, 0.48, 0.03, s * 0.95, 0.84, a);
        k.box(S.dark, 0.05, 0.2, 0.86, s * 0.94, 1.44, 0);
      }
      k.box(S.dark, 0.92, 0.17, 0.05, 0, 1.44, 0.655);
      // Kettenvorhang am Einlauf
      for (let i = -4; i <= 4; i++) k.brick(S.iron, 0.09, 0.34, 0.02, i * 0.125, 0.92, -0.54, 0.05);
    });
    plain(g, 'fire', fire(0.05), (k) => {
      const pane = (geo, ...at) => {
        geo.userData.keepUV = true;
        k.add(null, geo, ...at);
      };
      for (const s of [-1, 1]) {
        pane(new THREE.CircleGeometry(0.24, 24), s * 0.94, 0.84, 0, 0, (s * Math.PI) / 2, 0);
        pane(new THREE.PlaneGeometry(1.16, 0.5), 0, 0.82, s * 0.36, 0, s > 0 ? 0 : Math.PI, 0);
      }
      pane(new THREE.CircleGeometry(0.13, 16), 0, 2.9, 0, -Math.PI / 2);
    });
    for (let i = 0; i < LAMPS; i++) {
      const d = (i - (LAMPS - 1) / 2) * 0.16;
      plain(g, `lamp${i}`, lampOff('#ffc21a'), (k) => {
        k.box(null, 0.1, 0.09, 0.03, d, 1.44, 0.685);
        k.box(null, 0.03, 0.12, 0.11, 0.965, 1.44, -d);
        k.box(null, 0.03, 0.12, 0.11, -0.965, 1.44, d);
      });
    }
    for (let i = 0; i < 4; i++) {
      const puff = plain(g, `puff${i}`, shared('smoke', () => new THREE.MeshStandardMaterial({
        color: '#9aa3ad', transparent: true, opacity: 0.22, roughness: 1, depthWrite: false,
      })), (k) => k.ball(null, 0.2, 0, 0, 0, 10));
      puff.visible = false;
    }
    beltMesh(g, [[intake], [outlet]]);
    beltArrows(g, [outlet], [intake]);
    arrows(g.getObjectByName('arrow-out'), 'arrow-out', [[0, 1.725, 0.38, 0, 0.5, 0.26]]);
  },
  animate(g) {
    const [belt, glut] = ['belt', 'fire'].map((n) => g.getObjectByName(n));
    const lamps = Array.from({ length: LAMPS }, (_, i) => g.getObjectByName(`lamp${i}`));
    const puffs = [0, 1, 2, 3].map((i) => g.getObjectByName(`puff${i}`));
    let heat = 0;
    return (dt, elapsed, view) => {
      runBelt(belt, view.speed, elapsed);
      heat += ((view.running ? 1 : 0) - heat) * Math.min(1, dt * 1.5);
      // Glut flackert in wenigen Stufen
      const step = heat < 0.15 ? 0 : heat < 0.6 ? 1 : 2 + Math.round((Math.sin(elapsed * 7) + Math.sin(elapsed * 11.3)) * 0.5 + 1);
      setMat(glut, fire([0.05, 0.4, 0.95, 1.1, 1.25][step]));
      const p = view.progress || 0;
      lamps.forEach((l, i) => setMat(l, view.running && p * LAMPS > i + 0.02 ? glow('#ffc21a', 1) : lampOff('#ffc21a')));
      puffs.forEach((puff, i) => {
        const t = (elapsed * 0.35 + i / 4) % 1;
        puff.visible = heat > 0.3;
        puff.position.set(Math.sin(t * 4 + i) * 0.1, 2.95 + t * 1.1, Math.cos(t * 3 + i * 2) * 0.08);
        puff.scale.setScalar(heat * (0.35 + t * 1.1) * (t > 0.7 ? (1 - t) / 0.3 : 1) + 0.001);
      });
    };
  },
};

// ------------------------------------------------------------
// Versandstation
// ------------------------------------------------------------

const euroMaterial = (bright) => shared(`euro${bright}`, () => {
  const c = canvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = bright ? '#c8ffd9' : '#17803f';
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 7;
    ctx.strokeStyle = bright ? '#17803f' : '#8df0ae';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = bright ? '#0c5a2a' : '#d9ffe5';
    ctx.font = 'bold 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('€', w / 2, h / 2 + 5);
  });
  return new THREE.MeshBasicMaterial({ map: texture(c), color: bright ? '#ffffff' : '#d5d5d5' });
});

function parcel(k, w, h, d, x, y, z, ry) {
  k.box(S.card, w, h, d, x, y + h / 2, z, 0, ry, 0);
  k.box(S.tape, w * 0.18, h + 0.008, d + 0.008, x, y + h / 2, z, 0, ry, 0);
}

MACHINES.shipper = {
  build(g) {
    const intake = line(0, -1, 0, 0.5, 0, 3);
    solid(g, 'frame', (k) => {
      beltFrame(k, intake, { from: 0.02, to: 1 });
      beltRoller(k, intake, 0.046);
      leg(k, intake, 0.12);
      // Häuschen: Wände, Rückwand, Dach
      k.box(S.dark, 1.9, 0.1, 1.42, 0, 0.05, 0.24);
      for (const s of [-1, 1]) {
        k.box(S.green, 0.12, 1.62, 1.36, s * 0.87, 0.85, 0.24);
        k.box(S.white, 0.14, 0.14, 1.37, s * 0.87, 1.16, 0.24);
        k.box(S.hazard, 0.16, 0.5, 0.12, s * 0.87, 0.32, -0.42);
        k.box(S.hazard, 0.16, 0.5, 0.12, s * 0.87, 0.32, 0.9);
      }
      k.box(S.dark, 1.9, 0.14, 1.5, 0, 1.7, 0.24);
      k.box(S.green, 1.9, 0.26, 0.12, 0, 1.52, -0.42);
      k.box(S.green, 1.9, 0.12, 0.12, 0, 1.58, 0.9);
      k.box(S.black, 1.64, 1.4, 0.03, 0, 0.85, 0.3);
      k.cyl(S.iron, 0.1, 0.1, 1.6, 0, 1.52, 0.78, 0, 0, Math.PI / 2, 16);
      // Laderampe mit Paketen hinter dem Rolltor
      k.box(S.iron, 1.6, 0.42, 0.62, 0, 0.29, 0.62);
      k.box(S.hazard, 1.6, 0.1, 0.03, 0, 0.44, 0.945);
      parcel(k, 0.5, 0.34, 0.36, -0.42, 0.5, 0.6, 0.08);
      parcel(k, 0.42, 0.28, 0.34, 0.1, 0.5, 0.6, -0.1);
      parcel(k, 0.36, 0.42, 0.34, 0.54, 0.5, 0.6, 0.05);
      parcel(k, 0.3, 0.22, 0.28, -0.4, 0.84, 0.6, -0.2);
      // Streifenvorhang am Einlauf
      for (let i = -4; i <= 4; i++) k.brick(S.rubber, 0.12, 0.44, 0.015, i * 0.128, 1.18, -0.4 + (i % 2) * 0.012, 0.06);
      // Schild-Halter
      k.cyl(S.iron, 0.035, 0.035, 0.24, 0, 1.86, 0.0);
    });
    // Rolltor vorne: hängt oben, fährt beim Verkauf hoch
    const gate = group(g, 'gate', 0, 1.5, 0.92);
    solid(gate, '', (k) => {
      for (let i = 0; i < 6; i++) k.box(i === 5 ? S.yellow : S.steel, 1.58, 0.105, 0.03, 0, -0.055 - i * 0.11, 0);
    });
    // Drehendes Euro-Schild
    const sign = group(g, 'sign', 0, 2.16, 0.0);
    solid(sign, '', (k) => k.torus(S.steel, 0.27, 0.03, 0, 0, 0));
    plain(sign, 'euro', euroMaterial(false), (k) => {
      for (const s of [1, -1]) {
        const geo = new THREE.CircleGeometry(0.265, 28);
        geo.userData.keepUV = true;
        k.add(null, geo, 0, 0, s * 0.014, 0, s > 0 ? 0 : Math.PI, 0);
      }
    });
    plain(g, 'lamp', lampOff('#22d15f'), (k) => {
      for (const s of [-1, 1]) {
        k.cyl(null, 0.06, 0.07, 0.11, s * 0.78, 1.82, -0.36, 0, 0, 0, 14);
        k.cyl(null, 0.06, 0.07, 0.11, s * 0.78, 1.82, 0.84, 0, 0, 0, 14);
      }
    });
    beltMesh(g, [[intake, 0, 0.86]]);
    beltArrows(g, [], [intake]);
    arrows(g.getObjectByName('arrow-in'), 'arrow-in', [[0, 1.52, -0.485, 0, 0.3, 0.2, Math.PI / 2]]);
  },
  animate(g) {
    const [belt, gate, sign, euro, lamp] = ['belt', 'gate', 'sign', 'euro', 'lamp'].map((n) => g.getObjectByName(n));
    let p = 0;
    return (dt, elapsed, view) => {
      runBelt(belt, view.speed, elapsed);
      const pulse = view.pulse || 0;
      p += (pulse - p) * Math.min(1, dt * 9);
      gate.scale.y = 1 - p * 0.72;
      sign.rotation.y = Math.sin(elapsed * 0.8) * 0.5;
      sign.scale.setScalar(1 + p * 0.28);
      const flash = pulse > 0.03 && (pulse * 4) % 1 > 0.3;
      setMat(euro, euroMaterial(flash));
      setMat(lamp, flash ? glow('#22d15f', 1.8) : view.running ? glow('#0fc24a', 0.6) : lampOff('#22d15f'));
    };
  },
};

// Unbekannte Maschine: neutraler Kasten
MACHINES.unknown = {
  build(g) {
    solid(g, 'frame', (k) => {
      basePlate(k, S.teal);
      k.box(S.iron, 1.2, 1, 1.2, 0, 0.64, 0);
    });
    arrows(g, 'arrow-out', [[0, 0.15, 0.76, 0, 0.5, 0.26]]);
  },
  animate: () => () => {},
};

// ------------------------------------------------------------

const prototypes = new Map();
const IDLE = { running: false, speed: 0 };

export function createMachineModel(id, textures, opts = {}) {
  const type = MACHINES[id] ? id : 'unknown';
  const shape = type === 'conveyor' && PATHS[opts.shape] ? opts.shape : 'straight';
  const key = `${type}-${shape}`;
  if (!prototypes.has(key)) {
    const proto = new THREE.Group();
    MACHINES[type].build(proto, shape);
    prototypes.set(key, proto);
  }
  // Kopie teilt sich Formen und Materialien mit dem Original
  const g = prototypes.get(key).clone(true);
  const animate = MACHINES[type].animate(g);
  g.userData.update = (dt, elapsed, view) => animate(dt, elapsed, view || IDLE);
  return g;
}
