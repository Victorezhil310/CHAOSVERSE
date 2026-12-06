import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createTextureLibrary, type TextureLibrary } from './textures';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import {
  buildChaserBoss,
  buildDiamondCrystal,
  buildHeroModel,
  buildHoverCar,
  buildMaglevTrain,
  buildPatrolDroneEnemy,
  type HeroAppearance
} from './models';
import { VfxSystem } from './vfx';
import { updateHeroAnimation } from './animations';
import { checkObstacleImpact, LANES, stepHeroPhysics, type ObstacleEntity, type RunnerState } from './physics';
import { AiSystem } from './aiSystem';
import { audioService } from '../services/audio';

export interface WorldTheme {
  id: string;
  name: string;
  biome: string;
  sky: string;
  fog: string;
  ground: string;
  track: string;
  rail: string;
  accent: string;
  speed_multiplier?: number;
}

export const FALLBACK_WORLDS: WorldTheme[] = [
  { id: 'aicity', name: 'AI Cyber City', biome: 'aicity', sky: '#070b22', fog: '#2e1065', ground: '#0f172a', track: '#16143d', rail: '#22d3ee', accent: '#ec4899', speed_multiplier: 1.08 },
  { id: 'city', name: 'Metro Skyway', biome: 'city', sky: '#0369a1', fog: '#93c5fd', ground: '#1e293b', track: '#334155', rail: '#facc15', accent: '#fbbf24', speed_multiplier: 1.0 },
  { id: 'mountains', name: 'Alpine Peaks', biome: 'mountains', sky: '#1d4ed8', fog: '#bae6fd', ground: '#334155', track: '#cbd5e1', rail: '#f8fafc', accent: '#38bdf8', speed_multiplier: 1.15 },
  { id: 'forest', name: 'Emerald Canals', biome: 'forest', sky: '#0f4c81', fog: '#34d399', ground: '#1b4332', track: '#b08968', rail: '#fbbf24', accent: '#22c55e', speed_multiplier: 0.96 }
];

export interface HudSnapshot {
  distance: number;
  coins: number;
  diamonds: number;
  score: number;
  health: number;
  maxHealth: number;
  fps: number;
  speedKmh: number;
  combo: number;
  comboPct: number;
  biomeName: string;
  magnet: number;
  shield: number;
  mult: number;
  jet: number;
}

export interface RunStats {
  distance: number;
  coins: number;
  diamonds: number;
  score: number;
  durationSec: number;
  powerupsPicked: number;
  dronesDestroyed: number;
  maxCombo: number;
}

export interface EngineCallbacks {
  onBanner?: (msg: string) => void;
  onHud?: (hud: HudSnapshot) => void;
  onHitFlash?: () => void;
  onCrashNeedRevive?: (stats: RunStats) => void;
  onGameOver?: (stats: RunStats) => void;
}

const CHUNK_LEN = 18;
const CHUNK_COUNT = 12;

export class ChaosVerseEngine {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;

  private worldGroup = new THREE.Group();
  private trackGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private backdropGroup = new THREE.Group();

  private textures: TextureLibrary;
  private mats: MaterialLibrary;
  private vfx: VfxSystem;
  private ai: AiSystem;

  private worlds: WorldTheme[] = FALLBACK_WORLDS;
  private theme: WorldTheme = FALLBACK_WORLDS[0];

  public mode: 'menu' | 'hero' | 'run' | 'victory' | 'defeat' | 'idle' = 'menu';
  public paused = false;
  public quality: 'Low' | 'Medium' | 'High' = 'High';
  public fps = 60;

  private raf: number | null = null;
  private clock = new THREE.Clock();
  private fpsFrames = 0;
  private fpsLast = performance.now();
  private runStartMs = performance.now();

  private chunks: THREE.Group[] = [];
  private obstacles: ObstacleEntity[] = [];
  private coins: { mesh: THREE.Mesh; collected: boolean }[] = [];
  private diamonds: { mesh: THREE.Mesh; collected: boolean }[] = [];
  private powerups: { mesh: THREE.Mesh; type: string; collected: boolean }[] = [];

  private menuRunner: THREE.Group | null = null;
  private previewHero: THREE.Group | null = null;
  private runner: RunnerState | null = null;
  private callbacks: EngineCallbacks = {};
  private touchStart: { x: number; y: number } | null = null;
  private shake = 0;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private heroSpinOffset = 0;
  private heroDragging = false;
  private lastDragX = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);

    // Physical IBL Environment Map for realistic PBR metal & glass reflections
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.backdropGroup, this.trackGroup, this.entityGroup);

    this.textures = createTextureLibrary();
    this.mats = createMaterialLibrary(this.textures);
    this.vfx = new VfxSystem(this.entityGroup, 'High');
    this.ai = new AiSystem(this.entityGroup);

    this._setupLights();
    this._setupComposer();
    this._applyTheme('aicity');
    this.resize();

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKey);
    canvas.addEventListener('pointerdown', this._onPointerDown);
    canvas.addEventListener('pointermove', this._onPointerMove);
    canvas.addEventListener('pointerup', this._onPointerUp);
  }

  public setWorlds(worlds: WorldTheme[]): void {
    if (worlds.length > 0) this.worlds = worlds;
  }

  private _setupLights(): void {
    const hemi = new THREE.HemisphereLight('#bae6fd', '#0f172a', 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.85);
    sun.position.set(24, 42, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight('#38bdf8', 0.8);
    rim.position.set(-18, 12, -24);
    this.scene.add(rim);
  }

  private _setupComposer(): void {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(480, window.innerHeight);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.55, 0.88);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  public setQuality(q: 'Low' | 'Medium' | 'High'): void {
    this.quality = q;
    const dpr = q === 'Low' ? 1 : q === 'Medium' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = q !== 'Low';
    if (this.bloomPass) {
      this.bloomPass.enabled = q === 'High';
    }
    this.resize();
  }

  private _onResize = () => this.resize();

  public resize(): void {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(480, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w > h ? 52 : 64;
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
    this.bloomPass?.setSize(w, h);
  }

  private _onPointerDown = (e: PointerEvent) => {
    audioService.unlock();
    if (this.mode === 'hero') {
      this.heroDragging = true;
      this.lastDragX = e.clientX;
      return;
    }
    this.touchStart = { x: e.clientX, y: e.clientY };
  };

  private _onPointerMove = (e: PointerEvent) => {
    if (this.mode === 'hero' && this.heroDragging) {
      const dx = e.clientX - this.lastDragX;
      this.lastDragX = e.clientX;
      this.heroSpinOffset += dx * 0.014;
    }
  };

  private _onPointerUp = (e: PointerEvent) => {
    this.heroDragging = false;
    if (!this.touchStart || this.mode !== 'run' || this.paused) return;
    const dx = e.clientX - this.touchStart.x;
    const dy = e.clientY - this.touchStart.y;
    this.touchStart = null;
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
  };

  private _onKey = (e: KeyboardEvent) => {
    if (this.mode !== 'run' || this.paused) return;
    const k = e.key.toLowerCase();
    if (k === 'a' || k === 'arrowleft') this.moveLeft();
    else if (k === 'd' || k === 'arrowright') this.moveRight();
    else if (k === 'w' || k === 'arrowup' || k === ' ') this.jump();
    else if (k === 's' || k === 'arrowdown') this.slide();
    else if (k === 'f' || k === 'e') this.attack();
  };

  public moveLeft(): void {
    if (this.mode !== 'run' || this.paused || !this.runner || this.runner.ended) return;
    if (this.runner.lane > 0) {
      this.runner.lane -= 1;
      this.runner.lean = 0.35;
      audioService.lane();
    }
  }

  public moveRight(): void {
    if (this.mode !== 'run' || this.paused || !this.runner || this.runner.ended) return;
    if (this.runner.lane < 2) {
      this.runner.lane += 1;
      this.runner.lean = -0.35;
      audioService.lane();
    }
  }

  public jump(): void {
    if (this.mode !== 'run' || this.paused || !this.runner || this.runner.ended) return;
    if (this.runner.jetTimer > 0) return;
    if (this.runner.onGround) {
      this.runner.vy = this.runner.id === 'bunny' ? 15.6 : 14.0;
      this.runner.onGround = false;
      this.runner.slideTimer = 0;
      this.runner.flip = 0.01;
      audioService.jump();
      this.vfx.sparkle(this.runner.mesh.position, '#38bdf8', 7);
    }
  }

  public slide(): void {
    if (this.mode !== 'run' || this.paused || !this.runner || this.runner.ended) return;
    if (this.runner.jetTimer > 0) return;
    if (!this.runner.onGround) this.runner.vy = -24;
    this.runner.slideTimer = 0.65;
    audioService.slide();
    this.vfx.smoke(this.runner.mesh.position, 4);
  }

  public attack(): void {
    if (this.mode !== 'run' || this.paused || !this.runner || this.runner.ended) return;
    if (this.runner.attackTimer > 0) return;
    this.runner.attackTimer = 0.28;
    audioService.attack();
    this.vfx.fire(this.runner.mesh.position, 5);

    const r = this.runner;
    for (let i = 0; i < this.obstacles.length; i++) {
      const ob = this.obstacles[i];
      if (ob.destroyed || ob.type === 'ramp' || ob.type === 'train') continue;
      const inLane = Math.abs(ob.mesh.position.x - r.x) < 1.4;
      const inStrikeZ = ob.mesh.position.z > -7.0 && ob.mesh.position.z < 1.2;
      if (inLane && inStrikeZ) {
        ob.destroyed = true;
        ob.mesh.visible = false;
        r.score += 120;
        r.coins += 4;
        audioService.explosion();
        this.vfx.explosion(ob.mesh.position, '#fbbf24');
        this.shake = Math.max(this.shake, 0.16);
      }
    }
  }

  private _applyTheme(worldId: string): void {
    const w = this.worlds.find((t) => t.id === worldId) || this.worlds[0];
    this.theme = w;
    this.scene.background = new THREE.Color(w.sky);
    this.scene.fog = new THREE.FogExp2(w.fog, 0.0058);
  }

  private _clearWorld(): void {
    this.chunks.forEach((c) => this.trackGroup.remove(c));
    this.obstacles.forEach((o) => this.entityGroup.remove(o.mesh));
    this.coins.forEach((c) => this.entityGroup.remove(c.mesh));
    this.diamonds.forEach((d) => this.entityGroup.remove(d.mesh));
    this.powerups.forEach((p) => this.entityGroup.remove(p.mesh));
    this.chunks = [];
    this.obstacles = [];
    this.coins = [];
    this.diamonds = [];
    this.powerups = [];
    this.vfx.clear();
    this.ai.clear();
    while (this.entityGroup.children.length > 0) {
      const ch = this.entityGroup.children[0];
      if (ch.type === 'Mesh' && ch.visible === false) break;
      this.entityGroup.remove(ch);
    }
    this.menuRunner = null;
    this.previewHero = null;
  }

  private _buildHorizonBackdrop(biome: string): void {
    while (this.backdropGroup.children.length > 0) {
      this.backdropGroup.remove(this.backdropGroup.children[0]);
    }

    const sunColor = biome === 'aicity' ? '#ec4899' : '#fef08a';
    const sun = new THREE.Mesh(new THREE.SphereGeometry(14, 24, 24), new THREE.MeshBasicMaterial({ color: sunColor }));
    sun.position.set(0, 36, -165);
    this.backdropGroup.add(sun);

    // Instanced Cyber / Alpine Horizon Peaks (single draw call for high FPS!)
    const peakGeo = new THREE.ConeGeometry(16, 30, 6);
    const peakMat = new THREE.MeshStandardMaterial({
      color: biome === 'aicity' ? '#1e1b4b' : biome === 'city' ? '#334155' : '#475569',
      roughness: 0.85
    });
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, 12);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 12; i++) {
      const idx = i - 5.5;
      dummy.position.set(idx * 22, 11 + (i % 3) * 4, -145 - (i % 2) * 20);
      dummy.scale.setScalar(0.8 + (i % 3) * 0.25);
      dummy.updateMatrix();
      peaks.setMatrixAt(i, dummy.matrix);
    }
    this.backdropGroup.add(peaks);
  }

  private _addChunkScenery(g: THREE.Group, biome: string): void {
    [-1, 1].forEach((side) => {
      if (biome === 'forest' || biome === 'mountains') {
        const canal = new THREE.Mesh(new THREE.PlaneGeometry(3.5, CHUNK_LEN), this.mats.water);
        canal.rotation.x = -Math.PI / 2;
        canal.position.set(side * 6.8, -0.22, 0);
        g.add(canal);

        const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 });
        const leaf1 = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.7 });
        const leaf2 = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.65 });
        [-5, 4].forEach((oz, k) => {
          const x = side * (9.6 + k * 2.6);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 2.2, 7), trunkMat);
          trunk.position.set(x, 1.1, oz);
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.8, 8), leaf1);
          c1.position.set(x, 3.0, oz);
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.2, 8), leaf2);
          c2.position.set(x, 4.4, oz);
          g.add(trunk, c1, c2);
        });
      } else if (biome === 'city') {
        const h1 = 11 + Math.random() * 10;
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(5.6, h1, 6.4), this.mats.cityBuilding);
        bldg.position.set(side * 9.8, h1 / 2 - 0.2, -3);
        const h2 = 8 + Math.random() * 6;
        const bldg2 = new THREE.Mesh(new THREE.BoxGeometry(5.2, h2, 5.8), this.mats.cityBuilding);
        bldg2.position.set(side * 10.5, h2 / 2 - 0.2, 5.2);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6), this.mats.metalDark);
        pole.position.set(side * 5.6, 2.0, 0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }));
        bulb.position.set(side * 5.3, 4.1, 0);
        g.add(bldg, bldg2, pole, bulb);
      } else {
        const h1 = 15 + Math.random() * 11;
        const tower = new THREE.Mesh(new THREE.BoxGeometry(5.4, h1, 6.0), this.mats.cyberBuilding);
        tower.position.set(side * 9.8, h1 / 2 - 0.2, 0);
        const neonColor = side < 0 ? '#22d3ee' : '#ec4899';
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, h1 - 1, 6.1), new THREE.MeshBasicMaterial({ color: neonColor }));
        strip.position.set(side * 7.1, h1 / 2 - 0.2, 0);
        g.add(tower, strip);
      }
    });

    if ((biome === 'aicity' || biome === 'city') && Math.random() < 0.35) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.18, 8, 24, Math.PI), this.mats.glassNeon);
      arch.position.set(0, 0.2, 0);
      g.add(arch);

      const board = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.2), this.mats.billboard);
      board.position.set(0, 6.8, 0);
      g.add(board);
    }
  }

  private _makeChunk(zPos: number, biome: string): THREE.Group {
    const g = new THREE.Group();
    g.position.z = zPos;

    const road = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.5, CHUNK_LEN), this.mats.roadByBiome(biome, this.theme.track));
    road.position.y = -0.25;
    road.receiveShadow = true;
    g.add(road);

    const sideMat = new THREE.MeshStandardMaterial({ color: this.theme.ground, roughness: 0.85 });
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, CHUNK_LEN), sideMat);
    leftSide.position.set(-22.2, -0.5, 0);
    const rightSide = leftSide.clone();
    rightSide.position.x = 22.2;
    g.add(leftSide, rightSide);

    const stripeMat = new THREE.MeshBasicMaterial({
      color: biome === 'aicity' ? '#22d3ee' : '#f8fafc',
      transparent: true,
      opacity: 0.58
    });
    [-1.45, 1.45].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, CHUNK_LEN - 2), stripeMat);
      stripe.position.set(sx, 0.02, 0);
      g.add(stripe);
    });

    [-4.85, 4.85].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.78, CHUNK_LEN), this.mats.metalGold);
      rail.position.set(rx, 0.36, 0);
      g.add(rail);
    });

    this._addChunkScenery(g, biome);
    this.trackGroup.add(g);
    this.chunks.push(g);
    return g;
  }

  private _spawnEntitiesForZ(zPos: number, safe: boolean, biome: string): void {
    const coinLane = Math.floor(Math.random() * 3);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 14), this.mats.coin);
      c.rotation.x = Math.PI / 2;
      c.position.set(LANES[coinLane], 0.9, zPos - i * 2.5);
      this.entityGroup.add(c);
      this.coins.push({ mesh: c, collected: false });
    }

    if ((biome === 'city' || biome === 'aicity') && Math.random() < 0.5) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.ai.spawnNpcVehicle(buildHoverCar(this.mats, biome === 'aicity'), side, zPos - 4, 1.35);
    }

    if (safe) return;

    // Collectible Diamonds (Gems)
    if (Math.random() < 0.16) {
      const gem = buildDiamondCrystal(this.mats);
      gem.position.set(LANES[(coinLane + 2) % 3], 1.15, zPos - 2);
      this.entityGroup.add(gem);
      this.diamonds.push({ mesh: gem, collected: false });
    }

    if (Math.random() < 0.22) {
      const types = [
        { id: 'magnet', color: '#ec4899' },
        { id: 'shield', color: '#38bdf8' },
        { id: 'multiplier', color: '#fbbf24' },
        { id: 'jet', color: '#22c55e' }
      ];
      const pick = types[Math.floor(Math.random() * types.length)];
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: pick.color }));
      orb.position.set(LANES[(coinLane + 1) % 3], 1.1, zPos - 4);
      this.entityGroup.add(orb);
      this.powerups.push({ mesh: orb, type: pick.id, collected: false });
    }

    if (Math.random() < 0.24) {
      this.ai.spawnEnemy(buildPatrolDroneEnemy(this.mats), Math.floor(Math.random() * 3), zPos - 8);
    }

    const lanePick = Math.floor(Math.random() * 3);
    const kindRoll = Math.random();
    if (kindRoll < 0.25) {
      const hurdle = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.05, 0.55), this.mats.hazard);
      hurdle.position.set(LANES[lanePick], 0.52, zPos - 1);
      this.entityGroup.add(hurdle);
      this.obstacles.push({ mesh: hurdle, lane: lanePick, type: 'hurdle', hit: false, destroyed: false });
    } else if (kindRoll < 0.48) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.3, 1.4), this.mats.crate);
      crate.position.set(LANES[lanePick], 0.65, zPos - 1);
      this.entityGroup.add(crate);
      this.obstacles.push({ mesh: crate, lane: lanePick, type: 'crate', zLen: 1.4, hit: false, destroyed: false });
    } else if (kindRoll < 0.7) {
      const arch = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.2, 0.65), this.mats.hazard);
      beam.position.y = 2.05;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.35), this.mats.metalDark);
      pL.position.set(-1.15, 1.3, 0);
      const pR = pL.clone();
      pR.position.x = 1.15;
      arch.add(beam, pL, pR);
      arch.position.set(LANES[lanePick], 0, zPos - 1);
      this.entityGroup.add(arch);
      this.obstacles.push({ mesh: arch, lane: lanePick, type: 'high_beam', hit: false, destroyed: false });
    } else {
      const train = buildMaglevTrain(this.mats, biome);
      train.position.set(LANES[lanePick], 0, zPos - 4);
      this.entityGroup.add(train);
      const moving = Math.random() < 0.55;
      this.obstacles.push({
        mesh: train,
        lane: lanePick,
        type: 'train',
        zLen: 8.2,
        speedOffset: moving ? 7.5 : 0,
        hit: false,
        destroyed: false
      });

      if (!moving && Math.random() < 0.58) {
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.3, 3.4), this.mats.metalGold);
        ramp.rotation.x = 0.58;
        ramp.position.set(LANES[lanePick], 0.85, zPos + 1.8);
        this.entityGroup.add(ramp);
        this.obstacles.push({ mesh: ramp, lane: lanePick, type: 'ramp', zLen: 3.4, hit: false, destroyed: false });
      }
    }
  }

  public showMenuRunner(runnerId: string, worldId: string, custom?: HeroAppearance): void {
    this.mode = 'menu';
    this.paused = false;
    this._clearWorld();
    this._applyTheme(worldId);
    this._buildHorizonBackdrop(this.theme.biome);
    for (let i = 0; i < CHUNK_COUNT; i++) {
      this._makeChunk(12 - i * CHUNK_LEN, this.theme.biome);
    }
    const mesh = buildHeroModel(runnerId, this.mats, custom);
    mesh.position.set(0, 0, 0);
    this.entityGroup.add(mesh);
    this.menuRunner = mesh;
  }

  public showHeroPreview(runnerId: string, worldId: string, custom?: HeroAppearance): void {
    this.mode = 'hero';
    this.paused = false;
    this._clearWorld();
    this._applyTheme(worldId);
    this._buildHorizonBackdrop(this.theme.biome);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.2, 0.45, 24), this.mats.metalDark);
    ped.position.y = -0.22;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.06, 10, 36), this.mats.glassNeon);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this.entityGroup.add(ped, ring);

    const mesh = buildHeroModel(runnerId, this.mats, custom);
    mesh.scale.setScalar(1.32);
    mesh.rotation.y = Math.PI;
    this.entityGroup.add(mesh);
    this.previewHero = mesh;
    this.camera.position.set(0, 2.0, 5.2);
    this.camera.lookAt(0, 1.3, 0);
  }

  public startRun(
    opts: { runnerId: string; worldId: string; upgrades: Record<string, number>; custom?: HeroAppearance },
    callbacks: EngineCallbacks
  ): void {
    this.mode = 'run';
    this.paused = false;
    this.callbacks = callbacks;
    this.runStartMs = performance.now();
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this._clearWorld();
    this._applyTheme(opts.worldId);
    this._buildHorizonBackdrop(this.theme.biome);

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const z = 12 - i * CHUNK_LEN;
      this._makeChunk(z, this.theme.biome);
      this._spawnEntitiesForZ(z, i < 3, this.theme.biome);
    }

    const mesh = buildHeroModel(opts.runnerId, this.mats, opts.custom);
    this.entityGroup.add(mesh);
    const chaser = buildChaserBoss(this.mats);
    chaser.position.set(0, 0, 4.2);
    this.entityGroup.add(chaser);

    this.runner = {
      id: opts.runnerId,
      mode: 'run',
      mesh,
      chaser,
      upgrades: opts.upgrades,
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      onGround: true,
      lean: 0,
      flip: 0,
      slideTimer: 0,
      landTimer: 0,
      attackTimer: 0,
      health: 3,
      maxHealth: 3,
      speed: 18.0 * (this.theme.speed_multiplier || 1),
      distance: 0,
      coins: 0,
      diamonds: 0,
      score: 0,
      powerupsPicked: 0,
      dronesDestroyed: 0,
      magnetTimer: 0,
      shieldTimer: 0,
      multTimer: 0,
      jetTimer: 0,
      invulnTimer: 0,
      chaserDist: 4.0,
      biomeIndex: Math.max(0, this.worlds.findIndex((w) => w.id === opts.worldId)),
      ended: false
    };

    this.camera.position.set(0, 4.8, 7.6);
    this.camera.lookAt(0, 1.5, -8);
    audioService.speak(`${this.theme.name}. Go!`);
  }

  public reviveRun(): void {
    if (!this.runner) return;
    const r = this.runner;
    r.health = 2;
    r.ended = false;
    r.awaitingRevive = false;
    r.invulnTimer = 2.6;
    r.shieldTimer = Math.max(r.shieldTimer, 4.0);
    // Clear hazards directly around the player
    this.obstacles.forEach((ob) => {
      if (Math.abs(ob.mesh.position.z) < 16) {
        ob.destroyed = true;
        ob.mesh.visible = false;
      }
    });
    this.ai.enemies.forEach((en) => {
      if (Math.abs(en.mesh.position.z) < 16) {
        en.destroyed = true;
        en.mesh.visible = false;
      }
    });
    this.mode = 'run';
    this.paused = false;
    this.vfx.explosion(r.mesh.position, '#38bdf8');
    audioService.powerup();
    audioService.speak('Revived! Keep running!');
  }

  public finalizeDefeat(): void {
    if (!this.runner) return;
    this.runner.ended = true;
    this.runner.awaitingRevive = false;
    this.mode = 'defeat';
    this.callbacks.onGameOver?.(this._buildStats());
  }

  private _buildStats(): RunStats {
    const r = this.runner!;
    return {
      distance: Math.round(r.distance),
      coins: r.coins,
      diamonds: r.diamonds,
      score: r.score,
      durationSec: Math.max(1, (performance.now() - this.runStartMs) / 1000),
      powerupsPicked: r.powerupsPicked,
      dronesDestroyed: r.dronesDestroyed,
      maxCombo: this.maxCombo
    };
  }

  private _bumpCombo(): void {
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = 2.6;
  }

  private _activatePowerup(type: string): void {
    const r = this.runner!;
    r.powerupsPicked += 1;
    audioService.powerup();
    if (type === 'magnet') {
      r.magnetTimer = 8 + (r.upgrades.magnet || 1) * 1.5;
      this.callbacks.onBanner?.('COIN MAGNET ACTIVE!');
    } else if (type === 'shield') {
      r.shieldTimer = 10 + (r.upgrades.shield || 1) * 1.5;
      this.callbacks.onBanner?.('QUANTUM SHIELD ACTIVE!');
    } else if (type === 'multiplier') {
      r.multTimer = 10 + (r.upgrades.multiplier || 1) * 1.5;
      this.callbacks.onBanner?.('2X CREDIT BOOST!');
    } else if (type === 'jet') {
      r.jetTimer = 4.5 + (r.upgrades.jet || 1) * 1.0;
      this.callbacks.onBanner?.('SKY JET THRUSTER!');
      for (let i = 0; i < 14; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14), this.mats.coin);
        c.rotation.x = Math.PI / 2;
        c.position.set(LANES[i % 3], 6.4, -8 - i * 3.2);
        this.entityGroup.add(c);
        this.coins.push({ mesh: c, collected: false });
      }
    }
  }

  private _handlePlayerHit(): void {
    const r = this.runner!;
    if (r.shieldTimer > 0) {
      r.shieldTimer = 0;
      r.invulnTimer = 1.8;
      this.shake = 0.26;
      audioService.crash();
      this.vfx.explosion(r.mesh.position, '#38bdf8');
      this.callbacks.onBanner?.('SHIELD ABSORBED HIT!');
      return;
    }

    r.health = Math.max(0, r.health - 1);
    r.chaserDist = Math.max(1.8, r.chaserDist - 1.0);
    this.combo = 0;
    this.comboTimer = 0;
    this.shake = 0.34;
    this.callbacks.onHitFlash?.();
    audioService.crash();
    this.vfx.explosion(r.mesh.position, '#ef4444');

    if (r.health > 0) {
      r.invulnTimer = 1.8;
      this.callbacks.onBanner?.(`ARMOR HIT! ${r.health}/${r.maxHealth} HP`);
      return;
    }

    r.ended = true;
    r.awaitingRevive = true;
    this.callbacks.onCrashNeedRevive?.(this._buildStats());
  }

  public start(): void {
    if (this.raf) return;
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const now = performance.now();
      this.fpsFrames += 1;
      if (now - this.fpsLast >= 500) {
        this.fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLast));
        this.fpsFrames = 0;
        this.fpsLast = now;
      }

      const dt = Math.min(this.clock.getDelta(), 0.05);
      const elapsed = this.clock.elapsedTime;
      this.textures.waterRipple.offset.y -= dt * 0.65;
      this.textures.waterNormal.offset.y -= dt * 0.65;
      this.textures.updateBillboard(elapsed);

      if (this.mode === 'menu' && this.menuRunner) {
        const spd = 12;
        this.chunks.forEach((ch) => {
          ch.position.z += spd * dt;
          if (ch.position.z > 24) ch.position.z -= CHUNK_COUNT * CHUNK_LEN;
        });
        updateHeroAnimation(
          this.menuRunner,
          { mode: 'menu', speed: 12, onGround: true, slideTimer: 0, landTimer: 0, jetTimer: 0, shieldTimer: 0, attackTimer: 0, flip: 0, ended: false },
          dt,
          elapsed
        );
        // Cinematic orbital menu camera!
        this.camera.position.set(2.4 + Math.sin(elapsed * 0.35) * 1.1, 3.2 + Math.cos(elapsed * 0.5) * 0.3, -7.2);
        this.camera.lookAt(0, 1.35, 0);
        this._renderFrame();
      } else if (this.mode === 'hero' && this.previewHero) {
        this.previewHero.rotation.y = Math.PI + this.heroSpinOffset + Math.sin(elapsed * 0.7) * 0.45;
        this._renderFrame();
      } else if (this.mode === 'run' && this.runner && !this.paused && !this.runner.ended) {
        this._updateRun(dt, elapsed);
        this._renderFrame();
      } else if ((this.mode === 'defeat' || this.mode === 'victory') && this.runner) {
        updateHeroAnimation(this.runner.mesh, this.runner, dt, elapsed);
        this.vfx.update(dt);
        this._renderFrame();
      }
    };
    loop();
  }

  private _renderFrame(): void {
    if (this.quality === 'High' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private _updateRun(dt: number, elapsed: number): void {
    const r = this.runner!;
    const mult = this.theme.speed_multiplier || 1;
    r.speed = Math.min(38, (18.0 + r.distance * 0.013) * mult);
    const stepZ = r.speed * dt;
    r.distance += stepZ * 0.5;
    r.score += Math.round(stepZ * (r.id === 'king' ? 1.1 : 1));

    const targetIdx = (Math.floor(r.distance / 260) + r.biomeIndex) % this.worlds.length;
    const desired = this.worlds[targetIdx];
    if (desired && desired.id !== this.theme.id) {
      this._applyTheme(desired.id);
      this._buildHorizonBackdrop(desired.biome);
      this.callbacks.onBanner?.(`ENTERING ${desired.name.toUpperCase()}!`);
      audioService.speak(`Entering ${desired.name}`);
    }

    r.magnetTimer = Math.max(0, r.magnetTimer - dt);
    r.shieldTimer = Math.max(0, r.shieldTimer - dt);
    r.multTimer = Math.max(0, r.multTimer - dt);
    r.jetTimer = Math.max(0, r.jetTimer - dt);
    r.invulnTimer = Math.max(0, r.invulnTimer - dt);
    r.chaserDist = Math.min(4.8, r.chaserDist + dt * 0.25);
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 0;
    }

    stepHeroPhysics(r, this.obstacles, dt, () => this.vfx.smoke(r.mesh.position, 4));
    updateHeroAnimation(r.mesh, r, dt, elapsed);

    if (r.jetTimer > 0 && Math.random() < 0.65) {
      this.vfx.fire(r.mesh.position, 2);
      this.vfx.smoke(r.mesh.position, 1);
    }
    if (r.speed > 23 && Math.random() < 0.45) {
      this.vfx.speedLine();
    }

    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      ch.position.z += stepZ;
      if (ch.position.z > 24) {
        const newZ = ch.position.z - CHUNK_COUNT * CHUNK_LEN;
        this.trackGroup.remove(ch);
        const fresh = this._makeChunk(newZ, this.theme.biome);
        this.chunks[i] = fresh;
        this.chunks.pop();
        this._spawnEntitiesForZ(newZ, false, this.theme.biome);
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.mesh.position.z += stepZ;
      c.mesh.rotation.z += dt * 4;
      if (r.magnetTimer > 0 && !c.collected && c.mesh.position.z > -12 && c.mesh.position.z < 3) {
        c.mesh.position.lerp(new THREE.Vector3(r.x, r.y + 0.9, 0), 0.22);
      }
      if (!c.collected && Math.abs(c.mesh.position.z) < 1.15 && Math.abs(c.mesh.position.x - r.x) < 1.15 && Math.abs(c.mesh.position.y - (r.y + 0.8)) < 1.35) {
        c.collected = true;
        c.mesh.visible = false;
        this._bumpCombo();
        const comboBonus = Math.min(4, Math.floor(this.combo / 8));
        const m = (r.multTimer > 0 ? 2 : 1) * (r.id === 'cat' ? 1.15 : 1);
        r.coins += Math.round(1 * m);
        r.score += 25 + comboBonus * 10;
        audioService.coin();
        this.vfx.sparkle(c.mesh.position, '#fbbf24', 5);
      }
      if (c.mesh.position.z > 10 || c.collected) {
        this.entityGroup.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    for (let i = this.diamonds.length - 1; i >= 0; i--) {
      const d = this.diamonds[i];
      d.mesh.position.z += stepZ;
      d.mesh.rotation.y += dt * 3;
      if (!d.collected && Math.abs(d.mesh.position.z) < 1.2 && Math.abs(d.mesh.position.x - r.x) < 1.2 && Math.abs(d.mesh.position.y - (r.y + 0.9)) < 1.5) {
        d.collected = true;
        d.mesh.visible = false;
        this._bumpCombo();
        r.diamonds += 1;
        r.score += 120;
        audioService.powerup();
        this.vfx.sparkle(d.mesh.position, '#38bdf8', 10);
      }
      if (d.mesh.position.z > 10 || d.collected) {
        this.entityGroup.remove(d.mesh);
        this.diamonds.splice(i, 1);
      }
    }

    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const pu = this.powerups[i];
      pu.mesh.position.z += stepZ;
      pu.mesh.rotation.y += dt * 3;
      if (!pu.collected && Math.abs(pu.mesh.position.z) < 1.2 && Math.abs(pu.mesh.position.x - r.x) < 1.2 && Math.abs(pu.mesh.position.y - (r.y + 0.8)) < 1.5) {
        pu.collected = true;
        pu.mesh.visible = false;
        this.vfx.sparkle(pu.mesh.position, '#38bdf8', 10);
        this._activatePowerup(pu.type);
      }
      if (pu.mesh.position.z > 10 || pu.collected) {
        this.entityGroup.remove(pu.mesh);
        this.powerups.splice(i, 1);
      }
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];
      ob.mesh.position.z += stepZ + (ob.speedOffset || 0) * dt;
      const wheels = ob.mesh.userData?.wheels as THREE.Mesh[] | undefined;
      if (wheels) {
        wheels.forEach((w) => {
          w.rotation.x += dt * 9;
        });
      }
      if (checkObstacleImpact(r, ob)) {
        ob.hit = true;
        this._handlePlayerHit();
      }
      if (ob.mesh.position.z > 14 || ob.destroyed) {
        this.entityGroup.remove(ob.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    this.ai.update(r, stepZ, dt, elapsed, this.vfx, {
      onEnemyDestroyed: () => {
        this._bumpCombo();
        audioService.explosion();
        this.callbacks.onBanner?.('DRONE DESTROYED +150!');
        this.shake = Math.max(this.shake, 0.2);
      },
      onHitEnemy: () => this._handlePlayerHit()
    });

    this.vfx.update(dt);

    const baseFov = window.innerWidth > window.innerHeight ? 52 : 64;
    const targetFov = baseFov + Math.min(10, Math.max(0, (r.speed - 18) * 0.42)) + (r.jetTimer > 0 ? 6 : 0);
    if (Math.abs(targetFov - this.camera.fov) > 0.08) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }

    const camX = r.x * 0.55;
    const camY = 4.6 + r.y * 0.65;
    this.camera.position.x += (camX - this.camera.position.x) * Math.min(1, dt * 8);
    this.camera.position.y += (camY - this.camera.position.y) * Math.min(1, dt * 6);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt);
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 2;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 2;
    }
    this.camera.lookAt(r.x * 0.35, 1.5 + r.y * 0.5, -10);

    this.callbacks.onHud?.({
      distance: Math.round(r.distance),
      coins: r.coins,
      diamonds: r.diamonds,
      score: r.score,
      health: r.health,
      maxHealth: r.maxHealth,
      fps: this.fps,
      speedKmh: Math.round(r.speed * 4.5),
      combo: this.combo,
      comboPct: Math.round((this.comboTimer / 2.6) * 100),
      biomeName: this.theme.name,
      magnet: Math.ceil(r.magnetTimer),
      shield: Math.ceil(r.shieldTimer),
      mult: Math.ceil(r.multTimer),
      jet: Math.ceil(r.jetTimer)
    });
  }

  public dispose(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKey);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.pmrem.dispose();
    this.renderer.dispose();
  }
}
