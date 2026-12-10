// Aetherfall 3D - Authoritative Multiplayer Server (Full GDD Edition)
// Setup: npm install | Run: npm start | Open: http://localhost:3000
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS) || 12;
const PUBLIC = path.join(__dirname, 'public');

const TILE = 16;
const COLS = 60;
const ROWS = 40;
const DT = 1 / 30;
const SOLID = new Set(['T', 'W', 'R']); // tree/pillar, water/lava, rock/wall
const DEFENSE_K = 60; // GDD Mitigation Formula: Mitigation = Defense / (Defense + K)

// ---------- 4 Classes & Selectable Weapon Paths / Specializations ----------
const CLASSES = {
  duelist: {
    name: 'Duelist', hp: 120, speed: 72, def: 14,
    paths: {
      daggers: {
        name: 'Twin Daggers',
        atk: { melee: true, range: 22, arc: 1.1, dmg: 10, cd: 0.32, status: 'bleed', backstab: 1.5, poise: 8 },
        s1Name: 'Quickstep', s1Cd: 3.5,
        s2Name: 'Rend', s2Cd: 5.5,
      },
      axe: {
        name: 'Battle Axe',
        atk: { melee: true, range: 26, arc: 1.4, dmg: 16, cd: 0.58, status: 'weaken', poise: 24 },
        s1Name: 'Quickstep', s1Cd: 4.0,
        s2Name: 'Armor Shatter', s2Cd: 6.5,
      },
      shortsword: {
        name: 'Short Sword',
        atk: { melee: true, range: 25, arc: 1.3, dmg: 12, cd: 0.42, poise: 12 },
        s1Name: 'Riposte Stance', s1Cd: 4.5,
        s2Name: 'Weapon Flourish', s2Cd: 5.5,
      },
      longsword: {
        name: 'Longsword',
        atk: { melee: true, range: 32, arc: 1.5, dmg: 14, cd: 0.50, poise: 16 },
        s1Name: 'Quickstep', s1Cd: 4.0,
        s2Name: "Executioner's Focus", s2Cd: 7.0,
      },
    },
  },
  mage: {
    name: 'Mage', hp: 85, speed: 66, def: 8,
    paths: {
      fire: {
        name: 'Pyromancer (Fire)',
        atk: { range: 205, speed: 215, dmg: 11, cd: 0.52, color: '#ff7a1a', kind: 'bolt', status: 'burn', poise: 10 },
        s1Name: 'Fire Burst', s1Cd: 5.5,
        s2Name: 'Meteorite', s2Cd: 8.5,
      },
      water: {
        name: 'Cryomancer (Water)',
        atk: { range: 205, speed: 210, dmg: 10, cd: 0.52, color: '#4fc3f7', kind: 'bolt', status: 'slow', poise: 10 },
        s1Name: 'Frost Nova', s1Cd: 6.0,
        s2Name: 'Glacial Lance', s2Cd: 7.5,
      },
      earth: {
        name: 'Geomancer (Earth)',
        atk: { range: 195, speed: 195, dmg: 13, cd: 0.60, color: '#a1887f', kind: 'bolt', poise: 22 },
        s1Name: 'Earthen Spike', s1Cd: 6.0,
        s2Name: 'Grasping Roots', s2Cd: 7.5,
      },
      wind: {
        name: 'Aeromancer (Wind)',
        atk: { range: 220, speed: 250, dmg: 9, cd: 0.40, color: '#a8ff78', kind: 'bolt', poise: 9 },
        s1Name: 'Gale Dash', s1Cd: 4.5,
        s2Name: 'Tempest Vortex', s2Cd: 7.0,
      },
      elementalist: {
        name: 'Elementalist',
        atk: { range: 205, speed: 220, dmg: 10, cd: 0.48, color: '#e056fd', kind: 'bolt', poise: 11 },
        s1Name: 'Fairy Volley', s1Cd: 5.5,
        s2Name: 'Prismatic Convergence', s2Cd: 8.0,
      },
      healer: {
        name: 'Healer',
        atk: { range: 200, speed: 215, dmg: 9, cd: 0.50, color: '#ffeaa7', kind: 'bolt', poise: 8 },
        s1Name: 'Healing Light', s1Cd: 5.0,
        s2Name: 'Sanctuary', s2Cd: 9.0,
      },
    },
  },
  ranger: {
    name: 'Ranger', hp: 95, speed: 74, def: 11,
    paths: {
      bow: {
        name: 'Longbow (Standard)',
        atk: { range: 245, speed: 300, dmg: 9, cd: 0.38, color: '#f5e6b0', kind: 'arrow', poise: 10 },
        s1Name: 'Volley', s1Cd: 5.0,
        s2Name: "Hunter's Mark", s2Cd: 6.5,
      },
      crossbow: {
        name: 'Heavy Crossbow (AP)',
        atk: { range: 255, speed: 330, dmg: 15, cd: 0.62, color: '#dfe6e9', kind: 'arrow', ap: 0.5, poise: 20 },
        s1Name: 'Piercing Bolt', s1Cd: 5.5,
        s2Name: 'Snare Trap', s2Cd: 7.0,
      },
      pistols: {
        name: 'Dual Pistols (Poison)',
        atk: { range: 175, speed: 290, dmg: 7, cd: 0.26, color: '#a29bfe', kind: 'arrow', status: 'poison', poise: 7 },
        s1Name: 'Venom Fan', s1Cd: 4.5,
        s2Name: 'Snare Trap', s2Cd: 6.5,
      },
      rifle: {
        name: 'Aether Rifle (Fire)',
        atk: { range: 290, speed: 380, dmg: 16, cd: 0.68, color: '#ff7675', kind: 'arrow', status: 'burn', poise: 18 },
        s1Name: 'Deadeye Shot', s1Cd: 6.0,
        s2Name: "Hunter's Mark", s2Cd: 6.5,
      },
      shotgun: {
        name: 'Scattergun',
        atk: { range: 120, speed: 270, dmg: 5, cd: 0.65, color: '#fab1a0', kind: 'arrow', pellets: 4, poise: 16 },
        s1Name: 'Blast Wave', s1Cd: 5.0,
        s2Name: 'Snare Trap', s2Cd: 6.5,
      },
    },
  },
  guardian: {
    name: 'Guardian', hp: 155, speed: 58, def: 28,
    paths: {
      shield: {
        name: 'Sword & Shield',
        atk: { melee: true, range: 24, arc: 1.5, dmg: 10, cd: 0.62, poise: 18 },
        s1Name: 'Shield Wall & Taunt', s1Cd: 6.5,
        s2Name: 'Ground Slam', s2Cd: 7.0,
      },
      hammer: {
        name: 'Great Hammer',
        atk: { melee: true, range: 26, arc: 1.6, dmg: 15, cd: 0.82, status: 'stun', poise: 34 },
        s1Name: 'Ground Slam', s1Cd: 6.5,
        s2Name: 'Chain Hook', s2Cd: 7.5,
      },
      greatsword: {
        name: 'Greatsword',
        atk: { melee: true, range: 30, arc: 1.7, dmg: 14, cd: 0.72, poise: 24 },
        s1Name: 'Chain Hook', s1Cd: 6.5,
        s2Name: 'Last Bastion', s2Cd: 10.0,
      },
    },
  },
};

// ---------- 5 Distinct Monster Families & Signature AI ----------
const ENEMIES = {
  // 1. Slimes (Multiplication + Abyssal Devour/Mimicry)
  slime_green: { name: 'Forest Slime',   family: 'slime',     hp: 26,  speed: 26, dmg: 6,  def: 4,  poise: 25,  range: 12,  aggro: 95,  cd: 1.2, xp: 8,   r: 5, splits: true },
  slime_blue:  { name: 'Frost Slime',    family: 'slime',     hp: 42,  speed: 28, dmg: 8,  def: 8,  poise: 35,  range: 13,  aggro: 105, cd: 1.2, xp: 14,  r: 5, splits: true, onHit: 'slow' },
  slime_red:   { name: 'Magma Slime',    family: 'slime',     hp: 95,  speed: 32, dmg: 15, def: 16, poise: 55,  range: 14,  aggro: 120, cd: 1.1, xp: 34,  r: 6, splits: true, onHit: 'burn' },
  slime_stone: { name: 'Stone Slime',    family: 'slime',     hp: 85,  speed: 22, dmg: 13, def: 32, poise: 80,  range: 14,  aggro: 110, cd: 1.4, xp: 28,  r: 6 },
  slime_dark:  { name: 'Abyssal Slime',  family: 'slime',     hp: 65,  speed: 34, dmg: 11, def: 12, poise: 45,  range: 14,  aggro: 125, cd: 1.1, xp: 22,  r: 6, mimic: true },

  // 2. Goblins (Flanking + Telegraphed 5% Combat Evolution into Orcs)
  goblin_scout:   { name: 'Goblin Scout',   family: 'goblin', hp: 32,  speed: 50, dmg: 8,  def: 6,  poise: 30,  range: 13,  aggro: 115, cd: 0.95, xp: 12, r: 5, flank: true, evolves: true },
  goblin_warrior: { name: 'Goblin Warrior', family: 'goblin', hp: 46,  speed: 44, dmg: 10, def: 12, poise: 45,  range: 14,  aggro: 115, cd: 1.05, xp: 16, r: 5, evolves: true },
  orc_berserker:  { name: 'Evolved Orc',    family: 'goblin', hp: 135, speed: 48, dmg: 18, def: 22, poise: 95,  range: 17,  aggro: 145, cd: 1.0,  xp: 55, r: 7 },
  goblin_chief:   { name: 'Goblin Chief',   family: 'goblin', hp: 380, speed: 42, dmg: 16, def: 20, poise: 160, range: 20,  aggro: 170, cd: 1.15, xp: 180, r: 10, boss: true },

  // 3. Undead (Physical Resistance + Soul Anchor Resurrection)
  skeleton:      { name: 'Skeleton Warrior', family: 'undead', hp: 48,  speed: 32, dmg: 10, def: 14, poise: 40,  range: 14,  aggro: 105, cd: 1.25, xp: 16, r: 5, physRes: 0.3 },
  zombie:        { name: 'Rotting Zombie',   family: 'undead', hp: 64,  speed: 24, dmg: 12, def: 10, poise: 55,  range: 13,  aggro: 100, cd: 1.4,  xp: 18, r: 5, physRes: 0.25, onHit: 'poison' },
  undead_knight: { name: 'Undead Knight',    family: 'undead', hp: 125, speed: 34, dmg: 16, def: 26, poise: 100, range: 17,  aggro: 135, cd: 1.15, xp: 48, r: 7, physRes: 0.35, soulAnchor: true },
  lich:          { name: 'Frost Lich',       family: 'undead', hp: 440, speed: 36, dmg: 18, def: 24, poise: 180, range: 125, aggro: 180, cd: 1.5,  xp: 240, r: 10, boss: true, ranged: true, keep: 65, onHit: 'freeze', soulAnchor: true },

  // 4. Elementals (Elemental Synergies when paired nearby)
  elem_fire:  { name: 'Inferno Spirit', family: 'elemental', hp: 58, speed: 38, dmg: 13, def: 12, poise: 50, range: 115, aggro: 135, cd: 1.6, xp: 24, r: 5, ranged: true, keep: 55, elem: 'fire',  onHit: 'burn' },
  elem_water: { name: 'Tidal Spirit',   family: 'elemental', hp: 58, speed: 36, dmg: 11, def: 14, poise: 50, range: 115, aggro: 135, cd: 1.6, xp: 24, r: 5, ranged: true, keep: 55, elem: 'water', onHit: 'slow' },
  elem_earth: { name: 'Terran Golem',   family: 'elemental', hp: 82, speed: 28, dmg: 15, def: 26, poise: 85, range: 16,  aggro: 125, cd: 1.4, xp: 28, r: 6, elem: 'earth', onHit: 'root' },
  elem_wind:  { name: 'Zephyr Spirit',  family: 'elemental', hp: 52, speed: 46, dmg: 11, def: 10, poise: 45, range: 120, aggro: 140, cd: 1.4, xp: 24, r: 5, ranged: true, keep: 65, elem: 'wind' },

  // 5. Dragons (Multi-Phase Bosses with Elemental Exposure Windows)
  dragon_verdant: { name: 'Verdant Wyrm',    family: 'dragon', hp: 580, speed: 40, dmg: 20, def: 28, poise: 220, range: 26, aggro: 190, cd: 1.2, xp: 340, r: 12, boss: true, elem: 'earth' },
  dragon_frost:   { name: 'Glacial Dragon',  family: 'dragon', hp: 720, speed: 42, dmg: 24, def: 34, poise: 260, range: 28, aggro: 200, cd: 1.15, xp: 450, r: 12, boss: true, elem: 'water', onHit: 'freeze' },
  dragon_inferno: { name: 'Inferno Dragon',  family: 'dragon', hp: 900, speed: 45, dmg: 28, def: 40, poise: 300, range: 30, aggro: 210, cd: 1.1, xp: 600, r: 13, boss: true, elem: 'fire',  onHit: 'burn' },
};

// ---------- 5 Connected Shattered Realm Regions ----------
const MAP_DEFS = {
  greenwood: {
    id: 'greenwood',
    name: 'Greenwood Frontier (Lv 1–10)',
    theme: 'forest',
    desc: 'Wayfarers\' Rest hub, multiplying Slimes & evolving Goblin Scouts.',
    camp: { x: 30 * TILE + 8, y: 20 * TILE + 8 },
    zones: [
      { type: 'slime_green',    tx: 12, ty: 12, n: 4 },
      { type: 'elem_wind',      tx: 22, ty: 8,  n: 2 },
      { type: 'goblin_scout',   tx: 44, ty: 30, n: 4 },
      { type: 'goblin_warrior', tx: 46, ty: 16, n: 2 },
      { type: 'goblin_chief',   tx: 50, ty: 8,  n: 1 },
    ],
  },
  hollowmere: {
    id: 'hollowmere',
    name: 'Hollowmere Gravefields (Lv 10–20)',
    theme: 'graveyard',
    desc: 'Cursed crypts with Soul-Anchored Undead Knights, Abyssal Slimes & Frost Lich.',
    camp: { x: 30 * TILE + 8, y: 32 * TILE + 8 },
    zones: [
      { type: 'skeleton',      tx: 14, ty: 26, n: 4 },
      { type: 'zombie',        tx: 14, ty: 12, n: 3 },
      { type: 'slime_dark',    tx: 46, ty: 26, n: 3 },
      { type: 'undead_knight', tx: 46, ty: 12, n: 2 },
      { type: 'lich',          tx: 30, ty: 7,  n: 1 },
    ],
  },
  prismfall: {
    id: 'prismfall',
    name: 'Prismfall Basin (Lv 20–30)',
    theme: 'prism',
    desc: 'Crystalline ruins where Elemental spirits trigger chain synergies & Verdant Wyrm.',
    camp: { x: 10 * TILE + 8, y: 20 * TILE + 8 },
    zones: [
      { type: 'elem_fire',      tx: 26, ty: 10, n: 3 },
      { type: 'elem_wind',      tx: 28, ty: 11, n: 2 },
      { type: 'elem_water',     tx: 26, ty: 30, n: 3 },
      { type: 'elem_earth',     tx: 28, ty: 29, n: 2 },
      { type: 'dragon_verdant', tx: 52, ty: 20, n: 1 },
    ],
  },
  ironfang: {
    id: 'ironfang',
    name: 'Ironfang Highlands (Lv 30–40)',
    theme: 'snow',
    desc: 'Glacial peaks guarded by Stone Slimes, Evolved Orcs & Glacial Dragon.',
    camp: { x: 30 * TILE + 8, y: 32 * TILE + 8 },
    zones: [
      { type: 'slime_blue',    tx: 14, ty: 26, n: 3 },
      { type: 'slime_stone',   tx: 14, ty: 12, n: 3 },
      { type: 'orc_berserker', tx: 46, ty: 24, n: 3 },
      { type: 'undead_knight', tx: 46, ty: 12, n: 2 },
      { type: 'dragon_frost',  tx: 30, ty: 7,  n: 1 },
    ],
  },
  ashencrown: {
    id: 'ashencrown',
    name: 'Ashen Crown (Lv 40–50)',
    theme: 'volcano',
    desc: 'Shattered volcanic core with Magma Slimes, Inferno Spirits & Inferno Dragon.',
    camp: { x: 10 * TILE + 8, y: 20 * TILE + 8 },
    zones: [
      { type: 'slime_red',      tx: 26, ty: 10, n: 4 },
      { type: 'elem_fire',      tx: 26, ty: 30, n: 4 },
      { type: 'orc_berserker',  tx: 42, ty: 12, n: 3 },
      { type: 'elem_earth',     tx: 44, ty: 28, n: 2 },
      { type: 'dragon_inferno', tx: 52, ty: 20, n: 1 },
    ],
  },
};

// ---------- World Generation ----------
function generateMapGrid(mapId) {
  const def = MAP_DEFS[mapId];
  const g = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) =>
      (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) ? 'T' : 'g'));
  const inside = (x, y) => x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1;
  const put = (x, y, t) => { if (inside(x, y)) g[y][x] = t; };

  const campTx = Math.floor(def.camp.x / TILE);
  const campTy = Math.floor(def.camp.y / TILE);

  const carveRoad = (tx, ty) => {
    const steps = Math.ceil(Math.hypot(tx - campTx, ty - campTy) * 2);
    for (let i = 0; i <= steps; i++) {
      const x = Math.round(campTx + (tx - campTx) * i / steps);
      const y = Math.round(campTy + (ty - campTy) * i / steps);
      for (let oy = -1; oy <= 0; oy++) for (let ox = -1; ox <= 0; ox++) {
        if (!inside(x + ox, y + oy)) continue;
        if (g[y + oy][x + ox] !== 'c') g[y + oy][x + ox] = 'p';
      }
    }
  };

  let seed = mapId.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 1337) >>> 0;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

  if (mapId === 'greenwood' || mapId === 'hollowmere') {
    for (let i = 0; i < 85; i++) {
      const cx = 2 + Math.floor(rand() * (COLS - 4));
      const cy = 2 + Math.floor(rand() * (ROWS - 4));
      for (let k = 0; k < 5; k++) put(cx + Math.floor(rand() * 3) - 1, cy + Math.floor(rand() * 3) - 1, 'T');
    }
    for (let i = 0; i < 30; i++) put(2 + Math.floor(rand() * (COLS - 4)), 2 + Math.floor(rand() * (ROWS - 4)), 'R');
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const dx = (x - 14) / 6, dy = (y - 31) / 4;
      if (dx * dx + dy * dy <= 1) put(x, y, 'W');
    }
  } else if (mapId === 'ashencrown' || mapId === 'prismfall') {
    for (let i = 0; i < 70; i++) put(2 + Math.floor(rand() * (COLS - 4)), 2 + Math.floor(rand() * (ROWS - 4)), 'R');
    for (let i = 0; i < 35; i++) put(2 + Math.floor(rand() * (COLS - 4)), 2 + Math.floor(rand() * (ROWS - 4)), 'T');
    for (let y = 1; y < ROWS - 1; y++) {
      const wave = Math.round(Math.sin(y * 0.25) * 2);
      for (let x = 18 + wave; x <= 21 + wave; x++) {
        if ((y >= 9 && y <= 12) || (y >= 28 && y <= 31)) put(x, y, 'p');
        else put(x, y, 'W');
      }
    }
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.hypot(x - 52, y - 20) <= 5.5) put(x, y, 'D');
    }
  } else if (mapId === 'ironfang') {
    for (let i = 0; i < 68; i++) {
      const cx = 2 + Math.floor(rand() * (COLS - 4));
      const cy = 2 + Math.floor(rand() * (ROWS - 4));
      put(cx, cy, 'T'); put(cx + 1, cy, 'T');
    }
    for (let x = 1; x < COLS - 1; x++) {
      if (Math.abs(x - 30) <= 2) put(x, 19, 'c');
      else { put(x, 19, 'W'); put(x, 20, 'W'); }
    }
    for (let y = 4; y <= 14; y++) for (let x = 22; x <= 38; x++) {
      if (y === 4 || y === 14 || x === 22 || x === 38) {
        if (!(y === 14 && Math.abs(x - 30) <= 2)) put(x, y, 'R');
      } else put(x, y, 'D');
    }
  }

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (Math.hypot(x - campTx, y - campTy) <= 3.2) put(x, y, 'c');
  }
  for (const z of def.zones) {
    for (let y = z.ty - 3; y <= z.ty + 3; y++) for (let x = z.tx - 3; x <= z.tx + 3; x++) {
      if (inside(x, y) && (g[y][x] === 'T' || g[y][x] === 'R') && Math.hypot(x - z.tx, y - z.ty) <= 2.6) g[y][x] = 'g';
    }
    carveRoad(z.tx, z.ty);
  }
  return g;
}

// ---------- Room Instances ----------
const rooms = new Map();
const partyScale = (room) => 1 + Math.max(0, room.players.size - 1) * 0.25;

function createRoom(mapId) {
  const def = MAP_DEFS[mapId];
  const room = {
    id: mapId,
    def,
    grid: generateMapGrid(mapId),
    players: new Map(),
    enemies: new Map(),
    projectiles: [],
    hazards: [],
    corpses: [],
    events: [],
    zoneState: def.zones.map(() => ({ timer: 0 })),
    nextEid: 1,
  };
  def.zones.forEach((z, zi) => {
    for (let i = 0; i < z.n; i++) spawnEnemy(room, zi);
  });
  rooms.set(mapId, room);
  return room;
}

for (const id of Object.keys(MAP_DEFS)) createRoom(id);

// ---------- Physics, Formulas & Helpers ----------
function solidAt(room, px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
  return SOLID.has(room.grid[ty][tx]);
}
function blocked(room, x, y, r) {
  return solidAt(room, x - r, y - r) || solidAt(room, x + r, y - r) ||
         solidAt(room, x - r, y + r) || solidAt(room, x + r, y + r);
}
function findSpot(room, tx, ty, r) {
  for (let i = 0; i < 40; i++) {
    const x = (tx + (Math.random() * 2 - 1) * r + 0.5) * TILE;
    const y = (ty + (Math.random() * 2 - 1) * r + 0.5) * TILE;
    if (!blocked(room, x, y, 5)) return { x, y };
  }
  return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v, d = 1) => Math.round(v * 10 ** d) / 10 ** d;
const needXp = (lvl) => 40 + lvl * 20;
const mult = (p) => 1 + (p.lvl - 1) * 0.05;

// GDD Defense Mitigation Formula: Mitigation = Defense / (Defense + K)
function mitigate(rawDmg, defense, ap = 0) {
  const effDef = Math.max(0, defense * (1 - ap));
  const mit = effDef / (effDef + DEFENSE_K);
  return Math.max(1, rawDmg * (1 - mit));
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}
function say(room, text, c = '#ddd') { room.events.push({ k: 'msg', t: text, c }); }

function moveBody(room, e, dx, dy, speed, dt, r) {
  const nx = e.x + dx * speed * dt;
  if (!blocked(room, nx, e.y, r)) e.x = nx;
  const ny = e.y + dy * speed * dt;
  if (!blocked(room, e.x, ny, r)) e.y = ny;
}

// ---------- All 8 Status Effects + Crowd-Control Diminishing Returns ----------
const CC_TYPES = new Set(['freeze', 'root', 'stun']);

function applyStatus(ent, type, dur) {
  if (!ent.statuses) ent.statuses = {};
  if (!ent.ccCount) ent.ccCount = 0;

  let finalDur = dur;
  if (CC_TYPES.has(type)) {
    const dr = Math.pow(0.5, ent.ccCount);
    if (dr < 0.2) return; // Immune after 3 consecutive CCs
    finalDur *= dr;
    ent.ccCount++;
    ent.ccReset = 8;
  }
  ent.statuses[type] = Math.max(ent.statuses[type] || 0, finalDur);
}

function tickStatuses(room, ent, dt, isPlayer) {
  if (!ent.statuses) return;
  if (ent.ccReset > 0) {
    ent.ccReset -= dt;
    if (ent.ccReset <= 0) ent.ccCount = 0;
  }
  for (const [k, rem] of Object.entries(ent.statuses)) {
    ent.statuses[k] = rem - dt;
    if (ent.statuses[k] <= 0) {
      delete ent.statuses[k];
      continue;
    }
    if (k === 'burn' || k === 'poison' || k === 'bleed') {
      const tickDmg = (k === 'burn' ? 3.5 : k === 'bleed' ? 3.0 : 2.5) * dt;
      if (isPlayer) {
        if (!ent.dead && ent.invul <= 0) {
          ent.hp = Math.max(0, ent.hp - tickDmg);
          if (ent.hp <= 0) downPlayer(room, ent);
        }
      } else {
        ent.hp -= tickDmg;
        if (ent.hp <= 0 && !ent.dead) killEnemy(room, ent, null);
      }
    }
  }
}

// ---------- Spawning ----------
function spawnEnemy(room, zi, overrideType = null, pos = null, isSplit = false) {
  const z = room.def.zones[zi];
  const type = overrideType || z.type;
  const def = ENEMIES[type];
  const s = pos || findSpot(room, z.tx, z.ty, 2.5);
  const scale = isSplit ? 0.45 : partyScale(room);
  const maxHp = Math.round(def.hp * scale);

  const e = {
    id: room.nextEid++,
    type,
    family: def.family,
    zone: zi,
    x: s.x,
    y: s.y,
    hx: s.x,
    hy: s.y,
    hp: maxHp,
    mh: maxHp,
    poise: def.poise,
    maxPoise: def.poise,
    cd: 0.5,
    hit: 0,
    wt: Math.random() * 2,
    wa: 0,
    wmove: false,
    specialCd: 5,
    face: 1,
    dead: false,
    hasSplit: isSplit,
    evolved: false,
    anchored: false,
    casting: null, // { kind, timer, max, x, y, r }
    phase: 1,
    exposed: 0,
    statuses: {},
    ccCount: 0,
    ccReset: 0,
    threat: new Map(),
  };
  room.enemies.set(e.id, e);
  return e;
}

function updateSpawns(room, dt) {
  room.def.zones.forEach((z, zi) => {
    let count = 0;
    for (const e of room.enemies.values()) if (e.zone === zi && !e.hasSplit) count++;
    if (count >= z.n) return;
    const st = room.zoneState[zi];
    st.timer -= dt;
    if (st.timer <= 0) {
      spawnEnemy(room, zi);
      st.timer = 9;
    }
  });
}

// ---------- Combat & Interruption ----------
function addThreat(e, p, amt) {
  if (!p) return;
  const multThreat = p.cls === 'guardian' ? 2.2 : 1.0;
  e.threat.set(p.id, (e.threat.get(p.id) || 0) + amt * multThreat);
}

function killEnemy(room, e, by) {
  if (e.dead) return;
  const def = ENEMIES[e.type];

  // Undead Soul Anchor Resurrection on Elites/Bosses (1-time unless shattered)
  if (def.soulAnchor && !e.anchored) {
    e.anchored = true;
    e.hp = Math.round(e.mh * 0.35);
    room.events.push({ k: 'ring', x: e.x, y: e.y, r: 28, c: '#00cec9' });
    say(room, `${def.name} anchors its soul to rise again!`, '#00cec9');
    return;
  }

  e.dead = true;
  room.enemies.delete(e.id);
  room.corpses.push({ x: e.x, y: e.y, type: e.type, ttl: 12 });
  room.events.push({ k: 'death', x: e.x, y: e.y, c: def.boss ? '#ffd23f' : '#9fe6a0' });
  room.zoneState[e.zone].timer = 9;
  if (by) {
    gainXp(room, by, def.xp);
    say(room, `${by.name} defeated ${def.name}`, '#9fe6a0');
  }
}

function hurtEnemy(room, e, rawDmg, by, opts = {}) {
  if (e.dead) return;
  const def = ENEMIES[e.type];

  // Physical Resistance on Undead
  let adjDmg = rawDmg;
  if (opts.physical && def.physRes) adjDmg *= (1 - def.physRes);

  // Elemental Exposure Window multiplier on Dragons
  if (e.exposed > 0) adjDmg *= 1.5;

  // Hunter's Mark bonus
  if (e.marked > 0) adjDmg *= 1.25;

  // Weakened enemy takes +15% damage
  if (e.statuses && e.statuses.weaken > 0) adjDmg *= 1.15;

  const finalDmg = mitigate(adjDmg, def.def, opts.ap || 0);
  e.hp -= finalDmg;
  e.hit = 0.12;
  addThreat(e, by, finalDmg);

  // Poise Damage & Cast Interruption
  const poiseDmg = opts.poise || 10;
  e.poise -= poiseDmg;
  if (e.poise <= 0) {
    e.poise = e.maxPoise;
    applyStatus(e, 'stun', 1.1);
    if (e.casting) {
      say(room, `Interrupted ${def.name}'s ${e.casting.kind}!`, '#ffd23f');
      e.casting = null;
      if (def.family === 'dragon') e.exposed = 4.0;
    }
  }

  if (opts.status) applyStatus(e, opts.status, opts.statusDur || 3.0);

  room.events.push({
    k: 'dmg', x: e.x, y: e.y - 10,
    v: Math.round(finalDmg),
    c: e.exposed > 0 ? '#4fc3f7' : '#ffe9a8',
  });

  // Slime Multiplication below 50% HP (capped)
  if (def.splits && !e.hasSplit && e.hp > 0 && e.hp <= e.mh * 0.5) {
    e.hasSplit = true;
    spawnEnemy(room, e.zone, e.type, { x: e.x + 8, y: e.y }, true);
    room.events.push({ k: 'ring', x: e.x, y: e.y, r: 18, c: '#55efc4' });
    say(room, `${def.name} split into two!`, '#55efc4');
  }

  // Dragon 3-Phase Shifts (100-70% Opening, 70-35% Escalation, 35-0% Enrage)
  if (def.family === 'dragon' && e.hp > 0) {
    const ratio = e.hp / e.mh;
    if (ratio <= 0.70 && e.phase === 1) {
      e.phase = 2;
      e.exposed = 3.5;
      room.events.push({ k: 'ring', x: e.x, y: e.y, r: 52, c: '#74b9ff' });
      say(room, `${def.name} enters Phase 2 — Elemental Core Exposed!`, '#74b9ff');
    } else if (ratio <= 0.35 && e.phase === 2) {
      e.phase = 3;
      e.exposed = 4.0;
      room.events.push({ k: 'ring', x: e.x, y: e.y, r: 64, c: '#ff7675' });
      say(room, `${def.name} enters Phase 3 ENRAGE!`, '#ff7675');
    }
  }

  if (e.hp <= 0) killEnemy(room, e, by);
}

function downPlayer(room, p) {
  p.dead = true;
  p.respawn = 8; // Longer timer so co-op allies can revive
  p.reviveProg = 0;
  p.queue.atk = p.queue.s1 = p.queue.s2 = false;
  room.events.push({ k: 'death', x: p.x, y: p.y, c: '#ff7b7b' });
  say(room, `${p.name} is downed! Stand nearby to revive.`, '#ff9a9a');
}

function hurtPlayer(room, p, rawDmg, opts = {}) {
  if (p.dead || p.invul > 0) return;

  // Duelist Riposte Stance counter
  if (p.riposte > 0 && opts.attacker) {
    p.riposte = 0;
    p.invul = 0.4;
    room.events.push({ k: 'ring', x: p.x, y: p.y, r: 24, c: '#ffeaa7' });
    hurtEnemy(room, opts.attacker, rawDmg * 2.2, p, { poise: 40, status: 'bleed' });
    say(room, `${p.name} parried and riposted!`, '#ffeaa7');
    return;
  }

  let adj = rawDmg;
  if (p.shieldWall > 0) adj *= 0.45; // 55% damage reduction
  if (p.statuses && p.statuses.weaken > 0) adj *= 1.15;

  let dmg = mitigate(adj, p.def);
  if (p.shieldHp > 0) {
    const absorbed = Math.min(p.shieldHp, dmg);
    p.shieldHp -= absorbed;
    dmg -= absorbed;
  }

  p.hp = Math.max(0, p.hp - dmg);
  if (opts.status) applyStatus(p, opts.status, 2.5);
  room.events.push({ k: 'dmg', x: p.x, y: p.y - 10, v: Math.round(dmg), c: '#ff7b7b' });

  if (p.hp <= 0) downPlayer(room, p);
}

function gainXp(room, p, amt) {
  if (p.lvl >= 50) return;
  p.xp += amt;
  while (p.lvl < 50 && p.xp >= needXp(p.lvl)) {
    p.xp -= needXp(p.lvl);
    p.lvl++;
    p.mh += 12;
    p.def += 1;
    p.hp = p.mh;
    say(room, `${p.name} reached Level ${p.lvl}!`, '#ffd23f');
  }
}

// ---------- Player Attacks & Class Path Skills ----------
function getPathCfg(p) {
  const cls = CLASSES[p.cls];
  return cls.paths[p.path] || Object.values(cls.paths)[0];
}

function doAttack(room, p) {
  const pathCfg = getPathCfg(p);
  const a = pathCfg.atk;
  if (p.dead || p.cdAtk > 0) return;
  p.cdAtk = a.cd;
  const m = mult(p) * (p.focus > 0 ? 1.35 : 1.0);

  if (a.melee) {
    room.events.push({
      k: 'swing', x: p.x, y: p.y, a: p.aim, r: a.range, arc: a.arc,
      c: p.cls === 'guardian' ? '#dfe6e9' : '#ffffff',
    });
    for (const e of [...room.enemies.values()]) {
      if (dist(p, e) > a.range + ENEMIES[e.type].r) continue;
      const diff = Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.aim));
      if (diff <= a.arc / 2) {
        let dmg = a.dmg * m;
        // Backstab check for Daggers
        if (a.backstab) {
          const enemyFacing = e.face >= 0 ? 0 : Math.PI;
          if (Math.abs(angDiff(p.aim, enemyFacing)) < 1.1) dmg *= a.backstab;
        }
        hurtEnemy(room, e, dmg, p, { physical: true, poise: a.poise, status: a.status });
      }
    }
  } else {
    const count = a.pellets || 1;
    for (let i = 0; i < count; i++) {
      const spread = count > 1 ? (i - (count - 1) / 2) * 0.14 : 0;
      const ang = p.aim + spread;
      room.projectiles.push({
        team: 'player', owner: p.id, x: p.x, y: p.y,
        vx: Math.cos(ang) * a.speed, vy: Math.sin(ang) * a.speed,
        life: a.range / a.speed, dmg: a.dmg * m,
        color: a.color, kind: a.kind, ap: a.ap || 0,
        poise: a.poise, status: a.status,
      });
    }
  }
}

function doSkill1(room, p) {
  const pathCfg = getPathCfg(p);
  if (p.dead || p.cdS1 > 0) return;
  p.cdS1 = pathCfg.s1Cd;
  const m = mult(p);

  if (p.cls === 'duelist') {
    if (p.path === 'shortsword') {
      p.riposte = 1.4;
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 16, c: '#ffeaa7' });
    } else {
      // Quickstep
      room.events.push({ k: 'dash', x: p.x, y: p.y, c: '#ffffff' });
      for (let s = 0; s < 15; s++) {
        const nx = p.x + Math.cos(p.aim) * 4, ny = p.y + Math.sin(p.aim) * 4;
        if (blocked(room, nx, ny, 5)) break;
        p.x = nx; p.y = ny;
      }
      p.invul = 0.35;
    }
  } else if (p.cls === 'mage') {
    if (p.path === 'healer') {
      // Healing Light + Purify
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 52, c: '#55efc4' });
      for (const ally of room.players.values()) {
        if (!ally.dead && dist(p, ally) <= 52) {
          ally.hp = Math.min(ally.mh, ally.hp + 34 * m);
          ally.statuses = {};
        }
      }
      say(room, `${p.name} cast Healing Light & Purified allies!`, '#55efc4');
    } else if (p.path === 'elementalist') {
      // 4 Elemental Fairies Burst (Fire, Water, Earth, Wind)
      const cols = ['#ff7a1a', '#4fc3f7', '#a1887f', '#a8ff78'];
      const sts = ['burn', 'slow', 'root', null];
      for (let i = 0; i < 4; i++) {
        const ang = p.aim + (i - 1.5) * 0.22;
        room.projectiles.push({
          team: 'player', owner: p.id, x: p.x, y: p.y,
          vx: Math.cos(ang) * 240, vy: Math.sin(ang) * 240, life: 0.9,
          dmg: 11 * m, color: cols[i], kind: 'bolt', poise: 14, status: sts[i],
        });
      }
    } else if (p.path === 'wind') {
      room.events.push({ k: 'dash', x: p.x, y: p.y, c: '#a8ff78' });
      for (let s = 0; s < 16; s++) {
        const nx = p.x + Math.cos(p.aim) * 4, ny = p.y + Math.sin(p.aim) * 4;
        if (blocked(room, nx, ny, 5)) break;
        p.x = nx; p.y = ny;
      }
      p.invul = 0.35;
    } else {
      // Fire Burst / Frost Nova / Earthen Spike AoE
      const tx = p.x + Math.cos(p.aim) * 65, ty = p.y + Math.sin(p.aim) * 65;
      const col = p.path === 'water' ? '#4fc3f7' : p.path === 'earth' ? '#a1887f' : '#ff7a1a';
      const st = p.path === 'water' ? 'freeze' : p.path === 'earth' ? 'root' : 'burn';
      room.events.push({ k: 'ring', x: tx, y: ty, r: 42, c: col });
      for (const e of [...room.enemies.values()]) {
        if (Math.hypot(e.x - tx, e.y - ty) <= 42 + ENEMIES[e.type].r) {
          hurtEnemy(room, e, 24 * m, p, { poise: 26, status: st, statusDur: 2.2 });
        }
      }
    }
  } else if (p.cls === 'ranger') {
    const count = p.path === 'crossbow' ? 1 : 5;
    for (let i = 0; i < count; i++) {
      const a = p.aim + (count === 1 ? 0 : (i - 2) * 0.17);
      room.projectiles.push({
        team: 'player', owner: p.id, x: p.x, y: p.y,
        vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, life: 0.85,
        dmg: (count === 1 ? 28 : 8) * m,
        color: pathCfg.atk.color, kind: 'arrow',
        ap: p.path === 'crossbow' ? 0.65 : 0,
        poise: count === 1 ? 32 : 10,
        status: pathCfg.atk.status,
      });
    }
  } else if (p.cls === 'guardian') {
    if (p.path === 'shield') {
      p.shieldWall = 4.0;
      p.shieldHp = Math.round(35 * m);
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 58, c: '#74b9ff' });
      for (const e of room.enemies.values()) {
        if (dist(p, e) <= 65) addThreat(e, p, 120);
      }
      say(room, `${p.name} raised Shield Wall & Taunted nearby foes!`, '#74b9ff');
    } else if (p.path === 'hammer') {
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 40, c: '#9ad0ff' });
      for (const e of [...room.enemies.values()]) {
        if (dist(p, e) <= 40 + ENEMIES[e.type].r) {
          hurtEnemy(room, e, 18 * m, p, { physical: true, poise: 45, status: 'stun', statusDur: 1.5 });
        }
      }
    } else {
      // Chain Hook pull
      room.events.push({ k: 'swing', x: p.x, y: p.y, a: p.aim, r: 75, arc: 0.5, c: '#dfe6e9' });
      for (const e of [...room.enemies.values()]) {
        if (dist(p, e) <= 75 && Math.abs(angDiff(Math.atan2(e.y - p.y, e.x - p.x), p.aim)) <= 0.35) {
          e.x = p.x + Math.cos(p.aim) * 16;
          e.y = p.y + Math.sin(p.aim) * 16;
          hurtEnemy(room, e, 15 * m, p, { physical: true, poise: 30, status: 'slow' });
        }
      }
    }
  }
}

function doSkill2(room, p) {
  const pathCfg = getPathCfg(p);
  if (p.dead || p.cdS2 > 0) return;
  p.cdS2 = pathCfg.s2Cd;
  const m = mult(p);

  if (p.cls === 'duelist') {
    if (p.path === 'longsword') {
      p.focus = 5.0;
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 18, c: '#ffd23f' });
    } else {
      // Rend / Weapon Flourish / Armor Shatter
      room.events.push({ k: 'swing', x: p.x, y: p.y, a: p.aim, r: 32, arc: 2.2, c: '#ff7675' });
      for (const e of [...room.enemies.values()]) {
        if (dist(p, e) <= 32 + ENEMIES[e.type].r) {
          hurtEnemy(room, e, 20 * m, p, { physical: true, poise: 30, status: 'bleed', statusDur: 4.0 });
        }
      }
    }
  } else if (p.cls === 'mage') {
    const tx = p.x + Math.cos(p.aim) * 75, ty = p.y + Math.sin(p.aim) * 75;
    if (p.path === 'healer') {
      room.hazards.push({ x: p.x, y: p.y, r: 46, ttl: 6.0, kind: 'sanctuary', heal: 10 * m, c: '#55efc4' });
      say(room, `${p.name} deployed a protective Sanctuary!`, '#55efc4');
    } else {
      room.events.push({ k: 'ring', x: tx, y: ty, r: 48, c: '#e056fd' });
      for (const e of [...room.enemies.values()]) {
        if (Math.hypot(e.x - tx, e.y - ty) <= 48 + ENEMIES[e.type].r) {
          hurtEnemy(room, e, 30 * m, p, { poise: 35, status: p.path === 'earth' ? 'root' : 'burn' });
        }
      }
    }
  } else if (p.cls === 'ranger') {
    if (p.path === 'bow' || p.path === 'rifle') {
      // Hunter's Mark on nearest target near aim
      let best = null, bd = 140;
      for (const e of room.enemies.values()) {
        const d = dist(p, e);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) {
        best.marked = 7.0;
        room.events.push({ k: 'ring', x: best.x, y: best.y, r: 16, c: '#ff7675' });
        say(room, `${p.name} marked ${ENEMIES[best.type].name}!`, '#ff7675');
      }
    } else {
      // Snare Trap
      room.hazards.push({ x: p.x, y: p.y, r: 22, ttl: 12.0, kind: 'trap', dmg: 16 * m, c: '#fab1a0' });
    }
  } else if (p.cls === 'guardian') {
    if (p.path === 'greatsword') {
      p.shieldHp = Math.round(50 * m);
      p.shieldWall = 5.0;
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 30, c: '#ffd23f' });
    } else {
      room.events.push({ k: 'ring', x: p.x, y: p.y, r: 42, c: '#9ad0ff' });
      for (const e of [...room.enemies.values()]) {
        if (dist(p, e) <= 42 + ENEMIES[e.type].r) {
          hurtEnemy(room, e, 16 * m, p, { physical: true, poise: 40, status: 'stun', statusDur: 1.4 });
        }
      }
    }
  }
}

// ---------- Enemy AI & Family Mechanics ----------
function pickTarget(room, e, def) {
  let best = null, bestScore = -Infinity;
  for (const p of room.players.values()) {
    if (p.dead) continue;
    const d = dist(p, e);
    if (d > def.aggro) continue;
    const threat = e.threat.get(p.id) || 0;
    const score = threat - d * 0.5;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

function updateEnemy(room, e, dt) {
  const def = ENEMIES[e.type];
  e.cd -= dt;
  e.hit -= dt;
  e.wt -= dt;
  e.specialCd -= dt;
  if (e.exposed > 0) e.exposed -= dt;
  if (e.marked > 0) e.marked -= dt;

  tickStatuses(room, e, dt, false);
  if (e.dead) return;

  // Hard CC check (Stun or Freeze halts actions)
  if (e.statuses.stun > 0 || e.statuses.freeze > 0) return;

  // Telegraphed Casts (Goblin Combat Evolution or Boss AoE Slam)
  if (e.casting) {
    e.casting.timer -= dt;
    if (e.casting.timer <= 0) {
      const c = e.casting;
      e.casting = null;
      if (c.kind === 'Combat Evolution') {
        e.type = 'orc_berserker';
        e.family = 'goblin';
        e.mh = Math.round(ENEMIES.orc_berserker.hp * partyScale(room));
        e.hp = e.mh;
        e.poise = ENEMIES.orc_berserker.poise;
        e.maxPoise = e.poise;
        room.events.push({ k: 'ring', x: e.x, y: e.y, r: 30, c: '#ff7675' });
        say(room, 'A wounded Goblin evolved into an Evolved Orc!', '#ff7675');
      } else {
        room.events.push({ k: 'ring', x: c.x, y: c.y, r: c.r, c: '#ff4757' });
        for (const p of room.players.values()) {
          if (!p.dead && Math.hypot(p.x - c.x, p.y - c.y) <= c.r) {
            hurtPlayer(room, p, def.dmg * 1.45, { status: def.onHit, attacker: e });
          }
        }
      }
    }
    return;
  }

  // Abyssal Slime Devour / Monster Mimicry
  if (def.mimic && e.specialCd <= 0 && room.corpses.length > 0) {
    const idx = room.corpses.findIndex((c) => Math.hypot(c.x - e.x, c.y - e.y) < 32);
    if (idx !== -1) {
      room.corpses.splice(idx, 1);
      e.specialCd = 10;
      e.hp = Math.min(e.mh, e.hp + 20);
      room.events.push({ k: 'ring', x: e.x, y: e.y, r: 22, c: '#a29bfe' });
      say(room, 'Abyssal Slime devoured a fallen foe and gained strength!', '#a29bfe');
    }
  }

  // Elemental Synergies (e.g., Fire + Wind = Flame Zone, Earth + Water = Root Field)
  if (def.family === 'elemental' && e.specialCd <= 0) {
    for (const other of room.enemies.values()) {
      if (other.id === e.id || other.family !== 'elemental') continue;
      if (dist(e, other) < 42) {
        const pair = [def.elem, ENEMIES[other.type].elem].sort().join('+');
        if (pair === 'fire+wind' || pair === 'earth+water') {
          e.specialCd = 11;
          other.specialCd = 11;
          const isFlame = pair === 'fire+wind';
          room.hazards.push({
            x: (e.x + other.x) / 2,
            y: (e.y + other.y) / 2,
            r: 34,
            ttl: 5.5,
            kind: isFlame ? 'flame' : 'rootfield',
            dmg: 8,
            c: isFlame ? '#ff7675' : '#55efc4',
          });
          say(room, `Elemental Synergy triggered: ${isFlame ? 'Spreading Flame Zone' : 'Overgrown Root Field'}!`, '#ffd23f');
          break;
        }
      }
    }
  }

  const best = pickTarget(room, e, def);
  if (best) {
    const bd = dist(best, e);
    const ang = Math.atan2(best.y - e.y, best.x - e.x);

    // 5% Goblin Combat Evolution trigger when wounded
    if (def.evolves && !e.evolved && e.hp < e.mh * 0.6 && Math.random() < 0.05 * dt * 10) {
      e.evolved = true;
      e.casting = { kind: 'Combat Evolution', timer: 2.2, max: 2.2, x: e.x, y: e.y, r: 22 };
      say(room, `${def.name} is evolving! Stagger it to interrupt!`, '#ffeaa7');
      return;
    }

    // Boss Telegraphed AoE Slam
    if (def.boss && e.specialCd <= 0 && bd < 75) {
      e.specialCd = e.phase === 3 ? 5.0 : 7.5;
      e.casting = { kind: 'Cataclysm Slam', timer: 1.4, max: 1.4, x: best.x, y: best.y, r: 44 };
      return;
    }

    // Movement (respects Root & Slow statuses)
    if (!e.statuses.root) {
      const slowMult = e.statuses.slow > 0 ? 0.55 : 1.0;
      let moveAng = ang;
      if (def.flank) moveAng += Math.sin(e.id + e.wt) * 0.55;

      let dir = 0;
      if (def.ranged) {
        if (bd < def.keep) dir = -1;
        else if (bd > def.range * 0.72) dir = 1;
      } else if (bd > def.range * 0.82) {
        dir = 1;
      }
      if (dir !== 0) {
        moveBody(room, e, Math.cos(moveAng) * dir, Math.sin(moveAng) * dir, def.speed * slowMult, dt, def.r);
        e.face = Math.cos(ang) >= 0 ? 1 : -1;
      }
    }

    // Attack
    if (bd <= def.range && e.cd <= 0) {
      e.cd = e.phase === 3 ? def.cd * 0.75 : def.cd;
      if (def.ranged) {
        room.projectiles.push({
          team: 'enemy', owner: 0, x: e.x, y: e.y,
          vx: Math.cos(ang) * 155, vy: Math.sin(ang) * 155, life: 2.0,
          dmg: def.dmg, color: def.onHit === 'freeze' ? '#74b9ff' : '#ff5a2a',
          kind: 'fire', status: def.onHit,
        });
      } else {
        room.events.push({ k: 'swing', x: e.x, y: e.y, a: ang, r: def.range + 4, arc: 1.2, c: '#ff9d9d' });
        hurtPlayer(room, best, def.dmg, { status: def.onHit, attacker: e });
      }
    }
  } else if (!e.statuses.root) {
    if (e.wt <= 0) {
      e.wt = 1.5 + Math.random() * 2.5;
      e.wa = Math.random() * Math.PI * 2;
      e.wmove = Math.random() < 0.6;
    }
    if (e.wmove) {
      let ang = e.wa;
      if (Math.hypot(e.hx - e.x, e.hy - e.y) > 48) ang = Math.atan2(e.hy - e.y, e.hx - e.x);
      moveBody(room, e, Math.cos(ang), Math.sin(ang), def.speed * 0.35, dt, def.r);
      e.face = Math.cos(ang) >= 0 ? 1 : -1;
    }
  }
}

function updateProjectiles(room, dt) {
  for (const pr of room.projectiles) {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (solidAt(room, pr.x, pr.y)) { pr.life = 0; continue; }
    if (pr.team === 'player') {
      for (const e of room.enemies.values()) {
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= ENEMIES[e.type].r + 3.5) {
          hurtEnemy(room, e, pr.dmg, room.players.get(pr.owner), {
            ap: pr.ap || 0, poise: pr.poise, status: pr.status,
          });
          pr.life = 0;
          break;
        }
      }
    } else {
      for (const p of room.players.values()) {
        if (!p.dead && Math.hypot(p.x - pr.x, p.y - pr.y) <= 6) {
          hurtPlayer(room, p, pr.dmg, { status: pr.status });
          pr.life = 0;
          break;
        }
      }
    }
  }
  room.projectiles = room.projectiles.filter((pr) => pr.life > 0);
}

function updateHazardsAndCorpses(room, dt) {
  for (const h of room.hazards) {
    h.ttl -= dt;
    if (h.kind === 'sanctuary') {
      for (const p of room.players.values()) {
        if (!p.dead && Math.hypot(p.x - h.x, p.y - h.y) <= h.r) {
          p.hp = Math.min(p.mh, p.hp + h.heal * dt);
        }
      }
    } else if (h.kind === 'trap') {
      for (const e of room.enemies.values()) {
        if (!e.dead && Math.hypot(e.x - h.x, e.y - h.y) <= h.r) {
          hurtEnemy(room, e, h.dmg, null, { status: 'root', statusDur: 2.5, poise: 25 });
          h.ttl = 0;
          break;
        }
      }
    } else if (h.kind === 'flame' || h.kind === 'rootfield') {
      for (const p of room.players.values()) {
        if (!p.dead && Math.hypot(p.x - h.x, p.y - h.y) <= h.r) {
          if (h.kind === 'flame') hurtPlayer(room, p, h.dmg * dt, { status: 'burn' });
          else applyStatus(p, 'root', 1.2);
        }
      }
    }
  }
  room.hazards = room.hazards.filter((h) => h.ttl > 0);
  room.corpses.forEach((c) => { c.ttl -= dt; });
  room.corpses = room.corpses.filter((c) => c.ttl > 0);
}

// ---------- Main Room Simulation Loop ----------
function tickRoom(room) {
  if (room.players.size === 0) return;
  const dt = DT;

  for (const p of room.players.values()) {
    if (p.dead) {
      // Co-op Downed-Player Revive check
      let beingRevived = false;
      for (const ally of room.players.values()) {
        if (!ally.dead && ally.id !== p.id && dist(p, ally) <= 22) {
          beingRevived = true;
          p.reviveProg += dt * 0.45; // ~2.2 seconds to revive
          if (p.reviveProg >= 1) {
            p.dead = false;
            p.hp = Math.round(p.mh * 0.5);
            p.invul = 2.0;
            say(room, `${ally.name} revived ${p.name}!`, '#55efc4');
          }
          break;
        }
      }
      if (!beingRevived) {
        p.respawn -= dt;
        if (p.respawn <= 0) {
          p.dead = false;
          p.hp = p.mh;
          p.statuses = {};
          p.x = room.def.camp.x;
          p.y = room.def.camp.y;
          p.invul = 2.0;
        }
      }
      continue;
    }

    p.cdAtk -= dt;
    p.cdS1 -= dt;
    p.cdS2 -= dt;
    p.invul -= dt;
    if (p.riposte > 0) p.riposte -= dt;
    if (p.shieldWall > 0) p.shieldWall -= dt;
    if (p.focus > 0) p.focus -= dt;

    tickStatuses(room, p, dt, true);
    if (p.dead) continue;

    // Movement (halted by Stun, Freeze, or Root)
    if (!p.statuses.stun && !p.statuses.freeze && !p.statuses.root) {
      const { dx, dy } = p.input;
      if (dx || dy) {
        const l = Math.hypot(dx, dy);
        const slowMult = p.statuses.slow > 0 ? 0.55 : 1.0;
        moveBody(room, p, dx / l, dy / l, CLASSES[p.cls].speed * slowMult, dt, 5);
      }
    }

    if (p.queue.atk) { p.queue.atk = false; doAttack(room, p); }
    if (p.queue.s1)  { p.queue.s1 = false;  doSkill1(room, p); }
    if (p.queue.s2)  { p.queue.s2 = false;  doSkill2(room, p); }
  }

  for (const e of [...room.enemies.values()]) updateEnemy(room, e, dt);
  updateProjectiles(room, dt);
  updateHazardsAndCorpses(room, dt);
  updateSpawns(room, dt);
  broadcastRoom(room);
  room.events = [];
}

function broadcastRoom(room) {
  const msg = JSON.stringify({
    t: 's',
    p: [...room.players.values()].map((p) => ({
      id: p.id, n: p.name, c: p.cls, pt: p.path,
      x: round(p.x), y: round(p.y),
      hp: Math.round(p.hp), mh: p.mh, sh: p.shieldHp || 0,
      l: p.lvl, xp: p.xp, nx: needXp(p.lvl),
      d: p.dead ? 1 : 0, rs: Math.ceil(p.respawn), rv: round(p.reviveProg || 0, 2),
      a: round(p.aim, 2),
      at: round(Math.max(0, p.cdAtk), 2),
      s1: round(Math.max(0, p.cdS1), 2),
      s2: round(Math.max(0, p.cdS2), 2),
      iv: p.invul > 0 ? 1 : 0,
      st: Object.keys(p.statuses || {}),
    })),
    e: [...room.enemies.values()].map((e) => ({
      id: e.id, k: e.type, fm: e.family, n: ENEMIES[e.type].name,
      x: round(e.x), y: round(e.y), f: e.face,
      hp: Math.round(e.hp), mh: e.mh,
      ps: Math.round(e.poise), mps: e.maxPoise,
      h: e.hit > 0 ? 1 : 0,
      b: ENEMIES[e.type].boss ? 1 : 0,
      ph: e.phase, ex: e.exposed > 0 ? 1 : 0,
      cast: e.casting ? {
        k: e.casting.kind, x: round(e.casting.x), y: round(e.casting.y),
        r: e.casting.r, p: round(1 - e.casting.timer / e.casting.max, 2),
      } : null,
      st: Object.keys(e.statuses || {}),
    })),
    pr: room.projectiles.map((pr) => ({
      x: round(pr.x), y: round(pr.y), a: round(Math.atan2(pr.vy, pr.vx), 2), c: pr.color, k: pr.kind,
    })),
    hz: room.hazards.map((h) => ({ x: round(h.x), y: round(h.y), r: h.r, k: h.kind, c: h.c })),
    ev: room.events,
  });
  for (const p of room.players.values()) if (p.ws.readyState === 1) p.ws.send(msg);
}

// ---------- HTTP & WebSocket Server ----------
let nextId = 1;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let urlPath;
  try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.writeHead(400); return res.end('Bad request'); }

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ status: 'ok', service: 'aetherfall' }));
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end('Method not allowed');
  }
  if (urlPath === '/api/maps') {
    const summary = Object.values(MAP_DEFS).map((m) => ({
      id: m.id,
      name: m.name,
      theme: m.theme,
      desc: m.desc,
      players: rooms.get(m.id).players.size,
      max: MAX_PLAYERS,
    }));
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(summary));
  }

  const file = path.resolve(PUBLIC, urlPath === '/' ? 'index.html' : urlPath.slice(1));
  if (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': path.extname(file).toLowerCase() === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    if (req.method === 'HEAD') return res.end();
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 16 * 1024 });
const heartbeat = setInterval(() => {
  for (const client of wss.clients) {
    if (client.isAlive === false) { client.terminate(); continue; }
    client.isAlive = false;
    client.ping();
  }
}, 30000);
wss.on('close', () => clearInterval(heartbeat));

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  let me = null;
  let currentRoom = null;

  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }

    if (!me) {
      if (m.t !== 'join') return;
      const mapId = MAP_DEFS[m.map] ? m.map : 'greenwood';
      const room = rooms.get(mapId);
      if (room.players.size >= MAX_PLAYERS) {
        ws.send(JSON.stringify({ t: 'error', msg: 'This realm is full. Try another region or wait.' }));
        return;
      }
      const clsKey = CLASSES[m.cls] ? m.cls : 'duelist';
      const clsDef = CLASSES[clsKey];
      const pathKey = clsDef.paths[m.path] ? m.path : Object.keys(clsDef.paths)[0];
      const name = String(m.name || '').replace(/[^\w ]/g, '').trim().slice(0, 14) || 'Adventurer';

      currentRoom = room;
      me = {
        id: nextId++, ws, name, cls: clsKey, path: pathKey,
        x: room.def.camp.x, y: room.def.camp.y,
        hp: clsDef.hp, mh: clsDef.hp, def: clsDef.def, shieldHp: 0,
        lvl: 1, xp: 0, aim: 0,
        cdAtk: 0, cdS1: 0, cdS2: 0, invul: 0,
        riposte: 0, shieldWall: 0, focus: 0,
        dead: false, respawn: 0, reviveProg: 0,
        statuses: {}, ccCount: 0, ccReset: 0,
        input: { dx: 0, dy: 0 }, queue: { atk: false, s1: false, s2: false },
      };
      room.players.set(me.id, me);

      ws.send(JSON.stringify({
        t: 'welcome', id: me.id,
        mapId: room.id, mapName: room.def.name, theme: room.def.theme,
        map: room.grid.map((r) => r.join('')), cols: COLS, rows: ROWS, tile: TILE, camp: room.def.camp,
        classes: Object.fromEntries(Object.entries(CLASSES).map(([k, c]) => [k, {
          name: c.name, speed: c.speed, hp: c.hp,
          paths: Object.fromEntries(Object.entries(c.paths).map(([pk, pv]) => [pk, {
            name: pv.name, atkCd: pv.atk.cd,
            s1Name: pv.s1Name, s1Cd: pv.s1Cd,
            s2Name: pv.s2Name, s2Cd: pv.s2Cd,
          }])),
        }])),
      }));
      say(room, `${me.name} entered ${room.def.name} (${clsDef.paths[pathKey].name})`, '#9fe6a0');
      return;
    }

    if (m.aim !== undefined && Number.isFinite(+m.aim)) me.aim = +m.aim;
    if (m.t === 'in') {
      me.input = { dx: clamp(+m.dx || 0, -1, 1), dy: clamp(+m.dy || 0, -1, 1) };
    } else if (m.t === 'atk') {
      me.queue.atk = true;
    } else if (m.t === 's1' || m.t === 'skill') {
      me.queue.s1 = true;
    } else if (m.t === 's2') {
      me.queue.s2 = true;
    }
  });

  ws.on('error', (err) => console.warn('WebSocket client error:', err.message));

  ws.on('close', () => {
    if (me && currentRoom) {
      currentRoom.players.delete(me.id);
      say(currentRoom, `${me.name} left the realm`, '#aaaaaa');
    }
  });
});

setInterval(() => {
  for (const room of rooms.values()) tickRoom(room);
}, DT * 1000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Aetherfall listening on 0.0.0.0:${PORT} (max ${MAX_PLAYERS} players/map)`);
});

function shutdown(signal) {
  console.log(`${signal} received; closing Aetherfall...`);
  clearInterval(heartbeat);
  for (const client of wss.clients) client.close(1001, 'Server restarting');
  wss.close(() => server.close(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('uncaughtException', (err) => { console.error('Uncaught exception:', err); process.exit(1); });
process.on('unhandledRejection', (err) => { console.error('Unhandled rejection:', err); process.exit(1); });