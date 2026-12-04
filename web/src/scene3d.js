import * as THREE from 'three';
import { CHARACTERS, SKINS, HATS, EFFECTS } from './state.js';
import { sound } from './audio.js';

export class Chaosverse3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#13245e');
    this.scene.fog = new THREE.FogExp2('#1b337a', 0.011);

    this.camera = new THREE.PerspectiveCamera(52, 9 / 16, 0.1, 220);
    this.mode = 'menu'; // 'menu' | 'character' | 'play'
    this.playModeId = 'chaos_island';

    this.input = { x: 0, y: 0, jump: false, dash: false, ability: false };
    this.keys = new Set();
    this._raf = null;
    this._clock = new THREE.Clock();
    this._worldGroup = new THREE.Group();
    this.scene.add(this._worldGroup);

    this._hudCb = null;
    this._endCb = null;
    this._minimapCanvas = null;

    this._setupLights();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => this._onKey(e, true));
    window.addEventListener('keyup', (e) => this._onKey(e, false));
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight('#bfe4ff', '#1e293b', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.45);
    sun.position.set(18, 32, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 90;
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    const rim = new THREE.PointLight('#38bdf8', 1.2, 45);
    rim.position.set(-14, 10, -14);
    this.scene.add(rim);
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(540, rect.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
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
    if (this.mode !== 'play' || !this._player) return;
    if (this._player.onGround) {
      this._player.vy = this.playModeId === 'glitch_race' ? 13.5 : 10.5;
      this._player.onGround = false;
      sound.jump();
    }
  }

  triggerDash() {
    if (this.mode !== 'play' || !this._player) return;
    if (this._player.dashCd <= 0) {
      this._player.dashTimer = 0.24;
      this._player.dashCd = 1.4;
      sound.dash();
    }
  }

  triggerAbility() {
    if (this.mode !== 'play' || !this._player) return;
    if (this._player.abilityCd <= 0) {
      this._player.abilityTimer = 0.35;
      this._player.abilityCd = 1.1;
      sound.hit();
      this._performAttack();
    }
  }

  _clearWorld() {
    while (this._worldGroup.children.length > 0) {
      this._worldGroup.remove(this._worldGroup.children[0]);
    }
  }

  buildHeroMesh(profile) {
    const ch = CHARACTERS.find((c) => c.id === profile.currentCharacter) || CHARACTERS[0];
    const sk = SKINS.find((s) => s.id === profile.currentSkin) || SKINS[0];
    const hat = HATS.find((h) => h.id === profile.currentHat) || HATS[0];
    const eff = EFFECTS.find((e) => e.id === profile.currentEffect) || EFFECTS[0];

    const root = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({ color: sk.armor, roughness: 0.35, metalness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: sk.trim, roughness: 0.25, metalness: 0.65 });
    const cloakMat = new THREE.MeshStandardMaterial({ color: ch.cloak, roughness: 0.6 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: ch.color, roughness: 0.45 });
    const faceMat = new THREE.MeshStandardMaterial({ color: '#090d1f', roughness: 0.8 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: eff.color });

    // Torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.95, 12), bodyMat);
    torso.position.y = 0.72;
    torso.castShadow = true;
    root.add(torso);

    // Belt
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.5, 0.16, 12), trimMat);
    belt.position.y = 0.5;
    root.add(belt);

    // Cape
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.12), cloakMat);
    cape.position.set(0, 0.72, -0.36);
    cape.rotation.x = 0.22;
    cape.castShadow = true;
    root.add(cape);

    // Head / Hood
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 16), hoodMat);
    head.position.y = 1.48;
    head.castShadow = true;
    root.add(head);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 14), faceMat);
    face.position.set(0, 1.46, 0.18);
    root.add(face);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), eyeMat);
    eyeL.position.set(-0.13, 1.49, 0.48);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.13;
    root.add(eyeL, eyeR);

    // Hat / Crown
    const hatMat = new THREE.MeshStandardMaterial({ color: hat.color, metalness: 0.6, roughness: 0.25 });
    if (hat.id === 'visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.22), hatMat);
      visor.position.set(0, 1.52, 0.44);
      root.add(visor);
    } else {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.24, 6), hatMat);
      crown.position.y = 1.98;
      root.add(crown);
    }

    // Glowing Energy Sword
    const swordGroup = new THREE.Group();
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.35, 8), trimMat);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 1.05, 0.04),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    blade.position.y = 0.62;
    swordGroup.add(hilt, blade);
    swordGroup.position.set(0.58, 0.95, 0.25);
    swordGroup.rotation.set(0.5, 0, -0.35);
    root.add(swordGroup);
    root.userData.sword = swordGroup;
    root.userData.cape = cape;

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.14, 0.13, 0.45, 8);
    const legL = new THREE.Mesh(legGeo, bodyMat);
    legL.position.set(-0.18, 0.22, 0);
    const legR = legL.clone();
    legR.position.x = 0.18;
    root.add(legL, legR);
    root.userData.legL = legL;
    root.userData.legR = legR;

    return root;
  }

  _buildFloatingIsland(withCastle = true) {
    const island = new THREE.Group();

    // Sea plane
    const sea = new THREE.Mesh(
      new THREE.CylinderGeometry(58, 58, 0.5, 48),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.25, metalness: 0.1 })
    );
    sea.position.y = -1.2;
    sea.receiveShadow = true;
    island.add(sea);
    this._sea = sea;

    // Main grassy island
    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 20, 2.2, 36),
      new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.85 })
    );
    grass.position.y = -0.6;
    grass.receiveShadow = true;
    island.add(grass);

    // Stone path & bridge
    const pathMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.8 });
    const path = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 34), pathMat);
    path.position.set(0, 0.52, 0);
    path.receiveShadow = true;
    island.add(path);

    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(5, 0.35, 7),
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.7 })
    );
    bridge.position.set(0, 0.72, -3);
    bridge.castShadow = true;
    island.add(bridge);

    // Trees & rocks
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350f' });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#16a34a' });
    const treePositions = [
      [-12, -10], [12, -9], [-14, 4], [14, 6], [-8, 13], [9, 14], [-17, -2], [17, -3]
    ];
    treePositions.forEach(([x, z]) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.1, 8), trunkMat);
      trunk.position.y = 1.5;
      trunk.castShadow = true;
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3.2, 8), leafMat);
      top.position.y = 3.6;
      top.castShadow = true;
      tree.add(trunk, top);
      tree.position.set(x, 0, z);
      island.add(tree);
    });

    if (withCastle) {
      const stoneMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.65 });
      const roofMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4 });
      const keep = new THREE.Mesh(new THREE.BoxGeometry(6.5, 5.5, 5.5), stoneMat);
      keep.position.set(0, 3.2, -15);
      keep.castShadow = true;
      island.add(keep);

      [[-3.2, -12.5], [3.2, -12.5], [-3.2, -17.5], [3.2, -17.5]].forEach(([tx, tz]) => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 7.2, 12), stoneMat);
        tower.position.set(tx, 4.0, tz);
        tower.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.4, 12), roofMat);
        roof.position.set(tx, 8.6, tz);
        island.add(tower, roof);
      });
    }

    // Floating clouds
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
    this._clouds = [];
    for (let i = 0; i < 8; i++) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 10), cloudMat);
      cl.scale.set(1.8, 0.7, 1.1);
      const ang = (i / 8) * Math.PI * 2;
      cl.position.set(Math.cos(ang) * 32, 9 + (i % 3) * 2.5, Math.sin(ang) * 32);
      island.add(cl);
      this._clouds.push(cl);
    }

    return island;
  }

  showMenuScene(profile) {
    this.mode = 'menu';
    this._clearWorld();
    this.scene.background = new THREE.Color('#142561');
    const island = this._buildFloatingIsland(true);
    this._worldGroup.add(island);

    const hero = this.buildHeroMesh(profile);
    hero.position.set(0, 0.5, 3);
    this._worldGroup.add(hero);
    this._menuHero = hero;

    this.camera.position.set(0, 9.5, 22);
    this.camera.lookAt(0, 2.5, -4);
  }

  showCharacterScene(profile) {
    this.mode = 'character';
    this._clearWorld();
    this.scene.background = new THREE.Color('#1a1046');

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.6, 0.6, 24),
      new THREE.MeshStandardMaterial({ color: '#312e81', metalness: 0.5, roughness: 0.3 })
    );
    ped.position.y = -0.3;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 12, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    this._worldGroup.add(ped, ring);

    const hero = this.buildHeroMesh(profile);
    hero.scale.setScalar(1.35);
    this._worldGroup.add(hero);
    this._previewHero = hero;

    this.camera.position.set(0, 2.1, 5.8);
    this.camera.lookAt(0, 1.3, 0);
  }

  startMatch(modeId, profile, { onHud, onEnd, minimapCanvas }) {
    this.mode = 'play';
    this.playModeId = modeId;
    this._hudCb = onHud;
    this._endCb = onEnd;
    this._minimapCanvas = minimapCanvas;
    this._clearWorld();

    this.scene.background = new THREE.Color(modeId === 'glitch_race' ? '#1e1b4b' : '#103578');
    const island = this._buildFloatingIsland(modeId !== 'glitch_race');
    this._worldGroup.add(island);

    // Player entity
    const mesh = this.buildHeroMesh(profile);
    mesh.position.set(0, 0.5, modeId === 'glitch_race' ? 18 : 8);
    this._worldGroup.add(mesh);

    this._player = {
      mesh,
      vy: 0,
      onGround: true,
      hp: 100,
      maxHp: 100,
      dashTimer: 0,
      dashCd: 0,
      abilityTimer: 0,
      abilityCd: 0,
      score: 0,
      coins: 0,
      wormTail: []
    };

    // Spawn coins & treasures
    this._coins = [];
    const coinMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.7, roughness: 0.2, emissive: '#92400e', emissiveIntensity: 0.3 });
    const count = modeId === 'treasure_hunt' ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const geo = modeId === 'treasure_hunt' ? new THREE.BoxGeometry(0.95, 0.7, 0.75) : new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14);
      const item = new THREE.Mesh(geo, coinMat);
      if (modeId !== 'treasure_hunt') item.rotation.x = Math.PI / 2;
      const ang = (i / count) * Math.PI * 2;
      const rad = modeId === 'glitch_race' ? 2 + (i % 3) * 2 : 5 + (i % 4) * 3.8;
      item.position.set(
        modeId === 'glitch_race' ? (i % 3 - 1) * 3.2 : Math.cos(ang) * rad,
        1.1,
        modeId === 'glitch_race' ? 14 - i * 2.8 : Math.sin(ang) * rad
      );
      this._worldGroup.add(item);
      this._coins.push(item);
    }

    // Spawn bots / monsters
    this._bots = [];
    const botColors = ['#9333ea', '#ef4444', '#f97316', '#ec4899', '#22c55e'];
    const botCount = modeId === 'monster_arena' ? 10 : 19;
    for (let i = 0; i < botCount; i++) {
      const bGroup = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: botColors[i % botColors.length], roughness: 0.5 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), mat);
      body.position.y = 0.65;
      body.castShadow = true;
      const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      eye1.position.set(-0.18, 0.8, 0.48);
      const eye2 = eye1.clone();
      eye2.position.x = 0.18;
      bGroup.add(body, eye1, eye2);

      const ang = (i / botCount) * Math.PI * 2;
      const rad = 7 + (i % 3) * 4.5;
      bGroup.position.set(Math.cos(ang) * rad, 0.5, Math.sin(ang) * rad);
      this._worldGroup.add(bGroup);
      this._bots.push({
        mesh: bGroup,
        vx: (Math.random() - 0.5) * 3.5,
        vz: (Math.random() - 0.5) * 3.5,
        hp: modeId === 'monster_arena' ? 60 : 40,
        alive: true
      });
    }

    this._matchTime = 84; // matches 01:24 in screenshot!
    this._finished = false;
  }

  _performAttack() {
    if (!this._player) return;
    const pPos = this._player.mesh.position;
    this._bots.forEach((b) => {
      if (!b.alive) return;
      if (b.mesh.position.distanceTo(pPos) < 3.4) {
        b.hp -= 40;
        if (b.hp <= 0) {
          b.alive = false;
          b.mesh.visible = false;
          this._player.score += 150;
          this._player.coins += 35;
          sound.coin();
        }
      }
    });
  }

  _finishMatch(won) {
    if (this._finished) return;
    this._finished = true;
    const aliveBots = this._bots ? this._bots.filter((b) => b.alive).length : 0;
    const rank = won ? 1 : Math.min(20, aliveBots + 1);
    const coins = won ? 500 + this._player.coins : 120 + this._player.coins;
    const xp = won ? 50 + Math.round(this._player.score / 20) : 25;
    if (won) sound.victory();
    this._endCb?.({ rank, coins, xp, score: this._player.score, won });
  }

  _drawMinimap() {
    if (!this._minimapCanvas || !this._player) return;
    const ctx = this._minimapCanvas.getContext('2d');
    const w = this._minimapCanvas.width;
    const h = this._minimapCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(10, 26, 68, 0.82)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Island circle
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.36, 0, Math.PI * 2);
    ctx.fill();

    const scale = (w / 2) / 26;
    // Coins
    ctx.fillStyle = '#fbbf24';
    this._coins.forEach((c) => {
      if (!c.visible) return;
      const x = w / 2 + c.position.x * scale;
      const y = h / 2 + c.position.z * scale;
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
    });
    // Bots
    ctx.fillStyle = '#f43f5e';
    this._bots.forEach((b) => {
      if (!b.alive) return;
      const x = w / 2 + b.mesh.position.x * scale;
      const y = h / 2 + b.mesh.position.z * scale;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    // Player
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
          c.position.y += Math.sin(elapsed * 0.9 + i) * 0.004;
        });
      }

      if (this.mode === 'menu' && this._menuHero) {
        this._menuHero.rotation.y = Math.sin(elapsed * 0.8) * 0.4;
      } else if (this.mode === 'character' && this._previewHero) {
        this._previewHero.rotation.y = elapsed * 0.9;
      } else if (this.mode === 'play' && this._player && !this._finished) {
        this._updatePlay(dt, elapsed);
      }

      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  _updatePlay(dt, elapsed) {
    const p = this._player;
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.abilityCd = Math.max(0, p.abilityCd - dt);
    if (p.dashTimer > 0) p.dashTimer -= dt;
    if (p.abilityTimer > 0) {
      p.abilityTimer -= dt;
      if (p.mesh.userData.sword) p.mesh.userData.sword.rotation.x = 1.6;
    } else if (p.mesh.userData.sword) {
      p.mesh.userData.sword.rotation.x = 0.5;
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

    const speed = (p.dashTimer > 0 ? 15.5 : 8.2) * (this.playModeId === 'wormverse' ? 1.15 : 1);
    p.mesh.position.x += mx * speed * dt;
    p.mesh.position.z += mz * speed * dt;

    // Keep on island
    const dist = Math.hypot(p.mesh.position.x, p.mesh.position.z);
    if (dist > 22.2) {
      p.mesh.position.x *= 22.2 / dist;
      p.mesh.position.z *= 22.2 / dist;
    }

    if (len > 0.1) {
      p.mesh.rotation.y = Math.atan2(mx, mz);
      const swing = Math.sin(elapsed * 14) * 0.4;
      if (p.mesh.userData.legL) p.mesh.userData.legL.rotation.x = swing;
      if (p.mesh.userData.legR) p.mesh.userData.legR.rotation.x = -swing;
    }

    // Gravity
    p.vy -= 26 * dt;
    p.mesh.position.y += p.vy * dt;
    if (p.mesh.position.y <= 0.5) {
      p.mesh.position.y = 0.5;
      p.vy = 0;
      p.onGround = true;
    }

    // Coins / Treasures collection
    let remainingCoins = 0;
    this._coins.forEach((c) => {
      if (!c.visible) return;
      c.rotation.z += dt * 3;
      if (c.position.distanceTo(p.mesh.position) < 1.5) {
        c.visible = false;
        p.coins += this.playModeId === 'treasure_hunt' ? 50 : 20;
        p.score += 100;
        sound.coin();
      } else {
        remainingCoins++;
      }
    });

    // Bots AI
    let aliveCount = 1;
    this._bots.forEach((b, idx) => {
      if (!b.alive) return;
      aliveCount++;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.position.y = 0.5 + Math.abs(Math.sin(elapsed * 5 + idx)) * 0.18;
      const bd = Math.hypot(b.mesh.position.x, b.mesh.position.z);
      if (bd > 21) {
        b.vx *= -1;
        b.vz *= -1;
      }
      if (b.mesh.position.distanceTo(p.mesh.position) < 1.25 && p.dashTimer <= 0) {
        p.hp = Math.max(0, p.hp - 12 * dt);
      }
    });

    // Camera follow
    const targetCam = new THREE.Vector3(p.mesh.position.x, p.mesh.position.y + 6.4, p.mesh.position.z + 9.2);
    this.camera.position.lerp(targetCam, 0.1);
    this.camera.lookAt(p.mesh.position.x, p.mesh.position.y + 1.1, p.mesh.position.z - 1.5);

    this._matchTime = Math.max(0, this._matchTime - dt);
    this._drawMinimap();

    this._hudCb?.({
      alive: aliveCount,
      total: this._bots.length + 1,
      time: Math.ceil(this._matchTime),
      hp: Math.round(p.hp),
      score: p.score,
      coins: p.coins
    });

    if (p.hp <= 0) {
      this._finishMatch(false);
    } else if (
      (this.playModeId === 'treasure_hunt' && remainingCoins === 0) ||
      (this.playModeId === 'glitch_race' && p.mesh.position.z < -17) ||
      aliveCount === 1 ||
      this._matchTime <= 0
    ) {
      this._finishMatch(true);
    }
  }
}
