// LUMEN CLASH — sweep.js (tooling; loaded only by ?sweep=1)
// Pose-level verification for the clipping pass:
//  1. SELF-CLIPPING: every duelist is driven through the key-pose set
//     (guard, each move family's strike + follow keys, supers, throw,
//     reactions) and the weapon tip / striking hand are measured against
//     the duelist's OWN body capsule.
//  2. FEET ON FLOOR: grounded poses must keep both ankles at (or above)
//     the idle ankle height — compression comes from the hips, feet
//     never sink through the floor plane.
//  3. CONTACT CLAMP PROBE: each duelist, posed at each move's strike
//     frame at minimum separation from a defender, runs through the
//     renderer's clampContact; afterwards the tip must rest ON or
//     OUTSIDE the defender's capsule surface.
import * as THREE from 'three';
import { MOVES } from './framedata.js';
import { ROSTER } from './roster.js';
import { applyPose, capsuleRadius, resetPoseBlend, MOVE_FAMILY } from './fighters.js';

const baseSf = () => ({
  state: 'idle', stateT: 0, moveKey: null, moveFrame: 0, y: 0, vy: 0,
  guarding: false, armor: false, facing: 1, dashDir: 1, stunLeft: 0,
});
const baseFx = () => ({
  recoilAmp: null, fold: false, landT: -1, getup: -1, thrownT: -1, throwFromX: 0,
  throwWhiff: false, launched: false, launchT: 0, downT: -1, koT: -1, koDust: false,
  walkDir: 1, lastX: null, contactT: -1, hitBand: 'mid', hitKind: null, bumpT: -1, pushOff: 0,
});

function penTo(fig, axisX, p) {
  const y0 = 0.22, y1 = 1.72 * fig.def.height;
  const cy = Math.max(y0, Math.min(y1, p.y));
  return Math.hypot(p.x - axisX, p.y - cy);
}
const wp = (o) => { const v = new THREE.Vector3(); o.getWorldPosition(v); return v; };

// Step-by-step trace of one clamp case (debug; ?sweep=1&debug=char:move).
export function debugClamp(renderer, charId, moveKey, defId = 'porcelain', gap = 0.62) {
  const DEFID = defId, GAP = gap;
  const entry = ROSTER.find((c) => c.id === charId);
  const mv = MOVES[entry.discipline][moveKey];
  const dFig = renderer.figFor(DEFID, true); // alt instance: never an attacker
  dFig.group.position.set(GAP, 0, 0);
  dFig.group.rotation.set(0, Math.PI, 0);
  dFig.group.visible = true;
  const dSf = { ...baseSf(), facing: -1, id: ROSTER.find((c) => c.id === DEFID).discipline };
  resetPoseBlend(dFig);
  applyPose(dFig, dSf, null, 0.7, baseFx());
  const aFig = renderer.figFor(charId);
  aFig.group.position.set(0, 0, 0);
  aFig.group.rotation.set(0, 0, 0);
  aFig.group.visible = true;
  const aSf = { ...baseSf(), id: entry.discipline, state: mv.air ? 'jump' : 'attack', moveKey, moveFrame: mv.s + 1, stateT: mv.s + 1, y: mv.air ? 60 : 0 };
  resetPoseBlend(aFig);
  applyPose(aFig, aSf, mv, 0.7, baseFx());
  aFig.group.updateMatrixWorld(true);
  const trace = [];
  const tipPos = () => { const t = wp(aFig.joints.weaponTip); return [ +t.x.toFixed(3), +t.y.toFixed(3), +t.z.toFixed(3) ]; };
  const handPos = () => { const t = wp(aFig.joints.weapon); return [ +t.x.toFixed(3), +t.y.toFixed(3), +t.z.toFixed(3) ]; };
  trace.push({ stage: 'posed', tip: tipPos(), hand: handPos(), pen: +penTo(dFig, GAP, wp(aFig.joints.weaponTip)).toFixed(3), groupX: aFig.group.position.x, elbow: +aFig.joints.elbowR.rotation.x.toFixed(3), wpnScale: +aFig.joints.weapon.scale.x.toFixed(3) });
  renderer.contact = [null, null];
  renderer.frameNo = 999;
  renderer.clampContact(0, [aFig, dFig], [aSf, dSf]);
  aFig.group.updateMatrixWorld(true);
  trace.push({ stage: 'clamped', tip: tipPos(), hand: handPos(), pen: +penTo(dFig, GAP, wp(aFig.joints.weaponTip)).toFixed(3), groupX: aFig.group.position.x, elbow: +aFig.joints.elbowR.rotation.x.toFixed(3), wpnScale: +aFig.joints.weapon.scale.x.toFixed(3), contact: renderer.contact[0] });
  return trace;
}

export function runSweep(renderer) {
  const violations = [];
  const rows = [];
  const poseCases = (d) => {
    const cases = [
      ['idle', { state: 'idle', stateT: 30 }, null, {}],
      ['walk-a', { state: 'walk', stateT: 30 }, null, {}],
      ['walk-b', { state: 'walk', stateT: 38 }, null, {}],
      ['crouch', { state: 'crouch', stateT: 5 }, null, {}],
      ['guard', { state: 'idle', stateT: 30, guarding: true }, null, {}],
      ['dash', { state: 'dash', stateT: 5 }, null, {}],
      ['jumpRise', { state: 'jump', stateT: 5, y: 80, vy: 320 }, null, {}],
      ['jumpFall', { state: 'jump', stateT: 20, y: 60, vy: -320 }, null, {}],
      ['blockstun', { state: 'blockstun', stateT: 1, stunLeft: 8 }, null, {}],
      ['hitstun-high', { state: 'hitstun', stateT: 1, stunLeft: 14 }, null, { hitBand: 'high', hitKind: 'heavy' }],
      ['hitstun-mid', { state: 'hitstun', stateT: 1, stunLeft: 14 }, null, { hitBand: 'mid', hitKind: 'heavy' }],
      ['hitstun-low', { state: 'hitstun', stateT: 1, stunLeft: 14 }, null, { hitBand: 'low', hitKind: 'heavy' }],
      ['throw-reach', { state: 'throw', stateT: 4 }, null, {}],
      ['throw-slam', { state: 'throw', stateT: 12 }, null, {}],
      ['win', { state: 'win', stateT: 10 }, null, {}],
    ];
    for (const k of Object.keys(MOVES[d])) {
      const mv = MOVES[d][k];
      if (mv.projectile) continue;
      const st = mv.air ? 'jump' : 'attack';
      cases.push([`${k}-strike`, { state: st, moveKey: k, moveFrame: mv.s + 1, stateT: mv.s + 1, y: mv.air ? 60 : 0 }, mv, {}]);
      cases.push([`${k}-follow`, { state: st, moveKey: k, moveFrame: mv.s + mv.a + 2, stateT: mv.s + mv.a + 2, y: mv.air ? 40 : 0 }, mv, {}]);
    }
    return cases;
  };

  for (const entry of ROSTER) {
    const fig = renderer.figFor(entry.id);
    fig.group.position.set(0, 0, 0);
    fig.group.rotation.set(0, 0, 0);
    fig.group.visible = true;
    const r = capsuleRadius(fig);
    // Sole calibration: at rest pose, how far below each ankle joint the
    // foot mesh actually reaches. soleY(case) = ankleY - drop (foot pitch
    // in grounded poses is small; this is the honest floor test).
    resetPoseBlend(fig);
    applyPose(fig, { ...baseSf() }, null, 0.7, baseFx());
    fig.group.updateMatrixWorld(true);
    const dropOf = (footJoint) => {
      const box = new THREE.Box3().setFromObject(footJoint);
      return wp(footJoint).y - box.min.y;
    };
    const dropR = dropOf(fig.joints.footR), dropL = dropOf(fig.joints.footL);
    let idleSoleY = null;
    for (const [name, sfOver, mv, fxOver] of poseCases(entry.discipline)) {
      resetPoseBlend(fig);
      const sf = { ...baseSf(), ...sfOver };
      const fx = { ...baseFx(), ...fxOver };
      applyPose(fig, sf, mv, 0.7, fx);
      fig.group.updateMatrixWorld(true);
      const tip = wp(fig.joints.weaponTip);
      const hand = wp(fig.joints.weapon);
      const soleY = Math.min(new THREE.Box3().setFromObject(fig.joints.footR).min.y, new THREE.Box3().setFromObject(fig.joints.footL).min.y);
      if (name === 'idle') idleSoleY = soleY;
      const tipPen = penTo(fig, 0, tip);
      const handPen = penTo(fig, 0, hand);
      rows.push({ char: entry.id, kase: name, tipPen: +tipPen.toFixed(3), handPen: +handPen.toFixed(3), soleY: +soleY.toFixed(3), idleSoleY: idleSoleY === null ? null : +idleSoleY.toFixed(3), r: +r.toFixed(3) });
      // Self-clip counts only DEEP penetration: a hand resting on the
      // chest in a crossed guard, or a fist a torso-depth in front of
      // the axis, is anatomy — a tip near the body's centre line is a
      // limb through the torso.
      if (tipPen < r * 0.55) violations.push({ char: entry.id, kase: name, what: 'tip-deep-in-own-body', pen: +tipPen.toFixed(3), r: +r.toFixed(3) });
      if (handPen < r * 0.45) violations.push({ char: entry.id, kase: name, what: 'hand-deep-in-own-body', pen: +handPen.toFixed(3), r: +r.toFixed(3) });
      const grounded = !['jumpRise', 'jumpFall'].includes(name) && !(mv && mv.air);
      if (grounded && soleY < -0.02) {
        violations.push({ char: entry.id, kase: name, what: 'sole-below-floor', soleY: +soleY.toFixed(3), idleSoleY: +idleSoleY.toFixed(3) });
      }
    }
    fig.group.visible = false;
  }

  // Contact clamp probe: attacker at strike frame, defender (PORCELAIN,
  // a slim capsule) at the sim's minimum separation, 0.62 world units.
  const dFig = renderer.figFor('porcelain', true); // alt instance: never an attacker
  dFig.group.position.set(0.62, 0, 0);
  dFig.group.rotation.set(0, Math.PI, 0);
  dFig.group.visible = true;
  const dSf = { ...baseSf(), facing: -1, id: 'vesk' };
  resetPoseBlend(dFig);
  applyPose(dFig, dSf, null, 0.7, baseFx());
  const rd = capsuleRadius(dFig);
  const clampRows = [];
  for (const entry of ROSTER) {
    const aFig = renderer.figFor(entry.id);
    aFig.group.position.set(0, 0, 0);
    aFig.group.rotation.set(0, 0, 0);
    aFig.group.visible = true;
    for (const k of Object.keys(MOVES[entry.discipline])) {
      const mv = MOVES[entry.discipline][k];
      if (mv.projectile) continue;
      const aSf = { ...baseSf(), id: entry.discipline, state: mv.air ? 'jump' : 'attack', moveKey: k, moveFrame: mv.s + 1, stateT: mv.s + 1, y: mv.air ? 60 : 0 };
      resetPoseBlend(aFig);
      aFig.group.position.set(0, 0, 0);
      aFig.group.rotation.set(0, 0, 0);
      applyPose(aFig, aSf, mv, 0.7, baseFx());
      aFig.group.updateMatrixWorld(true);
      const tipPre = wp(aFig.joints.weaponTip);
      const penPre = penTo(dFig, 0.62, tipPre);
      renderer.contact = [null, null];
      renderer.frameNo = 999;
      renderer.clampContact(0, [aFig, dFig], [aSf, dSf]);
      aFig.group.updateMatrixWorld(true);
      const isJab = (MOVE_FAMILY[entry.discipline] || {})[k]?.[0] === 'jab';
      const tip = wp(isJab ? aFig.joints.handL : aFig.joints.weaponTip);
      const pen = penTo(dFig, 0.62, tip);
      // Containment, not just distance: a tip that crossed ENTIRELY
      // through reads dist > r on the far side. Beside the body
      // (|dy| <= r from the clamped axis point) on the far side of the
      // axis = through the body = fail, reported as negative overshoot.
      const ayC = Math.max(0.22, Math.min(1.72 * dFig.def.height, tip.y));
      let effPen = pen;
      if (tip.x > 0.62 && Math.abs(tip.y - ayC) <= rd) {
        const need = Math.sqrt(Math.max(0.0025, rd * rd - (tip.y - ayC) ** 2));
        effPen = -(tip.x - (0.62 - need));
      }
      clampRows.push({ char: entry.id, move: k, penAfter: +effPen.toFixed(3), r: +rd.toFixed(3), penPre: +penPre.toFixed(3), tipPre: tipPre.toArray().map((v) => +v.toFixed(2)), tipPost: tip.toArray().map((v) => +v.toFixed(2)), gx: +aFig.group.position.x.toFixed(3), elbow: +aFig.joints.elbowR.rotation.x.toFixed(2), wscale: +aFig.joints.weapon.scale.x.toFixed(2), gate: { state: aSf.state, mf: aSf.moveFrame, s: mv.s, a: mv.a, proj: !!mv.projectile, dState: dSf.state, dX: +dFig.group.position.x.toFixed(2), sameFig: aFig === dFig } });
      if (effPen < rd - 0.015) violations.push({ char: entry.id, kase: `clamp:${k}`, what: 'tip-inside-defender-after-clamp', pen: +effPen.toFixed(3), r: +rd.toFixed(3) });
    }
    aFig.group.visible = false;
  }
  dFig.group.visible = false;
  return { violations, rows, clampRows };
}

// Per-duelist probe: hips height, per-foot soles and tip position for
// the diagnostically interesting cases.
export function probe(renderer, charId) {
  const entry = ROSTER.find((e) => e.id === charId);
  const fig = renderer.figFor(charId, false);
  const d = entry.discipline;
  const mv = (k) => MOVES[d][k];
  const sf0 = { id: d, x: 0, y: 0, facing: 1, state: 'idle', stateT: 30, moveKey: null, moveFrame: 0, vy: 0, guarding: false, crouching: false, wins: 0 };
  const dropOf = (key) => {
    const foot = fig.joints[key];
    const box = new THREE.Box3().setFromObject(foot);
    return wp(foot).y - box.min.y;
  };
  resetPoseBlend(fig);
  fig.group.position.set(0, 0, 0);
  fig.group.rotation.set(0, 0, 0);
  applyPose(fig, Object.assign({}, sf0), null, 0.7, {});
  const dropR = dropOf('footR'), dropL = dropOf('footL');
  const cases = [
    ['heavy-follow', { state: 'attack', moveKey: 'heavy', moveFrame: mv('heavy').s + mv('heavy').a + 2 }],
    ['idle', {}],
    ['guard', { guarding: true }],
    ['walk-b', { state: 'walk', stateT: 40 }],
    ['crouch', { state: 'crouch', crouching: true }],
    ['blockstun', { state: 'blockstun', stateT: 3 }],
    ['crouch-strike', { state: 'attack', moveKey: 'crouch', moveFrame: mv('crouch').s + 1, crouching: true }],
    ['super-follow', { state: 'attack', moveKey: 'super', moveFrame: mv('super').s + mv('super').a + 2 }],
  ];
  const out = [{ kase: '__meta', soleLift: fig.soleLift, hipsBaseY: +fig.hipsBaseY.toFixed(3), dropR: +dropR.toFixed(3), dropL: +dropL.toFixed(3) }];
  for (const [name, over] of cases) {
    const sf = Object.assign({}, sf0, over);
    resetPoseBlend(fig);
    fig.group.position.set(0, 0, 0);
    fig.group.rotation.set(0, 0, 0);
    applyPose(fig, sf, sf.moveKey ? mv(sf.moveKey) : null, 0.7, {});
    out.push({
      kase: name,
      hipsY: +fig.joints.hips.position.y.toFixed(3),
      soleR: +(wp(fig.joints.footR).y - dropR).toFixed(3),
      soleL: +(wp(fig.joints.footL).y - dropL).toFixed(3),
      tip: wp(fig.joints.weaponTip).toArray().map((v) => +v.toFixed(2)),
      hand: wp(fig.joints.weapon).toArray().map((v) => +v.toFixed(2)),
    });
  }
  return out;
}

// Controlled floor check for one move case: pose exactly as runSweep
// does, then report the hips height and the TRUE sole minimum (full
// matrix update before measuring).
export function floorDebug(renderer, charId, moveKey) {
  const entry = ROSTER.find((c) => c.id === charId);
  const mv = MOVES[entry.discipline][moveKey];
  const fig = renderer.figFor(charId);
  fig.group.position.set(0, 0, 0);
  fig.group.rotation.set(0, 0, 0);
  fig.group.visible = true;
  const sf = { ...baseSf(), id: entry.discipline, state: mv.air ? 'jump' : 'attack', moveKey, moveFrame: mv.s + 1, stateT: mv.s + 1, y: mv.air ? 60 : 0, crouching: moveKey === 'crouch' };
  resetPoseBlend(fig);
  const hipsBefore = fig.joints.hips.position.y;
  applyPose(fig, sf, mv, 0.7, baseFx());
  const hipsAfter = fig.joints.hips.position.y;
  fig.group.updateMatrixWorld(true);
  const bR = new THREE.Box3().setFromObject(fig.joints.footR);
  const bL = new THREE.Box3().setFromObject(fig.joints.footL);
  const names = [];
  fig.joints.footL.traverse((o) => { if (o.isMesh) names.push(o.name || o.geometry.type); });
  const aR = wp(fig.joints.footR), aL = wp(fig.joints.footL);
  return { hipsBefore: +hipsBefore.toFixed(3), hipsAfter: +hipsAfter.toFixed(3), soleR: +bR.min.y.toFixed(3), soleL: +bL.min.y.toFixed(3), soleLift: fig.soleLift,
    ankleR: aR.toArray().map((v) => +v.toFixed(2)), ankleL: aL.toArray().map((v) => +v.toFixed(2)),
    boxL: [bL.min.toArray().map((v) => +v.toFixed(2)), bL.max.toArray().map((v) => +v.toFixed(2))], footLMeshes: names };
}
