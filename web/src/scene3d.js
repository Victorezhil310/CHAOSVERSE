import * as THREE from 'three';
import { CHARACTERS, SKINS, HATS, EFFECTS, WORLD_THEMES } from './state.js';
import { sound } from './audio.js';

export class Chaosverse3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#1d4ed8');
    this.scene.fog = new THREE.FogExp2('#38bdf8', 0.008);

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 260);
    this.mode = 'menu'; // 'idle' | 'menu' | 'character' | 'play'
    this.playModeId = 'chaos_island';
    this.currentStage = 1;
    this.paused = false;

    this.input = { x: 0, y: 0 };
    this.keys = new Set();
    this._raf = null;
    this._clock = new THREE.Clock();
    this._worldGroup = new THREE.Group();
    this.scene.add(this._worldGroup);

    this._particles = [];
    this._slashArcs = [];
    this._shockwaves = [];
    this._wormTail = [];
    this._shake = 0;

    this._hudCb = null;
    this._endCb = null;
    this._eventCb = null;
    this._puzzleCb = null;
    this._floatCb = null;
    this._minimapCanvas = null;

    this._setupLights();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#1e293b', 1.35);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.65);
    sun.position.set(18, 34, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const d = 32;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);
  }

  resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(480, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w > h ? 48 : 58;
    this.camera.updateProjectionMatrix();
  }

  setQuality(q) {
    const dpr = q === 'Low' ? 1 : q === 'Medium' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = q !== 'Low';
  }

  _onKey(e, down) {
    const k = e.key.toLowerCase();
    if (down) {
      this.keys.add(k);
      if (k === ' ') this.triggerJump();
      if (k === 'e' || k === 'shift') this.triggerDash();
      if (k === 'q' || k === 'f') this.triggerAbility();
    } else {
      this.keys.delete(k);
    }
  }

  setJoystick(x, y) {
    this.input.x = x;
    this.input.y = y;
  }

  triggerJump() {
    if (this.mode !== 'play' || !this._player || this.paused) return;
    if (this._player.onGround) {
      this._player.vy = this.playModeId === 'glitch_race' ? 14.5 : 11.8;
      this._player.onGround = false;
      this._player.flipAngle = 0.01;
      sound.jump();
      this._spawnBurst(this._player.mesh.position, '#38bdf8', 8);
    }
  }

  triggerDash() {
    if (this.mode !== 'play' || !this._player || this.paused) return;
    if (this._player.dashCd <= 0) {
      this._player.dashTimer = 0.28;
      this._player.dashCd = 1.0;
      sound.dash();
      this._spawnBurst(this._player.mesh.position, '#fde047', 12);
    }
  }

  triggerAbility() {
    if (this.mode !== 'play' || !this._player || this.paused) return;
    if (this._player.abilityCd <= 0) {
      this._player.swingIndex = (this._player.swingIndex + 1) % 3;
      this._player.abilityTimer = 0.32;
      this._player.abilityCd = 0.48;
      sound.hit();
      this._spawnSlashArc(this._player.swingIndex === 2);
      this._performAttack(this._player.swingIndex === 2);
    }
  }

  _projectToScreen(pos) {
    const v = pos.clone().add(new THREE.Vector3(0, 1.8, 0)).project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight
    };
  }

  _emitFloat(pos, text, color = '#fde047') {
    if (!this._floatCb) return;
    const pt = this._projectToScreen(pos);
    this._floatCb(pt.x, pt.y, text, color);
  }

  _clearWorld() {
    this._particles = [];
    this._slashArcs = [];
    this._shockwaves = [];
    this._wormTail = [];
    while (this._worldGroup.children.length > 0) {
      this._worldGroup.remove(this._worldGroup.children[0]);
    }
  }

  setIdle() {
    this.mode = 'idle';
    this.paused = false;
    this._clearWorld();
    this.renderer.clear();
  }

  _spawnBurst(pos, color, count = 10) {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pos.x, pos.y + 0.6, pos.z);
      this._worldGroup.add(m);
      this._particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6.5,
        vy: 3.0 + Math.random() * 5.0,
        vz: (Math.random() - 0.5) * 6.5,
        life: 0.48
      });
    }
  }

  _spawnSlashArc(isSpin) {
    if (!this._player) return;
    const arcGeo = isSpin
      ? new THREE.RingGeometry(1.1, 3.0, 28, 1, 0, Math.PI * 2)
      : new THREE.RingGeometry(1.0, 2.5, 18, 1, -1.0, 2.0);
    const arcMat = new THREE.MeshBasicMaterial({
      color: isSpin ? '#fde047' : '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95
    });
    const arc = new THREE.Mesh(arcGeo, arcMat);
    arc.rotation.x = -Math.PI / 2;
    arc.rotation.z = -this._player.mesh.rotation.y + Math.PI / 2;
    arc.position.copy(this._player.mesh.position).add(new THREE.Vector3(0, 0.9, 0));
    this._worldGroup.add(arc);
    this._slashArcs.push({ mesh: arc, life: 0.25 });
  }

  buildHeroMesh(profile) {
    const ch = CHARACTERS.find((c) => c.id === profile.currentCharacter) || CHARACTERS[0];
    const sk = SKINS.find((s) => s.id === profile.currentSkin) || SKINS[0];
    const hat = HATS.find((h) => h.id === profile.currentHat) || HATS[0];
    const eff = EFFECTS.find((e) => e.id === profile.currentEffect) || EFFECTS[0];

    const root = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: sk.armor, roughness: 0.32, metalness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: sk.trim, roughness: 0.22, metalness: 0.72 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: ch.cloak, roughness: 0.55 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: ch.color, roughness: 0.42 });
    const faceMat = new THREE.MeshStandardMaterial({ color: '#090d1f', roughness: 0.85 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: eff.color });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.92, 14), bodyMat);
    torso.position.y = 0.72;
    torso.castShadow = true;
    root.add(torso);

    // Shoulder Pauldrons
    const pauldronGeo = new THREE.SphereGeometry(0.24, 10, 10);
    const pL = new THREE.Mesh(pauldronGeo, trimMat);
    pL.position.set(-0.52, 1.08, 0);
    const pR = pL.clone();
    pR.position.x = 0.52;
    root.add(pL, pR);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.5, 0.16, 14), trimMat);
    belt.position.y = 0.48;
    root.add(belt);

    // Cape
    const capeGroup = new THREE.Group();
    capeGroup.position.set(0, 1.15, -0.25);
    const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.96, 0.07), trimMat);
    capeTrim.position.set(0, -0.46, -0.1);
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.88, 0.1), cloakMat);
    cape.position.set(0, -0.45, -0.11);
    capeGroup.add(capeTrim, cape);
    capeGroup.rotation.x = 0.26;
    root.add(capeGroup);
    root.userData.cape = capeGroup;

    // Head + Glowing Eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 16), hoodMat);
    head.position.y = 1.48;
    head.castShadow = true;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), faceMat);
    face.position.set(0, 1.46, 0.19);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
    eyeL.position.set(-0.13, 1.49, 0.49);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.13;
    root.add(head, face, eyeL, eyeR);

    // Crown / Visor / Horns
    const hatMat = new THREE.MeshStandardMaterial({ color: hat.color, metalness: 0.65, roughness: 0.2 });
    if (hat.id === 'visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.2), hatMat);
      visor.position.set(0, 1.5, 0.44);
      root.add(visor);
    } else {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.26, 6), hatMat);
      crown.position.y = 1.98;
      root.add(crown);
    }

    // Sword Arm
    const swordGroup = new THREE.Group();
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8), trimMat);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.05), new THREE.MeshBasicMaterial({ color: eff.color }));
    blade.position.y = 0.68;
    swordGroup.add(hilt, blade);
    swordGroup.position.set(0.62, 0.94, 0.24);
    swordGroup.rotation.set(0.55, 0, -0.35);
    root.add(swordGroup);
    root.userData.sword = swordGroup;

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.14, 0.13, 0.44, 8);
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.18, 0.22, 0);
    const legR = legL.clone();
    legR.position.x = 0.18;
    root.add(legL, legR);
    root.userData.legL = legL;
    root.userData.legR = legR;

    // Companion Pet
    const pet = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: ch.petColor || '#38bdf8' })
    );
    pet.position.set(-0.95, 1.65, -0.2);
    root.add(pet);
    root.userData.pet = pet;

    return root;
  }

  _buildIslandDiorama(themeId, stage, forPlay = true) {
    const theme = WORLD_THEMES.find((t) => t.id === themeId) || WORLD_THEMES[(stage - 1) % WORLD_THEMES.length];
    this.scene.background = new THREE.Color(theme.sky);
    this.scene.fog = new THREE.FogExp2(theme.fog, 0.0085);

    const world = new THREE.Group();

    const sea = new THREE.Mesh(
      new THREE.CylinderGeometry(72, 72, 0.4, 48),
      new THREE.MeshStandardMaterial({ color: theme.sea, roughness: 0.18, metalness: 0.15 })
    );
    sea.position.y = -1.0;
    world.add(sea);

    if (forPlay && this.playModeId === 'glitch_race') {
      // Elevated Cyber Parkour Track!
      const deckMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.35 });
      const neonMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.6, 7.2), deckMat);
        seg.position.set(0, 0.2, 16 - i * 7.8);
        seg.receiveShadow = true;
        const edge = new THREE.Mesh(new THREE.BoxGeometry(7.7, 0.12, 7.2), neonMat);
        edge.position.set(0, 0.45, 16 - i * 7.8);
        world.add(seg, edge);
      }
      // Finish Arch
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.32, 10, 24, Math.PI),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.7 })
      );
      arch.position.set(0, 0.6, -24);
      world.add(arch);
    } else {
      const grassMat = new THREE.MeshStandardMaterial({ color: theme.grass, roughness: 0.8 });
      const rockMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 });

      // Sculpted South & North Islands with rocky undersides
      const southLand = new THREE.Mesh(new THREE.CylinderGeometry(22, 19, 1.8, 32), grassMat);
      southLand.position.set(0, -0.45, 9);
      southLand.receiveShadow = true;
      const southRock = new THREE.Mesh(new THREE.ConeGeometry(19, 7, 16), rockMat);
      southRock.rotation.x = Math.PI;
      southRock.position.set(0, -4.8, 9);

      const northLand = new THREE.Mesh(new THREE.CylinderGeometry(19, 17, 1.8, 32), grassMat);
      northLand.position.set(0, -0.45, -16);
      northLand.receiveShadow = true;
      world.add(southLand, southRock, northLand);

      // Road & Bridge
      const roadMat = new THREE.MeshStandardMaterial({ color: theme.road, roughness: 0.85 });
      const pathSouth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 24), roadMat);
      pathSouth.position.set(0, 0.48, 9);
      const pathNorth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 18), roadMat);
      pathNorth.position.set(0, 0.48, -16);
      world.add(pathSouth, pathNorth);

      const woodMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.35, 8.6), woodMat);
      bridge.position.set(0, 0.78, -3.5);
      world.add(bridge);

      // Trees
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f' });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a' });
      [[-11, 14], [11, 12], [-12, 3], [12, 2], [-10, -14], [10, -15]].forEach(([x, z]) => {
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 2.2, 8), trunkMat);
        trunk.position.y = 1.4;
        const top = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 12), leafMat);
        top.position.y = 3.2;
        tree.add(trunk, top);
        tree.position.set(x, 0, z);
        world.add(tree);
      });

      // Castle
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 });
      const roofMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 });
      const keep = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.0, 5.2), stoneMat);
      keep.position.set(0, 3.2, -25);
      world.add(keep);
      [[-3.6, -22.5], [3.6, -22.5], [-3.6, -27.5], [3.6, -27.5]].forEach(([tx, tz]) => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 7.8, 12), stoneMat);
        tower.position.set(tx, 4.1, tz);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 12), roofMat);
        roof.position.set(tx, 9.2, tz);
        world.add(tower, roof);
      });
    }

    // Floating Clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    this._clouds = [];
    for (let i = 0; i < 8; i++) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 10), cloudMat);
      cl.scale.set(2.0, 0.7, 1.2);
      const ang = (i / 8) * Math.PI * 2;
      cl.position.set(Math.cos(ang) * 35, 9 + (i % 3) * 2.5, Math.sin(ang) * 35);
      world.add(cl);
      this._clouds.push(cl);
    }

    return { world, theme };
  }

  showMenuScene(profile) {
    this.mode = 'menu';
    this.paused = false;
    this._clearWorld();
    const { world } = this._buildIslandDiorama(profile.currentTheme, profile.currentStage || 1, false);
    this._worldGroup.add(world);

    const hero = this.buildHeroMesh(profile);
    hero.position.set(0, 0.52, 6.5);
    hero.scale.setScalar(1.35);
    this._worldGroup.add(hero);
    this._menuHero = hero;

    this.camera.position.set(0, 5.8, 16.5);
    this.camera.lookAt(0, 2.2, -4);
  }

  showCharacterScene(profile) {
    this.mode = 'character';
    this.paused = false;
    this._clearWorld();
    const theme = WORLD_THEMES.find((t) => t.id === profile.currentTheme) || WORLD_THEMES[0];
    this.scene.background = new THREE.Color(theme.sky);
    this.scene.fog = new THREE.FogExp2(theme.fog, 0.02);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.2, 0.45, 28),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.25 })
    );
    ped.position.y = -0.25;
    const rune = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.07, 10, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    rune.rotation.x = Math.PI / 2;
    rune.position.y = 0.02;
    this._worldGroup.add(ped, rune);

    const hero = this.buildHeroMesh(profile);
    hero.scale.setScalar(1.38);
    this._worldGroup.add(hero);
    this._previewHero = hero;

    this.camera.position.set(0, 2.1, 5.4);
    this.camera.lookAt(0, 1.35, 0);
  }

  startMatch(modeId, profile, stage = 1, { onHud, onEnd, onEvent, onPuzzle, onFloatText, minimapCanvas }) {
    this.mode = 'play';
    this.paused = false;
    this.playModeId = modeId;
    this.currentStage = stage;
    this._hudCb = onHud;
    this._endCb = onEnd;
    this._eventCb = onEvent;
    this._puzzleCb = onPuzzle;
    this._floatCb = onFloatText;
    this._minimapCanvas = minimapCanvas;
    this._clearWorld();

    const { world, theme } = this._buildIslandDiorama(profile.currentTheme, stage, true);
    this._worldGroup.add(world);

    const mesh = this.buildHeroMesh(profile);
    mesh.position.set(0, 0.52, modeId === 'glitch_race' ? 17.5 : 16);
    mesh.rotation.y = Math.PI;
    this._worldGroup.add(mesh);

    const shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.45 })
    );
    shieldBubble.position.y = 1.0;
    shieldBubble.visible = false;
    mesh.add(shieldBubble);

    this._player = {
      mesh,
      shieldBubble,
      vy: 0,
      onGround: true,
      hp: 100,
      dashTimer: 0,
      dashCd: 0,
      abilityTimer: 0,
      abilityCd: 0,
      swingIndex: 0,
      flipAngle: 0,
      score: 0,
      coins: 0,
      combo: 0,
      comboTimer: 0,
      shieldTimer: 0,
      magnetTimer: 0
    };

    // Gate & Rune Switches (for Chaos Island / Treasure Hunt)
    this._switches = [];
    this._runeGate = null;
    if (modeId === 'chaos_island' || modeId === 'treasure_hunt') {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(0, 2.2, -3.5);
      const gateBarrier = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 3.0, 0.45),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65, emissive: '#0284c7', emissiveIntensity: 0.8 })
      );
      const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.8, 0.65), new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.5 }));
      pillarL.position.set(-2.5, 0.2, 0);
      const pillarR = pillarL.clone();
      pillarR.position.x = 2.5;
      gateGroup.add(gateBarrier, pillarL, pillarR);
      world.add(gateGroup);
      this._runeGate = { group: gateGroup, barrier: gateBarrier, unlocked: false };

      const padColors = ['#38bdf8', '#fbbf24', '#4ade80'];
      [[-5.5, 9], [0, 3.5], [5.5, 9]].forEach(([px, pz], idx) => {
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.3, 0.22, 16),
          new THREE.MeshStandardMaterial({ color: padColors[idx], emissive: padColors[idx], emissiveIntensity: 0.45 })
        );
        pad.position.set(px, 0.56, pz);
        world.add(pad);
        this._switches.push({ mesh: pad, active: false, color: padColors[idx] });
      });
    }

    // Spinning Sweeper Beams
    this._spinners = [];
    const spinGeo = new THREE.BoxGeometry(7.0, 0.45, 0.45);
    const spinMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#991b1b', emissiveIntensity: 0.4 });
    const spinPos = modeId === 'glitch_race' ? [[0, 8], [0, -1], [0, -11]] : [[0, 11], [0, -10]];
    spinPos.forEach(([sx, sz], i) => {
      const bar = new THREE.Mesh(spinGeo, spinMat);
      bar.position.set(sx, 1.15, sz);
      world.add(bar);
      this._spinners.push({ mesh: bar, speed: (i % 2 === 0 ? 1 : -1) * (1.8 + stage * 0.25) });
    });

    // Coins & Chests
    this._coins = [];
    const coinMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.75, roughness: 0.2 });
    const count = 18 + stage * 2;
    for (let i = 0; i < count; i++) {
      const geo = modeId === 'treasure_hunt' ? new THREE.BoxGeometry(0.95, 0.7, 0.72) : new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14);
      const item = new THREE.Mesh(geo, coinMat);
      if (modeId !== 'treasure_hunt') item.rotation.x = Math.PI / 2;
      const z = 15 - (i / count) * 34;
      const x = modeId === 'glitch_race' ? ((i % 3) - 1) * 2.2 : Math.sin(i * 1.4) * 7.5;
      item.position.set(x, 1.15, z);
      this._worldGroup.add(item);
      this._coins.push(item);
    }

    // Powerups
    this._powerups = [];
    [
      { type: 'magnet', pos: [-6.5, 1.2, 13], color: '#ec4899' },
      { type: 'shield', pos: [6.5, 1.2, 13], color: '#38bdf8' }
    ].forEach((pu) => {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: pu.color }));
      orb.position.set(...pu.pos);
      this._worldGroup.add(orb);
      this._powerups.push({ mesh: orb, type: pu.type, collected: false });
    });

    // Enemies with Hop + Knockback + Hit Flash
    this._bots = [];
    if (modeId !== 'glitch_race') {
      const botColors = ['#8b5cf6', '#9333ea', '#ec4899', '#ef4444', '#22c55e'];
      const botCount = modeId === 'monster_arena' ? 16 : 12;
      for (let i = 0; i < botCount; i++) {
        const isNorth = (modeId === 'chaos_island' || modeId === 'treasure_hunt') && i >= 6;
        const bGroup = new THREE.Group();
        const mat = new THREE.MeshStandardMaterial({ color: botColors[i % botColors.length], roughness: 0.45 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 14), mat);
        body.position.y = 0.72;
        const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 8), new THREE.MeshStandardMaterial({ color: '#fde047' }));
        hornL.position.set(-0.32, 1.3, 0);
        hornL.rotation.z = 0.4;
        const hornR = hornL.clone();
        hornR.position.x = 0.32;
        hornR.rotation.z = -0.4;
        const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#fff' }));
        eye1.position.set(-0.18, 0.88, 0.52);
        const eye2 = eye1.clone();
        eye2.position.x = 0.18;
        bGroup.add(body, hornL, hornR, eye1, eye2);

        const x = ((i % 4) - 1.5) * 5.2;
        const z = isNorth ? -12 - (i % 3) * 4 : 6 + (i % 3) * 3.5;
        bGroup.position.set(x, 0.5, z);
        this._worldGroup.add(bGroup);
        this._bots.push({
          mesh: bGroup,
          bodyMat: mat,
          baseColor: botColors[i % botColors.length],
          vx: (Math.random() - 0.5) * 2.5,
          vz: (Math.random() - 0.5) * 2.5,
          kbx: 0,
          kbz: 0,
          flashTimer: 0,
          hp: 40 + stage * 10,
          alive: true,
          north: isNorth
        });
      }
    }

    // Guardian Boss with Telegraphed AoE Shockwave!
    this._boss = null;
    if (modeId === 'chaos_island' || modeId === 'monster_arena') {
      const bossGroup = new THREE.Group();
      const bossMat = new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.35, metalness: 0.3 });
      const bossBody = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), bossMat);
      bossBody.position.y = 1.65;
      const bossCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.52, 0.58, 6),
        new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.7 })
      );
      bossCrown.position.y = 3.2;
      bossGroup.add(bossBody, bossCrown);
      bossGroup.position.set(0, 0.5, modeId === 'monster_arena' ? -8 : -18);
      this._worldGroup.add(bossGroup);
      this._boss = {
        mesh: bossGroup,
        bodyMat: bossMat,
        hp: 160 + stage * 45,
        maxHp: 160 + stage * 45,
        alive: true,
        aoeCd: 3.5,
        flashTimer: 0
      };
    }

    this._matchTime = 90;
    this._stageName = theme.name;
    this._puzzleTriggered = false;
    this._finished = false;

    const introMsg =
      modeId === 'glitch_race'
        ? `Stage ${stage}: Sprint & Jump to the Finish Arch!`
        : modeId === 'treasure_hunt'
        ? `Stage ${stage}: Collect all Treasure Chests!`
        : `Stage ${stage}: Step on 3 Rune Pads -> Defeat Boss!`;
    this._eventCb?.(introMsg);
  }

  unlockRuneGate() {
    if (!this._runeGate || this._runeGate.unlocked) return;
    this._runeGate.unlocked = true;
    this._runeGate.barrier.visible = false;
    this._switches.forEach((s) => {
      s.active = true;
      s.mesh.material.emissiveIntensity = 1.5;
    });
    this._spawnBurst(this._runeGate.group.position, '#4ade80', 22);
    this._player.score += 300;
    this._player.coins += 100;
    this._emitFloat(this._player.mesh.position, '+100 PUZZLE!', '#4ade80');
    sound.victory();
    this._eventCb?.('BRIDGE UNLOCKED! Defeat the Citadel Guardian!');
  }

  _performAttack(isSpin = false) {
    if (!this._player) return;
    const pPos = this._player.mesh.position;
    const range = isSpin ? 4.4 : 3.6;
    const dmg = isSpin ? 65 : 45;
    let hitAny = false;

    this._bots.forEach((b) => {
      if (!b.alive) return;
      const dist = b.mesh.position.distanceTo(pPos);
      if (dist < range) {
        b.hp -= dmg;
        hitAny = true;
        const dir = b.mesh.position.clone().sub(pPos).setY(0).normalize();
        b.kbx = dir.x * 11;
        b.kbz = dir.z * 11;
        b.flashTimer = 0.14;
        b.bodyMat.emissive.set('#ffffff');
        this._spawnBurst(b.mesh.position, '#a855f7', 10);
        this._emitFloat(b.mesh.position, `-${dmg}`, '#f87171');
        if (b.hp <= 0) {
          b.alive = false;
          b.mesh.visible = false;
          this._player.combo += 1;
          this._player.comboTimer = 4.0;
          this._player.score += 150 * Math.max(1, this._player.combo);
          this._player.coins += 35;
          this._emitFloat(b.mesh.position, '+35', '#fde047');
          sound.coin();
        }
      }
    });

    if (this._boss && this._boss.alive && this._boss.mesh.position.distanceTo(pPos) < range + 1.0) {
      this._boss.hp -= dmg;
      hitAny = true;
      this._boss.flashTimer = 0.14;
      this._boss.bodyMat.emissive.set('#ffffff');
      this._shake = 0.25;
      this._spawnBurst(this._boss.mesh.position, '#fde047', 16);
      this._emitFloat(this._boss.mesh.position, `-${dmg} CRIT!`, '#fbbf24');
      if (this._boss.hp <= 0) {
        this._boss.alive = false;
        this._boss.mesh.visible = false;
        this._player.score += 700;
        this._player.coins += 250;
        this._eventCb?.('CITADEL GUARDIAN DEFEATED!');
        this._finishMatch(true);
      }
    }

    if (hitAny) this._shake = Math.max(this._shake, 0.16);
  }

  _finishMatch(won) {
    if (this._finished) return;
    this._finished = true;
    const aliveBots = this._bots ? this._bots.filter((b) => b.alive).length : 0;
    const rank = won ? 1 : Math.min(20, aliveBots + 1);
    const coins = won ? 500 + this._player.coins : 120 + this._player.coins;
    const xp = won ? 50 + Math.round(this._player.score / 20) : 25;
    if (won) sound.victory();
    this._endCb?.({ rank, coins, xp, score: this._player.score, won, stage: this.currentStage });
  }

  _drawMinimap() {
    if (!this._minimapCanvas || !this._player) return;
    const ctx = this._minimapCanvas.getContext('2d');
    const w = this._minimapCanvas.width;
    const h = this._minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(10, 31, 92, 0.85)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(96, 165, 250, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.25, 0, Math.PI * 2);
    ctx.moveTo(w / 2, 4);
    ctx.lineTo(w / 2, h - 4);
    ctx.moveTo(4, h / 2);
    ctx.lineTo(w - 4, h / 2);
    ctx.stroke();

    const scale = (w / 2) / 26;
    ctx.fillStyle = '#fbbf24';
    this._coins.forEach((c) => {
      if (!c.visible) return;
      ctx.fillRect(w / 2 + c.position.x * scale - 1.5, h / 2 + c.position.z * scale - 1.5, 3, 3);
    });
    if (this._boss && this._boss.alive) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(w / 2 + this._boss.mesh.position.x * scale, h / 2 + this._boss.mesh.position.z * scale, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f43f5e';
    this._bots.forEach((b) => {
      if (!b.alive) return;
      ctx.beginPath();
      ctx.arc(w / 2 + b.mesh.position.x * scale, h / 2 + b.mesh.position.z * scale, 2.3, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(w / 2 + this._player.mesh.position.x * scale, h / 2 + this._player.mesh.position.z * scale, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  start() {
    if (this._raf) return;
    const loop = () => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(this._clock.getDelta(), 0.05);
      const elapsed = this._clock.elapsedTime;

      if (this._clouds) {
        this._clouds.forEach((c, i) => {
          c.position.y += Math.sin(elapsed * 0.8 + i) * 0.004;
        });
      }

      if (this.mode === 'menu' && this._menuHero) {
        this._menuHero.rotation.y = Math.sin(elapsed * 0.55) * 0.45;
        if (this._menuHero.userData.cape) this._menuHero.userData.cape.rotation.x = 0.25 + Math.sin(elapsed * 3) * 0.06;
        if (this._menuHero.userData.pet) this._menuHero.userData.pet.position.y = 1.65 + Math.sin(elapsed * 4) * 0.16;
        this.camera.position.x = Math.sin(elapsed * 0.22) * 3.8;
        this.camera.lookAt(0, 2.2, -3);
        this.renderer.render(this.scene, this.camera);
      } else if (this.mode === 'character' && this._previewHero) {
        this._previewHero.rotation.y = elapsed * 0.85;
        this._previewHero.position.y = Math.sin(elapsed * 2.5) * 0.08;
        if (this._previewHero.userData.pet) {
          this._previewHero.userData.pet.position.y = 1.65 + Math.sin(elapsed * 4) * 0.16;
          this._previewHero.userData.pet.rotation.y = elapsed * 2.5;
        }
        this.renderer.render(this.scene, this.camera);
      } else if (this.mode === 'play' && this._player && !this._finished && !this.paused) {
        this._updatePlay(dt, elapsed);
        this.renderer.render(this.scene, this.camera);
      }
    };
    loop();
  }

  _updatePlay(dt, elapsed) {
    const p = this._player;
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.abilityCd = Math.max(0, p.abilityCd - dt);
    p.comboTimer = Math.max(0, p.comboTimer - dt);
    if (p.comboTimer <= 0) p.combo = 0;

    p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    p.magnetTimer = Math.max(0, p.magnetTimer - dt);
    p.shieldBubble.visible = p.shieldTimer > 0;
    p.shieldBubble.rotation.y += dt * 2.5;

    if (p.dashTimer > 0) p.dashTimer -= dt;
    if (p.abilityTimer > 0) {
      p.abilityTimer -= dt;
      if (p.mesh.userData.sword) p.mesh.userData.sword.rotation.x = p.swingIndex === 2 ? 2.2 : 1.85;
    } else if (p.mesh.userData.sword) {
      p.mesh.userData.sword.rotation.x = 0.55;
    }

    let mx = this.input.x;
    let mz = this.input.y;
    if (this.keys.has('w') || this.keys.has('arrowup')) mz -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) mz += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    const speed = p.dashTimer > 0 ? 17 : 9.2;
    p.mesh.position.x += mx * speed * dt;
    p.mesh.position.z += mz * speed * dt;

    if (this._runeGate && !this._runeGate.unlocked && p.mesh.position.z < -2.2) {
      p.mesh.position.z = -2.2;
      if (!this._puzzleTriggered) {
        this._puzzleTriggered = true;
        this.paused = true;
        this._puzzleCb?.(() => {
          this.paused = false;
          this.unlockRuneGate();
        });
      }
    }

    const xLim = this.playModeId === 'glitch_race' ? 3.5 : 18;
    p.mesh.position.x = Math.max(-xLim, Math.min(xLim, p.mesh.position.x));
    p.mesh.position.z = Math.max(-24, Math.min(20, p.mesh.position.z));

    if (len > 0.1) {
      p.mesh.rotation.y = Math.atan2(mx, mz);
      const swing = Math.sin(elapsed * 16) * 0.5;
      if (p.mesh.userData.legL) p.mesh.userData.legL.rotation.x = swing;
      if (p.mesh.userData.legR) p.mesh.userData.legR.rotation.x = -swing;
      if (p.mesh.userData.cape) p.mesh.userData.cape.rotation.x = 0.48 + Math.sin(elapsed * 12) * 0.14;
    } else if (p.mesh.userData.cape) {
      p.mesh.userData.cape.rotation.x = 0.24 + Math.sin(elapsed * 3) * 0.05;
    }

    if (p.mesh.userData.pet) {
      p.mesh.userData.pet.position.y = 1.65 + Math.sin(elapsed * 4.5) * 0.18;
      p.mesh.userData.pet.rotation.y += dt * 3;
    }

    // Wormverse growing neon tail segments
    if (this.playModeId === 'wormverse' && Math.floor(p.coins / 20) > this._wormTail.length && this._wormTail.length < 18) {
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 10, 10),
        new THREE.MeshBasicMaterial({ color: this._wormTail.length % 2 === 0 ? '#4ade80' : '#fbbf24' })
      );
      seg.position.copy(p.mesh.position);
      this._worldGroup.add(seg);
      this._wormTail.push(seg);
    }
    this._wormTail.forEach((seg, idx) => {
      const prev = idx === 0 ? p.mesh.position : this._wormTail[idx - 1].position;
      seg.position.lerp(prev, 0.22);
      seg.position.y = 0.85;
    });

    // Jump & Flip + Squash
    p.vy -= 27 * dt;
    p.mesh.position.y += p.vy * dt;
    if (!p.onGround && p.flipAngle > 0) {
      p.flipAngle += dt * 11;
      p.mesh.rotation.x = Math.min(Math.PI * 2, p.flipAngle);
    } else {
      p.mesh.rotation.x = 0;
    }
    if (p.mesh.position.y <= 0.52) {
      p.mesh.position.y = 0.52;
      p.vy = 0;
      p.onGround = true;
      p.flipAngle = 0;
    }

    // Rune Switch Pads
    let activePads = 0;
    this._switches.forEach((sw) => {
      if (!sw.active && sw.mesh.position.distanceTo(p.mesh.position) < 1.65) {
        sw.active = true;
        sw.mesh.material.emissiveIntensity = 1.6;
        sound.coin();
        this._spawnBurst(sw.mesh.position, sw.color, 12);
        this._emitFloat(sw.mesh.position, 'RUNE LIT!', '#38bdf8');
      }
      if (sw.active) activePads++;
    });
    if (activePads === 3 && this._runeGate && !this._runeGate.unlocked) {
      this.unlockRuneGate();
    }

    // Spinners
    this._spinners.forEach((sp) => {
      sp.mesh.rotation.y += sp.speed * dt;
      if (sp.mesh.position.distanceTo(p.mesh.position) < 3.4 && p.mesh.position.y < 1.5 && p.shieldTimer <= 0 && p.dashTimer <= 0) {
        p.hp = Math.max(0, p.hp - 18 * dt);
      }
    });

    // Powerups
    this._powerups.forEach((pu) => {
      if (pu.collected) return;
      pu.mesh.rotation.y += dt * 2.5;
      if (pu.mesh.position.distanceTo(p.mesh.position) < 1.65) {
        pu.collected = true;
        pu.mesh.visible = false;
        sound.coin();
        this._spawnBurst(pu.mesh.position, pu.type === 'magnet' ? '#ec4899' : '#38bdf8', 14);
        if (pu.type === 'magnet') {
          p.magnetTimer = 10;
          this._eventCb?.('COIN MAGNET ACTIVE!');
        } else {
          p.shieldTimer = 10;
          this._eventCb?.('SHIELD BUBBLE ACTIVE!');
        }
      }
    });

    // Coins
    let remainingCoins = 0;
    this._coins.forEach((c) => {
      if (!c.visible) return;
      c.rotation.z += dt * 3.2;
      const distToP = c.position.distanceTo(p.mesh.position);
      if (p.magnetTimer > 0 && distToP < 10) c.position.lerp(p.mesh.position, 0.16);
      if (distToP < 1.6) {
        c.visible = false;
        const val = this.playModeId === 'treasure_hunt' ? 50 : 20;
        p.coins += val;
        p.score += 100;
        sound.coin();
        this._spawnBurst(c.position, '#fbbf24', 6);
        this._emitFloat(c.position, `+${val}`, '#fde047');
      } else {
        remainingCoins++;
      }
    });

    // Bots AI (Chase + Knockback + Flash Reset)
    let aliveCount = 1;
    this._bots.forEach((b, idx) => {
      if (!b.alive) return;
      aliveCount++;
      if (b.flashTimer > 0) {
        b.flashTimer -= dt;
        if (b.flashTimer <= 0) b.bodyMat.emissive.set('#000000');
      }
      const distToP = b.mesh.position.distanceTo(p.mesh.position);
      if (distToP < 8.5 && (!b.north || (this._runeGate && this._runeGate.unlocked))) {
        const dir = p.mesh.position.clone().sub(b.mesh.position).setY(0).normalize();
        b.vx = dir.x * (2.6 + this.currentStage * 0.25);
        b.vz = dir.z * (2.6 + this.currentStage * 0.25);
      }
      b.mesh.position.x += (b.vx + b.kbx) * dt;
      b.mesh.position.z += (b.vz + b.kbz) * dt;
      b.kbx *= 0.85;
      b.kbz *= 0.85;
      b.mesh.position.y = 0.5 + Math.abs(Math.sin(elapsed * 5 + idx)) * 0.2;
      if (Math.abs(b.mesh.position.x) > 15) b.vx *= -1;
      const minZ = b.north ? -20 : 1;
      const maxZ = b.north ? -8 : 16;
      if (b.mesh.position.z < minZ || b.mesh.position.z > maxZ) b.vz *= -1;
      if (distToP < 1.3 && p.dashTimer <= 0 && p.shieldTimer <= 0) {
        p.hp = Math.max(0, p.hp - (10 + this.currentStage * 2) * dt);
      }
    });

    // Guardian Boss + Shockwave AoE
    if (this._boss && this._boss.alive) {
      aliveCount++;
      if (this._boss.flashTimer > 0) {
        this._boss.flashTimer -= dt;
        if (this._boss.flashTimer <= 0) this._boss.bodyMat.emissive.set('#000000');
      }
      this._boss.mesh.rotation.y += dt * 1.4;
      this._boss.mesh.position.y = 0.55 + Math.sin(elapsed * 2.5) * 0.25;
      this._boss.aoeCd -= dt;
      if (this._boss.aoeCd <= 0 && this._boss.mesh.position.distanceTo(p.mesh.position) < 12) {
        this._boss.aoeCd = 3.6;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.8, 1.3, 28),
          new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(this._boss.mesh.position.x, 0.75, this._boss.mesh.position.z);
        this._worldGroup.add(ring);
        this._shockwaves.push({ mesh: ring, r: 1.1, hit: false });
      }
    }

    for (let i = this._shockwaves.length - 1; i >= 0; i--) {
      const sw = this._shockwaves[i];
      sw.r += dt * 8.5;
      sw.mesh.scale.setScalar(sw.r);
      sw.mesh.material.opacity = Math.max(0, 1 - sw.r / 9.5);
      const dp = Math.hypot(p.mesh.position.x - sw.mesh.position.x, p.mesh.position.z - sw.mesh.position.z);
      if (!sw.hit && Math.abs(dp - sw.r) < 0.9 && p.mesh.position.y < 1.25 && p.shieldTimer <= 0) {
        sw.hit = true;
        p.hp = Math.max(0, p.hp - 16);
        this._shake = 0.2;
        this._emitFloat(p.mesh.position, '-16 SLAM!', '#ef4444');
      }
      if (sw.r > 9.5) {
        this._worldGroup.remove(sw.mesh);
        this._shockwaves.splice(i, 1);
      }
    }

    // Particles & Slash Arcs
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const pt = this._particles[i];
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 2));
      if (pt.life <= 0) {
        this._worldGroup.remove(pt.mesh);
        this._particles.splice(i, 1);
      }
    }
    for (let i = this._slashArcs.length - 1; i >= 0; i--) {
      const sa = this._slashArcs[i];
      sa.life -= dt;
      sa.mesh.scale.addScalar(dt * 3.5);
      sa.mesh.material.opacity = Math.max(0, sa.life * 4);
      if (sa.life <= 0) {
        this._worldGroup.remove(sa.mesh);
        this._slashArcs.splice(i, 1);
      }
    }

    // Camera Follow + Shake
    const targetCam = new THREE.Vector3(p.mesh.position.x, p.mesh.position.y + 6.0, p.mesh.position.z + 9.0);
    this.camera.position.lerp(targetCam, 0.12);
    if (this._shake > 0) {
      this._shake = Math.max(0, this._shake - dt);
      this.camera.position.x += (Math.random() - 0.5) * this._shake * 2;
      this.camera.position.y += (Math.random() - 0.5) * this._shake * 2;
    }
    this.camera.lookAt(p.mesh.position.x, p.mesh.position.y + 1.2, p.mesh.position.z - 2.5);

    this._matchTime = Math.max(0, this._matchTime - dt);
    this._drawMinimap();

    this._hudCb?.({
      alive: aliveCount,
      total: this._bots.length + (this._boss ? 2 : 1),
      time: Math.ceil(this._matchTime),
      hp: Math.round(p.hp),
      score: p.score,
      coins: p.coins,
      combo: p.combo,
      stage: this.currentStage,
      stageName: this._stageName,
      gateUnlocked: this._runeGate?.unlocked,
      bossHp: this._boss?.alive ? Math.round((this._boss.hp / this._boss.maxHp) * 100) : 0
    });

    if (p.hp <= 0) {
      this._finishMatch(false);
    } else if (
      (this.playModeId === 'treasure_hunt' && remainingCoins === 0) ||
      (this.playModeId === 'glitch_race' && p.mesh.position.z < -22) ||
      this._matchTime <= 0
    ) {
      this._finishMatch(true);
    }
  }
}
