// ============================================================
// ScrapSort: Fabrik – Förderbänder, Greifarme und Maschinen
//
// Jede Zelle ist 2 x 2 m groß. Richtungen sind Zahlen 0..3 (+z, +x, -z, -x),
// rot ist die Ausgangsrichtung einer Maschine. Ein Teil läuft in jeder Zelle
// von d = 0 (Eingangskante) über d = 1 (Mitte) bis d = 2 (Ausgangskante).
// ============================================================

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEMS, BOREHOLE_LAYERS, SMELT_RECIPES } from './data.js';
import { createItemModel, createMachineModel } from './models.js';
import { easeOutBack } from './effects.js';

const CELL = 2;
export const BELT_SPEED = 2; // Meter pro Sekunde
export const ITEM_GAP = 0.6; // Mindestabstand zweier Teile
const STOP = 1 - ITEM_GAP; // Haltelinie vor der Mitte
const BELT_END = 1.7; // hier warten Teile, wenn vorne nichts steht
const BELT_TOP = 0.6; // Bandoberfläche über dem Boden
const ITEM_SCALE = 0.88;
const REACH = 12;
const SMELT_TIME = 2;
const SMELT_BUFFER = 4;
const DRILL_TIME = 3.6;
const DRILL_RANGE = 5.6;
const ARM = { grab: 0.3, over: 0.8, back: 0.9 };
const EPS = 1e-4;
const ARC = Math.PI / 2;

const DIRS = [{ x: 0, z: 1 }, { x: 1, z: 0 }, { x: 0, z: -1 }, { x: -1, z: 0 }];
const turn = (dir, n) => (dir + n) & 3;
const cellKey = (gx, gz) => gx * 4096 + gz;
const snap = (v) => Math.round(v / CELL) * CELL;

// Ein- und Ausgänge relativ zur Vorderseite: 0 vorne, 1 rechts (+x), 2 hinten, 3 links (-x)
const OUTPUTS = {
  conveyor: [0], splitter: [0, 3, 1], extractor: [0], drill_rig: [],
  magnet_sorter: [0, 1], optical_sorter: [0, 1], smelter: [0], shipper: [],
};
const INPUTS = {
  conveyor: [2, 1, 3], splitter: [2], extractor: [], drill_rig: [],
  magnet_sorter: [2], optical_sorter: [2], smelter: [2], shipper: [2, 1, 3],
};
const holdsItems = (id) => INPUTS[id].length > 0;
const accepts = (m, side) => INPUTS[m.id].includes(turn(side, -m.rot));

export function createFactory(cb) {
  const { scene, textures, camera, warehouse, audio } = cb;
  const FY = warehouse.floorY;
  const hole = warehouse.boreholePos;
  const holeRadius = warehouse.boreholeRadius;

  const machines = new Map();
  const loose = []; // Teile, die auf dem Boden liegen
  let order = []; // Reihenfolge der Berechnung: Abnehmer zuerst
  let tick = 0;
  let grants = 0;
  let clock = 0;

  const at = (gx, gz) => machines.get(cellKey(gx, gz));
  const neighbour = (m, dir) => at(m.gx + DIRS[dir].x * CELL, m.gz + DIRS[dir].z * CELL);

  function newItem(id, d = 0, side = 2) {
    return { id, d, in: side, out: -1, tick: 0, x: 0, y: 0, z: 0, ox: 0, oy: 0, oz: 0, yaw: Math.random() * 6.28, dir: null, lift: itemPool(id).lift };
  }

  // Greifarm: die Klaue liegt eine Zelle hinter ihm und muss über dem Loch sein
  function armReaches(gx, gz, rot) {
    return Math.hypot(gx - DIRS[rot].x * CELL - hole.x, gz - DIRS[rot].z * CELL - hole.z) < holeRadius;
  }
  const nearHole = (gx, gz) => Math.hypot(gx - hole.x, gz - hole.z) <= DRILL_RANGE;

  // ------------------------------------------------------------
  // Position eines Teils
  // ------------------------------------------------------------
  function locate(m, it) {
    let x = m.gx;
    let z = m.gz;
    let heading;
    if (m.k !== 1) {
      const a = DIRS[m.side];
      const b = DIRS[m.rot];
      const t = (it.d / 2) * ARC;
      const u = 1 - Math.sin(t);
      const v = 1 - Math.cos(t);
      x += a.x * u + b.x * v;
      z += a.z * u + b.z * v;
      heading = turn(m.side, 2) * ARC + (turn(m.rot, -m.side) === 1 ? -t : t);
    } else if (it.out < 0) {
      const a = DIRS[it.in];
      x += a.x * (1 - it.d);
      z += a.z * (1 - it.d);
      heading = turn(it.in, 2) * ARC;
    } else {
      const b = DIRS[it.out];
      x += b.x * (it.d - 1);
      z += b.z * (it.d - 1);
      heading = it.out * ARC;
    }
    it.x = x;
    it.y = FY + BELT_TOP + it.lift;
    it.z = z;
    it.heading = heading;
  }

  // Nach einem Umbau gleitet das Teil von der alten zur neuen Stelle
  function relocate(m, it) {
    const x = it.x + it.ox;
    const y = it.y + it.oy;
    const z = it.z + it.oz;
    locate(m, it);
    it.ox = x - it.x;
    it.oy = y - it.y;
    it.oz = z - it.z;
  }

  // ------------------------------------------------------------
  // Aufbau: Nachbarn, Kurven und Reihenfolge
  // ------------------------------------------------------------
  function buildMesh(m, shape) {
    if (m.mesh) scene.remove(m.mesh);
    m.mesh = createMachineModel(m.id, textures, { shape });
    cb.shine(m.mesh);
    m.mesh.position.set(m.gx, FY + 0.02, m.gz);
    m.mesh.rotation.y = m.rot * ARC;
    scene.add(m.mesh);
  }

  function setShape(m, side) {
    m.side = side;
    m.k = side < 0 ? 1 : 2 / ARC; // Kurve ist kürzer als die Gerade
    m.wantSide = side;
    m.holder = null;
    buildMesh(m, side < 0 ? 'straight' : turn(side, -m.rot) === 1 ? 'fromPX' : 'fromNX');
    for (const it of m.items) {
      if (side >= 0 && it.out < 0) it.in = side;
      relocate(m, it);
    }
  }

  function applyShape(m) {
    if (m.side === m.wantSide) return;
    // Erst umbauen, wenn kein Teil mehr von einer anderen Seite kommt
    if (m.wantSide >= 0) {
      for (const it of m.items) if (it.out < 0 && it.in !== m.wantSide && it.d < 1) return;
    }
    setShape(m, m.wantSide);
  }

  function relink() {
    for (const m of machines.values()) {
      m.fed = 0;
      m.feeders = 0;
      for (let dir = 0; dir < 4; dir++) m.next[dir] = null;
    }
    for (const m of machines.values()) {
      for (const rel of OUTPUTS[m.id]) {
        const dir = turn(m.rot, rel);
        const n = neighbour(m, dir);
        if (!n || !holdsItems(n.id)) continue;
        const side = turn(dir, 2);
        if (m.id === 'extractor') {
          // Der Greifarm legt in der Mitte ab, egal wie das Ziel steht
          m.next[dir] = n;
          n.fed++;
          if (side === turn(n.rot, 2)) n.feeders |= 1 << side;
        } else if (accepts(n, side)) {
          m.next[dir] = n;
          n.fed++;
          n.feeders |= 1 << side;
        }
      }
    }
    for (const m of machines.values()) {
      if (m.id !== 'conveyor') continue;
      const back = m.feeders & (1 << turn(m.rot, 2));
      const right = m.feeders & (1 << turn(m.rot, 1));
      const left = m.feeders & (1 << turn(m.rot, 3));
      m.wantSide = back || !right === !left ? -1 : turn(m.rot, right ? 1 : 3);
      applyShape(m);
    }
    const seen = new Set();
    order = [];
    const visit = (m) => {
      if (!m || seen.has(m)) return;
      seen.add(m);
      for (const n of m.next) visit(n);
      order.push(m);
    };
    for (const m of machines.values()) visit(m);
    showReachCells(null);
  }

  // Teile nach Drehen/Ersetzen neu einordnen: jeder Arm behält seine Himmelsrichtung
  function resettle(m) {
    const kept = [];
    for (const it of m.items) {
      const side = it.out < 0 ? it.in : it.out;
      const isOut = OUTPUTS[m.id].includes(turn(side, -m.rot));
      const isIn = accepts(m, side);
      if (it.d === 1 && it.out < 0) it.in = turn(m.rot, 2);
      else if (it.out < 0 && !isIn && isOut) {
        it.out = side;
        it.d = 2 - it.d;
      } else if (it.out >= 0 && !isOut && isIn) {
        it.in = side;
        it.out = -1;
        it.d = 2 - it.d;
      } else if (it.out < 0 ? !isIn : !isOut) {
        returnItem(it);
        continue;
      }
      kept.push(it);
    }
    m.items = kept;
    m.holder = m.id === 'conveyor' && m.k !== 1 ? null : kept.find((it) => it.out < 0 && it.d > STOP + EPS) || null;
  }

  // Über Bänder steigt man einfach hinweg, die großen Maschinen sind fest
  function colliderFor(id, gx, gz) {
    const flat = id === 'conveyor';
    const w = flat ? 0.75 : 0.85;
    const box = { minX: gx - w, maxX: gx + w, minZ: gz - w, maxZ: gz + w };
    return flat ? { ...box, top: FY + 0.55, step: 0.6 } : box;
  }

  function addMachine(id, gx, gz, rot) {
    const m = {
      id, gx, gz, rot, mesh: null, items: [], next: [null, null, null, null],
      side: -1, wantSide: -1, k: 1, fed: 0, feeders: 0,
      holder: null, stamp: [0, 0, 0, 0], moved: false, roundRobin: 0, speed: BELT_SPEED,
      view: { running: false, speed: 0, pose: 0, grip: 0, progress: 0, pulse: 0, filter: null },
      pop: 1, pulse: 0, t: 0,
    };
    if (id === 'extractor') Object.assign(m, { phase: 'grab', carry: null });
    if (id === 'optical_sorter') m.filter = 'kupfer';
    if (id === 'magnet_sorter') m.filter = 'eisen';
    if (id === 'smelter') Object.assign(m, { buffer: {}, job: null, ready: null });
    if (id === 'drill_rig') m.ok = true;
    machines.set(cellKey(gx, gz), m);
    m.box = colliderFor(id, gx, gz);
    cb.colliders.push(m.box);
    buildMesh(m, 'straight');
    return m;
  }

  function dropLoose(id, x, z) {
    const it = newItem(id);
    loose.push(Object.assign(it, { x, y: FY + 0.02 + it.lift, z }));
  }

  // Zurück in die Tasche; ist sie voll, bleibt das Teil am Boden liegen
  function returnItem(it) {
    if (!cb.give(it.id)) dropLoose(it.id, it.x, it.z);
  }

  function returnContents(m) {
    for (const it of m.items) returnItem(it);
    m.items = [];
    const extra = [];
    if (m.carry) extra.push(m.carry.id);
    if (m.job) extra.push(m.job, m.job);
    if (m.ready) extra.push(m.ready);
    for (const [id, n] of Object.entries(m.buffer || {})) for (let i = 0; i < n; i++) extra.push(id);
    for (const id of extra) returnItem({ id, x: m.gx + (Math.random() - 0.5), z: m.gz + (Math.random() - 0.5) });
  }

  // ------------------------------------------------------------
  // Transport
  // ------------------------------------------------------------
  // Abstand des hintersten Teils von der Eingangskante, in Metern
  function tailDistance(m, side) {
    let tail = 9;
    for (const it of m.items) {
      if ((m.k !== 1 || (it.out < 0 && it.in === side)) && it.d < tail) tail = it.d;
    }
    return tail / m.k;
  }

  function insert(m, it) {
    const gap = ITEM_GAP * m.k;
    if (m.holder) return false;
    for (const o of m.items) if (Math.abs(o.d - 1) < gap - EPS) return false;
    if (m.id === 'smelter' && SMELT_RECIPES[it.id] && (m.buffer[it.id] || 0) >= SMELT_BUFFER) return false;
    it.d = 1;
    it.out = -1;
    it.in = m.k === 1 ? turn(m.rot, 2) : m.side;
    if (m.k === 1) m.holder = it;
    it.tick = tick;
    m.items.push(it);
    relocate(m, it);
    m.moved = true;
    return true;
  }

  // Wer darf als Nächstes durch die Mitte? Die Seite, die am längsten nicht dran war.
  function mayPass(m, it) {
    if (m.holder) return false;
    if (m.id === 'smelter') {
      if (m.ready) return false;
      if (SMELT_RECIPES[it.id] && (m.buffer[it.id] || 0) >= SMELT_BUFFER) return false;
    }
    for (const o of m.items) {
      if (o.out < 0 && o.in !== it.in && o.d >= STOP - EPS && m.stamp[o.in] < m.stamp[it.in]) return false;
    }
    m.stamp[it.in] = ++grants;
    return true;
  }

  // Ein Arm ist frei, wenn das Teil dort sicher aus der Mitte herauskommt
  function armIsFree(m, dir) {
    let count = 0;
    let last = null;
    for (const o of m.items) {
      if (o.out !== dir) continue;
      count++;
      last = o;
    }
    if (count === 0) return true;
    if (count > 1 || last.d < 1 + ITEM_GAP - EPS || !m.next[dir]) return false;
    return tailDistance(m.next[dir], turn(dir, 2)) >= ITEM_GAP;
  }

  function chooseOutput(m, it) {
    if (m.id === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const slot = (m.roundRobin + i) % 3;
        const dir = turn(m.rot, OUTPUTS.splitter[slot]);
        if (!m.next[dir] || !armIsFree(m, dir)) continue;
        m.roundRobin = (slot + 1) % 3;
        return dir;
      }
      return -1;
    }
    if (m.filter) {
      const dir = it.id === m.filter ? turn(m.rot, 1) : m.rot;
      if (!armIsFree(m, dir)) return -1;
      if (dir !== m.rot) m.pulse = 1;
      return dir;
    }
    return m.rot;
  }

  // true = die Maschine hat das Teil in der Mitte geschluckt
  function consume(m, it) {
    if (m.id === 'shipper') {
      m.pulse = 1;
      cb.sell(it.id, m);
      return true;
    }
    if (m.id === 'smelter' && SMELT_RECIPES[it.id]) {
      m.buffer[it.id] = (m.buffer[it.id] || 0) + 1;
      return true;
    }
    return false;
  }

  function stepItems(m, dt) {
    const items = m.items;
    m.moved = false;
    for (let i = 1; i < items.length; i++) {
      const it = items[i];
      let j = i - 1;
      while (j >= 0 && items[j].d < it.d) {
        items[j + 1] = items[j];
        j--;
      }
      items[j + 1] = it;
    }
    const gap = ITEM_GAP * m.k;
    const step = BELT_SPEED * m.k * dt;
    const manyOutputs = OUTPUTS[m.id].length > 1;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.tick === tick) continue;
      it.tick = tick;
      const start = it.d;
      let to = start + step;

      if (it.out < 0 && m.k !== 1) {
        if (i > 0) to = Math.min(to, items[i - 1].d - gap);
        if (to > 1) it.out = m.rot;
      } else if (it.out < 0) {
        let tail = 9;
        for (let j = 0; j < i; j++) {
          const o = items[j];
          if (o.out >= 0) tail = Math.min(tail, o.d);
          else if (o.in === it.in) to = Math.min(to, o.d - gap);
        }
        if (m.holder !== it && to > STOP) {
          if (mayPass(m, it)) m.holder = it;
          else to = STOP;
        }
        if (m.holder === it) {
          if (!manyOutputs || tail < 2 - ITEM_GAP) to = Math.min(to, tail - gap);
          if (to >= 1) {
            if (consume(m, it)) {
              m.holder = null;
              items.splice(i--, 1);
              m.moved = true;
              continue;
            }
            const out = chooseOutput(m, it);
            if (out < 0) to = 1;
            else {
              it.out = out;
              m.holder = null;
            }
          }
        }
      }
      if (it.out >= 0) {
        let first = true;
        for (let j = 0; j < i; j++) {
          if (items[j].out !== it.out) continue;
          first = false;
          to = Math.min(to, items[j].d - gap);
        }
        if (first) {
          const n = m.next[it.out];
          if (!n) to = Math.min(to, BELT_END);
          else {
            const side = turn(it.out, 2);
            const room = tailDistance(n, side) - ITEM_GAP;
            if (room < 0) to = Math.min(to, 2 + room * m.k);
            if (to >= 2) {
              it.d = Math.min((to - 2) / m.k, room) * n.k;
              it.in = side;
              it.out = -1;
              items.splice(i--, 1);
              n.items.push(it);
              n.moved = m.moved = true;
              locate(n, it);
              continue;
            }
          }
        }
      }
      if (to > start) {
        it.d = to;
        if (to > start + 1e-6) m.moved = true;
      }
      locate(m, it);
    }
    applyShape(m);
  }

  // ------------------------------------------------------------
  // Maschinen
  // ------------------------------------------------------------
  function stepSmelter(m, dt) {
    if (m.ready) {
      const clear = !m.holder && !m.items.some((o) => Math.abs(o.d - 1) < ITEM_GAP - EPS);
      if (clear) {
        const it = newItem(m.ready, 1, turn(m.rot, 2));
        it.out = m.rot;
        locate(m, it);
        m.items.push(it);
        m.ready = null;
      }
    }
    if (!m.job && !m.ready) {
      for (const id in m.buffer) {
        if (m.buffer[id] < 2) continue;
        m.buffer[id] -= 2;
        m.job = id;
        m.t = 0;
        break;
      }
    }
    if (m.job) {
      m.t += dt;
      if (m.t >= SMELT_TIME) {
        m.ready = SMELT_RECIPES[m.job];
        m.job = null;
      }
    }
    m.view.running = !!m.job;
    m.view.progress = m.job ? m.t / SMELT_TIME : m.ready ? 1 : 0;
  }

  const smooth = (t) => t * t * (3 - 2 * t);

  function stepExtractor(m, dt) {
    const v = m.view;
    const duration = ARM[m.phase];
    if (m.phase === 'grab') {
      v.pose = 0;
      m.reach = armReaches(m.gx, m.gz, m.rot);
      if (!m.reach || cb.getState().borehole.exposedScrap <= 0) m.t = 0;
      else m.t += dt;
      v.grip = Math.min(1, m.t / duration);
      v.running = m.t > 0;
      if (m.t < duration) return;
      const id = cb.pullLoot();
      m.t = 0;
      if (!id) return;
      m.carry = newItem(id);
      m.phase = 'over';
      if (cb.playerDistance(m.gx, m.gz) < 14) audio.playGrabber();
    } else if (m.phase === 'over') {
      m.t += dt;
      v.running = true;
      v.grip = 1;
      v.pose = smooth(Math.min(1, m.t / duration));
      if (m.t >= duration) m.phase = 'drop';
    } else if (m.phase === 'drop') {
      v.pose = 1;
      v.grip = 1;
      const target = m.next[m.rot];
      v.running = false;
      if (!target || !insert(target, m.carry)) return;
      m.carry = null;
      m.phase = 'back';
      m.t = 0;
    } else {
      m.t += dt;
      v.running = true;
      v.grip = Math.max(0, 1 - m.t / 0.12);
      v.pose = 1 - smooth(Math.min(1, m.t / duration));
      if (m.t >= duration) {
        m.phase = 'grab';
        m.t = 0;
      }
    }
  }

  const clawPos = new THREE.Vector3();
  function carryItem(m) {
    const claw = m.mesh.userData.claw;
    claw.updateWorldMatrix(true, false);
    clawPos.setFromMatrixPosition(claw.matrixWorld);
    m.carry.x = clawPos.x;
    m.carry.y = clawPos.y;
    m.carry.z = clawPos.z;
    m.carry.heading = m.rot * ARC;
  }

  function stepDrill(m, dt) {
    m.reach = nearHole(m.gx, m.gz);
    m.t += dt;
    if (m.reach && m.t >= (m.ok ? DRILL_TIME : 0.5)) {
      m.ok = cb.drill();
      m.t = 0;
    }
    m.view.running = m.reach && m.ok;
  }

  // Feste Reihenfolge und feste Wege: gleiche Schritte ergeben immer das gleiche Ergebnis
  function step(dt) {
    tick++;
    for (const m of order) {
      if (m.id === 'extractor') stepExtractor(m, dt);
      else if (m.id === 'drill_rig') stepDrill(m, dt);
      else {
        stepItems(m, dt);
        if (m.id === 'smelter') stepSmelter(m, dt);
      }
    }
  }

  function animateMachines(dt) {
    for (const m of machines.values()) {
      const v = m.view;
      if (holdsItems(m.id)) {
        const target = m.items.length === 0 || m.moved ? BELT_SPEED : 0;
        m.speed += (target - m.speed) * Math.min(1, dt * 12);
        v.speed = m.speed < 0.02 ? 0 : m.speed;
        if (m.id !== 'smelter') v.running = v.speed > 0;
        m.pulse = Math.max(0, m.pulse - dt * 2.5);
        v.pulse = m.pulse;
        v.filter = m.filter || null;
      }
      m.mesh.userData.update(dt, clock, v);
      if (m.pop < 1) {
        m.pop = Math.min(1, m.pop + dt * 3.5);
        m.mesh.scale.setScalar(Math.max(0.01, easeOutBack(m.pop)));
      }
      if (m.carry) carryItem(m);
    }
  }

  // ------------------------------------------------------------
  // Teile zeichnen: alle gleichen Teile mit einem Aufruf (Instanzen)
  // ------------------------------------------------------------
  const pools = new Map();

  function itemPool(id) {
    let pool = pools.get(id);
    if (pool) return pool;
    const model = createItemModel(id, textures);
    model.updateMatrixWorld(true);
    const byMaterial = new Map();
    model.traverse((o) => {
      if (!o.isMesh) return;
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      geo.clearGroups();
      geo.applyMatrix4(o.matrixWorld).scale(ITEM_SCALE, ITEM_SCALE, ITEM_SCALE);
      if (!byMaterial.has(o.material)) byMaterial.set(o.material, []);
      byMaterial.get(o.material).push(geo);
    });
    const bounds = new THREE.Box3().setFromObject(model);
    pool = { lift: -bounds.min.y * ITEM_SCALE, capacity: 0, count: 0, meshes: [], parts: [...byMaterial].map(([material, geos]) => ({ material: material.clone(), geometry: mergeGeometries(geos) })) };
    pools.set(id, pool);
    return pool;
  }

  function growPool(pool) {
    pool.capacity = Math.max(16, pool.capacity * 2);
    const old = pool.meshes;
    pool.meshes = pool.parts.map((part, i) => {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, pool.capacity);
      mesh.frustumCulled = false;
      mesh.castShadow = !part.material.transparent;
      mesh.receiveShadow = true;
      if (old[i]) {
        mesh.instanceMatrix.array.set(old[i].instanceMatrix.array);
        scene.remove(old[i]);
        old[i].dispose();
      }
      scene.add(mesh);
      return mesh;
    });
  }

  function drawItem(it, dt) {
    const pool = itemPool(it.id);
    if (pool.count >= pool.capacity) growPool(pool);
    const fade = Math.exp(-12 * dt);
    it.ox = Math.abs(it.ox) < 0.002 ? 0 : it.ox * fade;
    it.oy = Math.abs(it.oy) < 0.002 ? 0 : it.oy * fade;
    it.oz = Math.abs(it.oz) < 0.002 ? 0 : it.oz * fade;
    if (it.heading !== undefined) {
      if (it.dir === null) it.dir = it.heading;
      const diff = Math.atan2(Math.sin(it.heading - it.dir), Math.cos(it.heading - it.dir));
      it.dir += diff * Math.min(1, dt * 12);
    }
    const a = it.yaw + (it.dir || 0);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const at16 = pool.count++ * 16;
    for (const mesh of pool.meshes) {
      const e = mesh.instanceMatrix.array;
      e[at16] = c;
      e[at16 + 2] = -s;
      e[at16 + 5] = 1;
      e[at16 + 8] = s;
      e[at16 + 10] = c;
      e[at16 + 12] = it.x + it.ox;
      e[at16 + 13] = it.y + it.oy;
      e[at16 + 14] = it.z + it.oz;
      e[at16 + 15] = 1;
    }
  }

  function drawItems(dt) {
    for (const pool of pools.values()) pool.count = 0;
    for (const m of machines.values()) {
      for (const it of m.items) drawItem(it, dt);
      if (m.carry) drawItem(m.carry, dt);
    }
    for (const it of loose) drawItem(it, dt);
    for (const pool of pools.values()) {
      for (const mesh of pool.meshes) {
        mesh.count = pool.count;
        mesh.visible = pool.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  // ------------------------------------------------------------
  // Zielen: Bodenzelle und angeschaute Maschine
  // ------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const screenCenter = new THREE.Vector2(0, 0);
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FY);
  const hit = new THREE.Vector3();
  const aim = { active: false, onFloor: false, gx: 0, gz: 0, machine: null };
  const ray = raycaster.ray;

  function updateAim() {
    aim.active = cb.canBuild();
    aim.onFloor = false;
    aim.machine = null;
    if (!aim.active) return;
    camera.updateMatrixWorld();
    raycaster.setFromCamera(screenCenter, camera);
    if (ray.intersectPlane(floorPlane, hit) && hit.distanceTo(ray.origin) <= REACH) {
      aim.onFloor = true;
      aim.gx = snap(hit.x);
      aim.gz = snap(hit.z);
    }
    let lastX = NaN;
    let lastZ = NaN;
    let m = null;
    for (let t = 0.3; t < REACH - 2; t += 0.1) {
      const y = ray.origin.y + ray.direction.y * t - FY;
      if (y < 0) break;
      const x = ray.origin.x + ray.direction.x * t;
      const z = ray.origin.z + ray.direction.z * t;
      const gx = snap(x);
      const gz = snap(z);
      if (gx !== lastX || gz !== lastZ) {
        m = at(gx, gz);
        lastX = gx;
        lastZ = gz;
      }
      if (m && y < (m.id === 'conveyor' ? 0.7 : 1.6) && Math.abs(x - gx) < 0.9 && Math.abs(z - gz) < 0.9) {
        aim.machine = m;
        break;
      }
    }
  }

  // Teil unter dem Fadenkreuz (auf Bändern) oder ein loses Teil in der Nähe
  function findPickup() {
    let best = null;
    let bestDist = 0.32;
    const o = ray.origin;
    const d = ray.direction;
    const check = (it, m) => {
      const x = it.x - o.x;
      const y = it.y - o.y;
      const z = it.z - o.z;
      const t = x * d.x + y * d.y + z * d.z;
      if (t < 0 || t > 4.5) return;
      const dist = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t);
      if (dist < bestDist) {
        bestDist = dist;
        best = { it, m };
      }
    };
    for (const m of machines.values()) {
      if (Math.abs(m.gx - o.x) < 6 && Math.abs(m.gz - o.z) < 6) for (const it of m.items) check(it, m);
    }
    for (const it of loose) check(it, null);
    if (best) return best;
    let near = 2;
    for (const it of loose) {
      const dist = cb.playerDistance(it.x, it.z);
      if (dist < near) {
        near = dist;
        best = { it, m: null };
      }
    }
    return best;
  }

  function takePickup({ it, m }) {
    const list = m ? m.items : loose;
    const i = list.indexOf(it);
    if (i < 0) return null;
    list.splice(i, 1);
    if (m && m.holder === it) m.holder = null;
    return it.id;
  }

  // ------------------------------------------------------------
  // Bauen
  // ------------------------------------------------------------
  let baseRot = 0; // zuletzt benutzte Richtung
  let manualRot = -1; // mit R gewählt, gilt bis zum nächsten Bauen
  let manualFor = null;
  let drag = null; // { path: [{ gx, gz, placed }], done }
  let wipe = null; // Rechtsklick gehalten: { gx, gz, count }

  // Zeigt eine Maschine mit einem Eingang auf uns, der noch frei ist?
  function waitsForInput(gx, gz, dir) {
    const n = at(gx + DIRS[dir].x * CELL, gz + DIRS[dir].z * CELL);
    if (!n || n.fed) return false;
    const side = turn(dir, 2);
    return n.id === 'shipper' ? accepts(n, side) : holdsItems(n.id) && side === turn(n.rot, 2);
  }

  function autoRot(id, gx, gz) {
    const own = at(gx, gz);
    if (own) return own.rot;
    if (id === 'extractor') {
      for (let i = 0; i < 4; i++) if (armReaches(gx, gz, turn(baseRot, i))) return turn(baseRot, i);
      return baseRot;
    }
    if (id === 'drill_rig') return baseRot;
    // Ausgang eines Nachbarn fortsetzen
    for (let dir = 0; dir < 4; dir++) {
      const n = at(gx + DIRS[dir].x * CELL, gz + DIRS[dir].z * CELL);
      const flow = turn(dir, 2);
      if (!n || !OUTPUTS[n.id].some((rel) => turn(n.rot, rel) === flow)) continue;
      if (id === 'conveyor') {
        for (const i of [0, 1, 3]) if (waitsForInput(gx, gz, turn(flow, i))) return turn(flow, i);
      }
      return flow;
    }
    if (id !== 'shipper') for (let i = 0; i < 4; i++) if (waitsForInput(gx, gz, turn(baseRot, i))) return turn(baseRot, i);
    return baseRot;
  }

  // Leerer Text = hier darf gebaut werden
  function whyNot(id, gx, gz, rot) {
    if (!warehouse.isBuildableCell(gx, gz, cb.getState().flags.bigHallUnlocked)) {
      return Math.hypot(gx - hole.x, gz - hole.z) < holeRadius + 1 ? 'Zu nah am Loch' : 'Hier ist kein Bauplatz';
    }
    if (id === 'extractor' && !armReaches(gx, gz, rot)) return 'Greifarm muss auf ein grünes Feld am Loch';
    if (id === 'drill_rig' && !nearHole(gx, gz)) return 'Bohranlage muss nah ans Loch';
    const own = at(gx, gz);
    if (own && own.id !== id && !(own.id === 'conveyor' && holdsItems(id))) return `Hier steht schon: ${ITEMS[own.id].name}`;
    return '';
  }

  function rotateTo(m, rot) {
    if (m.rot === rot) return;
    if (m.k !== 1) setShape(m, -1); // Kurve strecken, die neue Form ergibt sich beim Verknüpfen
    m.rot = rot;
    m.mesh.rotation.y = rot * ARC;
    resettle(m);
    for (const it of m.items) relocate(m, it);
    if (m.phase === 'over' || m.phase === 'drop') Object.assign(m, { phase: 'over', t: 0 });
    relink();
  }

  function place(id, gx, gz, rot) {
    const own = at(gx, gz);
    if (own && own.id === id) {
      rotateTo(own, rot);
      return own;
    }
    if (cb.countItem(id) < 1) return null;
    cb.takeItem(id);
    let items = [];
    if (own) {
      items = own.items;
      scene.remove(own.mesh);
      machines.delete(cellKey(gx, gz));
      cb.colliders.splice(cb.colliders.indexOf(own.box), 1);
      if (!cb.give(own.id)) dropLoose(own.id, gx, gz);
    }
    const m = addMachine(id, gx, gz, rot);
    m.items = items;
    resettle(m);
    for (const it of m.items) relocate(m, it);
    m.pop = 0;
    m.mesh.scale.setScalar(0.01);
    relink();
    baseRot = rot;
    cb.dust(gx, gz);
    audio.playPlace();
    cb.placed(id);
    return m;
  }

  function remove(m) {
    if (!cb.give(m.id)) {
      cb.toast('Inventar voll!', 'bad');
      audio.playError();
      return false;
    }
    scene.remove(m.mesh);
    machines.delete(cellKey(m.gx, m.gz));
    cb.colliders.splice(cb.colliders.indexOf(m.box), 1);
    returnContents(m);
    relink();
    audio.playRemove();
    return true;
  }

  const ghostRotation = (id) => (manualRot >= 0 && manualFor === id ? manualRot : autoRot(id, aim.gx, aim.gz));

  function press() {
    if (!aim.active) return;
    const id = cb.selected();
    const def = ITEMS[id];
    if (!def) return;
    if (!def.placeable) {
      const m = aim.machine;
      if (!m || !holdsItems(m.id) || !(def.value > 0)) return;
      const it = newItem(id);
      it.x = m.gx;
      it.y = FY + 1.1;
      it.z = m.gz;
      if (insert(m, it)) {
        cb.takeItem(id);
        audio.playPlace();
      } else audio.playError();
      return;
    }
    if (!aim.onFloor) return;
    const rot = ghostRotation(id);
    const reason = whyNot(id, aim.gx, aim.gz, rot);
    if (reason) {
      audio.playError();
      cb.toast(reason, 'bad');
      return;
    }
    const existed = !!at(aim.gx, aim.gz);
    if (!place(id, aim.gx, aim.gz, rot)) return;
    manualRot = -1;
    if (id === 'conveyor') drag = { path: [{ gx: aim.gx, gz: aim.gz, placed: !existed }], done: false };
    else cb.save();
  }

  function dragStep(dir) {
    const path = drag.path;
    const last = path[path.length - 1];
    const gx = last.gx + DIRS[dir].x * CELL;
    const gz = last.gz + DIRS[dir].z * CELL;
    const belt = at(last.gx, last.gz);
    const before = path[path.length - 2];
    if (before && before.gx === gx && before.gz === gz) {
      if (last.placed && belt) remove(belt);
      path.pop();
      return true;
    }
    const target = at(gx, gz);
    if (target && target.id !== 'conveyor') {
      // Am Ziel angekommen: letztes Band hineindrehen
      if (holdsItems(target.id) && accepts(target, turn(dir, 2)) && belt) rotateTo(belt, dir);
      drag.done = true;
      return false;
    }
    if (!target) {
      if (whyNot('conveyor', gx, gz, dir)) return false;
      if (cb.countItem('conveyor') < 1) {
        cb.toast('Keine Förderbänder mehr. Nachschub gibt es an der Technik-Theke.', 'bad');
        audio.playError();
        drag.done = true;
        return false;
      }
    }
    if (belt) rotateTo(belt, dir);
    if (!target) {
      place('conveyor', gx, gz, dir);
      path.push({ gx, gz, placed: true });
      return true;
    }
    path.push({ gx, gz, placed: false });
    if (turn(target.rot, 2) === dir) rotateTo(target, dir); // entgegenkommendes Band umdrehen
    else if (target.rot !== dir) drag.done = true; // seitlich einmünden
    return !drag.done;
  }

  function updateDrag() {
    if (!drag || drag.done || !aim.onFloor) return;
    for (let n = 0; n < 24; n++) {
      const last = drag.path[drag.path.length - 1];
      const dx = aim.gx - last.gx;
      const dz = aim.gz - last.gz;
      if (!dx && !dz) return;
      const belt = at(last.gx, last.gz);
      const alongX = Math.abs(dx) === Math.abs(dz) && belt ? belt.rot % 2 === 1 : Math.abs(dx) > Math.abs(dz);
      if (!dragStep(alongX ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2)) return;
    }
  }

  function release() {
    if (drag) cb.save();
    drag = null;
  }

  function pressRemove() {
    if (!aim.active) return;
    wipe = { gx: aim.gx, gz: aim.gz, count: 0, name: '' };
    const m = aim.machine || (aim.onFloor && at(aim.gx, aim.gz));
    if (m) wipeMachine(m);
  }

  function wipeMachine(m) {
    if (!remove(m)) return;
    wipe.count++;
    wipe.name = ITEMS[m.id].name;
  }

  function updateWipe() {
    if (!wipe || !aim.onFloor || (aim.gx === wipe.gx && aim.gz === wipe.gz)) return;
    wipe.gx = aim.gx;
    wipe.gz = aim.gz;
    const m = at(aim.gx, aim.gz);
    if (m) wipeMachine(m);
  }

  function releaseRemove() {
    if (wipe && wipe.count) {
      cb.toast(wipe.count === 1 ? `${wipe.name} abgebaut.` : `${wipe.count} Maschinen abgebaut.`);
      cb.save();
    }
    wipe = null;
  }

  function rotate() {
    if (!aim.active) return;
    const id = cb.selected();
    const building = ITEMS[id]?.placeable && aim.onFloor;
    const own = building ? at(aim.gx, aim.gz) : aim.machine;
    const m = own && (!building || own.id === id) ? own : null;
    if (!m && !building) return;
    if (m ? m.id === 'extractor' : id === 'extractor') {
      cb.toast('Der Greifarm steht immer mit dem Rücken zum Loch.');
      audio.playError();
      return;
    }
    if (m) {
      rotateTo(m, turn(m.rot, 1));
      baseRot = m.rot;
      cb.save();
    } else {
      manualRot = turn(ghostRotation(id), 1);
      manualFor = id;
      baseRot = manualRot;
    }
    audio.playRotate();
  }

  // ------------------------------------------------------------
  // Vorschau und Pfeile
  // ------------------------------------------------------------
  const ghosts = new Map();
  let ghost = null;
  let ghostReason = '';
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.42, depthWrite: false });
  const arrowGeo = new THREE.BufferGeometry();
  arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.34, 0, -0.2, 0, 0, 0.32, 0.34, 0, -0.2], 3));
  const arrowMat = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.95 });
  const makeArrows = (color) => [0, 1, 2].map(() => {
    const a = new THREE.Mesh(arrowGeo, arrowMat(color));
    a.renderOrder = 5;
    a.visible = false;
    scene.add(a);
    return a;
  });
  const outArrows = makeArrows(0x4ade80);
  const inArrows = makeArrows(0xfb923c);
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.96, 1, 1.96)),
    new THREE.LineBasicMaterial({ color: 0xfde047 })
  );
  frame.visible = false;
  scene.add(frame);

  function ghostModel(id, shape) {
    const key = id + shape;
    if (!ghosts.has(key)) {
      const g = createMachineModel(id, textures, { shape });
      g.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = false;
        if (!o.name.startsWith('arrow')) o.material = ghostMat;
      });
      g.visible = false;
      scene.add(g);
      ghosts.set(key, g);
    }
    return ghosts.get(key);
  }

  function showArrows(id, gx, gz, rot, only = -1) {
    const set = (arrows, rels, offset, flip) => {
      arrows.forEach((a, i) => {
        a.visible = i < rels.length;
        if (!a.visible) return;
        const dir = turn(rot, rels[i]);
        a.position.set(gx + DIRS[dir].x * offset, FY + 0.72, gz + DIRS[dir].z * offset);
        a.rotation.y = turn(dir, flip ? 2 : 0) * ARC;
      });
    };
    set(outArrows, OUTPUTS[id], 1.15, false);
    // Beim Band nur den tatsächlichen Eingang zeigen, Greifarm greift hinten ins Loch
    const inputs = id === 'extractor' ? [2] : id === 'conveyor' ? [only < 0 ? 2 : turn(only, -rot)] : INPUTS[id];
    set(inArrows, inputs, 1.3, true);
  }

  // Seite, von der eine Kurve kommen würde (oder -1)
  function previewSide(gx, gz, rot) {
    let feeders = 0;
    for (const rel of [1, 2, 3]) {
      const dir = turn(rot, rel);
      const n = at(gx + DIRS[dir].x * CELL, gz + DIRS[dir].z * CELL);
      const feeds = n && OUTPUTS[n.id].some((r) => turn(n.rot, r) === turn(dir, 2));
      if (feeds && (n.id !== 'extractor' || rel === 2)) feeders |= 1 << rel;
    }
    return feeders === 2 ? turn(rot, 1) : feeders === 8 ? turn(rot, 3) : -1;
  }

  // Grüne Felder am Loch, solange ein Greifarm in der Hand ist
  let reachCells = null;
  function showReachCells(visible) {
    if (visible === null) {
      if (reachCells) scene.remove(reachCells);
      reachCells = null;
      return;
    }
    if (visible && !reachCells) {
      reachCells = new THREE.Group();
      const geo = new THREE.PlaneGeometry(1.8, 1.8).rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.35, depthWrite: false });
      for (let gx = snap(hole.x) - 8; gx <= hole.x + 8; gx += CELL) {
        for (let gz = snap(hole.z) - 8; gz <= hole.z + 8; gz += CELL) {
          if (at(gx, gz) || ![0, 1, 2, 3].some((rot) => !whyNot('extractor', gx, gz, rot))) continue;
          const cell = new THREE.Mesh(geo, mat);
          cell.position.set(gx, FY + 0.05, gz);
          reachCells.add(cell);
        }
      }
      scene.add(reachCells);
    }
    if (reachCells) reachCells.visible = visible;
  }

  function updatePreview() {
    if (ghost) ghost.visible = false;
    ghost = null;
    ghostReason = '';
    frame.visible = false;
    for (const a of outArrows) a.visible = false;
    for (const a of inArrows) a.visible = false;
    const id = cb.selected();
    const building = aim.active && ITEMS[id]?.placeable;
    showReachCells(!!building && id === 'extractor');
    if (!aim.active) return;

    if (building && aim.onFloor && !wipe && !(drag && at(aim.gx, aim.gz))) {
      const { gx, gz } = aim;
      const rot = ghostRotation(id);
      const side = id === 'conveyor' ? previewSide(gx, gz, rot) : -1;
      ghostReason = whyNot(id, gx, gz, rot);
      ghost = ghostModel(id, side < 0 ? 'straight' : turn(side, -rot) === 1 ? 'fromPX' : 'fromNX');
      ghost.visible = true;
      ghost.position.set(gx, FY + 0.05, gz);
      ghost.rotation.y = rot * ARC;
      ghost.scale.setScalar(at(gx, gz) ? 1.03 : 1);
      ghostMat.color.setHex(ghostReason ? 0xef4444 : 0x22c55e);
      if (!ghostReason) showArrows(id, gx, gz, rot, side);
    } else if (!building && aim.machine) {
      const m = aim.machine;
      const h = m.id === 'conveyor' ? 0.62 : 1.7;
      frame.visible = true;
      frame.scale.y = h;
      frame.position.set(m.gx, FY + h / 2 + 0.03, m.gz);
      showArrows(m.id, m.gx, m.gz, m.rot, m.side);
    }
  }

  // ------------------------------------------------------------
  // Hinweistexte
  // ------------------------------------------------------------
  const short = (id) => ITEMS[id].shortName;

  function whyBlocked(m) {
    const first = m.items.find((it) => it.out >= 0) || m.items[0];
    const dir = first && first.out >= 0 ? first.out : first && m.filter && first.id === m.filter ? turn(m.rot, 1) : m.rot;
    const connected = m.id === 'splitter' ? m.next.some(Boolean) : m.next[dir];
    if (!connected) return dir === m.rot ? 'Wartet: vorne nimmt nichts an' : 'Wartet: am Seitenausgang fehlt ein Band';
    return 'Wartet: Band voll';
  }

  function drillStatus() {
    const bh = cb.getState().borehole;
    if (bh.exposedScrap >= 24) return 'Wartet: Loch voll';
    if (bh.layerRemaining[bh.layerIndex] > 0) return 'Bohrt';
    const next = BOREHOLE_LAYERS[bh.layerIndex + 1];
    if (!next) return 'Bohrloch erschöpft';
    return bh.drillTier < next.minDrillTier ? 'Fels zu hart: Tiefen-Bohrkopf nötig' : 'Bohrt';
  }

  function status(m) {
    if (m.id === 'drill_rig') return m.reach === false ? 'Zu weit vom Loch' : drillStatus();
    if (m.id === 'extractor') {
      if (m.phase === 'drop') return m.next[m.rot] ? 'Wartet: Band voll' : 'Wartet: vorne fehlt ein Band';
      if (m.phase !== 'grab') return 'Arbeitet';
      if (m.reach === false) return 'Kommt nicht ans Loch: abbauen und ans Loch stellen';
      return cb.getState().borehole.exposedScrap > 0 ? 'Arbeitet' : 'Loch leer: weiterbohren';
    }
    if (m.id === 'smelter') {
      if (m.ready) return whyBlocked(m);
      if (m.job) return `Schmilzt ${short(m.job)}`;
      const waiting = Object.keys(m.buffer).filter((id) => m.buffer[id] > 0).map((id) => `${short(id)} ${m.buffer[id]}/2`);
      if (waiting.length) return `Wartet auf mehr: ${waiting.join(', ')}`;
      return 'Leer';
    }
    if (m.items.length && !m.moved) return whyBlocked(m);
    if (m.id === 'optical_sorter' || m.id === 'magnet_sorter') return `${short(m.filter)} geht zur Seite`;
    return m.items.length ? 'Läuft' : 'Leer';
  }

  // Zeile unter dem Fadenkreuz, passend zu Hand und Blick
  function hint() {
    if (!aim.active) return '';
    const id = cb.selected();
    const def = ITEMS[id];
    if (def?.placeable) {
      if (!aim.onFloor) return `${def.name}: schau auf den Boden in deiner Nähe`;
      if (ghostReason) return ghostReason;
      const own = at(aim.gx, aim.gz);
      const mouse = id === 'conveyor' ? 'Linksklick halten und ziehen: Band legen' : own && own.id !== id ? 'Linksklick: Band ersetzen' : 'Linksklick bauen';
      return `${mouse} · ${id === 'extractor' ? '' : 'R drehen · '}Rechtsklick abbauen`;
    }
    const m = aim.machine;
    if (!m) return '';
    const drop = def?.value > 0 && holdsItems(m.id) ? `Linksklick: ${def.shortName} auflegen · ` : '';
    return `${ITEMS[m.id].name} · ${status(m)}\n${drop}${m.id === 'extractor' ? '' : 'R drehen · '}Rechtsklick abbauen`;
  }

  // ------------------------------------------------------------
  // Speichern & Laden
  // ------------------------------------------------------------
  function serialize() {
    const list = [];
    for (const m of machines.values()) {
      const data = { id: m.id, gx: m.gx, gz: m.gz, rot: m.rot };
      if (m.items.length) data.items = m.items.map((it) => [it.id, Math.round(it.d * 1000) / 1000, it.in, it.out]);
      if (m.carry) data.carry = m.carry.id;
      if (m.id === 'optical_sorter') data.filter = m.filter;
      if (m.id === 'smelter') {
        data.buffer = { ...m.buffer };
        // Angefangene Schmelze beginnt nach dem Laden neu
        if (m.job) data.buffer[m.job] = (data.buffer[m.job] || 0) + 2;
        if (m.ready) data.ready = m.ready;
      }
      list.push(data);
    }
    return list;
  }

  function load(list, looseList) {
    let returned = 0;
    for (const data of list || []) {
      if (!ITEMS[data.id]?.placeable || at(data.gx, data.gz)) continue;
      // Seit dem Umbau der Halle kann ein alter Platz belegt sein: dann zurück ins Inventar
      const fits = warehouse.isBuildableCell(data.gx, data.gz, cb.getState().flags.bigHallUnlocked)
        && (data.id !== 'extractor' || [0, 1, 2, 3].some((r) => armReaches(data.gx, data.gz, r)));
      if (!fits) {
        if (cb.give(data.id)) returned++;
        continue;
      }
      const m = addMachine(data.id, data.gx, data.gz, turn(data.rot || 0, 0));
      if (m.id === 'extractor' && !armReaches(m.gx, m.gz, m.rot)) {
        // Alte Spielstände: Rücken zum Loch drehen
        const rot = [0, 1, 2, 3].find((r) => armReaches(m.gx, m.gz, r));
        if (rot !== undefined) m.rot = rot;
        m.mesh.rotation.y = m.rot * ARC;
      }
      if (data.carry && m.id === 'extractor' && ITEMS[data.carry]) Object.assign(m, { carry: newItem(data.carry), phase: 'over' });
      if (data.filter && m.id === 'optical_sorter' && ITEMS[data.filter]) m.filter = data.filter;
      if (m.id === 'smelter') {
        for (const id of Object.keys(SMELT_RECIPES)) if (data.buffer?.[id] > 0) m.buffer[id] = data.buffer[id];
        if (ITEMS[data.ready]) m.ready = data.ready;
      }
      if (holdsItems(m.id)) {
        for (const [id, d, side, out] of data.items || []) {
          if (!ITEMS[id]) continue;
          const it = newItem(id, d, side);
          it.out = out;
          m.items.push(it);
        }
      }
    }
    relink();
    for (const m of machines.values()) {
      // Früher nahm die Versandstation auch von vorne an
      if (m.id === 'shipper' && !m.fed) {
        const n = neighbour(m, m.rot);
        if (n && OUTPUTS[n.id].some((rel) => turn(n.rot, rel) === turn(m.rot, 2))) rotateTo(m, turn(m.rot, 2));
      }
      resettle(m);
      for (const it of m.items) {
        locate(m, it);
        it.ox = it.oy = it.oz = 0;
      }
    }
    for (const [id, x, z] of looseList || []) if (ITEMS[id]) dropLoose(id, x, z);
    if (returned) cb.toast(`Die Halle wurde umgebaut: ${returned} Maschinen liegen wieder in deinem Inventar.`, 'ok');
  }

  function update(dt) {
    clock += dt;
    step(dt);
    animateMachines(dt);
    drawItems(dt);
    updateAim();
    if (!aim.active) {
      release();
      releaseRemove();
    }
    updateDrag();
    updateWipe();
    updatePreview();
  }

  return {
    machines, loose, aim, update, step,
    press, release, pressRemove, releaseRemove, rotate,
    findPickup, takePickup, hint, status,
    serialize, load,
    serializeLoose: () => loose.map((it) => [it.id, Math.round(it.x * 100) / 100, Math.round(it.z * 100) / 100]),
    setFilter(m, id) {
      m.filter = id;
    },
  };
}
