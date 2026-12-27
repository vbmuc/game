// ============================================================
// ScrapSort — Statische Teile zusammenfassen
// Viele kleine Kisten und Zylinder werden pro Material zu einem einzigen
// Mesh verschmolzen, damit die Halle nur wenige Zeichenaufrufe braucht.
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

// Farbton für die Sammelmaterialien (Farbe steckt in den Eckpunkten).
// boost > 1 lässt Leuchtflächen überstrahlen.
export const tone = (mat, color, boost = 1) => ({ mat, color: new THREE.Color(color).multiplyScalar(boost) });

export class Batch {
  constructor(parent) {
    this.parent = parent;
    this.lists = new Map();
    this.base = new THREE.Matrix4();
  }

  // Alles in fn() wird relativ zu diesem Punkt gebaut
  at(x, y, z, ry, fn) {
    const old = this.base.clone();
    this.base.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
    fn();
    this.base.copy(old);
  }

  add(paint, geo, matrix = null) {
    const mat = paint.mat || paint;
    if (matrix) geo.applyMatrix4(matrix);
    geo.applyMatrix4(this.base);
    if (geo.index) geo = geo.toNonIndexed();
    const n = geo.attributes.position.count;
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (mat.vertexColors) {
      const c = paint.color || new THREE.Color(1, 1, 1);
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(arr, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    }
    if (!this.lists.has(mat)) this.lists.set(mat, []);
    this.lists.get(mat).push(geo);
  }

  // rot = [x, y, z] in Radiant
  box(paint, w, h, d, x, y, z, rot = null) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if ((paint.mat || paint).map) {
      // Textur in Metern: Wellblech ist überall gleich breit
      const uv = geo.attributes.uv;
      for (let i = 0; i < 24; i++) {
        const f = i >> 2;
        uv.setXY(i, uv.getX(i) * (f < 2 ? d : w), uv.getY(i) * (f === 2 || f === 3 ? d : h));
      }
    }
    this.add(paint, geo, place(x, y, z, rot));
  }

  cyl(paint, r, h, x, y, z, { r2 = r, seg = 14, rot = null, open = false } = {}) {
    this.add(paint, new THREE.CylinderGeometry(r2, r, h, seg, 1, open), place(x, y, z, rot));
  }

  // Stab von a nach b
  strut(paint, a, b, t = 0.12, round = false) {
    const va = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(va);
    const len = dir.length();
    const geo = round ? new THREE.CylinderGeometry(t / 2, t / 2, len, 10) : new THREE.BoxGeometry(t, len, t);
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
    m.setPosition(va.addScaledVector(dir, 0.5));
    this.add(paint, geo, m);
  }

  // Bildfläche aus einem Atlas: region = [u0, v0, u1, v1]
  quad(paint, region, w, h, x, y, z, rot = null) {
    const geo = new THREE.PlaneGeometry(w, h);
    const uv = geo.attributes.uv;
    const [u0, v0, u1, v1] = region;
    for (let i = 0; i < 4; i++) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    this.add(paint, geo, place(x, y, z, rot));
  }

  flush() {
    for (const [mat, geos] of this.lists) {
      const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
      mesh.castShadow = !mat.transparent && !mat.isMeshBasicMaterial && !mat.userData.noCast;
      mesh.receiveShadow = !mat.isMeshBasicMaterial;
      this.parent.add(mesh);
    }
    this.lists.clear();
  }
}

function place(x, y, z, rot) {
  const m = new THREE.Matrix4();
  if (rot) m.makeRotationFromEuler(new THREE.Euler(...rot));
  return m.setPosition(x, y, z);
}

// Fertige Gruppe (Kiste, Ausstellungsmodell) pro Material zusammenfassen
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert();
  const lists = new Map();
  const done = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const key of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(key)) geo.deleteAttribute(key);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.morphAttributes = {};
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!lists.has(o.material)) lists.set(o.material, { geos: [], cast: false, receive: false });
    const l = lists.get(o.material);
    l.geos.push(geo);
    l.cast ||= o.castShadow;
    l.receive ||= o.receiveShadow;
    done.push(o);
  });
  for (const o of done) o.removeFromParent();
  for (const [mat, l] of lists) {
    const mesh = new THREE.Mesh(mergeGeometries(l.geos), mat);
    mesh.castShadow = l.cast;
    mesh.receiveShadow = l.receive;
    group.add(mesh);
  }
  return group;
}
