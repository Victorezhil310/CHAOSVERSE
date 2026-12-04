import * as THREE from 'three';
import { RUNNERS } from '../layers/dataLayer.js';

function buildWeaponMesh(runnerId, mats) {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 8), mats.metalDark);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.08), mats.metalGold);
  guard.position.y = 0.12;
  g.add(hilt, guard);

  if (runnerId === 'astronaut') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.48), mats.metalChrome);
    barrel.position.set(0, 0.16, -0.18);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.36), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
    core.position.set(0, 0.18, -0.2);
    g.add(barrel, core);
  } else if (runnerId === 'knight') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.72, 8), mats.metalDark);
    shaft.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.22), mats.metalChrome);
    head.position.y = 0.78;
    g.add(shaft, head);
  } else {
    const bladeColor = runnerId === 'dragon' ? '#f97316' : runnerId === 'panda' ? '#22c55e' : '#38bdf8';
    const bladeMat = new THREE.MeshStandardMaterial({
      color: bladeColor,
      emissive: bladeColor,
      emissiveIntensity: 0.75,
      metalness: 0.55,
      roughness: 0.18
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.78, 0.04), bladeMat);
    blade.position.y = 0.52;
    g.add(blade);
  }
  return g;
}

export function buildHeroModel(runnerId, mats) {
  const def = RUNNERS.find((r) => r.id === runnerId) || RUNNERS[0];
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.34, metalness: 0.3 });
  const trimMat = new THREE.MeshStandardMaterial({ color: def.trim, roughness: 0.2, metalness: 0.85 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: def.cloak, roughness: 0.55 });
  const visorMat = mats.glassWindshield;
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  root.userData.body = bodyPivot;

  // Armored torso + metallic belt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 0.86, 12), bodyMat);
  torso.position.y = 0.86;
  torso.castShadow = true;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, 0.14, 12), trimMat);
  belt.position.y = 0.6;

  // Cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.24, 0.34);
  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.92, 0.08), cloakMat);
  cape.position.set(0, -0.44, 0.05);
  capePivot.add(cape);
  capePivot.rotation.x = 0.3;
  bodyPivot.add(torso, belt, capePivot);
  root.userData.cape = capePivot;

  // Sky Jet pack (visible during Sky Jet flight)
  const jetPack = new THREE.Group();
  const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.55, 8), mats.metalChrome);
  tankL.position.set(-0.18, 0.95, 0.38);
  const tankR = tankL.clone();
  tankR.position.x = 0.18;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.38), mats.metalGold);
  wing.position.set(0, 1.02, 0.42);
  jetPack.add(tankL, tankR, wing);
  jetPack.visible = false;
  bodyPivot.add(jetPack);
  root.userData.jetPack = jetPack;

  // Head + Skin jaw + Glass visor + Crown
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), bodyMat);
  head.position.y = 1.56;
  head.castShadow = true;
  const faceSkin = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 12), mats.skinTone);
  faceSkin.position.set(0, 1.51, -0.18);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.16), visorMat);
  visor.position.set(0, 1.58, -0.36);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), eyeMat);
  eyeL.position.set(-0.11, 1.57, -0.44);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.21, 0.24, 6), trimMat);
  crown.position.y = 2.04;
  bodyPivot.add(head, faceSkin, visor, eyeL, eyeR, crown);

  // Articulated Shoulder Pivots + Skin Hands + Right-hand Weapon
  const armGeo = new THREE.CylinderGeometry(0.105, 0.095, 0.52, 8);
  const handGeo = new THREE.SphereGeometry(0.1, 8, 8);

  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.48, 1.2, 0);
  const armLMesh = new THREE.Mesh(armGeo, bodyMat);
  armLMesh.position.y = -0.25;
  const handL = new THREE.Mesh(handGeo, mats.skinTone);
  handL.position.y = -0.52;
  armLPivot.add(armLMesh, handL);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.48, 1.2, 0);
  const armRMesh = new THREE.Mesh(armGeo, bodyMat);
  armRMesh.position.y = -0.25;
  const handR = new THREE.Mesh(handGeo, mats.skinTone);
  handR.position.y = -0.52;
  const weapon = buildWeaponMesh(runnerId, mats);
  weapon.position.set(0, -0.52, -0.08);
  weapon.rotation.x = -Math.PI * 0.42;
  armRPivot.add(armRMesh, handR, weapon);

  bodyPivot.add(armLPivot, armRPivot);
  root.userData.armL = armLPivot;
  root.userData.armR = armRPivot;
  root.userData.weapon = weapon;

  // Articulated Hip Pivots + Boots
  const legGeo = new THREE.CylinderGeometry(0.13, 0.11, 0.5, 8);
  const legLPivot = new THREE.Group();
  legLPivot.position.set(-0.18, 0.52, 0);
  const legLMesh = new THREE.Mesh(legGeo, bodyMat);
  legLMesh.position.y = -0.25;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.32), mats.metalDark);
  bootL.position.set(0, -0.48, -0.05);
  legLPivot.add(legLMesh, bootL);

  const legRPivot = new THREE.Group();
  legRPivot.position.set(0.18, 0.52, 0);
  const legRMesh = new THREE.Mesh(legGeo, bodyMat);
  legRMesh.position.y = -0.25;
  const bootR = bootL.clone();
  legRPivot.add(legRMesh, bootR);

  bodyPivot.add(legLPivot, legRPivot);
  root.userData.legL = legLPivot;
  root.userData.legR = legRPivot;

  // Energy Shield bubble (Glass-like translucent forcefield)
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.22, 18, 18),
    new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      wireframe: true,
      transparent: true,
      opacity: 0.42
    })
  );
  shield.position.y = 1.05;
  shield.visible = false;
  root.add(shield);
  root.userData.shield = shield;

  return root;
}

export function buildVehicleCart(mats, biome) {
  const g = new THREE.Group();
  const hullColor = biome === 'aicity' ? '#1e1b4b' : '#2563eb';
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(2.25, 1.75, 5.2),
    new THREE.MeshStandardMaterial({ color: hullColor, metalness: 0.55, roughness: 0.3 })
  );
  hull.position.y = 1.2;
  hull.castShadow = true;

  // Glass cabin windshield
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 1.65), mats.glassWindshield);
  cabin.position.set(0, 2.25, 1.25);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.22, 5.28), mats.metalGold);
  trim.position.y = 2.02;

  const hlL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
  hlL.position.set(-0.68, 0.9, 2.62);
  const hlR = hlL.clone();
  hlR.position.x = 0.68;

  // 4 Metallic Spinning Wheels
  const wheels = [];
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
  [[-1.12, 1.6], [1.12, 1.6], [-1.12, -1.6], [1.12, -1.6]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, mats.metalChrome);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.42, wz);
    g.add(w);
    wheels.push(w);
  });

  g.add(hull, cabin, trim, hlL, hlR);
  g.userData.wheels = wheels;
  return g;
}

export function buildHoverCar(mats, neon = false) {
  const g = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.62, 3.6),
    new THREE.MeshStandardMaterial({ color: neon ? '#0f172a' : '#e11d48', metalness: 0.75, roughness: 0.22 })
  );
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.48, 1.7), mats.glassWindshield);
  canopy.position.set(0, 0.48, -0.1);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.14, 3.4),
    new THREE.MeshBasicMaterial({ color: neon ? '#22d3ee' : '#fde047' })
  );
  glow.position.y = -0.25;
  g.add(chassis, canopy, glow);
  return g;
}

export function buildChaserBoss(mats) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 16),
    new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.42 })
  );
  body.position.y = 1.05;
  const hL = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 8), mats.metalGold);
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

export function buildPatrolDroneEnemy(mats) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), mats.metalDark);
  hull.position.y = 1.15;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.08, 8, 20), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.15;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: '#f97316' }));
  core.position.y = 1.15;
  g.add(hull, ring, core);
  g.userData.ring = ring;
  return g;
}
