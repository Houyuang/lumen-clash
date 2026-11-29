// LUMEN CLASH — stages.js
// Three arenas as real 3D environments (Addendum 3: terrain/base builder +
// landmark centerpiece + props pass, in layers). Each stage: >=4 depth layers
// (V-07), atmosphere-mixed far layers (V-08), textured floor (V-09).
// Stage props never use saturated fighter hues at fighter brightness (GDD §5).
import * as THREE from 'three';
import { STAGES } from './config.js';
import { stoneTexture, ironTexture, plankTexture, tileTexture, foundryWallTexture, glowTexture, rainTexture, dotTexture } from './textures.js';

const FLOOR_TEX = { stone: stoneTexture, iron: ironTexture, plank: plankTexture };

// Sky dome: gradient shader, never a flat colour (Addendum 2 item 4).
function skyMesh(stage) {
  const geo = new THREE.PlaneGeometry(60, 26);
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(stage.grade.sky) },
      horizon: { value: new THREE.Color(stage.grade.horizon) },
      bottom: { value: new THREE.Color(stage.grade.fog) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 top; uniform vec3 horizon; uniform vec3 bottom;
      void main(){
        // G3 fix: the horizon transition sat at v 0.62, above the frame top,
        // so the visible sky was one flat horizon colour (the orange field in
        // 3-ko). At 0.45 the dark top enters the frame: a real gradient.
        vec3 c = vUv.y > 0.45 ? mix(horizon, top, smoothstep(0.45, 1.0, vUv.y))
                              : mix(bottom, horizon, smoothstep(0.0, 0.45, vUv.y));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(0, 3, -16); // horizon band sits inside the frame, not above it
  return m;
}

function floorMesh(stage) {
  const tex = FLOOR_TEX[stage.floor]();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 12),
    new THREE.MeshStandardMaterial({ map: tex, roughness: stage.floor === 'stone' ? 0.35 : 0.85, metalness: stage.floor === 'stone' ? 0.5 : 0.1 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

// Far silhouettes, atmosphere-mixed toward the sky colour (V-08).
function silhouetteRow(color, fogColor, shapes) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
  for (const [x, y, w, h, d] of shapes) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, -9 - Math.random() * 2);
    g.add(b);
  }
  return g;
}

function buildPromenade(scene, stage) {
  const g = new THREE.Group();
  g.add(floorMesh(stage));
  // Far temple silhouettes.
  g.add(silhouetteRow(0x2A4250, 0, [[-8, 2.5, 3, 5, 1], [-4, 1.8, 2.2, 3.6, 1], [0, 3, 4, 6, 1], [4.5, 2, 2.4, 4, 1], [8.5, 2.6, 3, 5.2, 1]]));
  // Colonnade mid-layer: columns + arches.
  const colMat = new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.85, metalness: 0.05 });
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.6, 10), colMat);
    col.position.set(i * 1.9, 2.3, -4.5); col.castShadow = true; col.receiveShadow = true;
    g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.8), colMat);
    cap.position.set(i * 1.9, 4.7, -4.5); g.add(cap);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(17, 0.5, 0.7), colMat);
  beam.position.set(0, 4.9, -4.5); g.add(beam);
  // Foreground pillar edges framing the fight (density, V-07).
  for (const side of [1, -1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7, 0.9), colMat);
    pil.position.set(side * 7.6, 3.5, 1.8); pil.castShadow = true;
    g.add(pil);
  }
  // Waterline sheen strips on the floor.
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x7FB3C8, roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.25 }),
  );
  sheen.rotation.x = -Math.PI / 2; sheen.position.set(0, 0.015, 2.2);
  g.add(sheen);
  scene.add(g);
  return g;
}

function buildFoundry(scene, stage) {
  const g = new THREE.Group();
  g.add(floorMesh(stage));
  // Back wall (G3 2-super fix): charcoal + violet-dark rivet plates with
  // ember glow falloff around each furnace mouth. It occludes the sky
  // plane's ember horizon band, so ember is confined to the mouths and no
  // region larger than ~15% of the frame is one flat colour.
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 7),
    new THREE.MeshStandardMaterial({ map: foundryWallTexture(), roughness: 0.85, metalness: 0.3 }),
  );
  wall.position.set(0, 3.5, -7); wall.receiveShadow = true;
  g.add(wall);
  // Dark ceiling line across the top of the wall.
  const beam = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x141014, roughness: 1 }));
  beam.position.set(0, 5.0, -6.85);
  g.add(beam);
  // Crane silhouettes overhead.
  const dark = new THREE.MeshStandardMaterial({ color: 0x1B1518, roughness: 1 });
  for (const x of [-5, 0, 5]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.3, 0.3), dark);
    beam.position.set(x, 5.6, -3); beam.rotation.z = 0.12; g.add(beam);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), dark);
    cable.position.set(x + 1.2, 4.4, -3); g.add(cable);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), dark);
    hook.position.set(x + 1.2, 3.2, -3); g.add(hook);
  }
  // Glowing furnace mouths — the stage's only glow, kept low (GDD §5).
  const emberMat = new THREE.MeshStandardMaterial({ color: 0x201410, emissive: 0xFF7A2E, emissiveIntensity: 2.4, roughness: 0.8 });
  for (const x of [-5.5, -1.8, 1.8, 5.5]) {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.5), emberMat);
    mouth.position.set(x, 0.7, -6.5);
    g.add(mouth);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 0.3),
      new THREE.MeshStandardMaterial({ map: ironTexture(), roughness: 0.8, metalness: 0.6 }));
    frame.position.set(x, 0.9, -6.7);
    g.add(frame);
    const glow = new THREE.PointLight(0xFF7A2E, 6, 7, 1.8);
    glow.position.set(x, 1, -5.5);
    g.add(glow);
    // Glow falloff sprite around the mouth (ember light spilling on the wall).
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xFF7A2E, transparent: true, opacity: 0.5, depthWrite: false }));
    halo.scale.setScalar(3.4); halo.position.set(x, 0.9, -6.3);
    g.add(halo);
  }
  // Foreground hanging chains.
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x2A272E, roughness: 0.7, metalness: 0.7 });
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 10), chainMat);
      link.position.set(side * 7.2, 5.2 - i * 0.3, 1.2);
      link.rotation.y = i % 2 ? Math.PI / 2 : 0;
      g.add(link);
    }
  }
  scene.add(g);
  return g;
}

function buildRooftops(scene, stage) {
  const g = new THREE.Group();
  g.add(floorMesh(stage));
  // Moon: bright disc in the sky shader's dark field.
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 32),
    new THREE.MeshBasicMaterial({ color: 0xE8ECF5, fog: false }),
  );
  moon.position.set(6.5, 9.5, -15);
  g.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xE8ECF5, transparent: true, opacity: 0.5, depthWrite: false }));
  moonGlow.scale.setScalar(5); moonGlow.position.copy(moon.position);
  g.add(moonGlow);
  // Far roofline layer (G3 3-ko fix): real gables, not flat cones — two
  // sloped tile faces meeting at a moonlit ridge, over a wall, in a LIGHTER
  // indigo so the far layer reads as atmosphere, not the same flat navy.
  const farMat = new THREE.MeshStandardMaterial({ color: 0x3A466E, roughness: 1 });
  const ridgeMat = new THREE.MeshBasicMaterial({ color: 0xD8E4FF, transparent: true, opacity: 0.9 });
  for (const [x, w, h] of [[-9, 5, 2.2], [-4, 6, 3], [1.5, 5, 2.4], [6, 6, 3.2], [10, 4, 2]]) {
    const d = 2.2, wallH = 1.6;
    const slopeLen = Math.hypot(d / 2, h);
    const ang = Math.atan2(h, d / 2);
    for (const s of [1, -1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, slopeLen), farMat);
      slope.position.set(x, wallH + h / 2, -9 + s * d / 4);
      slope.rotation.x = s * ang;
      g.add(slope);
    }
    // Moonlit ridge edge along the apex.
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.07), ridgeMat);
    ridge.position.set(x, wallH + h, -9);
    g.add(ridge);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 1), farMat);
    wall.position.set(x, wallH / 2, -9);
    g.add(wall);
  }
  // Tiled roofs mid-layer (two flanking roof blocks with painted tile rows).
  const tileMat = new THREE.MeshStandardMaterial({ map: tileTexture(), roughness: 0.6, metalness: 0.1 });
  for (const side of [1, -1]) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 4), tileMat);
    roof.position.set(side * 6.8, 1.2, -4.5); roof.rotation.y = Math.PI / 4; roof.castShadow = true;
    g.add(roof);
    // Moonlit eave line along the front base edge.
    const eave = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.07, 0.07), ridgeMat);
    eave.position.set(side * 6.8, 0.45, -4.5 + 1.84);
    g.add(eave);
  }
  // Foreground lantern posts (dim amber — never fighter-bright). Placed at
  // +/-5.2 so at least one reads in-frame from the fight camera; the old
  // +/-7.4 posts sat off-frame and their glow sprites clipped into the top
  // corners as orange blocks.
  const paperMat = new THREE.MeshStandardMaterial({ color: 0x3A2A18, emissive: 0xFFB347, emissiveIntensity: 1.6, roughness: 0.9 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2E2115, roughness: 0.9 });
  for (const side of [1, -1]) {
    // Mid-ground posts at z -2 (not foreground z 0.8: that close to the
    // fight camera the lamp subtended ~150 px and read as a yellow balloon,
    // and the post as a black bar). Short (1.8) so the lamp sits below the
    // HUD health bars, not over them.
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.8, 8), postMat);
    post.position.set(side * 5.2, 0.9, -2); post.castShadow = true;
    g.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), paperMat);
    lamp.position.set(side * 5.2, 1.95, -2);
    g.add(lamp);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xFFB347, transparent: true, opacity: 0.4, depthWrite: false }));
    halo.scale.setScalar(0.9); halo.position.set(side * 5.2, 1.95, -2);
    g.add(halo);
    const l = new THREE.PointLight(0xFFB347, 4, 5, 1.8);
    l.position.set(side * 5.2, 1.95, -1.6);
    g.add(l);
  }
  scene.add(g);
  return g;
}

const BUILDERS = { promenade: buildPromenade, foundry: buildFoundry, rooftops: buildRooftops };

export function buildStage(scene, stageId) {
  const stage = STAGES[stageId];
  // Foundry (G3 fix): the sky's ember horizon colour (#FF7A2E) washed the
  // whole upper frame red. Re-grade the sky to dark ember here — the wall
  // carries the stage now, the sky only shows a dark strip above it.
  const skyStage = stageId === 'foundry'
    ? { ...stage, grade: { ...stage.grade, sky: '#1B1518', horizon: '#572A18' } }
    : stage;
  scene.add(skyMesh(skyStage));
  scene.fog = new THREE.Fog(new THREE.Color(stage.grade.fog), 14, 30);
  return BUILDERS[stageId](scene, stage);
}

// ---- Ambient particles (V8 / E5): two depths, size/speed/alpha variance. ----
export function buildAmbient(scene, stageId, rng) {
  const stage = STAGES[stageId];
  const type = stage.ambientType;
  const count = type === 'rain' ? 240 : 60;
  const positions = new Float32Array(count * 3);
  const meta = [];
  for (let i = 0; i < count; i++) {
    const depth = rng() < 0.5 ? 0 : 1; // 0 far (small/slow/faint), 1 near
    positions[i * 3] = (rng() - 0.5) * 22;
    positions[i * 3 + 1] = rng() * 9;
    positions[i * 3 + 2] = -6 + rng() * 9 - depth * 2;
    meta.push({
      depth,
      speed: type === 'rain' ? 6 + rng() * 4 : 0.2 + rng() * 0.5,
      sway: rng() * Math.PI * 2,
      size: depth ? 0.5 + rng() * 0.5 : 0.25 + rng() * 0.3,
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sprite = type === 'rain' ? rainTexture() : dotTexture();
  const color = type === 'rain' ? 0xC8E1F0 : type === 'ember' ? 0xFF9A4D : 0xE8D9B0;
  const mat = new THREE.PointsMaterial({
    size: 0.35, map: sprite, transparent: true, opacity: 0.55,
    color, depthWrite: false, sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  return { points, meta, type };
}

export function updateAmbient(amb, dt, time) {
  if (!amb) return;
  const pos = amb.points.geometry.attributes.position;
  for (let i = 0; i < amb.meta.length; i++) {
    const m = amb.meta[i];
    let y = pos.getY(i);
    let x = pos.getX(i);
    if (amb.type === 'rain') {
      y -= m.speed * dt * 2;
      x -= m.speed * dt * 0.35;
      if (y < 0) { y = 9; x = (Math.random() - 0.5) * 22; }
    } else {
      y += m.speed * dt * (amb.type === 'ember' ? 1 : 0.4);
      x += Math.sin(time * 0.7 + m.sway) * dt * 0.5;
      if (y > 9) y = 0;
    }
    pos.setY(i, y); pos.setX(i, x);
  }
  pos.needsUpdate = true;
}
