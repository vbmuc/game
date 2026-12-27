// ============================================================
// ScrapSort: Beach to Factory — Spiel-Daten, Items, Rezepte & Icons
// ============================================================

export const WORLD_CONFIG = {
  factoryBuyCost: 350,
  bigHallCost: 1800,
  detectorCost: 40,
  proDetectorCost: 140,
  deepDrillCost: 260,
  newBoreholeCost: 180,
  gridSize: 2.0,
  hotbarSize: 10,
  bagSize: 24,
};

// Alle Items (Strand-Funde, Rohstoffe, Drohnen-Teile, Werkzeuge, Maschinen)
export const ITEMS = {
  // --- Strand-Schätze (Story-Mode) ---
  shiny_relic: {
    id: 'shiny_relic',
    name: 'Glänzendes Messing-Relikt',
    shortName: 'Relikt',
    category: 'relic',
    value: 55,
    color: '#eab308',
    metalness: 0.92,
    roughness: 0.18,
    stackable: true,
    desc: 'Ein mysteriöses, schweres Metallteil aus dem Sand. Bring es zum Strand-Kiosk – es ist viel wert!',
  },
  old_coin: {
    id: 'old_coin',
    name: 'Alte Hafen-Münze',
    shortName: 'Münze',
    category: 'relic',
    value: 28,
    color: '#f59e0b',
    metalness: 0.9,
    roughness: 0.25,
    stackable: true,
    desc: 'Verwitterte Münze aus vergangener Zeit. Lässt sich am Strand-Kiosk verkaufen.',
  },
  brass_compass: {
    id: 'brass_compass',
    name: 'Messing-Kompass',
    shortName: 'Kompass',
    category: 'relic',
    value: 68,
    color: '#d4a13e',
    metalness: 0.88,
    roughness: 0.22,
    stackable: true,
    desc: 'Antiker Schiffskompass mit intakter Glaslinse. Sehr begehrt bei Sammlern.',
  },
  silver_watch: {
    id: 'silver_watch',
    name: 'Silber-Uhrwerk',
    shortName: 'Uhrwerk',
    category: 'relic',
    value: 95,
    color: '#d8dee9',
    metalness: 0.95,
    roughness: 0.16,
    stackable: true,
    desc: 'Feine Zahnräder aus echtem Silber. Bringt dir schnell Geld für die eigene Fabrik!',
  },
  gold_turbo: {
    id: 'gold_turbo',
    name: 'Vergoldetes Turbinenrad',
    shortName: 'Turbine',
    category: 'relic',
    value: 145,
    color: '#fbbf24',
    metalness: 0.96,
    roughness: 0.14,
    stackable: true,
    desc: 'Seltenes Bauteil eines alten Rettungsboots. Jackpot am Strand!',
  },

  // --- Standard-Schrott & Metalle (Fabrik / Bohrloch) ---
  eisen: {
    id: 'eisen',
    name: 'Eisenschrott',
    shortName: 'Eisen',
    category: 'scrap',
    value: 12,
    color: '#6e7681',
    metalness: 0.78,
    roughness: 0.55,
    stackable: true,
    desc: 'Robustes Industrieeisen. Wird vom Magnetabscheider automatisch heraussortiert.',
  },
  alu: {
    id: 'alu',
    name: 'Aluminium-Profil',
    shortName: 'Alu',
    category: 'scrap',
    value: 18,
    color: '#cbd5e1',
    metalness: 0.86,
    roughness: 0.32,
    stackable: true,
    desc: 'Leichtes, gebürstetes Aluminium. Ideal zum Verkaufen oder für Aufträge.',
  },
  kupfer: {
    id: 'kupfer',
    name: 'Kupfer-Spule',
    shortName: 'Kupfer',
    category: 'scrap',
    value: 32,
    color: '#c86a3a',
    metalness: 0.9,
    roughness: 0.28,
    stackable: true,
    desc: 'Wertvolle gewickelte Kupferspule. Der Optische Sortierer erkennt sie sofort.',
  },
  messing: {
    id: 'messing',
    name: 'Messing-Ventil',
    shortName: 'Messing',
    category: 'scrap',
    value: 40,
    color: '#d4a13e',
    metalness: 0.88,
    roughness: 0.3,
    stackable: true,
    desc: 'Schweres Hydraulik-Ventil aus Messing. Hoher Schrottwert.',
  },

  // --- Tiefe / seltene Bohr-Schätze ---
  titan_gear: {
    id: 'titan_gear',
    name: 'Titan-Zahnrad',
    shortName: 'Titan',
    category: 'scrap',
    value: 78,
    color: '#94a3b8',
    metalness: 0.94,
    roughness: 0.22,
    stackable: true,
    desc: 'Präzisionszahnrad aus der Tiefenschicht. Extrem wertvoll!',
  },
  gold_cpu: {
    id: 'gold_cpu',
    name: 'Gold-Prozessor',
    shortName: 'CPU',
    category: 'part',
    value: 135,
    color: '#facc15',
    metalness: 0.92,
    roughness: 0.18,
    stackable: true,
    desc: 'Hochwertiger Chip mit vergoldeten Kontakten aus der tiefsten Erdschicht.',
  },
  ruby_lens: {
    id: 'ruby_lens',
    name: 'Laser-Rubinlinse',
    shortName: 'Linse',
    category: 'part',
    value: 175,
    color: '#f43f5e',
    metalness: 0.4,
    roughness: 0.08,
    stackable: true,
    desc: 'Seltene Optik aus alter Forschungstechnik. Spitzenpreis in der Versandstation.',
  },

  // --- Drohnen-Elektronik (Crafting an der Werkbank) ---
  platine: {
    id: 'platine',
    name: 'Steuer-Platine',
    shortName: 'Platine',
    category: 'part',
    value: 48,
    color: '#15803d',
    metalness: 0.55,
    roughness: 0.38,
    stackable: true,
    desc: 'Grüne Leiterplatte mit Mikrochips. Wird für den Bau einer Lieferdrohne benötigt.',
  },
  elektromotor: {
    id: 'elektromotor',
    name: 'Elektromotor',
    shortName: 'Motor',
    category: 'part',
    value: 56,
    color: '#3b82f6',
    metalness: 0.8,
    roughness: 0.34,
    stackable: true,
    desc: 'Kompakter Brushless-Motor. Du brauchst 2 Stück für eine Lieferdrohne.',
  },
  akkuzelle: {
    id: 'akkuzelle',
    name: 'Lithium-Akkuzelle',
    shortName: 'Akku',
    category: 'part',
    value: 62,
    color: '#06b6d4',
    metalness: 0.68,
    roughness: 0.3,
    stackable: true,
    desc: 'Intakter Hochleistungs-Akku. Versorgt deine Lieferdrohne mit Strom.',
  },
  alu_rahmen: {
    id: 'alu_rahmen',
    name: 'Alu-Drohnenrahmen',
    shortName: 'Rahmen',
    category: 'part',
    value: 44,
    color: '#e2e8f0',
    metalness: 0.9,
    roughness: 0.24,
    stackable: true,
    desc: 'Leichtbau-X-Rahmen. Bildet das Gerüst für deine eigene Lieferdrohne.',
  },

  // --- Werkzeuge ---
  detector_basic: {
    id: 'detector_basic',
    name: 'Metalldetektor Mk.I',
    shortName: 'Detektor',
    category: 'tool',
    value: 0,
    color: '#38bdf8',
    stackable: false,
    desc: 'Piept und schlägt aus, wenn vergrabener Schrott unter dem Sand liegt. Mit [E] / Klick ausgraben!',
  },
  detector_pro: {
    id: 'detector_pro',
    name: 'Profi-Detektor Mk.II',
    shortName: 'Pro-Detekt.',
    category: 'tool',
    value: 0,
    color: '#f59e0b',
    stackable: false,
    desc: 'Größere Reichweite und findet deutlich häufiger wertvolle Uhren, Turbinen & Platinen.',
  },

  // --- Fabrik-Maschinen (platzierbar auf dem Raster) ---
  drill_rig: {
    id: 'drill_rig',
    name: 'Schrott-Bohranlage',
    shortName: 'Bohrer',
    category: 'machine',
    value: 0,
    color: '#f59e0b',
    stackable: true,
    placeable: true,
    desc: 'Direkt am Rand des Bohrlochs platzieren: Bohrt tiefer durch die Erdschichten und legt neuen Schrott frei.',
  },
  extractor: {
    id: 'extractor',
    name: 'Greifarm-Extraktor',
    shortName: 'Greifarm',
    category: 'machine',
    value: 0,
    color: '#eab308',
    stackable: true,
    placeable: true,
    desc: 'Zieht ausgebohrte Teile automatisch aus dem Bohrloch und legt sie vorne auf ein Förderband.',
  },
  conveyor: {
    id: 'conveyor',
    name: 'Förderband',
    shortName: 'Band',
    category: 'machine',
    value: 0,
    color: '#475569',
    stackable: true,
    placeable: true,
    desc: 'Transportiert Schrottteile automatisch in Pfeilrichtung. Mit [R] vor dem Platzieren drehen.',
  },
  magnet_sorter: {
    id: 'magnet_sorter',
    name: 'Magnetabscheider',
    shortName: 'Magnet',
    category: 'machine',
    value: 0,
    color: '#ef4444',
    stackable: true,
    placeable: true,
    desc: 'Trennt Eisen automatisch zur Seite ab und lässt alle anderen Metalle geradeaus weiterlaufen.',
  },
  optical_sorter: {
    id: 'optical_sorter',
    name: 'Optischer Sortierer',
    shortName: 'Optik',
    category: 'machine',
    value: 0,
    color: '#38bdf8',
    stackable: true,
    placeable: true,
    desc: 'Erkennt per Laser Kupfer, Platinen & Edelteile und leitet sie sauber zur Seite ab.',
  },
  shipper: {
    id: 'shipper',
    name: 'Versandstation',
    shortName: 'Versand',
    category: 'machine',
    value: 0,
    color: '#22c55e',
    stackable: true,
    placeable: true,
    desc: 'Alles, was über das Förderband hier hineinläuft, wird sofort automatisch verkauft (+10 % Bonus).',
  },
};

// Wahrscheinlichkeits-Pool für Metalldetektor-Funde am Strand
export const BEACH_FINDS = [
  { id: 'old_coin', weight: 30, proWeight: 14 },
  { id: 'eisen', weight: 22, proWeight: 8 },
  { id: 'kupfer', weight: 20, proWeight: 18 },
  { id: 'brass_compass', weight: 14, proWeight: 20 },
  { id: 'platine', weight: 8, proWeight: 16 },
  { id: 'silver_watch', weight: 5, proWeight: 14 },
  { id: 'gold_turbo', weight: 1, proWeight: 10 },
];

// Endliche Erdschichten im Fabrik-Bohrloch (kein unendlicher Haufen mehr!)
export const BOREHOLE_LAYERS = [
  {
    index: 0,
    name: 'Oberboden-Schutt',
    depthFrom: 0,
    depthTo: 12,
    reserve: 36,
    color: '#8c6d4f',
    minDrillTier: 1,
    loot: [
      { id: 'eisen', weight: 36 },
      { id: 'alu', weight: 26 },
      { id: 'kupfer', weight: 22 },
      { id: 'messing', weight: 10 },
      { id: 'alu_rahmen', weight: 6 },
    ],
  },
  {
    index: 1,
    name: 'Alte Werkstattschicht',
    depthFrom: 12,
    depthTo: 28,
    reserve: 45,
    color: '#5f564b',
    minDrillTier: 1,
    loot: [
      { id: 'eisen', weight: 20 },
      { id: 'kupfer', weight: 26 },
      { id: 'messing', weight: 18 },
      { id: 'platine', weight: 16 },
      { id: 'elektromotor', weight: 12 },
      { id: 'alu_rahmen', weight: 8 },
    ],
  },
  {
    index: 2,
    name: 'Industrie-Tiefenschicht',
    depthFrom: 28,
    depthTo: 50,
    reserve: 52,
    color: '#3f454f',
    minDrillTier: 2,
    loot: [
      { id: 'kupfer', weight: 16 },
      { id: 'messing', weight: 16 },
      { id: 'platine', weight: 20 },
      { id: 'elektromotor', weight: 18 },
      { id: 'akkuzelle', weight: 16 },
      { id: 'titan_gear', weight: 14 },
    ],
  },
  {
    index: 3,
    name: 'Kernschicht-Depot',
    depthFrom: 50,
    depthTo: 80,
    reserve: 60,
    color: '#2d2638',
    minDrillTier: 2,
    loot: [
      { id: 'platine', weight: 18 },
      { id: 'akkuzelle', weight: 18 },
      { id: 'titan_gear', weight: 24 },
      { id: 'gold_cpu', weight: 24 },
      { id: 'ruby_lens', weight: 16 },
    ],
  },
];

// Rezept für eine Lieferdrohne an der Werkbank
export const DRONE_RECIPE = {
  alu_rahmen: 1,
  platine: 1,
  elektromotor: 2,
  akkuzelle: 1,
};

// Shop-Angebote (getrennt für Strand-Kiosk & Fabrik-Shop)
export const SHOP_CATALOG = {
  beach: [
    {
      id: 'buy_detector_basic',
      itemId: 'detector_basic',
      name: 'Metalldetektor Mk.I',
      price: WORLD_CONFIG.detectorCost,
      type: 'tool',
      once: true,
      desc: 'Dein erster Detektor! Piept über vergrabenem Metall im Sand.',
    },
    {
      id: 'buy_detector_pro',
      itemId: 'detector_pro',
      name: 'Profi-Detektor Mk.II',
      price: WORLD_CONFIG.proDetectorCost,
      type: 'tool',
      once: true,
      requiresFlag: 'hasDetector',
      desc: 'Erhöht Scan-Radius und Chance auf Silber-Uhrwerke, Platinen & Turbinen.',
    },
    {
      id: 'buy_factory_license',
      itemId: null,
      name: 'Eigene Fabrikhalle kaufen',
      price: WORLD_CONFIG.factoryBuyCost,
      type: 'unlock_factory',
      once: true,
      requiresFlag: 'hasDetector',
      desc: 'Schaltet den Umzug in deine erste Werkstatt mit Bohrloch, Greifarmen, Förderbändern & Drohnen frei!',
    },
  ],
  factory: [
    {
      id: 'buy_conveyor',
      itemId: 'conveyor',
      name: 'Förderband',
      price: 35,
      type: 'machine',
      desc: 'Transportiert Teile flüssig durch deine Halle. Mit [R] drehbar.',
    },
    {
      id: 'buy_extractor',
      itemId: 'extractor',
      name: 'Greifarm-Extraktor',
      price: 120,
      type: 'machine',
      desc: 'Zieht ausgebohrte Schrottteile automatisch aus dem Erdloch nach vorne.',
    },
    {
      id: 'buy_drill_rig',
      itemId: 'drill_rig',
      name: 'Schrott-Bohranlage',
      price: 165,
      type: 'machine',
      desc: 'Zusätzlicher Bohrer für das Erdloch: beschleunigt das Bohren & Freilegen.',
    },
    {
      id: 'buy_magnet',
      itemId: 'magnet_sorter',
      name: 'Magnetabscheider',
      price: 110,
      type: 'machine',
      desc: 'Sortiert Eisenteile automatisch seitlich vom Band.',
    },
    {
      id: 'buy_optical',
      itemId: 'optical_sorter',
      name: 'Optischer Sortierer',
      price: 195,
      type: 'machine',
      desc: 'Sortiert Kupfer, Platinen & Edelteile per Laserstrahl aus.',
    },
    {
      id: 'buy_shipper',
      itemId: 'shipper',
      name: 'Versandstation',
      price: 140,
      type: 'machine',
      desc: 'Verkauft ankommende Teile automatisch mit +10 % Bonus.',
    },
    {
      id: 'buy_deep_drill',
      itemId: null,
      name: 'Tiefen-Bohrkopf (Tier 2)',
      price: WORLD_CONFIG.deepDrillCost,
      type: 'upgrade_drill',
      once: true,
      desc: 'Durchbricht harten Fels bis 80 m Tiefe für Titan-Zahnräder, Gold-CPUs & Rubinlinsen!',
    },
    {
      id: 'buy_new_borehole',
      itemId: null,
      name: 'Neues Bohrloch erschließen',
      price: WORLD_CONFIG.newBoreholeCost,
      type: 'reset_borehole',
      once: false,
      desc: 'Setzt die erschöpften Erdschichten an einer frischen Stelle zurück (alle Vorräte wieder voll).',
    },
    {
      id: 'buy_big_hall',
      itemId: null,
      name: 'Große Fabrikhalle öffnen',
      price: WORLD_CONFIG.bigHallCost,
      type: 'unlock_big_hall',
      once: true,
      desc: 'Öffnet das große Rolltor zur Haupthalle mit viel Platz für Förderstraßen & Drohnen-Landeplatz.',
    },
  ],
};

// Kundenaufträge (können per Hand oder automatisch durch Drohnen geliefert werden)
export const INITIAL_ORDERS = [
  { id: 'ord_1', title: 'Kupfer-Lieferung', req: { kupfer: 3 }, reward: 140, droneBonus: 45, done: false },
  { id: 'ord_2', title: 'Werkstatt-Eisenpaket', req: { eisen: 4, alu: 2 }, reward: 130, droneBonus: 40, done: false },
  { id: 'ord_3', title: 'Elektronik-Notfall', req: { platine: 2, elektromotor: 1 }, reward: 240, droneBonus: 75, done: false },
  { id: 'ord_4', title: 'Messing-Spezialauftrag', req: { messing: 3, kupfer: 2 }, reward: 260, droneBonus: 80, done: false },
  { id: 'ord_5', title: 'Tiefenschicht-Export', req: { titan_gear: 2, gold_cpu: 1 }, reward: 490, droneBonus: 140, done: false },
];

// Geführte Story-Hinweise oben auf dem Bildschirm
export const STORY_STEPS = [
  {
    id: 'find_starter',
    title: 'Kapitel 1 · Am Meer',
    text: 'Etwas Goldenes glitzert im Sand vor dir! Geh hin und hebe es mit [E] auf.',
  },
  {
    id: 'sell_starter',
    title: 'Kapitel 1 · Der erste Fund',
    text: 'Das sieht richtig wertvoll aus! Bring es zum Strand-Kiosk und drücke [E], um es zu verkaufen.',
  },
  {
    id: 'buy_detector',
    title: 'Kapitel 1 · Die Idee',
    text: 'Du willst mehr finden! Kaufe im Strand-Kiosk einen Metalldetektor (40 €).',
  },
  {
    id: 'beach_hunt',
    title: 'Kapitel 2 · Schatzsuche',
    text: 'Wähle den Detektor in der Hotbar [1–0] und laufe über den Strand. Piept es schnell? Drücke [E] zum Graben!',
  },
  {
    id: 'buy_factory',
    title: 'Kapitel 2 · Großer Traum',
    text: 'Sammle genug Schätze für deine eigene Fabrikhalle (350 €) und kaufe sie am Strand-Kiosk!',
  },
  {
    id: 'factory_drill',
    title: 'Kapitel 3 · Die Fabrik',
    text: 'Geh zum Bohrloch in der Halle! Drücke [E] am Bohrer-Terminal, um tiefer zu bohren und Schrott freizulegen.',
  },
  {
    id: 'factory_automate',
    title: 'Kapitel 4 · Automatisierung',
    text: 'Kaufe im Shop draußen einen Greifarm-Extraktor & ein Förderband, um Schrott direkt aus dem Loch zu ziehen.',
  },
  {
    id: 'factory_drone',
    title: 'Kapitel 5 · Eigene Drohne',
    text: 'Sammle Rahmen, Platine, 2× Motor & Akku und baue an der Werkbank deine erste Lieferdrohne!',
  },
  {
    id: 'factory_big_hall',
    title: 'Kapitel 6 · Expansion',
    text: 'Schalte die Große Fabrikhalle (1.800 €) frei oder dringe mit dem Tiefen-Bohrkopf bis 80 m vor!',
  },
];

// Hilfsfunktion: gewichteter Zufallseintrag
export function pickWeighted(list, weightKey = 'weight') {
  const total = list.reduce((sum, entry) => sum + (entry[weightKey] || 0), 0);
  let r = Math.random() * total;
  for (const entry of list) {
    r -= entry[weightKey] || 0;
    if (r <= 0) return entry;
  }
  return list[list.length - 1];
}

// Start-Spielzustand erzeugen
export function createInitialState() {
  return {
    phase: 'beach', // 'beach' | 'factory'
    money: 0,
    stamina: 100,
    hotbar: new Array(WORLD_CONFIG.hotbarSize).fill(null),
    bag: new Array(WORLD_CONFIG.bagSize).fill(null),
    selectedSlot: 0,
    flags: {
      foundStarter: false,
      soldStarter: false,
      hasDetector: false,
      hasProDetector: false,
      factoryUnlocked: false,
      bigHallUnlocked: false,
      hasDrilledOnce: false,
      placedExtractor: false,
      placedConveyor: false,
      builtDrone: false,
    },
    stats: {
      beachFinds: 0,
      scrapCollected: 0,
      scrapSold: 0,
      totalEarned: 0,
      dronesCount: 0,
    },
    borehole: {
      depth: 0,          // aktuelle Bohrtiefe in Metern
      layerIndex: 0,     // 0..3
      drillTier: 1,      // 1 oder 2 (Tiefen-Bohrkopf)
      exposedScrap: 6,   // wie viele Teile gerade lose im Loch liegen
      layerRemaining: BOREHOLE_LAYERS.map((l) => l.reserve),
    },
    orders: INITIAL_ORDERS.map((o) => ({ ...o, req: { ...o.req } })),
    storyIndex: 0,
    detectorStrength: 0,
  };
}

// Scharfe, detailreiche SVG-Icons für Hotbar, Inventar & Shop
export function getItemIcon(id) {
  const icons = {
    shiny_relic: `<svg viewBox="0 0 64 64"><defs><radialGradient id="rg1" cx="40%" cy="35%"><stop offset="0%" stop-color="#fef08a"/><stop offset="65%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/></radialGradient></defs><circle cx="32" cy="32" r="22" fill="url(#rg1)" stroke="#fde047" stroke-width="2"/><polygon points="32,12 37,25 51,26 40,35 43,49 32,41 21,49 24,35 13,26 27,25" fill="#fef9c3" opacity="0.9"/><circle cx="32" cy="32" r="6" fill="#0ea5e9"/></svg>`,
    old_coin: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#d97706" stroke="#fde68a" stroke-width="4"/><circle cx="32" cy="32" r="15" fill="none" stroke="#92400e" stroke-width="2" stroke-dasharray="4 3"/><text x="32" y="39" text-anchor="middle" font-size="18" font-weight="bold" fill="#fef3c7">$</text></svg>`,
    brass_compass: `<svg viewBox="0 0 64 64"><circle cx="32" cy="34" r="20" fill="#ca8a04" stroke="#fde047" stroke-width="3"/><rect x="27" y="8" width="10" height="8" rx="3" fill="#eab308"/><circle cx="32" cy="34" r="15" fill="#0f172a"/><polygon points="32,20 37,34 32,48 27,34" fill="#ef4444"/><polygon points="32,34 37,34 32,48 27,34" fill="#e2e8f0"/><circle cx="32" cy="34" r="3" fill="#f8fafc"/></svg>`,
    silver_watch: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="21" fill="#94a3b8" stroke="#f1f5f9" stroke-width="3"/><circle cx="32" cy="32" r="16" fill="#1e293b"/><circle cx="26" cy="30" r="7" fill="none" stroke="#e2e8f0" stroke-width="3" stroke-dasharray="3 2"/><circle cx="38" cy="36" r="6" fill="none" stroke="#facc15" stroke-width="2.5" stroke-dasharray="3 2"/><line x1="32" y1="32" x2="32" y2="20" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/><line x1="32" y1="32" x2="41" y2="32" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/></svg>`,
    gold_turbo: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="23" fill="#a16207" stroke="#fde047" stroke-width="3"/><path d="M32 10 L40 28 L54 32 L36 40 L32 54 L24 36 L10 32 L28 24 Z" fill="#facc15"/><circle cx="32" cy="32" r="8" fill="#451a03" stroke="#fef08a" stroke-width="2"/></svg>`,
    eisen: `<svg viewBox="0 0 64 64"><path d="M12 42 L20 20 L48 16 L54 38 L34 50 Z" fill="#64748b" stroke="#94a3b8" stroke-width="2.5"/><path d="M22 25 L43 22 L47 34 L28 43 Z" fill="#475569"/><rect x="14" y="34" width="12" height="5" rx="2" fill="#9a3412" opacity="0.7"/></svg>`,
    alu: `<svg viewBox="0 0 64 64"><polygon points="10,44 36,12 54,20 28,52" fill="#cbd5e1" stroke="#f8fafc" stroke-width="2"/><polygon points="28,52 54,20 54,28 28,56" fill="#64748b"/><line x1="18" y1="38" x2="41" y2="18" stroke="#ffffff" stroke-width="2" opacity="0.8"/></svg>`,
    kupfer: `<svg viewBox="0 0 64 64"><rect x="12" y="18" width="40" height="28" rx="6" fill="#b45309" stroke="#fb923c" stroke-width="2.5"/><line x1="20" y1="18" x2="20" y2="46" stroke="#fdba74" stroke-width="3"/><line x1="28" y1="18" x2="28" y2="46" stroke="#fdba74" stroke-width="3"/><line x1="36" y1="18" x2="36" y2="46" stroke="#fdba74" stroke-width="3"/><line x1="44" y1="18" x2="44" y2="46" stroke="#fdba74" stroke-width="3"/></svg>`,
    messing: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="19" fill="none" stroke="#eab308" stroke-width="8"/><rect x="12" y="28" width="40" height="8" rx="3" fill="#ca8a04"/><rect x="28" y="12" width="8" height="40" rx="3" fill="#ca8a04"/><circle cx="32" cy="32" r="7" fill="#fef08a"/></svg>`,
    titan_gear: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="17" fill="#64748b" stroke="#e2e8f0" stroke-width="6" stroke-dasharray="9 6"/><circle cx="32" cy="32" r="8" fill="#0f172a" stroke="#38bdf8" stroke-width="2.5"/></svg>`,
    gold_cpu: `<svg viewBox="0 0 64 64"><rect x="14" y="14" width="36" height="36" rx="5" fill="#1e293b" stroke="#facc15" stroke-width="3"/><rect x="23" y="23" width="18" height="18" rx="2" fill="#eab308"/><path d="M22 6v8M32 6v8M42 6v8M22 50v8M32 50v8M42 50v8M6 22h8M6 32h8M6 42h8M50 22h8M50 32h8M50 42h8" stroke="#fde047" stroke-width="3"/></svg>`,
    ruby_lens: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="20" fill="#9f1239" stroke="#fda4af" stroke-width="3"/><circle cx="32" cy="32" r="13" fill="#f43f5e"/><ellipse cx="26" cy="24" rx="5" ry="3" fill="#fff" opacity="0.8" transform="rotate(-30 26 24)"/></svg>`,
    platine: `<svg viewBox="0 0 64 64"><rect x="10" y="14" width="44" height="36" rx="4" fill="#15803d" stroke="#4ade80" stroke-width="2"/><rect x="20" y="24" width="14" height="14" fill="#0f172a"/><path d="M10 22h10M34 28h20M34 34h12v16" stroke="#fde047" stroke-width="2.5" fill="none"/><circle cx="46" cy="20" r="3" fill="#facc15"/></svg>`,
    elektromotor: `<svg viewBox="0 0 64 64"><rect x="10" y="20" width="36" height="24" rx="5" fill="#2563eb" stroke="#93c5fd" stroke-width="2.5"/><rect x="46" y="28" width="10" height="8" rx="2" fill="#cbd5e1"/><line x1="18" y1="22" x2="18" y2="42" stroke="#1e3a8a" stroke-width="3"/><line x1="26" y1="22" x2="26" y2="42" stroke="#1e3a8a" stroke-width="3"/><line x1="34" y1="22" x2="34" y2="42" stroke="#1e3a8a" stroke-width="3"/></svg>`,
    akkuzelle: `<svg viewBox="0 0 64 64"><rect x="18" y="12" width="28" height="44" rx="5" fill="#0891b2" stroke="#67e8f9" stroke-width="2.5"/><rect x="26" y="6" width="12" height="6" rx="2" fill="#e2e8f0"/><polygon points="35,19 24,35 32,35 29,48 40,31 32,31" fill="#fef08a"/></svg>`,
    alu_rahmen: `<svg viewBox="0 0 64 64"><line x1="12" y1="12" x2="52" y2="52" stroke="#e2e8f0" stroke-width="6" stroke-linecap="round"/><line x1="52" y1="12" x2="12" y2="52" stroke="#e2e8f0" stroke-width="6" stroke-linecap="round"/><circle cx="12" cy="12" r="6" fill="none" stroke="#38bdf8" stroke-width="3"/><circle cx="52" cy="12" r="6" fill="none" stroke="#38bdf8" stroke-width="3"/><circle cx="12" cy="52" r="6" fill="none" stroke="#38bdf8" stroke-width="3"/><circle cx="52" cy="52" r="6" fill="none" stroke="#38bdf8" stroke-width="3"/><rect x="24" y="24" width="16" height="16" rx="3" fill="#475569"/></svg>`,
    detector_basic: `<svg viewBox="0 0 64 64"><line x1="18" y1="12" x2="42" y2="46" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/><rect x="12" y="16" width="14" height="10" rx="2" fill="#0f172a" stroke="#38bdf8" stroke-width="2"/><ellipse cx="44" cy="50" rx="14" ry="6" fill="#334155" stroke="#38bdf8" stroke-width="3"/></svg>`,
    detector_pro: `<svg viewBox="0 0 64 64"><line x1="18" y1="12" x2="42" y2="46" stroke="#f59e0b" stroke-width="5" stroke-linecap="round"/><rect x="12" y="16" width="15" height="11" rx="2" fill="#0f172a" stroke="#facc15" stroke-width="2"/><ellipse cx="44" cy="50" rx="15" ry="7" fill="#1e293b" stroke="#facc15" stroke-width="3"/><path d="M31 40 Q44 31 57 40" fill="none" stroke="#22c55e" stroke-width="2.5"/></svg>`,
    drill_rig: `<svg viewBox="0 0 64 64"><rect x="18" y="8" width="28" height="18" rx="3" fill="#f59e0b" stroke="#fef08a" stroke-width="2"/><polygon points="24,26 40,26 32,58" fill="#cbd5e1" stroke="#475569" stroke-width="2"/><path d="M26 34h12M28 42h8M30 50h4" stroke="#0f172a" stroke-width="2.5"/></svg>`,
    extractor: `<svg viewBox="0 0 64 64"><rect x="12" y="42" width="22" height="14" rx="3" fill="#eab308"/><polyline points="23,42 23,20 46,20 46,32" fill="none" stroke="#facc15" stroke-width="6" stroke-linejoin="round"/><path d="M39 36 L46 31 L53 36" fill="none" stroke="#cbd5e1" stroke-width="4" stroke-linecap="round"/></svg>`,
    conveyor: `<svg viewBox="0 0 64 64"><rect x="6" y="24" width="52" height="16" rx="8" fill="#334155" stroke="#94a3b8" stroke-width="2.5"/><circle cx="16" cy="32" r="4" fill="#cbd5e1"/><circle cx="32" cy="32" r="4" fill="#cbd5e1"/><circle cx="48" cy="32" r="4" fill="#cbd5e1"/><polygon points="26,14 38,14 32,8" fill="#f59e0b" transform="rotate(90 32 14)"/></svg>`,
    magnet_sorter: `<svg viewBox="0 0 64 64"><path d="M16 14 V38 A16 16 0 0 0 48 38 V14" fill="none" stroke="#ef4444" stroke-width="10"/><rect x="11" y="10" width="10" height="8" fill="#e2e8f0"/><rect x="43" y="10" width="10" height="8" fill="#e2e8f0"/></svg>`,
    optical_sorter: `<svg viewBox="0 0 64 64"><rect x="12" y="16" width="40" height="32" rx="6" fill="#1e293b" stroke="#38bdf8" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#0ea5e9"/><line x1="8" y1="32" x2="56" y2="32" stroke="#67e8f9" stroke-width="2.5" stroke-dasharray="4 3"/></svg>`,
    shipper: `<svg viewBox="0 0 64 64"><rect x="10" y="18" width="44" height="34" rx="4" fill="#14532d" stroke="#22c55e" stroke-width="3"/><polygon points="32,24 44,36 37,36 37,46 27,46 27,36 20,36" fill="#4ade80"/></svg>`,
  };
  return icons[id] || icons.eisen;
}
