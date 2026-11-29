// LUMEN CLASH — clips.js
// Motion-evidence directors: deterministic staged scenarios that drive the
// REAL match sim with scripted providers (same method as shots.js), used by
// main.js ?clip=NAME mode and recorded by tools/capture.py. Nothing here
// touches sim numbers; directors only choose inputs (and, like stageSuper,
// stage meter/hp before the action starts).
import { Match } from './sim.js';
import { aiProvider } from './ai.js';

function skipIntro(match) {
  if (match.phase === 'intro') { match.phase = 'fight'; match.phaseT = 0; }
  return match;
}
const passive = () => ({ axis: 0, crouch: false, pressed: [] });
const gap = (match) => Math.abs(match.fighters[1].x - match.fighters[0].x);
const toward = (match, i) => Math.sign(match.fighters[1 - i].x - match.fighters[i].x);
const actionable = (f) => f.state === 'idle' || f.state === 'walk' || f.state === 'crouch';

// (a) EXCHANGE — BRASA vs VESK: a light that lands, a heavy that gets BLOCKED,
// then VESK's light PUNISHES the heavy's recovery, then BRASA's Barge special.
function clipExchange(seed) {
  const match = skipIntro(new Match('brasa', 'vesk', 'promenade', seed));
  let stage = 0;
  let sawAttack = false;
  const p1 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const b = match.fighters[0], v = match.fighters[1];
    if (stage === 0) { out.axis = toward(match, 0); if (gap(match) <= 100) stage = 1; }
    else if (stage === 1) { if (actionable(b)) { out.pressed.push('light'); stage = 2; } }
    else if (stage === 2) { if (b.state === 'idle' && v.state === 'idle') stage = 3; }
    else if (stage === 3) {
      // Kiln Maul is an OVERHEAD (stand-guard only) with 16f startup: in the
      // open field a guarding VESK retreats out of its range before it lands
      // (verified by trace). BRASA first walks her to the corner — pushbox
      // carries her — and only then commits.
      if (gap(match) > 112 || match.fighters[1].x < 380) out.axis = toward(match, 0);
      else if (actionable(b)) { out.pressed.push('heavy'); stage = 4; sawAttack = false; }
    }
    else if (stage === 4) { /* VESK's side drives the punish */ }
    else if (stage === 5) { if (b.state === 'idle' && v.state === 'idle') stage = 6; }
    else if (stage === 6) {
      if (gap(match) > 118) out.axis = toward(match, 0);
      else if (actionable(b)) { out.pressed.push('special'); stage = 7; sawAttack = false; }
    }
    return out;
  };
  const p2 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const b = match.fighters[0], v = match.fighters[1];
    if (stage === 0) out.axis = toward(match, 1);
    else if (stage === 3) {
      // Stand ground until BRASA commits, then hold away = guard.
      if (b.state === 'attack') out.axis = -toward(match, 1);
    }
    else if (stage === 4) {
      out.axis = -toward(match, 1); // stand-guard (the maul is an overhead)
      if (v.state === 'blockstun') sawAttack = true;
      if (sawAttack && actionable(v) && b.state === 'attack') {
        // Blocker is free while BRASA is still in heavy recovery: punish.
        if (gap(match) > 105) out.axis = toward(match, 1);
        else { out.pressed.push('light'); stage = 5; }
      } else if (sawAttack && b.state === 'idle' && actionable(v)) {
        stage = 5; // blocked but the window closed — move on
      } else if (!sawAttack && b.state === 'idle') {
        stage = 3; // heavy whiffed anyway — set it up again
      }
    }
    return out;
  };
  return {
    match, providers: [p1, p2], label: 'CLIP — EXCHANGE', tier: 'SCRIPTED',
    maxFrames: 60 * 7,
    done: (m, frames) => stage === 7 && m.fighters[0].state === 'idle' && frames > 200,
  };
}

// (b) SUPER — ORIN's REFRACTION CAGE: activation (meter staged, as in
// stageSuper), TALLOW holds guard, the cage connects.
function clipSuper(seed) {
  const match = skipIntro(new Match('orin', 'tallow', 'foundry', seed));
  let stage = 0;
  let superAt = -1;
  const p1 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const o = match.fighters[0];
    if (stage === 0) { out.axis = toward(match, 0); if (gap(match) <= 105) stage = 1; }
    else if (stage === 1) {
      if (actionable(o)) { o.meter = 100; out.pressed.push('super'); stage = 2; superAt = match.frame; }
    }
    return out;
  };
  const p2 = () => {
    // TALLOW stands his ground and takes the cage — a clean activation + hit
    // showcase (a guarding dummy blocked all but one tick in testing).
    return { axis: 0, crouch: false, pressed: [] };
  };
  return {
    match, providers: [p1, p2], label: 'CLIP — SUPER', tier: 'SCRIPTED',
    maxFrames: 60 * 6,
    done: (m, frames) => stage === 2 && m.fighters[0].state === 'idle' && frames > superAt + 110,
  };
}

// (c) KO — VESK (BEACON) finishes TALLOW (SPARK) on the rooftops: final hit,
// fall, winner. TALLOW starts hurt (director staging, as in stageKO).
function clipKO(seed) {
  const match = skipIntro(new Match('vesk', 'tallow', 'rooftops', seed));
  match.fighters[1].hp = 200;
  const ai1 = aiProvider('BEACON', seed * 3 + 1);
  const ai2 = aiProvider('SPARK', seed * 5 + 2);
  let forced = false;
  const p1 = (m, i) => {
    if (!forced && m.frame > 300 && m.phase === 'fight') {
      m.fighters[1].hp = Math.min(m.fighters[1].hp, 25);
      forced = true;
    }
    return ai1(m, i);
  };
  return {
    match, providers: [p1, (m, i) => ai2(m, i)], label: 'CLIP — K.O.', tier: 'BEACON vs SPARK',
    maxFrames: 60 * 9,
    done: (m) => m.phase === 'roundEnd' && m.phaseT > 55,
  };
}

// (d) MOVEMENT — BRASA performs: idle, walk in, walk back, dash, jump, crouch.
// VESK stands passive across the stage.
function clipMovement(seed) {
  const match = skipIntro(new Match('brasa', 'vesk', 'promenade', seed));
  const p1 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const f = match.frame;
    if (f >= 40 && f < 86) out.axis = 1;
    else if (f >= 86 && f < 116) out.axis = -1;
    else if (f === 116) out.pressed.push('dashRight');
    else if (f === 151) out.pressed.push('up');
    else if (f >= 206 && f < 241) out.crouch = true;
    return out;
  };
  return {
    match, providers: [p1, passive], label: 'CLIP — MOVEMENT', tier: '',
    maxFrames: 300,
    done: (m, frames) => frames >= 290,
  };
}

// (e) BOLT — ORIN's PRISM BOLT (v2.1 defect-3 evidence): cast at spawn
// range against a passive TALLOW. The sim spawns the projectile on the
// special's first frame; at 520 px/s it crosses the ~320 px gap in ~31
// steps, so the flight spans ~15 captured frames before it connects.
function clipBolt(seed) {
  const match = skipIntro(new Match('orin', 'tallow', 'promenade', seed));
  let stage = 0;
  let castAt = -1;
  const p1 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const o = match.fighters[0];
    if (stage === 0) { if (actionable(o)) { out.pressed.push('special'); stage = 1; castAt = match.frame; } }
    return out;
  };
  return {
    match, providers: [p1, passive], label: 'CLIP — PRISM BOLT', tier: 'SCRIPTED',
    maxFrames: 60 * 4,
    done: (m, frames) => stage === 1 && frames > castAt + 130,
  };
}

// (f) THROW — BRASA's standing throw on a passive VESK (v2.1 evidence for
// the throw-arc claim): the sim teleports the defender 120 px; the render
// eases it into an arc, then down + get-up play out.
function clipThrow(seed) {
  const match = skipIntro(new Match('brasa', 'vesk', 'promenade', seed));
  let stage = 0;
  let throwAt = -1;
  const p1 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const b = match.fighters[0];
    // TUNING.throwRange is 70 and the separation clamp holds the gap at 62:
    // press only once BRASA is walking into VESK at <=66, so the range
    // check at throwStartup+1 (gap still ~62-66) lands instead of whiffing.
    if (stage === 0) { out.axis = toward(match, 0); if (gap(match) <= 66) stage = 1; }
    else if (stage === 1) { if (actionable(b)) { out.pressed.push('throw'); stage = 2; throwAt = match.frame; } }
    return out;
  };
  return {
    match, providers: [p1, passive], label: 'CLIP — THROW', tier: 'SCRIPTED',
    maxFrames: 60 * 5,
    done: (m, frames) => stage === 2 && frames > throwAt + 140,
  };
}

// (g) LAUNCH — BRASA's KILNFALL (the game's only launcher) on a passive
// TALLOW (v2.1 evidence for the launcher claim): launch tumble, floor
// bounce on landing, get-up. Meter staged, as in clipSuper.
function clipLaunch(seed) {
  const match = skipIntro(new Match('brasa', 'tallow', 'foundry', seed));
  let stage = 0;
  let superAt = -1;
  const p1 = () => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const b = match.fighters[0];
    if (stage === 0) { out.axis = toward(match, 0); if (gap(match) <= 135) stage = 1; }
    else if (stage === 1) { if (actionable(b)) { b.meter = 100; out.pressed.push('super'); stage = 2; superAt = match.frame; } }
    return out;
  };
  return {
    match, providers: [p1, passive], label: 'CLIP — LAUNCHER', tier: 'SCRIPTED',
    maxFrames: 60 * 6,
    done: (m, frames) => stage === 2 && frames > superAt + 170,
  };
}

export function stageClip(name, seed = 1) {
  if (name === 'exchange') return clipExchange(seed);
  if (name === 'super') return clipSuper(seed);
  if (name === 'ko') return clipKO(seed);
  if (name === 'movement') return clipMovement(seed);
  if (name === 'bolt') return clipBolt(seed);
  if (name === 'throw') return clipThrow(seed);
  if (name === 'launch') return clipLaunch(seed);
  return null;
}
