import type * as THREE from 'three';

export interface AnimState {
  mode: string;
  speed: number;
  onGround: boolean;
  slideTimer: number;
  landTimer: number;
  jetTimer: number;
  shieldTimer: number;
  attackTimer: number;
  flip: number;
  ended: boolean;
  victory?: boolean;
}

/**
 * Full 6-state articulated character animator:
 * run, jump/flip, slide, landing squash, victory spin, defeat kneel, plus weapon attack swing & Sky Jet hover.
 */
export function updateHeroAnimation(heroMesh: THREE.Group, state: AnimState, dt: number, elapsed: number): void {
  const { body, armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR, cape, jetPack, shield } = heroMesh.userData;
  if (!body) return;

  if (shield) {
    shield.visible = state.shieldTimer > 0;
    shield.rotation.y += dt * 3;
  }
  if (jetPack) jetPack.visible = state.jetTimer > 0;

  if (state.attackTimer > 0) state.attackTimer = Math.max(0, state.attackTimer - dt);
  if (state.landTimer > 0) state.landTimer = Math.max(0, state.landTimer - dt);

  if (state.ended) {
    if (state.victory) {
      // Victory pose: raise weapon & spin proudly
      body.scale.set(1, 1, 1);
      body.rotation.set(0, elapsed * 1.4, 0);
      armR.rotation.x = -2.6;
      armL.rotation.x = -0.8;
      legL.rotation.x = 0.1;
      legR.rotation.x = -0.1;
    } else {
      // Defeat kneel pose
      body.scale.set(1, 0.85, 1);
      body.rotation.set(0.55, 0, 0);
      armL.rotation.x = 0.4;
      armR.rotation.x = 0.4;
      kneeL.rotation.x = 1.1;
      kneeR.rotation.x = 1.1;
    }
    return;
  }

  const freq = state.mode === 'menu' ? 10.5 : 14.5 + state.speed * 0.24;
  const stride = Math.sin(elapsed * freq) * (state.mode === 'menu' ? 0.52 : 0.78);

  if (state.jetTimer > 0) {
    body.scale.set(1, 1, 1);
    body.rotation.x = -0.36;
    legL.rotation.x = 0.3;
    legR.rotation.x = 0.45;
    kneeL.rotation.x = 0.2;
    kneeR.rotation.x = 0.25;
    armL.rotation.x = -1.25;
    armR.rotation.x = state.attackTimer > 0 ? -2.3 + state.attackTimer * 6 : -1.25;
    cape.rotation.x = 0.82 + Math.sin(elapsed * 16) * 0.14;
    return;
  }

  if (state.slideTimer > 0) {
    body.scale.set(1.12, 0.56, 1.12);
    body.rotation.x = -0.48;
    legL.rotation.x = -0.95;
    legR.rotation.x = 0.45;
    kneeL.rotation.x = 0.15;
    kneeR.rotation.x = 0.9;
    armL.rotation.x = 0.65;
    armR.rotation.x = -0.65;
    cape.rotation.x = 0.55;
    return;
  }

  if (!state.onGround) {
    body.scale.set(1, 1, 1);
    if (state.flip > 0) {
      state.flip += dt * 13;
      body.rotation.x = -Math.min(Math.PI * 2, state.flip);
    } else {
      body.rotation.x = 0.08;
    }
    legL.rotation.x = 0.58;
    legR.rotation.x = -0.45;
    kneeL.rotation.x = 0.85;
    kneeR.rotation.x = 0.55;
    armL.rotation.x = -1.35;
    armR.rotation.x = state.attackTimer > 0 ? -2.6 + (0.28 - state.attackTimer) * 10 : -1.2;
    cape.rotation.x = 0.68 + Math.sin(elapsed * 14) * 0.15;
    return;
  }

  // Landing squash recovery
  const squash = state.landTimer > 0 ? 1 - (state.landTimer / 0.14) * 0.18 : 1;
  body.scale.set(2 - squash, squash, 2 - squash);

  body.rotation.x = state.mode === 'menu' ? 0.05 : 0.14;
  body.position.y = Math.abs(Math.cos(elapsed * freq)) * 0.075;
  legL.rotation.x = stride;
  legR.rotation.x = -stride;
  kneeL.rotation.x = Math.max(0, -stride * 0.85);
  kneeR.rotation.x = Math.max(0, stride * 0.85);

  armL.rotation.x = -stride * 0.88;
  elbowL.rotation.x = -0.55;
  if (state.attackTimer > 0) {
    const p = 1 - state.attackTimer / 0.28;
    armR.rotation.x = -2.45 + p * 3.15;
    elbowR.rotation.x = -0.25;
  } else {
    armR.rotation.x = stride * 0.78 - 0.22;
    elbowR.rotation.x = -0.55;
  }
  cape.rotation.x = 0.44 + Math.sin(elapsed * 12) * 0.14;
}
