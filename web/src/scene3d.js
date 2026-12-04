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
    this.scene.background = new THREE.Color('#6b98cc');
    this.scene.fog = new THREE.FogExp2('#88b3db', 0.009);

    this.camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.1, 220);
    this.mode = 'menu';
    this.playModeId = 'chaos_island';

    this.input = { x: 0, y: 0 };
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
    const hemi = new THREE.HemisphereLight('#e0f2fe', '#334155', 1.25);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.55);
    sun.position.set(18, 30, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    const runeLight = new THREE.PointLight('#38bdf8', 1.4, 30);
    runeLight.position.set(-4, 5, 6);
    this.scene.add(runeLight);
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
      this._player.dashTimer = 0.25;
      this._player.dashCd = 1.3;
      sound.dash();
    }
  }

  triggerAbility() {
    if (this.mode !== 'play' || !this._player) return;
    if (this._player.abilityCd <= 0) {
      this._player.abilityTimer = 0.35;
      this._player.abilityCd = 0.9;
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

    const tunicMat = new THREE.MeshToonMaterial({ color: sk.armor });
    const trimMat = new THREE.MeshToonMaterial({ color: sk.trim });
    const scarfMat = new THREE.MeshToonMaterial({ color: ch.cloak });
    const skinMat = new THREE.MeshToonMaterial({ color: '#fde6d0' });
    const hairMat = new THREE.MeshToonMaterial({ color: '#1e293b' });
    const bootMat = new THREE.MeshToonMaterial({ color: '#451a03' });

    // Torso tunic
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.92, 12), tunicMat);
    torso.position.y = 0.78;
    torso.castShadow = true;
    root.add(torso);

    // Belt + shoulder scarf
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.43, 0.14, 12), trimMat);
    belt.position.y = 0.56;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.1, 8, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.24;
    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.82, 0.08), scarfMat);
    scarfTail.position.set(0, 0.85, -0.34);
    scarfTail.rotation.x = 0.25;
    root.add(belt, scarf, scarfTail);

    // Head + cel-shaded hair
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), skinMat);
    head.position.y = 1.56;
    head.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.41, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    hair.position.set(0, 1.61, -0.04);
    hair.rotation.x = -0.2;
    root.add(head, hair);

    // Eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeMat);
    eyeL.position.set(-0.12, 1.55, 0.34);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.12;
    root.add(eyeL, eyeR);

    // Optional Hat / Crown / Visor
    if (hat.id === 'crown') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.21, 0.18, 6), trimMat);
      crown.position.y = 1.98;
      root.add(crown);
    } else if (hat.id === 'visor') {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 0.16), new THREE.MeshBasicMaterial({ color: eff.color }));
      visor.position.set(0, 1.58, 0.33);
      root.add(visor);
    }

    // Glowing Cyan Rune Blade
    const swordGroup = new THREE.Group();
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), trimMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.08), trimMat);
    guard.position.y = 0.15;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 1.25, 0.04),
      new THREE.MeshBasicMaterial({ color: eff.color })
    );
    blade.position.y = 0.78;
    swordGroup.add(hilt, guard, blade);
    swordGroup.position.set(0.54, 0.95, 0.24);
    swordGroup.rotation.set(0.55, 0, -0.4);
    root.add(swordGroup);
    root.userData.sword = swordGroup;

    // Legs
    const legGeo = new THREE.CylinderGeometry(0.12, 0.11, 0.48, 8);
    const legL = new THREE.Mesh(legGeo, bootMat);
    legL.position.set(-0.16, 0.24, 0);
    const legR = legL.clone();
    legR.position.x = 0.16;
    root.add(legL, legR);
    root.userData.legL = legL;
    root.userData.legR = legR;

    return root;
  }

  _buildFloatingIsland(withCastle = true) {
    const island = new THREE.Group();

    // Sea / sky basin
    const sea = new THREE.Mesh(
      new THREE.CylinderGeometry(62, 62, 0.5, 48),
      new THREE.MeshToonMaterial({ color: '#38bdf8' })
    );
    sea.position.y = -1.3;
    island.add(sea);

    // Main grassy plateau
    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 20, 2.4, 36),
      new THREE.MeshToonMaterial({ color: '#4ade80' })
    );
    grass.position.y = -0.6;
    grass.receiveShadow = true;
    island.add(grass);

    // Stone ruin bridge & pathway (matching cel-shaded RPG bridge)
    const stoneMat = new THREE.MeshToonMaterial({ color: '#cbd5e1' });
    const bridgeMat = new THREE.MeshToonMaterial({ color: '#94a3b8' });
    const path = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.22, 34), stoneMat);
    path.position.set(0, 0.55, 0);
    path.receiveShadow = true;
    island.add(path);

    const railL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 16), bridgeMat);
    railL.position.set(-2.5, 0.95, 0);
    const railR = railL.clone();
    railR.position.x = 2.5;
    island.add(railL, railR);

    // Trees
    const trunkMat = new THREE.MeshToonMaterial({ color: '#78350f' });
    const leafMat = new THREE.MeshToonMaterial({ color: '#22c55e' });
    [[-12, -10], [12, -9], [-14, 4], [14, 6], [-8, 13], [9, 14]].forEach(([x, z]) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 2.2, 8), trunkMat);
      trunk.position.y = 1.5;
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.4, 8), leafMat);
      top.position.y = 3.6;
      tree.add(trunk, top);
      tree.position.set(x, 0, z);
      island.add(tree);
    });

    if (withCastle) {
      const roofMat = new THREE.MeshToonMaterial({ color: '#475569' });
      const keep = new THREE.Mesh(new THREE.BoxGeometry(6.8, 6.2, 5.5), stoneMat);
      keep.position.set(0, 3.6, -16);
      keep.castShadow = true;
      island.add(keep);

      [[-3.4, -13.5], [3.4, -13.5], [-3.4, -18.5], [3.4, -18.5]].forEach(([tx, tz]) => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 8.2, 12), stoneMat);
        tower.position.set(tx, 4.5, tz);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.6, 12), roofMat);
        roof.position.set(tx, 9.7, tz);
        island.add(tower, roof);
      });
    }

    // Painterly sky clouds
    const cloudMat = new THREE.MeshToonMaterial({ color: '#f8fafc' });
    this._clouds = [];
    for (let i = 0; i < 8; i++) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 10), cloudMat);
      cl.scale.set(2.0, 0.65, 1.2);
      const ang = (i / 8) * Math.PI * 2;
      cl.position.set(Math.cos(ang) * 33, 8 + (i % 3) * 2.5, Math.sin(ang) * 33);
      island.add(cl);
      this._clouds.push(cl);
    }

    return island;
  }

  showMenuScene(profile) {
    this.mode = 'menu';
    this._clearWorld();
    this.scene.background = new THREE.Color('#6b98cc');
    const island = this._buildFloatingIsland(true);
    this._worldGroup.add(island);

    const hero = this.buildHeroMesh(profile);
    hero.position.set(0, 0.55, 5.5);
    hero.scale.setScalar(1.2);
    this._worldGroup.add(hero);
    this._menuHero = hero;

    this.camera.position.set(0, 5.5, 16.5);
    this.camera.lookAt(0, 2.4, -4);
  }

  showCharacterScene(profile) {
    this.mode = 'character';
    this._clearWorld();
    this.scene.background = new THREE.Color('#476b98');

    // Glowing Rune Pedestal (left-of-center so Stats panel sits cleanly on right)
    const pedGroup = new THREE.Group();
    pedGroup.position.set(-1.15, 0, 0);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 2.05, 0.45, 24),
      new THREE.MeshToonMaterial({ color: '#475569' })
    );
    base.position.y = -0.22;
    const runeRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.06, 10, 36),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    runeRing.rotation.x = Math.PI / 2;
    runeRing.position.y = 0.03;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.08, 24),
      new THREE.MeshBasicMaterial({ color: '#5eead4', side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.02;
    pedGroup.add(base, runeRing, innerRing);

    const hero = this.buildHeroMesh(profile);
    hero.scale.setScalar(1.3);
    pedGroup.add(hero);
    this._worldGroup.add(pedGroup);
    this._previewHero = hero;

    this.camera.position.set(0, 2.0, 5.9);
    this.camera.lookAt(-0.2, 1.25, 0);
  }

  startMatch(modeId, profile, { onHud, onEnd, minimapCanvas }) {
    this.mode = 'play';
    this.playModeId = modeId;
    this._hudCb = onHud;
    this._endCb = onEnd;
    this._minimapCanvas = minimapCanvas;
    this._clearWorld();

    this.scene.background = new THREE.Color(modeId === 'glitch_race' ? '#3b4f8c' : '#6b98cc');
    const island = this._buildFloatingIsland(modeId !== 'glitch_race');
    this._worldGroup.add(island);

    const mesh = this.buildHeroMesh(profile);
    mesh.position.set(0, 0.55, modeId === 'glitch_race' ? 18 : 8);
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
      coins: 0
    };

    // Coins / Treasures
    this._coins = [];
    const coinMat = new THREE.MeshToonMaterial({ color: '#fbbf24' });
    const count = modeId === 'treasure_hunt' ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const geo = modeId === 'treasure_hunt' ? new THREE.BoxGeometry(0.95, 0.7, 0.75) : new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14);
      const item = new THREE.Mesh(geo, coinMat);
      if (modeId !== 'treasure_hunt') item.rotation.x = Math.PI / 2;
      const ang = (i / count) * Math.PI * 2;
      const rad = modeId === 'glitch_race' ? 2 + (i % 3) * 2 : 5 + (i % 4) * 3.8;
      item.position.set(
        modeId === 'glitch_race' ? (i % 3 - 1) * 3.2 : Math.cos(ang) * rad,
        1.15,
        modeId === 'glitch_race' ? 14 - i * 2.8 : Math.sin(ang) * rad
      );
      this._worldGroup.add(item);
      this._coins.push(item);
    }

    // Stone Golems / Bots
    this._bots = [];
    const botColors = ['#64748b', '#8b5cf6', '#ef4444', '#10b981', '#f59e0b'];
    const botCount = modeId === 'monster_arena' ? 10 : 19;
    for (let i = 0; i < botCount; i++) {
      const bGroup = new THREE.Group();
      const mat = new THREE.MeshToonMaterial({ color: botColors[i % botColors.length] });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.35, 0.85), mat);
      body.position.y = 0.75;
      body.castShadow = true;
      const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      eye1.position.set(-0.2, 1.05, 0.44);
      const eye2 = eye1.clone();
      eye2.position.x = 0.2;
      bGroup.add(body, eye1, eye2);

      const ang = (i / botCount) * Math.PI * 2;
      const rad = 7 + (i % 3) * 4.5;
      bGroup.position.set(Math.cos(ang) * rad, 0.55, Math.sin(ang) * rad);
      this._worldGroup.add(bGroup);
      this._bots.push({
        mesh: bGroup,
        vx: (Math.random() - 0.5) * 3.2,
        vz: (Math.random() - 0.5) * 3.2,
        hp: modeId === 'monster_arena' ? 60 : 40,
        alive: true
      });
    }

    this._matchTime = 84;
    this._finished = false;
  }

  _performAttack() {
    if (!this._player) return;
    const pPos = this._player.mesh.position;
    this._bots.forEach((b) => {
      if (!b.alive) return;
      if (b.mesh.position.distanceTo(pPos) < 3.5) {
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

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.38, 0, Math.PI * 2);
    ctx.fill();

    const scale = (w / 2) / 26;
    ctx.fillStyle = '#fbbf24';
    this._coins.forEach((c) => {
      if (!c.visible) return;
      ctx.fillRect(w / 2 + c.position.x * scale - 1.5, h / 2 + c.position.z * scale - 1.5, 3, 3);
    });
    ctx.fillStyle = '#f87171';
    this._bots.forEach((b) => {
      if (!b.alive) return;
      ctx.beginPath();
      ctx.arc(w / 2 + b.mesh.position.x * scale, h / 2 + b.mesh.position.z * scale, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = '#5eead4';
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
        this._menuHero.rotation.y = Math.sin(elapsed * 0.7) * 0.35;
      } else if (this.mode === 'character' && this._previewHero) {
        this._previewHero.rotation.y = elapsed * 0.85;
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
      if (p.mesh.userData.sword) p.mesh.userData.sword.rotation.x = 1.75;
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

    const speed = (p.dashTimer > 0 ? 15.5 : 8.2) * (this.playModeId === 'wormverse' ? 1.15 : 1);
    p.mesh.position.x += mx * speed * dt;
    p.mesh.position.z += mz * speed * dt;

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

    p.vy -= 26 * dt;
    p.mesh.position.y += p.vy * dt;
    if (p.mesh.position.y <= 0.55) {
      p.mesh.position.y = 0.55;
      p.vy = 0;
      p.onGround = true;
    }

    let remainingCoins = 0;
    this._coins.forEach((c) => {
      if (!c.visible) return;
      c.rotation.z += dt * 3;
      if (c.position.distanceTo(p.mesh.position) < 1.55) {
        c.visible = false;
        p.coins += this.playModeId === 'treasure_hunt' ? 50 : 20;
        p.score += 100;
        sound.coin();
      } else {
        remainingCoins++;
      }
    });

    let aliveCount = 1;
    this._bots.forEach((b, idx) => {
      if (!b.alive) return;
      aliveCount++;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.z += b.vz * dt;
      b.mesh.position.y = 0.55 + Math.abs(Math.sin(elapsed * 4 + idx)) * 0.12;
      const bd = Math.hypot(b.mesh.position.x, b.mesh.position.z);
      if (bd > 21) {
        b.vx *= -1;
        b.vz *= -1;
      }
      if (b.mesh.position.distanceTo(p.mesh.position) < 1.3 && p.dashTimer <= 0) {
        p.hp = Math.max(0, p.hp - 12 * dt);
      }
    });

    const targetCam = new THREE.Vector3(p.mesh.position.x, p.mesh.position.y + 6.2, p.mesh.position.z + 9.2);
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
