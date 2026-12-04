/**
 * Procedural animation state machine: Walking, Running, Jumping, Sliding, Attacking, and Sky Jet flight.
 */
export function updateHeroAnimation(heroMesh, state, dt, elapsed) {
  const { body, armL, armR, legL, legR, cape, jetPack, shield } = heroMesh.userData;
  if (!body) return;

  if (shield) {
    shield.visible = state.shieldTimer > 0;
    shield.rotation.y += dt * 3;
  }
  if (jetPack) {
    jetPack.visible = state.jetTimer > 0;
  }

  // Attack swing timer
  if (state.attackTimer > 0) {
    state.attackTimer = Math.max(0, state.attackTimer - dt);
  }

  const walkOrRunFreq = state.mode === 'menu' ? 10 : 14 + state.speed * 0.25;
  const strideAmp = state.mode === 'menu' ? 0.5 : 0.72;
  const stride = Math.sin(elapsed * walkOrRunFreq) * strideAmp;

  if (state.jetTimer > 0) {
    // Flying pose
    body.scale.set(1, 1, 1);
    body.rotation.x = -0.38;
    legL.rotation.x = 0.28;
    legR.rotation.x = 0.42;
    armL.rotation.x = -1.2;
    armR.rotation.x = state.attackTimer > 0 ? -2.2 + state.attackTimer * 6 : -1.2;
    cape.rotation.x = 0.78 + Math.sin(elapsed * 16) * 0.14;
    return;
  }

  if (state.slideTimer > 0) {
    // Low crouch slide
    body.scale.set(1.12, 0.56, 1.12);
    body.rotation.x = -0.46;
    legL.rotation.x = -0.9;
    legR.rotation.x = 0.45;
    armL.rotation.x = 0.6;
    armR.rotation.x = -0.6;
    cape.rotation.x = 0.55;
    return;
  }

  body.scale.set(1, 1, 1);

  if (!state.onGround) {
    // Jump / flip animation
    if (state.flip > 0) {
      state.flip += dt * 13;
      body.rotation.x = -Math.min(Math.PI * 2, state.flip);
    } else {
      body.rotation.x = 0.1;
    }
    legL.rotation.x = 0.55;
    legR.rotation.x = -0.45;
    armL.rotation.x = -1.35;
    armR.rotation.x = state.attackTimer > 0 ? -2.6 + (0.28 - state.attackTimer) * 10 : -1.2;
    cape.rotation.x = 0.65 + Math.sin(elapsed * 14) * 0.15;
    return;
  }

  // Ground Walk / Run cycle
  body.rotation.x = state.mode === 'menu' ? 0.05 : 0.12;
  body.position.y = Math.abs(Math.cos(elapsed * walkOrRunFreq)) * 0.08;
  legL.rotation.x = stride;
  legR.rotation.x = -stride;
  armL.rotation.x = -stride * 0.85;
  if (state.attackTimer > 0) {
    const progress = 1 - state.attackTimer / 0.28;
    armR.rotation.x = -2.4 + progress * 3.1;
  } else {
    armR.rotation.x = stride * 0.75 - 0.25;
  }
  cape.rotation.x = 0.42 + Math.sin(elapsed * 12) * 0.14;
}
