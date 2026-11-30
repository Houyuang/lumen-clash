// LUMEN CLASH — stages.js
// Three arenas as real 3D environments (Addendum 3: terrain/base builder +
// landmark centerpiece + props pass, in layers). Each stage: >=4 depth layers
// (V-07), atmosphere-mixed far layers (V-08), textured floor (V-09).
// Stage props never use saturated fighter hues at fighter brightness (GDD §5).
import * as THREE from 'three';
import { STAGES } from './config.js';
import { stoneTexture, ironTexture, plankTexture, tileTexture, foundryWallTexture, glowTexture, rainTexture, dotTexture, cloudTexture } from './textures.js';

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
function silhouetteRow(color, fogColor, shapes, zBase = -9) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
  for (const [x, y, w, h, d] of shapes) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, zBase - Math.random() * 2);
    g.add(b);
  }
  return g;
}

// v3: living-element tick registry. Builders push closures onto
// g.userData.tickFns; the renderer calls updateStage every sync. All tick
// state lives in the closures — no per-frame allocations.
export function updateStage(group, time, dt) {
  if (!group || !group.userData || !group.userData.tickFns) return;
  for (const fn of group.userData.tickFns) fn(time, dt);
}
function tickFns(g) {
  if (!g.userData.tickFns) g.userData.tickFns = [];
  return g.userData.tickFns;
}

function buildPromenade(scene, stage) {
  const g = new THREE.Group();
  g.add(floorMesh(stage));
  // Far temple silhouettes — two rows now: the near row at z -9..-11 and a
  // farther, paler row at z -14..-16 so the sky has real atmospheric depth
  // instead of one silhouette line (V-07/V-08).
  g.add(silhouetteRow(0x2A4250, 0, [[-8, 2.5, 3, 5, 1], [-4, 1.8, 2.2, 3.6, 1], [0, 3, 4, 6, 1], [4.5, 2, 2.4, 4, 1], [8.5, 2.6, 3, 5.2, 1]]));
  g.add(silhouetteRow(0x46687A, 0, [[-10, 3.2, 3.6, 6.4, 1], [-2, 3.8, 3, 7.6, 1], [6, 3.4, 4.4, 6.8, 1], [11, 2.8, 3, 5.6, 1]], -14));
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
  // v3 mid-layer: a low balustrade run between the fighters and the
  // colonnade — a horizontal stone line at thigh height that gives the eye
  // a depth step between the fight plane and the columns. Balusters are
  // one InstancedMesh (24 instances, one draw call).
  const balBase = new THREE.Mesh(new THREE.BoxGeometry(17, 0.32, 0.3), colMat);
  balBase.position.set(0, 0.42, -2.8); balBase.receiveShadow = true; g.add(balBase);
  const balRail = new THREE.Mesh(new THREE.BoxGeometry(17, 0.1, 0.42), colMat);
  balRail.position.set(0, 0.98, -2.8); g.add(balRail);
  const balusters = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.055, 0.42, 6), colMat, 24);
  {
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) { m4.setPosition(-8.05 + i * 0.7, 0.72, -2.8); balusters.setMatrixAt(i, m4); }
  }
  g.add(balusters);
  // Foreground pillar edges framing the fight (density, V-07).
  for (const side of [1, -1]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 7, 0.9), colMat);
    pil.position.set(side * 7.6, 3.5, 1.8); pil.castShadow = true;
    g.add(pil);
  }
  // v3 foreground: mooring posts with hanging lanterns at x ±5.2, z 1.9 —
  // the same KO-camera-safe edge as the other stages' foreground (a tall
  // prop inside ±3.4 can drift to centre-frame on a round end). They
  // edge-frame the wide tour framing; the lanterns sway gently: a living
  // element in the foreground layer.
  const postMat = new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.9, metalness: 0 });
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0x3A2A18, emissive: 0xFFB36B, emissiveIntensity: 1.3, roughness: 0.9 });
  for (const side of [1, -1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8), postMat);
    post.position.set(side * 5.2, 1.3, 1.9); post.castShadow = true;
    g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.07), postMat);
    arm.position.set(side * 5.2 - side * 0.3, 2.55, 1.9);
    g.add(arm);
    const swing = new THREE.Group();
    swing.position.set(side * 5.2 - side * 0.58, 2.52, 1.9);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 5), postMat);
    rope.position.y = -0.15; swing.add(rope);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lanternMat);
    lamp.position.y = -0.42; swing.add(lamp);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xFFB36B, transparent: true, opacity: 0.35, depthWrite: false }));
    halo.scale.setScalar(0.65); halo.position.y = -0.42; swing.add(halo);
    g.add(swing);
    const phase = side > 0 ? 0 : 1.9;
    tickFns(g).push((time) => { swing.rotation.z = Math.sin(time * 0.9 + phase) * 0.055; swing.rotation.x = Math.sin(time * 0.63 + phase) * 0.03; });
  }
  // v3 living element: ANIMATED water shimmer. The old sheen was a static
  // translucent strip (a flat colour field lying on the floor). This is a
  // small shader: two moving interference band sets, dusk-orange sparkle
  // over deep teal, fading at the strip edges.
  const shimmerMats = [];
  const mkShimmer = (w, d, z, strength) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { time: { value: 0 }, strength: { value: strength } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float time; uniform float strength;
        void main(){
          float b1 = sin(vUv.x * 60.0 + time * 1.7 + sin(vUv.x * 13.0 + time * 0.6) * 2.0);
          float b2 = sin(vUv.x * 23.0 - time * 1.1 + vUv.y * 4.0);
          float sparkle = smoothstep(0.72, 1.0, b1) * 0.8 + smoothstep(0.85, 1.0, b2) * 0.45;
          float edge = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
          vec3 col = mix(vec3(0.16, 0.34, 0.44), vec3(1.0, 0.60, 0.32), sparkle * 0.75);
          gl_FragColor = vec4(col, (0.08 + sparkle * 0.32) * edge * strength);
        }`,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.015, z);
    g.add(m);
    shimmerMats.push(mat);
  };
  mkShimmer(20, 1.2, 2.2, 1.0);   // the waterline in front of the fight plane
  mkShimmer(18, 0.8, -1.7, 0.6);  // a quieter reflection band behind the fighters
  tickFns(g).push((time) => { for (const m of shimmerMats) m.uniforms.time.value = time; });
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
  // v3: each mouth gets its OWN emissive + halo material so the tick can
  // breathe them out of phase (the shared material forced one flat pulse).
  const mouthXs = [-5.5, -1.8, 1.8, 5.5];
  const mouthFx = [];
  mouthXs.forEach((x, i) => {
    const emberMat = new THREE.MeshStandardMaterial({ color: 0x201410, emissive: 0xFF7A2E, emissiveIntensity: 2.4, roughness: 0.8 });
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
    mouthFx.push({ emberMat, haloMat: halo.material, light: glow, phase: i * 1.7 });
  });
  // v3 living element 1: the mouths BREATHE — emissive, halo and point
  // light pulse together per mouth, out of phase across the row.
  tickFns(g).push((time) => {
    for (const m of mouthFx) {
      const s = Math.sin(time * 2.2 + m.phase);
      m.emberMat.emissiveIntensity = 2.4 + s * 0.55;
      m.haloMat.opacity = 0.5 + s * 0.13;
      m.light.intensity = 6 + s * 1.3;
    }
  });
  // v3 living element 2: spark puffs rising from the mouths — a dedicated
  // small Points system (70 preallocated, updated in place, no per-frame
  // allocation). The ambient ember field drifts everywhere; these are born
  // AT the mouths and climb, so the furnaces read as the source.
  {
    const N = 70;
    const pos = new Float32Array(N * 3);
    const meta = new Float32Array(N * 3); // speed, swayPhase, mouthIdx
    let seed = 31;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < N; i++) {
      const mi = i % mouthXs.length;
      meta[i * 3] = 0.5 + rnd() * 0.9;
      meta[i * 3 + 1] = rnd() * Math.PI * 2;
      meta[i * 3 + 2] = mi;
      pos[i * 3] = mouthXs[mi] + (rnd() - 0.5) * 1.4;
      pos[i * 3 + 1] = 0.4 + rnd() * 2.8;
      pos[i * 3 + 2] = -6.2 + rnd() * 0.3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.085, map: dotTexture(), transparent: true, opacity: 0.85, color: 0xFFB35C,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    }));
    g.add(pts);
    tickFns(g).push((time, dt) => {
      const attr = geo.attributes.position;
      for (let i = 0; i < N; i++) {
        let y = attr.getY(i) + meta[i * 3] * dt;
        if (y > 3.4) y = 0.4;
        attr.setY(i, y);
        attr.setX(i, attr.getX(i) + Math.sin(time * 1.4 + meta[i * 3 + 1]) * dt * 0.22);
      }
      attr.needsUpdate = true;
    });
  }
  // v3 mid-layer props: a pipe run along the wall with drops to each mouth,
  // barrels at the layer's edges, and a crucible hanging from the crane line.
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x35313A, roughness: 0.55, metalness: 0.75 });
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 13, 8), pipeMat);
  pipe.rotation.z = Math.PI / 2; pipe.position.set(0, 3.4, -6.55); g.add(pipe);
  for (const x of mouthXs) {
    const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), pipeMat);
    drop.position.set(x, 2.45, -6.55); g.add(drop);
  }
  const barrelMat = new THREE.MeshStandardMaterial({ map: ironTexture(), roughness: 0.7, metalness: 0.5 });
  for (const [x, z] of [[-6.9, -3.2], [7.1, -3.4], [6.35, -2.55]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.85, 12), barrelMat);
    barrel.position.set(x, 0.425, z); barrel.castShadow = true; g.add(barrel);
  }
  const crucible = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 0.75, 10), dark);
  crucible.position.set(0, 3.55, -3); g.add(crucible);
  for (const dx of [-0.35, 0.35]) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 5), dark);
    ch.position.set(dx, 4.75, -3); g.add(ch);
  }
  // v3: slag channel — a molten runnel on the floor from the centre-right
  // mouth toward the fight plane, pulsing with the mouths' rhythm.
  const slagMat = new THREE.MeshBasicMaterial({ color: 0xFF7A2E, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false });
  const slag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 4.4), slagMat);
  slag.rotation.x = -Math.PI / 2; slag.position.set(1.8, 0.02, -4.1);
  g.add(slag);
  tickFns(g).push((time) => { slagMat.opacity = 0.17 + 0.07 * Math.sin(time * 1.8 + 0.6); });
  // Foreground hanging chains — v3: pulled in from ±7.2 (off-frame in every
  // framing) to ±3.4 / z 1.5 and lengthened, so they hang into the top
  // corners of the wide framings as a real foreground layer while staying
  // out of the tight fight framing (half-width there is ~1.7 at z 1.5).
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x2A272E, roughness: 0.7, metalness: 0.7 });
  for (const side of [1, -1]) {
    for (let i = 0; i < 7; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 10), chainMat);
      link.position.set(side * 3.4, 5.4 - i * 0.3, 1.5);
      link.rotation.y = i % 2 ? Math.PI / 2 : 0;
      g.add(link);
    }
  }
  // v3 foreground: a dark barrel silhouette in the near corner, at the
  // KO-camera-safe x -5.2 (see rooftops note).
  const fgBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.0, 12),
    new THREE.MeshStandardMaterial({ color: 0x17131A, roughness: 1 }));
  fgBarrel.position.set(-5.2, 0.5, 2.0);
  g.add(fgBarrel);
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
  // v3 sky layer: a star field in the dark upper sky (one Points draw).
  {
    const N = 160;
    const pos = new Float32Array(N * 3);
    let seed = 17;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (rnd() - 0.5) * 34;
      pos[i * 3 + 1] = 4.5 + rnd() * 7.5;
      pos[i * 3 + 2] = -14.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.09, map: dotTexture(), transparent: true, opacity: 0.8, color: 0xDDE6FF,
      depthWrite: false, sizeAttenuation: true, fog: false,
    }));
    g.add(stars);
  }
  // v3 living element 1: cloud bands drifting across the sky — one passes
  // in FRONT of the moon (z -13 vs moon -15), so the moon visibly dims
  // behind cloud on a slow cycle.
  {
    const cloudTex = cloudTexture();
    const bands = [];
    const mkBand = (w, h, x, y, z, speed, opacity) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: cloudTex, color: 0x7787AC, transparent: true, opacity, depthWrite: false, fog: false }));
      m.position.set(x, y, z);
      g.add(m);
      bands.push({ m, speed });
    };
    mkBand(13, 2.6, -6, 9.8, -13, 0.11, 0.6);
    mkBand(9, 1.9, 5, 8.1, -12.5, 0.07, 0.45);
    mkBand(16, 3.2, 10, 11.2, -13.5, 0.05, 0.5);
    tickFns(g).push((time, dt) => {
      for (const b of bands) {
        b.m.position.x += b.speed * dt;
        if (b.m.position.x > 20) b.m.position.x = -20;
      }
    });
  }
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
  // v3 mid-layer life: a laundry line strung from the left roof toward a
  // pole — three cloth pieces swaying in the night air (muted household
  // colours, never fighter-bright). Cloth geometry origin sits at its top
  // edge so the sway pivots on the line.
  {
    const A = new THREE.Vector3(-6.8, 2.7, -4.4);
    const B = new THREE.Vector3(-2.1, 3.2, -3.5);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([A, B]);
    g.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x11131F })));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.2, 6), postMat);
    pole.position.set(-2.1, 1.6, -3.5); g.add(pole);
    const clothCols = [0xCFC8B8, 0x9A4A38, 0x44557A];
    const cloths = [];
    clothCols.forEach((cHex, i) => {
      const t = 0.3 + i * 0.2;
      const geo = new THREE.PlaneGeometry(0.55, 0.75, 1, 3);
      geo.translate(0, -0.375, 0);
      const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cHex, roughness: 1, side: THREE.DoubleSide }));
      cloth.position.lerpVectors(A, B, t);
      cloth.position.y -= Math.sin(Math.PI * t) * 0.22; // line sag
      g.add(cloth);
      cloths.push({ cloth, phase: i * 1.3 });
    });
    tickFns(g).push((time) => {
      for (const c of cloths) {
        c.cloth.rotation.x = Math.sin(time * 1.25 + c.phase) * 0.17;
        c.cloth.rotation.y = Math.sin(time * 0.8 + c.phase) * 0.1;
      }
    });
  }
  // v3: antenna on the far centre-right roof with a blinking aircraft
  // warning light — a small periodic life signal in the far layer.
  {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5),
      new THREE.MeshStandardMaterial({ color: 0x2A3350, roughness: 1 }));
    pole.position.set(6, 5.9, -9); g.add(pole);
    const tipMat = new THREE.MeshBasicMaterial({ color: 0xFF2A2A, fog: false });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), tipMat);
    tip.position.set(6, 7.05, -9); g.add(tip);
    const haloMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xFF2A2A, transparent: true, opacity: 0.05, depthWrite: false });
    const halo = new THREE.Sprite(haloMat);
    halo.scale.setScalar(0.8); halo.position.copy(tip.position); g.add(halo);
    tickFns(g).push((time) => {
      const on = Math.sin(time * 2.4) > 0.55;
      tipMat.color.setHex(on ? 0xFF2A2A : 0x3D1014);
      haloMat.opacity = on ? 0.55 : 0.05;
    });
  }
  // v3 foreground: rooftop furniture silhouettes — a chimney stack and a
  // vent pipe at x ±5.2, z 1.9. The x is set by the KO camera, which frames
  // on the TRUE fighter midpoint: a tall prop inside ±3.4 can drift to
  // dead-centre and swallow the winner when a round ends near that side
  // (verified on the first v3 4-ko render). At ±5.2 the worst-case screen
  // position is ~0.88 of the half-width — the frame edge, never a body.
  const fgMat = new THREE.MeshStandardMaterial({ color: 0x23202E, roughness: 1 });
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.7), fgMat);
  chimney.position.set(5.2, 0.85, 1.9); g.add(chimney);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.92), fgMat);
  chimCap.position.set(5.2, 1.77, 1.9); g.add(chimCap);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.3, 8), fgMat);
  vent.position.set(-5.2, 0.65, 1.9); g.add(vent);
  const ventCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.18, 8), fgMat);
  ventCap.position.set(-5.2, 1.39, 1.9); g.add(ventCap);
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
