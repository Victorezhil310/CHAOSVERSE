export const LANES = [-2.9, 0, 2.9];

/**
 * Physics kinematics: lane spring, gravity, ramp elevation, cart roofs, and collision hitboxes.
 */
export function stepHeroPhysics(r, obstacles, dt) {
  const targetX = LANES[r.lane];
  r.x += (targetX - r.x) * Math.min(1, dt * 15);
  r.lean *= 0.86;
  r.mesh.position.x = r.x;
  if (r.mesh.userData.body) {
    r.mesh.userData.body.rotation.z = r.lean;
  }

  if (r.jetTimer > 0) {
    r.y += (6.2 - r.y) * Math.min(1, dt * 7);
    r.vy = 0;
    r.onGround = false;
  } else {
    if (r.slideTimer > 0) {
      r.slideTimer -= dt;
    }

    r.vy -= 36 * dt;
    r.y += r.vy * dt;

    let floorY = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.destroyed) continue;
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
    }

    if (r.y <= floorY) {
      r.y = floorY;
      r.vy = 0;
      r.onGround = true;
      r.flip = 0;
    }
  }

  r.mesh.position.y = r.y;
}

export function checkObstacleImpact(r, ob) {
  if (ob.hit || ob.destroyed) return false;
  const zHalf = ob.zLen ? ob.zLen * 0.5 : 0.45;
  const inLane = Math.abs(ob.mesh.position.x - r.x) < 1.05;
  const inZ = Math.abs(ob.mesh.position.z) < zHalf + 0.42;
  if (!inLane || !inZ || r.invulnTimer > 0 || r.jetTimer > 0) return false;

  if (ob.type === 'hurdle' && r.y < 0.95) return true;
  if (ob.type === 'crate' && r.y < 1.15) return true;
  if (ob.type === 'high_beam' && r.slideTimer <= 0 && r.y < 1.4) return true;
  if (ob.type === 'cart' && r.y < 1.85) return true;
  return false;
}
