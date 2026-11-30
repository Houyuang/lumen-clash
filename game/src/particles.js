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
    // v3 (merged in v5): flat ground rings — shockwaves that travel ON the
    // floor plane (KO body contact, launcher landings, Kiln Maul's
    // groundCrack). The billboard rings above can't express a floor impact;
    // these can.
    this.flatRings = [];
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.44, 0.5, 40),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      ring.visible = false;
      scene.add(ring);
      this.flatRings.push({ mesh: ring, life: 0, maxLife: 0.3, maxR: 1.6 });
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
  // v3 (merged in v5): directional debris. With dirX set, ~70% of the burst
  // is thrown in a cone along the hit direction (away from the attacker) so
  // the impact READS its direction; ~30% of the particles are CHUNKS —
  // bigger, darker, gravity-dragged debris that arcs and falls instead of
  // sparkling out.
  burst(x, y, z, colorHex, count, power = 1, dirX = 0) {
    const c = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const chunk = this.rand() < 0.3;
      let vx, vy;
      if (dirX !== 0 && this.rand() < 0.72) {
        // Cone around the hit direction (mostly horizontal, slight up-fan).
        const a = (this.rand() - 0.5) * 1.15; // ±33°
        const sp = (2.5 + this.rand() * 5.5) * power * (chunk ? 0.55 : 1);
        vx = dirX * Math.cos(a) * sp;
        vy = Math.sin(a) * sp + 1.2;
      } else {
        const a = this.rand() * Math.PI * 2;
        const sp = (2 + this.rand() * 5) * power * (chunk ? 0.5 : 1);
        vx = Math.cos(a) * sp;
        vy = Math.sin(a) * sp + 1.5;
      }
      const white = !chunk && this.rand() < 0.35;
      const shade = chunk ? 0.5 : 1;
      this.spawn({
        x, y, z, vx, vy, vz: (this.rand() - 0.5) * 2,
        life: (0.3 + this.rand() * 0.35) * (chunk ? 1.5 : 1),
        size0: (0.16 + this.rand() * 0.1) * (chunk ? 1.9 : 1), size1: 0.01,
        r: white ? 1 : c.r * shade, g: white ? 1 : c.g * shade, b: white ? 1 : c.b * shade,
        drag: chunk ? 1.2 : 3, grav: chunk ? -10 : -4,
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

  ring(x, y, z, colorHex, maxR = 1.4, life = 0.18) {
    const r = this.rings.find((r) => r.life <= 0) || this.rings[0];
    r.mesh.position.set(x, y, z);
    r.mesh.material.color.set(colorHex);
    r.maxLife = life;
    r.life = r.maxLife; r.maxR = maxR;
    r.mesh.visible = true;
  }

  // v3 (merged in v5): floor-plane shockwave (see constructor). maxR in
  // world units.
  flatRing(x, z, colorHex, maxR = 1.6, life = 0.3) {
    const r = this.flatRings.find((r) => r.life <= 0) || this.flatRings[0];
    r.mesh.position.set(x, 0.03, z);
    r.mesh.material.color.set(colorHex);
    r.maxR = maxR; r.maxLife = life;
    r.life = r.maxLife;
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
    for (const r of this.flatRings) {
      if (r.life > 0) {
        r.life -= dt;
        const t = 1 - Math.max(0, r.life) / r.maxLife;
        const s = 0.25 + t * r.maxR;
        r.mesh.scale.set(s, s, 1); // ring lies flat (rotated -90° about X)
        r.mesh.material.opacity = (1 - t) * 0.55;
        if (r.life <= 0) r.mesh.visible = false;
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

// ---- v2: weapon trail ribbon ----
// A quad strip through the weapon's REAL tip/base history: the smear follows
// the swing arc instead of flashing a canned arc sector. Tip edge runs
// white-hot, base edge fades in the fighter colour (additive).
const TRAIL_MAX = 16;
const TRAIL_LIFE = 0.22;
export class TrailRibbon {
  constructor(scene) {
    this.samples = []; // {tip:Vector3, base:Vector3, age}
    this.positions = new Float32Array(TRAIL_MAX * 2 * 3);
    this.colors = new Float32Array(TRAIL_MAX * 2 * 3);
    this.alphas = new Float32Array(TRAIL_MAX * 2);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
    const idx = [];
    for (let i = 0; i < TRAIL_MAX - 1; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `
        attribute float alpha; attribute vec3 color; varying float vA; varying vec3 vC;
        void main(){ vC = color; vA = alpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying float vA; varying vec3 vC;
        void main(){ gl_FragColor = vec4(vC, vA); }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.color = new THREE.Color(0xffffff);
    scene.add(this.mesh);
  }

  push(tip, base, colorHex) {
    this.color.set(colorHex);
    // Hitstop freezes the tip mid-swing: don't stack identical samples
    // (they degenerate the strip into a static blob at the hit pose).
    const top = this.samples[0];
    if (top && top.tip.distanceToSquared(tip) < 1e-8 && top.base.distanceToSquared(base) < 1e-8) return;
    this.samples.unshift({ tip: tip.clone(), base: base.clone(), age: 0 });
    if (this.samples.length > TRAIL_MAX) this.samples.pop();
  }

  update(dt) {
    for (const sm of this.samples) sm.age += dt;
    while (this.samples.length && this.samples[this.samples.length - 1].age > TRAIL_LIFE) this.samples.pop();
    const n = this.samples.length;
    const c = this.color;
    // v2.1 anti-kite caps (defect 2): the strip's cross-width is the weapon's
    // own tip->base span (1.35+ world units for the rapier) — clamped to a
    // 0.55 band along the swing path; and the visible path is capped at 1.7
    // world units, beyond which samples collapse onto the cutoff point with
    // zero alpha. The ribbon can now only ever read as a swept band.
    const MAX_SPAN = 0.55, MAX_PATH = 1.7;
    let path = 0, cutX = 0, cutY = 0, cutZ = 0, cutBX = 0, cutBY = 0, cutBZ = 0, cut = false;
    for (let i = 0; i < TRAIL_MAX; i++) {
      const sm = this.samples[Math.min(i, Math.max(0, n - 1))];
      const o = i * 6;
      if (!sm || n === 0) {
        for (let k = 0; k < 6; k++) this.positions[o + k] = 0;
        this.alphas[i * 2] = 0; this.alphas[i * 2 + 1] = 0;
        continue;
      }
      if (i > 0 && i < n) path += sm.tip.distanceTo(this.samples[i - 1].tip);
      if (path > MAX_PATH) cut = true;
      // Clamp the base toward the tip so the band never exceeds MAX_SPAN.
      let bx = sm.base.x, by = sm.base.y, bz = sm.base.z;
      const dx = bx - sm.tip.x, dy = by - sm.tip.y, dz = bz - sm.tip.z;
      const span = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (span > MAX_SPAN) { const k = MAX_SPAN / span; bx = sm.tip.x + dx * k; by = sm.tip.y + dy * k; bz = sm.tip.z + dz * k; }
      if (cut) {
        this.positions[o] = cutX; this.positions[o + 1] = cutY; this.positions[o + 2] = cutZ;
        this.positions[o + 3] = cutBX; this.positions[o + 4] = cutBY; this.positions[o + 5] = cutBZ;
        this.alphas[i * 2] = 0; this.alphas[i * 2 + 1] = 0;
        continue;
      }
      cutX = sm.tip.x; cutY = sm.tip.y; cutZ = sm.tip.z; cutBX = bx; cutBY = by; cutBZ = bz;
      this.positions[o] = sm.tip.x; this.positions[o + 1] = sm.tip.y; this.positions[o + 2] = sm.tip.z;
      this.positions[o + 3] = bx; this.positions[o + 4] = by; this.positions[o + 5] = bz;
      const fade = Math.max(0, 1 - sm.age / TRAIL_LIFE) * (1 - i / TRAIL_MAX);
      // Tip edge: white-hot. Base edge: fighter colour, fainter.
      this.colors[o] = 1; this.colors[o + 1] = 0.97; this.colors[o + 2] = 0.92;
      this.colors[o + 3] = c.r; this.colors[o + 4] = c.g; this.colors[o + 5] = c.b;
      this.alphas[i * 2] = fade * 0.62;
      this.alphas[i * 2 + 1] = fade * 0.2;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
    this.mesh.visible = n > 1;
  }
}

// ---- v2: impact star flashes ----
// A 4-point glint star that pops and dies in ~0.1 s at the hit point — the
// impact-frame shape KOF-style hits flash for a frame or two.
function starTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.beginPath();
  const R = 60, r = 9;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    const x = 64 + Math.cos(a) * rad, y = 64 + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  return tex;
}

export class StarFlashes {
  constructor(scene) {
    this.pool = [];
    const tex = starTexture();
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      m.visible = false;
      scene.add(m);
      this.pool.push({ mesh: m, life: 0, maxLife: 0.11, scale0: 1, spin: 0 });
    }
    this.cursor = 0;
    this.rand = Math.random;
  }

  spawn(x, y, z, colorHex, scale = 1, life = 0.11) {
    const s = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    s.mesh.position.set(x, y, z);
    s.mesh.material.color.set(colorHex);
    s.mesh.rotation.z = this.rand() * Math.PI;
    s.maxLife = life;
    s.life = s.maxLife;
    s.scale0 = scale;
    s.spin = (this.rand() - 0.5) * 6;
    s.mesh.visible = true;
  }

  update(dt) {
    for (const s of this.pool) {
      if (s.life <= 0) { s.mesh.visible = false; continue; }
      s.life -= dt;
      const p = Math.max(0, 1 - s.life / s.maxLife);
      const sc = s.scale0 * (0.35 + 1.05 * Math.sin(Math.min(1, p * 1.2) * Math.PI * 0.5));
      s.mesh.scale.setScalar(sc);
      s.mesh.material.opacity = Math.pow(1 - p, 1.4) * 0.95;
      s.mesh.rotation.z += s.spin * dt;
      s.mesh.lookAt(s.mesh.position.x, s.mesh.position.y, 5);
    }
  }
}
