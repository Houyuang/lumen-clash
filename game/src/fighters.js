// LUMEN CLASH — fighters.js
// Procedural low-poly humanoid builders (Addendum 3: one named builder per
// character, composed from primitives with painted materials — never a generic
// capsule). Silhouette parts per LOOK-LOCK.md. Pose is applied per-frame from
// the deterministic sim state; the builders only build the bodies.
import * as THREE from 'three';
import { FIGHTERS, MATERIALS, PALETTE } from './config.js';
import { clothTexture, steelTexture, waxTexture, armourTexture, glowTexture } from './textures.js';

// Painter per material identity (G3 fix): steel != cloth != wax != armour at
// a glance. Everything used to go through one blotchy cloth painter.
const KIND = new Map([
  [MATERIALS.brasaArmor, 'armour'],
  [MATERIALS.veskSteel, 'steel'],
  [MATERIALS.orinRobe, 'cloth'],
  [MATERIALS.tallowWax, 'wax'],
]);
const TEX = {};
function mat(entry, opts = {}) {
  const kind = KIND.get(entry) || 'cloth';
  const key = kind + entry.base + entry.rough + entry.metal;
  if (!TEX[key]) {
    if (kind === 'steel') TEX[key] = steelTexture(entry.base, entry.shade, entry.light);
    else if (kind === 'wax') TEX[key] = waxTexture(entry.base, entry.shade);
    else if (kind === 'armour') TEX[key] = armourTexture(entry.base, entry.shade, entry.light);
    else TEX[key] = clothTexture(entry.base, entry.shade);
  }
  return new THREE.MeshStandardMaterial({
    map: TEX[key], color: 0xffffff, roughness: entry.rough, metalness: entry.metal,
    emissive: opts.emissive || 0x000000, emissiveIntensity: opts.emissiveIntensity || 0,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
  });
}
function box(w, h, d, material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, material, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function limb(r, len, material) {
  const g = new THREE.Group();
  const m = cyl(r, r * 0.85, len, material);
  m.position.y = -len / 2;
  g.add(m);
  return g;
}

function baseHumanoid(id) {
  const def = FIGHTERS[id];
  const s = def.height; // vertical scale
  const w = def.width;  // horizontal scale
  const g = new THREE.Group();
  const j = {};
  // Inner body group: the humanoid is built facing +Z; rotate -90deg so the
  // model's front is +X (the fight plane). Group rotation.y then flips the
  // fighter to face left/right along the plane.
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2;
  g.add(inner);
  // Hips (root of the pose).
  j.hips = new THREE.Group(); j.hips.position.y = 0.98 * s; inner.add(j.hips);
  // Pelvis block.
  const pelvis = box(0.42 * w, 0.22, 0.26, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
  j.hips.add(pelvis);
  // Torso.
  j.torso = new THREE.Group(); j.torso.position.y = 0.12; j.hips.add(j.torso);
  const torso = box(0.46 * w, 0.58 * s, 0.28, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
  torso.position.y = 0.3 * s;
  j.torso.add(torso);
  // Head.
  j.head = new THREE.Group(); j.head.position.y = 0.66 * s; j.torso.add(j.head);
  const head = box(0.24, 0.26, 0.24, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
  head.position.y = 0.12;
  j.head.add(head);
  // Arms: shoulder pivots at torso top sides.
  function arm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * 0.27 * w, 0.52 * s, 0);
    j.torso.add(sh);
    const upper = limb(0.075, 0.34 * s, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
    sh.add(upper);
    const el = new THREE.Group(); el.position.y = -0.34 * s; sh.add(el);
    const fore = limb(0.065, 0.32 * s, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
    el.add(fore);
    const fist = box(0.11, 0.11, 0.11, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
    fist.position.y = -0.34 * s;
    el.add(fist);
    return { sh, el };
  }
  const armR = arm(1), armL = arm(-1);
  j.shoulderR = armR.sh; j.elbowR = armR.el; j.shoulderL = armL.sh; j.elbowL = armL.el;
  // Legs: hip pivots at pelvis bottom.
  function leg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13 * w, -0.08, 0);
    j.hips.add(hip);
    const thigh = limb(0.09, 0.44 * s, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
    hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.44 * s; hip.add(knee);
    const shin = limb(0.075, 0.44 * s, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
    knee.add(shin);
    const foot = box(0.13, 0.08, 0.26, mat(MATERIALS[`${id}Body`] || MATERIALS.tallowSoot));
    foot.position.set(0, -0.46 * s, 0.05);
    knee.add(foot);
    return { hip, knee };
  }
  const legR = leg(1), legL = leg(-1);
  j.hipR = legR.hip; j.kneeR = legR.knee; j.hipL = legL.hip; j.kneeL = legL.knee;
  // Weapon mount on the right hand.
  j.weapon = new THREE.Group();
  j.weapon.position.set(0, -0.36 * s, 0.02);
  j.elbowR.add(j.weapon);
  // Contact shadow blob (cheap, always present; real shadows add on top).
  // G3: the old blob (r 0.42, opacity 0.4) was too small and faint to read.
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.55 * w, 24),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02;
  g.add(blob);
  j.blob = blob;
  // Fighter-colour point light (weapon glow / rim source). Was intensity 5:
  // at 0.6 in front of the torso it flooded the body and blew ivory (ORIN)
  // and wax (TALLOW) out to paper-white, erasing all fold shading (G3 fix).
  const pl = new THREE.PointLight(new THREE.Color(def.color), 2.5, 5, 1.6);
  pl.position.set(0, 1.4 * s, 0.6);
  g.add(pl);
  j.light = pl;
  return { group: g, joints: j, def };
}

// ---- Per-fighter silhouette parts (LOOK-LOCK.md) ----
function dressBrasa(f) {
  const { joints: j, def } = f;
  const armor = mat(MATERIALS.brasaArmor);
  const ember = new THREE.MeshStandardMaterial({ color: 0x1a1210, emissive: new THREE.Color(def.color), emissiveIntensity: 2.2, roughness: 0.6 });
  // Twin ember-rimmed shoulder bells.
  for (const side of [1, -1]) {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), armor);
    bell.position.set(side * 0.3, 0.56, 0); bell.castShadow = true;
    j.torso.add(bell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 6, 16), ember);
    rim.rotation.x = Math.PI / 2; rim.position.set(side * 0.3, 0.56, 0);
    j.torso.add(rim);
  }
  // Horned helm.
  const hornM = mat(MATERIALS.brasaArmor);
  for (const side of [1, -1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), hornM);
    horn.position.set(side * 0.16, 0.28, 0); horn.rotation.z = side * -0.7; horn.castShadow = true;
    j.head.add(horn);
  }
  // Brazier backpack: small furnace cage with live ember glow.
  const cage = box(0.3, 0.34, 0.14, armor); cage.position.set(0, 0.35, -0.22); j.torso.add(cage);
  const coal = box(0.22, 0.1, 0.05, ember); coal.position.set(0, 0.42, -0.28); j.torso.add(coal);
  // KILN MAUL: cast-iron head + ember slit + long haft.
  const haft = cyl(0.045, 0.05, 1.15, mat(MATERIALS.brasaCloth)); haft.position.y = 0.15; j.weapon.add(haft);
  const headBox = box(0.36, 0.32, 0.32, mat(MATERIALS.brasaArmor)); headBox.position.y = 0.78; j.weapon.add(headBox);
  const slit = box(0.37, 0.06, 0.33, ember); slit.position.y = 0.78; j.weapon.add(slit);
  j.weaponTip = new THREE.Group(); j.weaponTip.position.y = 0.95; j.weapon.add(j.weaponTip);
  j.weaponGlow = ember;
}

function dressVesk(f) {
  const { joints: j, def } = f;
  const steel = mat(MATERIALS.veskSteel);
  const cyan = new THREE.MeshStandardMaterial({ color: 0x0a2028, emissive: new THREE.Color(def.color), emissiveIntensity: 1.8, roughness: 0.3 });
  // High collar + swept-back crest.
  const collar = cyl(0.16, 0.2, 0.16, steel); collar.position.y = 0.26; j.head.add(collar);
  const crest = box(0.05, 0.3, 0.24, cyan); crest.position.set(0, 0.3, -0.05); crest.rotation.x = -0.5; j.head.add(crest);
  // Ribbon sash trailing cyan.
  const sash = box(0.08, 0.5, 0.02, new THREE.MeshStandardMaterial({ color: 0x1E7F92, roughness: 0.9 }));
  sash.position.set(-0.1, 0.1, -0.18); sash.rotation.x = 0.4; j.hips.add(sash);
  // LIGHT RAPIER: hair-thin blade + cup guard + cyan edge.
  const blade = cyl(0.012, 0.02, 1.25, steel); blade.position.y = 0.55; j.weapon.add(blade);
  const edge = box(0.008, 1.25, 0.008, cyan); edge.position.y = 0.55; j.weapon.add(edge);
  const cup = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.08, 10, 1, true), steel);
  cup.position.y = -0.06; cup.rotation.x = Math.PI; j.weapon.add(cup);
  j.weaponTip = new THREE.Group(); j.weaponTip.position.y = 1.2; j.weapon.add(j.weaponTip);
  j.weaponGlow = cyan;
}

function dressOrin(f) {
  const { joints: j, def } = f;
  const robe = mat(MATERIALS.orinRobe);
  const violet = new THREE.MeshStandardMaterial({ color: 0x2a1e40, emissive: new THREE.Color(def.color), emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.92 });
  // Wide monk sleeves.
  for (const side of [1, -1]) {
    const sleeve = cyl(0.11, 0.15, 0.3, robe);
    sleeve.position.set(side * 0.27, 0.38, 0); j.torso.add(sleeve);
  }
  // Flared robe hem.
  const hem = cyl(0.34, 0.24, 0.4, robe); hem.position.y = -0.12; j.hips.add(hem);
  // Headband with violet gem.
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 16), mat(MATERIALS.orinShadow));
  band.rotation.x = Math.PI / 2; band.position.y = 0.2; j.head.add(band);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), violet);
  gem.position.set(0, 0.22, 0.13); j.head.add(gem);
  // THREE PRISM SHARDS orbiting the head — the weapon.
  j.shards = [];
  for (let i = 0; i < 3; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), violet);
    shard.castShadow = true;
    j.head.add(shard);
    j.shards.push(shard);
  }
  j.weaponTip = new THREE.Group(); j.weaponTip.position.set(0, 0.3, 0); j.head.add(j.weaponTip);
  j.weaponGlow = violet;
}

function dressTallow(f) {
  const { joints: j, def } = f;
  const wax = mat(MATERIALS.tallowWax);
  const green = new THREE.MeshStandardMaterial({ color: 0x14200a, emissive: new THREE.Color(def.color), emissiveIntensity: 2.0, roughness: 0.5 });
  // Tall wick-candle hat with lit flame tip.
  const hat = cyl(0.09, 0.13, 0.42, wax); hat.position.y = 0.42; j.head.add(hat);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 8), green);
  flame.position.y = 0.7; j.head.add(flame);
  // Melted-wax shoulder drips.
  for (const side of [1, -1]) {
    const drip = cyl(0.05, 0.08, 0.2, wax);
    drip.position.set(side * 0.28, 0.5, 0); j.torso.add(drip);
  }
  // Lantern buckle belt.
  const belt = box(0.44, 0.1, 0.3, mat(MATERIALS.tallowSoot)); belt.position.y = 0.02; j.hips.add(belt);
  const buckle = box(0.12, 0.12, 0.05, green); buckle.position.set(0, 0.02, 0.16); j.hips.add(buckle);
  // CANDLE WHIP coiled at the hip like a tail + uncoiled length in hand.
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 16), mat(MATERIALS.tallowSoot));
  coil.position.set(-0.2, -0.05, -0.16); coil.rotation.x = 0.4; j.hips.add(coil);
  const whip = new THREE.Group();
  let px = 0, py = 0;
  for (let i = 0; i < 5; i++) {
    const seg = cyl(0.035 - i * 0.004, 0.035 - i * 0.004, 0.22, mat(MATERIALS.tallowSoot));
    seg.position.set(px, py - 0.1, 0); seg.rotation.z = 0.25 * i;
    whip.add(seg); px += 0.05; py -= 0.2;
  }
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), green);
  tip.position.set(px, py, 0); whip.add(tip);
  j.weapon.add(whip);
  j.weaponTip = new THREE.Group(); j.weaponTip.position.set(px, py, 0); j.weapon.add(j.weaponTip);
  j.weaponGlow = green;
}

const BODY_MATS = {
  brasa: 'brasaArmor', vesk: 'veskSteel', orin: 'orinRobe', tallow: 'tallowWax',
};
const DRESSERS = { brasa: dressBrasa, vesk: dressVesk, orin: dressOrin, tallow: dressTallow };

export function buildFighter(id) {
  // Body material per fighter (LOOK-LOCK palette).
  const bodyKey = { brasa: 'brasaArmor', vesk: 'veskSteel', orin: 'orinRobe', tallow: 'tallowWax' }[id];
  MATERIALS[`${id}Body`] = MATERIALS[bodyKey];
  const f = baseHumanoid(id);
  DRESSERS[id](f);
  f.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return f;
}

// ---- Pose: sim state -> joint angles. t is seconds (for idle bob / orbits). ----
export function applyPose(f, sf, move, time) {
  const j = f.joints;
  const s = f.def.height;
  const ph = sf.stateT * 0.12; // walk cycle phase
  // Reset to guard stance.
  j.hips.rotation.set(0, 0, 0);
  j.torso.rotation.set(0.06, 0, 0);
  j.head.rotation.set(0, 0, 0);
  j.shoulderR.rotation.set(-0.5, 0, -0.35);
  j.shoulderL.rotation.set(-0.5, 0, 0.35);
  j.elbowR.rotation.set(-1.15, 0, 0);
  j.elbowL.rotation.set(-1.15, 0, 0);
  j.hipR.rotation.set(0, 0, 0.1);
  j.hipL.rotation.set(0, 0, -0.1);
  j.kneeR.rotation.set(0.15, 0, 0);
  j.kneeL.rotation.set(0.15, 0, 0);
  let hipsY = 0.98 * s;
  let lean = 0;

  const idleBob = Math.sin(time * 2.2) * 0.015;
  if (sf.state === 'idle') {
    j.hips.position.y = hipsY + idleBob;
    j.torso.rotation.x = 0.06 + Math.sin(time * 2.2) * 0.02;
  } else if (sf.state === 'walk') {
    const sw = Math.sin(ph);
    j.hipR.rotation.x = sw * 0.55; j.hipL.rotation.x = -sw * 0.55;
    j.kneeR.rotation.x = Math.max(0, -sw) * 0.7 + 0.1;
    j.kneeL.rotation.x = Math.max(0, sw) * 0.7 + 0.1;
    j.shoulderR.rotation.x = -0.5 - sw * 0.3; j.shoulderL.rotation.x = -0.5 + sw * 0.3;
    j.hips.position.y = hipsY + Math.abs(Math.cos(ph)) * 0.02;
  } else if (sf.state === 'crouch') {
    hipsY -= 0.2 * s;
    j.hips.position.y = hipsY;
    j.hipR.rotation.x = -0.9; j.hipL.rotation.x = -0.9;
    j.kneeR.rotation.x = 1.1; j.kneeL.rotation.x = 1.1;
    j.torso.rotation.x = 0.3;
  } else if (sf.state === 'jump') {
    j.hipR.rotation.x = -0.7; j.hipL.rotation.x = -0.5;
    j.kneeR.rotation.x = 1.3; j.kneeL.rotation.x = 1.1;
    j.shoulderR.rotation.x = -2.4; j.shoulderL.rotation.x = -2.4;
    j.elbowR.rotation.x = -0.4; j.elbowL.rotation.x = -0.4;
  } else if (sf.state === 'dash') {
    lean = 0.35;
    j.hipR.rotation.x = -0.9; j.hipL.rotation.x = 0.4;
    j.kneeR.rotation.x = 1.2; j.kneeL.rotation.x = 0.3;
    j.shoulderR.rotation.x = -1.2; j.shoulderL.rotation.x = -1.2;
  } else if (sf.state === 'attack' && move) {
    const total = move.s + move.a + move.r;
    const u = Math.min(1, sf.moveFrame / total); // 0..1 through the move
    const active = sf.moveFrame >= move.s && sf.moveFrame < move.s + move.a;
    if (move.kind === 'heavy' || move.kind === 'super') {
      // Big overhead: weapon up in windup, crashing down through active.
      const swing = u < move.s / total ? -2.4 + (u / (move.s / total)) * 0.9 : -1.5 + Math.min(1, (u - move.s / total) / 0.25) * 2.6;
      j.shoulderR.rotation.x = swing;
      j.elbowR.rotation.x = -0.3;
      j.torso.rotation.x = active ? 0.35 : 0.05;
      j.hipR.rotation.x = -0.4; j.hipL.rotation.x = 0.3;
      j.kneeR.rotation.x = 0.5; j.kneeL.rotation.x = 0.4;
    } else if (move.kind === 'light' || move.kind === 'special') {
      // Quick jab / thrust: arm extends on active frames.
      const ext = active ? 1 : (u < move.s / total ? u / (move.s / total) * 0.4 : 0.4);
      j.shoulderR.rotation.x = -1.5 + ext * 0.1;
      j.elbowR.rotation.x = -1.15 + ext * 1.0;
      j.torso.rotation.y = active ? -0.25 : 0;
      j.hipR.rotation.x = -0.25; j.hipL.rotation.x = 0.2;
    }
    if (move.air) { j.hipR.rotation.x = -0.7; j.kneeR.rotation.x = 1.3; }
    if (sf.moveKey === 'crouch') {
      hipsY -= 0.15 * s; j.hips.position.y = hipsY;
      j.hipR.rotation.x = -0.9; j.kneeR.rotation.x = 1.1;
      j.shoulderR.rotation.x = -1.9; j.elbowR.rotation.x = -0.2;
    }
    if (move.kind === 'super') j.light.intensity = 6; // weapon glow peaks (was 14: flooded the robe white)
  } else if (sf.state === 'blockstun' || sf.state === 'hitstun') {
    j.torso.rotation.x = -0.28; // recoil
    j.head.rotation.x = -0.2;
    j.shoulderR.rotation.x = -1.9; j.shoulderL.rotation.x = -1.9;
    j.elbowR.rotation.x = -1.6; j.elbowL.rotation.x = -1.6;
    j.hips.position.y = hipsY;
  } else if (sf.state === 'ko') {
    // Fallen: the group rotation is handled by render (lying on the floor,
    // sideways along the fight plane). The contact blob must stay flat on
    // the floor under the body centre — the group rotation would otherwise
    // tip it vertical. Recompute its local pose from the world target.
    const g = f.group;
    g.updateWorldMatrix(true, false);
    const centre = new THREE.Vector3(0, 0.95 * s, 0).applyMatrix4(g.matrixWorld);
    centre.y = 0.02;
    j.blob.position.copy(g.worldToLocal(centre));
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    j.blob.quaternion.copy(g.quaternion.clone().invert().multiply(flat));
    // Elliptical along the body's long (world-x) axis.
    j.blob.scale.set(1.7, 1, 1);
    j.blob.material.opacity = 0.55;
  } else if (sf.state === 'win') {
    j.shoulderR.rotation.x = -2.8; // weapon raised
    j.elbowR.rotation.x = -0.2;
    j.hips.position.y = hipsY + Math.abs(Math.sin(time * 4)) * 0.05;
  }
  if (sf.state !== 'idle' && sf.state !== 'crouch' && sf.moveKey !== 'crouch') j.hips.position.y = hipsY;
  if (sf.guarding && (sf.state === 'idle' || sf.state === 'walk' || sf.state === 'crouch')) {
    // Guard: forearms crossed vertical in front.
    j.shoulderR.rotation.set(-1.5, 0, -0.7);
    j.shoulderL.rotation.set(-1.5, 0, 0.7);
    j.elbowR.rotation.x = -1.9; j.elbowL.rotation.x = -1.9;
  }
  if (sf.armor) {
    // Armor frames flash white (GDD: flashes white, no hitstun).
    j.light.intensity = 8;
  } else if (sf.state !== 'attack' || !move || move.kind !== 'super') {
    j.light.intensity = 2.5;
  }
  // ORIN shards orbit the head.
  if (j.shards) {
    j.shards.forEach((sh, i) => {
      const a = time * 1.6 + (i * Math.PI * 2) / 3;
      sh.position.set(Math.cos(a) * 0.26, 0.3 + Math.sin(time * 2 + i) * 0.05, Math.sin(a) * 0.26);
      sh.rotation.y = time * 2 + i;
    });
  }
  // Contact shadow shrinks/fades with jump height (V-03).
  const hRatio = Math.min(1, sf.y / 220);
  if (sf.state !== 'ko') {
    // Restore the blob's flat floor pose (the KO branch overwrites it).
    j.blob.position.set(0, 0.02, 0);
    j.blob.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    j.blob.scale.setScalar(1 - hRatio * 0.45);
    j.blob.material.opacity = 0.55 - hRatio * 0.25;
  }
}
