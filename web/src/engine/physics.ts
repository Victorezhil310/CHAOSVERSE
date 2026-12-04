import type * as THREE from 'three';

export const LANES = [-2.9, 0, 2.9];

export interface ObstacleEntity {
  mesh: THREE.Object3D;
  lane: number;
  type: 'hurdle' | 'crate' | 'high_beam' | 'train' | 'ramp';
  zLen?: number;
  speedOffset?: number;
  hit: boolean;
  destroyed: boolean;
}

export interface RunnerState {
  id: string;
  mode: string;
  mesh: THREE.Group;
  chaser: THREE.Group;
  upgrades: Record<string, number>;
  lane: number;
  x: number;
  y: number;
  vy: number;
  onGround: boolean;
  lean: number;
  flip: number;
  slideTimer: number;
  landTimer: number;
  attackTimer: number;
  health: number;
  maxHealth: number;
  speed: number;
  distance: number;
  coins: number;
  diamonds: number;
  score: number;
  powerupsPicked: number;
  dronesDestroyed: number;
  magnetTimer: number;
  shieldTimer: number;
  multTimer: number;
  jetTimer: number;
  invulnTimer: number;
  chaserDist: number;
  biomeIndex: number;
  ended: boolean;
  victory?: boolean;
  awaitingRevive?: boolean;
}

export function stepHeroPhysics(r: RunnerState, obstacles: ObstacleEntity[], dt: number, onLand?: () => void): void {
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
    if (r.slideTimer > 0) r.slideTimer -= dt;

    const wasInAir = !r.onGround;
    r.vy -= 36 * dt;
    r.y += r.vy * dt;

    let floorY = 0;
    for (let i = 0; i < obstacles.length; i++) {
      const ob = obstacles[i];
      if (ob.destroyed) continue;
      if (ob.lane === r.lane && ob.type === 'train') {
        const zDiff = Math.abs(ob.mesh.position.z - r.mesh.position.z);
        if (zDiff < 4.3 && r.y >= 1.95) floorY = Math.max(floorY, 2.38);
      } else if (ob.lane === r.lane && ob.type === 'ramp') {
        const zDiff = ob.mesh.position.z - r.mesh.position.z;
        if (zDiff > -1.7 && zDiff < 1.7) {
          const rampY = ((1.7 - zDiff) / 3.4) * 2.4;
          floorY = Math.max(floorY, rampY);
        }
      }
    }

    if (r.y <= floorY) {
      r.y = floorY;
      r.vy = 0;
      r.onGround = true;
      r.flip = 0;
      if (wasInAir) {
        r.landTimer = 0.14;
        onLand?.();
      }
    }
  }

  r.mesh.position.y = r.y;
}

export function checkObstacleImpact(r: RunnerState, ob: ObstacleEntity): boolean {
  if (ob.hit || ob.destroyed) return false;
  const zHalf = ob.zLen ? ob.zLen * 0.5 : 0.45;
  const inLane = Math.abs(ob.mesh.position.x - r.x) < 1.08;
  const inZ = Math.abs(ob.mesh.position.z) < zHalf + 0.42;
  if (!inLane || !inZ || r.invulnTimer > 0 || r.jetTimer > 0) return false;

  if (ob.type === 'hurdle' && r.y < 0.98) return true;
  if (ob.type === 'crate' && r.y < 1.15) return true;
  if (ob.type === 'high_beam' && r.slideTimer <= 0 && r.y < 1.45) return true;
  if (ob.type === 'train' && r.y < 1.9) return true;
  return false;
}
