import * as THREE from 'three';
import { RUNNERS, TRACK_WORLDS } from './dataLayer.js';
import { audioLayer } from './audioLayer.js';

const LANES = [-2.9, 0, 2.9];
const CHUNK_LEN = 18;
const CHUNK_COUNT = 12;

export class KingRunner3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;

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

    this._chunks = [];
    this._obstacles = [];
    this._coins = [];
    this._powerups = [];
    this._particles = [];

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
      if (Math.hypot(dx, dy) < 22) return;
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
      this._burst(this._runner.mesh.position, '#38bdf8', 7);
    }
  }

  slide() {
    if (this.mode !== 'run' || this.paused || !this._runner) return;
    if (this._runner.jetTimer > 0) return;
    if (!this._runner.onGround) this._runner.vy = -24;
    this._runner.slideTimer = 0.65;
    audioLayer.slide();
  }

  _buildRunnerMesh(runnerId) {
    const def = RUNNERS.find((r) => r.id === runnerId) || RUNNERS[0];
    const root = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.35, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: def.trim, roughness: 0.2, metalness: 0.72 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: def.cloak, roughness: 0.55 });
    const faceMat = new THREE.MeshStandardMaterial({ color: '#090d1f', roughness: 0.85 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);
    root.userData.body = bodyPivot;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.88, 12), bodyMat);
    torso.position.y = 0.85;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.14, 12), trimMat);
    belt.position.y = 0.6;
    bodyPivot.add(belt);

    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.9, 0.1), cloakMat);
    cape.position.set(0, 0.88, 0.36);
    cape.rotation.x = -0.32;
    bodyPivot.add(cape);
    root.userData.cape = cape;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 14), bodyMat);
    head.position.y = 1.54;
    head.castShadow = true;
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 12), faceMat);
    face.position.set(0, 1.52, -0.18);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeMat);
    eyeL.position.set(-0.11, 1.55, -0.44);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.11;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.24, 6), trimMat);
    crown.position.y = 2.02;
    bodyPivot.add(head, face, eyeL, eyeR, crown);

    const armGeo = new THREE.CylinderGeometry(0.11, 0.1, 0.56, 8);
    const armL = new THREE.Mesh(armGeo, bodyMat);
    armL.position.set(-0.48, 0.95, 0);
    const armR = armL.clone();
    armR.position.x = 0.48;
    bodyPivot.add(armL, armR);
    root.userData.armL = armL;
    root.userData.armR = armR;

    const legGeo = new THREE.CylinderGeometry(0.13, 0.12, 0.52, 8);
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.18, 0.28, 0);
    const legR = legL.clone();
    legR.position.x = 0.18;
    bodyPivot.add(legL, legR);
    root.userData.legL = legL;
    root.userData.legR = legR;

    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 16, 16),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.48 })
    );
    shield.position.y = 1.05;
    shield.visible = false;
    root.add(shield);
    root.userData.shield = shield;

    return root;
  }

  _buildChaserMesh() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 14, 14),
      new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.4 })
    );
    body.position.y = 1.05;
    const hornMat = new THREE.MeshStandardMaterial({ color: '#fbbf24' });
    const hL = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 8), hornMat);
    hL.position.set(-0.5, 1.9, 0);
    hL.rotation.z = 0.35;
    const hR = hL.clone();
    hR.position.x = 0.5;
    hR.rotation.z = -0.35;
    const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
    eye1.position.set(-0.3, 1.2, -0.78);
    const eye2 = eye1.clone();
    eye2.position.x = 0.3;
    g.add(body, hL, hR, eye1, eye2);
    return g;
  }

  _buildHorizonBackdrop(biome) {
    while (this._backdropGroup.children.length > 0) {
      this._backdropGroup.remove(this._backdropGroup.children[0]);
    }

    // Glowing Sun / Moon + Layered Distant Mountains + Skyline + Clouds
    const sunColor = biome === 'aicity' ? '#ec4899' : '#fef08a';
    const sun = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 20), new THREE.MeshBasicMaterial({ color: sunColor }));
    sun.position.set(0, 34, -155);
    this._backdropGroup.add(sun);

    // Distant Mountain Range Ring (always visible on horizon!)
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

    // Clouds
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
    this._particles = [];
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
    // Left and Right rich layered scenery: Forest, Mountains, Normal City, AI City!
    [-1, 1].forEach((side) => {
      if (biome === 'forest' || biome === 'mountains') {
        // Multi-tier pine forest
        const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f' });
        const leaf1 = new THREE.MeshStandardMaterial({ color: '#15803d' });
        const leaf2 = new THREE.MeshStandardMaterial({ color: '#22c55e' });
        [-5, 4].forEach((oz, k) => {
          const x = side * (7.2 + k * 2.5);
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 2.2, 7), trunkMat);
          trunk.position.set(x, 1.1, oz);
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.8, 8), leaf1);
          c1.position.set(x, 3.0, oz);
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.2, 8), leaf2);
          c2.position.set(x, 4.4, oz);
          g.add(trunk, c1, c2);
        });
        // Roadside mountain ridge
        if (biome === 'mountains') {
          const ridge = new THREE.Mesh(
            new THREE.ConeGeometry(6.5, 13, 5),
            new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.9 })
          );
          ridge.position.set(side * 16.5, 6.2, 0);
          const snow = new THREE.Mesh(
            new THREE.ConeGeometry(2.6, 5.2, 5),
            new THREE.MeshStandardMaterial({ color: '#f8fafc' })
          );
          snow.position.set(side * 16.5, 10.2, 0);
          g.add(ridge, snow);
        }
      } else if (biome === 'city') {
        // Normal City Skyscrapers + Lit Windows + Streetlamps
        const h1 = 10 + Math.random() * 9;
        const bldg = new THREE.Mesh(
          new THREE.BoxGeometry(5.6, h1, 6.4),
          new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.55 })
        );
        bldg.position.set(side * 9.8, h1 / 2 - 0.2, -3);
        const winBand = new THREE.Mesh(
          new THREE.BoxGeometry(5.7, h1 * 0.72, 4.6),
          new THREE.MeshBasicMaterial({ color: '#fef08a' })
        );
        winBand.position.set(side * 9.8, h1 * 0.52, -3);

        const h2 = 7 + Math.random() * 6;
        const bldg2 = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, h2, 5.8),
          new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 })
        );
        bldg2.position.set(side * 10.5, h2 / 2 - 0.2, 5.2);

        // Streetlamp
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
        pole.position.set(side * 5.6, 2.0, 0);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }));
        bulb.position.set(side * 5.3, 4.1, 0);
        g.add(bldg, winBand, bldg2, pole, bulb);
      } else {
        // AI Cyber City: Neon Skyscrapers + Glowing Strips + Floating Holorings + Drones
        const h1 = 14 + Math.random() * 10;
        const tower = new THREE.Mesh(
          new THREE.BoxGeometry(5.4, h1, 6.0),
          new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.25 })
        );
        tower.position.set(side * 9.8, h1 / 2 - 0.2, 0);
        const neonColor = side < 0 ? '#22d3ee' : '#ec4899';
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.25, h1 - 1, 6.1),
          new THREE.MeshBasicMaterial({ color: neonColor })
        );
        strip.position.set(side * 7.1, h1 / 2 - 0.2, 0);
        const drone = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
        drone.position.set(side * 5.5, 5.5, 3);
        g.add(tower, strip, drone);
      }
    });

    // Overhead Neon Arch on AI City
    if (biome === 'aicity' && Math.random() < 0.45) {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(5.4, 0.16, 8, 24, Math.PI),
        new THREE.MeshBasicMaterial({ color: '#22d3ee' })
      );
      arch.position.set(0, 0.2, 0);
      g.add(arch);
    }
  }

  _makeChunk(zPos, biome) {
    const g = new THREE.Group();
    g.position.z = zPos;

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 0.5, CHUNK_LEN),
      new THREE.MeshStandardMaterial({ color: this._theme.track, roughness: 0.75 })
    );
    road.position.y = -0.25;
    road.receiveShadow = true;
    g.add(road);

    const sideMat = new THREE.MeshStandardMaterial({ color: this._theme.ground, roughness: 0.85 });
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, CHUNK_LEN), sideMat);
    leftSide.position.set(-18.8, -0.5, 0);
    const rightSide = leftSide.clone();
    rightSide.position.x = 18.8;
    g.add(leftSide, rightSide);

    const stripeMat = new THREE.MeshBasicMaterial({ color: biome === 'aicity' ? '#22d3ee' : '#f8fafc', transparent: true, opacity: 0.55 });
    [-1.45, 1.45].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, CHUNK_LEN - 2), stripeMat);
      stripe.position.set(sx, 0.02, 0);
      g.add(stripe);
    });

    const railMat = new THREE.MeshStandardMaterial({ color: this._theme.rail, metalness: 0.45, roughness: 0.35 });
    [-4.85, 4.85].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, CHUNK_LEN), railMat);
      rail.position.set(rx, 0.35, 0);
      g.add(rail);
    });

    this._addChunkScenery(g, biome);
    this._trackGroup.add(g);
    this._chunks.push(g);
    return g;
  }

  _spawnObstaclesForZ(zPos, safe = false) {
    const coinMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.75, roughness: 0.2 });

    const coinLane = Math.floor(Math.random() * 3);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12), coinMat);
      c.rotation.x = Math.PI / 2;
      c.position.set(LANES[coinLane], 0.9, zPos - i * 2.5);
      this._entityGroup.add(c);
      this._coins.push({ mesh: c, collected: false });
    }

    if (safe) return;

    if (Math.random() < 0.24) {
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

    const lanePick = Math.floor(Math.random() * 3);
    const kindRoll = Math.random();
    if (kindRoll < 0.35) {
      const hurdle = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 1.05, 0.55),
        new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 })
      );
      hurdle.position.set(LANES[lanePick], 0.52, zPos - 1);
      this._entityGroup.add(hurdle);
      this._obstacles.push({ mesh: hurdle, lane: lanePick, type: 'hurdle', hit: false });
    } else if (kindRoll < 0.67) {
      const arch = new THREE.Group();
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.2, 0.65), new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.35 }));
      beam.position.y = 2.05;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.35), new THREE.MeshStandardMaterial({ color: '#475569' }));
      pL.position.set(-1.15, 1.3, 0);
      const pR = pL.clone();
      pR.position.x = 1.15;
      arch.add(beam, pL, pR);
      arch.position.set(LANES[lanePick], 0, zPos - 1);
      this._entityGroup.add(arch);
      this._obstacles.push({ mesh: arch, lane: lanePick, type: 'high_beam', hit: false });
    } else {
      // Detailed Royal Cart with Wheels & Headlights
      const cartGroup = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 2.1, 5.2), new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35 }));
      body.position.y = 1.25;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.25, 5.25), new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.6 }));
      trim.position.y = 2.25;
      const hlL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      hlL.position.set(-0.65, 0.9, 2.62);
      const hlR = hlL.clone();
      hlR.position.x = 0.65;
      cartGroup.add(body, trim, hlL, hlR);
      cartGroup.position.set(LANES[lanePick], 0, zPos - 3);
      this._entityGroup.add(cartGroup);
      this._obstacles.push({ mesh: cartGroup, lane: lanePick, type: 'cart', zLen: 5.2, hit: false });

      if (Math.random() < 0.55) {
        const ramp = new THREE.Mesh(
          new THREE.BoxGeometry(2.15, 0.3, 3.2),
          new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.5 })
        );
        ramp.rotation.x = 0.58;
        ramp.position.set(LANES[lanePick], 0.85, zPos + 1.0);
        this._entityGroup.add(ramp);
        this._obstacles.push({ mesh: ramp, lane: lanePick, type: 'ramp', zLen: 3.2, hit: false });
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

    const mesh = this._buildRunnerMesh(user.selectedRunner);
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

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 2.2, 0.45, 24),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.25 })
    );
    ped.position.y = -0.22;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.06, 10, 36), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    this._entityGroup.add(ped, ring);

    const mesh = this._buildRunnerMesh(user.selectedRunner);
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
      this._spawnObstaclesForZ(z, i < 3);
    }

    const mesh = this._buildRunnerMesh(user.selectedRunner);
    this._entityGroup.add(mesh);

    const chaser = this._buildChaserMesh();
    chaser.position.set(0, 0, 4.2);
    this._entityGroup.add(chaser);

    this._runner = {
      id: user.selectedRunner,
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
      biomeIndex: TRACK_WORLDS.findIndex((w) => w.id === user.selectedWorld),
      ended: false
    };

    this.camera.position.set(0, 4.8, 7.6);
    this.camera.lookAt(0, 1.5, -8);
  }

  _burst(pos, color, count = 10) {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pos.x, pos.y + 0.8, pos.z);
      this._entityGroup.add(m);
      this._particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6,
        vy: 2 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 6,
        life: 0.45
      });
    }
  }

  _activatePowerup(type) {
    const r = this._runner;
    r.powerupsPicked += 1;
    audioLayer.powerup();
    if (type === 'magnet') {
      r.magnetTimer = 8 + (r.upgrades.magnet || 1) * 1.5;
      this._callbacks.onBanner?.('COIN MAGNET ACTIVE!');
    } else if (type === 'shield') {
      r.shieldTimer = 10 + (r.upgrades.shield || 1) * 1.5;
      this._callbacks.onBanner?.('ROYAL SHIELD ACTIVE!');
    } else if (type === 'multiplier') {
      r.multTimer = 10 + (r.upgrades.multiplier || 1) * 1.5;
      this._callbacks.onBanner?.('2X GOLD MULTIPLIER!');
    } else if (type === 'jet') {
      r.jetTimer = 4.5 + (r.upgrades.jet || 1) * 1.0;
      this._callbacks.onBanner?.('SKY JET BOOST!');
      const coinMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.75, roughness: 0.2 });
      for (let i = 0; i < 14; i++) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12), coinMat);
        c.rotation.x = Math.PI / 2;
        c.position.set(LANES[i % 3], 6.4, -8 - i * 3.2);
        this._entityGroup.add(c);
        this._coins.push({ mesh: c, collected: false });
      }
    }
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
    const m = this._menuRunner;
    const s = Math.sin(elapsed * 14) * 0.55;
    m.userData.legL.rotation.x = s;
    m.userData.legR.rotation.x = -s;
    m.userData.armL.rotation.x = -s * 0.7;
    m.userData.armR.rotation.x = s * 0.7;
    m.userData.cape.rotation.x = -0.45 + Math.sin(elapsed * 10) * 0.12;
  }

  _updateRun(dt, elapsed) {
    const r = this._runner;
    r.speed = Math.min(38, 18.0 + r.distance * 0.013);
    const stepZ = r.speed * dt;
    r.distance += stepZ * 0.5;
    r.score += Math.round(stepZ * (r.id === 'king' ? 1.1 : 1));

    // Seamless Biome Progression every 250m (Forest -> Mountains -> Normal City -> AI City!)
    const targetIdx = (Math.floor(r.distance / 250) + Math.max(0, r.biomeIndex)) % TRACK_WORLDS.length;
    const desiredWorld = TRACK_WORLDS[targetIdx];
    if (desiredWorld && desiredWorld.id !== this._theme.id) {
      this._applyTheme(desiredWorld.id);
      this._buildHorizonBackdrop(desiredWorld.biome);
      this._callbacks.onBanner?.(`ENTERING ${desiredWorld.name.toUpperCase()}!`);
    }

    r.magnetTimer = Math.max(0, r.magnetTimer - dt);
    r.shieldTimer = Math.max(0, r.shieldTimer - dt);
    r.multTimer = Math.max(0, r.multTimer - dt);
    r.jetTimer = Math.max(0, r.jetTimer - dt);
    r.invulnTimer = Math.max(0, r.invulnTimer - dt);
    r.chaserDist = Math.min(4.8, r.chaserDist + dt * 0.4);
    r.mesh.userData.shield.visible = r.shieldTimer > 0;
    r.mesh.userData.shield.rotation.y += dt * 3;

    const targetX = LANES[r.lane];
    r.x += (targetX - r.x) * Math.min(1, dt * 15);
    r.lean *= 0.86;
    r.mesh.position.x = r.x;
    r.mesh.userData.body.rotation.z = r.lean;

    if (r.jetTimer > 0) {
      r.y += (6.2 - r.y) * Math.min(1, dt * 7);
      r.vy = 0;
      r.onGround = false;
      r.mesh.userData.body.scale.set(1, 1, 1);
      r.mesh.userData.body.rotation.x = -0.35;
    } else {
      if (r.slideTimer > 0) {
        r.slideTimer -= dt;
        r.mesh.userData.body.scale.set(1.15, 0.52, 1.15);
        r.mesh.userData.body.rotation.x = -0.45;
      } else {
        r.mesh.userData.body.scale.set(1, 1, 1);
      }

      r.vy -= 36 * dt;
      r.y += r.vy * dt;

      let floorY = 0;
      this._obstacles.forEach((ob) => {
        if (ob.lane === r.lane && ob.type === 'cart') {
          const zDiff = Math.abs(ob.mesh.position.z - r.mesh.position.z);
          if (zDiff < 2.8 && r.y >= 1.9) floorY = Math.max(floorY, 2.3);
        } else if (ob.lane === r.lane && ob.type === 'ramp') {
          const zDiff = ob.mesh.position.z - r.mesh.position.z;
          if (zDiff > -1.6 && zDiff < 1.6) {
            const rampY = ((1.6 - zDiff) / 3.2) * 2.3;
            floorY = Math.max(floorY, rampY);
          }
        }
      });

      if (r.y <= floorY) {
        r.y = floorY;
        r.vy = 0;
        r.onGround = true;
        r.flip = 0;
        if (r.slideTimer <= 0) r.mesh.userData.body.rotation.x = 0.08;
      } else if (r.flip > 0) {
        r.flip += dt * 13;
        r.mesh.userData.body.rotation.x = -Math.min(Math.PI * 2, r.flip);
      }
    }
    r.mesh.position.y = r.y;

    const stride = Math.sin(elapsed * (14 + r.speed * 0.25)) * 0.65;
    r.mesh.userData.legL.rotation.x = r.onGround ? stride : 0.4;
    r.mesh.userData.legR.rotation.x = r.onGround ? -stride : -0.4;
    r.mesh.userData.armL.rotation.x = -stride * 0.8;
    r.mesh.userData.armR.rotation.x = stride * 0.8;
    r.mesh.userData.cape.rotation.x = -0.48 + Math.sin(elapsed * 12) * 0.14;

    r.chaser.position.x += (r.x - r.chaser.position.x) * dt * 6;
    r.chaser.position.z = r.chaserDist;
    r.chaser.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.45;

    // Recycle Chunks with current biome scenery!
    for (let i = 0; i < this._chunks.length; i++) {
      const ch = this._chunks[i];
      ch.position.z += stepZ;
      if (ch.position.z > 24) {
        const newZ = ch.position.z - CHUNK_COUNT * CHUNK_LEN;
        this._trackGroup.remove(ch);
        const fresh = this._makeChunk(newZ, this._theme.biome);
        this._chunks[i] = fresh;
        this._chunks.pop(); // remove duplicate pushed by _makeChunk
        this._spawnObstaclesForZ(newZ, false);
      }
    }

    for (let i = this._coins.length - 1; i >= 0; i--) {
      const c = this._coins[i];
      c.mesh.position.z += stepZ;
      c.mesh.rotation.z += dt * 4;
      if (r.magnetTimer > 0 && !c.collected && c.mesh.position.z > -12 && c.mesh.position.z < 3) {
        c.mesh.position.lerp(new THREE.Vector3(r.x, r.y + 0.9, 0), 0.22);
      }
      if (!c.collected && Math.abs(c.mesh.position.z) < 1.15 && Math.abs(c.mesh.position.x - r.x) < 1.15 && Math.abs(c.mesh.position.y - (r.y + 0.8)) < 1.35) {
        c.collected = true;
        c.mesh.visible = false;
        const mult = (r.multTimer > 0 ? 2 : 1) * (r.id === 'cat' ? 1.15 : 1);
        r.coins += Math.round(1 * mult);
        r.score += 25;
        audioLayer.coin();
        this._burst(c.mesh.position, '#fbbf24', 5);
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
      if (!pu.collected && Math.abs(pu.mesh.position.z) < 1.2 && Math.abs(pu.mesh.position.x - r.x) < 1.2 && Math.abs(pu.mesh.position.y - (r.y + 0.8)) < 1.5) {
        pu.collected = true;
        pu.mesh.visible = false;
        this._burst(pu.mesh.position, '#38bdf8', 12);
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

      const zHalf = ob.zLen ? ob.zLen * 0.5 : 0.45;
      const inLane = Math.abs(ob.mesh.position.x - r.x) < 1.05;
      const inZ = Math.abs(ob.mesh.position.z) < zHalf + 0.42;

      if (!ob.hit && inLane && inZ && r.invulnTimer <= 0 && r.jetTimer <= 0) {
        let crashed = false;
        if (ob.type === 'hurdle' && r.y < 0.95) crashed = true;
        else if (ob.type === 'high_beam' && r.slideTimer <= 0 && r.y < 1.4) crashed = true;
        else if (ob.type === 'cart' && r.y < 1.85) crashed = true;

        if (crashed) {
          ob.hit = true;
          if (r.shieldTimer > 0) {
            r.shieldTimer = 0;
            r.invulnTimer = 1.6;
            this._shake = 0.28;
            audioLayer.crash();
            this._burst(r.mesh.position, '#38bdf8', 18);
            this._callbacks.onBanner?.('SHIELD SAVED YOU!');
          } else {
            r.ended = true;
            this._shake = 0.35;
            audioLayer.crash();
            this._burst(r.mesh.position, '#ef4444', 22);
            this._callbacks.onCrash?.({
              distance: Math.round(r.distance),
              coins: r.coins,
              score: r.score,
              powerupsPicked: r.powerupsPicked
            });
          }
        }
      }

      if (ob.mesh.position.z > 12) {
        this._entityGroup.remove(ob.mesh);
        this._obstacles.splice(i, 1);
      }
    }

    for (let i = this._particles.length - 1; i >= 0; i--) {
      const pt = this._particles[i];
      pt.life -= dt;
      pt.vy -= 14 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 2));
      if (pt.life <= 0) {
        this._entityGroup.remove(pt.mesh);
        this._particles.splice(i, 1);
      }
    }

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
