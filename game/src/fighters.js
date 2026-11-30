// LUMEN CLASH — fighters.js
// v4 (2026-11-30): the roster build. The four lampwright models are
// replaced by the 24 gallery duelists (gallery-factory.js + gallery-
// recipes.js, ported from the character gallery with its articulated
// hand/grip system and procedural surface library). Each duelist fights
// under one of the four frozen disciplines; the POSE ENGINE below is the
// v2.1 engine unchanged in grammar — KOF key poses, signature idles,
// hit reactions — now keyed by DISCIPLINE (f.def.discipline) instead of
// by model, so all 24 duelists share the shared skeleton's animation.
//
// Model-side contract kept from v2.1 (the motion review's four fixes):
//  * FACING LOCK: gallery models face local +Z; the inner group yaws
//    +pi/2 so the front maps onto the sim's facing direction, and the
//    pose stack mirrors on side swap via the root flip in render.js.
//  * Weapons hang along hand-local -Y (the forearm's continuation, the
//    one mount v2.1 proved correct) and ride a weapon group at the hand
//    origin, so wpnRX/wpnRZ and the 1-frame strike stretch act on them
//    exactly as on the lampwright mounts.
//  * weaponTip sits on the weapon's true point, at the alignment scale
//    from roster.js, so trails/arcs track the real tip path.
import * as THREE from 'three';
import { RECIPES } from './gallery-recipes.js';
import { ROSTER_BY_ID, IDLE_PARAMS } from './roster.js';
import { MOVES } from './framedata.js';
import { glowTexture } from './textures.js';

// Approximate body capsule radius (world units) for a built duelist —
// the contact/clipping layer in render.js and the pose sweep share it.
// Derived from the gallery rig's bulk so wide duelists (the BRASA row)
// claim more space than slim ones (VESK row).
export function capsuleRadius(fig) {
  return Math.max(0.26, Math.min(0.46, 0.26 * fig.def.width + 0.08));
}
// The pose sweep drives one rig through unrelated states back to back;
// blending between them would pollute the measurements, so it resets
// the transition state before each case.
export function resetPoseBlend(f) { f._blend = null; f._lastCat = null; f._lastState = null; f._lastPose = null; }

export function buildFighter(charId, opts = {}) {
  const entry = ROSTER_BY_ID[charId];
  const rig = RECIPES[entry.num - 1].build();
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = Math.PI / 2;
  g.add(inner);
  inner.add(rig.root);
  // The gallery rig carries its own static blob shadow; the game's blob
  // (below) owns the jump-shrink and KO-flatten behaviour, so hide it.
  for (const ch of rig.root.children) {
    if (ch.isMesh && ch.geometry && ch.geometry.type === 'PlaneGeometry') ch.visible = false;
  }
  // Weapon assembly: the factory leaves exactly two children on the near
  // hand (joint ball, articulated hand group); everything the recipe
  // added after that is the weapon. It moves into a group at the hand
  // origin — rotation pivots at the grip, so the fingers stay seated.
  const extras = rig.handR.children.slice(2); // snapshot BEFORE adding the group itself
  const weapon = new THREE.Group();
  rig.handR.add(weapon);
  // Plane-correction wrapper (contact pass): the gallery weapons were
  // authored for a 3/4 showcase view, so in the grip they point
  // diagonally toward the camera — at contact a thrust's blade crossed
  // the defender's silhouette a body-depth in FRONT of the chest,
  // reading as a skewer. At build time (below, once the rig can be
  // posed) this wrapper is rotated so the blade lies in the fight
  // plane through the hand, and the alignment scale is compensated so
  // the in-plane reach is exactly what the roster alignment produced.
  const wpnAlign = new THREE.Group();
  weapon.add(wpnAlign);
  for (const ch of extras) wpnAlign.add(ch);
  weapon.scale.setScalar(entry.wpnScale);
  const tipVec = entry.tipVec || [0, -entry.tip, 0];
  const weaponTip = new THREE.Group();
  weaponTip.position.set(tipVec[0], tipVec[1], tipVec[2]);
  wpnAlign.add(weaponTip);
  // Mirror-match P2 colour-shift: a hue-rotated clone of every material.
  if (opts.alt) {
    g.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        if (o.material.color) o.material.color.offsetHSL(0.5, 0, 0.03);
        if (o.material.emissive) o.material.emissive.offsetHSL(0.5, 0, 0);
      }
    });
  }
  // Representative emissive weapon material for the glow ramp (the
  // lampwrights ramped their weapon light; here the weapon's own glow
  // material breathes with super startup / armor instead).
  let weaponGlow = null, glowBase = 0;
  weapon.traverse((o) => {
    if (o.isMesh) {
      const m = o.material;
      if (m && m.emissive && (m.emissive.r || m.emissive.g || m.emissive.b)
        && (m.emissiveIntensity || 0) > glowBase) { weaponGlow = m; glowBase = m.emissiveIntensity; }
    }
  });
  // Fighter-colour point light (weapon glow / rim source), as v2.1.
  const pl = new THREE.PointLight(new THREE.Color(entry.color), 2.5, 5, 1.6);
  pl.position.set(0, 1.5, 0.6);
  g.add(pl);
  // Contact shadow blob (game-owned; KO logic in applyPose drives it).
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.52 * rig.k * rig.spec.bulk, 24),
    new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02;
  g.add(blob);
  const j = {
    hips: rig.hips, torso: rig.chest, head: rig.head,
    shoulderR: rig.shR, elbowR: rig.elR, shoulderL: rig.shL, elbowL: rig.elL,
    hipR: rig.hipR, kneeR: rig.kneeR, footR: rig.footR,
    hipL: rig.hipL, kneeL: rig.kneeL, footL: rig.footL,
    handL: rig.handL,
    weapon, weaponTip, weaponGlow, light: pl, blob,
  };
  const def = {
    id: charId, discipline: entry.discipline, name: entry.name,
    color: entry.color, core: entry.core, height: rig.k, width: rig.spec.bulk,
  };
  const built = { group: g, joints: j, def, hipsBaseY: rig.hips.position.y, wpnScale: entry.wpnScale, glowBase, soleLift: 0 };
  // Floor calibration (clipping pass, feet-on-floor): the gallery rigs
  // rest with their soles up to ~0.18 below the group origin (deep guard
  // stances on longer legs). Pose the guard once, measure the lowest
  // sole, and store the lift the pose engine adds to the hips — feet
  // then plant on the floor plane in every stance.
  {
    const fake = { state: 'idle', stateT: 0, moveKey: null, moveFrame: 0, y: 0, vy: 0, guarding: false, armor: false, facing: 1, dashDir: 1, stunLeft: 0 };
    applyPose(built, fake, null, 0.7, {});
    g.updateMatrixWorld(true);
    // Weapon plane correction (see wpnAlign above): rotate the
    // wrapper so the reference-pose tip offset lies in the fight
    // plane (z-component zero in world space), then compensate the
    // alignment scale by the in-plane fraction so the presented
    // reach the roster alignment produced is preserved exactly.
    // The reference pose is the guard — except for ORIN, whose staffs
    // sit near-plane at guard but swing camera-ward in the raised-arm
    // cast; their contact poses are casts, so the cast strike is the
    // reference. Fists and claws (short tip offsets) keep their seat.
    if (entry.discipline === 'orin') {
      const cmv = MOVES.orin.special;
      applyPose(built, { ...fake, state: 'attack', moveKey: 'special', moveFrame: cmv.s + 1, stateT: cmv.s + 1 }, cmv, 0.7, {});
      g.updateMatrixWorld(true);
    }
    {
      const H = new THREE.Vector3(); weapon.getWorldPosition(H);
      const T = new THREE.Vector3(); weaponTip.getWorldPosition(T);
      const d = T.clone().sub(H);
      const len = d.length();
      if (len > 0.35 && Math.abs(d.z) > 0.05) {
        const inPlane = Math.hypot(d.x, d.y);
        if (inPlane > 0.05) {
          const target = new THREE.Vector3(d.x / inPlane * len, d.y / inPlane * len, 0);
          const Rw = new THREE.Quaternion().setFromUnitVectors(d.clone().normalize(), target.normalize());
          const Qw = new THREE.Quaternion(); weapon.getWorldQuaternion(Qw);
          wpnAlign.quaternion.copy(Qw.clone().invert().multiply(Rw).multiply(Qw));
          built.wpnScale = entry.wpnScale * (inPlane / len);
          weapon.scale.setScalar(built.wpnScale);
          g.updateMatrixWorld(true);
        }
      }
    }
    if (entry.discipline === 'orin') {
      // Restore the guard pose before the floor measurement below.
      applyPose(built, fake, null, 0.7, {});
      g.updateMatrixWorld(true);
    }
    let minY = Infinity;
    for (const foot of [rig.footR, rig.footL]) {
      const box = new THREE.Box3().setFromObject(foot);
      if (box.min.y < minY) minY = box.min.y;
    }
    if (Number.isFinite(minY)) built.soleLift = -minY;
  }
  return built;
}

// ================= POSE ENGINE (v2, discipline-keyed in v4) =================
// A pose is a flat dict of joint targets. Every sampler starts from the
// discipline's GUARD stance and overrides — identity lives in the stance.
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
// Settle ease: overshoots the target slightly, then eases back — the
// follow-through a recovery needs so limbs don't stop dead on the stance.
const easeOutBack = (t, c = 0.9) => 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);

// Signature stances (KOF rule 5: the stance IS the discipline).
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
    strike: over(G, { shRX: -0.72, elRX: -0.08, torRX: 0.44, headRX: 0.14, hipsY: G.hipsY - 0.09, hipRX: -0.55, kneeRX: 0.62, hipLX: 0.3, kneeLX: 0.35, wpnRX: 0.35 }),
    // Follow-through corrected by the pose sweep: the old key ended with
    // the fist at the body's centre line (self-clip) and the hips low
    // enough to plant the front foot through the floor. The fist now
    // finishes forward of the torso and the hips stay up.
    follow: over(G, { shRX: -1.0, elRX: -0.15, torRX: 0.40, hipsY: G.hipsY - 0.06, hipRX: -0.5, kneeRX: 0.7 }),
  }),
  slash: (G) => ({
    anti: over(G, { torRY: G.torRY + 0.52, shRX: -1.05, shRZ: -1.0, elRX: -0.45, torRX: 0.05, headRY: -0.2 }),
    strike: over(G, { torRY: G.torRY - 0.55, shRX: -1.35, shRZ: 0.45, elRX: -0.12, torRX: 0.14, hipsY: G.hipsY - 0.02, hipRX: -0.35, kneeRX: 0.45 }),
    follow: over(G, { torRY: G.torRY - 0.72, shRX: -1.25, shRZ: 0.85, elRX: -0.2, torRX: 0.18 }),
  }),
  sweep: (G) => ({
    anti: over(G, { hipsY: -0.30, torRX: 0.32, shRX: -0.8, elRX: -0.8, hipRX: -0.5, kneeRX: 0.9, hipLX: -0.4, kneeLX: 0.9 }),
    // Sweep-sweep correction (pose sweep): hips at -0.36 with a straight
    // striking leg planted the foot ~0.19 through the floor on gallery
    // legs. Hips ride higher and the striking knee bends — the sweep
    // stays low, the foot stays on the plane.
    strike: over(G, { hipsY: -0.22, torRX: 0.38, torRY: G.torRY - 0.3, shRX: -1.35, elRX: -0.15, hipRX: -0.9, kneeRX: 0.12, hipLX: -0.6, kneeLX: 1.5, wpnRX: 0.2 }),
    follow: over(G, { hipsY: -0.20, torRX: 0.34, shRX: -1.2, elRX: -0.3, hipRX: -0.82, kneeRX: 0.18, hipLX: -0.58, kneeLX: 1.45 }),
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
export const MOVE_FAMILY = {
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

// Idle life (fluidity pass): the discipline's signature idle, retimed and
// rescaled per duelist by IDLE_PARAMS (roster.js) — phase, amplitude and
// rate all differ, so no two duelists breathe alike and nobody stands
// statue-still. Every branch now carries chest rise (squashY on the torso
// + a breathing torRX nod) and weapon micro-drift.
function sampleIdle(id, G, time, v) {
  const p = { ...G };
  const ph = v ? v[0] : 0, amp = v ? v[1] : 1, rate = v ? v[2] : 1;
  const t = time * rate + ph;
  if (id === 'brasa') {
    const b = Math.sin(t * 1.4);
    p.squashY = 1 + 0.018 * b * amp; p.squashXZ = 1 - 0.008 * b * amp;
    p.hipsY = G.hipsY + 0.008 * b * amp;
    p.torRX = G.torRX + 0.012 * Math.sin(t * 1.4 + 0.4) * amp;
    p.hipsRZ = Math.sin(t * 0.45) * 0.045 * amp;
    p.shRZ = G.shRZ + Math.sin(t * 0.7) * 0.05 * amp;
    p.wpnRZ = Math.sin(t * 1.4) * 0.045 * amp;
    p.wpnRX = G.wpnRX + Math.sin(t * 0.9 + 1.0) * 0.03 * amp;
    p.headRY = Math.sin(t * 0.3) * 0.06 * amp;
  } else if (id === 'vesk') {
    const dip = Math.max(0, Math.sin(t * 3.2));
    p.hipsY = G.hipsY - 0.02 * dip * amp + 0.006 * Math.sin(t * 6.4) * amp;
    p.kneeRX = G.kneeRX + 0.1 * dip * amp; p.kneeLX = G.kneeLX + 0.05 * dip * amp;
    p.squashY = 1 + 0.010 * Math.sin(t * 1.9) * amp; // chest rise (was missing)
    p.torRX = G.torRX + 0.014 * Math.sin(t * 1.9 + 0.5) * amp;
    p.wpnRX = G.wpnRX + Math.sin(t * 1.8) * 0.06 * amp;
    p.wpnRZ = Math.cos(t * 1.8) * 0.06 * amp;
    p.headRY = G.headRY + Math.sin(t * 0.6) * 0.05 * amp;
  } else if (id === 'orin') {
    const b = Math.sin(t * 0.8);
    p.squashY = 1 + 0.009 * b * amp;
    p.hipsY = G.hipsY + 0.005 * b * amp;
    p.torRX = G.torRX + 0.012 * Math.sin(t * 0.8 + 0.4) * amp;
    p.headRX = G.headRX + Math.sin(t * 0.5) * 0.03 * amp;
    p.torRY = Math.sin(t * 0.22) * 0.02 * amp;
    p.wpnRZ = Math.sin(t * 0.7 + 0.8) * 0.035 * amp; // staff micro-drift (was missing)
    p.wpnRX = G.wpnRX + Math.sin(t * 0.55) * 0.025 * amp;
    p.shRZ = G.shRZ + Math.sin(t * 0.8 + 0.9) * 0.02 * amp;
  } else { // tallow: tricksy bounce
    const bn = Math.abs(Math.sin(t * 4.4));
    p.hipsY = G.hipsY + bn * 0.022 * amp;
    p.squashY = 1 - 0.03 * Math.abs(Math.sin(t * 4.4 + 0.5)) * amp;
    p.squashXZ = 1 + 0.015 * Math.abs(Math.sin(t * 4.4 + 0.5)) * amp;
    p.torRX = G.torRX + 0.012 * Math.sin(t * 2.2 + 0.3) * amp;
    p.hipsRZ = Math.sin(t * 2.2) * 0.05 * amp;
    p.headRZ = Math.sin(t * 2.2 - 0.5) * 0.06 * amp;
    p.wpnRX = G.wpnRX + Math.sin(t * 3.1 + 0.6) * 0.04 * amp; // whip-hand bob (was missing)
    p.wpnRZ = Math.sin(t * 2.6) * 0.03 * amp;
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
      torRX: 0.44, headRX: -0.1, shRX: 0.5, elRX: -0.35, shLX: 0.62, elLX: -0.3, hipsY: G.hipsY - 0.03,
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
  const REACH = over(G, { shRX: -1.45, elRX: -0.35, shLX: -1.45, elLX: -0.35, torRX: 0.22, hipsY: G.hipsY - 0.02, hipRX: -0.3, kneeRX: 0.4 });
  const SLAM = over(G, { shRX: -0.45, elRX: -1.25, shLX: -0.5, elLX: -1.3, torRX: 0.52, headRX: 0.15, hipsY: G.hipsY - 0.04, hipRX: -0.5, kneeRX: 0.6 });
  if (t < 5) return mixPose(G, REACH, easeOutCubic(t / 5));
  if (fx.throwWhiff) return mixPose(REACH, G, easeInOut(clamp01((t - 5) / 20)));
  if (t < 15) return t < 8 ? mixPose(REACH, SLAM, easeOutCubic((t - 5) / 3)) : SLAM;
  return mixPose(SLAM, G, easeInOut(clamp01((t - 15) / 18)));
}

const RECOIL = { torRX: -0.40, headRX: -0.45, headRZ: 0.12, shRX: -1.1, shRZ: -0.75, elRX: -0.6, shLX: -1.0, shLZ: 0.75, elLX: -0.6, hipsY: -0.04, hipRX: 0.18, kneeRX: 0.38, hipLX: -0.12, kneeLX: 0.3 };
const FOLD = { torRX: 0.58, headRX: 0.42, hipsY: -0.20, shRX: -0.7, elRX: -1.3, shLX: -0.7, elLX: -1.3, kneeRX: 0.7, kneeLX: 0.7, hipRX: -0.4, hipLX: -0.3 };
// Mid-band fold: shallower than the crouch fold — the torso crumples
// around the hit without the full stance collapse.
const FOLD_MID = { torRX: 0.42, headRX: 0.30, hipsY: -0.05, shRX: -0.85, elRX: -1.15, shLX: -0.85, elLX: -1.15, kneeRX: 0.5, kneeLX: 0.45, hipRX: -0.3, hipLX: -0.22 };
// Low band: the knees buckle and the stance stumbles — weight drops
// through the legs, arms fall, head tips forward over the hit. (Hips
// raised from the first draft by the pose sweep: the buckle reads in
// the knees, the feet stay on the floor.)
const BUCKLE = { hipsY: -0.09, kneeRX: 0.85, kneeLX: 0.75, hipRX: -0.45, hipLX: -0.35, torRX: 0.22, headRX: 0.18, shRX: -0.55, elRX: -1.0, shLX: -0.55, elLX: -1.0, footRX: 0.3, footLX: 0.3 };
const LEG_KEYS = ['hipsY', 'hipRX', 'hipRZ', 'kneeRX', 'footRX', 'hipLX', 'hipLZ', 'kneeLX', 'footLX'];
// Hit reactions by CONTACT HEIGHT BAND (collision-feel pass): the render
// layer measures where the clamped strike actually touched (fx.hitBand)
// and the flinch answers in that band — head/shoulders snap on high hits,
// the torso folds on mid hits, the knees buckle on low hits. Move class
// scales the answer: a light produces a LOCAL flinch (legs stay planted,
// upper body only, reduced weight); heavy/special/super take the whole
// body. fx.fold (the defender was crouching) keeps the deep fold.
function sampleHitstun(G, sf, fx) {
  const stun = sf.stunLeft || 12;
  const amp = fx.recoilAmp ?? Math.min(1.15, 0.45 + stun / 30);
  const t = sf.stateT;
  const env = t < 2 ? (t + 1) / 2 : Math.max(0.22 * (1 - t / Math.max(1, stun)), Math.pow(0.86, t - 1));
  const w = clamp01(env * amp);
  const band = fx.hitBand || 'mid';
  const pose = fx.fold ? FOLD : band === 'high' ? RECOIL : band === 'low' ? BUCKLE : FOLD_MID;
  let p = mixPose(G, over(G, pose), w);
  if (fx.hitKind === 'light') {
    // Local flinch only: restore the legs/hips toward the band pose at
    // reduced weight so the stance does not travel for a tap.
    const local = mixPose(G, over(G, pose), w * 0.55);
    for (const k of LEG_KEYS) p[k] = local[k];
    p.torRX = G.torRX + (p.torRX - G.torRX) * 0.8;
  }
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
    wpnRX: G.wpnRX - 0.5, // the weapon arm angles across the guard — the
    // guard, not the body, is what a blocked strike lands on.
  });
}

const EMPTY_FX = {};

// ---- Pose: sim state -> joint angles. fx carries render-side reaction data. ----
// v4: `id` for every table is the DISCIPLINE (the sim's fighter id); the
// model under it is whichever duelist the roster assigned to the slot.
// Pose categories for the transition system: strike entries (attacks,
// throws) and reactions (hitstun/blockstun) and the KO sprawl SNAP — the
// hard-cut grammar is theirs. Everything else cross-fades.
function poseCat(sf) {
  if (sf.state === 'attack' || sf.state === 'throw') return 'strike';
  if (sf.state === 'hitstun' || sf.state === 'blockstun') return 'react';
  if (sf.state === 'ko') return 'ko';
  return 'base';
}

export function applyPose(f, sf, move, time, fx = EMPTY_FX) {
  const j = f.joints;
  const id = f.def.discipline;
  const s = f.def.height;
  const G = GUARDS[id];
  const idleV = IDLE_PARAMS[f.def.id];
  let pose;
  if (sf.state === 'idle') pose = sampleIdle(id, G, time, idleV);
  else if (sf.state === 'walk') pose = sampleWalk(id, G, sf, fx);
  else if (sf.state === 'crouch') pose = over(sampleIdle(id, G, time, idleV), { hipsY: -0.20, torRX: 0.30, hipRX: -0.95, kneeRX: 1.15, hipLX: -0.85, kneeLX: 1.1, headRX: 0.12 });
  else if (sf.state === 'jump') pose = (sf.moveKey && move) ? sampleAttack(id, sf.moveKey, move, sf.moveFrame, G) : sampleJump(G, sf);
  else if (sf.state === 'dash') pose = sampleDash(G, sf);
  else if (sf.state === 'attack' && move) pose = sampleAttack(id, sf.moveKey, move, sf.moveFrame, G);
  else if (sf.state === 'throw') pose = sampleThrow(G, sf, fx);
  else if (sf.state === 'hitstun') pose = sampleHitstun(G, sf, fx);
  else if (sf.state === 'blockstun') pose = sampleBlockstun(G, sf);
  else if (sf.state === 'ko') pose = over(G, SPRAWL);
  else if (sf.state === 'win') {
    pose = over(G, { shRX: -2.85, elRX: -0.15, torRX: -0.08, headRX: -0.08, hipsY: G.hipsY + 0.04 + Math.abs(Math.sin(time * 3.2)) * 0.045 });
  } else pose = sampleIdle(id, G, time, idleV);

  // Travel strikes (Barge of Coals, Lunge Filament, THOUSAND CUTS) move
  // the root during their active frames; the strike key's planted legs
  // would skate across the floor. Stride the legs with the dash cycle
  // under the striking torso so the feet track the ground travel.
  if (move && (move.travel || move.dashThrough) && sf.moveFrame >= move.s && sf.moveFrame < move.s + move.a) {
    const ph = sf.moveFrame * 0.75, sn = Math.sin(ph), cs = Math.cos(ph);
    const stride = { hipRX: -0.8 * sn, hipLX: 0.8 * sn, kneeRX: 0.6 + 0.5 * cs, kneeLX: 0.6 - 0.5 * cs, footRX: 0.3, footLX: 0.3 };
    for (const k of Object.keys(stride)) pose[k] = pose[k] + (stride[k] - pose[k]) * 0.55;
    pose.hipsY = Math.min(pose.hipsY, G.hipsY - 0.04);
  }

  // Guard overlay: forearms crossed in front (BRASA blocks with the weapon haft).
  if (sf.guarding && (sf.state === 'idle' || sf.state === 'walk' || sf.state === 'crouch')) {
    if (id === 'brasa') { pose.shRX = -1.15; pose.elRX = -0.5; pose.wpnRX = -0.85; pose.shLX = -1.3; pose.elLX = -1.7; }
    else { pose.shRX = -1.5; pose.shRZ = -0.7; pose.elRX = -1.9; pose.shLX = -1.5; pose.shLZ = 0.7; pose.elLX = -1.9; }
  }
  // Landing absorb (render fx): a quick crouch that springs back.
  // v3 (merged in v5): deeper and slightly longer, with real volume squash —
  // the landing compression is one of the small reads that sell weight.
  if (fx.landT !== undefined && fx.landT >= 0 && fx.landT < 0.16 && sf.y === 0) {
    const w = 1 - fx.landT / 0.16;
    pose.hipsY -= 0.09 * w; pose.kneeRX += 0.34 * w; pose.kneeLX += 0.34 * w; pose.torRX += 0.12 * w;
    pose.squashY *= 1 - 0.05 * w; pose.squashXZ *= 1 + 0.025 * w;
  }
  // v3 anticipation squash (merged in v5): during a heavy/special/super
  // startup the body COMPRESSES as it coils (volume, not just joint angles)
  // and releases into the strike. Sin envelope over the startup, peak
  // mid-windup, back to exactly 1 at the strike frame where the pop below
  // takes over. Strike keys still snap — this only shapes the windup.
  if (sf.state === 'attack' && move && sf.moveFrame < move.s && move.s > 0) {
    const depth = move.kind === 'super' ? 0.08 : move.kind === 'heavy' ? 0.055 : move.kind === 'special' ? 0.045 : 0;
    if (depth > 0) {
      const wind = Math.sin(Math.PI * (sf.moveFrame / move.s));
      pose.squashY *= 1 - depth * wind;
      pose.squashXZ *= 1 + depth * 0.55 * wind;
      pose.hipsY -= 0.02 * wind;
    }
  }
  // v3 knockdown impact squash (merged in v5): the first instants of a
  // launcher knockdown read as the body SLAMMING — a brief flatten before
  // the get-up overlay.
  if (fx.downT !== undefined && fx.downT >= 0 && fx.downT < 0.1 && sf.y === 0) {
    pose.squashY *= 0.95; pose.squashXZ *= 1.03;
  }
  // Get-up overlay (render fx, after a launcher knockdown): sprawl -> push-up -> stance.
  if (fx.getup !== undefined && fx.getup >= 0 && fx.getup < 1) {
    const gp = fx.getup;
    if (gp < 0.35) pose = mixPose(pose, over(G, SPRAWL), (0.35 - gp) / 0.35 * 0.85);
    else if (gp < 0.8) pose = mixPose(pose, over(G, PUSHUP), 0.8 * Math.sin(Math.PI * (gp - 0.35) / 0.45 * 0.5 + 0.2));
  }

  // ---- Transition cross-fades + recovery settle (fluidity pass) ----
  // Strike / reaction / KO entries snap (the hard-cut grammar is theirs).
  // Entering a base state blends from the last written pose: 3 frames
  // easeInOut for locomotion changes (idle<->walk<->crouch<->dash,
  // landing), 5–6 frames with an overshoot settle when leaving a strike
  // or a reaction, so recoveries follow through instead of stopping dead.
  // SEAM for the parallel landing-squash work: squash composes on top of
  // this blend via the landT overlay above; no squash is added here.
  {
    const cat = poseCat(sf);
    let blend = f._blend || null;
    if (cat !== 'base') blend = null;
    else if (f._lastPose && f._lastState !== undefined && f._lastState !== sf.state) {
      const fromStrike = f._lastCat === 'strike';
      const fromReact = f._lastCat === 'react';
      blend = { from: f._lastPose, t: 0, dur: fromStrike ? 6 : fromReact ? 5 : 3, settle: fromStrike || fromReact };
    }
    if (blend) {
      blend.t += 1;
      const k = Math.min(1, blend.t / blend.dur);
      pose = mixPose(blend.from, pose, blend.settle ? easeOutBack(k) : easeInOut(k));
      if (k >= 1) blend = null;
    }
    f._blend = blend; f._lastCat = cat; f._lastState = sf.state;
  }
  // Body-bump overlay (collision pass): a brief lean-back when the two
  // bodies meet at speed; render.js drives fx.bumpT.
  if (fx.bumpT !== undefined && fx.bumpT >= 0 && fx.bumpT < 0.12) {
    const w = Math.sin((fx.bumpT / 0.12) * Math.PI);
    pose.torRX -= 0.07 * w; pose.headRX -= 0.05 * w; pose.hipsY -= 0.02 * w;
  }

  // ---- Write joints (gallery rig: chest plays the torso role) ----
  j.hips.position.y = f.hipsBaseY + pose.hipsY + (f.soleLift || 0);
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
  // 1-frame weapon stretch/smear on the strike frame (KOF rule 2) + squash
  // pop — scaled around the duelist's alignment scale, never replacing it.
  // v3 grading (merged in v5): lights get a subtle weapon-only smear (1.15,
  // no torso pop), heavies/specials keep 1.3 + pop, supers stretch furthest
  // (1.38) with the stronger torso pop.
  const mf = sf.moveFrame;
  if (sf.state === 'attack' && move && mf === move.s) {
    const stretch = move.kind === 'super' ? 1.38 : move.kind === 'light' ? 1.15 : 1.3;
    j.weapon.scale.set(f.wpnScale, f.wpnScale * stretch, f.wpnScale);
    if (move.kind !== 'light') {
      const px2 = move.kind === 'super' ? 1.07 : 1.05;
      const py2 = move.kind === 'super' ? 0.92 : 0.94;
      j.torso.scale.set(pose.squashXZ * px2, pose.squashY * py2, pose.squashXZ * px2);
    }
  } else {
    j.weapon.scale.setScalar(f.wpnScale);
  }
  // Floor clamp (clipping pass, steering #2 item 5): with the joints
  // written, measure the true lowest sole point; if a grounded pose
  // pitches a foot through the floor plane, lift the hips by exactly
  // the sink — feet stay planted, never below. Exempt: airborne, the
  // KO sprawl, the landing-absorb window and the get-up (the parallel
  // landing-squash seam owns those), and the thrown arc.
  if (sf.y === 0 && sf.state !== 'ko' && !(fx.landT >= 0 && fx.landT < 0.16) && !(fx.getup >= 0 && fx.getup < 1) && !(fx.thrownT >= 0)) {
    // Fresh ancestor matrices first: the joints were written this call,
    // so the cached matrixWorld chain still holds last frame's pose.
    j.footR.updateWorldMatrix(true, false);
    j.footL.updateWorldMatrix(true, false);
    const bR = new THREE.Box3().setFromObject(j.footR);
    const bL = new THREE.Box3().setFromObject(j.footL);
    const sink = Math.min(bR.min.y, bL.min.y);
    if (sink < 0) j.hips.position.y += Math.min(0.24, -sink);
  }
  f._lastPose = pose; // the transition system blends from what was shown

  // ---- Weapon light / glow ----
  // Per-discipline cap: pale duelists blow to white at full super light.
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
  if (j.weaponGlow) j.weaponGlow.emissiveIntensity = f.glowBase * glowMul;

  // ---- Contact shadow blob (incl. the KO flat-blob fix) ----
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
