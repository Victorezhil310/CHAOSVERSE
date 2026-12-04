import { LANES } from './physics.js';

/**
 * Enemy & NPC AI system:
 * - Chaser Boss AI: tracks player lane and surges closer if player stumbles.
 * - Patrol Drone Enemies: autonomously weave across lanes with warning rotation.
 * - Ambient NPC Hover Vehicles: patrol outside the playable 3 lanes.
 */
export class AiSystem {
  constructor(entityGroup) {
    this._entityGroup = entityGroup;
    this.enemies = [];
    this.npcs = [];
  }

  clear() {
    this.enemies.forEach((e) => this._entityGroup.remove(e.mesh));
    this.npcs.forEach((n) => this._entityGroup.remove(n.mesh));
    this.enemies = [];
    this.npcs = [];
  }

  spawnEnemy(mesh, lane, zPos) {
    mesh.position.set(LANES[lane], 0, zPos);
    this._entityGroup.add(mesh);
    this.enemies.push({
      mesh,
      lane,
      targetLane: lane,
      x: LANES[lane],
      switchCooldown: 0.9 + Math.random() * 0.9,
      destroyed: false
    });
  }

  spawnNpcVehicle(mesh, side, zPos, speedScale) {
    mesh.position.set(side * 12.8, 2.8 + Math.random() * 2.5, zPos);
    this._entityGroup.add(mesh);
    this.npcs.push({
      mesh,
      speedScale,
      bobOffset: Math.random() * Math.PI * 2
    });
  }

  update(r, stepZ, dt, elapsed, vfx, callbacks) {
    // 1. Chaser Boss AI
    if (r.chaser) {
      r.chaser.position.x += (r.x - r.chaser.position.x) * Math.min(1, dt * 6);
      r.chaser.position.z = r.chaserDist;
      r.chaser.position.y = Math.abs(Math.sin(elapsed * 11)) * 0.45;
    }

    // 2. Patrolling Drone Enemy AI
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const en = this.enemies[i];
      en.mesh.position.z += stepZ * 1.08;
      if (en.mesh.userData.ring) {
        en.mesh.userData.ring.rotation.z += dt * 6;
      }

      if (!en.destroyed) {
        en.switchCooldown -= dt;
        // Scout into adjacent lane as player approaches
        if (en.switchCooldown <= 0 && en.mesh.position.z > -42 && en.mesh.position.z < -10) {
          en.switchCooldown = 1.4;
          const delta = en.targetLane === 1 ? (Math.random() < 0.5 ? -1 : 1) : en.targetLane === 0 ? 1 : -1;
          en.targetLane = Math.max(0, Math.min(2, en.targetLane + delta));
        }
        en.x += (LANES[en.targetLane] - en.x) * Math.min(1, dt * 5.5);
        en.mesh.position.x = en.x;
        en.mesh.position.y = Math.sin(elapsed * 5 + i) * 0.25;

        // Player Weapon Strike kills drone ahead!
        const inStrikeZ = en.mesh.position.z > -6.5 && en.mesh.position.z < 1.2;
        const inStrikeX = Math.abs(en.x - r.x) < 1.45;
        if (r.attackTimer > 0 && inStrikeZ && inStrikeX) {
          en.destroyed = true;
          en.mesh.visible = false;
          r.score += 150;
          r.coins += 5;
          vfx.explosion(en.mesh.position, '#22d3ee');
          callbacks.onEnemyDestroyed?.();
        } else if (
          Math.abs(en.mesh.position.z) < 0.85 &&
          Math.abs(en.x - r.x) < 1.0 &&
          r.y < 1.65 &&
          r.invulnTimer <= 0 &&
          r.jetTimer <= 0
        ) {
          en.destroyed = true;
          en.mesh.visible = false;
          callbacks.onHitEnemy?.(en);
        }
      }

      if (en.mesh.position.z > 12 || en.destroyed) {
        this._entityGroup.remove(en.mesh);
        this.enemies.splice(i, 1);
      }
    }

    // 3. Ambient NPC Hover Vehicles
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      const npc = this.npcs[i];
      npc.mesh.position.z += stepZ * npc.speedScale;
      npc.mesh.position.y += Math.sin(elapsed * 3 + npc.bobOffset) * 0.008;
      if (npc.mesh.position.z > 16) {
        this._entityGroup.remove(npc.mesh);
        this.npcs.splice(i, 1);
      }
    }
  }
}
