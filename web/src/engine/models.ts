import * as THREE from 'three';
import type { MaterialLibrary } from './materials';

export interface HeroAppearance {
  id: string;
  color: string;
  cloak: string;
  trim: string;
}

export const DEFAULT_HERO_COLORS: Record<string, HeroAppearance> = {
  king: { id: 'king', color: '#2563eb', cloak: '#dc2626', trim: '#fbbf24' },
  panda: { id: 'panda', color: '#f8fafc', cloak: '#22c55e', trim: '#fde047' },
  knight: { id: 'knight', color: '#64748b', cloak: '#2563eb', trim: '#f59e0b' },
  astronaut: { id: 'astronaut', color: '#e2e8f0', cloak: '#f97316', trim: '#38bdf8' },
  cat: { id: 'cat', color: '#c084fc', cloak: '#7c3aed', trim: '#f472b6' },
  bunny: { id: 'bunny', color: '#fde68a', cloak: '#ec4899', trim: '#fda4af' },
  dragon: { id: 'dragon', color: '#ef4444', cloak: '#991b1b', trim: '#facc15' }
};

function buildWeaponMesh(runnerId: string, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.24, 8), mats.metalDark);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.09), mats.metalGold);
  guard.position.y = 0.12;
  g.add(hilt, guard);

  if (runnerId === 'astronaut') {
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.52), mats.metalChrome);
    barrel.position.set(0, 0.16, -0.2);
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.38),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    core.position.set(0, 0.18, -0.22);
    g.add(barrel, core);
  } else if (runnerId === 'knight') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 8), mats.metalDark);
    shaft.position.y = 0.44;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.24), mats.metalChrome);
    head.position.y = 0.84;
    g.add(shaft, head);
  } else {
    const bladeColor = runnerId === 'dragon' ? '#f97316' : runnerId === 'panda' ? '#22c55e' : '#38bdf8';
    const bladeMat = new THREE.MeshStandardMaterial({
      color: bladeColor,
      emissive: bladeColor,
      emissiveIntensity: 1.25,
      metalness: 0.65,
      roughness: 0.15
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.045), bladeMat);
    blade.position.y = 0.56;
    g.add(blade);
  }
  return g;
}

/**
 * Proportioned skeletal cyber hero rig with articulated shoulders, elbows, hips, knees, visor, and gear.
 */
export function buildHeroModel(runnerId: string, mats: MaterialLibrary, custom?: HeroAppearance): THREE.Group {
  const def = custom || DEFAULT_HERO_COLORS[runnerId] || DEFAULT_HERO_COLORS.king;
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.32, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: def.trim, roughness: 0.18, metalness: 0.88 });
  const cloakMat = new THREE.MeshStandardMaterial({ color: def.cloak, roughness: 0.52, side: THREE.DoubleSide });

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  root.userData.body = bodyPivot;

  // Pelvis + Armored Chestplate + Glowing Cyber Core
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.26, 12), mats.metalDark);
  pelvis.position.y = 0.68;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.31, 0.64, 12), bodyMat);
  torso.position.y = 1.1;
  torso.castShadow = true;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.44), mats.metalDark);
  chestPlate.position.set(0, 1.16, -0.02);
  const chestCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshBasicMaterial({ color: '#22d3ee' })
  );
  chestCore.position.set(0, 1.18, -0.25);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 12), trimMat);
  belt.position.y = 0.8;

  // Shoulder Pauldrons
  const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), trimMat);
  pauldronL.position.set(-0.46, 1.38, 0);
  pauldronL.rotation.z = 0.35;
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.46;
  pauldronR.rotation.z = -0.35;

  // Flowing Cape
  const capePivot = new THREE.Group();
  capePivot.position.set(0, 1.38, 0.24);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.05, 4, 4), cloakMat);
  cape.position.set(0, -0.52, 0.04);
  capePivot.add(cape);
  capePivot.rotation.x = 0.28;
  bodyPivot.add(pelvis, torso, chestPlate, chestCore, belt, pauldronL, pauldronR, capePivot);
  root.userData.cape = capePivot;

  // Sky Jet Wingpack
  const jetPack = new THREE.Group();
  const tankL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.56, 8), mats.metalChrome);
  tankL.position.set(-0.18, 1.1, 0.32);
  const tankR = tankL.clone();
  tankR.position.x = 0.18;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.07, 0.42), mats.metalGold);
  wing.position.set(0, 1.16, 0.36);
  jetPack.add(tankL, tankR, wing);
  jetPack.visible = false;
  bodyPivot.add(jetPack);
  root.userData.jetPack = jetPack;

  // Proportioned Head + Helmet + Glass Visor + Glowing Eyes + Crown Crest
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 8), mats.skinTone);
  neck.position.y = 1.46;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), bodyMat);
  head.position.y = 1.72;
  head.castShadow = true;
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), mats.skinTone);
  jaw.position.set(0, 1.66, -0.14);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.14), mats.glassWindshield);
  visor.position.set(0, 1.74, -0.28);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMat);
  eyeL.position.set(-0.09, 1.74, -0.34);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.09;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.2, 6), trimMat);
  crown.position.y = 2.1;
  bodyPivot.add(neck, head, jaw, visor, eyeL, eyeR, crown);

  // Articulated Arms (Upper Arm -> Elbow -> Forearm -> Skin Hand)
  const upperArmGeo = new THREE.CylinderGeometry(0.09, 0.08, 0.3, 8);
  const foreArmGeo = new THREE.CylinderGeometry(0.078, 0.07, 0.28, 8);
  const handGeo = new THREE.SphereGeometry(0.08, 8, 8);

  const armLPivot = new THREE.Group();
  armLPivot.position.set(-0.46, 1.34, 0);
  const uArmL = new THREE.Mesh(upperArmGeo, bodyMat);
  uArmL.position.y = -0.15;
  const elbowLPivot = new THREE.Group();
  elbowLPivot.position.set(0, -0.3, 0);
  const fArmL = new THREE.Mesh(foreArmGeo, mats.metalDark);
  fArmL.position.y = -0.14;
  const handL = new THREE.Mesh(handGeo, mats.skinTone);
  handL.position.y = -0.29;
  elbowLPivot.add(fArmL, handL);
  armLPivot.add(uArmL, elbowLPivot);

  const armRPivot = new THREE.Group();
  armRPivot.position.set(0.46, 1.34, 0);
  const uArmR = new THREE.Mesh(upperArmGeo, bodyMat);
  uArmR.position.y = -0.15;
  const elbowRPivot = new THREE.Group();
  elbowRPivot.position.set(0, -0.3, 0);
  const fArmR = new THREE.Mesh(foreArmGeo, mats.metalDark);
  fArmR.position.y = -0.14;
  const handR = new THREE.Mesh(handGeo, mats.skinTone);
  handR.position.y = -0.29;
  const weapon = buildWeaponMesh(runnerId, mats);
  weapon.position.set(0, -0.29, -0.06);
  weapon.rotation.x = -Math.PI * 0.42;
  elbowRPivot.add(fArmR, handR, weapon);
  armRPivot.add(uArmR, elbowRPivot);

  bodyPivot.add(armLPivot, armRPivot);
  root.userData.armL = armLPivot;
  root.userData.armR = armRPivot;
  root.userData.elbowL = elbowLPivot;
  root.userData.elbowR = elbowRPivot;

  // Articulated Legs (Hip -> Thigh -> Knee -> Shin -> Jet Boot)
  const thighGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.34, 8);
  const shinGeo = new THREE.CylinderGeometry(0.09, 0.08, 0.32, 8);
  const bootGeo = new THREE.BoxGeometry(0.19, 0.13, 0.32);

  const buildLeg = (xOffset: number) => {
    const hip = new THREE.Group();
    hip.position.set(xOffset, 0.64, 0);
    const thigh = new THREE.Mesh(thighGeo, bodyMat);
    thigh.position.y = -0.17;
    const knee = new THREE.Group();
    knee.position.set(0, -0.34, 0);
    const shin = new THREE.Mesh(shinGeo, mats.metalDark);
    shin.position.y = -0.16;
    const boot = new THREE.Mesh(bootGeo, mats.metalChrome);
    boot.position.set(0, -0.3, -0.05);
    knee.add(shin, boot);
    hip.add(thigh, knee);
    return { hip, knee };
  };

  const legL = buildLeg(-0.18);
  const legR = buildLeg(0.18);
  bodyPivot.add(legL.hip, legR.hip);
  root.userData.legL = legL.hip;
  root.userData.legR = legR.hip;
  root.userData.kneeL = legL.knee;
  root.userData.kneeR = legR.knee;

  // Holographic Shield Dome
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.26, 20, 20),
    new THREE.MeshPhysicalMaterial({ color: '#38bdf8', wireframe: true, transparent: true, opacity: 0.44 })
  );
  shield.position.y = 1.1;
  shield.visible = false;
  root.add(shield);
  root.userData.shield = shield;

  return root;
}

/**
 * Moving Futuristic Cyber Maglev Train (glass cabin windows, glowing headlamps, neon rails, metallic wheels).
 */
export function buildMaglevTrain(mats: MaterialLibrary, biome: string): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.05, 8.2), mats.trainBody);
  hull.position.y = 1.28;
  hull.castShadow = true;

  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.68, 6.2), mats.glassWindshield);
  cabinGlass.position.set(0, 1.62, 0.1);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.4, 4), mats.metalDark);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.y = Math.PI / 4;
  nose.position.set(0, 1.15, 4.75);

  const stripMat = new THREE.MeshBasicMaterial({ color: biome === 'aicity' ? '#22d3ee' : '#fbbf24' });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.14, 8.25), stripMat);
  strip.position.y = 0.92;

  const hlL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
  hlL.position.set(-0.68, 0.85, 4.15);
  const hlR = hlL.clone();
  hlR.position.x = 0.68;

  const wheels: THREE.Mesh[] = [];
  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.28, 12);
  [[-1.16, 2.6], [1.16, 2.6], [-1.16, 0], [1.16, 0], [-1.16, -2.6], [1.16, -2.6]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, mats.metalChrome);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.4, wz);
    g.add(w);
    wheels.push(w);
  });

  g.add(hull, cabinGlass, nose, strip, hlL, hlR);
  g.userData.wheels = wheels;
  return g;
}

export function buildHoverCar(mats: MaterialLibrary, neon = false): THREE.Group {
  const g = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.85, 0.6, 3.8),
    new THREE.MeshStandardMaterial({ color: neon ? '#0f172a' : '#e11d48', metalness: 0.78, roughness: 0.22 })
  );
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.48, 1.75), mats.glassWindshield);
  canopy.position.set(0, 0.48, -0.1);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.14, 3.5),
    new THREE.MeshBasicMaterial({ color: neon ? '#22d3ee' : '#fde047' })
  );
  glow.position.y = -0.25;
  g.add(chassis, canopy, glow);
  return g;
}

export function buildChaserBoss(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.98, 16, 16),
    new THREE.MeshStandardMaterial({ color: '#7c3aed', roughness: 0.35, metalness: 0.25 })
  );
  body.position.y = 1.05;
  const hL = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.72, 8), mats.metalGold);
  hL.position.set(-0.5, 1.92, 0);
  hL.rotation.z = 0.35;
  const hR = hL.clone();
  hR.position.x = 0.5;
  hR.rotation.z = -0.35;
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), eyeMat);
  eye1.position.set(-0.3, 1.2, -0.8);
  const eye2 = eye1.clone();
  eye2.position.x = 0.3;
  g.add(body, hL, hR, eye1, eye2);
  return g;
}

export function buildPatrolDroneEnemy(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), mats.metalDark);
  hull.position.y = 1.18;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 22), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.18;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: '#f97316' }));
  core.position.y = 1.18;
  g.add(hull, ring, core);
  g.userData.ring = ring;
  return g;
}

export function buildDiamondCrystal(mats: MaterialLibrary): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), mats.diamond);
  m.scale.set(0.85, 1.28, 0.85);
  return m;
}
