// LUMEN CLASH — fighters.js
// Procedural low-poly humanoid builders (Addendum 3: one named builder per
// character, composed from primitives with painted materials — never a generic
// capsule). Silhouette parts per LOOK-LOCK.md.
//
// v2 (2026-11-30): model + pose overhaul.
// MODELS: lathe-profile torsos instead of stacked boxes (playbook §4.2/§4.3 —
// silhouette from a profile, detail in colour), sphere joints at shoulder /
// elbow / hip / knee so limbs stop reading as sticks (playbook §4.1), per-part
// materials (steel != cloth != wax != armour at a glance), TALLOW's whip and
// VESK's sash rebuilt as jointed chains so the pose layer can lag them.
// POSE: KOF grammar (see ANIMATION.md) — every attack is key-pose driven:
// one coiled anticipation key, one EXTREME strike key reached in 2–4 frames
// and HELD, one follow-through key overshooting the strike line, then a slow
// recovery. Few in-betweens, hard snaps; the punch comes from held keys.
import * as THREE from 'three';
import { FIGHTERS, MATERIALS } from './config.js';
import { clothTexture, steelTexture, waxTexture, armourTexture, glowTexture } from './textures.js';

// Painter per material identity (G3 fix): steel != cloth != wax != armour.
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
function ball(r, material) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), material);
  m.castShadow = true;
  return m;
}
function limb(r0, r1, len, material) {
  const g = new THREE.Group();
  const m = cyl(r0, r1, len, material);
  m.position.y = -len / 2;
  g.add(m);
  return g;
}

// Per-part materials: torso / arms / legs / head read as different substances.
const PART_MATS = {
  brasa: { torso: 'brasaArmor', arm: 'brasaArmor', leg: 'brasaArmor', head: 'brasaArmor', pelvis: 'brasaCloth' },
  vesk: { torso: 'veskSteel', arm: 'veskSteel', leg: 'veskSlate', head: 'veskSteel', pelvis: 'veskSlate' },
  orin: { torso: 'orinRobe', arm: 'orinRobe', leg: 'orinShadow', head: 'orinRobe', pelvis: 'orinRobe' },
  tallow: { torso: 'tallowWax', arm: 'tallowWax', leg: 'tallowSoot', head: 'tallowWax', pelvis: 'tallowSoot' },
};
// Lathe radius profiles (bottom -> top, fractions of fighter width) — the
// torso silhouette is a drawn profile, never a box (playbook §4.2).
const TORSO_PROFILE = {
  brasa: [0.34, 0.44, 0.50, 0.52, 0.50, 0.44],   // barrel cuirass
  vesk: [0.24, 0.27, 0.30, 0.30, 0.27, 0.22],    // needle slim
  orin: [0.36, 0.35, 0.34, 0.33, 0.31, 0.27],    // robe column
  tallow: [0.40, 0.46, 0.48, 0.46, 0.42, 0.34],  // squat wax bulk
};

function baseHumanoid(id) {
  const def = FIGHTERS[id];
  const s = def.height;
  const w = def.width;
  const PM = PART_MATS[id];
  const mTorso = mat(MATERIALS[PM.torso]);
  const mArm = mat(MATERIALS[PM.arm]);
  const mLeg = mat(MATERIALS[PM.leg]);
  const mHead = mat(MATERIALS[PM.head]);
  const g = new THREE.Group();
  const j = {};
  const inner = new THREE.Group();
  // FACING LOCK (v2.1): the model is authored facing inner +z — chest ridge,
  // face slit, chest plate and toes on +z; backpack, sash and coil on -z.
  // The root group flips rotation.y by pi for facing -1, so inner +z must
  // map onto the facing direction (+x at facing +1): rotation.y = +pi/2.
  // This was -pi/2, which pointed the chest, the raised weapon arm and
  // every recoil AWAY from the opponent for BOTH facings (defect 4).
  inner.rotation.y = Math.PI / 2;
  g.add(inner);
  // Hips (root of the pose).
  j.hips = new THREE.Group(); j.hips.position.y = 0.98 * s; inner.add(j.hips);
  // Pelvis: rounded cylinder, not a slab.
  const pelvis = cyl(0.21 * w, 0.18 * w, 0.24, mat(MATERIALS[PM.pelvis]), 12);
  pelvis.scale.z = 0.78;
  j.hips.add(pelvis);
  // Torso: lathed profile shell, elliptical cross-section.
  j.torso = new THREE.Group(); j.torso.position.y = 0.12; j.hips.add(j.torso);
  const prof = TORSO_PROFILE[id];
  const pts = prof.map((r, i) => new THREE.Vector2(Math.max(0.02, r * w * 0.62), (i / (prof.length - 1)) * 0.58 * s));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), mTorso);
  torso.scale.z = 0.72;
  torso.castShadow = true; torso.receiveShadow = true;
  j.torso.add(torso);
  j.torsoMesh = torso;
  // Neck + head (ellipsoid, not a cube).
  const neck = cyl(0.055, 0.07, 0.12, mHead); neck.position.y = 0.60 * s; j.torso.add(neck);
  j.head = new THREE.Group(); j.head.position.y = 0.66 * s; j.torso.add(j.head);
  const head = ball(0.135, mHead);
  head.scale.set(1, 1.14, 0.94); head.position.y = 0.13;
  j.head.add(head);
  // Arms: shoulder pivots sit on the lathe's top radius so they never float.
  const shX = prof[prof.length - 1] * w * 0.62 + 0.03;
  function arm(side) {
    const sh = new THREE.Group();
    sh.position.set(side * shX, 0.52 * s, 0);
    j.torso.add(sh);
    const cap = ball(0.095, mArm); sh.add(cap);
    const upper = limb(0.082, 0.068, 0.34 * s, mArm);
    sh.add(upper);
    const el = new THREE.Group(); el.position.y = -0.34 * s; sh.add(el);
    const eb = ball(0.066, mArm); el.add(eb);
    const fore = limb(0.066, 0.052, 0.32 * s, mArm);
    el.add(fore);
    const fist = box(0.115, 0.115, 0.115, mArm);
    fist.position.y = -0.35 * s;
    el.add(fist);
    return { sh, el };
  }
  const armR = arm(1), armL = arm(-1);
  j.shoulderR = armR.sh; j.elbowR = armR.el; j.shoulderL = armL.sh; j.elbowL = armL.el;
  // Legs.
  function leg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.12 * w, -0.08, 0);
    j.hips.add(hip);
    const hb = ball(0.10, mLeg); hip.add(hb);
    const thigh = limb(0.098, 0.08, 0.44 * s, mLeg);
    hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.44 * s; hip.add(knee);
    const kb = ball(0.078, mLeg); knee.add(kb);
    const shin = limb(0.076, 0.056, 0.44 * s, mLeg);
    knee.add(shin);
    const foot = new THREE.Group(); foot.position.y = -0.46 * s; knee.add(foot);
    const fm = box(0.125, 0.07, 0.27, mLeg); fm.position.set(0, -0.015, 0.05); foot.add(fm);
    const toe = box(0.105, 0.05, 0.1, mLeg); toe.position.set(0, -0.025, 0.2); foot.add(toe);
    return { hip, knee, foot };
  }
  const legR = leg(1), legL = leg(-1);
  j.hipR = legR.hip; j.kneeR = legR.knee; j.footR = legR.foot;
  j.hipL = legL.hip; j.kneeL = legL.knee; j.footL = legL.foot;
  // Weapon mount on the right hand.
  j.weapon = new THREE.Group();
  j.weapon.position.set(0, -0.37 * s, 0.02);
  j.elbowR.add(j.weapon);
  // Contact shadow blob (G3-tuned).
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.55 * w, 24),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02;
  g.add(blob);
  j.blob = blob;
  // Fighter-colour point light (weapon glow / rim source), tamed to 2.5.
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
  const cloth = mat(MATERIALS.brasaCloth);
  const ember = new THREE.MeshStandardMaterial({ color: 0x1a1210, emissive: new THREE.Color(def.color), emissiveIntensity: 2.2, roughness: 0.6 });
  // Twin ember-rimmed shoulder bells (bigger: the silhouette anchor).
  for (const side of [1, -1]) {
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), armor);
    bell.position.set(side * 0.31, 0.55, 0); bell.castShadow = true;
    j.torso.add(bell);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.02, 6, 16), ember);
    rim.rotation.x = Math.PI / 2; rim.position.set(side * 0.31, 0.55, 0);
    j.torso.add(rim);
  }
  // Cuirass ridge plate down the chest.
  const ridge = box(0.09, 0.42, 0.05, armor); ridge.position.set(0, 0.3, 0.21); j.torso.add(ridge);
  // Tassets (armour skirt) at the hips.
  for (const side of [1, -1]) {
    const tas = box(0.17, 0.2, 0.05, cloth);
    tas.position.set(side * 0.14, -0.06, 0.14); tas.rotation.x = 0.25; tas.rotation.z = side * 0.12;
    j.hips.add(tas);
  }
  // Horned helm + face slit.
  for (const side of [1, -1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 6), armor);
    horn.position.set(side * 0.15, 0.3, 0); horn.rotation.z = side * -0.7; horn.castShadow = true;
    j.head.add(horn);
  }
  const slit = box(0.16, 0.035, 0.02, ember); slit.position.set(0, 0.14, 0.125); j.head.add(slit);
  // Brazier backpack: furnace cage with live ember glow.
  const cage = box(0.3, 0.34, 0.14, armor); cage.position.set(0, 0.35, -0.22); j.torso.add(cage);
  const coal = box(0.22, 0.1, 0.05, ember); coal.position.set(0, 0.42, -0.28); j.torso.add(coal);
  // KILN MAUL: cast-iron head + ember slit + long haft.
  // WEAPON MOUNT (v2.1): the contents are built along +Y (up from the fist),
  // but the pose keys swing the ARM as the striking line — at every strike
  // key the forearm points at the opponent while weapon +Y resolves
  // backwards through the body, so the maul head sat up-back while the arm
  // chopped down-forward. The flip subgroup rides the head on the arm's
  // continuation (-Y) instead. (TALLOW's whip was already built along -Y.)
  const wflip = new THREE.Group(); wflip.rotation.x = Math.PI; j.weapon.add(wflip);
  const haft = cyl(0.045, 0.05, 1.25, cloth); haft.position.y = 0.18; wflip.add(haft);
  const headBox = box(0.44, 0.34, 0.34, armor); headBox.position.y = 0.85; wflip.add(headBox);
  const bevel = box(0.38, 0.28, 0.38, armor); bevel.position.y = 0.85; bevel.rotation.y = Math.PI / 4; wflip.add(bevel);
  const mslit = box(0.45, 0.06, 0.35, ember); mslit.position.y = 0.85; wflip.add(mslit);
  j.weaponTip = new THREE.Group(); j.weaponTip.position.y = 1.05; wflip.add(j.weaponTip);
  j.weaponGlow = ember;
}

function dressVesk(f) {
  const { joints: j, def } = f;
  const steel = mat(MATERIALS.veskSteel);
  const cyan = new THREE.MeshStandardMaterial({ color: 0x0a2028, emissive: new THREE.Color(def.color), emissiveIntensity: 1.8, roughness: 0.3 });
  // High collar + swept-back crest.
  const collar = cyl(0.15, 0.19, 0.17, steel); collar.position.y = 0.25; j.head.add(collar);
  const crest = box(0.04, 0.26, 0.15, cyan); crest.position.set(0, 0.28, -0.09); crest.rotation.x = -0.95; j.head.add(crest);
  // Slim chest plate (front of the lathe).
  const plate = box(0.2, 0.34, 0.04, steel); plate.position.set(0, 0.32, 0.115); plate.rotation.x = 0.06; j.torso.add(plate);
  // Ribbon sash: 3 chained segments hanging off the back hip (pose layer waves them).
  j.sashSegs = [];
  let parent = j.hips;
  let py = 0.02;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(-0.1, py, -0.17);
    const m = box(0.09, 0.19, 0.02, new THREE.MeshStandardMaterial({ color: 0x1E7F92, roughness: 0.9 }));
    m.position.y = -0.09; m.castShadow = true;
    seg.add(m);
    parent.add(seg);
    j.sashSegs.push(seg);
    parent = seg; py = -0.18;
  }
  // LIGHT RAPIER: hair-thin blade + cup guard + cyan edge (longer: one line).
  // Same v2.1 mount fix as BRASA's maul: blade + tip ride the arm's
  // continuation (-Y) via the flip subgroup, so a thrust's point actually
  // travels the forearm's line at the opponent. The cup guard sits at the
  // fist itself and stays unflipped.
  const wflip = new THREE.Group(); wflip.rotation.x = Math.PI; j.weapon.add(wflip);
  const blade = cyl(0.016, 0.027, 1.4, steel); blade.position.y = 0.62; wflip.add(blade);
  const edge = box(0.013, 1.4, 0.013, cyan); edge.position.y = 0.62; wflip.add(edge);
  const cup = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.08, 10, 1, true), steel);
  cup.position.y = -0.06; cup.rotation.x = Math.PI; j.weapon.add(cup);
  j.weaponTip = new THREE.Group(); j.weaponTip.position.y = 1.35; wflip.add(j.weaponTip);
  j.weaponGlow = cyan;
}

function dressOrin(f) {
  const { joints: j, def } = f;
  const robe = mat(MATERIALS.orinRobe);
  const gold = mat({ base: '#C9A227', shade: '#8A6E1A', light: '#E8CC6B', rough: 0.4, metal: 0.9 });
  const violet = new THREE.MeshStandardMaterial({ color: 0x2a1e40, emissive: new THREE.Color(def.color), emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.92 });
  const core = new THREE.MeshStandardMaterial({ color: 0x191024, emissive: new THREE.Color(def.core), emissiveIntensity: 2.4, roughness: 0.2 });
  // Wide monk sleeves.
  for (const side of [1, -1]) {
    const sleeve = cyl(0.11, 0.145, 0.26, robe);
    sleeve.position.set(side * 0.26, 0.38, 0); j.torso.add(sleeve);
  }
  // Gold waist sash.
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.028, 6, 18), gold);
  sash.rotation.x = Math.PI / 2; sash.scale.set(1, 0.75, 1); sash.position.y = 0.1; j.torso.add(sash);
  // Modest robe hem over the pelvis (v2 fix: the first cut flared to the
  // knees and read as a lampshade skirt in the staged super frame).
  const hem = cyl(0.26, 0.20, 0.24, robe); hem.position.y = -0.04; j.hips.add(hem);
  // Headband with violet gem.
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.025, 6, 16), mat(MATERIALS.orinShadow));
  band.rotation.x = Math.PI / 2; band.position.y = 0.2; j.head.add(band);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), violet);
  gem.position.set(0, 0.22, 0.13); j.head.add(gem);
  // THREE PRISM SHARDS orbiting the head — the weapon (bigger + bright cores).
  j.shards = [];
  for (let i = 0; i < 3; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.145), violet);
    shard.castShadow = true;
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), core);
    shard.add(c);
    j.head.add(shard);
    j.shards.push(shard);
  }
  j.weaponTip = new THREE.Group(); j.weaponTip.position.set(0, 0.3, 0); j.head.add(j.weaponTip);
  j.weaponGlow = violet;
}

function dressTallow(f) {
  const { joints: j, def } = f;
  const wax = mat(MATERIALS.tallowWax);
  const soot = mat(MATERIALS.tallowSoot);
  const green = new THREE.MeshStandardMaterial({ color: 0x14200a, emissive: new THREE.Color(def.color), emissiveIntensity: 2.6, roughness: 0.5 });
  // Wick-candle hat with lit flame tip (flame ref: pose layer sways it late).
  // v2 fix: first cut stood 0.44 tall and read as a dunce cone; shorter now,
  // with a bigger flame so the "lit wick" reads at distance.
  const hat = cyl(0.085, 0.125, 0.32, wax); hat.position.y = 0.37; j.head.add(hat);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.21, 8), green);
  flame.position.y = 0.60; j.head.add(flame);
  j.flame = flame;
  // Melted-wax shoulder drips (3 per side) + one belly drip.
  for (const side of [1, -1]) {
    for (let i = 0; i < 3; i++) {
      const drip = cyl(0.035, 0.055, 0.14 + i * 0.05, wax);
      drip.position.set(side * (0.24 + i * 0.045), 0.48 - i * 0.02, 0.03 * (i - 1)); j.torso.add(drip);
    }
  }
  const belly = cyl(0.05, 0.075, 0.22, wax); belly.position.set(0.08, 0.12, 0.2); j.torso.add(belly);
  // Lantern buckle belt.
  const belt = box(0.46, 0.1, 0.3, soot); belt.position.y = 0.02; j.hips.add(belt);
  const buckle = box(0.12, 0.12, 0.05, green); buckle.position.set(0, 0.02, 0.16); j.hips.add(buckle);
  // Candle coil at the hip like a tail (identity piece, stays).
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 8, 16), soot);
  coil.position.set(-0.2, -0.05, -0.16); coil.rotation.x = 0.4; j.hips.add(coil);
  // CANDLE WHIP as a jointed chain of 6 segments from the hand — the pose
  // layer coils / extends / lags it. Local -Y is along each segment.
  j.whipSegs = [];
  let parent = j.weapon;
  let py = -0.04;
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, py, 0);
    const r = 0.034 - i * 0.0035;
    const m = cyl(r, r * 0.9, 0.19, i % 2 ? wax : soot, 8); // candle-striped, not a black rope
    m.position.y = -0.095;
    seg.add(m);
    parent.add(seg);
    j.whipSegs.push(seg);
    parent = seg; py = -0.19;
  }
  const tipG = new THREE.Group(); tipG.position.set(0, -0.2, 0); parent.add(tipG);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), green);
  tipG.add(tip);
  j.weaponTip = tipG;
  j.weaponGlow = green;
}

const DRESSERS = { brasa: dressBrasa, vesk: dressVesk, orin: dressOrin, tallow: dressTallow };

export function buildFighter(id) {
  const f = baseHumanoid(id);
  DRESSERS[id](f);
  f.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return f;
}

// ================= POSE ENGINE (v2) =================
// A pose is a flat dict of joint targets. Every sampler starts from the
// fighter's GUARD stance and overrides — identity lives in the stance.
const KEYS = ['hipsY', 'hipsRX', 'hipsRZ', 'torRX', 'torRY', 'torRZ', 'headRX', 'headRY', 'headRZ',
  'shRX', 'shRY', 'shRZ', 'elRX', 'shLX', 'shLY', 'shLZ', 'elLX',
  'hipRX', 'hipRZ', 'kneeRX', 'footRX', 'hipLX', 'hipLZ', 'kneeLX', 'footLX',
  'wpnRX', 'wpnRZ', 'squashY', 'squashXZ'];
const ZERO = {};
for (const k of KEYS) ZERO[k] = (k === 'squashY' || k === 'squashXZ') ? 1 : 0;
const P = (over) => ({ ...ZERO, ...over });
const over = (base, dict) => ({ ...base, ...dict });
function mixPose(a, b, t) {
  const o = {};
  for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * t;
  return o;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInQuad = (t) => t * t;
const easeInOut = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

// Signature stances (KOF rule 5: the stance IS the character).
const GUARDS = {
  brasa: P({ hipsY: -0.04, torRX: 0.16, torRY: 0.10, headRX: 0.10, shRX: -0.55, shRZ: -0.30, elRX: -1.25, shLX: -0.45, shLZ: 0.42, elLX: -1.35, hipRX: -0.12, hipRZ: 0.24, kneeRX: 0.28, hipLX: 0.06, hipLZ: -0.24, kneeLX: 0.22, wpnRX: 0.45 }),
  vesk: P({ hipsY: -0.02, torRX: 0.02, torRY: -0.38, headRY: 0.30, shRX: -1.25, shRZ: -0.12, elRX: -0.30, shLX: 0.55, shLZ: 0.30, elLX: -0.50, hipRX: -0.35, hipRZ: 0.10, kneeRX: 0.45, hipLX: 0.28, hipLZ: -0.10, kneeLX: 0.08, footLX: -0.5 }),
  orin: P({ hipsY: 0.0, torRX: 0.03, headRX: 0.02, shRX: -0.35, shRZ: -0.55, elRX: -1.90, shLX: -0.35, shLZ: 0.55, elLX: -1.90, hipRX: -0.05, hipRZ: 0.12, kneeRX: 0.12, hipLX: 0.05, hipLZ: -0.12, kneeLX: 0.12 }),
  tallow: P({ hipsY: -0.17, torRX: 0.22, torRY: 0.08, headRX: -0.05, shRX: -0.70, shRZ: -0.35, elRX: -1.10, shLX: -0.60, shLZ: 0.50, elLX: -1.20, hipRX: -0.30, hipRZ: 0.30, kneeRX: 0.50, hipLX: 0.15, hipLZ: -0.30, kneeLX: 0.45, wpnRX: 0.3 }),
};

// Attack key-pose families: {anti, strike, follow} as overrides over guard.
// KOF rule 1: body wound OPPOSITE the strike in anti; strike at maximum
// extension/twist; follow overshoots the strike line.
const FAMILIES = {
  thrust: (G) => ({
    anti: over(G, { shRX: -0.95, elRX: -1.0, torRY: G.torRY + 0.28, torRX: 0.02, hipRX: -0.2, kneeRX: 0.3 }),
    strike: over(G, { shRX: -1.58, elRX: -0.04, torRY: G.torRY - 0.34, torRX: 0.20, hipsY: G.hipsY - 0.03, hipRX: -0.5, kneeRX: 0.55, hipLX: 0.34, kneeLX: 0.06, wpnRX: -0.1 }),
    follow: over(G, { shRX: -1.70, elRX: -0.02, torRY: G.torRY - 0.40, torRX: 0.26, hipsY: G.hipsY - 0.035 }),
  }),
  jab: (G) => ({
    anti: over(G, { shLX: -1.0, elLX: -0.95, torRY: G.torRY - 0.22, shRX: -0.5, elRX: -1.3 }),
    strike: over(G, { shLX: -1.6, elLX: -0.05, torRY: G.torRY + 0.30, torRX: 0.16, hipRX: -0.4, kneeRX: 0.5 }),
    follow: over(G, { shLX: -1.72, elLX: -0.02, torRY: G.torRY + 0.36, torRX: 0.20 }),
  }),
  overhead: (G) => ({
    anti: over(G, { shRX: -2.65, elRX: -0.55, torRX: -0.20, headRX: -0.12, hipsY: G.hipsY + 0.03, hipRX: -0.15, kneeRX: 0.2, wpnRX: -0.3 }),
    strike: over(G, { shRX: -0.62, elRX: -0.08, torRX: 0.44, headRX: 0.14, hipsY: G.hipsY - 0.11, hipRX: -0.55, kneeRX: 0.62, hipLX: 0.3, kneeLX: 0.35, wpnRX: 0.35 }),
    follow: over(G, { shRX: -0.38, elRX: -0.15, torRX: 0.52, hipsY: G.hipsY - 0.14, hipRX: -0.6, kneeRX: 0.7 }),
  }),
  slash: (G) => ({
    anti: over(G, { torRY: G.torRY + 0.52, shRX: -1.05, shRZ: -1.0, elRX: -0.45, torRX: 0.05, headRY: -0.2 }),
    strike: over(G, { torRY: G.torRY - 0.55, shRX: -1.35, shRZ: 0.45, elRX: -0.12, torRX: 0.14, hipsY: G.hipsY - 0.02, hipRX: -0.35, kneeRX: 0.45 }),
    follow: over(G, { torRY: G.torRY - 0.72, shRX: -1.25, shRZ: 0.85, elRX: -0.2, torRX: 0.18 }),
  }),
  sweep: (G) => ({
    anti: over(G, { hipsY: -0.30, torRX: 0.32, shRX: -0.8, elRX: -0.8, hipRX: -0.5, kneeRX: 0.9, hipLX: -0.4, kneeLX: 0.9 }),
    strike: over(G, { hipsY: -0.36, torRX: 0.38, torRY: G.torRY - 0.3, shRX: -1.35, elRX: -0.15, hipRX: -1.25, kneeRX: 0.08, hipLX: -0.7, kneeLX: 1.15, wpnRX: 0.2 }),
    follow: over(G, { hipsY: -0.33, torRX: 0.34, shRX: -1.2, elRX: -0.3, hipRX: -1.1, kneeRX: 0.15, hipLX: -0.65, kneeLX: 1.1 }),
  }),
  charge: (G) => ({
    anti: over(G, { hipsY: -0.13, torRX: 0.34, shRX: -0.75, elRX: -2.0, shLX: -0.7, elLX: -2.0, headRX: 0.18, hipRX: -0.45, kneeRX: 0.6, hipLX: 0.2, kneeLX: 0.4 }),
    strike: over(G, { hipsY: -0.07, torRX: 0.48, shRX: -0.95, elRX: -1.85, shLX: -0.85, elLX: -1.9, hipRX: -0.7, kneeRX: 0.5, hipLX: 0.55, kneeLX: 0.15 }),
    follow: over(G, { hipsY: -0.05, torRX: 0.30, shRX: -0.6, elRX: -1.2, shLX: -0.5, elLX: -1.2, hipRX: -0.4, kneeRX: 0.4 }),
  }),
  cast: (G) => ({
    anti: over(G, { shRX: -1.15, elRX: -1.15, shLX: -1.15, elLX: -1.15, torRX: -0.06, headRX: -0.06, hipsY: G.hipsY + 0.01 }),
    strike: over(G, { shRX: -1.52, elRX: -0.25, shLX: -1.52, elLX: -0.25, torRX: 0.22, torRY: G.torRY - 0.1, hipRX: -0.3, kneeRX: 0.4, hipsY: G.hipsY - 0.02 }),
    follow: over(G, { shRX: -1.35, elRX: -0.5, shLX: -1.35, elLX: -0.5, torRX: 0.16 }),
  }),
  lunge: (G) => ({
    anti: over(G, { shRX: -0.85, elRX: -1.05, torRY: G.torRY + 0.3, hipsY: -0.05, hipRX: -0.3, kneeRX: 0.5, hipLX: 0.15 }),
    strike: over(G, { shRX: -1.6, elRX: -0.02, torRY: G.torRY - 0.38, torRX: 0.26, hipsY: -0.10, hipRX: -0.8, kneeRX: 0.75, hipLX: 0.6, kneeLX: 0.03, footLX: -0.6, wpnRX: -0.08 }),
    follow: over(G, { shRX: -1.68, elRX: -0.02, torRY: G.torRY - 0.44, torRX: 0.30, hipsY: -0.10, hipRX: -0.85, kneeRX: 0.8, hipLX: 0.62, kneeLX: 0.03 }),
  }),
  grabcast: (G) => ({
    anti: over(G, { shRX: -2.15, elRX: -0.5, torRY: G.torRY + 0.3, torRX: -0.08, hipsY: G.hipsY + 0.01 }),
    strike: over(G, { shRX: -1.15, elRX: -0.12, torRX: 0.30, torRY: G.torRY - 0.25, hipsY: G.hipsY - 0.05, hipRX: -0.45, kneeRX: 0.55 }),
    follow: over(G, { shRX: -0.55, elRX: -1.5, torRX: -0.14, torRY: G.torRY + 0.1, hipsY: G.hipsY - 0.02, hipLX: 0.3, kneeLX: 0.3 }),
  }),
  whip: (G) => ({
    anti: over(G, { shRX: -2.0, elRX: -0.6, torRX: -0.05, torRY: G.torRY + 0.2 }),
    strike: over(G, { shRX: -0.95, elRX: -0.08, torRX: 0.28, torRY: G.torRY - 0.3, hipsY: G.hipsY - 0.03 }),
    follow: over(G, { shRX: -0.8, elRX: -0.3, torRX: 0.20, torRY: G.torRY - 0.2 }),
  }),
  shardTap: (G) => ({
    anti: over(G, { shRX: -1.0, elRX: -1.2, torRY: G.torRY + 0.15 }),
    strike: over(G, { shRX: -1.45, elRX: -0.35, torRX: 0.14, torRY: G.torRY - 0.18, hipRX: -0.25, kneeRX: 0.35 }),
    follow: over(G, { shRX: -1.3, elRX: -0.6, torRX: 0.08 }),
  }),
  cage: (G) => ({
    anti: over(G, { shRX: -1.9, shRZ: -0.8, elRX: -0.7, shLX: -1.9, shLZ: 0.8, elLX: -0.7, torRX: -0.10, headRX: -0.15, hipsY: G.hipsY + 0.02 }),
    strike: over(G, { shRX: -2.35, shRZ: -1.05, elRX: -0.35, shLX: -2.35, shLZ: 1.05, elLX: -0.35, torRX: -0.04, headRX: -0.10, hipsY: G.hipsY + 0.01 }),
    follow: over(G, { shRX: -2.1, shRZ: -0.9, elRX: -0.5, shLX: -2.1, shLZ: 0.9, elLX: -0.5, torRX: 0.02 }),
  }),
};
// Scale a key pose's departure from guard by m (per-move magnitude).
function magPose(G, pose, m, keys) {
  if (m === 1) return pose;
  const o = { ...pose };
  for (const k of keys) o[k] = G[k] + (pose[k] - G[k]) * m;
  return o;
}
const MAG_KEYS = ['shRX', 'elRX', 'shLX', 'elLX', 'torRX', 'torRY', 'hipsY', 'hipRX', 'kneeRX', 'hipLX', 'kneeLX', 'wpnRX'];
const MOVE_FAMILY = {
  brasa: { light: ['jab', 1.0], heavy: ['overhead', 1.15], crouch: ['sweep', 1.0], air: ['overhead', 1.0], special: ['charge', 1.0], super: ['overhead', 1.4] },
  vesk: { light: ['thrust', 0.9], heavy: ['slash', 1.0], crouch: ['sweep', 0.9], air: ['thrust', 1.1], special: ['lunge', 1.0], super: ['slash', 1.1] },
  orin: { light: ['shardTap', 1.0], heavy: ['cast', 0.9], crouch: ['sweep', 0.85], air: ['cast', 1.0], special: ['cast', 1.0], super: ['cage', 1.0] },
  tallow: { light: ['whip', 1.0], heavy: ['slash', 1.05], crouch: ['sweep', 0.9], air: ['overhead', 0.9], special: ['grabcast', 1.0], super: ['grabcast', 1.25] },
};
// Per-move strike overrides on top of the family keys.
const MOVE_OVER = {
  vesk: { crouch: { strike: { shRX: -1.5, elRX: -0.1, wpnRX: 0.1 } } },
  orin: { crouch: { strike: { shRX: -1.4, elRX: -0.3 } } },
  tallow: { crouch: { strike: { shRX: -1.1, elRX: -0.2 } } },
};
const AIR_LEGS = { hipRX: -0.85, kneeRX: 0.5, hipLX: 0.25, kneeLX: 0.55, footRX: 0.4, footLX: 0.2 };

// KOF timing (rule 2): windup holds near stance then snaps into the coil;
// strike travel 2–4 frames into a HELD peak key; follow-through overshoots;
// recovery is slower than the strike.
function sampleAttack(id, moveKey, move, mf, G) {
  const [fam, m] = MOVE_FAMILY[id][moveKey] || ['thrust', 1];
  let keys = FAMILIES[fam](G);
  if (m !== 1) keys = { anti: magPose(G, keys.anti, m, MAG_KEYS), strike: magPose(G, keys.strike, m, MAG_KEYS), follow: magPose(G, keys.follow, m, MAG_KEYS) };
  const ov = (MOVE_OVER[id] || {})[moveKey];
  if (ov) keys = { anti: over(keys.anti, ov.anti || {}), strike: over(keys.strike, ov.strike || {}), follow: over(keys.follow, ov.follow || {}) };
  const { s, a, r } = move;
  let pose;
  if (mf < s) {
    const t = s <= 1 ? 1 : mf / s;
    const HOLD = 0.45;
    if (t < HOLD) pose = mixPose(G, keys.anti, easeOutCubic(t / HOLD) * 0.35);
    else pose = mixPose(mixPose(G, keys.anti, 0.35), keys.anti, easeInQuad((t - HOLD) / (1 - HOLD)));
  } else if (mf < s + Math.max(a, 1)) {
    const st = Math.max(1, Math.min(3, a)); // strike travel frames (2–4 at 60fps, capped by active)
    const k = mf - s;
    pose = k < st ? mixPose(keys.anti, keys.strike, easeOutCubic((k + 1) / st)) : keys.strike;
    // THOUSAND CUTS: alternate slash keys every 2 active frames.
    if (id === 'vesk' && moveKey === 'super' && Math.floor((mf - s) / 2) % 2 === 1) {
      pose = over(pose, { torRY: G.torRY + 0.5, shRX: -1.2, shRZ: -0.7, shLX: -1.35, shLZ: 0.5, elLX: -0.15 });
    }
  } else {
    const rf = mf - s - a;
    const ft = Math.min(4, Math.max(2, Math.floor(r * 0.3)));
    if (rf < ft) pose = mixPose(keys.strike, keys.follow, easeOutCubic((rf + 1) / ft));
    else pose = mixPose(keys.follow, G, easeInOut((rf - ft) / Math.max(1, r - ft)));
  }
  if (move.air) pose = over(pose, AIR_LEGS);
  return pose;
}

// ---- State samplers (non-attack) ----
const SPRAWL = { shRX: -0.4, shRZ: -1.25, elRX: -0.25, shLX: -0.4, shLZ: 1.25, elLX: -0.25, hipRX: -0.25, hipRZ: 0.42, kneeRX: 0.18, hipLX: 0.3, hipLZ: -0.42, kneeLX: 0.25, headRX: 0.3, torRX: 0.1 };
const PUSHUP = { hipsY: -0.30, torRX: 0.5, headRX: -0.2, shRX: -0.9, elRX: -0.35, shLX: -0.9, elLX: -0.35, hipRX: -0.75, kneeRX: 1.05, hipLX: -0.65, kneeLX: 1.0 };

function sampleIdle(id, G, time) {
  const p = { ...G };
  if (id === 'brasa') {
    const b = Math.sin(time * 1.4);
    p.squashY = 1 + 0.018 * b; p.squashXZ = 1 - 0.008 * b;
    p.hipsY = G.hipsY + 0.008 * b;
    p.hipsRZ = Math.sin(time * 0.45) * 0.045;
    p.shRZ = G.shRZ + Math.sin(time * 0.7) * 0.05;
    p.wpnRZ = Math.sin(time * 1.4) * 0.045;
    p.headRY = Math.sin(time * 0.3) * 0.06;
  } else if (id === 'vesk') {
    const dip = Math.max(0, Math.sin(time * 3.2));
    p.hipsY = G.hipsY - 0.02 * dip + 0.006 * Math.sin(time * 6.4);
    p.kneeRX = G.kneeRX + 0.1 * dip; p.kneeLX = G.kneeLX + 0.05 * dip;
    p.wpnRX = G.wpnRX + Math.sin(time * 1.8) * 0.06;
    p.wpnRZ = Math.cos(time * 1.8) * 0.06;
    p.headRY = G.headRY + Math.sin(time * 0.6) * 0.05;
  } else if (id === 'orin') {
    const b = Math.sin(time * 0.8);
    p.squashY = 1 + 0.007 * b;
    p.hipsY = G.hipsY + 0.004 * b;
    p.headRX = G.headRX + Math.sin(time * 0.5) * 0.03;
    p.torRY = Math.sin(time * 0.22) * 0.02;
  } else { // tallow: tricksy bounce, flame sways LATE (solver below)
    const bn = Math.abs(Math.sin(time * 4.4));
    p.hipsY = G.hipsY + bn * 0.022;
    p.squashY = 1 - 0.03 * Math.abs(Math.sin(time * 4.4 + 0.5));
    p.squashXZ = 1 + 0.015 * Math.abs(Math.sin(time * 4.4 + 0.5));
    p.hipsRZ = Math.sin(time * 2.2) * 0.05;
    p.headRZ = Math.sin(time * 2.2 - 0.5) * 0.06;
  }
  return p;
}

const WALK_RATE = { brasa: 0.145, vesk: 0.185, orin: 0.13, tallow: 0.165 };
const WALK_SWING = { brasa: 1.0, vesk: 0.25, orin: 0.4, tallow: 0.8 };
function sampleWalk(id, G, sf, fx) {
  const ph = sf.stateT * WALK_RATE[id];
  const sw = Math.sin(ph);
  const dir = fx.walkDir ?? 1;
  const amp = dir < 0 ? 0.8 : 1;
  const p = over(G, {
    hipRX: sw * 0.52 * amp, hipLX: -sw * 0.52 * amp,
    kneeRX: Math.max(0, -sw) * 0.75 + 0.06, kneeLX: Math.max(0, sw) * 0.75 + 0.06,
    hipsY: G.hipsY - Math.abs(Math.cos(ph)) * (id === 'brasa' ? 0.04 : 0.028),
    hipsRZ: sw * 0.045, torRZ: -sw * 0.03,
    shRX: G.shRX - sw * 0.22 * WALK_SWING[id], shLX: G.shLX + sw * 0.28,
    footRX: sw * 0.3, footLX: -sw * 0.3,
  });
  if (dir < 0) { p.torRX = G.torRX - 0.06; p.elRX = G.elRX - 0.25; p.elLX = G.elLX - 0.25; }
  if (id === 'vesk') { p.footRX -= 0.35; p.footLX -= 0.35; p.hipsY += 0.015 + Math.abs(Math.sin(ph)) * 0.012; }
  if (id === 'tallow') { p.squashY = 1 - 0.02 * Math.abs(Math.sin(ph)); }
  return p;
}

function sampleJump(G, sf) {
  const vy = sf.vy ?? 0;
  const rise = over(G, { hipRX: 0.35, kneeRX: 0.9, hipLX: 0.5, kneeLX: 1.05, shRX: -1.9, shLX: -1.7, elRX: -0.5, elLX: -0.5, torRX: -0.04, footRX: 0.5, footLX: 0.5 });
  const apex = over(G, { hipRX: -0.25, kneeRX: 0.35, hipLX: 0.15, kneeLX: 0.5, shRX: -1.2, shLX: -1.0, torRX: 0.04 });
  const fall = over(G, { hipRX: -0.5, kneeRX: 0.22, hipLX: 0.05, kneeLX: 0.35, shRX: -1.35, elRX: -0.6, torRX: 0.14, footRX: 0.25 });
  const wR = clamp01((vy - 40) / 200), wF = clamp01((-vy - 40) / 200);
  let p = apex;
  if (wR > 0) p = mixPose(p, rise, wR);
  if (wF > 0) p = mixPose(p, fall, wF);
  return p;
}

function sampleDash(G, sf) {
  const fwd = (sf.dashDir ?? sf.facing) === sf.facing;
  const t = sf.stateT;
  if (fwd) {
    const c = Math.cos(t * 0.75), s2 = Math.sin(t * 0.75);
    return over(G, {
      torRX: 0.44, headRX: -0.1, shRX: 0.5, elRX: -0.35, shLX: 0.62, elLX: -0.3, hipsY: G.hipsY - 0.05,
      hipRX: -0.85 * s2, hipLX: 0.85 * s2, kneeRX: 0.6 + 0.5 * c, kneeLX: 0.6 - 0.5 * c, footRX: 0.3, footLX: 0.3,
    });
  }
  // Back-step retreat: guard high, one leg steps back, body leans away.
  return over(G, {
    torRX: -0.16, shRX: -1.35, elRX: -1.55, shLX: -1.3, elLX: -1.55, headRX: 0.05, hipsY: G.hipsY - 0.03,
    hipRX: t < 7 ? -0.55 : -0.2, kneeRX: 0.5, hipLX: t < 7 ? 0.3 : -0.45, kneeLX: 0.3,
  });
}

function sampleThrow(G, sf, fx) {
  const t = sf.stateT;
  const REACH = over(G, { shRX: -1.45, elRX: -0.35, shLX: -1.45, elLX: -0.35, torRX: 0.22, hipsY: G.hipsY - 0.04, hipRX: -0.3, kneeRX: 0.4 });
  const SLAM = over(G, { shRX: -0.45, elRX: -1.25, shLX: -0.5, elLX: -1.3, torRX: 0.52, headRX: 0.15, hipsY: G.hipsY - 0.10, hipRX: -0.5, kneeRX: 0.6 });
  if (t < 5) return mixPose(G, REACH, easeOutCubic(t / 5));
  if (fx.throwWhiff) return mixPose(REACH, G, easeInOut(clamp01((t - 5) / 20)));
  if (t < 15) return t < 8 ? mixPose(REACH, SLAM, easeOutCubic((t - 5) / 3)) : SLAM;
  return mixPose(SLAM, G, easeInOut(clamp01((t - 15) / 18)));
}

const RECOIL = { torRX: -0.40, headRX: -0.45, headRZ: 0.12, shRX: -1.1, shRZ: -0.75, elRX: -0.6, shLX: -1.0, shLZ: 0.75, elLX: -0.6, hipsY: -0.04, hipRX: 0.18, kneeRX: 0.38, hipLX: -0.12, kneeLX: 0.3 };
const FOLD = { torRX: 0.58, headRX: 0.42, hipsY: -0.20, shRX: -0.7, elRX: -1.3, shLX: -0.7, elLX: -1.3, kneeRX: 0.7, kneeLX: 0.7, hipRX: -0.4, hipLX: -0.3 };
function sampleHitstun(G, sf, fx) {
  const stun = sf.stunLeft || 12;
  const amp = fx.recoilAmp ?? Math.min(1.15, 0.45 + stun / 30);
  const t = sf.stateT;
  const env = t < 2 ? (t + 1) / 2 : Math.max(0.22 * (1 - t / Math.max(1, stun)), Math.pow(0.86, t - 1));
  const w = clamp01(env * amp);
  let p = mixPose(G, over(G, fx.fold ? FOLD : RECOIL), w);
  p.headRZ = (p.headRZ || 0) + Math.sin(t * 1.1) * 0.07 * w;
  p.hipsRZ = (p.hipsRZ || 0) + Math.sin(t * 0.9) * 0.05 * w;
  if (sf.y > 0) p = mixPose(p, over(G, SPRAWL), 0.45 * w); // airborne flail
  return p;
}
function sampleBlockstun(G, sf) {
  const stun = sf.stunLeft || 8;
  const t = sf.stateT;
  const env = t < 2 ? (t + 1) / 2 : Math.max(0.2 * (1 - t / Math.max(1, stun)), Math.pow(0.88, t - 1));
  return over(G, {
    torRX: G.torRX - 0.13 * env, headRX: G.headRX - 0.08 * env, hipsY: G.hipsY - 0.02 * env,
    shRX: -1.5, shRZ: -0.7, elRX: -1.9, shLX: -1.5, shLZ: 0.7, elLX: -1.9,
  });
}

const EMPTY_FX = {};
const GLOW_BASE = { brasa: 2.2, vesk: 1.8, orin: 1.6, tallow: 2.0 };

// ---- Pose: sim state -> joint angles. fx carries render-side reaction data. ----
export function applyPose(f, sf, move, time, fx = EMPTY_FX) {
  const j = f.joints;
  const id = f.def.id;
  const s = f.def.height;
  const G = GUARDS[id];
  let pose;
  let shardMode = 'orbit';
  if (sf.state === 'idle') pose = sampleIdle(id, G, time);
  else if (sf.state === 'walk') pose = sampleWalk(id, G, sf, fx);
  else if (sf.state === 'crouch') pose = over(sampleIdle(id, G, time), { hipsY: -0.24, torRX: 0.30, hipRX: -0.95, kneeRX: 1.15, hipLX: -0.85, kneeLX: 1.1, headRX: 0.12 });
  else if (sf.state === 'jump') pose = (sf.moveKey && move) ? sampleAttack(id, sf.moveKey, move, sf.moveFrame, G) : sampleJump(G, sf);
  else if (sf.state === 'dash') pose = sampleDash(G, sf);
  else if (sf.state === 'attack' && move) pose = sampleAttack(id, sf.moveKey, move, sf.moveFrame, G);
  else if (sf.state === 'throw') pose = sampleThrow(G, sf, fx);
  else if (sf.state === 'hitstun') pose = sampleHitstun(G, sf, fx);
  else if (sf.state === 'blockstun') pose = sampleBlockstun(G, sf);
  else if (sf.state === 'ko') pose = over(G, SPRAWL);
  else if (sf.state === 'win') {
    pose = over(G, { shRX: -2.85, elRX: -0.15, torRX: -0.08, headRX: -0.08, hipsY: G.hipsY + Math.abs(Math.sin(time * 3.2)) * 0.045 });
  } else pose = sampleIdle(id, G, time);

  // Guard overlay: forearms crossed in front (BRASA blocks with the maul haft).
  if (sf.guarding && (sf.state === 'idle' || sf.state === 'walk' || sf.state === 'crouch')) {
    if (id === 'brasa') { pose.shRX = -1.15; pose.elRX = -0.5; pose.wpnRX = -0.85; pose.shLX = -1.3; pose.elLX = -1.7; }
    else { pose.shRX = -1.5; pose.shRZ = -0.7; pose.elRX = -1.9; pose.shLX = -1.5; pose.shLZ = 0.7; pose.elLX = -1.9; }
  }
  // Landing absorb (render fx): a quick crouch that springs back.
  if (fx.landT !== undefined && fx.landT >= 0 && fx.landT < 0.12 && sf.y === 0) {
    const w = 1 - fx.landT / 0.12;
    pose.hipsY -= 0.07 * w; pose.kneeRX += 0.3 * w; pose.kneeLX += 0.3 * w; pose.torRX += 0.12 * w;
  }
  // Get-up overlay (render fx, after a launcher knockdown): sprawl -> push-up -> stance.
  if (fx.getup !== undefined && fx.getup >= 0 && fx.getup < 1) {
    const gp = fx.getup;
    if (gp < 0.35) pose = mixPose(pose, over(G, SPRAWL), (0.35 - gp) / 0.35 * 0.85);
    else if (gp < 0.8) pose = mixPose(pose, over(G, PUSHUP), 0.8 * Math.sin(Math.PI * (gp - 0.35) / 0.45 * 0.5 + 0.2));
  }

  // ---- Write joints ----
  j.hips.position.y = 0.98 * s + pose.hipsY;
  j.hips.rotation.set(pose.hipsRX, 0, pose.hipsRZ);
  j.torso.rotation.set(pose.torRX, pose.torRY, pose.torRZ);
  j.torso.scale.set(pose.squashXZ, pose.squashY, pose.squashXZ);
  j.head.rotation.set(pose.headRX, pose.headRY, pose.headRZ);
  j.shoulderR.rotation.set(pose.shRX, pose.shRY, pose.shRZ);
  j.elbowR.rotation.set(pose.elRX, 0, 0);
  j.shoulderL.rotation.set(pose.shLX, pose.shLY, pose.shLZ);
  j.elbowL.rotation.set(pose.elLX, 0, 0);
  j.hipR.rotation.set(pose.hipRX, 0, pose.hipRZ);
  j.kneeR.rotation.set(pose.kneeRX, 0, 0);
  j.footR.rotation.set(pose.footRX, 0, 0);
  j.hipL.rotation.set(pose.hipLX, 0, pose.hipLZ);
  j.kneeL.rotation.set(pose.kneeLX, 0, 0);
  j.footL.rotation.set(pose.footLX, 0, 0);
  j.weapon.rotation.set(pose.wpnRX, 0, pose.wpnRZ);
  // 1-frame weapon stretch/smear on the strike frame (KOF rule 2) + squash pop.
  const mf = sf.moveFrame;
  if (sf.state === 'attack' && move && mf === move.s && move.kind !== 'light') {
    j.weapon.scale.set(1, 1.3, 1);
    j.torso.scale.set(pose.squashXZ * 1.05, pose.squashY * 0.94, pose.squashXZ * 1.05);
  } else {
    j.weapon.scale.set(1, 1, 1);
  }

  // ---- Secondary motion ----
  // ORIN shards: orbit / dart / cage by move phase.
  if (j.shards) {
    if (sf.state === 'attack' && move) {
      if (sf.moveKey === 'super') shardMode = 'cage';
      else if (sf.moveKey === 'special') shardMode = 'bolt';
      else if (sf.moveKey === 'heavy') shardMode = 'twin';
      else shardMode = 'strike1';
      const inActive = mf >= move.s && mf < move.s + Math.max(move.a, 1);
      if (!inActive && sf.moveKey !== 'super') shardMode = 'orbit';
      if (sf.moveKey === 'super' && mf >= move.s + move.a) shardMode = 'orbit';
    }
    const speed = shardMode === 'cage' ? 3.4 : shardMode === 'bolt' ? 2.6 : 1.3;
    const radius = shardMode === 'cage' ? 0.52 : 0.26;
    j.shards.forEach((sh, i) => {
      const a = time * speed + (i * Math.PI * 2) / 3;
      let tx = Math.cos(a) * radius, ty = 0.3 + Math.sin(time * 2 + i) * 0.05, tz = Math.sin(a) * radius;
      if (shardMode === 'strike1' && i === 0) { tx = 0; ty = 0.1; tz = 0.62; }
      if (shardMode === 'twin' && i < 2) { tx = i === 0 ? 0.19 : -0.19; ty = 0.1; tz = 0.58; }
      sh.position.x += (tx - sh.position.x) * 0.5;
      sh.position.y += (ty - sh.position.y) * 0.5;
      sh.position.z += (tz - sh.position.z) * 0.5;
      // Elongated kite profile (v2 fix: unscaled octahedra read as square
      // tiles from the front); fixed tilt, spin on Y only.
      const sc = shardMode === 'cage' ? 1.15 : (shardMode === 'bolt' && i === 2 ? 1.25 : 1);
      sh.scale.set(0.85 * sc, 1.35 * sc, 0.85 * sc);
      sh.rotation.y = time * 2 + i;
      sh.rotation.x = 0.35;
    });
    // Weapon tip tracks the striking shard for trails.
    if (shardMode === 'strike1' || shardMode === 'twin') j.weaponTip.position.copy(j.shards[0].position);
    else if (shardMode === 'cage') j.weaponTip.position.set(0, 0.3, 0.4);
    else j.weaponTip.position.set(0, 0.3, 0);
  }
  // VESK sash: chained lag wave.
  if (j.sashSegs) {
    const swing = sf.state === 'walk' ? Math.sin(sf.stateT * WALK_RATE.vesk) * 0.15 : 0;
    const flare = (sf.state === 'attack' && move && mf >= move.s) ? 0.3 : 0;
    j.sashSegs.forEach((seg, i) => {
      seg.rotation.x = 0.35 + Math.sin(time * 2.1 - i * 0.8) * 0.13 + swing * (i + 1) * 0.4 + flare * (i + 1) * 0.3;
      seg.rotation.z = Math.sin(time * 1.7 - i * 0.9) * 0.06;
    });
  }
  // TALLOW whip: coil <-> extension with a travelling lag wave.
  if (j.whipSegs) {
    let ext = 0.15;
    if (sf.state === 'attack' && move) {
      if (mf < move.s) ext = 0.3;
      else if (mf < move.s + Math.max(move.a, 1)) ext = 1;
      else ext = Math.max(0.2, 0.85 - (mf - move.s - move.a) * 0.04);
    } else if (sf.state === 'dash') ext = 0.45;
    else if (sf.state === 'hitstun' || sf.state === 'ko') ext = 0.05;
    j.whipSegs.forEach((seg, i) => {
      const coilX = 0.62 - i * 0.05;
      const extX = 0.06;
      let rx = coilX + (extX - coilX) * ext;
      rx += Math.sin(time * 3 - i * 0.8) * 0.05 * (1 - ext * 0.5);
      if (ext > 0.9 && move) rx += Math.sin((mf - move.s) * 0.9 - i * 0.8) * 0.16; // crack wave
      seg.rotation.x = rx;
      seg.rotation.z = Math.sin(time * 2.4 - i * 0.75) * 0.05;
    });
  }
  // TALLOW hat flame: sway arrives LATE (follow-through), plus flicker.
  if (j.flame) {
    j.flame.rotation.z = Math.sin(time * 4.4 - 0.9) * 0.22 + Math.sin(time * 11.7) * 0.05;
    j.flame.rotation.x = sf.state === 'dash' ? -0.25 : Math.sin(time * 3.1 - 0.7) * 0.08;
    const fl = 1 + Math.sin(time * 13.3) * 0.1 + Math.sin(time * 7.1) * 0.06;
    j.flame.scale.set(1, fl, 1);
  }

  // ---- Weapon light / glow ----
  // Per-fighter cap: ORIN's pale robe blows to white at full super light.
  const LIGHT_CAP = { brasa: 6, vesk: 5, orin: 3.6, tallow: 5 }[id] || 5;
  let intensity = 2.5;
  let glowMul = 1;
  if (sf.armor) { intensity = 8; glowMul = 1.5; }
  else if (sf.state === 'attack' && move && move.kind === 'super') {
    if (mf < move.s) { intensity = Math.min(LIGHT_CAP, 2.5 + 4.5 * (mf / Math.max(1, move.s))); glowMul = 1 + 0.6 * (mf / Math.max(1, move.s)); }
    else { intensity = LIGHT_CAP; glowMul = 1.6; }
  } else if (sf.state === 'attack' && move && move.kind === 'heavy' && mf < move.s) {
    intensity = 2.5 + 1.5 * (mf / Math.max(1, move.s));
  }
  j.light.intensity = intensity;
  if (j.weaponGlow) j.weaponGlow.emissiveIntensity = GLOW_BASE[id] * glowMul;

  // ---- Contact shadow blob (kept from v1, incl. the KO flat-blob fix) ----
  if (sf.state === 'ko') {
    const g = f.group;
    g.updateWorldMatrix(true, false);
    const centre = new THREE.Vector3(0, 0.95 * s, 0).applyMatrix4(g.matrixWorld);
    centre.y = 0.02;
    j.blob.position.copy(g.worldToLocal(centre));
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    j.blob.quaternion.copy(g.quaternion.clone().invert().multiply(flat));
    j.blob.scale.set(1.7, 1, 1);
    j.blob.material.opacity = 0.55;
  } else {
    const hRatio = Math.min(1, sf.y / 220);
    j.blob.position.set(0, 0.02, 0);
    j.blob.quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
    j.blob.scale.setScalar(1 - hRatio * 0.45);
    j.blob.material.opacity = 0.55 - hRatio * 0.25;
  }
}
