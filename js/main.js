// ============================================================
// ScrapSort: Beach to Factory — Haupt-Spiellogik & Engine
// ============================================================

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import {
  WORLD_CONFIG,
  ITEMS,
  BEACH_FINDS,
  BOREHOLE_LAYERS,
  DRONE_RECIPE,
  SHOP_CATALOG,
  STORY_STEPS,
  pickWeighted,
  createInitialState,
  getItemIcon,
} from './data.js';

import {
  createPBRTextures,
  createItemModel,
  createMachineModel,
  createDroneModel,
} from './models.js';

import { audio } from './audio.js';
import { buildBeachWorld, buildFactoryWorld } from './world.js';

const SAVE_KEY = 'scrapsort_beach_to_factory_v1';

// ------------------------------------------------------------
// DOM-Referenzen
// ------------------------------------------------------------
const el = {
  canvas: document.getElementById('game-canvas'),
  crosshair: document.getElementById('crosshair'),
  moneyVal: document.getElementById('money-val'),
  phaseVal: document.getElementById('phase-val'),
  staminaFill: document.getElementById('stamina-fill'),
  objTitle: document.getElementById('objective-title'),
  objText: document.getElementById('objective-text'),
  toolMeter: document.getElementById('tool-meter'),
  toolMeterTitle: document.getElementById('tool-meter-title'),
  toolMeterPct: document.getElementById('tool-meter-pct'),
  toolMeterFill: document.getElementById('tool-meter-fill'),
  prompt: document.getElementById('prompt'),
  itemPopup: document.getElementById('item-popup'),
  itemPopupName: document.getElementById('item-popup-name'),
  itemPopupDesc: document.getElementById('item-popup-desc'),
  hotbar: document.getElementById('hotbar'),
  toasts: document.getElementById('toasts'),

  startModal: document.getElementById('start-modal'),
  btnStartPlay: document.getElementById('btn-start-play'),
  btnStartReset: document.getElementById('btn-start-reset'),

  invModal: document.getElementById('inv-modal'),
  invHotbarGrid: document.getElementById('inv-hotbar-grid'),
  invBagGrid: document.getElementById('inv-bag-grid'),
  invClose: document.getElementById('inv-close'),

  menuModal: document.getElementById('menu-modal'),
  tabMap: document.getElementById('tab-map'),
  tabQuests: document.getElementById('tab-quests'),
  panelMap: document.getElementById('panel-map'),
  panelQuests: document.getElementById('panel-quests'),
  mapCanvas: document.getElementById('map-canvas'),
  questsList: document.getElementById('quests-list'),
  btnTravelPhase: document.getElementById('btn-travel-phase'),
  menuClose: document.getElementById('menu-close'),

  shopModal: document.getElementById('shop-modal'),
  shopTitle: document.getElementById('shop-title'),
  shopSellBar: document.getElementById('shop-sell-bar'),
  shopGrid: document.getElementById('shop-grid'),
  shopClose: document.getElementById('shop-close'),

  benchModal: document.getElementById('bench-modal'),
  benchRecipe: document.getElementById('bench-recipe'),
  benchDroneCount: document.getElementById('bench-drone-count'),
  btnCraftDrone: document.getElementById('btn-craft-drone'),
  benchClose: document.getElementById('bench-close'),
};

// ------------------------------------------------------------
// Renderer, Kamera, Bloom & Welten
// ------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas: el.canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 280);
camera.rotation.order = 'YXZ';

const textures = createPBRTextures();
const beachWorld = buildBeachWorld(textures);
const factoryWorld = buildFactoryWorld(textures, renderer);

let activeWorld = beachWorld;
let bloomEnabled = true;

// Selektives HDR-Bloom (leuchtet nur bei Emissive > 1.05)
let composer = null;
let renderPass = null;
let bloomPass = null;
try {
  composer = new EffectComposer(renderer);
  renderPass = new RenderPass(activeWorld.scene, camera);
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.2,
    0.35,
    1.08
  );
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
} catch {
  composer = null;
  bloomEnabled = false;
}

// First-Person Hand-Halterung an der Kamera
const handAnchor = new THREE.Group();
camera.add(handAnchor);
let handModel = null;
let handItemId = null;
let handSwing = 0;

// ------------------------------------------------------------
// Spielzustand & Laufzeit-Objekte
// ------------------------------------------------------------
let state = createInitialState();

const player = {
  pos: new THREE.Vector3(beachWorld.spawn.x, 2, beachWorld.spawn.z),
  velY: 0,
  yaw: beachWorld.spawn.yaw,
  pitch: -0.08,
  onGround: true,
  eyeHeight: 1.65,
  radius: 0.45,
  bobPhase: 0,
};

const keys = new Set();
let pointerLocked = false;
let mouseDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let activeModal = 'start';
let activeMenuTab = 'map';
let invSelection = null; // { area: 'hotbar'|'bag', index: number }
let currentPrompt = null; // { text, action }

// Strand-Verstecke & Effekte
const buriedSpots = [];
const beachPits = [];
const popEffects = [];
let detectorBeepCd = 0;

// Fabrik-Objekte
const machines = new Map(); // key "gx,gz" -> { id, gx, gz, rot, mesh, timer, animPhase }
const worldItems = [];      // { id, mesh, pos: Vector3, age }
const drones = [];          // { mesh, state, timer, orderId, homePos, targetPos, cargoMesh }
let ghostMesh = null;
let ghostItemId = null;
let ghostRot = 0;
let ghostPos = { gx: 0, gz: 0, valid: false };
let drillAnim = 0;
let lastShipToastTs = 0;
let popupTimeout = null;
let autoSaveTimer = 0;

// Raycaster für Platzieren & Abbauen
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const rayHit = new THREE.Vector3();

// ------------------------------------------------------------
// Hilfsfunktionen: UI, Toasts, Inventar
// ------------------------------------------------------------

function showToast(msg, kind = '') {
  const div = document.createElement('div');
  div.className = `toast ${kind}`;
  div.textContent = msg;
  el.toasts.appendChild(div);
  setTimeout(() => {
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.25s';
    setTimeout(() => div.remove(), 260);
  }, 3000);
}

function getSelectedSlot() {
  return state.hotbar[state.selectedSlot] || null;
}

function countItem(itemId) {
  let total = 0;
  for (const s of state.hotbar) if (s && s.id === itemId) total += s.count;
  for (const s of state.bag) if (s && s.id === itemId) total += s.count;
  return total;
}

function addItem(itemId, count = 1) {
  const def = ITEMS[itemId];
  if (!def) return false;
  let left = count;

  if (def.stackable) {
    for (const arr of [state.hotbar, state.bag]) {
      for (const s of arr) {
        if (s && s.id === itemId) {
          s.count += left;
          left = 0;
          break;
        }
      }
      if (left <= 0) break;
    }
  }

  while (left > 0) {
    let placed = false;
    for (const arr of [state.hotbar, state.bag]) {
      const empty = arr.findIndex((s) => s === null);
      if (empty !== -1) {
        const take = def.stackable ? left : 1;
        arr[empty] = { id: itemId, count: take };
        left -= take;
        placed = true;
        break;
      }
    }
    if (!placed) {
      showToast('Inventar voll! Verkaufe Teile oder lege sie ab.', 'bad');
      audio.playError();
      return false;
    }
  }

  refreshHotbarUI();
  updateHandViewModel();
  if (activeModal === 'inv') renderInventoryModal();
  if (activeModal === 'bench') renderWorkbenchModal();
  return true;
}

function removeItem(itemId, count = 1) {
  if (countItem(itemId) < count) return false;
  let left = count;
  for (const arr of [state.hotbar, state.bag]) {
    for (let i = 0; i < arr.length && left > 0; i++) {
      const s = arr[i];
      if (s && s.id === itemId) {
        const take = Math.min(s.count, left);
        s.count -= take;
        left -= take;
        if (s.count <= 0) arr[i] = null;
      }
    }
  }
  refreshHotbarUI();
  updateHandViewModel();
  if (activeModal === 'inv') renderInventoryModal();
  if (activeModal === 'bench') renderWorkbenchModal();
  return true;
}

function addMoney(amount) {
  state.money += amount;
  state.stats.totalEarned += Math.max(0, amount);
  el.moneyVal.textContent = `${state.money.toLocaleString('de-DE')} €`;
  updateStoryProgress();
}

function getSellableSummary() {
  let total = 0;
  let pieces = 0;
  const sellCats = new Set(['relic', 'scrap']);
  for (const arr of [state.hotbar, state.bag]) {
    for (const s of arr) {
      if (!s) continue;
      const def = ITEMS[s.id];
      if (def && def.value > 0 && sellCats.has(def.category)) {
        total += def.value * s.count;
        pieces += s.count;
      }
    }
  }
  return { total, pieces };
}

function sellAllRelicsAndScrap(includeParts = false) {
  let earned = 0;
  let sold = 0;
  const cats = includeParts ? new Set(['relic', 'scrap', 'part']) : new Set(['relic', 'scrap']);

  for (const arr of [state.hotbar, state.bag]) {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      if (!s) continue;
      const def = ITEMS[s.id];
      if (def && def.value > 0 && cats.has(def.category)) {
        earned += def.value * s.count;
        sold += s.count;
        if (s.id === 'shiny_relic') state.flags.soldStarter = true;
        arr[i] = null;
      }
    }
  }

  if (sold > 0) {
    state.stats.scrapSold += sold;
    addMoney(earned);
    audio.playCash();
    showToast(`${sold} Teile verkauft: +${earned} €`, 'ok');
    refreshHotbarUI();
    updateHandViewModel();
    saveGame();
  } else {
    showToast('Keine verkaufbaren Teile im Inventar.', 'bad');
    audio.playError();
  }
  return earned;
}

// ------------------------------------------------------------
// Story-Fortschritt & On-Screen-Hinweise
// ------------------------------------------------------------

function computeStoryIndex() {
  const f = state.flags;
  if (!f.foundStarter) return 0;
  if (!f.soldStarter && !f.hasDetector) return 1;
  if (!f.hasDetector) return 2;
  if (!f.factoryUnlocked && state.money < WORLD_CONFIG.factoryBuyCost) return 3;
  if (!f.factoryUnlocked) return 4;
  if (!f.hasDrilledOnce) return 5;
  if (!f.placedExtractor || !f.placedConveyor) return 6;
  if (!f.builtDrone) return 7;
  return 8;
}

function updateStoryProgress(silent = false) {
  const next = computeStoryIndex();
  if (next > state.storyIndex && !silent) {
    audio.playStoryStep();
  }
  state.storyIndex = next;
  const step = STORY_STEPS[Math.min(next, STORY_STEPS.length - 1)];
  el.objTitle.textContent = step.title;
  el.objText.textContent = step.text;
}

// ------------------------------------------------------------
// Hotbar & Item-Popup UI
// ------------------------------------------------------------

function showItemPopup(itemId) {
  const def = ITEMS[itemId];
  if (!def) {
    el.itemPopup.classList.remove('visible');
    return;
  }
  el.itemPopupName.textContent = def.name + (def.value > 0 ? ` (${def.value} €)` : '');
  el.itemPopupDesc.textContent = def.desc;
  el.itemPopup.classList.add('visible');
  clearTimeout(popupTimeout);
  popupTimeout = setTimeout(() => {
    el.itemPopup.classList.remove('visible');
  }, 4200);
}

function refreshHotbarUI() {
  el.hotbar.innerHTML = '';
  for (let i = 0; i < WORLD_CONFIG.hotbarSize; i++) {
    const slot = state.hotbar[i];
    const div = document.createElement('div');
    div.className = `hot-slot${i === state.selectedSlot ? ' active' : ''}`;
    const keyLabel = i === 9 ? '0' : String(i + 1);
    if (slot && ITEMS[slot.id]) {
      const def = ITEMS[slot.id];
      div.innerHTML = `
        <span class="slot-key">${keyLabel}</span>
        <div class="slot-icon">${getItemIcon(slot.id)}</div>
        <span class="slot-name">${def.shortName}</span>
        ${slot.count > 1 ? `<span class="slot-count">${slot.count}</span>` : ''}
      `;
    } else {
      div.innerHTML = `<span class="slot-key">${keyLabel}</span>`;
    }
    el.hotbar.appendChild(div);
  }
}

function selectHotbarSlot(index) {
  state.selectedSlot = (index + WORLD_CONFIG.hotbarSize) % WORLD_CONFIG.hotbarSize;
  refreshHotbarUI();
  updateHandViewModel();
  const slot = getSelectedSlot();
  if (slot) showItemPopup(slot.id);
  else el.itemPopup.classList.remove('visible');
  audio.playClick();
}

// ------------------------------------------------------------
// Hand-3D-Vorschau (First Person)
// ------------------------------------------------------------

function updateHandViewModel() {
  const slot = getSelectedSlot();
  const id = slot ? slot.id : null;
  if (id === handItemId) return;

  if (handModel) {
    handAnchor.remove(handModel);
    handModel = null;
  }
  handItemId = id;
  if (!id) return;

  handModel = createItemModel(id, textures);
  if (id === 'detector_basic' || id === 'detector_pro') {
    handModel.position.set(0.32, -0.26, -0.35);
    handModel.rotation.set(0.08, -0.14, 0.02);
  } else if (ITEMS[id]?.placeable) {
    handModel.position.set(0.38, -0.32, -0.62);
    handModel.rotation.set(0.15, -0.45, 0);
  } else {
    handModel.position.set(0.34, -0.27, -0.56);
    handModel.rotation.set(0.2, 0.5, -0.1);
  }
  handAnchor.add(handModel);
}

// ------------------------------------------------------------
// Phasen-Wechsel (Strand <-> Fabrik)
// ------------------------------------------------------------

function switchPhase(phase, resetPos = true) {
  const prevScene = activeWorld.scene;
  prevScene.remove(camera);

  state.phase = phase === 'factory' ? 'factory' : 'beach';
  activeWorld = state.phase === 'factory' ? factoryWorld : beachWorld;
  activeWorld.scene.add(camera);

  if (renderPass) renderPass.scene = activeWorld.scene;
  if (bloomPass) {
    bloomPass.strength = state.phase === 'factory' ? 0.44 : 0.16;
    bloomPass.threshold = state.phase === 'factory' ? 1.02 : 1.15;
  }

  if (resetPos) {
    const sp = activeWorld.spawn;
    const groundY = state.phase === 'beach' ? beachWorld.getHeight(sp.x, sp.z) : 0;
    player.pos.set(sp.x, groundY + player.eyeHeight, sp.z);
    player.yaw = sp.yaw;
    player.pitch = -0.06;
    player.velY = 0;
  }

  el.phaseVal.textContent =
    state.phase === 'beach'
      ? 'Strand · Schatzsuche'
      : state.flags.bigHallUnlocked
        ? 'Fabrik · Große Halle'
        : 'Fabrik · Werkstatt';

  audio.setPhaseAmbient(state.phase);
  factoryWorld.updateDrillDisplay(state.borehole);
  updateStoryProgress(true);
}

// ------------------------------------------------------------
// Strand-Mechanik: Vergrabene Schätze & Ausgraben
// ------------------------------------------------------------

function spawnBuriedSpot() {
  const b = beachWorld.beachBounds;
  for (let tries = 0; tries < 25; tries++) {
    const x = b.minX + 2 + Math.random() * (b.maxX - b.minX - 4);
    const z = b.minZ + 1.5 + Math.random() * (b.maxZ - b.minZ - 3);
    if (Math.hypot(x - beachWorld.kioskPos.x, z - beachWorld.kioskPos.z) < 5.5) continue;
    if (Math.hypot(x - beachWorld.starterPos.x, z - beachWorld.starterPos.z) < 3.0) continue;
    if (buriedSpots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.5)) continue;
    buriedSpots.push({ x, z });
    return;
  }
}

function initBuriedSpots() {
  buriedSpots.length = 0;
  for (let i = 0; i < 14; i++) spawnBuriedSpot();
}

function createSandPitVisual(x, z) {
  const y = beachWorld.getHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y + 0.02, z);
  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 18),
    new THREE.MeshStandardMaterial({ color: 0x9e8259, roughness: 0.96 })
  );
  hole.rotation.x = -Math.PI / 2;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.09, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xd9be8f, roughness: 0.94 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1, 0.45);
  g.add(hole, rim);
  beachWorld.scene.add(g);
  beachPits.push({ mesh: g, age: 0 });
  if (beachPits.length > 18) {
    const old = beachPits.shift();
    beachWorld.scene.remove(old.mesh);
  }
}

function spawnPopEffect(itemId, x, y, z, sceneRef) {
  const m = createItemModel(itemId, textures);
  m.position.set(x, y + 0.25, z);
  sceneRef.add(m);
  popEffects.push({ mesh: m, sceneRef, age: 0, startY: y + 0.25 });
}

function digAtSpot(spotIndex, isPro) {
  const spot = buriedSpots[spotIndex];
  if (!spot) return;

  handSwing = 1.0;
  audio.playDig();
  createSandPitVisual(spot.x, spot.z);

  const pick = pickWeighted(BEACH_FINDS, isPro ? 'proWeight' : 'weight');
  const def = ITEMS[pick.id];
  const y = beachWorld.getHeight(spot.x, spot.z);
  spawnPopEffect(pick.id, spot.x, y, spot.z, beachWorld.scene);

  if (addItem(pick.id, 1)) {
    state.stats.beachFinds++;
    audio.playPickup(def.category);
    showToast(`Ausgegraben: ${def.name} (${def.value} €)`, 'ok');
    showItemPopup(pick.id);
  }

  buriedSpots.splice(spotIndex, 1);
  spawnBuriedSpot();
  updateStoryProgress();
  saveGame();
}

// ------------------------------------------------------------
// Fabrik-Mechanik: Bohrloch, Maschinen, Förderbänder, Drohnen
// ------------------------------------------------------------

function getForwardVec(rot) {
  const a = rot * (Math.PI / 2);
  return { x: Math.round(Math.sin(a)), z: Math.round(Math.cos(a)) };
}

function getRightVec(rot) {
  const a = rot * (Math.PI / 2);
  return { x: Math.round(Math.cos(a)), z: Math.round(-Math.sin(a)) };
}

function runDrillCycle(power = 1, isAuto = false) {
  const bh = state.borehole;
  const layer = BOREHOLE_LAYERS[bh.layerIndex];
  if (!layer) return false;

  const rem = bh.layerRemaining[bh.layerIndex];
  if (rem > 0) {
    const yieldCount = Math.min(rem, Math.max(1, Math.round((2 + bh.drillTier) * power)));
    const freeSpace = Math.max(0, 24 - bh.exposedScrap);
    if (freeSpace <= 0 && isAuto) return false;

    const gained = Math.min(yieldCount, Math.max(1, freeSpace));
    bh.layerRemaining[bh.layerIndex] = Math.max(0, rem - gained);
    bh.exposedScrap = Math.min(24, bh.exposedScrap + gained);

    const progress = 1 - bh.layerRemaining[bh.layerIndex] / layer.reserve;
    bh.depth = Math.max(bh.depth, layer.depthFrom + progress * (layer.depthTo - layer.depthFrom));

    state.flags.hasDrilledOnce = true;
    drillAnim = 1.0;
    if (!isAuto) {
      audio.playDrill(0.6);
      showToast(`+${gained} Schrott in ${layer.name} freigelegt! (${bh.depth.toFixed(1)} m)`, 'ok');
    }
    factoryWorld.updateDrillDisplay(bh);
    updateStoryProgress();
    return true;
  }

  // Schicht leer -> Versuch, in die nächste Schicht durchzubrechen
  const nextLayer = BOREHOLE_LAYERS[bh.layerIndex + 1];
  if (!nextLayer) {
    if (!isAuto) {
      audio.playError();
      showToast('Bohrloch erschöpft! Im Shop kannst du ein neues Bohrloch erschließen (180 €).', 'bad');
    }
    return false;
  }

  if (bh.drillTier < nextLayer.minDrillTier) {
    if (!isAuto) {
      audio.playError();
      showToast(`Harter Fels bei ${nextLayer.depthFrom} m! Kaufe den Tiefen-Bohrkopf (Tier 2) im Shop.`, 'bad');
    }
    return false;
  }

  bh.layerIndex++;
  bh.depth = nextLayer.depthFrom + 0.5;
  bh.exposedScrap = Math.min(24, bh.exposedScrap + 5);
  drillAnim = 1.0;
  audio.playDrillLayerBreak();
  showToast(`Durchbruch! Neue Schicht: ${nextLayer.name} (${nextLayer.depthFrom}–${nextLayer.depthTo} m)`, 'ok');
  factoryWorld.updateDrillDisplay(bh);
  updateStoryProgress();
  saveGame();
  return true;
}

function pullLootFromBorehole() {
  const bh = state.borehole;
  if (bh.exposedScrap <= 0) return null;
  bh.exposedScrap--;
  const layer = BOREHOLE_LAYERS[bh.layerIndex] || BOREHOLE_LAYERS[0];
  const pick = pickWeighted(layer.loot, 'weight');
  factoryWorld.updateDrillDisplay(bh);
  return pick.id;
}

function placeMachineAt(id, gx, gz, rot, skipInventory = false) {
  const key = `${gx},${gz}`;
  if (machines.has(key)) return false;

  const mesh = createMachineModel(id, textures);
  mesh.position.set(gx, 0.02, gz);
  mesh.rotation.y = rot * (Math.PI / 2);
  factoryWorld.scene.add(mesh);

  machines.set(key, {
    id,
    gx,
    gz,
    rot,
    mesh,
    timer: 0,
    animPhase: Math.random() * Math.PI * 2,
  });

  if (!skipInventory) {
    removeItem(id, 1);
    audio.playPlace();
    if (id === 'extractor') state.flags.placedExtractor = true;
    if (id === 'conveyor') state.flags.placedConveyor = true;
    updateStoryProgress();
    saveGame();
  }
  return true;
}

function removeMachineAt(gx, gz) {
  const key = `${gx},${gz}`;
  const m = machines.get(key);
  if (!m) return false;
  factoryWorld.scene.remove(m.mesh);
  machines.delete(key);
  addItem(m.id, 1);
  audio.playRemove();
  showToast(`${ITEMS[m.id].name} abgebaut.`, '');
  saveGame();
  return true;
}

function spawnWorldScrap(itemId, x, z) {
  if (worldItems.length >= 46) return false;
  const mesh = createItemModel(itemId, textures);
  mesh.position.set(x, 0.62, z);
  mesh.scale.setScalar(0.88);
  factoryWorld.scene.add(mesh);
  worldItems.push({
    id: itemId,
    mesh,
    pos: new THREE.Vector3(x, 0.62, z),
    age: 0,
  });
  return true;
}

function updateGhostPreview() {
  if (state.phase !== 'factory' || activeModal !== null) {
    if (ghostMesh) ghostMesh.visible = false;
    return;
  }
  const slot = getSelectedSlot();
  const def = slot ? ITEMS[slot.id] : null;
  if (!def || !def.placeable) {
    if (ghostMesh) ghostMesh.visible = false;
    return;
  }

  if (ghostItemId !== slot.id) {
    if (ghostMesh) factoryWorld.scene.remove(ghostMesh);
    ghostMesh = createMachineModel(slot.id, textures);
    ghostMesh.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.material = new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.42,
          wireframe: false,
        });
      }
    });
    factoryWorld.scene.add(ghostMesh);
    ghostItemId = slot.id;
  }

  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hit = raycaster.ray.intersectPlane(groundPlane, rayHit);
  if (!hit || hit.distanceTo(player.pos) > 12) {
    ghostMesh.visible = false;
    ghostPos.valid = false;
    return;
  }

  const g = WORLD_CONFIG.gridSize;
  const gx = Math.round(hit.x / g) * g;
  const gz = Math.round(hit.z / g) * g;
  const key = `${gx},${gz}`;

  let valid = factoryWorld.isBuildableCell(gx, gz, state.flags.bigHallUnlocked) && !machines.
