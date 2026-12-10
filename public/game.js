// Aetherfall 3D - Full GDD Edition (5 Regions, 5 Monster Families, Telegraphs & Status VFX)
(() => {
  'use strict';

  const T = 16;
  const $ = (id) => document.getElementById(id);

  // ---------- Networking & Game State ----------
  let ws = null;
  let myId = null;
  let world = null;
  let classes = {};
  let snap = null;
  let playing = false;

  const me = { x: 0, y: 0 };
  const views = { p: new Map(), e: new Map() };
  const fxList = [];
  const floatLabels = [];
  const keys = new Set();
  const mouse = { ndcX: 0, ndcY: 0, aim: 0, moved: false };
  let camZoomMult = 1.0;
  let shakeEnabled = true;
  let cbIconsEnabled = true;
  let camShake = 0;
  let stepTimer = 0;
  let time = 0;
  let last = performance.now();

  // Client-side weapon path metadata for immediate menu previews
  const PATH_CATALOG = {
    duelist: [
      { id: 'daggers', name: 'Twin Daggers', desc: 'Rapid strikes, Bleed & +50% Backstab damage.' },
      { id: 'axe', name: 'Battle Axe', desc: 'Heavy cleaves that shatter armor & enemy poise.' },
      { id: 'shortsword', name: 'Short Sword', desc: 'Balanced combos & timed Riposte parry.' },
      { id: 'longsword', name: 'Longsword', desc: 'Extended reach & sweeping counters.' },
    ],
    mage: [
      { id: 'fire', name: 'Pyromancer (Fire)', desc: 'High-damage Firebolts, Fire Burst & Meteorite.' },
      { id: 'water', name: 'Cryomancer (Water)', desc: 'Chilling frost shards that Slow & Freeze.' },
      { id: 'earth', name: 'Geomancer (Earth)', desc: 'Stone lances with poise break & Roots.' },
      { id: 'wind', name: 'Aeromancer (Wind)', desc: 'Rapid gale blades & Tempest Vortex.' },
      { id: 'elementalist', name: 'Elementalist', desc: 'Commands 4 elemental fairies for chain synergies.' },
      { id: 'healer', name: 'Healer', desc: 'Restores ally HP, Purifies statuses & Sanctuaries.' },
    ],
    ranger: [
      { id: 'bow', name: 'Longbow (Standard)', desc: 'Agile precision shots, Volley & Hunter\'s Mark.' },
      { id: 'crossbow', name: 'Heavy Crossbow (AP)', desc: 'Armor-Piercing bolts ignoring 50% Defense.' },
      { id: 'pistols', name: 'Dual Pistols (Poison)', desc: 'Fast venomous bursts & Snare Traps.' },
      { id: 'rifle', name: 'Aether Rifle (Fire)', desc: 'Incendiary rounds & Deadeye sniper shot.' },
      { id: 'shotgun', name: 'Scattergun', desc: 'Devastating close-range pellet spread.' },
    ],
    guardian: [
      { id: 'shield', name: 'Sword & Shield', desc: 'High mitigation, Taunt threat control & Shield Wall.' },
      { id: 'hammer', name: 'Great Hammer', desc: 'Crushing poise damage & earth-shattering Stuns.' },
      { id: 'greatsword', name: 'Greatsword', desc: 'Wide cleaves, Chain Hook pull & Last Bastion.' },
    ],
  };

  // Color-blind-friendly symbols + high-contrast colors for all 8 statuses
  const STATUS_META = {
    burn:   { icon: '🔥', label: 'BURN',   col: '#ff7675' },
    freeze: { icon: '❄', label: 'FREEZE', col: '#74b9ff' },
    slow:   { icon: '💧', label: 'SLOW',   col: '#81ecec' },
    root:   { icon: '🌿', label: 'ROOT',   col: '#55efc4' },
    stun:   { icon: '⚡', label: 'STUN',   col: '#ffeaa7' },
    poison: { icon: '☠', label: 'POISON', col: '#a29bfe' },
    bleed:  { icon: '🩸', label: 'BLEED',  col: '#ff4757' },
    weaken: { icon: '⬇', label: 'WEAKEN', col: '#fab1a0' },
  };

  // ---------- 5 Region Theme Palettes ----------
  const THEMES = {
    forest: {
      sky: 0x131d29, fog: 0x152230, ground: 0x3b7a36, groundVar: '#2d6329',
      path: 0xb69156, pathVar: '#96733c', camp: 0x8d6e63, dungeon: 0x3b3547,
      water: 0x2673b8, waterEmissive: 0x092442, rock: 0x777e8a, trunk: 0x5c3a21,
      foliage: 0x246b29, foliageAlt: 0x2f8535, ambient: 0x7c8ea6, sun: 0xfff1d6, moteColor: 0xc8ff70,
    },
    graveyard: {
      sky: 0x0d141a, fog: 0x111c24, ground: 0x2c3a35, groundVar: '#1f2926',
      path: 0x57606f, pathVar: '#3d4450', camp: 0x636e72, dungeon: 0x2f3542,
      water: 0x00a8a8, waterEmissive: 0x004d4d, rock: 0x576574, trunk: 0x2f3640,
      foliage: 0x1e372f, foliageAlt: 0x2c4d42, ambient: 0x5f7a82, sun: 0xb8e0d2, moteColor: 0x00cec9,
    },
    prism: {
      sky: 0x161229, fog: 0x1e1838, ground: 0x3c345c, groundVar: '#2c2545',
      path: 0x7f73a8, pathVar: '#615685', camp: 0x8c7ae6, dungeon: 0x272042,
      water: 0x00d2d3, waterEmissive: 0x341f97, rock: 0x6c5ce7, trunk: 0x4834d4,
      foliage: 0x8e44ad, foliageAlt: 0xbe2edd, ambient: 0x8c7ae6, sun: 0xf8a5c2, moteColor: 0xfd79a8,
    },
    snow: {
      sky: 0x162436, fog: 0x1e3147, ground: 0xdce6f0, groundVar: '#c2d2e3',
      path: 0x9aa8b8, pathVar: '#7e8c9c', camp: 0x788494, dungeon: 0x455061,
      water: 0x4fc3f7, waterEmissive: 0x15577a, rock: 0x6c7a8c, trunk: 0x4a3b32,
      foliage: 0x2c5e4f, foliageAlt: 0x3a7865, ambient: 0x9eb8d4, sun: 0xeaf6ff, moteColor: 0xffffff,
    },
    volcano: {
      sky: 0x1a0b09, fog: 0x240e0a, ground: 0x2c272e, groundVar: '#1d191f',
      path: 0x473c42, pathVar: '#332a2f', camp: 0x5e4942, dungeon: 0x1b171f,
      water: 0xff4d1a, waterEmissive: 0xd92b00, rock: 0x3f3742, trunk: 0x2a2124,
      foliage: 0xd94e1f, foliageAlt: 0xff7b29, ambient: 0x8a5a52, sun: 0xffb38a, moteColor: 0xff6a1a,
    },
  };

  // ---------- Procedural Canvas Texture Generator ----------
  const texCache = new Map();

  function makeProceduralTexture(key, baseHex, varColor, mode, repeatX = 1, repeatY = 1) {
    const cacheKey = `${key}_${baseHex}_${repeatX}_${repeatY}`;
    if (texCache.has(cacheKey)) return texCache.get(cacheKey);

    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');

    const baseCol = new THREE.Color(baseHex);
    ctx.fillStyle = `#${baseCol.getHexString()}`;
    ctx.fillRect(0, 0, size, size);

    let seed = 1337;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    if (mode === 'noise' || mode === 'ground') {
      for (let i = 0; i < 420; i++) {
        const x = rnd() * size;
        const y = rnd() * size;
        const r = 1 + rnd() * 3.5;
        ctx.fillStyle = rnd() > 0.45 ? varColor : 'rgba(255,255,255,0.06)';
        ctx.globalAlpha = 0.22 + rnd() * 0.25;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'stone') {
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2;
      for (let row = 0; row < 4; row++) {
        const y = row * 32;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
        const offset = (row % 2) * 32;
        for (let col = 0; col < 2; col++) {
          const x = (col * 64 + offset) % size;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 32);
          ctx.stroke();
        }
      }
    } else if (mode === 'water') {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        const y = (i / 18) * size;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const wy = y + Math.sin((x / size) * Math.PI * 4 + i) * 2.5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.SRGBColorSpace;
    texCache.set(cacheKey, tex);
    return tex;
  }

  // ---------- Three.js Setup ----------
  const viewport = $('viewport');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 5, 1600);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  viewport.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0x9bb8d9, 0x2b3326, 0.65);
  scene.add(hemiLight);

  const ambientLight = new THREE.AmbientLight(0x8899aa, 0.35);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.45);
  sunLight.position.set(160, 260, 140);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 900;
  const dCam = 260;
  sunLight.shadow.camera.left = -dCam;
  sunLight.shadow.camera.right = dCam;
  sunLight.shadow.camera.top = dCam;
  sunLight.shadow.camera.bottom = -dCam;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const campLight = new THREE.PointLight(0xff7a1a, 2.8, 150);
  scene.add(campLight);

  const worldGroup = new THREE.Group();
  const entityGroup = new THREE.Group();
  const fxGroup = new THREE.Group();
  scene.add(worldGroup, entityGroup, fxGroup);

  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const raycaster = new THREE.Raycaster();

  // ---------- 3D Map Builder ----------
  let waterMat = null;
  let waterMesh = null;
  let flameMesh = null;
  let flameInnerMesh = null;
  let ambientMotes = null;

  function clearGroup(grp) {
    while (grp.children.length) {
      const obj = grp.children.pop();
      if (obj.geometry && !obj.userData.sharedGeo) obj.geometry.dispose();
    }
  }

  function build3DWorld(grid, cols, rows, camp, themeKey = 'forest') {
    clearGroup(worldGroup);
    const pal = THEMES[themeKey] || THEMES.forest;
    scene.background = new THREE.Color(pal.sky);
    scene.fog = new THREE.FogExp2(pal.fog, 0.00135);
    ambientLight.color.setHex(pal.ambient);
    hemiLight.color.setHex(pal.sun);
    hemiLight.groundColor.setHex(pal.ground);
    sunLight.color.setHex(pal.sun);

    const W = cols * T;
    const H = rows * T;

    const groundTex = makeProceduralTexture('ground', pal.ground, pal.groundVar, 'ground', cols / 3, rows / 3);
    const baseGeo = new THREE.PlaneGeometry(W, H);
    baseGeo.rotateX(-Math.PI / 2);
    const baseMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundTex,
      bumpScale: 0.35,
      roughness: 0.92,
      metalness: 0.04,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.set(W / 2, 0, H / 2);
    baseMesh.receiveShadow = true;
    worldGroup.add(baseMesh);

    const pathPos = [], campPos = [], dungPos = [], waterPos = [], rockPos = [], treePos = [];
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        const ch = grid[ty][tx];
        const wx = (tx + 0.5) * T;
        const wz = (ty + 0.5) * T;
        if (ch === 'p') pathPos.push([wx, wz]);
        else if (ch === 'c') campPos.push([wx, wz]);
        else if (ch === 'D') dungPos.push([wx, wz]);
        else if (ch === 'W') waterPos.push([wx, wz]);
        else if (ch === 'R') rockPos.push([wx, wz]);
        else if (ch === 'T') treePos.push([wx, wz]);
      }
    }

    const addInstanced = (positions, geo, mat, yOffset, cast = false, receive = true, scaleJitter = false) => {
      if (!positions.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, positions.length);
      im.castShadow = cast;
      im.receiveShadow = receive;
      const dummy = new THREE.Object3D();
      positions.forEach(([x, z], i) => {
        dummy.position.set(x, yOffset, z);
        if (scaleJitter) {
          const s = 0.85 + ((i * 37) % 30) / 100;
          dummy.scale.set(s, s * (0.9 + ((i * 19) % 35) / 100), s);
          dummy.rotation.y = (i * 1.7) % (Math.PI * 2);
        } else {
          dummy.scale.set(1, 1, 1);
          dummy.rotation.y = 0;
        }
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      worldGroup.add(im);
      return im;
    };

    const flatGeo = new THREE.BoxGeometry(T, 0.65, T);
    const pathTex = makeProceduralTexture('path', pal.path, pal.pathVar, 'noise', 1, 1);
    const stoneTex = makeProceduralTexture('stone', pal.dungeon, '#1a1a22', 'stone', 1, 1);
    const campTex = makeProceduralTexture('camp', pal.camp, '#4a3b32', 'stone', 1, 1);

    addInstanced(pathPos, flatGeo, new THREE.MeshStandardMaterial({ map: pathTex, bumpMap: pathTex, bumpScale: 0.25, roughness: 0.94 }), 0.26);
    addInstanced(campPos, flatGeo, new THREE.MeshStandardMaterial({ map: campTex, bumpMap: campTex, bumpScale: 0.3, roughness: 0.85 }), 0.32);
    addInstanced(dungPos, flatGeo, new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: stoneTex, bumpScale: 0.4, roughness: 0.82 }), 0.28);

    const waterTex = makeProceduralTexture('water', pal.water, '#ffffff', 'water', 2, 2);
    waterMat = new THREE.MeshStandardMaterial({
      map: waterTex,
      color: pal.water,
      emissive: pal.waterEmissive,
      emissiveMap: waterTex,
      emissiveIntensity: themeKey === 'volcano' || themeKey === 'prism' ? 1.15 : 0.45,
      roughness: themeKey === 'volcano' ? 0.45 : 0.15,
      metalness: themeKey === 'volcano' ? 0.1 : 0.6,
    });
    waterMesh = addInstanced(waterPos, new THREE.BoxGeometry(T, 1.2, T), waterMat, -0.15, false, true);

    const rockTex = makeProceduralTexture('rock', pal.rock, '#22262e', 'noise', 1, 1);
    addInstanced(
      rockPos,
      new THREE.DodecahedronGeometry(T * 0.5, 1),
      new THREE.MeshStandardMaterial({ map: rockTex, bumpMap: rockTex, bumpScale: 0.45, roughness: 0.86, flatShading: true }),
      T * 0.32,
      true,
      true,
      true
    );

    if (themeKey === 'volcano' || themeKey === 'prism') {
      addInstanced(
        treePos,
        new THREE.ConeGeometry(T * 0.44, T * 1.9, 5),
        new THREE.MeshStandardMaterial({
          color: 0x261f26,
          emissive: pal.foliage,
          emissiveIntensity: 0.55,
          roughness: 0.35,
          metalness: 0.3,
          flatShading: true,
        }),
        T * 0.9,
        true,
        true,
        true
      );
    } else {
      addInstanced(
        treePos,
        new THREE.CylinderGeometry(1.9, 2.7, 10, 7),
        new THREE.MeshStandardMaterial({ color: pal.trunk, roughness: 0.92 }),
        5,
        true,
        true
      );
      addInstanced(
        treePos,
        new THREE.ConeGeometry(T * 0.58, T * 1.15, 7),
        new THREE.MeshStandardMaterial({ color: pal.foliage, roughness: 0.82, flatShading: true }),
        12.5,
        true,
        true,
        true
      );
      addInstanced(
        treePos,
        new THREE.ConeGeometry(T * 0.42, T * 0.95, 7),
        new THREE.MeshStandardMaterial({ color: pal.foliageAlt, roughness: 0.78, flatShading: true }),
        18.5,
        true,
        true,
        true
      );
    }

    // Wayfarers' Rest Campfire Beacon
    const fireGroup = new THREE.Group();
    fireGroup.position.set(camp.x, 0.5, camp.y);
    const stoneRingGeo = new THREE.DodecahedronGeometry(1.4, 0);
    const stoneRingMat = new THREE.MeshStandardMaterial({ color: 0x6c757d, roughness: 0.9 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const st = new THREE.Mesh(stoneRingGeo, stoneRingMat);
      st.position.set(Math.cos(a) * 6.5, 0.6, Math.sin(a) * 6.5);
      st.scale.set(1.2, 0.7, 1.0);
      fireGroup.add(st);
    }

    flameMesh = new THREE.Mesh(
      new THREE.ConeGeometry(3.4, 8.8, 7),
      new THREE.MeshBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.88 })
    );
    flameMesh.position.y = 4.2;

    flameInnerMesh = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 5.5, 6),
      new THREE.MeshBasicMaterial({ color: 0xfff07c })
    );
    flameInnerMesh.position.y = 3.0;

    fireGroup.add(flameMesh, flameInnerMesh);
    worldGroup.add(fireGroup);

    campLight.position.set(camp.x, 15, camp.y);
    campLight.color.setHex(themeKey === 'volcano' ? 0xff4500 : 0xff8c24);

    // Ambient Atmospheric Motes
    const moteCount = 240;
    const moteGeo = new THREE.BufferGeometry();
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePositions[i * 3] = Math.random() * W;
      motePositions[i * 3 + 1] = 2 + Math.random() * 48;
      motePositions[i * 3 + 2] = Math.random() * H;
    }
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      color: pal.moteColor,
      size: themeKey === 'snow' ? 2.4 : 2.8,
      transparent: true,
      opacity: 0.72,
    });
    ambientMotes = new THREE.Points(moteGeo, moteMat);
    ambientMotes.userData = { W, H, themeKey };
    worldGroup.add(ambientMotes);
  }

  // ---------- Articulated 3D Character & 5 Monster Family Mesh Factories ----------
  const CLASS_COLORS = {
    duelist: 0xd63031,
    mage: 0x8e44ad,
    ranger: 0x27ae60,
    guardian: 0x2980b9,
  };

  function createPlayerMesh(cls) {
    const g = new THREE.Group();
    const color = CLASS_COLORS[cls] || 0x3498db;
    const primaryMat = new THREE.MeshStandardMaterial({ color, roughness: 0.48, metalness: 0.15 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x222733, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.55 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xdce3ea, metalness: 0.78, roughness: 0.22 });

    const legGeo = new THREE.CylinderGeometry(1.1, 0.9, 4.2, 7);
    const leftLeg = new THREE.Mesh(legGeo, darkMat);
    leftLeg.position.set(-1.7, 2.1, 0);
    leftLeg.castShadow = true;

    const rightLeg = new THREE.Mesh(legGeo, darkMat);
    rightLeg.position.set(1.7, 2.1, 0);
    rightLeg.castShadow = true;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.6, 6.2, 8), primaryMat);
    torso.position.y = 7.1;
    torso.castShadow = true;

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.85, 1.1, 8), darkMat);
    belt.position.y = 4.6;

    const head = new THREE.Mesh(new THREE.SphereGeometry(2.7, 12, 10), skinMat);
    head.position.y = 12.2;
    head.castShadow = true;

    const armGeo = new THREE.CylinderGeometry(0.95, 0.85, 4.8, 7);
    const leftArm = new THREE.Group();
    leftArm.position.set(-4.0, 9.2, 0);
    const lArmMesh = new THREE.Mesh(armGeo, skinMat);
    lArmMesh.position.y = -2.0;
    leftArm.add(lArmMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(4.0, 9.2, 0);
    const rArmMesh = new THREE.Mesh(armGeo, skinMat);
    rArmMesh.position.y = -2.0;
    rightArm.add(rArmMesh);

    let orbMesh = null;
    if (cls === 'duelist') {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.7, 11.5), metalMat);
      blade.position.set(0, -4.0, 7.0);
      rightArm.add(blade);
    } else if (cls === 'mage') {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 14.5, 7), new THREE.MeshStandardMaterial({ color: 0x5d4037 }));
      staff.position.set(0, -2.5, 1.5);
      staff.rotation.x = 0.22;
      orbMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), new THREE.MeshBasicMaterial({ color: 0xff9f1c }));
      orbMesh.position.set(0, 5.4, 3.2);
      rightArm.add(staff, orbMesh);
    } else if (cls === 'ranger') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.45, 6, 14, Math.PI), new THREE.MeshStandardMaterial({ color: 0x8d5524 }));
      bow.rotation.y = Math.PI / 2;
      bow.position.set(0, -3.5, 2.2);
      leftArm.add(bow);
    } else {
      const shield = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.5, 5.8), metalMat);
      shield.position.set(-0.6, -3.5, 2.2);
      leftArm.add(shield);
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 9.5), metalMat);
      sword.position.set(0, -4.0, 5.5);
      rightArm.add(sword);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(5.2, 6.4, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.4;

    g.add(leftLeg, rightLeg, torso, belt, head, leftArm, rightArm, ring);
    g.userData = { leftLeg, rightLeg, leftArm, rightArm, orbMesh };
    entityGroup.add(g);
    return g;
  }

  function createEnemyMesh(kind, family) {
    const g = new THREE.Group();
    const isDragon = family === 'dragon';
    const isBoss = isDragon || kind === 'goblin_chief' || kind === 'lich';
    const isElite = kind === 'orc_berserker' || kind === 'undead_knight';
    const scale = isDragon ? 2.5 : (isBoss ? 2.1 : (isElite ? 1.4 : 1.0));

    let mainMat;
    const bodyPivot = new THREE.Group();
    g.add(bodyPivot);

    if (family === 'slime') {
      const slimeCols = {
        slime_green: 0x4cd137,
        slime_blue: 0x00a8ff,
        slime_red: 0xff4757,
        slime_stone: 0x7f8fa6,
        slime_dark: 0x8c7ae6,
      };
      const col = slimeCols[kind] || 0x4cd137;
      mainMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.25,
        roughness: kind === 'slime_stone' ? 0.85 : 0.18,
        transparent: kind !== 'slime_stone',
        opacity: 0.85,
      });
      const outer = new THREE.Mesh(new THREE.SphereGeometry(5.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.68), mainMat);
      outer.scale.set(1.1, 0.9, 1.1);
      outer.position.y = 1.6;
      outer.castShadow = true;
      bodyPivot.add(outer);
    } else if (family === 'elemental') {
      const elemCols = {
        elem_fire: 0xff6b1a,
        elem_water: 0x00a8ff,
        elem_earth: 0x8d6e63,
        elem_wind: 0xa8ff78,
      };
      const col = elemCols[kind] || 0xff6b1a;
      mainMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.7,
        roughness: 0.3,
        flatShading: true,
      });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(4.6, 0), mainMat);
      core.position.y = 7.2;
      core.castShadow = true;
      bodyPivot.add(core);
    } else if (family === 'undead') {
      const col = kind === 'lich' ? 0x6c5ce7 : (kind === 'zombie' ? 0x558b2f : 0xc8d6e5);
      mainMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.65 });
      const ribcage = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.0, 3.4), mainMat);
      ribcage.position.y = 6.2;
      ribcage.castShadow = true;
      const skull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.8, 3.8), mainMat);
      skull.position.y = 11.2;
      bodyPivot.add(ribcage, skull);
    } else if (isDragon) {
      const dragCols = {
        dragon_verdant: 0x2ecc71,
        dragon_frost: 0x74b9ff,
        dragon_inferno: 0xff4757,
      };
      const col = dragCols[kind] || 0xff4757;
      mainMat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.35,
        roughness: 0.45,
        flatShading: true,
      });
      const body = new THREE.Mesh(new THREE.ConeGeometry(5.5, 13, 7), mainMat);
      body.rotation.x = Math.PI / 2;
      body.position.y = 6.5;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6.5, 6), mainMat);
      head.rotation.x = Math.PI / 2;
      head.position.set(0, 9.5, 6.5);
      const wingGeo = new THREE.BoxGeometry(11, 0.5, 5.5);
      const wingL = new THREE.Mesh(wingGeo, mainMat);
      wingL.position.set(-7.5, 9.5, 0);
      wingL.rotation.z = 0.3;
      const wingR = new THREE.Mesh(wingGeo, mainMat);
      wingR.position.set(7.5, 9.5, 0);
      wingR.rotation.z = -0.3;
      bodyPivot.add(body, head, wingL, wingR);
    } else {
      // Goblins & Evolved Orcs
      const baseCol = isBoss ? 0x4f7d2a : (isElite ? 0x833471 : 0x6ab04c);
      mainMat = new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.62 });
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.1, 6.8, 8), mainMat);
      torso.position.y = 5.2;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(2.8, 10, 8), mainMat);
      head.position.y = 10.2;
      bodyPivot.add(torso, head);
    }

    // 3D Health & Poise Bar above enemy
    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(isBoss ? 22 : 11, 1.6),
      new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide })
    );
    hpBg.position.y = isBoss ? 17.5 : 14.5;
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(isBoss ? 21.4 : 10.4, 1.1),
      new THREE.MeshBasicMaterial({ color: 0x2ecc71, side: THREE.DoubleSide })
    );
    hpFill.position.z = 0.05;
    hpBg.add(hpFill);
    g.add(hpBg);

    // Ground Telegraph Circle (for interruptible boss/evolution casts)
    const teleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 1, 32),
      new THREE.MeshBasicMaterial({ color: 0xff4757, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.6;
    teleRing.visible = false;
    fxGroup.add(teleRing);

    g.scale.setScalar(scale);
    g.userData = { mat: mainMat, bodyPivot, hpBg, hpFill, teleRing, isBoss, family, kind };
    entityGroup.add(g);
    return g;
  }

  // ---------- Floating HTML Labels & Damage Popups ----------
  const labelContainer = $('world-labels');

  function makeLabel(clsName, text, color) {
    const el = document.createElement('div');
    el.className = clsName;
    el.textContent = text;
    if (color) el.style.color = color;
    labelContainer.appendChild(el);
    return el;
  }

  function projectToScreen(wx, wy, wz) {
    const v = new THREE.Vector3(wx, wy, wz);
    v.project(camera);
    if (v.z > 1) return null;
    return {
      x: (v.x * 0.5 + 0.5) * innerWidth,
      y: (-v.y * 0.5 + 0.5) * innerHeight,
    };
  }

  // ---------- Visual Effects & Ground Hazards ----------
  const hazardMeshes = [];

  function syncHazards() {
    const list = snap && snap.hz ? snap.hz : [];
    while (hazardMeshes.length < list.length) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.2, 1, 28),
        new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.55;
      fxGroup.add(mesh);
      hazardMeshes.push(mesh);
    }
    for (let i = 0; i < hazardMeshes.length; i++) {
      const mesh = hazardMeshes[i];
      if (i < list.length) {
        const h = list[i];
        mesh.visible = true;
        mesh.position.set(h.x, 0.55, h.y);
        mesh.scale.setScalar(h.r);
        mesh.material.color.set(h.c);
      } else {
        mesh.visible = false;
      }
    }
  }

  function spawnDustPuff(x, z, color = 0xc8bfa8) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 6, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45 })
    );
    mesh.position.set(x + (Math.random() - 0.5) * 3, 0.8, z + (Math.random() - 0.5) * 3);
    fxGroup.add(mesh);
    fxList.push({
      mesh, mat: mesh.material,
      vx: (Math.random() - 0.5) * 6, vy: 5 + Math.random() * 5, vz: (Math.random() - 0.5) * 6,
      age: 0, life: 0.35, grow: 1.5,
    });
  }

  function spawnFx(ev) {
    switch (ev.k) {
      case 'dmg': {
        const el = makeLabel('w-dmg', String(ev.v), ev.c);
        floatLabels.push({ el, x: ev.x, y: 16, z: ev.y, age: 0, life: 0.8 });
        if (shakeEnabled && Math.hypot(ev.x - me.x, ev.y - me.y) < 160) {
          camShake = Math.min(4.5, camShake + 1.5);
        }
        break;
      }
      case 'swing': {
        const geo = new THREE.RingGeometry(ev.r * 0.45, ev.r, 22, 1, -ev.arc / 2, ev.arc);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color: ev.c || '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.88 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(ev.x, 4.5, ev.y);
        mesh.rotation.y = -ev.a;
        fxGroup.add(mesh);
        fxList.push({ mesh, mat, age: 0, life: 0.24, grow: 1.25 });
        break;
      }
      case 'ring':
      case 'dash': {
        const r = ev.r || 14;
        const geo = new THREE.RingGeometry(r * 0.72, r, 28);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({ color: ev.c || '#ffffff', side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(ev.x, 1.5, ev.y);
        fxGroup.add(mesh);
        fxList.push({ mesh, mat, age: 0, life: 0.38, grow: 1.38 });
        if (shakeEnabled && ev.k === 'ring' && Math.hypot(ev.x - me.x, ev.y - me.y) < 180) {
          camShake = Math.min(6.0, camShake + 2.8);
        }
        break;
      }
      case 'death': {
        for (let i = 0; i < 10; i++) {
          const mesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(1.7, 0),
            new THREE.MeshBasicMaterial({ color: ev.c || '#9fe6a0', transparent: true, opacity: 1 })
          );
          mesh.position.set(ev.x, 5, ev.y);
          const a = Math.random() * Math.PI * 2;
          const sp = 28 + Math.random() * 52;
          fxGroup.add(mesh);
          fxList.push({
            mesh, mat: mesh.material,
            vx: Math.cos(a) * sp, vy: 40 + Math.random() * 35, vz: Math.sin(a) * sp,
            spin: 8, age: 0, life: 0.65,
          });
        }
        break;
      }
      case 'msg':
        log(ev.t, ev.c);
        break;
    }
  }

  function updateFx(dt) {
    for (let i = fxList.length - 1; i >= 0; i--) {
      const f = fxList[i];
      f.age += dt;
      const p = f.age / f.life;
      if (p >= 1) {
        fxGroup.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mat.dispose();
        fxList.splice(i, 1);
        continue;
      }
      f.mat.opacity = (1 - p) * (f.baseOpacity || 0.9);
      if (f.grow) f.mesh.scale.setScalar(0.55 + (f.grow - 0.55) * p);
      if (f.spin) {
        f.mesh.rotation.x += f.spin * dt;
        f.mesh.rotation.y += f.spin * dt;
      }
      if (f.vx !== undefined) {
        f.mesh.position.x += f.vx * dt;
        f.mesh.position.y += f.vy * dt;
        f.mesh.position.z += f.vz * dt;
        f.vy -= 125 * dt;
      }
    }

    for (let i = floatLabels.length - 1; i >= 0; i--) {
      const fl = floatLabels[i];
      fl.age += dt;
      fl.y += 20 * dt;
      const p = fl.age / fl.life;
      if (p >= 1) {
        fl.el.remove();
        floatLabels.splice(i, 1);
        continue;
      }
      const scr = projectToScreen(fl.x, fl.y, fl.z);
      if (!scr) {
        fl.el.style.display = 'none';
      } else {
        fl.el.style.display = 'block';
        fl.el.style.left = `${scr.x}px`;
        fl.el.style.top = `${scr.y}px`;
        fl.el.style.opacity = String(1 - p);
      }
    }
  }

  // ---------- Projectiles ----------
  const projMeshes = [];
  const projGeo = new THREE.SphereGeometry(2.1, 10, 10);
  const haloGeo = new THREE.SphereGeometry(3.4, 8, 8);

  function syncProjectiles() {
    const list = snap ? snap.pr : [];
    while (projMeshes.length < list.length) {
      const grp = new THREE.Group();
      const core = new THREE.Mesh(projGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.45 }));
      core.userData.sharedGeo = true;
      halo.userData.sharedGeo = true;
      grp.add(core, halo);
      grp.userData = { halo };
      fxGroup.add(grp);
      projMeshes.push(grp);
    }
    for (let i = 0; i < projMeshes.length; i++) {
      const grp = projMeshes[i];
      if (i < list.length) {
        const pr = list[i];
        grp.visible = true;
        grp.position.set(pr.x, 5.8, pr.y);
        grp.userData.halo.material.color.set(pr.c);
      } else {
        grp.visible = false;
      }
    }
  }

  // ---------- Minimap ----------
  const miniCanvas = $('minimap');
  const mctx = miniCanvas.getContext('2d');
  let miniTerrainImg = null;

  function bakeMinimapTerrain() {
    if (!world) return;
    const off = document.createElement('canvas');
    off.width = world.cols;
    off.height = world.rows;
    const g = off.getContext('2d');
    const pal = THEMES[world.theme] || THEMES.forest;
    const hex = (n) => '#' + n.toString(16).padStart(6, '0');
    for (let y = 0; y < world.rows; y++) {
      for (let x = 0; x < world.cols; x++) {
        const ch = world.grid[y][x];
        if (ch === 'W') g.fillStyle = hex(pal.water);
        else if (ch === 'T') g.fillStyle = hex(pal.foliage);
        else if (ch === 'R') g.fillStyle = hex(pal.rock);
        else if (ch === 'p' || ch === 'c') g.fillStyle = hex(pal.path);
        else if (ch === 'D') g.fillStyle = hex(pal.dungeon);
        else g.fillStyle = hex(pal.ground);
        g.fillRect(x, y, 1, 1);
      }
    }
    miniTerrainImg = off;
  }

  function drawMinimap() {
    if (!miniTerrainImg || !snap) return;
    const w = miniCanvas.width, h = miniCanvas.height;
    mctx.clearRect(0, 0, w, h);
    mctx.drawImage(miniTerrainImg, 0, 0, w, h);
    const sx = w / (world.cols * T);
    const sy = h / (world.rows * T);

    mctx.fillStyle = '#ff9f1c';
    mctx.beginPath();
    mctx.arc(world.camp.x * sx, world.camp.y * sy, 3, 0, Math.PI * 2);
    mctx.fill();

    for (const e of snap.e) {
      mctx.fillStyle = e.b ? '#ff3b3b' : '#ff8a8a';
      mctx.fillRect(e.x * sx - (e.b ? 2.5 : 1.2), e.y * sy - (e.b ? 2.5 : 1.2), e.b ? 5 : 2.5, e.b ? 5 : 2.5);
    }
    for (const p of snap.p) {
      mctx.fillStyle = p.d ? '#ff4757' : (p.id === myId ? '#ffd23f' : '#4fc3f7');
      mctx.beginPath();
      mctx.arc(p.x * sx, p.y * sy, p.id === myId ? 3.2 : 2.4, 0, Math.PI * 2);
      mctx.fill();
    }
  }

  // ---------- Collision & Prediction ----------
  function solidAt(px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) return true;
    const ch = world.grid[ty][tx];
    return ch === 'T' || ch === 'W' || ch === 'R';
  }

  function blocked(x, y, r) {
    return solidAt(x - r, y - r) || solidAt(x + r, y - r) ||
      solidAt(x - r, y + r) || solidAt(x + r, y + r);
  }

  function readInput() {
    let dx = 0, dy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    return { dx, dy };
  }

  function predict(dt, sp) {
    if (sp.st && (sp.st.includes('stun') || sp.st.includes('freeze') || sp.st.includes('root'))) return;
    const d = readInput();
    if (!d.dx && !d.dy) return;
    const l = Math.hypot(d.dx, d.dy);
    const slowMult = sp.st && sp.st.includes('slow') ? 0.55 : 1.0;
    const step = classes[sp.c].speed * slowMult * dt;
    const mx = (d.dx / l) * step, my = (d.dy / l) * step;
    if (!blocked(me.x + mx, me.y, 5)) me.x += mx;
    if (!blocked(me.x, me.y + my, 5)) me.y += my;

    stepTimer += dt;
    if (stepTimer > 0.24) {
      stepTimer = 0;
      spawnDustPuff(me.x, me.y);
    }
  }

  function updateAim() {
    if (mouse.moved) {
      raycaster.setFromCamera({ x: mouse.ndcX, y: mouse.ndcY }, camera);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(groundPlane, hit)) {
        mouse.aim = Math.atan2(hit.z - me.y, hit.x - me.x);
      }
    } else {
      const d = readInput();
      if (d.dx || d.dy) mouse.aim = Math.atan2(d.dy, d.dx);
    }
  }

  // ---------- Networking ----------
  function send(t, extra = {}) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t, aim: mouse.aim, ...extra }));
  }

  let selfMesh = null;
  let selfTag = null;

  function cleanupEntities() {
    for (const v of views.p.values()) {
      entityGroup.remove(v.mesh);
      v.tag.remove();
    }
    for (const v of views.e.values()) {
      entityGroup.remove(v.mesh);
      if (v.mesh.userData.teleRing) fxGroup.remove(v.mesh.userData.teleRing);
    }
    views.p.clear();
    views.e.clear();
    if (selfMesh) { entityGroup.remove(selfMesh); selfMesh = null; }
    if (selfTag) { selfTag.remove(); selfTag = null; }
  }

  function connect(name, cls, pathId, mapId) {
    $('status').textContent = 'Entering shattered realm...';
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name, cls, path: pathId, map: mapId }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'welcome') onWelcome(m);
      else if (m.t === 's' && playing) onSnapshot(m);
      else if (m.t === 'error') $('status').textContent = m.msg;
    };
    ws.onclose = () => {
      playing = false;
      cleanupEntities();
      $('hud').classList.add('hidden');
      $('settings-modal').classList.add('hidden');
      $('menu').classList.remove('hidden');
      $('status').textContent = 'Disconnected from server.';
      refreshMapPopulations();
    };
  }

  function onWelcome(m) {
    cleanupEntities();
    world = {
      id: m.mapId, name: m.mapName, theme: m.theme, grid: m.map,
      cols: m.cols, rows: m.rows, tile: m.tile, camp: m.camp,
    };
    classes = m.classes;
    myId = m.id;
    me.x = m.camp.x;
    me.y = m.camp.y;
    build3DWorld(world.grid, world.cols, world.rows, world.camp, world.theme);
    bakeMinimapTerrain();
    playing = true;
    $('status').textContent = '';
    $('menu').classList.add('hidden');
    $('hud').classList.remove('hidden');
    $('hud-map-name').textContent = world.name;
    $('lbl-atk').textContent = 'Primary Attack';
  }

  function onSnapshot(s) {
    snap = s;
    const mine = s.p.find((p) => p.id === myId);
    if (mine) {
      if (!selfMesh) {
        selfMesh = createPlayerMesh(mine.c);
        selfTag = makeLabel('w-tag', mine.n, '#ffd23f');
      }
      if (mine.d) {
        me.x = mine.x;
        me.y = mine.y;
      } else {
        const dx = mine.x - me.x, dy = mine.y - me.y;
        const k = Math.hypot(dx, dy) > 120 ? 1 : 0.3;
        me.x += dx * k;
        me.y += dy * k;
      }
      updateHud(mine);
    }

    const seenP = new Set();
    for (const p of s.p) {
      if (p.id === myId) continue;
      seenP.add(p.id);
      let v = views.p.get(p.id);
      if (!v) {
        v = {
          x: p.x, y: p.y, tx: p.x, ty: p.y, d: p,
          mesh: createPlayerMesh(p.c),
          tag: makeLabel('w-tag', p.n, '#ffffff'),
        };
        views.p.set(p.id, v);
      }
      v.tx = p.x;
      v.ty = p.y;
      v.d = p;
    }
    for (const [id, v] of views.p.entries()) {
      if (!seenP.has(id)) {
        entityGroup.remove(v.mesh);
        v.tag.remove();
        views.p.delete(id);
      }
    }

    const seenE = new Set();
    let nearbyBoss = null;
    for (const e of s.e) {
      seenE.add(e.id);
      let v = views.e.get(e.id);
      if (!v) {
        v = {
          x: e.x, y: e.y, tx: e.x, ty: e.y, d: e,
          mesh: createEnemyMesh(e.k, e.fm),
        };
        views.e.set(e.id, v);
      }
      v.tx = e.x;
      v.ty = e.y;
      v.d = e;
      if (e.b && Math.hypot(e.x - me.x, e.y - me.y) < 230) nearbyBoss = e;
    }
    for (const [id, v] of views.e.entries()) {
      if (!seenE.has(id)) {
        entityGroup.remove(v.mesh);
        if (v.mesh.userData.teleRing) fxGroup.remove(v.mesh.userData.teleRing);
        views.e.delete(id);
      }
    }

    const bossBar = $('boss-bar');
    if (nearbyBoss) {
      bossBar.classList.remove('hidden');
      $('boss-name').textContent = (nearbyBoss.n || 'BOSS').toUpperCase();
      $('boss-phase').textContent = nearbyBoss.ex
        ? `PHASE ${nearbyBoss.ph} — EXPOSED!`
        : `PHASE ${nearbyBoss.ph || 1}`;
      $('boss-hp').style.width = `${Math.max(0, (nearbyBoss.hp / nearbyBoss.mh) * 100)}%`;
    } else {
      bossBar.classList.add('hidden');
    }

    for (const ev of s.ev) spawnFx(ev);
    renderRoster(s.p);
    drawMinimap();
  }

  // ---------- Scene & Animation ----------
  function animatePlayerLimbs(mesh, moving, phaseOffset = 0) {
    const { leftLeg, rightLeg, leftArm, rightArm, orbMesh } = mesh.userData;
    if (!leftLeg) return;
    if (moving) {
      const swing = Math.sin(time * 15 + phaseOffset) * 0.65;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.6;
      rightArm.rotation.x = swing * 0.5 - 0.35;
    } else {
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = Math.sin(time * 2.5 + phaseOffset) * 0.06;
      rightArm.rotation.x = -0.25 + Math.cos(time * 2.5 + phaseOffset) * 0.06;
    }
    if (orbMesh) {
      orbMesh.rotation.y = time * 3.5;
      orbMesh.position.y = 5.4 + Math.sin(time * 4) * 0.35;
    }
  }

  function updateScene(dt) {
    if (waterMat && waterMat.map) {
      waterMat.map.offset.x = (time * 0.06) % 1;
      waterMat.map.offset.y = Math.sin(time * 0.8) * 0.04;
    }
    if (waterMesh) waterMesh.position.y = -0.15 + Math.sin(time * 2.5) * 0.22;
    if (flameMesh) {
      const s = 0.88 + Math.sin(time * 16) * 0.16;
      flameMesh.scale.set(s, 0.85 + Math.cos(time * 14) * 0.25, s);
      if (flameInnerMesh) flameInnerMesh.scale.set(s * 0.9, 0.9 + Math.sin(time * 20) * 0.2, s * 0.9);
      campLight.intensity = 2.6 + Math.sin(time * 18) * 0.45;
    }

    if (ambientMotes) {
      const pos = ambientMotes.geometry.attributes.position;
      const { W, H, themeKey } = ambientMotes.userData;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i);
        if (themeKey === 'snow') {
          y -= 10 * dt;
          if (y < 1) y = 48;
          pos.setX(i, (pos.getX(i) + Math.sin(time + i) * 4 * dt + W) % W);
        } else if (themeKey === 'volcano') {
          y += 12 * dt;
          if (y > 50) y = 1;
        } else {
          y += Math.sin(time * 2 + i) * 2.5 * dt;
        }
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
    }

    if (!playing || !snap) {
      const cx = (60 * T) / 2;
      const cz = (40 * T) / 2;
      const r = 260;
      camera.position.set(cx + Math.cos(time * 0.14) * r, 210, cz + Math.sin(time * 0.14) * r);
      camera.lookAt(cx, 0, cz);
      return;
    }

    const k = 1 - Math.exp(-dt * 14);
    const mine = snap.p.find((p) => p.id === myId);

    if (mine && selfMesh) {
      const moving = !!(readInput().dx || readInput().dy) && !mine.d;
      const bob = moving ? Math.abs(Math.sin(time * 15)) * 1.3 : 0;
      selfMesh.position.set(me.x, bob, me.y);
      selfMesh.rotation.y = -mouse.aim + Math.PI / 2;
      selfMesh.rotation.z = mine.d ? Math.PI / 2 : 0;
      selfMesh.visible = !(mine.iv && Math.floor(time * 20) % 2);
      animatePlayerLimbs(selfMesh, moving, 0);

      const scr = projectToScreen(me.x, 18.5, me.y);
      if (scr) {
        selfTag.style.display = 'block';
        selfTag.style.left = `${scr.x}px`;
        selfTag.style.top = `${scr.y}px`;
      } else {
        selfTag.style.display = 'none';
      }
    }

    let idx = 1;
    for (const v of views.p.values()) {
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      const moving = Math.hypot(v.tx - v.x, v.ty - v.y) > 0.5 && !v.d.d;
      const bob = moving ? Math.abs(Math.sin(time * 15 + idx)) * 1.3 : 0;
      v.mesh.position.set(v.x, bob, v.y);
      v.mesh.rotation.y = -v.d.a + Math.PI / 2;
      v.mesh.rotation.z = v.d.d ? Math.PI / 2 : 0;
      animatePlayerLimbs(v.mesh, moving, idx++);

      const scr = projectToScreen(v.x, 18.5, v.y);
      if (scr) {
        v.tag.style.display = 'block';
        v.tag.textContent = v.d.d ? `${v.d.n} [DOWNED — Stand near to revive]` : v.d.n;
        v.tag.style.color = v.d.d ? '#ff7675' : '#ffffff';
        v.tag.style.left = `${scr.x}px`;
        v.tag.style.top = `${scr.y}px`;
      } else {
        v.tag.style.display = 'none';
      }
    }

    for (const v of views.e.values()) {
      v.x += (v.tx - v.x) * k;
      v.y += (v.ty - v.y) * k;
      const moving = Math.hypot(v.tx - v.x, v.ty - v.y) > 0.5;
      const bob = moving ? Math.abs(Math.sin(time * 12)) * 1.2 : 0;
      v.mesh.position.set(v.x, bob, v.y);

      const { mat, bodyPivot, hpBg, hpFill, teleRing, family } = v.mesh.userData;
      if (family === 'elemental') {
        bodyPivot.rotation.y = time * 1.8;
        bodyPivot.position.y = Math.sin(time * 3.5) * 1.2;
      } else if (family === 'slime') {
        const squash = 1 + Math.sin(time * 7) * 0.12;
        bodyPivot.scale.set(squash, 1 / squash, squash);
        bodyPivot.rotation.y = v.d.f < 0 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        bodyPivot.rotation.y = v.d.f < 0 ? -Math.PI / 2 : Math.PI / 2;
      }

      if (v.d.h) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.95;
      } else if (v.d.ex) {
        mat.emissive.setHex(0x4fc3f7);
        mat.emissiveIntensity = 0.85;
      } else {
        mat.emissiveIntensity = family === 'elemental' ? 0.65 : (family === 'slime' ? 0.25 : 0.15);
      }

      // Telegraph ground ring rendering
      if (v.d.cast) {
        teleRing.visible = true;
        teleRing.position.set(v.d.cast.x, 0.65, v.d.cast.y);
        teleRing.scale.setScalar(v.d.cast.r * Math.max(0.15, v.d.cast.p));
      } else {
        teleRing.visible = false;
      }

      hpBg.lookAt(camera.position);
      const ratio = Math.max(0, Math.min(1, v.d.hp / v.d.mh));
      hpBg.visible = ratio < 1;
      hpFill.scale.x = Math.max(0.001, ratio);
    }

    syncProjectiles();
    syncHazards();

    camShake = Math.max(0, camShake - dt * 18);
    const sx = camShake && shakeEnabled ? (Math.random() - 0.5) * camShake : 0;
    const sz = camShake && shakeEnabled ? (Math.random() - 0.5) * camShake : 0;

    const camDistY = 165 * camZoomMult;
    const camDistZ = 145 * camZoomMult;
    camera.position.lerp(new THREE.Vector3(me.x + sx, camDistY, me.y + camDistZ + sz), 1 - Math.exp(-dt * 10));
    camera.lookAt(me.x + sx * 0.5, 4, me.y + sz * 0.5);

    sunLight.position.set(me.x + 120, 220, me.y + 100);
    sunLight.target.position.set(me.x, 0, me.y);
    sunLight.target.updateMatrixWorld();
  }

  // ---------- HUD Updates ----------
  function updateHud(m) {
    const c = classes[m.c];
    const pInfo = c && c.paths ? c.paths[m.pt] : null;
    $('s-name').textContent = `${m.n} (${pInfo ? pInfo.name : c.name})`;
    $('s-lvl').textContent = `LV ${m.l}`;
    $('s-hp').style.width = `${Math.max(0, Math.min(100, (100 * m.hp) / m.mh))}%`;
    $('s-hptxt').textContent = m.sh > 0 ? `${m.hp}+${m.sh} / ${m.mh}` : `${m.hp} / ${m.mh}`;
    const xpPct = Math.round((100 * m.xp) / m.nx);
    $('s-xp').style.width = `${Math.max(0, Math.min(100, xpPct))}%`;
    $('s-xptxt').textContent = `XP ${xpPct}%`;

    // Color-blind-friendly Status Effect Badges
    const badgeBox = $('status-badges');
    badgeBox.innerHTML = '';
    for (const st of (m.st || [])) {
      const meta = STATUS_META[st] || { icon: '!', label: st.toUpperCase(), col: '#ffffff' };
      const pill = document.createElement('span');
      pill.className = 'st-pill';
      pill.style.borderColor = meta.col;
      pill.style.color = meta.col;
      pill.textContent = cbIconsEnabled ? `${meta.icon} ${meta.label}` : meta.label;
      badgeBox.appendChild(pill);
    }

    if (pInfo) {
      $('lbl-s1').textContent = pInfo.s1Name;
      $('lbl-s2').textContent = pInfo.s2Name;
      $('btn-atk-cd').style.height = `${Math.max(0, Math.min(100, (100 * m.at) / pInfo.atkCd))}%`;
      $('btn-s1-cd').style.height = `${Math.max(0, Math.min(100, (100 * m.s1) / pInfo.s1Cd))}%`;
      $('btn-s2-cd').style.height = `${Math.max(0, Math.min(100, (100 * m.s2) / pInfo.s2Cd))}%`;
    }

    const dv = $('death');
    if (m.d) {
      dv.textContent = m.rv > 0
        ? `REVIVING... ${Math.round(m.rv * 100)}%`
        : `DOWNED — Respawning in ${m.rs}s (Allies can revive you!)`;
      dv.classList.remove('hidden');
    } else {
      dv.classList.add('hidden');
    }
  }

  function renderRoster(list) {
    $('party-count').textContent = String(list.length);
    const ul = $('players');
    ul.innerHTML = '';
    for (const p of list) {
      const li = document.createElement('li');
      const cname = classes[p.c] ? classes[p.c].name : p.c;
      li.innerHTML = `<span>${p.n} <small>(${cname})</small></span><span>${p.d ? 'DOWN' : 'Lv' + p.l}</span>`;
      if (p.id === myId) li.className = 'me';
      ul.appendChild(li);
    }
  }

  function log(text, color) {
    const box = $('log');
    const d = document.createElement('div');
    d.textContent = text;
    if (color) d.style.borderLeftColor = color;
    box.appendChild(d);
    while (box.children.length > 5) box.firstChild.remove();
    setTimeout(() => d.remove(), 7500);
  }

  // ---------- Menu Interactions ----------
  let chosenCls = 'duelist';
  let chosenPath = 'daggers';
  let chosenMap = 'greenwood';

  function populatePathDropdown(cls) {
    const sel = $('path-select');
    const desc = $('path-desc');
    const list = PATH_CATALOG[cls] || [];
    sel.innerHTML = '';
    for (const item of list) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.name;
      sel.appendChild(opt);
    }
    chosenPath = list[0] ? list[0].id : '';
    desc.textContent = list[0] ? list[0].desc : '';
  }

  $('path-select').onchange = (e) => {
    chosenPath = e.target.value;
    const item = (PATH_CATALOG[chosenCls] || []).find((x) => x.id === chosenPath);
    $('path-desc').textContent = item ? item.desc : '';
  };

  function loadMenuPreview(mapId) {
    const cols = 60, rows = 40;
    const grid = Array.from({ length: rows }, (_, y) =>
      Array.from({ length: cols }, (_, x) =>
        (x === 0 || y === 0 || x === cols - 1 || y === rows - 1 ? 'T' : 'g')
      )
    );
    const themeMap = {
      greenwood: 'forest',
      hollowmere: 'graveyard',
      prismfall: 'prism',
      ironfang: 'snow',
      ashencrown: 'volcano',
    };
    const theme = themeMap[mapId] || 'forest';
    for (let i = 0; i < 65; i++) {
      const rx = 3 + ((i * 17) % (cols - 6));
      const ry = 3 + ((i * 29) % (rows - 6));
      grid[ry][rx] = i % 3 === 0 ? 'R' : 'T';
    }
    for (let y = 17; y <= 23; y++) {
      for (let x = 27; x <= 33; x++) grid[y][x] = 'c';
    }
    build3DWorld(grid, cols, rows, { x: 30 * T, y: 20 * T }, theme);
  }

  async function refreshMapPopulations() {
    try {
      const res = await fetch('/api/maps');
      const maps = await res.json();
      for (const m of maps) {
        const pill = $(`pop-${m.id}`);
        if (pill) pill.textContent = `${m.players} / ${m.max}`;
      }
    } catch { /* ignore */ }
  }

  document.querySelectorAll('.cls').forEach((b) => {
    b.onclick = () => {
      chosenCls = b.dataset.cls;
      document.querySelectorAll('.cls').forEach((x) => x.classList.toggle('sel', x === b));
      populatePathDropdown(chosenCls);
    };
  });

  document.querySelectorAll('.map-card').forEach((b) => {
    b.onclick = () => {
      chosenMap = b.dataset.map;
      document.querySelectorAll('.map-card').forEach((x) => x.classList.toggle('sel', x === b));
      if (!playing) loadMenuPreview(chosenMap);
    };
  });

  populatePathDropdown(chosenCls);
  $('name').value = 'Adventurer' + Math.floor(Math.random() * 900 + 100);
  $('join').onclick = () => {
    const name = ($('name').value.trim() || 'Adventurer').slice(0, 14);
    connect(name, chosenCls, chosenPath, chosenMap);
  };
  $('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('join').click(); });

  // HUD & Settings Controls
  $('btn-atk').onclick = () => { if (playing) send('atk'); };
  $('btn-s1').onclick = () => { if (playing) send('s1'); };
  $('btn-s2').onclick = () => { if (playing) send('s2'); };
  $('btn-settings').onclick = () => $('settings-modal').classList.toggle('hidden');
  $('btn-resume').onclick = () => $('settings-modal').classList.add('hidden');
  $('btn-leave').onclick = () => { if (ws) ws.close(); };

  $('cam-zoom').oninput = (e) => { camZoomMult = parseFloat(e.target.value); };
  $('toggle-shadows').onchange = (e) => { renderer.shadowMap.enabled = e.target.checked; };
  $('toggle-shake').onchange = (e) => { shakeEnabled = e.target.checked; };
  $('toggle-cb').onchange = (e) => { cbIconsEnabled = e.target.checked; };

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && playing) {
      $('settings-modal').classList.toggle('hidden');
      return;
    }
    if (!playing || document.activeElement === $('name')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyJ') send('atk');
    if (e.code === 'KeyK' || e.code === 'Space') send('s1');
    if (e.code === 'KeyE' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') send('s2');
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  renderer.domElement.addEventListener('mousemove', (e) => {
    mouse.ndcX = (e.clientX / innerWidth) * 2 - 1;
    mouse.ndcY = -(e.clientY / innerHeight) * 2 + 1;
    mouse.moved = true;
  });
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (!playing) return;
    if (e.button === 2) send('s1');
    else if (e.button === 1) send('s2');
    else if (e.button === 0) send('atk');
  });
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  setInterval(() => {
    if (!playing) return;
    const d = readInput();
    send('in', { dx: d.dx, dy: d.dy });
  }, 50);

  // Boot
  loadMenuPreview(chosenMap);
  refreshMapPopulations();
  setInterval(() => { if (!playing) refreshMapPopulations(); }, 5000);

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;

    if (playing && snap) {
      const mine = snap.p.find((p) => p.id === myId);
      if (mine && !mine.d) predict(dt, mine);
      updateAim();
    }
    updateFx(dt);
    updateScene(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();