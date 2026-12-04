import * as THREE from 'three';

interface PoolParticle {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  grow: boolean;
  stretchZ: boolean;
}

interface PoolRing {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
}

/**
 * Object-pooled VFX manager (zero runtime geometry churn) supporting Sparkles, Fire, Smoke, Shockwaves, and Speed Streaks.
 */
export class VfxSystem {
  private pool: PoolParticle[] = [];
  private rings: PoolRing[] = [];
  private maxParticles = 140;

  constructor(group: THREE.Group, quality: string = 'High') {
    this.maxParticles = quality === 'Low' ? 60 : 140;
    const geo = new THREE.SphereGeometry(0.18, 6, 6);
    for (let i = 0; i < this.maxParticles; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      group.add(mesh);
      this.pool.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 12,
        life: 0,
        maxLife: 0.4,
        grow: false,
        stretchZ: false
      });
    }

    const rGeo = new THREE.RingGeometry(0.45, 0.72, 20);
    for (let i = 0; i < 8; i++) {
      const rMat = new THREE.MeshBasicMaterial({ color: '#f97316', side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
      const mesh = new THREE.Mesh(rGeo, rMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      group.add(mesh);
      this.rings.push({ mesh, active: false, life: 0, maxLife: 0.38 });
    }
  }

  private alloc(): PoolParticle | null {
    for (let i = 0; i < this.pool.length; i++) {
      if (!this.pool[i].active) return this.pool[i];
    }
    return null;
  }

  clear(): void {
    this.pool.forEach((p) => {
      p.active = false;
      p.mesh.visible = false;
    });
    this.rings.forEach((r) => {
      r.active = false;
      r.mesh.visible = false;
    });
  }

  sparkle(pos: THREE.Vector3, color = '#fbbf24', count = 7): void {
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      if (!p) break;
      p.active = true;
      p.mesh.visible = true;
      (p.mesh.material as THREE.MeshBasicMaterial).color.set(color);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1;
      p.mesh.position.set(pos.x, pos.y + 0.85, pos.z);
      p.vx = (Math.random() - 0.5) * 6;
      p.vy = 2 + Math.random() * 4.5;
      p.vz = (Math.random() - 0.5) * 6;
      p.gravity = 14;
      p.life = p.maxLife = 0.42;
      p.grow = false;
      p.stretchZ = false;
    }
  }

  fire(pos: THREE.Vector3, count = 4): void {
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      if (!p) break;
      p.active = true;
      p.mesh.visible = true;
      (p.mesh.material as THREE.MeshBasicMaterial).color.set(i % 2 === 0 ? '#f97316' : '#fde047');
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
      p.mesh.position.set(pos.x + (Math.random() - 0.5) * 0.35, pos.y + 0.45, pos.z + 0.35);
      p.vx = (Math.random() - 0.5) * 2.2;
      p.vy = 2.0 + Math.random() * 2.5;
      p.vz = 3.2 + Math.random() * 2.5;
      p.gravity = -2;
      p.life = p.maxLife = 0.32;
      p.grow = false;
      p.stretchZ = false;
    }
  }

  smoke(pos: THREE.Vector3, count = 4): void {
    for (let i = 0; i < count; i++) {
      const p = this.alloc();
      if (!p) break;
      p.active = true;
      p.mesh.visible = true;
      (p.mesh.material as THREE.MeshBasicMaterial).color.set('#94a3b8');
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.55;
      p.mesh.position.set(pos.x + (Math.random() - 0.5) * 0.45, pos.y + 0.25, pos.z);
      p.vx = (Math.random() - 0.5) * 1.6;
      p.vy = 1.4 + Math.random() * 2;
      p.vz = 1.4 + Math.random() * 1.5;
      p.gravity = -1.2;
      p.life = p.maxLife = 0.52;
      p.grow = true;
      p.stretchZ = false;
    }
  }

  speedLine(): void {
    const p = this.alloc();
    if (!p) return;
    p.active = true;
    p.mesh.visible = true;
    (p.mesh.material as THREE.MeshBasicMaterial).color.set('#38bdf8');
    (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5;
    p.mesh.position.set((Math.random() < 0.5 ? -1 : 1) * (3.8 + Math.random() * 2.2), 1.2 + Math.random() * 3.2, -24);
    p.vx = 0;
    p.vy = 0;
    p.vz = 38;
    p.gravity = 0;
    p.life = p.maxLife = 0.48;
    p.grow = false;
    p.stretchZ = true;
  }

  explosion(pos: THREE.Vector3, mainColor = '#f97316'): void {
    this.fire(pos, 10);
    this.smoke(pos, 6);
    this.sparkle(pos, mainColor, 10);
    const r = this.rings.find((x) => !x.active);
    if (r) {
      r.active = true;
      r.mesh.visible = true;
      (r.mesh.material as THREE.MeshBasicMaterial).color.set(mainColor);
      r.mesh.position.set(pos.x, pos.y + 0.65, pos.z);
      r.life = r.maxLife = 0.38;
    }
  }

  update(dt: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const pt = this.pool[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        pt.mesh.visible = false;
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const ratio = Math.max(0.01, pt.life / pt.maxLife);
      if (pt.stretchZ) {
        pt.mesh.scale.set(0.18, 0.18, 4.2);
      } else if (pt.grow) {
        pt.mesh.scale.setScalar(1.8 - ratio * 1.1);
        (pt.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * 0.55;
      } else {
        pt.mesh.scale.setScalar(ratio * 1.3);
      }
    }

    for (let i = 0; i < this.rings.length; i++) {
      const rg = this.rings[i];
      if (!rg.active) continue;
      rg.life -= dt;
      if (rg.life <= 0) {
        rg.active = false;
        rg.mesh.visible = false;
        continue;
      }
      const t = 1 - rg.life / rg.maxLife;
      rg.mesh.scale.setScalar(1 + t * 4.5);
      (rg.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
    }
  }
}
