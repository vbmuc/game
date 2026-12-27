// ============================================================
// ScrapSort: Beach to Factory — Haupt-Spiellogik & Engine
// ============================================================

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
  setItemEnvMap,
} from './models.js';

import { audio } from './audio.js';
import { setupDevMode } from './dev.js';
import { setupFriends } from './friends.js';
import { createHelperCrew, helperForecast } from './people.js';
import { STEP, hitsAny, floorAt, moveAround } from './collide.js';
import { WH } from './warehouse.js';
import { UPGRADES, CARRY_CATEGORIES, BEACH_FINDS as FIND_LIST, HELPER_NAMES, HELPER_ZONES, HELPER_LIMIT_BEACH, HELPER_LIMIT_WAREHOUSE } from './data.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildBeachWorld } from './world.js';
import { createShovel, createParticles, createClouds, createMarker, easeOutBack } from './effects.js';

const SAVE_KEY = 'scrapsort_beach_v2';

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
  alpha: true,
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
let envTexture = null;
// Spiegelungen, damit Metalle glänzen
const pmrem = new THREE.PMREMGenerator(renderer);
envTexture = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
setItemEnvMap(envTexture);
pmrem.dispose();

// Inventar-Bilder einmalig aus den 3D-Modellen rendern
const iconImages = {};
function renderIcons() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x50586a, 1.6));
  const key = new THREE.DirectionalLight(0xfff2dd, 2.4);
  key.position.set(2, 4, 3);
  scene.add(key);
  renderer.setPixelRatio(1);
  renderer.setSize(160, 160, false);
  renderer.setClearColor(0x000000, 0);
  for (const id of Object.keys(ITEMS)) {
    const model = createItemModel(id, textures);
    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3()).length();
    const dist = size * 1.75;
    cam.position.set(center.x + dist * 0.6, center.y + dist * 0.55, center.z + dist * 0.6);
    cam.lookAt(center);
    scene.add(model);
    renderer.render(scene, cam);
    iconImages[id] = el.canvas.toDataURL('image/png');
    scene.remove(model);
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
}
try {
  renderIcons();
} catch (err) {
  // Dann bleiben die gezeichneten Symbole
}

function itemIcon(id) {
  return iconImages[id] ? `<img class="item-img" src="${iconImages[id]}" alt="">` : getItemIcon(id);
}
const beachWorld = buildBeachWorld(textures);
const world = beachWorld.scene;
const factoryWorld = beachWorld.warehouse;
const office = beachWorld.office;
const FY = factoryWorld.floorY;

// Spiegelungen nur auf Metall, damit der Sand nicht ausbleicht
function shine(object) {
  object.traverse((o) => {
    const m = o.material;
    if (m && m.isMeshStandardMaterial && m.metalness > 0.4 && !m.envMap) {
      m.envMap = envTexture;
      m.envMapIntensity = 0.9;
      m.needsUpdate = true;
    }
  });
}
shine(world);

let activeWorld = beachWorld;
let bloomEnabled = true;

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
  composer.addPass(new OutputPass());
} catch (err) {
  composer = null;
  bloomEnabled = false;
}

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
  radius: 0.35,
  stepLag: 0, // gleicht Stufen in der Kamera weich aus
  bobPhase: 0,
};

const keys = new Set();
let pointerLocked = false;
let mouseDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;
let activeModal = 'start';
let activeMenuTab = 'map';
let invSelection = null;
let currentPrompt = null;

const buriedSpots = [];
const beachPits = [];
const popEffects = [];
let detectorBeepCd = 0;

const machines = new Map();
const worldItems = [];
const drones = [];
let ghostMesh = null;
let ghostItemId = null;
let ghostRot = 0;
let ghostPos = { gx: 0, gz: 0, valid: false };
let drillAnim = 0;
let lastShipToastTs = 0;
let popupTimeout = null;
let digging = null;
let digCooldown = 0;
let soundMuted = false;
let mouseSpeed = 1;
try {
  mouseSpeed = Number(localStorage.getItem('scrapsort_mouse')) || 1;
} catch (err) {
  // Speicher blockiert
}
const particles = createParticles();
const updateClouds = createClouds(beachWorld.scene);
const marker = createMarker();
const spawning = [];
let autoSaveTimer = 0;

const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FY);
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

const upgradeValue = (key) => UPGRADES[key].levels[state.upgrades[key]].value;
const isCarried = (def) => CARRY_CATEGORIES.includes(def.category);
const tierOf = (id) => FIND_LIST.find((f) => f.id === id)?.tier || 1;
const sellPrice = (def) => Math.round(def.value * upgradeValue('loupe'));

function carriedCount() {
  let n = 0;
  for (const s of [...state.hotbar, ...state.bag]) if (s && ITEMS[s.id] && isCarried(ITEMS[s.id])) n += s.count;
  return n;
}

const bagFull = () => carriedCount() >= upgradeValue('bag');

function warnBagFull() {
  showToast(`Tasche voll (${carriedCount()}/${upgradeValue('bag')})! Verkaufe etwas oder kauf eine größere Tasche.`, 'bad');
  audio.playError();
}

function updateCarryHud() {
  const cap = upgradeValue('bag');
  const n = carriedCount();
  const bag = document.getElementById('bag-val');
  bag.textContent = `Tasche ${n} / ${cap}`;
  bag.classList.toggle('full', n >= cap);
  const chest = document.getElementById('chest-val');
  chest.style.display = state.helpers.length || state.chest.length ? 'block' : 'none';
  chest.textContent = `Helfer-Kiste ${state.chest.length} / ${upgradeValue('chest')}`;
  office.setFill(state.chest.length / upgradeValue('chest'));
}

function addItem(itemId, count = 1) {
  const def = ITEMS[itemId];
  if (!def) return false;
  if (isCarried(def) && carriedCount() + count > upgradeValue('bag')) {
    warnBagFull();
    return false;
  }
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
  updateCarryHud();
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
  updateCarryHud();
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

// Teile für die erste Drohne werden nicht verkauft
function reservedCount(id) {
  return state.flags.builtDrone ? 0 : DRONE_RECIPE[id] || 0;
}

function getSellList() {
  const keep = {};
  const list = [];
  for (const arr of [state.hotbar, state.bag]) {
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      const def = s && ITEMS[s.id];
      if (!def || !(def.value > 0) || !['relic', 'scrap', 'part'].includes(def.category)) continue;
      const hold = Math.min(s.count, reservedCount(s.id) - (keep[s.id] || 0));
      keep[s.id] = (keep[s.id] || 0) + Math.max(0, hold);
      const n = s.count - Math.max(0, hold);
      if (n > 0) list.push({ arr, i, n, def });
    }
  }
  return list;
}

function getSellableSummary() {
  let total = 0;
  let pieces = 0;
  for (const { n, def } of getSellList()) {
    total += sellPrice(def) * n;
    pieces += n;
  }
  return { total, pieces };
}

function sellAllRelicsAndScrap() {
  let earned = 0;
  let sold = 0;
  for (const { arr, i, n, def } of getSellList()) {
    earned += sellPrice(def) * n;
    sold += n;
    if (def.id === 'shiny_relic') state.flags.soldStarter = true;
    arr[i].count -= n;
    if (arr[i].count <= 0) arr[i] = null;
  }

  if (sold > 0) {
    state.stats.scrapSold += sold;
    if (state.phase === 'factory') state.stats.handSold += sold;
    addMoney(earned);
    audio.playCash();
    floatText(`+${earned} €`);
    showToast(`${sold} Teile verkauft: +${earned} €`, 'ok');
    refreshHotbarUI();
    updateHandViewModel();
    updateCarryHud();
    saveGame();
  } else {
    showToast('Keine verkaufbaren Teile im Inventar.', 'bad');
    audio.playError();
  }
  return earned;
}

function floatText(text) {
  const div = document.createElement('div');
  div.className = 'float-money';
  div.textContent = text;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 1400);
}

function hasRoomFor(itemId) {
  const slots = [...state.hotbar, ...state.bag];
  return slots.some((s) => s === null || (s.id === itemId && ITEMS[itemId].stackable));
}

// ------------------------------------------------------------
// Story-Fortschritt & On-Screen-Hinweise
// ------------------------------------------------------------

function computeStoryIndex() {
  const i = STORY_STEPS.findIndex((step) => !step.done(state));
  return i === -1 ? STORY_STEPS.length - 1 : i;
}

function isUnlocked(offer) {
  return !offer.needs || computeStoryIndex() >= STORY_STEPS.findIndex((s) => s.id === offer.needs);
}

function updateStoryProgress(silent = false) {
  const next = computeStoryIndex();
  if (next > state.storyIndex && !silent) {
    audio.playStoryStep();
    const banner = document.getElementById('objective-banner');
    banner.classList.remove('pulse');
    void banner.offsetWidth;
    banner.classList.add('pulse');
  }
  state.storyIndex = next;
  const step = STORY_STEPS[next];
  const count = step.progress ? step.progress(state) : null;
  el.objTitle.textContent = `${step.title} · Schritt ${next + 1}/${STORY_STEPS.length}`;
  el.objText.textContent = count ? `${step.text} (${Math.min(count[0], count[1])}/${count[1]})` : step.text;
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
        <div class="slot-icon">${itemIcon(slot.id)}</div>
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
    handModel.position.set(0.3, -0.2, -0.6);
    handModel.rotation.set(0.08, -0.14, 0.02);
  } else if (ITEMS[id] && ITEMS[id].placeable) {
    handModel.position.set(0.38, -0.32, -0.62);
    handModel.rotation.set(0.15, -0.45, 0);
  } else {
    handModel.position.set(0.34, -0.27, -0.56);
    handModel.rotation.set(0.2, 0.5, -0.1);
  }
  handAnchor.add(handModel);
}

// ------------------------------------------------------------
// Aktueller Ort (alles liegt in einer Welt)
// ------------------------------------------------------------

function updatePlace(force = false) {
  const inside = state.flags.factoryUnlocked && factoryWorld.contains(player.pos.x, player.pos.z);
  const phase = inside ? 'factory' : 'beach';
  if (!force && phase === state.phase) return;
  state.phase = phase;
  if (bloomPass) {
    bloomPass.strength = inside ? 0.28 : 0.14;
    bloomPass.threshold = inside ? 1.05 : 1.2;
  }
  el.phaseVal.textContent = !inside
    ? 'Strand · Schatzsuche'
    : state.flags.bigHallUnlocked
      ? 'Warehouse · Große Halle'
      : 'Warehouse';
  audio.setPhaseAmbient(phase);
}

function teleport(x, z, yaw) {
  player.pos.set(x, beachWorld.getHeight(x, z) + player.eyeHeight, z);
  player.yaw = yaw;
  player.pitch = -0.08;
  player.velY = 0;
  player.stepLag = 0;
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
    if (hitsAny(beachWorld.colliders, x, z, 0.8)) continue;
    if (buriedSpots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.5)) continue;
    buriedSpots.push({ x, z });
    return;
  }
}

function initBuriedSpots() {
  buriedSpots.length = 0;
  for (let i = 0; i < 60; i++) spawnBuriedSpot();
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
  const pit = g;
  if (beachPits.length > 18) {
    const old = beachPits.shift();
    beachWorld.scene.remove(old.mesh);
  }
  return pit;
}

function spawnPopEffect(itemId, x, y, z, sceneRef) {
  const m = createItemModel(itemId, textures);
  m.position.set(x, y + 0.25, z);
  sceneRef.add(m);
  popEffects.push({ mesh: m, sceneRef, age: 0, startY: y + 0.25 });
}

// Ausgraben dauert: Schaufel, Sand und Ladebalken
function startDig(spotIndex, isPro) {
  const spot = buriedSpots[spotIndex];
  if (!spot || digging || digCooldown > 0) return;
  const pit = createSandPitVisual(spot.x, spot.z);
  pit.scale.setScalar(0.15);
  const shovel = createShovel();
  const bladeColor = [0x8b6a52, 0xc4ccd8, 0x60a5fa, 0xfbbf24][state.upgrades.shovel];
  const blade = new THREE.MeshStandardMaterial({ color: bladeColor, roughness: 0.3, metalness: 0.8, envMap: envTexture });
  shovel.children.slice(2).forEach((m) => (m.material = blade));
  handAnchor.add(shovel);
  if (handModel) handModel.visible = false;
  digging = { spot, isPro, pit, shovel, t: 0, strike: -1, duration: upgradeValue('shovel') };
  document.getElementById('dig-progress').classList.add('visible');
}

function stopDig() {
  handAnchor.remove(digging.shovel);
  if (handModel) handModel.visible = true;
  document.getElementById('dig-progress').classList.remove('visible');
  digging = null;
}

function updateDig(dt) {
  digCooldown = Math.max(0, digCooldown - dt);
  if (!digging || activeModal !== null) return;
  const d = digging;
  d.t += dt;
  const k = Math.min(1, d.t / d.duration);
  const beat = Math.min(0.7, d.duration / 2.5);
  const cycle = (d.t / beat) % 1;

  // Einstechen (schnell), dann Sand nach hinten werfen
  const stab = cycle < 0.4 ? cycle / 0.4 : 1 - (cycle - 0.4) / 0.6;
  d.shovel.position.set(0.22 - stab * 0.06, -0.22 - stab * 0.2, -0.55 - stab * 0.25);
  d.shovel.rotation.set(-0.25 - stab * 0.75, 0.25, cycle > 0.45 ? (cycle - 0.45) * 1.6 : 0);

  const y = beachWorld.getHeight(d.spot.x, d.spot.z);
  const strike = Math.floor(d.t / beat - 0.4);
  if (strike > d.strike && strike >= 0) {
    d.strike = strike;
    audio.playDig();
    particles.burst(beachWorld.scene, d.spot.x, y + 0.08, d.spot.z, 0xd9be8f, 22, 2.4);
  }
  d.pit.scale.setScalar(0.15 + k * 0.85);
  player.pitch += (-0.75 - player.pitch) * Math.min(1, dt * 3);

  document.getElementById('dig-fill').style.width = `${Math.round(k * 100)}%`;
  document.getElementById('dig-pct').textContent = `${Math.round(k * 100)} %`;
  if (k >= 1) finishDig();
}

function finishDig() {
  const { spot, isPro } = digging;
  stopDig();
  digCooldown = 0.8;

  const pick = pickWeighted(BEACH_FINDS, isPro ? 'proWeight' : 'weight');
  const def = ITEMS[pick.id];
  const y = beachWorld.getHeight(spot.x, spot.z);
  spawnPopEffect(pick.id, spot.x, y, spot.z, beachWorld.scene);
  particles.burst(beachWorld.scene, spot.x, y + 0.2, spot.z, 0xfacc15, 14, 2.8);

  state.stats.beachFinds++;
  const tooHeavy = tierOf(pick.id) > state.upgrades.shovel + 1;
  if (tooHeavy || bagFull()) {
    leaveInPit(spot.x, spot.z, pick.id);
    audio.playError();
    showToast(
      tooHeavy
        ? `${def.name} ausgegraben – zu schwer! Du brauchst: ${UPGRADES.shovel.levels[tierOf(pick.id) - 1].name}.`
        : `${def.name} ausgegraben, aber deine Tasche ist voll. Er bleibt liegen.`,
      'bad'
    );
  } else if (addItem(pick.id, 1)) {
    audio.playPickup(def.category);
    showToast(`Ausgegraben: ${def.name} (${sellPrice(def)} €)`, 'ok');
    showItemPopup(pick.id);
  }

  const index = buriedSpots.indexOf(spot);
  if (index !== -1) buriedSpots.splice(index, 1);
  spawnBuriedSpot();
  updateStoryProgress();
  saveGame();
}

// ------------------------------------------------------------
// Liegengebliebene Funde (zu schwer oder Tasche voll)
// ------------------------------------------------------------

const stuckMeshes = new Map();

function syncStuck() {
  for (const [entry, mesh] of stuckMeshes) {
    if (!state.stuck.includes(entry)) {
      world.remove(mesh);
      stuckMeshes.delete(entry);
    }
  }
  for (const entry of state.stuck) {
    if (stuckMeshes.has(entry)) continue;
    const g = new THREE.Group();
    g.position.set(entry.x, beachWorld.getHeight(entry.x, entry.z), entry.z);
    const item = createItemModel(entry.id, textures);
    item.position.y = 0.16;
    item.rotation.set(0.3, entry.x, 0.25);
    item.scale.setScalar(1.3);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.1, 8, 22), new THREE.MeshStandardMaterial({ color: 0xc9a873, roughness: 0.95 }));
    rim.rotation.x = Math.PI / 2;
    rim.scale.z = 0.5;
    rim.position.y = 0.03;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.66, 0.76, 28),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.07;
    g.add(item, rim, ring);
    world.add(g);
    stuckMeshes.set(entry, g);
  }
}

function leaveInPit(x, z, id) {
  state.stuck.push({ x, z, id });
  if (state.stuck.length > 25) state.stuck.shift();
  syncStuck();
}

function stuckPrompt() {
  const entry = state.stuck.find((s) => Math.hypot(player.pos.x - s.x, player.pos.z - s.z) < 2.2);
  if (!entry) return null;
  const def = ITEMS[entry.id];
  const tooHeavy = tierOf(entry.id) > state.upgrades.shovel + 1;
  return {
    text: tooHeavy
      ? `${def.name}: zu schwer – du brauchst ${UPGRADES.shovel.levels[tierOf(entry.id) - 1].name}`
      : `[E] ${def.name} aufheben (${sellPrice(def)} €)`,
    action: () => {
      if (tooHeavy) return audio.playError();
      if (!addItem(entry.id, 1)) return;
      state.stuck.splice(state.stuck.indexOf(entry), 1);
      syncStuck();
      audio.playPickup(def.category);
      showItemPopup(entry.id);
      saveGame();
    },
  };
}

// ------------------------------------------------------------
// Helfer: einstellen, schulen, bezahlen, kündigen
// ------------------------------------------------------------

let chestWarned = false;
const helperCrew = createHelperCrew({
  scene: world,
  getHeight: beachWorld.getHeight,
  colliders: beachWorld.colliders,
  home: office.home,
  canDig: () => state.chest.length < upgradeValue('chest'),
  onDigStrike: (pos) => particles.burst(world, pos.x, pos.y + 0.1, pos.z, 0xd9be8f, 5, 1.6),
  onDeliver: (id) => {
    if (!id || state.chest.length >= upgradeValue('chest')) return;
    state.chest.push(id);
    updateCarryHud();
    if (state.chest.length >= upgradeValue('chest') && !chestWarned) {
      chestWarned = true;
      showToast('Die Helfer-Kiste ist voll – leere sie, damit weitergegraben wird.', 'bad');
    }
  },
});

const helperLimit = () => (state.flags.factoryUnlocked ? HELPER_LIMIT_WAREHOUSE : HELPER_LIMIT_BEACH);
const hireFee = (a) => Math.round(a.fee * (1 + state.helpers.length * 0.6));
const trainCost = (h) => [150, 450, 1200][h.level];
const activeWages = () => state.helpers.filter((h) => !h.paused).reduce((sum, h) => sum + h.wage, 0);

function createApplicant() {
  const used = new Set([...state.helpers, ...state.applicants].map((h) => h.name));
  const free = HELPER_NAMES.filter((n) => !used.has(n));
  const name = free.length ? free[Math.floor(Math.random() * free.length)] : `Aushilfe ${Math.floor(Math.random() * 90) + 10}`;
  const speed = Math.round((0.8 + Math.random() * 0.5) * 100) / 100;
  const luck = Math.round(Math.random() * 6) / 10;
  return {
    id: `h${Date.now().toString(36)}${Math.floor(Math.random() * 1e5)}`,
    name,
    look: Math.floor(Math.random() * 60),
    speed,
    luck,
    wage: Math.round(2 + speed * 4 + luck * 6),
    fee: Math.round((40 + speed * 40 + luck * 90) / 5) * 5,
  };
}

function fillApplicants() {
  while (state.applicants.length < 3) state.applicants.push(createApplicant());
}

function emptyChest() {
  if (!state.chest.length) {
    showToast('Die Helfer-Kiste ist noch leer.', '');
    return;
  }
  const total = state.chest.reduce((sum, id) => sum + sellPrice(ITEMS[id]), 0);
  showToast(`${state.chest.length} Funde deiner Helfer verkauft: +${total} €`, 'ok');
  state.stats.scrapSold += state.chest.length;
  state.chest = [];
  state.flags.emptiedChest = true;
  chestWarned = false;
  addMoney(total);
  floatText(`+${total} €`);
  audio.playCash();
  updateCarryHud();
  saveGame();
}

let wageTimer = 0;
function updateWages(dt) {
  if (!state.helpers.length) return;
  wageTimer += dt;
  if (wageTimer < 60) return;
  wageTimer = 0;
  let paid = 0;
  for (const h of state.helpers) {
    if (h.paused) continue;
    if (state.money - paid >= h.wage) paid += h.wage;
    else {
      h.paused = true;
      showToast(`Kein Geld für den Lohn: ${h.name} macht Pause.`, 'bad');
    }
  }
  if (paid) {
    state.money -= paid;
    updateMoneyHud();
    showToast(`Löhne bezahlt: -${paid} €`, '');
  }
  if (activeModal === 'office') renderOfficeModal();
}

function updateMoneyHud() {
  el.moneyVal.textContent = `${state.money.toLocaleString('de-DE')} €`;
}

function pay(price) {
  if (state.money < price) {
    showToast('Dafür reicht dein Geld noch nicht.', 'bad');
    audio.playError();
    return false;
  }
  state.money -= price;
  updateMoneyHud();
  audio.playBuy();
  return true;
}

function officeChanged() {
  helperCrew.sync(state.helpers);
  updateCarryHud();
  updateStoryProgress();
  renderOfficeModal();
  saveGame();
}

// Was ein Helfer ungefähr schafft (Verkaufswert mit Putz-Set)
function forecastText(h) {
  const f = helperForecast(h, office.home);
  return `ca. <b>${f.finds.toFixed(1).replace('.', ',')} Funde/Min</b> (etwa ${Math.round(f.value * upgradeValue('loupe'))} €)`;
}

const percent = (v) => `${Math.round(v * 100)} %`;

function renderOfficeModal() {
  fillApplicants();
  document.getElementById('office-title').textContent = state.flags.factoryUnlocked ? 'Büro · Dein Team' : 'Strand-Büro';
  document.getElementById('office-status').innerHTML = `
    <b>${state.helpers.length} / ${helperLimit()}</b> Helfer ·
    Lohn <b>${activeWages()} €</b> pro Minute ·
    Kiste <b>${state.chest.length} / ${upgradeValue('chest')}</b>
    ${state.flags.factoryUnlocked ? '' : '<br><small>Mit dem Warehouse bekommst du Platz für 8 Helfer.</small>'}`;

  const team = document.getElementById('office-team');
  team.innerHTML = state.helpers.length ? '' : '<p class="muted">Noch niemand eingestellt.</p>';
  for (const h of state.helpers) {
    const card = document.createElement('div');
    card.className = 'shop-card';
    const zones = Object.entries(HELPER_ZONES)
      .map(([id, z]) => `<option value="${id}" ${h.zone === id ? 'selected' : ''}>${z.name} – ${z.info}</option>`)
      .join('');
    card.innerHTML = `
      <h3>${h.name} <small>Stufe ${h.level + 1}</small></h3>
      <p>Tempo ${percent(h.speed + h.level * 0.2)} · Gespür ${percent(h.luck)} · Lohn ${h.wage} €/Min<br>
      Schafft ${forecastText(h)}<br>
      Hebt Funde bis Gewichtsklasse ${Math.min(4, h.level + 2)} von 4 · <b>${h.paused ? 'macht Pause' : 'gräbt'}</b></p>
      <select>${zones}</select>
      <div class="btn-row">
        <button class="tab-btn" data-a="pause">${h.paused ? 'Weiterarbeiten' : 'Pause'}</button>
        <button class="btn-primary" data-a="train" ${h.level >= 3 || state.money < trainCost(h) ? 'disabled' : ''}>${h.level >= 3 ? 'Voll ausgebildet' : `Schulen ${trainCost(h)} €`}</button>
        <button class="close-btn danger" data-a="fire">Kündigen</button>
      </div>`;
    card.querySelector('select').addEventListener('change', (e) => {
      h.zone = e.target.value;
      saveGame();
      renderOfficeModal();
    });
    card.querySelector('[data-a="pause"]').addEventListener('click', () => {
      h.paused = !h.paused;
      officeChanged();
    });
    card.querySelector('[data-a="train"]').addEventListener('click', () => {
      if (h.level >= 3 || !pay(trainCost(h))) return;
      h.level++;
      h.wage += 8;
      showToast(`${h.name} ist jetzt Stufe ${h.level + 1}.`, 'ok');
      officeChanged();
    });
    const fire = card.querySelector('[data-a="fire"]');
    fire.addEventListener('click', () => {
      // Zweiter Klick bestätigt
      if (fire.dataset.sure !== '1') {
        fire.dataset.sure = '1';
        fire.textContent = 'Wirklich kündigen?';
        return;
      }
      state.helpers = state.helpers.filter((x) => x !== h);
      showToast(`${h.name} wurde gekündigt.`, '');
      officeChanged();
    });
    team.appendChild(card);
  }

  const list = document.getElementById('office-applicants');
  list.innerHTML = '';
  const full = state.helpers.length >= helperLimit();
  for (const a of state.applicants) {
    const card = document.createElement('div');
    card.className = 'shop-card';
    card.innerHTML = `
      <h3>${a.name}</h3>
      <p>Tempo ${percent(a.speed)} · Gespür ${percent(a.luck)}<br>Schafft am Kiosk ${forecastText({ ...a, level: 0, zone: 'near' })}<br>Lohn ${a.wage} € pro Minute</p>
      <div class="card-foot">
        <span class="price-tag">${hireFee(a)} €</span>
        <button class="btn-primary" ${full || state.money < hireFee(a) ? 'disabled' : ''}>${full ? 'Kein Platz' : 'Einstellen'}</button>
      </div>`;
    card.querySelector('button').addEventListener('click', () => {
      if (state.helpers.length >= helperLimit() || !pay(hireFee(a))) return;
      state.applicants = state.applicants.filter((x) => x !== a);
      state.helpers.push({ ...a, level: 0, zone: 'near', paused: false });
      state.flags.hiredOnce = true;
      showToast(`${a.name} arbeitet jetzt für dich!`, 'ok');
      officeChanged();
    });
    list.appendChild(card);
  }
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
    if (freeSpace <= 0) {
      if (!isAuto) showToast('Das Loch ist voll. Hol erst Schrott heraus.', 'bad');
      return false;
    }

    const gained = Math.min(yieldCount, freeSpace);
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
  mesh.position.set(gx, FY + 0.02, gz);
  shine(mesh);
  mesh.rotation.y = rot * (Math.PI / 2);
  world.add(mesh);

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
    mesh.scale.setScalar(0.01);
    spawning.push({ mesh, t: 0 });
    particles.burst(world, gx, FY + 0.2, gz, 0x94a3b8, 20, 2.2);
    if (id === 'shipper') state.flags.placedShipper = true;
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
  world.remove(m.mesh);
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
  mesh.position.set(x, FY + 0.62, z);
  mesh.scale.setScalar(0.88);
  world.add(mesh);
  worldItems.push({
    id: itemId,
    mesh,
    pos: new THREE.Vector3(x, FY + 0.62, z),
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
    if (ghostMesh) world.remove(ghostMesh);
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
    world.add(ghostMesh);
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

  let valid = factoryWorld.isBuildableCell(gx, gz, state.flags.bigHallUnlocked) && !machines.has(key);
  if (slot.id === 'drill_rig') {
    const d = Math.hypot(gx - factoryWorld.boreholePos.x, gz - factoryWorld.boreholePos.z);
    if (d > 5.6) valid = false;
  }

  ghostPos = { gx, gz, valid };
  ghostMesh.visible = true;
  ghostMesh.position.set(gx, FY + 0.04, gz);
  ghostMesh.rotation.y = ghostRot * (Math.PI / 2);
  const tint = valid ? 0x22c55e : 0xef4444;
  ghostMesh.traverse((obj) => {
    if (obj.isMesh && obj.material && obj.material.color) {
      obj.material.color.setHex(tint);
    }
  });
}

function updateFactoryMachines(dt, elapsed) {
  const bhPos = factoryWorld.boreholePos;

  for (const m of machines.values()) {
    m.timer += dt;

    if (m.mesh.userData.beltTex) {
      m.mesh.userData.beltTex.offset.y += dt * 0.85;
    }
    if (m.mesh.userData.rollers) {
      for (const r of m.mesh.userData.rollers) r.rotation.x += dt * 4.5;
    }
    if (m.mesh.userData.laser) {
      m.mesh.userData.laser.material.opacity = 0.32 + Math.sin(elapsed * 8 + m.animPhase) * 0.16;
    }

    if (m.id === 'drill_rig') {
      const dist = Math.hypot(m.gx - bhPos.x, m.gz - bhPos.z);
      const nearHole = dist <= 5.6;
      if (m.mesh.userData.auger) {
        m.mesh.userData.auger.rotation.y += dt * (nearHole ? 9.5 : 1.0);
        m.mesh.userData.auger.position.y = 0.75 + Math.sin(elapsed * 7 + m.animPhase) * (nearHole ? 0.16 : 0);
      }
      if (nearHole && m.timer >= 3.6) {
        m.timer = 0;
        runDrillCycle(0.75, true);
      }
    }

    if (m.id === 'extractor') {
      const dist = Math.hypot(m.gx - bhPos.x, m.gz - bhPos.z);
      const active = dist <= 5.8 && state.borehole.exposedScrap > 0;
      const t = active ? Math.sin(elapsed * 2.5 + m.animPhase) : 0;
      if (m.mesh.userData.turret) m.mesh.userData.turret.rotation.y = t * 0.55;
      if (m.mesh.userData.arm1) m.mesh.userData.arm1.rotation.x = 0.25 + Math.abs(t) * 0.25;
      if (m.mesh.userData.arm2) m.mesh.userData.arm2.rotation.x = -0.3 + t * 0.2;

      if (active && m.timer >= 2.4) {
        m.timer = 0;
        const fwd = getForwardVec(m.rot);
        const dropX = m.gx + fwd.x * 2.0;
        const dropZ = m.gz + fwd.z * 2.0;
        const blocked = worldItems.some((it) => Math.hypot(it.pos.x - dropX, it.pos.z - dropZ) < 0.75);
        if (!blocked && worldItems.length < 46) {
          const itemId = pullLootFromBorehole();
          if (itemId) {
            spawnWorldScrap(itemId, dropX, dropZ);
            if (Math.hypot(player.pos.x - m.gx, player.pos.z - m.gz) < 14) {
              audio.playGrabber();
            }
          }
        }
      }
    }
  }

  const speed = 1.65;
  const g = WORLD_CONFIG.gridSize;
  const opticalItems = new Set(['kupfer', 'platine', 'gold_cpu', 'ruby_lens', 'titan_gear', 'akkuzelle', 'elektromotor']);

  for (let i = worldItems.length - 1; i >= 0; i--) {
    const it = worldItems[i];
    it.age += dt;
    const gx = Math.round(it.pos.x / g) * g;
    const gz = Math.round(it.pos.z / g) * g;
    const m = machines.get(`${gx},${gz}`);

    if (!m) {
      it.pos.y += (FY + 0.06 - it.pos.y) * Math.min(1, dt * 8);
      it.mesh.position.copy(it.pos);
      continue;
    }

    if (m.id === 'shipper') {
      const def = ITEMS[it.id];
      // Fehlende Drohnenteile wandern ins Inventar statt in den Verkauf
      if (countItem(it.id) < reservedCount(it.id) && hasRoomFor(it.id)) {
        addItem(it.id, 1);
        showToast(`Für die Drohne aufgehoben: ${def.shortName}`, 'ok');
        world.remove(it.mesh);
        worldItems.splice(i, 1);
        continue;
      }
      const val = def ? def.value : 10;
      const payout = Math.round(val * (gx - WH.x >= 12 ? 1.5 : 1.1));
      particles.burst(world, it.pos.x, FY + 1.1, it.pos.z, 0x4ade80, 8, 2);
      world.remove(it.mesh);
      worldItems.splice(i, 1);
      state.stats.scrapSold++;
      state.stats.autoShipped++;
      addMoney(payout);
      const now = performance.now();
      if (now - lastShipToastTs > 1500) {
        lastShipToastTs = now;
        audio.playCash();
        showToast(`Versandstation: ${def ? def.shortName : it.id} (+${payout} €)`, 'ok');
      }
      continue;
    }

    if (m.id === 'conveyor' || m.id === 'magnet_sorter' || m.id === 'optical_sorter') {
      let dir = getForwardVec(m.rot);
      const nearCenter = Math.hypot(it.pos.x - gx, it.pos.z - gz) < 0.45;
      if (m.id === 'magnet_sorter' && it.id === 'eisen' && nearCenter) {
        dir = getRightVec(m.rot);
      } else if (m.id === 'optical_sorter' && opticalItems.has(it.id) && nearCenter) {
        dir = getRightVec(m.rot);
      }

      const nx = it.pos.x + dir.x * speed * dt;
      const nz = it.pos.z + dir.z * speed * dt;
      const targetX = dir.x === 0 ? gx : nx;
      const targetZ = dir.z === 0 ? gz : nz;
      const cx = dir.x === 0 ? it.pos.x + (targetX - it.pos.x) * Math.min(1, dt * 5) : nx;
      const cz = dir.z === 0 ? it.pos.z + (targetZ - it.pos.z) * Math.min(1, dt * 5) : nz;

      const aheadBlocked = worldItems.some((other, j) => {
        if (j === i) return false;
        return Math.hypot(other.pos.x - cx, other.pos.z - cz) < 0.56;
      });
      if (!aheadBlocked) {
        it.pos.x = cx;
        it.pos.z = cz;
      }
      it.pos.y += (FY + 0.6 - it.pos.y) * Math.min(1, dt * 10);
      it.mesh.position.copy(it.pos);
    }
  }
}

// ------------------------------------------------------------
// Lieferdrohnen (3D-Flug + automatische Auftrags-Auslieferung)
// ------------------------------------------------------------

function spawnDroneEntity(index) {
  const mesh = createDroneModel();
  const baseX = state.flags.bigHallUnlocked ? factoryWorld.dronePadPos.x : WH.x + 4;
  const baseZ = state.flags.bigHallUnlocked ? factoryWorld.dronePadPos.z : WH.z - 4;
  const angle = index * 1.4;
  const home = new THREE.Vector3(baseX + Math.cos(angle) * 1.8, FY + 3.2 + (index % 3) * 0.45, baseZ + Math.sin(angle) * 1.8);
  mesh.position.copy(home);
  world.add(mesh);

  const cargo = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 })
  );
  cargo.visible = false;
  mesh.userData.cargoMount.add(cargo);

  drones.push({
    mesh,
    cargo,
    home,
    mode: 'idle',
    timer: 0,
    order: null,
    phase: Math.random() * Math.PI * 2,
  });
}

function canFulfillOrder(order) {
  if (!order || order.done) return false;
  for (const [id, req] of Object.entries(order.req)) {
    if (countItem(id) < req) return false;
  }
  return true;
}

function fulfillOrder(order, byDrone = false) {
  if (!canFulfillOrder(order)) return false;
  for (const [id, req] of Object.entries(order.req)) {
    removeItem(id, req);
  }
  order.done = true;
  if (byDrone) state.flags.droneDelivered = true;
  const total = order.reward + (byDrone ? order.droneBonus : 0);
  addMoney(total);
  floatText(`+${total} €`);
  audio.playOrderComplete();
  showToast(
    byDrone
      ? `Drohne lieferte „${order.title}“ (+${total} € inkl. Bonus!)`
      : `Auftrag „${order.title}“ erfüllt (+${total} €)`,
    'ok'
  );

  if (state.orders.filter((o) => !o.done).length < 3) {
    const pool = state.borehole.drillTier >= 2
      ? ['kupfer', 'messing', 'platine', 'titan_gear', 'gold_cpu']
      : ['eisen', 'alu', 'kupfer', 'messing', 'platine'];
    const a = pool[Math.floor(Math.random() * pool.length)];
    const b = pool[Math.floor(Math.random() * pool.length)];
    const req = {};
    req[a] = 2 + Math.floor(Math.random() * 2);
    if (b !== a) req[b] = 1 + Math.floor(Math.random() * 2);
    let baseVal = 0;
    for (const [k, v] of Object.entries(req)) {
      baseVal += (ITEMS[k] ? ITEMS[k].value : 25) * v;
    }
    state.orders.push({
      id: `ord_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      title: `Sonderauftrag ${ITEMS[a].shortName}`,
      req,
      reward: Math.round(baseVal * 1.45),
      droneBonus: Math.round(baseVal * 0.45),
      done: false,
    });
  }

  if (activeModal === 'menu') renderQuestsPanel();
  saveGame();
  return true;
}

function updateDrones(dt, elapsed) {
  let nearest = 999;
  for (let idx = 0; idx < drones.length; idx++) {
    const d = drones[idx];
    const rotors = d.mesh.userData.rotors || [];
    for (const r of rotors) r.rotation.y += dt * 24;

    if (state.flags.bigHallUnlocked) {
      const a = idx * 1.4;
      d.home.set(
        factoryWorld.dronePadPos.x + Math.cos(a) * 1.8,
        FY + 3.5 + (idx % 3) * 0.45,
        factoryWorld.dronePadPos.z + Math.sin(a) * 1.8
      );
    }

    if (d.mode === 'idle') {
      const hover = new THREE.Vector3(
        d.home.x + Math.cos(elapsed * 0.8 + d.phase) * 1.1,
        d.home.y + Math.sin(elapsed * 2.1 + d.phase) * 0.18,
        d.home.z + Math.sin(elapsed * 0.8 + d.phase) * 1.1
      );
      d.mesh.position.lerp(hover, Math.min(1, dt * 3));
      d.mesh.rotation.y += dt * 0.5;
      d.timer += dt;

      if (d.timer > 3.0) {
        d.timer = 0;
        const ready = state.orders.find((o) => !o.done && !o.claimed && canFulfillOrder(o));
        if (ready) {
          ready.claimed = true;
          d.order = ready;
          d.mode = 'deliver';
          d.cargo.visible = true;
        }
      }
    } else if (d.mode === 'deliver') {
      const exitTarget = new THREE.Vector3(factoryWorld.droneExit.x, FY + 8, factoryWorld.droneExit.z);
      d.mesh.position.lerp(exitTarget, Math.min(1, dt * 1.55));
      d.mesh.lookAt(exitTarget);
      if (d.mesh.position.distanceTo(exitTarget) < 1.6) {
        if (d.order) {
          d.order.claimed = false;
          fulfillOrder(d.order, true);
          d.order = null;
        }
        d.cargo.visible = false;
        d.mode = 'return';
      }
    } else if (d.mode === 'return') {
      d.mesh.position.lerp(d.home, Math.min(1, dt * 1.8));
      d.mesh.lookAt(d.home);
      if (d.mesh.position.distanceTo(d.home) < 0.7) {
        d.mode = 'idle';
      }
    }

    if (state.phase === 'factory') {
      nearest = Math.min(nearest, d.mesh.position.distanceTo(player.pos));
    }
  }
  audio.updateDroneHum(drones.length, nearest);
}

// ------------------------------------------------------------
// Modals (Inventar, M-Menü mit Live-Karte, Shop, Werkbank)
// ------------------------------------------------------------

function openModal(name) {
  closeAllModals(true);
  activeModal = name;
  if (document.pointerLockElement) document.exitPointerLock();
  audio.setAmbientPaused(true);

  if (name === 'start') el.startModal.classList.add('open');
  if (name === 'inv') {
    invSelection = null;
    renderInventoryModal();
    el.invModal.classList.add('open');
  }
  if (name === 'menu') {
    el.menuModal.classList.add('open');
    setMenuTab(activeMenuTab);
  }
  if (name === 'shop') {
    renderShopModal();
    el.shopModal.classList.add('open');
  }
  if (name === 'office') {
    renderOfficeModal();
    document.getElementById('office-modal').classList.add('open');
  }
  if (name === 'friends') document.getElementById('friends-modal').classList.add('open');
  if (name === 'bench') {
    renderWorkbenchModal();
    el.benchModal.classList.add('open');
  }
}

function closeAllModals(silent = false) {
  activeModal = null;
  document.getElementById('friends-modal').classList.remove('open');
  el.startModal.classList.remove('open');
  el.invModal.classList.remove('open');
  el.menuModal.classList.remove('open');
  el.shopModal.classList.remove('open');
  el.benchModal.classList.remove('open');
  document.getElementById('office-modal').classList.remove('open');
  if (!silent) {
    audio.setAmbientPaused(false);
    requestLock();
  }
}

function renderInventoryModal() {
  const buildGrid = (container, arr, area) => {
    container.innerHTML = '';
    arr.forEach((slot, idx) => {
      const div = document.createElement('div');
      const isSel = invSelection && invSelection.area === area && invSelection.index === idx;
      const value = slot && ITEMS[slot.id] ? ITEMS[slot.id].value : 0;
      div.className = `inv-slot${isSel ? ' selected' : ''}${value >= 90 ? ' rare-2' : value >= 40 ? ' rare-1' : ''}`;
      if (slot && ITEMS[slot.id]) {
        const def = ITEMS[slot.id];
        div.innerHTML = `
          <div class="slot-icon">${itemIcon(slot.id)}</div>
          <span class="slot-name">${def.shortName}</span>
          ${def.value > 0 ? `<span class="slot-value">${def.value} €</span>` : ''}
          ${slot.count > 1 ? `<span class="slot-count">${slot.count}</span>` : ''}
        `;
        div.title = `${def.name}: ${def.desc}`;
      } else {
        div.innerHTML = `<span class="slot-key">${area === 'hotbar' ? (idx === 9 ? '0' : idx + 1) : ''}</span>`;
      }
      div.addEventListener('click', () => {
        audio.playClick();
        if (!invSelection) {
          if (!slot) return;
          invSelection = { area, index: idx };
          renderInventoryModal();
        } else {
          const srcArr = invSelection.area === 'hotbar' ? state.hotbar : state.bag;
          const dstArr = area === 'hotbar' ? state.hotbar : state.bag;
          const tmp = srcArr[invSelection.index];
          srcArr[invSelection.index] = dstArr[idx];
          dstArr[idx] = tmp;
          invSelection = null;
          refreshHotbarUI();
          updateHandViewModel();
          renderInventoryModal();
        }
      });
      container.appendChild(div);
    });
  };
  buildGrid(el.invHotbarGrid, state.hotbar, 'hotbar');
  buildGrid(el.invBagGrid, state.bag, 'bag');
}

let shopKind = 'kiosk';

function openShop(kind) {
  shopKind = kind;
  openModal('shop');
}

const isOwned = (offer) =>
  (offer.id === 'buy_detector_basic' && state.flags.hasDetector) ||
  (offer.id === 'buy_detector_pro' && state.flags.hasProDetector) ||
  (offer.id === 'buy_factory_license' && state.flags.factoryUnlocked) ||
  (offer.id === 'buy_deep_drill' && state.borehole.drillTier >= 2) ||
  (offer.id === 'buy_big_hall' && state.flags.bigHallUnlocked);

function buyOffer(offer) {
  if (isOwned(offer) || !isUnlocked(offer)) return false;
  if (offer.itemId && !hasRoomFor(offer.itemId)) {
    showToast('Inventar voll!', 'bad');
    audio.playError();
    return false;
  }
  if (!pay(offer.price)) return false;

  if (offer.type === 'tool') {
    addItem(offer.itemId, 1);
    if (offer.itemId === 'detector_basic') state.flags.hasDetector = true;
    if (offer.itemId === 'detector_pro') state.flags.hasProDetector = true;
    showToast(`${offer.name} gekauft! Wähle ihn in der Hotbar.`, 'ok');
  } else if (offer.type === 'machine') {
    addItem(offer.itemId, 1);
    showToast(`${offer.name} gekauft! Mit Linksklick im Warehouse aufstellen.`, 'ok');
  } else if (offer.type === 'unlock_factory') {
    state.flags.factoryUnlocked = true;
    showToast('Das Warehouse gehört dir! Das Tor an der Straße ist offen.', 'ok');
    audio.playStoryStep();
  } else if (offer.type === 'upgrade_drill') {
    state.borehole.drillTier = 2;
    factoryWorld.updateDrillDisplay(state.borehole);
    showToast('Tiefen-Bohrkopf (Tier 2) montiert! Du erreichst jetzt bis 80 m.', 'ok');
  } else if (offer.type === 'reset_borehole') {
    state.borehole.depth = 0;
    state.borehole.layerIndex = 0;
    state.borehole.exposedScrap = 8;
    state.borehole.layerRemaining = BOREHOLE_LAYERS.map((l) => l.reserve);
    factoryWorld.updateDrillDisplay(state.borehole);
    showToast('Neues Bohrloch erschlossen – alle Erdschichten wieder voll!', 'ok');
  } else if (offer.type === 'unlock_big_hall') {
    state.flags.bigHallUnlocked = true;
    showToast('Das Rolltor öffnet sich – willkommen in der Großen Halle!', 'ok');
    updatePlace(true);
  }

  updateStoryProgress();
  saveGame();
  return true;
}

function shopCard({ icon, title, text, price, label, disabled, locked, onBuy }) {
  const card = document.createElement('div');
  card.className = locked ? 'shop-card locked' : 'shop-card';
  card.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px;">
      ${icon ? `<div class="slot-icon">${icon}</div>` : ''}
      <h3>${title}</h3>
    </div>
    <p>${text}</p>
    <div class="card-foot">
      <span class="price-tag">${price}</span>
      <button class="btn-primary" ${disabled ? 'disabled' : ''}>${label}</button>
    </div>`;
  card.querySelector('button').addEventListener('click', () => {
    onBuy();
    if (activeModal === 'shop') renderShopModal();
  });
  return card;
}

function shopHeading(text) {
  const h = document.createElement('h4');
  h.className = 'shop-heading';
  h.textContent = text;
  return h;
}

function renderShopModal() {
  const kiosk = shopKind === 'kiosk';
  el.shopTitle.textContent = kiosk ? 'Strand-Kiosk · Verkauf & Upgrades' : 'Technik-Theke · Maschinen & Ausbau';

  const summary = getSellableSummary();
  el.shopSellBar.innerHTML = `
    <div class="quest-card" style="flex-direction:row; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <div>
        <h3>${kiosk ? 'Strand-Funde verkaufen' : 'Schrott & Metalle verkaufen'}</h3>
        <p>${summary.pieces > 0 ? `${summary.pieces} verkaufbare Teile (Wert: ${summary.total} €)` : 'Aktuell keine verkaufbaren Funde.'}</p>
      </div>
      <button id="btn-sell-all" class="btn-primary" ${summary.pieces === 0 ? 'disabled' : ''}>Alles verkaufen (+${summary.total} €)</button>
    </div>
  `;
  el.shopSellBar.querySelector('#btn-sell-all').addEventListener('click', () => {
    sellAllRelicsAndScrap();
    renderShopModal();
  });

  el.shopGrid.innerHTML = '';
  if (kiosk) {
    el.shopGrid.appendChild(shopHeading('Upgrades'));
    for (const [key, up] of Object.entries(UPGRADES)) {
      const level = state.upgrades[key];
      const next = up.levels[level + 1];
      el.shopGrid.appendChild(shopCard({
        title: `${up.title} <small>Stufe ${level + 1}/${up.levels.length}</small>`,
        text: next
          ? `Jetzt: ${up.levels[level].name}<br>Neu: <b>${next.name}</b> – ${next.info}`
          : `${up.levels[level].name} – ${up.levels[level].info}`,
        price: next ? `${next.price.toLocaleString('de-DE')} €` : 'Maximal',
        label: next ? 'Verbessern' : 'Fertig',
        disabled: !next || state.money < next.price,
        onBuy: () => {
          if (!next || !pay(next.price)) return;
          state.upgrades[key]++;
          showToast(`Neu: ${next.name}`, 'ok');
          updateCarryHud();
          updateStoryProgress();
          saveGame();
        },
      }));
    }
    el.shopGrid.appendChild(shopHeading('Ausrüstung & Warehouse'));
  }

  for (const offer of kiosk ? SHOP_CATALOG.beach : SHOP_CATALOG.factory) {
    const owned = isOwned(offer);
    const locked = !owned && !isUnlocked(offer);
    const lockStep = locked ? STORY_STEPS.findIndex((s) => s.id === offer.needs) + 1 : 0;
    el.shopGrid.appendChild(shopCard({
      icon: offer.itemId ? itemIcon(offer.itemId) : '',
      title: offer.name,
      text: offer.desc,
      price: owned ? 'Freigeschaltet' : `${offer.price.toLocaleString('de-DE')} €`,
      label: owned ? 'Besitzt du' : locked ? `Ab Schritt ${lockStep}` : 'Kaufen',
      disabled: owned || locked || state.money < offer.price,
      locked,
      onBuy: () => buyOffer(offer),
    }));
  }
}

function renderWorkbenchModal() {
  el.benchDroneCount.textContent = `Aktive Lieferdrohnen: ${drones.length}`;
  el.benchRecipe.innerHTML = '';

  let canCraft = true;
  for (const [id, need] of Object.entries(DRONE_RECIPE)) {
    const have = countItem(id);
    if (have < need) canCraft = false;
    const def = ITEMS[id];
    const card = document.createElement('div');
    card.className = 'shop-card';
    card.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px;">
        <div class="slot-icon">${itemIcon(id)}</div>
        <div>
          <h3>${def.name}</h3>
          <p style="color:${have >= need ? '#4ade80' : '#f87171'}; font-weight:700;">${have} / ${need} vorhanden</p>
        </div>
      </div>
    `;
    el.benchRecipe.appendChild(card);
  }
  el.btnCraftDrone.disabled = !canCraft || !state.flags.bigHallUnlocked;
  el.btnCraftDrone.textContent = state.flags.bigHallUnlocked ? 'Lieferdrohne zusammenbauen' : 'Erst die Große Halle öffnen';
}

function setMenuTab(tab) {
  activeMenuTab = tab;
  el.tabMap.classList.toggle('active', tab === 'map');
  // Ziele & Aufträge erst mit der Fabrik
  if (tab === 'quests' && !state.flags.factoryUnlocked) tab = 'map';
  activeMenuTab = tab;
  el.tabQuests.style.display = state.flags.factoryUnlocked ? 'inline-block' : 'none';
  el.tabQuests.classList.toggle('active', tab === 'quests');
  document.getElementById('tab-controls').classList.toggle('active', tab === 'controls');
  document.getElementById('panel-controls').style.display = tab === 'controls' ? 'block' : 'none';
  updateSettingsUI();
  el.panelMap.style.display = tab === 'map' ? 'block' : 'none';
  el.panelQuests.style.display = tab === 'quests' ? 'block' : 'none';

  if (tab === 'map') drawLiveMap();
  else if (tab === 'quests') renderQuestsPanel();
}

function updateSettingsUI() {
  document.getElementById('set-bloom').textContent = `Leuchteffekt: ${bloomEnabled ? 'an' : 'aus'}`;
  document.getElementById('set-sound').textContent = `Ton: ${soundMuted ? 'aus' : 'an'}`;
}

function toggleSound() {
  soundMuted = audio.toggleMute();
  updateSettingsUI();
  showToast(soundMuted ? 'Ton stummgeschaltet' : 'Ton aktiviert', '');
}

function toggleBloom() {
  bloomEnabled = !bloomEnabled;
  updateSettingsUI();
  showToast(bloomEnabled ? 'Leuchteffekt an' : 'Leuchteffekt aus (schneller)', '');
}

function renderQuestsPanel() {
  el.questsList.innerHTML = '';

  const story = STORY_STEPS[Math.min(state.storyIndex, STORY_STEPS.length - 1)];
  const storyCard = document.createElement('div');
  storyCard.className = 'quest-card';
  storyCard.style.borderColor = '#f59e0b';
  storyCard.innerHTML = `
    <h3>Aktuelles Story-Ziel · ${story.title}</h3>
    <p style="color:#f8fafc;">${story.text}</p>
    <p>Strandfunde: ${state.stats.beachFinds} · Verkaufte Teile: ${state.stats.scrapSold} · Bohrtiefe: ${state.borehole.depth.toFixed(1)} m · Drohnen: ${drones.length}</p>
  `;
  el.questsList.appendChild(storyCard);

  for (const ord of state.orders) {
    if (ord.done) continue;
    const ready = canFulfillOrder(ord);
    const reqHtml = Object.entries(ord.req)
      .map(([id, n]) => {
        const have = countItem(id);
        const label = ITEMS[id] ? ITEMS[id].shortName : id;
        return `<span style="color:${have >= n ? '#4ade80' : '#cbd5e1'}">${label}: ${have}/${n}</span>`;
      })
      .join(' · ');

    const card = document.createElement('div');
    card.className = 'quest-card';
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
        <div>
          <h3>${ord.title}</h3>
          <p>${reqHtml}</p>
          <p>Belohnung: <b style="color:#4ade80">${ord.reward} €</b> (mit Drohne +${ord.droneBonus} € Bonus)</p>
        </div>
        <button class="btn-primary" ${ready ? '' : 'disabled'}>Ausliefern</button>
      </div>
    `;
    card.querySelector('button').addEventListener('click', () => {
      fulfillOrder(ord, false);
    });
    el.questsList.appendChild(card);
  }
}

function mapBox(ctx, x, y, w, h, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function mapDot(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function mapLabel(ctx, text, x, y) {
  ctx.font = 'bold 12px -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(8, 12, 20, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 10, w, 20, 10);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text, x, y + 1);
}

// Feste Zufallszahl, damit die Kartendeko nicht flackert
function mapNoise(i) {
  const v = Math.sin(i * 127.1) * 43758.5453;
  return v - Math.floor(v);
}

function mapTree(ctx, x, y, r) {
  mapDot(ctx, x + 3, y + 3, r, 'rgba(0,0,0,0.25)');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.fillStyle = i % 2 ? '#2f7d3f' : '#3f9a4e';
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.7, r * 0.28, a, 0, Math.PI * 2);
    ctx.fill();
  }
  mapDot(ctx, x, y, r * 0.22, '#6b4a2b');
}

function drawLiveMap() {
  const ctx = el.mapCanvas.getContext('2d');
  const w = el.mapCanvas.width;
  const h = el.mapCanvas.height;
  ctx.clearRect(0, 0, w, h);
  const gradient = (y0, y1, a, b) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  };

  const toX = (x) => ((x + 76) / 152) * w;
  const toY = (z) => ((z + 14) / 86) * h;
  const area = (x1, z1, x2, z2, fill, stroke) => mapBox(ctx, toX(x1), toY(z1), toX(x2) - toX(x1), toY(z2) - toY(z1), fill, stroke);
  const spot = (pos, text, color, dy = 16) => {
    mapDot(ctx, toX(pos.x), toY(pos.z), 6, color);
    if (text) mapLabel(ctx, text, toX(pos.x), toY(pos.z) + dy);
  };
  const shore = toY(-2);

  ctx.fillStyle = gradient(0, shore, '#05557f', '#2bb4d6');
  ctx.fillRect(0, 0, w, shore);
  ctx.fillStyle = gradient(shore, h, '#f4deaa', '#d9b978');
  ctx.fillRect(0, shore, w, h - shore);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  for (let row = 0; row < 2; row++) {
    ctx.lineWidth = 3 - row;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 10) ctx.lineTo(x, shore - row * 12 + Math.sin(x * 0.05 + row * 2 + performance.now() * 0.002) * 3);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const x = mapNoise(i) * w;
    const y = toY(42) + mapNoise(i + 9) * (h - toY(42));
    if (x < toX(-30) || x > toX(32)) mapTree(ctx, x, y, 8 + mapNoise(i + 2) * 4);
  }

  ctx.fillStyle = '#3a4049';
  ctx.fillRect(0, toY(28), w, toY(36) - toY(28));
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(0, toY(32));
  ctx.lineTo(w, toY(32));
  ctx.stroke();
  ctx.setLineDash([]);

  const owned = state.flags.factoryUnlocked;
  area(WH.x - 20, WH.z - 10, WH.x + 26, WH.z + 14, owned ? '#4b6478' : '#5b4b4b', owned ? '#38bdf8' : '#f87171');
  mapLabel(ctx, owned ? 'DEIN WAREHOUSE' : 'WAREHOUSE (zu verkaufen)', toX(WH.x + 3), toY(WH.z + 12));
  if (owned) {
    mapDot(ctx, toX(factoryWorld.boreholePos.x), toY(factoryWorld.boreholePos.z), 12, '#0b0f17');
    spot(factoryWorld.drillTerminalPos, '', '#4ade80');
    spot(factoryWorld.shippingPos, 'Versand', '#4ade80');
    spot(factoryWorld.officeDeskPos, 'Büro', '#4ade80', -16);
    spot(factoryWorld.shopCounterPos, 'Technik', '#4ade80', -16);
    spot(factoryWorld.workbenchPos, 'Werkbank', '#4ade80');
    for (const m of machines.values()) {
      mapBox(ctx, toX(m.gx) - 4, toY(m.gz) - 4, 8, 8, ITEMS[m.id] ? ITEMS[m.id].color : '#94a3b8', '#0f172a');
    }
    for (const d of drones) mapDot(ctx, toX(d.mesh.position.x), toY(d.mesh.position.z), 4, '#38bdf8');
  }

  area(-9.7, -15, -6.3, 3, '#9a6a3f', '#5c3d22');
  area(5, 5, 15, 10, '#1d8fc4', '#f8fafc');
  mapLabel(ctx, 'KIOSK', toX(10), toY(13.5));
  area(-15, 9.8, -11, 13, '#0e7490', '#f8fafc');
  mapLabel(ctx, 'BÜRO', toX(-13), toY(16));
  spot(office.chestPos, '', '#facc15');

  for (const entry of state.stuck) mapDot(ctx, toX(entry.x), toY(entry.z), 4, '#dc2626');
  for (const p of friends.positions()) mapDot(ctx, toX(p.x), toY(p.z), 5, '#2563eb');
  for (const pos of helperCrew.positions()) mapDot(ctx, toX(pos.x), toY(pos.z), 5, '#8b5cf6');
  if (!state.flags.foundStarter) spot(beachWorld.starterPos, 'Glitzernder Fund', '#facc15', -18);
  drawPlayerMarker(ctx, toX(player.pos.x), toY(player.pos.z));
}

function drawPlayerMarker(ctx, px, py) {
  const dirX = -Math.sin(player.yaw);
  const dirY = -Math.cos(player.yaw);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.beginPath();
  ctx.moveTo(px, py);
  const a = Math.atan2(dirY, dirX);
  ctx.arc(px, py, 26, a - 0.5, a + 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// ------------------------------------------------------------
// Interaktions-Prüfung (Fadenkreuz & Taste E)
// ------------------------------------------------------------

function updateInteractionPrompt(dt) {
  currentPrompt = null;
  let showMeter = false;

  if (state.phase === 'beach') {
    if (!state.flags.foundStarter) {
      const d = Math.hypot(player.pos.x - beachWorld.starterPos.x, player.pos.z - beachWorld.starterPos.z);
      if (d < 3.4) {
        currentPrompt = {
          text: '[E] Glänzendes Messing-Relikt aufheben',
          action: () => {
            state.flags.foundStarter = true;
            beachWorld.starterPickup.visible = false;
            addItem('shiny_relic', 1);
            audio.playPickup('relic');
            showToast('Wow! Ein glänzendes Relikt im Sand gefunden!', 'ok');
            showItemPopup('shiny_relic');
            updateStoryProgress();
            saveGame();
          },
        };
      }
    }

    if (!currentPrompt) {
      const dk = Math.hypot(player.pos.x - beachWorld.kioskPos.x, player.pos.z - (beachWorld.kioskPos.z + 1.4));
      if (dk < 4.0) {
        currentPrompt = {
          text: '[E] Strand-Kiosk öffnen (Verkaufen & Detektor)',
          action: () => openShop('kiosk'),
        };
      }
    }

    const near = (pos, r) => Math.hypot(player.pos.x - pos.x, player.pos.z - pos.z) < r;
    if (!currentPrompt) {
      if (near(office.deskPos, 2.4)) {
        currentPrompt = { text: '[E] Strand-Büro: Helfer einstellen', action: () => openModal('office') };
      } else if (near(office.chestPos, 2.0)) {
        currentPrompt = {
          text: `[E] Helfer-Kiste leeren (${state.chest.length} Funde)`,
          action: emptyChest,
        };
      } else if (!state.flags.factoryUnlocked && near(factoryWorld.gatePos, 4.5)) {
        const offer = SHOP_CATALOG.beach.find((o) => o.id === 'buy_factory_license');
        currentPrompt = {
          text: isUnlocked(offer)
            ? `[E] Warehouse kaufen (${offer.price.toLocaleString('de-DE')} €)`
            : 'Warehouse – zu verkaufen. Erfülle zuerst deine Ziele oben.',
          action: () => buyOffer(offer),
        };
      } else {
        currentPrompt = stuckPrompt();
      }
    }

    const held = getSelectedSlot();
    const isDet = held && (held.id === 'detector_basic' || held.id === 'detector_pro');
    if (isDet) {
      const isPro = held.id === 'detector_pro';
      const maxRange = isPro ? 15.0 : 10.5;
      const digRange = isPro ? 3.1 : 2.3;

      let bestDist = 999;
      let bestIdx = -1;
      for (let i = 0; i < buriedSpots.length; i++) {
        const d = Math.hypot(player.pos.x - buriedSpots[i].x, player.pos.z - buriedSpots[i].z);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }

      const strength = Math.max(0, Math.min(1, 1 - bestDist / maxRange));
      state.detectorStrength = strength;
      showMeter = true;
      el.toolMeterTitle.textContent = isPro ? 'Profi-Detektor' : 'Metalldetektor';
      el.toolMeterPct.textContent = `${Math.round(strength * 100)} %`;
      el.toolMeterFill.style.width = `${Math.round(strength * 100)}%`;

      if (handModel && handModel.userData && handModel.userData.ledMat) {
        const col = strength > 0.75 ? 0xef4444 : strength > 0.35 ? 0xf59e0b : 0x22c55e;
        handModel.userData.ledMat.color.setHex(col);
        handModel.userData.ledMat.emissive.setHex(col);
        handModel.userData.ledMat.emissiveIntensity = 1.0 + strength * 2.2;
      }

      detectorBeepCd -= dt;
      if (strength > 0.08 && detectorBeepCd <= 0 && activeModal === null) {
        audio.playDetectorBeep(strength, isPro);
        detectorBeepCd = Math.max(0.11, 0.92 - strength * 0.8);
      }

      if (!currentPrompt && bestIdx !== -1 && bestDist <= digRange) {
        currentPrompt = {
          text: '[E] / Klick — Hier im Sand graben!',
          action: () => startDig(bestIdx, isPro),
        };
      }
    }
  } else {
    const dTerm = Math.hypot(player.pos.x - factoryWorld.drillTerminalPos.x, player.pos.z - factoryWorld.drillTerminalPos.z);
    const dHole = Math.hypot(player.pos.x - factoryWorld.boreholePos.x, player.pos.z - factoryWorld.boreholePos.z);
    const dShip = Math.hypot(player.pos.x - factoryWorld.shippingPos.x, player.pos.z - factoryWorld.shippingPos.z);
    const dBench = Math.hypot(player.pos.x - factoryWorld.workbenchPos.x, player.pos.z - factoryWorld.workbenchPos.z);
    const dShop = Math.hypot(player.pos.x - factoryWorld.shopCounterPos.x, player.pos.z - factoryWorld.shopCounterPos.z);

    if (dHole < 7.0) {
      showMeter = true;
      const layer = BOREHOLE_LAYERS[state.borehole.layerIndex] || BOREHOLE_LAYERS[0];
      const rem = state.borehole.layerRemaining[state.borehole.layerIndex] || 0;
      const pct = Math.round((rem / layer.reserve) * 100);
      el.toolMeterTitle.textContent = `${layer.name} (${state.borehole.depth.toFixed(1)} m)`;
      el.toolMeterPct.textContent = `Lose: ${state.borehole.exposedScrap}`;
      el.toolMeterFill.style.width = `${pct}%`;
    }

    if (dTerm < 3.0) {
      currentPrompt = {
        text: '[E] Haupt-Bohrer starten (tiefer bohren)',
        action: () => runDrillCycle(1.0, false),
      };
    } else if (Math.hypot(player.pos.x - factoryWorld.officeDeskPos.x, player.pos.z - factoryWorld.officeDeskPos.z) < 2.6) {
      currentPrompt = { text: '[E] Büro: Team verwalten', action: () => openModal('office') };
    } else if (dShop < 3.2) {
      currentPrompt = {
        text: '[E] Technik-Theke öffnen',
        action: () => openShop('tech'),
      };
    } else if (dBench < 3.2) {
      currentPrompt = {
        text: '[E] Drohnen-Werkbank öffnen',
        action: () => openModal('bench'),
      };
    } else if (dShip < 3.2) {
      const s = getSellableSummary();
      currentPrompt = {
        text: s.pieces > 0 ? `[E] Versandkiste: ${s.pieces} Teile verkaufen (+${s.total} €)` : '[E] Versandkiste (Schrott zum Verkaufen mitbringen)',
        action: () => sellAllRelicsAndScrap(false),
      };
    } else {
      let nearItemIdx = -1;
      let nearItemDist = 2.6;
      for (let i = 0; i < worldItems.length; i++) {
        const d = Math.hypot(player.pos.x - worldItems[i].pos.x, player.pos.z - worldItems[i].pos.z);
        if (d < nearItemDist) {
          nearItemDist = d;
          nearItemIdx = i;
        }
      }
      if (nearItemIdx !== -1) {
        const item = worldItems[nearItemIdx];
        const def = ITEMS[item.id];
        currentPrompt = {
          text: `[E] ${def ? def.name : item.id} aufheben`,
          action: () => {
            if (addItem(item.id, 1)) {
              world.remove(item.mesh);
              worldItems.splice(nearItemIdx, 1);
              state.stats.scrapCollected++;
              audio.playPickup(def ? def.category : 'scrap');
            }
          },
        };
      } else if (dHole < 4.4) {
        currentPrompt = {
          text:
            state.borehole.exposedScrap > 0
              ? `[E] Schrott von Hand aus dem Bohrloch ziehen (${state.borehole.exposedScrap} lose)`
              : '[E] Loch leer — Geh ans Bohrer-Terminal links zum Weiterbohren!',
          action: () => {
            if (state.borehole.exposedScrap > 0 && bagFull()) warnBagFull();
            else if (state.borehole.exposedScrap > 0) {
              const id = pullLootFromBorehole();
              if (id && addItem(id, 1)) {
                state.stats.scrapCollected++;
                const def = ITEMS[id];
                audio.playPickup(def ? def.category : 'scrap');
                showToast(`Aus dem Loch geholt: ${def ? def.name : id}`, 'ok');
              }
            } else {
              runDrillCycle(1.0, false);
            }
          },
        };
      }
    }
  }

  el.toolMeter.classList.toggle('visible', showMeter);
  if (currentPrompt && activeModal === null && !digging) {
    el.prompt.textContent = currentPrompt.text;
    el.prompt.classList.add('visible');
    el.crosshair.classList.add('active');
  } else {
    el.prompt.classList.remove('visible');
    el.crosshair.classList.remove('active');
  }
}

// ------------------------------------------------------------
// Bewegung & Kollisionen
// ------------------------------------------------------------

let burnCooldown = 0;
function updateFireTouch(dt) {
  burnCooldown = Math.max(0, burnCooldown - dt);
  const f = beachWorld.firePos;
  const feet = player.pos.y - player.eyeHeight;
  if (burnCooldown > 0 || feet > f.y + 0.95 || Math.hypot(player.pos.x - f.x, player.pos.z - f.z) > 0.8) return;
  burnCooldown = 3;
  particles.burst(world, f.x, f.y + 0.5, f.z, 0xff9b42, 26, 3);
  showToast('Autsch, heiß!', 'bad');
}

function updatePlayer(dt) {
  if (activeModal !== null) return;

  let mx = 0;
  let mz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;

  if (digging) mx = mz = 0;
  const moving = mx !== 0 || mz !== 0;
  const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  // Außer Puste: erst Shift loslassen, dann darf wieder gesprintet werden
  if (state.stamina <= 0) player.exhausted = true;
  else if (!shift && state.stamina > 20) player.exhausted = false;
  const wantsSprint = shift && moving && !player.exhausted;
  if (wantsSprint) {
    state.stamina = Math.max(0, state.stamina - dt * 26);
  } else {
    state.stamina = Math.min(100, state.stamina + dt * 18);
  }
  el.staminaFill.style.width = `${Math.round(state.stamina)}%`;

  const targetFov = wantsSprint ? 79 : 72;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
    camera.updateProjectionMatrix();
  }

  const speed = (wantsSprint ? 9.2 : 5.6) * upgradeValue('shoes');
  if (moving) {
    const len = Math.hypot(mx, mz) || 1;
    mx /= len;
    mz /= len;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    const dx = (fwdX * mz + rightX * mx) * speed * dt;
    const dz = (fwdZ * mz + rightZ * mx) * speed * dt;

    moveAround(activeWorld.colliders, player.pos, dx, dz, player.radius, player.pos.y - player.eyeHeight);
    const b = activeWorld.playerBounds;
    player.pos.x = Math.max(b.minX, Math.min(b.maxX, player.pos.x));
    player.pos.z = Math.max(b.minZ, Math.min(b.maxZ, player.pos.z));
  }

  const surf = state.phase === 'beach' ? beachWorld.getSurface(player.pos.x, player.pos.z) : { y: FY, surface: 'concrete' };
  const feet = player.pos.y - player.eyeHeight;
  const floorY = floorAt(activeWorld.colliders, player.pos.x, player.pos.z, player.radius, feet, surf.y) + player.eyeHeight;

  const before = player.pos.y;
  player.pos.y += player.velY * dt - 10.5 * dt * dt;
  player.velY -= 21 * dt;
  // Auf dem Boden: kleine Stufen hinauf und hinunter, ohne abzuheben
  if (player.pos.y <= floorY || (player.onGround && before - floorY < STEP)) {
    if (Math.abs(floorY - before) > 0.1 && player.onGround) player.stepLag += before - floorY;
    else if (floorY - player.pos.y > 0.1) player.stepLag += player.pos.y - floorY;
    player.pos.y = floorY;
    player.velY = 0;
    player.onGround = true;
  } else player.onGround = false;
  player.stepLag *= Math.exp(-dt * 14);
  updateFireTouch(dt);

  if (moving && player.onGround) {
    player.bobPhase += dt * (wantsSprint ? 13 : 8.5);
    audio.playStep(surf.surface, wantsSprint);
  }
  const bobY = moving && player.onGround ? Math.sin(player.bobPhase) * 0.045 : 0;

  camera.position.set(player.pos.x, player.pos.y + player.stepLag + bobY, player.pos.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  if (handModel) {
    if (handSwing > 0) handSwing = Math.max(0, handSwing - dt * 3.8);
    handAnchor.position.y = Math.sin(player.bobPhase) * (moving ? 0.014 : 0) - Math.sin(handSwing * Math.PI) * 0.14;
    handAnchor.rotation.x = -Math.sin(handSwing * Math.PI) * 0.45;
  }
}

// ------------------------------------------------------------
// Speichern & Laden (localStorage)
// ------------------------------------------------------------

function saveGame() {
  if (devMode.isRestoring()) return;
  try {
    const payload = {
      state: { ...state, pos: { x: player.pos.x, z: player.pos.z, yaw: player.yaw, pitch: player.pitch } },
      machines: Array.from(machines.values()).map((m) => ({
        id: m.id,
        gx: m.gx,
        gz: m.gz,
        rot: m.rot,
      })),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch (err) {
    // Ignorieren, falls Speicher blockiert
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.state) return false;

    state = Object.assign(createInitialState(), data.state);
    state.upgrades = Object.assign(createInitialState().upgrades, data.state.upgrades || {});
    state.flags = Object.assign(createInitialState().flags, data.state.flags || {});
    state.stats = Object.assign(createInitialState().stats, data.state.stats || {});
    state.borehole = Object.assign(createInitialState().borehole, data.state.borehole || {});

    if (state.flags.foundStarter) beachWorld.starterPickup.visible = false;
    if (state.flags.factoryUnlocked) {
      Object.assign(state.flags, { foundStarter: true, soldStarter: true, hasDetector: true });
      state.stats.beachFinds = Math.max(3, state.stats.beachFinds);
      beachWorld.starterPickup.visible = false;
    }
    for (const o of state.orders) o.claimed = false;

    for (const m of data.machines || []) {
      if (ITEMS[m.id] && ITEMS[m.id].placeable) {
        placeMachineAt(m.id, m.gx, m.gz, m.rot, true);
      }
    }
    for (let i = 0; i < (state.stats.dronesCount || 0); i++) {
      spawnDroneEntity(i);
    }
    return true;
  } catch (err) {
    return false;
  }
}

function resetGame() {
  localStorage.removeItem(SAVE_KEY);
  devMode.clearBackup();
  location.reload();
}

// ------------------------------------------------------------
// Eingaben & Events
// ------------------------------------------------------------

function requestLock() {
  try {
    if (el.canvas && el.canvas.requestPointerLock) {
      el.canvas.requestPointerLock();
    }
  } catch (err) {
    // Fallback per Maus-Ziehen bleibt aktiv
  }
}

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === el.canvas;
});

window.addEventListener('mousemove', (e) => {
  if (activeModal !== null) return;
  if (pointerLocked) {
    player.yaw -= e.movementX * 0.0022 * mouseSpeed;
    player.pitch = Math.max(-1.42, Math.min(1.42, player.pitch - e.movementY * 0.0022 * mouseSpeed));
  } else if (mouseDragging) {
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    player.yaw -= dx * 0.004 * mouseSpeed;
    player.pitch = Math.max(-1.42, Math.min(1.42, player.pitch - dy * 0.004 * mouseSpeed));
  }
});

el.canvas.addEventListener('mousedown', (e) => {
  if (activeModal !== null || digging) return;
  audio.unlock();

  if (e.button === 0) {
    if (!pointerLocked) {
      requestLock();
      mouseDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }

    const slot = getSelectedSlot();
    if (state.flags.factoryUnlocked && state.phase === 'factory' && slot && ITEMS[slot.id] && ITEMS[slot.id].placeable) {
      if (ghostPos.valid) {
        placeMachineAt(slot.id, ghostPos.gx, ghostPos.gz, ghostRot, false);
      } else {
        audio.playError();
        showToast('Hier nicht platzierbar! (Bohranlagen müssen nah an den Schacht)', 'bad');
      }
    } else if (state.phase === 'beach' && currentPrompt && slot && (slot.id === 'detector_basic' || slot.id === 'detector_pro')) {
      currentPrompt.action();
    }
  } else if (e.button === 2 && state.phase === 'factory') {
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const hit = raycaster.ray.intersectPlane(groundPlane, rayHit);
    if (hit && hit.distanceTo(player.pos) <= 10) {
      const g = WORLD_CONFIG.gridSize;
      const gx = Math.round(hit.x / g) * g;
      const gz = Math.round(hit.z / g) * g;
      removeMachineAt(gx, gz);
    }
  }
});

window.addEventListener('mouseup', () => {
  mouseDragging = false;
});
el.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('wheel', (e) => {
  if (activeModal !== null || digging) return;
  selectHotbarSlot(state.selectedSlot + (e.deltaY > 0 ? 1 : -1));
});

window.addEventListener('keydown', (e) => {
  // Beim Tippen in Chat- und Namensfeldern keine Spielsteuerung
  if (e.target instanceof HTMLInputElement && e.target.type === 'text') return;
  if (e.code === 'Enter' && activeModal === null) {
    e.preventDefault();
    friends.startTyping();
    return;
  }
  if (e.code === 'KeyF' && !e.repeat) {
    if (activeModal === 'friends') closeAllModals();
    else if (activeModal === null) openModal('friends');
    return;
  }
  keys.add(e.code);

  if (e.code === 'Escape' && activeModal !== null && activeModal !== 'start') {
    closeAllModals();
    return;
  }
  if (e.code === 'Tab' || e.code === 'KeyI') {
    e.preventDefault();
    if (activeModal === 'inv') closeAllModals();
    else if (activeModal === null) openModal('inv');
    return;
  }
  if (e.code === 'KeyM') {
    e.preventDefault();
    if (activeModal === 'menu') closeAllModals();
    else if (activeModal === null) openModal('menu');
    return;
  }
  if (activeModal !== null) return;

  if (e.code === 'Space' && player.onGround && !digging) {
    player.velY = 8;
    player.onGround = false;
    audio.playJump();
  }
  if (e.code === 'KeyE' && !e.repeat && !digging && currentPrompt) {
    currentPrompt.action();
  }
  if (e.code === 'KeyR') {
    ghostRot = (ghostRot + 1) % 4;
    audio.playRotate();
  }
  if (e.code === 'KeyN') toggleSound();
  if (e.code === 'KeyG') toggleBloom();
  if (e.code.startsWith('Digit') && !digging) {
    const n = Number(e.code.replace('Digit', ''));
    selectHotbarSlot(n === 0 ? 9 : n - 1);
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

el.btnStartPlay.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  closeAllModals(false);
});
el.btnStartReset.addEventListener('click', resetGame);
el.invClose.addEventListener('click', () => closeAllModals());
el.menuClose.addEventListener('click', () => closeAllModals());
el.shopClose.addEventListener('click', () => closeAllModals());
el.benchClose.addEventListener('click', () => closeAllModals());
el.tabMap.addEventListener('click', () => {
  audio.playClick();
  setMenuTab('map');
});
el.tabQuests.addEventListener('click', () => {
  audio.playClick();
  setMenuTab('quests');
});

document.getElementById('tab-controls').addEventListener('click', () => {
  audio.playClick();
  setMenuTab('controls');
});
document.getElementById('set-sound').addEventListener('click', toggleSound);
document.getElementById('set-bloom').addEventListener('click', toggleBloom);
const sensInput = document.getElementById('set-sens');
sensInput.value = mouseSpeed;
sensInput.addEventListener('input', () => {
  mouseSpeed = Number(sensInput.value);
  try {
    localStorage.setItem('scrapsort_mouse', mouseSpeed);
  } catch (err) {
    // Speicher blockiert
  }
});

document.getElementById('office-close').addEventListener('click', () => closeAllModals());
document.getElementById('office-refresh').addEventListener('click', () => {
  if (!pay(15)) return;
  state.applicants = [];
  renderOfficeModal();
  saveGame();
});

el.btnCraftDrone.addEventListener('click', () => {
  if (!state.flags.bigHallUnlocked) return;
  for (const [id, need] of Object.entries(DRONE_RECIPE)) {
    if (countItem(id) < need) {
      audio.playError();
      return;
    }
  }
  for (const [id, need] of Object.entries(DRONE_RECIPE)) removeItem(id, need);
  spawnDroneEntity(drones.length);
  state.stats.dronesCount = drones.length;
  state.flags.builtDrone = true;
  audio.playDroneBuilt();
  showToast('Eigene 3D-Lieferdrohne gestartet! Sie liefert fertige Aufträge automatisch aus.', 'ok');
  renderWorkbenchModal();
  updateStoryProgress();
  saveGame();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
});

// ------------------------------------------------------------
// Entwickler-Testcode (siehe dev.js)
// ------------------------------------------------------------

function unlockAllForTesting() {
  Object.assign(state.flags, {
    foundStarter: true,
    soldStarter: true,
    hasDetector: true,
    hasProDetector: true,
    factoryUnlocked: true,
    bigHallUnlocked: true,
    hasDrilledOnce: true,
    placedExtractor: true,
    placedConveyor: true,
    placedShipper: true,
    builtDrone: true,
    droneDelivered: true,
  });
  state.stats.beachFinds = Math.max(3, state.stats.beachFinds);
  state.stats.handSold = Math.max(5, state.stats.handSold);
  state.stats.autoShipped = Math.max(10, state.stats.autoShipped);
  Object.assign(state.flags, { hiredOnce: true, emptiedChest: true });
  for (const key of Object.keys(UPGRADES)) state.upgrades[key] = UPGRADES[key].levels.length - 1;
  state.borehole.drillTier = 2;
  beachWorld.starterPickup.visible = false;
  fillApplicants();
  while (state.helpers.length < 3) {
    const a = createApplicant();
    state.helpers.push({ ...a, level: 2, zone: ['near', 'west', 'wreck'][state.helpers.length], paused: false });
  }
  helperCrew.sync(state.helpers);

  addItem('detector_pro', 1);
  for (const id of ['drill_rig', 'extractor', 'magnet_sorter', 'optical_sorter', 'shipper']) addItem(id, 5);
  addItem('conveyor', 40);
  for (const [id, need] of Object.entries(DRONE_RECIPE)) addItem(id, need * 2);
  addMoney(100000);

  if (digging) stopDig();
  updateCarryHud();
  teleport(WH.x - 2, WH.z - 7, Math.PI);
  updatePlace(true);
}

const devMode = setupDevMode({ saveKey: SAVE_KEY, unlockAll: unlockAllForTesting, saveGame, showToast });
const friends = setupFriends({
  scene: world,
  getLocalPos: () => ({
    x: player.pos.x,
    y: beachWorld.getHeight(player.pos.x, player.pos.z),
    z: player.pos.z,
    yaw: player.yaw,
    dig: !!digging,
  }),
  onCommand: (text) => devMode.tryCode(text),
  openPanel: () => openModal('friends'),
  openChat: () => {
    keys.clear();
    activeModal = 'chat';
  },
  closeChat: () => {
    if (activeModal === 'chat') activeModal = null;
  },
});
document.getElementById('friends-close').addEventListener('click', () => closeAllModals());
document.getElementById('btn-friends').addEventListener('click', () => openModal('friends'));
document.getElementById('btn-start-friends').addEventListener('click', () => openModal('friends'));

// ------------------------------------------------------------
// Initialisierung & Haupt-Game-Loop
// ------------------------------------------------------------

initBuriedSpots();
const hasSave = loadGame();
el.btnStartReset.style.display = hasSave ? 'inline-block' : 'none';
el.btnStartPlay.textContent = hasSave ? 'Weiterspielen' : 'Abenteuer am Strand starten';

activeWorld.scene.add(camera);
if (state.pos) {
  teleport(state.pos.x, state.pos.z, state.pos.yaw);
  player.pitch = state.pos.pitch ?? -0.08;
}
else teleport(beachWorld.spawn.x, beachWorld.spawn.z, beachWorld.spawn.yaw);
updatePlace(true);
factoryWorld.updateDrillDisplay(state.borehole);
syncStuck();
helperCrew.sync(state.helpers);
updateCarryHud();
el.moneyVal.textContent = `${state.money.toLocaleString('de-DE')} €`;
refreshHotbarUI();
updateHandViewModel();
updateStoryProgress(true);
openModal('start');

function markerTarget() {
  const targets = {
    starter: beachWorld.starterPos,
    kiosk: beachWorld.kioskPos,
    office: office.deskPos,
    chest: office.chestPos,
    gate: factoryWorld.gatePos,
    terminal: factoryWorld.drillTerminalPos,
    crate: factoryWorld.shippingPos,
    shop: factoryWorld.shopCounterPos,
    bench: factoryWorld.workbenchPos,
  };
  return targets[STORY_STEPS[state.storyIndex].target] || null;
}

function updateMarker(elapsed) {
  const target = markerTarget();
  marker.visible = !!target;
  if (!target) return;
  if (marker.parent !== world) world.add(marker);
  const ground = beachWorld.getHeight(target.x, target.z);
  marker.position.set(target.x, ground + 3.9 + Math.sin(elapsed * 3) * 0.2, target.z);
  marker.rotation.y = elapsed * 1.6;
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  updatePlayer(dt);
  if (state.phase === 'beach') updateDig(dt);
  particles.update(dt);
  updateMarker(elapsed);

  for (let i = spawning.length - 1; i >= 0; i--) {
    const s = spawning[i];
    s.t = Math.min(1, s.t + dt * 2.6);
    s.mesh.scale.setScalar(Math.max(0.01, easeOutBack(s.t)));
    if (s.t >= 1) spawning.splice(i, 1);
  }

  updatePlace();
  beachWorld.update(dt, elapsed);
  updateClouds(dt);
  if (drillAnim > 0) drillAnim = Math.max(0, drillAnim - dt * 1.4);
  factoryWorld.update(dt, elapsed, state.flags.factoryUnlocked, state.flags.bigHallUnlocked, drillAnim);
  updateFactoryMachines(dt, elapsed);
  updateDrones(dt, elapsed);
  updateGhostPreview();
  if (activeModal !== 'start') {
    helperCrew.update(dt, elapsed, state.helpers);
    updateWages(dt);
  }

  for (let i = popEffects.length - 1; i >= 0; i--) {
    const p = popEffects[i];
    p.age += dt;
    // Fund steigt auf, dreht sich und verschwindet dann
    p.mesh.position.y = p.startY + Math.min(1, p.age * 1.6) * 0.8;
    p.mesh.rotation.y += dt * 4.5;
    const sc = p.age < 0.35 ? easeOutBack(p.age / 0.35) * 1.5 : p.age < 1.4 ? 1.5 : Math.max(0.01, 1.5 * (1 - (p.age - 1.4) / 0.4));
    p.mesh.scale.setScalar(sc);
    if (p.age >= 1.8) {
      p.sceneRef.remove(p.mesh);
      popEffects.splice(i, 1);
    }
  }

  updateInteractionPrompt(dt);
  friends.update(dt, elapsed);

  if (activeModal === 'menu' && activeMenuTab === 'map') {
    drawLiveMap();
  }

  autoSaveTimer += dt;
  if (autoSaveTimer >= 12) {
    autoSaveTimer = 0;
    if (activeModal !== 'start') saveGame();
  }

  if (composer && bloomEnabled) {
    composer.render();
  } else {
    renderer.render(activeWorld.scene, camera);
  }
}

animate();
