// LUMEN CLASH — particles.js
// Pooled 3D VFX (E1: fixed pool, zero runtime allocation in the hot path).
// One THREE.Points pool for sparks/dust/embers + a pool of ring meshes for
// impact shockwaves + weapon arc ribbons + afterimage ghosts.
import * as THREE from 'three';
import { dotTexture, glowTexture } from './textures.js';

const POOL = 600;

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.positions = new Float32Array(POOL * 3);
    this.colors = new Float32Array(POOL * 3);
    this.sizes = new Float32Array(POOL);
    this.alphas = new Float32Array(POOL);
    this.p = []; // {x,y,z,vx,vy,vz,life,maxLife,size0,size1,r,g,b,drag,grav,additive}
    for (let i = 0; i < POOL; i++) this.p.push({ life: 0, maxLife: 1, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, size0: 0.1, size1: 0, r: 1, g: 1, b: 1, drag: 0, grav: 0 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: dotTexture() } },
      vertexShader: `
        attribute float size; attribute float alpha; varying float vA; varying vec3 vC;
        attribute vec3 color;
        void main(){ vC = color; vA = alpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (240.0 / -mv.z);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform sampler2D map; varying float vA; varying vec3 vC;
        void main(){ vec4 t = texture2D(map, gl_PointCoord);
          gl_FragColor = vec4(vC * t.rgb, t.a * vA); }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    // Impact rings pool (V3).
    this.rings = [];
    for (let i = 0; i < 12; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.5, 40),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      ring.visible = false;
      scene.add(ring);
      this.rings.push({ mesh: ring, life: 0, maxLife: 0.18, color: new THREE.Color(0xffffff) });
    }
    // Weapon arc ribbon (V1): a flat arc sector that flashes during active frames.
    const arcGeo = new THREE.RingGeometry(0.42, 0.55, 24, 1, 0, Math.PI * 0.7); // thin slash band, not a solid fan
    this.arcMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.arc = new THREE.Mesh(arcGeo, this.arcMat);
    this.arc.visible = false;
    scene.add(this.arc);
    // Afterimage ghosts (V4): 3 low-poly silhouettes.
    this.ghosts = [];
    const ghostMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.24), ghostMat());
      body.position.y = 1.15; g.add(body);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), ghostMat());
      head.position.y = 1.8; g.add(head);
      g.visible = false;
      scene.add(g);
      this.ghosts.push({ group: g, life: 0 });
    }
    this.cursor = 0;
    this.rand = Math.random; // seeded per shot for reproducible compositions
  }

  spawn(o) {
    const p = this.p[this.cursor];
    this.cursor = (this.cursor + 1) % POOL;
    Object.assign(p, { x: o.x, y: o.y, z: o.z || 0, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, life: o.life || 0.5, maxLife: o.life || 0.5, size0: o.size0 || 0.12, size1: o.size1 || 0.02, r: o.r ?? 1, g: o.g ?? 1, b: o.b ?? 1, drag: o.drag ?? 2, grav: o.grav ?? 0 });
  }

  // V2 hit spark burst: white -> attacker colour -> transparent, size shrinks.
  burst(x, y, z, colorHex, count, power = 1) {
    const c = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const a = this.rand() * Math.PI * 2;
      const sp = (2 + this.rand() * 5) * power;
      const white = this.rand() < 0.35;
      this.spawn({
        x, y, z, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1.5, vz: (this.rand() - 0.5) * 2,
        life: 0.3 + this.rand() * 0.35, size0: 0.16 + this.rand() * 0.1, size1: 0.01,
        r: white ? 1 : c.r, g: white ? 1 : c.g, b: white ? 1 : c.b, drag: 3, grav: -4,
      });
    }
  }

  // V7 dust: slow, grey-warm, grows and fades (normal blending would be ideal;
  // additive at low alpha reads as lit dust — kept subtle).
  dust(x, y, z, count = 8) {
    for (let i = 0; i < count; i++) {
      this.spawn({
        x: x + (this.rand() - 0.5) * 0.4, y: y + this.rand() * 0.15, z,
        vx: (this.rand() - 0.5) * 1.2, vy: 0.4 + this.rand() * 0.8, vz: (this.rand() - 0.5) * 0.5,
        life: 0.5 + this.rand() * 0.4, size0: 0.1, size1: 0.3,
        r: 0.75, g: 0.7, b: 0.62, drag: 1.5, grav: 0.5,
      });
    }
  }

  ring(x, y, z, colorHex, maxR = 1.4) {
    const r = this.rings.find((r) => r.life <= 0) || this.rings[0];
    r.mesh.position.set(x, y, z);
    r.mesh.material.color.set(colorHex);
    r.life = r.maxLife; r.maxR = maxR;
    r.mesh.visible = true;
  }

  showArc(x, y, z, colorHex, angle, opacity) {
    this.arc.position.set(x, y, z);
    this.arc.rotation.set(0, 0, angle);
    this.arcMat.color.set(colorHex);
    this.arcMat.opacity = opacity;
    this.arc.visible = opacity > 0.01;
  }

  ghost(x, y, z, colorHex, alpha) {
    const g = this.ghosts.find((g) => g.life <= 0) || this.ghosts[0];
    g.group.position.set(x, y, z);
    g.group.children.forEach((m) => { m.material.color.set(colorHex); m.material.opacity = alpha; });
    g.group.visible = true;
    g.life = 0.3;
  }

  update(dt) {
    for (let i = 0; i < POOL; i++) {
      const p = this.p[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vx *= (1 - p.drag * dt); p.vy *= (1 - p.drag * dt); p.vz *= (1 - p.drag * dt);
        p.vy += p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < 0.02 && p.vy < 0) { p.y = 0.02; p.vy *= -0.3; }
      }
      const t = p.life > 0 ? 1 - p.life / p.maxLife : 1;
      this.positions[i * 3] = p.x; this.positions[i * 3 + 1] = p.y; this.positions[i * 3 + 2] = p.z;
      const size = p.size0 + (p.size1 - p.size0) * t;
      this.sizes[i] = p.life > 0 ? size : 0;
      this.alphas[i] = p.life > 0 ? (1 - t) * 0.9 : 0;
      this.colors[i * 3] = p.r; this.colors[i * 3 + 1] = p.g; this.colors[i * 3 + 2] = p.b;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.size.needsUpdate = true;
    this.points.geometry.attributes.alpha.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    for (const r of this.rings) {
      if (r.life > 0) {
        r.life -= dt;
        const t = 1 - r.life / r.maxLife;
        const s = 0.2 + t * (r.maxR || 1.4);
        r.mesh.scale.setScalar(s);
        r.mesh.material.opacity = (1 - t) * 0.8;
        r.mesh.lookAt(r.mesh.position.x, r.mesh.position.y, 5);
      } else r.mesh.visible = false;
    }
    for (const g of this.ghosts) {
      if (g.life > 0) {
        g.life -= dt;
        g.group.children.forEach((m) => { m.material.opacity *= (1 - dt * 2); });
        if (g.life <= 0) g.group.visible = false;
      }
    }
  }
}
