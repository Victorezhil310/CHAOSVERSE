import * as THREE from 'three';
import { TRACK_WORLDS } from './dataLayer.js';
import { audioLayer } from './audioLayer.js';
import { GameEventBus } from '../engine/eventBus.js';
import { createTextureLibrary } from '../engine/textures.js';
import { createMaterialLibrary } from '../engine/materials.js';
import {
  buildHeroModel,
  buildVehicleCart,
  buildHoverCar,
  buildChaserBoss,
  buildPatrolDroneEnemy
} from '../engine/models.js';
import { VfxSystem } from '../engine/vfx.js';
import { updateHeroAnimation } from '../engine/animations.js';
import { LANES, stepHeroPhysics, checkObstacleImpact } from '../engine/physics.js';
import { AiSystem } from '../engine/aiSystem.js';

const CHUNK_LEN = 18;
const CHUNK_COUNT = 12;

export class KingRunner3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.bus = new GameEventBus();

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 280);

    this.mode = 'menu';
    this.paused = false;
    this._raf = null;
    this._clock = new THREE.Clock();

    this._worldGroup = new THREE.Group();
    this._trackGroup = new THREE.Group();
    this._entityGroup = new THREE.Group();
    this._backdropGroup = new THREE.Group();
    this.scene.add(this._worldGroup);
    this._worldGroup.add(this._backdropGroup, this._trackGroup, this._entityGroup);

    this.textures = createTextureLibrary();
    this.mats = createMaterialLibrary(this.textures);
    this.vfx = new VfxSystem(this._entityGroup);
    this.ai = new AiSystem(this._entityGroup);

    this._chunks = [];
    this._obstacles = [];
    this._coins = [];
    this._powerups = [];

    this._callbacks = {};
    this._touchStart = null;
    this._shake = 0;

    // Live FPS tracker
    this._fpsFrames = 0;
    this._fpsLast = performance.now();
    this.fps = 60;

    this._setupLights();
    this._applyTheme('forest');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => this._onKey(e));
    canvas.addEventListener('pointerdown', (e) => {
      this._touchStart = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!this._touchStart || this.mode !== 'run') return;
      const dx = e.clientX - this._touchStart.x;
      const dy = e.clientY - this._touchStart.y;
      this._touchStart = null;
      if (Math.hypot(dx, dy) < 22) {
        this.attack();
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) this.moveLeft();
        else this.moveRight();
      } else {
        if (dy < 0) this.jump();
        else this.slide();
      }
    });
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#1e293b', 1.35);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.65);
    sun.position.set(22, 38, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);
  }

  _applyTheme(worldId) {
    const w = TRACK_WORLDS.find((t) => t.id === worldId) || TRACK_WORLDS[0];
    this._theme = w;
    this.scene.background = new THREE.Color(w.sky);
    this.scene.fog = new THREE.FogExp2(w.fog, 0.0062);
  }

  resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(480, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w > h ? 54 : 64;
    this.camera.updateProjectionMatrix();
  }

  setQuality(q) {
    const dpr = q === 'Low' ? 1 : q === 'Medium' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = q !== 'Low';
  }

  _onKey(e) {
    if (this.mode !== 'run' || this.paused) return;
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') this.moveLeft();
    else if (k === 'd' || k === 'arrowright') this.moveRight();
    else if (k === 'w' || k === 'arrowup' || k === ' ') this.jump();
    else if (k === 's' || k === 'arrowdown') this.slide();
    else if (k === 'f' || k === 'e') this.attack();
  }

  moveLeft() {
    if (this.mode !== 'run' || this.paused || !this._runner) return;
    if (this._runner.lane > 0) {
      this._runner.lane -= 1;
      this._runner.lean = 0.35;
      audioLayer.lane();
    }
  }

  moveRight() {
    if (this.mode !== 'run' || this.paused || !this._runner) return;
    if (this._runner.lane < 2) {
      this._runner.lane += 1;
      this._runner.lean = -0.35;
      audioLayer.lane();
    }
  }

  jump() {
    if (this.mode !== 'run' || this.paused || !this._runner) return;
    if (this._runner.jetTimer > 0) return;
    if (this._runner.onGround) {
      this._runner.vy = this._runner.id === 'bunny' ? 15.2 : 13.8;
      this._runner.onGround = false;
      this._runner.slideTimer = 0;
      this._runner.flip = 0.01;
      audioLayer.jump();
      this.vfx.sparkle(this._runner.mesh.position, '#38bdf8', 7);
    }
  }

  slide() {
    if (this.mode !== 'run' || this.paused || !this._runner) return;
    if (this._runner.jetTimer > 0) return;
    if (!this._runner.onGround) this._runner.vy = -24;
    this._runner.slideTimer = 0.65;
    audioLayer.slide();
    this.vfx.smoke(this._runner.mesh.position, 4);
  }

  attack() {
    if (this.mode !== 'run' || this.paused || !this._runner) return;
    if (this._runner.attackTimer > 0) return;
    this._runner.attackTimer = 0.28;
    audioLayer.attack();
    this.vfx.fire(this._runner.mesh.position, 5);

    // Smash nearby wooden crates / hurdles directly ahead in the player's lane!
    const r = this._runner;
    for (let i = 0; i < this._obstacles.length; i++) {
      const ob = this._obstacles[i];
      if (ob.destroyed || ob.type === 'ramp' || ob.type === 'cart') continue;
      const inLane = Math.abs(ob.mesh.position.x - r.x) < 1.35;
      const inStrikeZ = ob.mesh.position.z > -6.5 && ob.mesh.position.z < 1.0;
      if (inLane && inStrikeZ) {
        ob.destroyed = true;
        ob.mesh.visible = false;
        r.score += 100;
        r.coins += 3;
        audioLayer.explosion();
        this.vfx.explosion(ob.mesh.position, '#fbbf24');
        this._shake = Math.max(this._shake, 0.16);
      }
    }
  }

  _buildHorizonBackdrop(biome) {
    while (this._backdropGroup.children.length > 0) {
      this._backdropGroup.remove(this._backdropGroup.children[0]);
    }

    const sunColor = biome === 'aicity' ? '#ec4899' : '#fef08a';
    const sun = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 20), new THREE.MeshBasicMaterial({ color: sunColor }));
    sun.position.set(0, 34, -155);
    this._backdropGroup.add(sun);

    const mtnMat = new THREE.MeshStandardMaterial({
      color: biome === 'aicity' ? '#1e1b4b' : biome === 'city' ? '#475569' : '#334155',
      roughness: 0.9
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: biome === 'aicity' ? '#38bdf8' : '#f8fafc', roughness: 0.5 });
    for (let i = -5; i <= 5; i++) {
      if (i === 0) continue;
      const h = 24 + (Math.abs(i) % 3) * 10;
      const r = 14 + (Math.abs(i) % 2) * 5;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), mtnMat);
      peak.position.set(i * 21, h * 0.42 - 2, -135 - (Math.abs(i) % 2) * 18);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.38, 6), snowMat);
      cap.position.set(peak.position.x, peak.position.y + h * 0.31, peak.position.z);
      this._backdropGroup.add(peak, cap);
    }

    const cloudMat = new THREE.MeshStandardMaterial({ color: biome === 'aicity' ? '#6d28d9' : '#ffffff', roughness: 0.9 });
    for (let i = 0; i < 8; i++) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(4, 10, 10), cloudMat);
      cl.scale.set(2.4, 0.7, 1.2);
      cl.position.set(-70 + i * 20, 26 + (i % 3) * 6, -90 - (i % 2) * 35);
      this._backdropGroup.add(cl);
    }
  }

  _clearAll() {
    this._chunks = [];
    this._obstacles = [];
    this._coins = [];
    this._powerups = [];
    this.vfx.clear();
    this.ai.clear();
    while (this._trackGroup.children.length > 0) this._trackGroup.remove(this._trackGroup.children[0]);
    while (this._entityGroup.children.length > 0) this._entityGroup.remove(this._entityGroup.children[0]);
  }

  setIdle() {
    this.mode = 'idle';
    this.paused = false;
    this._clearAll();
    this.renderer.clear();
  }

  _addChunkScenery(g, biome) {
    [-1, 1].forEach((side) => {
      if (biome === 'forest' || biome === 'mountains') {
        // Reflective Water Canal alongside the forest/mountain track!
        const canal = new THREE.Mesh(new THREE.PlaneGeometry(3.4, CHUNK_LEN), this.mats.water);
        canal.rotation.x = -Math.PI / 2;
        canal.position.set(side * 6.8, -0.22, 0);
        g.add(canal);

        const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });
        const leaf1 = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7 });
        const leaf2 = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.65 });
        [-5, 4].forEach((oz, k) => {
          const x = side * (9.5 + k * 2.6);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 2.2, 7), trunkMat);
          trunk.position.set(x, 1.1, oz);
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.8, 8), leaf1);
          c1.position.set(x, 3.0, oz);
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.2, 8), leaf2);
          c2.position.set(x, 4.4, oz);
          g.add(trunk, c1, c2);
        });

        if (biome === 'mountains') {
          const ridge = new THREE.Mesh(
            new THREE.ConeGeometry(6.5, 13, 5),
            new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 })
          );
          ridge.position.set(side * 17.5, 6.2, 0);
          const snow = new THREE.Mesh(
            new THREE.ConeGeometry(2.6, 5.2, 5),
            new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
          );
          snow.position.set(side * 17.5, 10.2, 0);
          g.add(ridge, snow);
        }
      } else if (biome === 'city') {
        const h1 = 10 + Math.random() * 9;
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(5.6, h1, 6.4), this.mats.cityBuilding);
        bldg.position.set(side * 9.8, h1 / 2 - 0.2, -3);

        const h2 = 7 + Math.random() * 6;
        const bldg2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, h2, 5.8), this.mats.cityBuilding);
        bldg2.position.set(side * 10.5, h2 / 2 - 0.2, 5.2);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6), this.mats.metalDark);
        pole.position.set(side * 5.6, 2.0, 0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }));
        bulb.position.set(side * 5.3, 4.1, 0);
        g.add(bldg, bldg2, pole, bulb);
      } else {
        const h1 = 14 + Math.random() * 10;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.4, h1, 6.0), this.mats.cyberBuilding);
        tower.position.set(side * 9.8, h1 / 2 - 0.2, 0);
        const neonColor = side < 0 ? '#22d3ee' : '#ec4899';
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, h1 - 1, 6.1), new THREE.MeshBasicMaterial({ color: neonColor }));
        strip.position.set(side * 7.1, h1 / 2 - 0.2, 0);
        g.add(tower, strip);
      }
    });

    // Overhead Glass / Neon Sky-Arch in City & AI Cyber City
    if (biome === 'aicity' && Math.random() < 0.5) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.18, 8, 24, Math.PI), this.mats.glassNeon);
      arch.position.set(0, 0.2, 0);
      g.add(arch);
    }
  }

  _makeChunk(zPos, biome) {
    const g = new THREE.Group();
    g.position.z = zPos;

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.5, CHUNK_LEN),
      this.mats.roadByBiome(biome, this._theme.track)
    );
    road.position.y = -0.25;
    road.receiveShadow = true;
    g.add(road);

    const sideMat = new THREE.MeshStandardMaterial({ color: this._theme.ground, roughness: 0.85 });
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, CHUNK_LEN), sideMat);
    leftSide.position.set(-22.2, -0.5, 0);
    const rightSide = leftSide.clone();
    rightSide.position.x = 22.2;
    g.add(leftSide, rightSide);

    const stripeMat = new THREE.MeshBasicMaterial({
      color: biome === 'aicity' ? '#22d3ee' : '#f8fafc',
      transparent: true,
      opacity: 0.55
    });
    [-1.45, 1.45].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, CHUNK_LEN - 2), stripeMat);
      stripe.position.set(sx, 0.02, 0);
      g.add(stripe);
    });

    [-4.85, 4.85].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, CHUNK_LEN), this.mats.metalGold);
      rail.position.set(rx, 0.35, 0);
      g.add(rail);
    });

    this._addChunkScenery(g, biome);
    this._trackGroup.add(g);
    this._chunks.push(g);
    return g;
  }

  _spawnObstaclesForZ(zPos, safe = false, biome = 'forest') {
    const coinLane = Math.floor(Math.random() * 3);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14), this.mats.coin);
      c.rotation.x = Math.PI / 2;
      c.position.set(LANES[coinLane], 0.9, zPos - i * 2.5);
      this._entityGroup.add(c);
      this._coins.push({ mesh: c, collected: false });
    }

    // Spawn ambient NPC hover-traffic on outer city avenues
    if ((biome === 'city' || biome === 'aicity') && Math.random() < 0.5) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const hover = buildHoverCar(this.mats, biome === 'aicity');
      this.ai.spawnNpcVehicle(hover, side, zPos - 4, biome === 'aicity' ? 1.35 : 1.15);
    }

    if (safe) return;

    if (Math.random() < 0.25) {
      const types = [
        { id: 'magnet', color: '#ec4899' },
        { id: 'shield', color: '#38bdf8' },
        { id: 'multiplier', color: '#fbbf24' },
        { id: 'jet', color: '#22c55e' }
      ];
      const pick = types[Math.floor(Math.random() * types.length)];
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: pick.color }));
      orb.position.set(LANES[(coinLane + 1) % 3], 1.1, zPos - 4);
      this._entityGroup.add(orb);
      this._powerups.push({ mesh: orb, type: pick.id, collected: false });
    }

    // Chance to spawn an autonomous Patrolling AI Drone Enemy
    if (Math.random() < 0.26) {
      const drone = buildPatrolDroneEnemy(this.mats);
      this.ai.spawnEnemy(drone, Math.floor(Math.random() * 3), zPos - 8);
    }

    const lanePick = Math.floor(Math.random() * 3);
    const kindRoll = Math.random();
    if (kindRoll < 0.28) {
      const hurdle = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 0.55), this.mats.hazard);
      hurdle.position.set(LANES[lanePick], 0.52, zPos - 1);
      this._entityGroup.add(hurdle);
      this._obstacles.push({ mesh: hurdle, lane: lanePick, type: 'hurdle', hit: false, destroyed: false });
    } else if (kindRoll < 0.52) {
      // Destructible Wooden Supply Crate (smashable with Weapon F!)
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.3, 1.4), this.mats.crate);
      crate.position.set(LANES[lanePick], 0.65, zPos - 1);
      this._entityGroup.add(crate);
      this._obstacles.push({ mesh: crate, lane: lanePick, type: 'crate', zLen: 1.4, hit: false, destroyed: false });
    } else if (kindRoll < 0.74) {
      const arch = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.2, 0.65), this.mats.hazard);
      beam.position.y = 2.05;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.35), this.mats.metalDark);
      pL.position.set(-1.15, 1.3, 0);
      const pR = pL.clone();
      pR.position.x = 1.15;
      arch.add(beam, pL, pR);
      arch.position.set(LANES[lanePick], 0, zPos - 1);
      this._entityGroup.add(arch);
      this._obstacles.push({ mesh: arch, lane: lanePick, type: 'high_beam', hit: false, destroyed: false });
    } else {
      const cartGroup = buildVehicleCart(this.mats, biome);
      cartGroup.position.set(LANES[lanePick], 0, zPos - 3);
      this._entityGroup.add(cartGroup);
      this._obstacles.push({ mesh: cartGroup, lane: lanePick, type: 'cart', zLen: 5.2, hit: false, destroyed: false });

      if (Math.random() < 0.58) {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.3, 3.2), this.mats.metalGold);
        ramp.rotation.x = 0.58;
        ramp.position.set(LANES[lanePick], 0.85, zPos + 1.0);
        this._entityGroup.add(ramp);
        this._obstacles.push({ mesh: ramp, lane: lanePick, type: 'ramp', zLen: 3.2, hit: false, destroyed: false });
      }
    }
  }

  showMenuRunner(user) {
    this.mode = 'menu';
    this.paused = false;
    this._clearAll();
    this._applyTheme(user.selectedWorld);
    this._buildHorizonBackdrop(this._theme.biome);

    for (let i = 0; i < CHUNK_COUNT; i++) {
      this._makeChunk(12 - i * CHUNK_LEN, this._theme.biome);
    }

    const mesh = buildHeroModel(user.selectedRunner, this.mats);
    mesh.position.set(0, 0, 0);
    this._entityGroup.add(mesh);
    this._menuRunner = mesh;

    this.camera.position.set(2.8, 3.6, -7.8);
    this.camera.lookAt(0, 1.4, 0);
  }

  showHeroPreview(user) {
    this.mode = 'hero';
    this.paused = false;
    this._clearAll();
    this._applyTheme(user.selectedWorld);
    this._buildHorizonBackdrop(this._theme.biome);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.45, 24), this.mats.metalDark);
    ped.position.y = -0.22;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.06, 10, 36), this.mats.glassNeon);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this._entityGroup.add(ped, ring);

    const mesh = buildHeroModel(user.selectedRunner, this.mats);
    mesh.scale.setScalar(1.32);
    mesh.rotation.y = Math.PI;
    this._entityGroup.add(mesh);
    this._previewHero = mesh;

    this.camera.position.set(0, 2.0, 5.2);
    this.camera.lookAt(0, 1.3, 0);
  }

  startRun(user, callbacks) {
    this.mode = 'run';
    this.paused = false;
    this._callbacks = callbacks;
    this._clearAll();
    this._applyTheme(user.selectedWorld);
    this._buildHorizonBackdrop(this._theme.biome);

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const z = 12 - i * CHUNK_LEN;
      this._makeChunk(z, this._theme.biome);
      this._spawnObstaclesForZ(z, i < 3, this._theme.biome);
    }

    const mesh = buildHeroModel(user.selectedRunner, this.mats);
    this._entityGroup.add(mesh);

    const chaser = buildChaserBoss(this.mats);
    chaser.position.set(0, 0, 4.2);
    this._entityGroup.add(chaser);

    this._runner = {
      id: user.selectedRunner,
      mode: 'run',
      mesh,
      chaser,
      upgrades: user.upgrades,
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      onGround: true,
      lean: 0,
      flip: 0,
      slideTimer: 0,
      attackTimer: 0,
      speed: 18.0,
      distance: 0,
      coins: 0,
      score: 0,
      powerupsPicked: 0,
      magnetTimer: 0,
      shieldTimer: 0,
      multTimer: 0,
      jetTimer: 0,
      invulnTimer: 0,
      chaserDist: 4.0,
      biomeIndex: Math.max(0, TRACK_WORLDS.findIndex((w) => w.id === user.selectedWorld)),
      ended: false
    };

    this.camera.position.set(0, 4.8, 7.6);
    this.camera.lookAt(0, 1.5, -8);
    audioLayer.speak(`${this._theme.name}. Ready, Run!`);
  }

  _activatePowerup(type) {
    const r = this._runner;
    r.powerupsPicked += 1;
    audioLayer.powerup();
    if (type === 'magnet') {
      r.magnetTimer = 8 + (r.upgrades.magnet || 1) * 1.5;
      this._callbacks.onBanner?.('COIN MAGNET ACTIVE!');
      audioLayer.speak('Coin Magnet!');
    } else if (type === 'shield') {
      r.shieldTimer = 10 + (r.upgrades.shield || 1) * 1.5;
      this._callbacks.onBanner?.('ROYAL SHIELD ACTIVE!');
      audioLayer.speak('Shield Active!');
    } else if (type === 'multiplier') {
      r.multTimer = 10 + (r.upgrades.multiplier || 1) * 1.5;
      this._callbacks.onBanner?.('2X GOLD MULTIPLIER!');
      audioLayer.speak('Double Gold!');
    } else if (type === 'jet') {
      r.jetTimer = 4.5 + (r.upgrades.jet || 1) * 1.0;
      this._callbacks.onBanner?.('SKY JET BOOST!');
      audioLayer.speak('Sky Jet!');
      for (let i = 0; i < 14; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14), this.mats.coin);
        c.rotation.x = Math.PI / 2;
        c.position.set(LANES[i % 3], 6.4, -8 - i * 3.2);
        this._entityGroup.add(c);
        this._coins.push({ mesh: c, collected: false });
      }
    }
  }

  _handlePlayerHit() {
    const r = this._runner;
    if (r.shieldTimer > 0) {
      r.shieldTimer = 0;
      r.invulnTimer = 1.6;
      this._shake = 0.28;
      audioLayer.crash();
      audioLayer.speak('Shield Saved You!');
      this.vfx.explosion(r.mesh.position, '#38bdf8');
      this._callbacks.onBanner?.('SHIELD SAVED YOU!');
      return;
    }

    r.ended = true;
    this._shake = 0.38;
    audioLayer.crash();
    this.vfx.explosion(r.mesh.position, '#ef4444');
    this._callbacks.onCrash?.({
      distance: Math.round(r.distance),
      coins: r.coins,
      score: r.score,
      powerupsPicked: r.powerupsPicked
    });
  }

  start() {
    if (this._raf) return;
    const loop = () => {
      this._raf = requestAnimationFrame(loop);
      const now = performance.now();
      this._fpsFrames += 1;
      if (now - this._fpsLast >= 500) {
        this.fps = Math.round((this._fpsFrames * 1000) / (now - this._fpsLast));
        this._fpsFrames = 0;
        this._fpsLast = now;
      }

      const dt = Math.min(this._clock.getDelta(), 0.05);
      const elapsed = this._clock.elapsedTime;

      // Scroll water texture gently for dynamic water surface realism
      this.textures.waterRipple.offset.y -= dt * 0.65;

      if (this.mode === 'menu' && this._menuRunner) {
        this._updateMenuRunner(dt, elapsed);
        this.renderer.render(this.scene, this.camera);
      } else if (this.mode === 'hero' && this._previewHero) {
        this._previewHero.rotation.y = Math.PI + Math.sin(elapsed * 0.9) * 0.65;
        this._previewHero.position.y = Math.sin(elapsed * 2.5) * 0.08;
        this.renderer.render(this.scene, this.camera);
      } else if (this.mode === 'run' && this._runner && !this.paused && !this._runner.ended) {
        this._updateRun(dt, elapsed);
        this.renderer.render(this.scene, this.camera);
      }
    };
    loop();
  }

  _updateMenuRunner(dt, elapsed) {
    const spd = 12;
    this._chunks.forEach((ch) => {
      ch.position.z += spd * dt;
      if (ch.position.z > 24) ch.position.z -= CHUNK_COUNT * CHUNK_LEN;
    });
    updateHeroAnimation(
      this._menuRunner,
      { mode: 'menu', speed: 12, onGround: true, slideTimer: 0, jetTimer: 0, shieldTimer: 0, attackTimer: 0, flip: 0 },
      dt,
      elapsed
    );
  }

  _updateRun(dt, elapsed) {
    const r = this._runner;
    r.speed = Math.min(38, 18.0 + r.distance * 0.013);
    const stepZ = r.speed * dt;
    r.distance += stepZ * 0.5;
    r.score += Math.round(stepZ * (r.id === 'king' ? 1.1 : 1));

    const targetIdx = (Math.floor(r.distance / 250) + r.biomeIndex) % TRACK_WORLDS.length;
    const desiredWorld = TRACK_WORLDS[targetIdx];
    if (desiredWorld && desiredWorld.id !== this._theme.id) {
      this._applyTheme(desiredWorld.id);
      this._buildHorizonBackdrop(desiredWorld.biome);
      this._callbacks.onBanner?.(`ENTERING ${desiredWorld.name.toUpperCase()}!`);
      audioLayer.speak(`Entering ${desiredWorld.name}`);
    }

    r.magnetTimer = Math.max(0, r.magnetTimer - dt);
    r.shieldTimer = Math.max(0, r.shieldTimer - dt);
    r.multTimer = Math.max(0, r.multTimer - dt);
    r.jetTimer = Math.max(0, r.jetTimer - dt);
    r.invulnTimer = Math.max(0, r.invulnTimer - dt);
    r.chaserDist = Math.min(4.8, r.chaserDist + dt * 0.4);

    stepHeroPhysics(r, this._obstacles, dt);
    updateHeroAnimation(r.mesh, r, dt, elapsed);

    if (r.jetTimer > 0 && Math.random() < 0.6) {
      this.vfx.fire(r.mesh.position, 2);
      this.vfx.smoke(r.mesh.position, 1);
    }

    for (let i = 0; i < this._chunks.length; i++) {
      const ch = this._chunks[i];
      ch.position.z += stepZ;
      if (ch.position.z > 24) {
        const newZ = ch.position.z - CHUNK_COUNT * CHUNK_LEN;
        this._trackGroup.remove(ch);
        const fresh = this._makeChunk(newZ, this._theme.biome);
        this._chunks[i] = fresh;
        this._chunks.pop();
        this._spawnObstaclesForZ(newZ, false, this._theme.biome);
      }
    }

    for (let i = this._coins.length - 1; i >= 0; i--) {
      const c = this._coins[i];
      c.mesh.position.z += stepZ;
      c.mesh.rotation.z += dt * 4;
      if (r.magnetTimer > 0 && !c.collected && c.mesh.position.z > -12 && c.mesh.position.z < 3) {
        c.mesh.position.lerp(new THREE.Vector3(r.x, r.y + 0.9, 0), 0.22);
      }
      if (
        !c.collected &&
        Math.abs(c.mesh.position.z) < 1.15 &&
        Math.abs(c.mesh.position.x - r.x) < 1.15 &&
        Math.abs(c.mesh.position.y - (r.y + 0.8)) < 1.35
      ) {
        c.collected = true;
        c.mesh.visible = false;
        const mult = (r.multTimer > 0 ? 2 : 1) * (r.id === 'cat' ? 1.15 : 1);
        r.coins += Math.round(1 * mult);
        r.score += 25;
        audioLayer.coin();
        this.vfx.sparkle(c.mesh.position, '#fbbf24', 5);
      }
      if (c.mesh.position.z > 10 || c.collected) {
        this._entityGroup.remove(c.mesh);
        this._coins.splice(i, 1);
      }
    }

    for (let i = this._powerups.length - 1; i >= 0; i--) {
      const pu = this._powerups[i];
      pu.mesh.position.z += stepZ;
      pu.mesh.rotation.y += dt * 3;
      if (
        !pu.collected &&
        Math.abs(pu.mesh.position.z) < 1.2 &&
        Math.abs(pu.mesh.position.x - r.x) < 1.2 &&
        Math.abs(pu.mesh.position.y - (r.y + 0.8)) < 1.5
      ) {
        pu.collected = true;
        pu.mesh.visible = false;
        this.vfx.sparkle(pu.mesh.position, '#38bdf8', 12);
        this._activatePowerup(pu.type);
      }
      if (pu.mesh.position.z > 10 || pu.collected) {
        this._entityGroup.remove(pu.mesh);
        this._powerups.splice(i, 1);
      }
    }

    for (let i = this._obstacles.length - 1; i >= 0; i--) {
      const ob = this._obstacles[i];
      ob.mesh.position.z += stepZ;
      if (ob.mesh.userData.wheels) {
        ob.mesh.userData.wheels.forEach((w) => {
          w.rotation.x += dt * 8;
        });
      }

      if (checkObstacleImpact(r, ob)) {
        ob.hit = true;
        this._handlePlayerHit();
      }

      if (ob.mesh.position.z > 12 || ob.destroyed) {
        this._entityGroup.remove(ob.mesh);
        this._obstacles.splice(i, 1);
      }
    }

    this.ai.update(r, stepZ, dt, elapsed, this.vfx, {
      onEnemyDestroyed: () => {
        audioLayer.explosion();
        this._callbacks.onBanner?.('DRONE DESTROYED +150!');
        this._shake = Math.max(this._shake, 0.2);
      },
      onHitEnemy: () => this._handlePlayerHit()
    });

    this.vfx.update(dt);

    const camX = r.x * 0.55;
    const camY = 4.6 + r.y * 0.65;
    this.camera.position.x += (camX - this.camera.position.x) * Math.min(1, dt * 8);
    this.camera.position.y += (camY - this.camera.position.y) * Math.min(1, dt * 6);
    if (this._shake > 0) {
      this._shake = Math.max(0, this._shake - dt);
      this.camera.position.x += (Math.random() - 0.5) * this._shake * 2;
      this.camera.position.y += (Math.random() - 0.5) * this._shake * 2;
    }
    this.camera.lookAt(r.x * 0.35, 1.5 + r.y * 0.5, -10);

    this._callbacks.onHud?.({
      distance: Math.round(r.distance),
      coins: r.coins,
      score: r.score,
      fps: this.fps,
      biomeName: this._theme.name,
      magnet: Math.ceil(r.magnetTimer),
      shield: Math.ceil(r.shieldTimer),
      mult: Math.ceil(r.multTimer),
      jet: Math.ceil(r.jetTimer)
    });
  }
}
