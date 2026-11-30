// LUMEN CLASH character gallery — shared parameterized character factory.
// Champion architecture, applied:
//  * gta3 characterShapes.js — torso/pelvis as lathed shells from [y,r]
//    profile tables; clothing as partial-phi shells inflated over the body.
//  * gta1 characterFactory.js — jointed pivot parts posed by rotation
//    tables; sphere joints stop limbs reading as sticks.
//  * gta3 geometryTools.js — beamBetween(a,b,r) for struts/weapons/hoses.
//  * Playbook U7/U8 — every fighter gets a blob contact shadow and the
//    builder returns a RIG of named pivots, never a bare mesh.
// Rig contract (pose-sampler compatible with the game):
//   root > hips > chest > head ; chest > shoulderL/R > elbowL/R > handL/R ;
//   hips > hipL/R > kneeL/R > footL/R.  Character faces local +Z; the
//   showcase yaws the root so the fighter stands in side profile.
import * as THREE from 'three';

const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// ------------------------------------------------------------------ kit
export function ball(r, mat, sx = 1, sy = 1, sz = 1, w = 18, h = 14) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), mat);
  m.scale.set(sx, sy, sz); m.castShadow = true; return m;
}
export function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; return m;
}
export function cyl(rt, rb, h, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true; return m;
}
export function cone(r, h, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.castShadow = true; return m;
}
export function torus(R, t, mat, arc = Math.PI * 2, rs = 20, ts = 10) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, t, ts, rs, arc), mat);
  m.castShadow = true; return m;
}
export function put(parent, mesh, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); parent.add(mesh); return mesh;
}
// cylinder/capsule strut between two points in parent space (gta3 beamBetween)
export function beam(parent, a, b, r, mat, capsule = false) {
  const A = V3(a), B = V3(b); const d = B.clone().sub(A); const len = d.length();
  const geo = capsule ? new THREE.CapsuleGeometry(r, len, 3, 10) : new THREE.CylinderGeometry(r, r, len, 10);
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  parent.add(m); return m;
}
// lathed shell from a [y, radius] profile (gta3 bodyShell method)
export function lathe(profile, mat, { sx = 1, sz = 1, phiStart = 0, phiLength = Math.PI * 2, seg = 22, closed = true } = {}) {
  const pts = [];
  if (closed) pts.push(new THREE.Vector2(0.001, profile[0][0]));
  for (const [y, r] of profile) pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  if (closed) pts.push(new THREE.Vector2(0.001, profile[profile.length - 1][0]));
  const g = new THREE.LatheGeometry(pts, Math.max(3, Math.round(seg * phiLength / (Math.PI * 2))), phiStart, phiLength);
  const m = new THREE.Mesh(g, mat); m.scale.set(sx, 1, sz); m.castShadow = true; return m;
}
// tapered segment hanging DOWN from its pivot (gta1 segment + gta3
// capsule discipline): a cone-tapered cylinder whose ends are covered by
// the joint spheres — the spheres are what stop it reading as a stick.
export function limb(len, r0, r1, mat, jointMat, jointScale = 1.12) {
  const grp = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 14), mat);
  m.position.y = -len / 2;
  m.castShadow = true;
  grp.add(m);
  const j = ball(r0 * jointScale, jointMat || mat);
  grp.add(j);
  const end = new THREE.Group(); end.position.y = -len; grp.add(end);
  const ej = ball(r1 * jointScale, jointMat || mat); end.add(ej);
  return { grp, end };
}
// flat blade: extruded leaf profile (silhouette-first, playbook U3)
export function blade(len, wid, thick, mat) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid / 2, len * 0.35, 0, len);
  s.quadraticCurveTo(-wid / 2, len * 0.35, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.4, bevelSize: thick * 0.4, bevelSegments: 1 });
  g.translate(0, 0, -thick / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
}
// soft blob contact shadow (playbook U7)
let blobTex = null;
export function blobShadow(r = 0.55, opacity = 0.42) {
  if (!blobTex) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const x = cv.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    blobTex = new THREE.CanvasTexture(cv);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.005; m.renderOrder = 1;
  return m;
}

// ------------------------------------------------------------- profiles
export const PROFILES = {
  torsoAthletic: [[0, 0.150], [0.12, 0.144], [0.24, 0.132], [0.36, 0.168], [0.46, 0.196], [0.52, 0.188], [0.565, 0.148], [0.60, 0.068]],
  torsoSlim: [[0, 0.128], [0.12, 0.120], [0.24, 0.112], [0.36, 0.134], [0.46, 0.152], [0.52, 0.146], [0.565, 0.118], [0.60, 0.058]],
  torsoHeavy: [[0, 0.196], [0.12, 0.200], [0.24, 0.196], [0.36, 0.208], [0.46, 0.222], [0.52, 0.210], [0.565, 0.160], [0.60, 0.080]],
  torsoBarrel: [[0, 0.205], [0.14, 0.228], [0.28, 0.236], [0.42, 0.224], [0.52, 0.196], [0.565, 0.150], [0.60, 0.075]],
  torsoFem: [[0, 0.142], [0.12, 0.130], [0.24, 0.118], [0.36, 0.150], [0.44, 0.168], [0.50, 0.156], [0.56, 0.124], [0.60, 0.060]],
  torsoRobe: [[0, 0.170], [0.14, 0.158], [0.28, 0.146], [0.40, 0.158], [0.50, 0.168], [0.56, 0.140], [0.60, 0.066]],
  pelvis: [[-0.135, 0.105], [-0.08, 0.152], [-0.02, 0.166], [0.05, 0.158]],
  pelvisSlim: [[-0.13, 0.088], [-0.08, 0.128], [-0.02, 0.140], [0.05, 0.134]],
  pelvisHeavy: [[-0.14, 0.128], [-0.08, 0.182], [-0.02, 0.196], [0.05, 0.186]],
  pelvisFem: [[-0.13, 0.112], [-0.08, 0.164], [-0.02, 0.176], [0.05, 0.164]],
};

// ------------------------------------------------------------- hands
// Articulated hand in hand-local space: wrist at the origin, the forearm
// arriving from +Y, weapons continuing down -Y, character front +Z.
// Fingers are capsule arcs around the grip axis (Y) — the four fingers
// stack along the grip and visibly wrap its diameter; the thumb crosses
// the front. Types:
//   'grip'   wrap sized to gripRad (sword / staff / haft — one wrap)
//   'fist'   closed fist on a tight core, knuckle row proud (no sphere)
//   'claw'   loose half-curl, fingertips forward (beast / twig hands)
//   'open'   flat palm + extended fingers (presenting / mime wall)
//   'mitten' legacy ball, kept as a fallback
export function buildHand(mat, o = {}) {
  const type = o.type || 'fist';
  const side = o.side || 1;
  const S = o.S || 1;
  const g = new THREE.Group();
  if (type === 'mitten') {
    const m = ball(0.062 * S, mat, 1, 1.15, 1); m.position.y = -0.05 * S; g.add(m);
    return g;
  }
  const fr = 0.0108 * S; // finger segment radius
  const wrist = cyl(0.030 * S, 0.035 * S, 0.055 * S, mat, 10);
  wrist.position.y = 0.004 * S; g.add(wrist);
  const seg = (a, b, r) => beam(g, a, b, r, mat, true);
  if (type === 'open') {
    const palm = box(0.074 * S, 0.092 * S, 0.026 * S, mat);
    palm.position.set(0, -0.056 * S, 0); g.add(palm);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.0168 * S;
      seg([x, -0.098 * S, 0.002], [x * 1.07, -0.128 * S, 0.007], fr * 0.92);
      seg([x * 1.07, -0.128 * S, 0.007], [x * 1.22, -0.156 * S, 0.002], fr * 0.85);
    }
    seg([side * 0.034 * S, -0.042 * S, 0.004], [side * 0.057 * S, -0.080 * S, 0.013], fr);
    seg([side * 0.057 * S, -0.080 * S, 0.013], [side * 0.064 * S, -0.112 * S, 0.010], fr * 0.9);
    return g;
  }
  // palm mass — the grip passes through it, fingers wrap in front of it
  const palm = ball(0.036 * S, mat, 1.02, 1.14, 1.02);
  palm.position.set(0, -0.040 * S, -0.005 * S); g.add(palm);
  const rp = type === 'fist' ? 0.0165 * S : type === 'claw' ? 0.030 * S : (o.gripRad ?? 0.016) + fr * 0.72;
  const deltas = type === 'fist' ? [0, 1.05, 2.15, 3.25, 3.95] : type === 'claw' ? [0, 0.85, 1.65] : [0, 1.02, 2.05, 2.95];
  const fscale = [1, 1, 0.96, 0.87];
  for (let i = 0; i < 4; i++) {
    const y = (-0.014 - i * 0.0205) * S;
    const pts = deltas.map((d, j) => {
      const th = side * (d * fscale[i] - 0.25);
      const rr = (j === deltas.length - 1 && type === 'fist') ? rp * 0.8 : rp;
      return [rr * Math.sin(th), y, rr * Math.cos(th)];
    });
    for (let j = 0; j < pts.length - 1; j++) {
      seg(pts[j], pts[j + 1], fr);
      const kb = ball(fr * (type === 'fist' && j === 1 ? 1.38 : 1.16), mat);
      kb.position.set(pts[j + 1][0], pts[j + 1][1], pts[j + 1][2]); g.add(kb);
    }
  }
  // thumb: two segments crossing the front of the grip / curled fingers
  const tA = [side * 0.030 * S, -0.010 * S, 0.010 * S];
  const tB = [side * 0.005 * S, -0.027 * S, rp * 0.92 + 0.007 * S];
  const tC = [-side * 0.017 * S, -0.050 * S, rp * 0.78 + 0.005 * S];
  seg(tA, tB, fr * 1.06); seg(tB, tC, fr * 0.96);
  const tb = ball(fr * 1.2, mat); tb.position.set(tB[0], tB[1], tB[2]); g.add(tb);
  return g;
}

// ------------------------------------------------------------- the factory
export function buildFighter(spec) {
  const S = {
    h: 1.8, bulk: 1, chestSX: 1.18, depthSZ: 0.66,
    torsoProfile: PROFILES.torsoAthletic, pelvisProfile: PROFILES.pelvis,
    torsoMat: null, pelvisMat: null,
    armMatU: null, armMatF: null, legMatU: null, legMatF: null,
    headMat: null, handMat: null, footMat: null, jointMat: null,
    limbR: { arm: 0.046, fore: 0.040, thigh: 0.078, shin: 0.056 },
    limbL: { upperArm: 0.30, foreArm: 0.28, thigh: 0.46, shin: 0.44 },
    shoulderW: 0.42, hipW: 0.21, headR: 0.112, neck: 0.05,
    jointScale: 1.12, handGeo: 'fist', footLen: 0.24,
    handScale: 1, gripRad: 0.016, handGeoL: null, handGeoR: null, gripRadL: null, gripRadR: null,
    ...spec,
  };
  const k = S.h / 1.8;
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.96 * k; root.add(hips);
  const jm = S.jointMat;

  const pelvis = lathe(S.pelvisProfile.map(([y, r]) => [y * k, r * S.bulk * k]), S.pelvisMat || S.torsoMat, { sx: S.chestSX * 0.92, sz: S.depthSZ + 0.08 });
  hips.add(pelvis);

  const chest = new THREE.Group(); chest.position.y = 0.04 * k; hips.add(chest);
  const torso = lathe(S.torsoProfile.map(([y, r]) => [y * k, r * S.bulk * k]), S.torsoMat, { sx: S.chestSX, sz: S.depthSZ });
  chest.add(torso);
  const torsoTop = 0.60 * k;

  const head = new THREE.Group(); head.position.y = torsoTop + S.neck * k; chest.add(head);
  if (!S.noHead) {
    const skull = ball(S.headR * k, S.headMat, 0.92, 1.08, 0.98, 22, 18);
    skull.position.y = S.headR * 0.92 * k; head.add(skull);
    const neckM = cyl(S.headR * 0.42 * k, S.headR * 0.5 * k, S.neck * k + 0.03, S.headMat, 10);
    neckM.position.y = -0.01; head.add(neckM);
  }

  function arm(side) { // side: +1 = character's left (+X local)
    const sh = new THREE.Group();
    sh.position.set(side * (S.shoulderW / 2) * S.bulk * k, torsoTop - 0.09 * k, 0);
    chest.add(sh);
    const up = limb(S.limbL.upperArm * k, S.limbR.arm * S.bulk * k, S.limbR.fore * S.bulk * k, S.armMatU, jm, S.jointScale);
    sh.add(up.grp);
    const el = up.end;
    const fo = limb(S.limbL.foreArm * k, S.limbR.fore * S.bulk * k, S.limbR.fore * 0.82 * k, S.armMatF, jm, S.jointScale);
    el.add(fo.grp);
    const hand = fo.end;
    const hType = (side > 0 ? S.handGeoL : S.handGeoR) || S.handGeo;
    const hRad = (side > 0 ? S.gripRadL : S.gripRadR) ?? S.gripRad;
    hand.add(buildHand(S.handMat, { type: hType, side, S: k * S.handScale, gripRad: hRad }));
    return { sh, el, hand };
  }
  function leg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * (S.hipW / 2) * S.bulk * k, -0.03 * k, 0);
    hips.add(hip);
    const th = limb(S.limbL.thigh * k, S.limbR.thigh * S.bulk * k, S.limbR.shin * S.bulk * k, S.legMatU, jm, S.jointScale);
    hip.add(th.grp);
    const knee = th.end;
    const sn = limb(S.limbL.shin * k, S.limbR.shin * S.bulk * k, S.limbR.shin * 0.8 * k, S.legMatF, jm, S.jointScale);
    knee.add(sn.grp);
    const foot = sn.end;
    const f = ball(0.078 * k, S.footMat, 0.62, 0.34, 1.55, 12, 10);
    f.position.set(0, -0.030 * k, S.footLen * 0.30 * k);
    foot.add(f);
    return { hip, knee, foot };
  }
  const aL = arm(1), aR = arm(-1), lL = leg(1), lR = leg(-1);
  root.add(blobShadow(0.52 * k * S.bulk));
  const rig = {
    root, hips, chest, head,
    shL: aL.sh, elL: aL.el, handL: aL.hand,
    shR: aR.sh, elR: aR.el, handR: aR.hand,
    hipL: lL.hip, kneeL: lL.knee, footL: lL.foot,
    hipR: lR.hip, kneeR: lR.knee, footR: lR.foot,
    spec: S, k,
  };
  return rig;
}

// Pose = rotation tables per pivot (gta1 pose-state-machine method).
// Keys: hips, chest, head, shL, elL, shR, elR, hipL, kneeL, hipR, kneeR,
// handL, handR — each [rx, ry, rz]; rootY drops the whole fighter (crouch).
export function applyPose(rig, pose = {}) {
  const set = (g, a) => { if (a) g.rotation.set(a[0] || 0, a[1] || 0, a[2] || 0); };
  set(rig.hips, pose.hips); set(rig.chest, pose.chest); set(rig.head, pose.head);
  set(rig.shL, pose.shL); set(rig.elL, pose.elL);
  set(rig.shR, pose.shR); set(rig.elR, pose.elR);
  set(rig.hipL, pose.hipL); set(rig.kneeL, pose.kneeL);
  set(rig.hipR, pose.hipR); set(rig.kneeR, pose.kneeR);
  set(rig.handL, pose.handL); set(rig.handR, pose.handR);
  set(rig.footL, pose.footL); set(rig.footR, pose.footR);
  if (pose.rootY) rig.hips.position.y += pose.rootY;
  if (pose.rootPos) rig.root.position.set(pose.rootPos[0], pose.rootPos[1] || 0, pose.rootPos[2] || 0);
}

export function countTris(root) {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) { const g = o.geometry; n += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return Math.round(n);
}
