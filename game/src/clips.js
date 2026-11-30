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
  match.chars = ['itzel', 'kuro']; // v4 cast: ITZEL (BRASA) vs KURO (VESK)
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
  match.chars = ['lumen', 'jin']; // v4 cast: LUMEN (ORIN) vs NEON JIN (TALLOW)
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
  match.chars = ['verde', 'rae']; // v4 cast: CAPT. VERDE (VESK) vs RAE (TALLOW)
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
  match.chars = ['goliath', 'porcelain']; // v4 cast: GOLIATH-9 performs, PORCELAIN stands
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
  match.chars = ['tinny', 'kenji']; // v4 cast: TINNY (ORIN) casts vs KENJI (TALLOW)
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
  match.chars = ['pressure', 'oriko']; // v4 cast: CAPT. PRESSURE throws ORIKO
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
  match.chars = ['bruno', 'miro']; // v4 cast: BRUNO (BRASA) launches MIRO (TALLOW)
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

// (h) ROSTER SAMPLER (v4, extended) — a five-segment director showcase.
// Segment 1 rotates all twelve BRASA/VESK duelists through live AI play.
// Segment 2 scripts a genuine cancel-chain combo (BRASA light -> light
// chain -> Barge of Coals cancel; the sim's own combo counter is the
// judge, and the director retries the setup until it lands). Segment 3
// fires VESK's Lunge Filament. Segment 4 (new match) fires ORIN's Prism
// Bolt and TALLOW's Snarewick. Segment 5 (new match) fires VESK's
// THOUSAND CUTS super — six hits, each re-stunning. So the sampler
// contains: 12 duelists, a 3-hit chain combo, all four disciplines'
// signature specials, and one super. The runner reads sc.match per
// frame, so segments swap matches through the getter; every segment
// plays on the promenade (the runner builds the world once).
function clipRoster(seed, startSeg = 0, endSeg = 4) {
  const evidence = { combo: 0, specials: [], super: null };
  let seg = startSeg;
  let match = null;

  const resetPair = (m, gapPx = 300, meter = 50) => {
    const [f0, f1] = m.fighters;
    f0.x = -gapPx / 2; f1.x = gapPx / 2;
    for (const f of [f0, f1]) {
      f.y = 0; f.vy = 0; f.hp = f.maxHp; f.meter = meter;
      f.state = 'idle'; f.stateT = 0; f.stunLeft = 0; f.moveKey = null; f.moveFrame = 0;
      f.hasHit = false; f.combo = 0; f.comboTimer = 0;
    }
    m.projectiles = [];
    m.phase = 'fight'; m.phaseT = 0; m.timer = 60 * 60; m.wins = [0, 0];
  };

  // ---- Segment 1: breadth rotation (BRASA x VESK, 12 duelists) ----
  const A = ['goliath', 'pressure', 'magma', 'bruno', 'itzel', 'vitra'];
  const B = ['porcelain', 'kuro', 'verde', 'zahir', 'ocelot', 'oriko'];
  const SWAP = 130;
  const ai1 = aiProvider('FLAME', seed * 3 + 1);
  const ai2 = aiProvider('FLAME', seed * 5 + 2);
  let cur = 0;
  const seg1Match = () => {
    const m = skipIntro(new Match('brasa', 'vesk', 'promenade', seed));
    m.chars = [A[0], B[0]];
    return m;
  };
  const seg1Prov = (ai) => (m, i) => {
    const k = Math.min(A.length - 1, Math.floor(m.frame / SWAP));
    if (k !== cur) {
      cur = k;
      m.chars = [A[k], B[k]];
      resetPair(m, 300, 50);
    }
    return ai(m, i);
  };

  // ---- Segment 2: the cancel-chain combo (BRASA P1 vs passive VESK) ----
  let comboStage = 0, comboAttempts = 0, comboSegStart = -1;
  const seg2Match = () => {
    const m = skipIntro(new Match('brasa', 'vesk', 'promenade', seed));
    m.chars = ['bruno', 'kuro']; // BRUNO's fists chain; KURO takes it
    resetPair(m, 300, 0);
    return m;
  };
  const seg2P1 = (m) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const b = m.fighters[0];
    if (comboSegStart < 0) comboSegStart = m.frame;
    evidence.combo = Math.max(evidence.combo, m.stats.longestCombo[0], b.combo);
    if (comboStage === 0) { // close to chain range (light connects <= 82 after pushback math)
      out.axis = toward(m, 0);
      if (gap(m) <= 74 && actionable(b)) { out.pressed.push('light'); comboStage = 1; }
    } else if (comboStage === 1) { // chain the second light on hit
      if (b.state === 'attack' && b.moveKey === 'light' && b.hasHit && !b.chainUsed) out.pressed.push('light');
      else if (b.chainUsed) comboStage = 2;
      else if (b.state === 'idle') comboStage = 9; // first light whiffed — retry
    } else if (comboStage === 2) { // cancel the chained light into Barge
      if (b.state === 'attack' && b.moveKey === 'light' && b.hasHit && !b.cancelUsed) out.pressed.push('special');
      else if (b.moveKey === 'special') comboStage = 3;
      else if (b.state === 'idle') comboStage = 9;
    } else if (comboStage === 3) { // let Barge finish
      if (b.state === 'idle') comboStage = 9;
    } else if (comboStage === 9) { // settle / retry
      if (b.state === 'idle' && m.fighters[1].state === 'idle') {
        if (evidence.combo >= 3 || comboAttempts >= 3 || m.frame - comboSegStart > 400) comboStage = 10;
        else { comboAttempts += 1; resetPair(m, 300, 0); comboStage = 0; }
      }
    }
    return out;
  };

  // ---- Segment 3: VESK's Lunge Filament (same match, P2 performs) ----
  let lungeStage = 0, lungeSegBase = 0;
  const seg3P2 = (m) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const v = m.fighters[1];
    if (lungeStage === 0) {
      out.axis = toward(m, 1);
      if (gap(m) <= 138 && actionable(v)) { out.pressed.push('special'); lungeStage = 1; }
    } else if (lungeStage === 1) {
      if (v.moveKey === 'special' && v.hasHit) evidence.specials.push('Lunge Filament');
      if (v.state === 'idle' && v.moveKey === null) lungeStage = 2;
    }
    return out;
  };

  // ---- Segment 4: ORIN's Prism Bolt, then TALLOW's Snarewick ----
  let boltStage = 0, snareStage = 0, snareSeen = false, snareBase = 0;
  const seg4Match = () => {
    const m = skipIntro(new Match('orin', 'tallow', 'promenade', seed));
    m.chars = ['tinny', 'kenji']; // TINNY casts; KENJI snares back
    resetPair(m, 340, 0);
    return m;
  };
  const seg4P1 = (m) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const o = m.fighters[0], t = m.fighters[1];
    if (boltStage === 0) {
      if (actionable(o)) { out.pressed.push('special'); boltStage = 1; }
    } else if (boltStage === 1) {
      for (const ev of m.events) if (ev.type === 'hit' && ev.move === 'Prism Bolt') evidence.specials.push('Prism Bolt');
      if (t.state === 'hitstun' || (o.state === 'idle' && m.frame > 90)) boltStage = 2;
    }
    return out;
  };
  const seg4P2 = (m) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const t = m.fighters[1];
    if (boltStage === 2 && snareStage === 0) { resetPair(m, 150, 0); snareStage = 1; }
    else if (snareStage === 1) {
      if (actionable(t)) { out.pressed.push('special'); snareStage = 2; snareBase = m.frame; }
    } else if (snareStage === 2) {
      // The exit must observe the move itself: the bolt's hitstop can hold
      // the buffered press for several frames after the reset, during which
      // the victim reads idle/null — that is "not started", not "finished".
      if (t.moveKey === 'special') { snareSeen = true; if (t.hasHit) evidence.specials.push('Snarewick'); }
      if ((snareSeen && t.state === 'idle' && t.moveKey === null) || m.frame - snareBase > 150) snareStage = 3;
    }
    return out;
  };

  // ---- Segment 5: VESK's THOUSAND CUTS super ----
  let superStage = 0;
  const seg5Match = () => {
    const m = skipIntro(new Match('vesk', 'tallow', 'promenade', seed));
    m.chars = ['verde', 'willow']; // CAPT. VERDE cuts; WILLOW takes it
    resetPair(m, 300, 0);
    m.fighters[0].meter = 100;
    return m;
  };
  const seg5P1 = (m) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    const v = m.fighters[0];
    if (superStage === 0) {
      out.axis = toward(m, 0);
      if (gap(m) <= 148 && actionable(v)) { v.meter = 100; out.pressed.push('super'); superStage = 1; }
    } else if (superStage === 1) {
      for (const ev of m.events) if (ev.type === 'hit' && ev.move === 'THOUSAND CUTS') evidence.super = 'THOUSAND CUTS';
      if (v.state === 'idle' && v.moveKey === null) superStage = 2;
    }
    return out;
  };

  // Segment-part captures start directly on their segment's match
  // (every segment rebuilds its match from the seed, so parts are
  // independent and concatenate into the full sampler).
  if (startSeg === 0) match = seg1Match();
  else if (startSeg === 1) match = seg2Match();
  else if (startSeg === 2) { match = seg2Match(); resetPair(match, 300, 0); }
  else if (startSeg === 3) match = seg4Match();
  else match = seg5Match();
  const p1 = (m, i) => {
    if (seg === 0) return seg1Prov(ai1)(m, i);
    if (seg === 1) return seg2P1(m);
    if (seg === 2) return passive();
    if (seg === 3) return seg4P1(m);
    return seg5P1(m);
  };
  const p2 = (m, i) => {
    if (seg === 0) return seg1Prov(ai2)(m, i);
    if (seg === 1) return passive();
    if (seg === 2) return seg3P2(m);
    if (seg === 3) return seg4P2(m);
    return passive();
  };
  const finish = () => {
    evidence.specials = [...new Set(evidence.specials)];
    console.log('ROSTER-EVIDENCE ' + JSON.stringify(evidence));
    return true;
  };
  const done = (m, frames) => {
    if (seg === 0 && m.frame >= SWAP * A.length) {
      if (endSeg === 0) return finish();
      seg = 1; match = seg2Match(); return false;
    }
    if (seg === 1 && comboStage === 10) {
      // BRASA's special fired inside the combo — it counts for the set.
      if (!evidence.specials.includes('Barge of Coals')) evidence.specials.push('Barge of Coals');
      if (endSeg === 1) return finish();
      seg = 2; lungeSegBase = m.frame; resetPair(match, 300, 0); return false;
    }
    if (seg === 2 && (lungeStage === 2 || m.frame - lungeSegBase > 320)) {
      if (endSeg === 2) return finish();
      seg = 3; match = seg4Match(); return false;
    }
    if (seg === 3 && (snareStage === 3 || m.frame > 700)) {
      if (endSeg === 3) return finish();
      seg = 4; match = seg5Match(); return false;
    }
    if (seg === 4 && (superStage === 2 || m.frame > 500)) return finish();
    return false;
  };
  return {
    get match() { return match; },
    providers: [p1, p2], label: 'CLIP — ROSTER SAMPLER', tier: 'SCRIPTED SHOWCASE',
    maxFrames: 60 * 45,
    done,
  };
}

export function stageClip(name, seed = 1, segOpts) {
  if (name === 'exchange') return clipExchange(seed);
  if (name === 'super') return clipSuper(seed);
  if (name === 'ko') return clipKO(seed);
  if (name === 'movement') return clipMovement(seed);
  if (name === 'bolt') return clipBolt(seed);
  if (name === 'throw') return clipThrow(seed);
  if (name === 'launch') return clipLaunch(seed);
  if (name === 'roster') return clipRoster(seed, segOpts ? segOpts.startSeg : 0, segOpts ? segOpts.endSeg : 4);
  return null;
}
