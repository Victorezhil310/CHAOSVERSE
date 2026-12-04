import * as THREE from 'three';

/**
 * 3D Visual Effects system: Fire, Smoke, Explosion shockwaves, and Sparkles.
 */
export class VfxSystem {
  constructor(group) {
    this._group = group;
    this._particles = [];
    this._rings = [];
    this._boxGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    this._sphereGeo = new THREE.SphereGeometry(0.24, 8, 8);
    this._ringGeo = new THREE.RingGeometry(0.45, 0.72, 20);
  }

  clear() {
    this._particles.forEach((p) => this._group.remove(p.mesh));
    this._rings.forEach((r) => this._group.remove(r.mesh));
    this._particles = [];
    this._rings = [];
  }

  sparkle(pos, color = '#fbbf24', count = 8) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this._boxGeo, mat);
      m.position.set(pos.x, pos.y + 0.8, pos.z);
      this._group.add(m);
      this._particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 6,
        vy: 2 + Math.random() * 4.5,
        vz: (Math.random() - 0.5) * 6,
        gravity: 14,
        life: 0.42,
        maxLife: 0.42,
        grow: false
      });
    }
  }

  fire(pos, count = 4) {
    for (let i = 0; i < count; i++) {
      const color = i % 2 === 0 ? '#f97316' : '#fde047';
      const m = new THREE.Mesh(
        this._sphereGeo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
      );
      m.position.set(pos.x + (Math.random() - 0.5) * 0.35, pos.y + 0.4, pos.z + 0.35);
      this._group.add(m);
      this._particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 2.0,
        vy: 2.2 + Math.random() * 2.5,
        vz: 3.0 + Math.random() * 2.5,
        gravity: -2.0,
        life: 0.32,
        maxLife: 0.32,
        grow: false
      });
    }
  }

  smoke(pos, count = 5) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        this._sphereGeo,
        new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.55 })
      );
      m.position.set(pos.x + (Math.random() - 0.5) * 0.5, pos.y + 0.3, pos.z + (Math.random() - 0.5) * 0.4);
      this._group.add(m);
      this._particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 1.5 + Math.random() * 2.2,
        vz: 1.2 + Math.random() * 1.8,
        gravity: -1.5,
        life: 0.55,
        maxLife: 0.55,
        grow: true
      });
    }
  }

  explosion(pos, mainColor = '#f97316') {
    this.fire(pos, 14);
    this.smoke(pos, 8);
    this.sparkle(pos, mainColor, 12);

    const ringMat = new THREE.MeshBasicMaterial({
      color: mainColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    const ring = new THREE.Mesh(this._ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, pos.y + 0.65, pos.z);
    this._group.add(ring);
    this._rings.push({ mesh: ring, life: 0.38, maxLife: 0.38 });
  }

  update(dt) {
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const pt = this._particles[i];
      pt.life -= dt;
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const ratio = Math.max(0.01, pt.life / pt.maxLife);
      if (pt.grow) {
        pt.mesh.scale.setScalar(1.8 - ratio * 1.1);
        if (pt.mesh.material.transparent) pt.mesh.material.opacity = ratio * 0.55;
      } else {
        pt.mesh.scale.setScalar(ratio * 1.3);
      }
      if (pt.life <= 0) {
        this._group.remove(pt.mesh);
        this._particles.splice(i, 1);
      }
    }

    for (let i = this._rings.length - 1; i >= 0; i--) {
      const rg = this._rings[i];
      rg.life -= dt;
      const t = 1 - Math.max(0, rg.life / rg.maxLife);
      rg.mesh.scale.setScalar(1 + t * 4.5);
      rg.mesh.material.opacity = Math.max(0, 0.85 * (1 - t));
      if (rg.life <= 0) {
        this._group.remove(rg.mesh);
        this._rings.splice(i, 1);
      }
    }
  }
}
