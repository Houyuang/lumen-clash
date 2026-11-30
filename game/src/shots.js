// LUMEN CLASH — shots.js
// Shot director (Addendum 2 item 3): named, seeded, reproducible compositions.
// Each shot drives the REAL match sim with scripted inputs and freezes at the
// named frame — never edited or composited. The director owns camera, timing
// and freeze; the scene definitions below own the composition.
// Shots (GDD §10): 1-impact (cover) · 2-super (ORIN cage vs TALLOW block) ·
// 3-ko (TALLOW down, VESK cyan burst) · 4-select (roster breadth).
import { Match } from './sim.js';
import { aiProvider } from './ai.js';
import { FIGHTERS } from './config.js';

function scripted(steps) {
  // steps: [{at, p1:[actions], p2:[actions]}] — pressed edges at sim frames.
  let idx = 0;
  const drained = [[], []];
  return (match, player) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    // Drain this frame's scripted presses.
    while (idx < steps.length && steps[idx].at <= match.frame) {
      const s = steps[idx];
      if (player === 0) out.pressed.push(...(s.p1 || []));
      if (player === 1) out.pressed.push(...(s.p2 || []));
      idx += 1;
      if (player === 1) { /* p2 drains on its own call; steps shared by frame */ }
    }
    return out;
  };
}

// Two independent scripted providers (one per player) sharing one step list.
function scriptedPair(steps) {
  let idx0 = 0, idx1 = 0;
  const mk = (player) => (match) => {
    const out = { axis: 0, crouch: false, pressed: [] };
    let idx = player === 0 ? idx0 : idx1;
    while (idx < steps.length && steps[idx].at <= match.frame) {
      const s = steps[idx];
      out.pressed.push(...(player === 0 ? (s.p1 || []) : (s.p2 || [])));
      idx += 1;
    }
    if (player === 0) idx0 = idx; else idx1 = idx;
    return out;
  };
  return [mk(0), mk(1)];
}

// Walk both fighters to the centre, then strike. Returns the frozen match.
function runTo(match, steps, frames) {
  const [p1, p2] = scriptedPair(steps);
  for (let i = 0; i < frames; i++) {
    match.step([p1(match), p2(match)]);
    if (match.phase === 'roundEnd') break;
  }
  return match;
}

// Shot 1 (action): the BRASA discipline's Kiln Maul connecting at hitstop
// frame 2 — MAGMA (BRASA discipline) vs ZAHIR (VESK discipline) in v4.
// BRASA walks in and mauls; VESK walks in to meet him. Frozen mid-hitstop.
export function stageImpact(seed = 1) {
  const match = new Match('brasa', 'vesk', 'promenade', seed);
  match.chars = ['magma', 'zahir'];
  // Fighters start at -190/+190. BRASA walks right (~175px/s = 2.9px/f); VESK
  // walks left. They meet near centre around frame 200; the maul lands ~frame 230.
  // Scripted approach: hold toward each other, then BRASA heavy.
  const steps = [];
  // Use AI providers for the approach, then force the heavy at the right moment:
  // simpler deterministic route — drive with a small autopilot here.
  const p1 = aiProvider('FLAME', seed * 3 + 1);
  const p2 = aiProvider('FLAME', seed * 5 + 2);
  let frames = 0;
  let struck = false;
  while (frames < 60 * 30) {
    const i1 = p1(match, 0), i2 = p2(match, 1);
    // Force BRASA's Kiln Maul the moment they are in range and he is actionable.
    const b = match.fighters[0], v = match.fighters[1];
    if (!struck && match.phase === 'fight' && Math.abs(v.x - b.x) < 120 && (b.state === 'idle' || b.state === 'walk')) {
      i1.pressed.push('heavy');
      struck = true;
    }
    match.step([i1, i2]);
    frames += 1;
    // Freeze at hitstop frame 2: the heavy connected and hitstop is live.
    // (The first Maul is combo 1, so no combo counter shows — honest state:
    // the counter only appears for a real 2+ hit combo.)
    const hitEv = match.events.find((e) => e.type === 'hit' && e.move === 'Kiln Maul');
    if (hitEv && match.hitstop >= 3) break;
  }
  return { match, frames, struck };
}

// Shot 2: ORIN's REFRACTION CAGE at flash frame vs TALLOW blocking.
// G3 fix: the old staging froze the super with the fighters up to ~700 px
// apart (TALLOW dashed away during startup, or the super whiffed and a
// later one fired at range), so the frame read as two figures on a red slab
// with a 400 px empty gap. The director now retries seeds until the freeze
// frame has the fighters close together, and TALLOW holds guard in place
// once the super is committed (no dash-away, no counter-attack).
export function stageSuper(seed = 1) {
  let best = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const r = stageSuperOnce(seed + attempt);
    const sep = Math.abs(r.match.fighters[1].x - r.match.fighters[0].x);
    if (!best || sep < best.sep) best = { ...r, sep };
    if (sep <= 180) return best;
  }
  return best;
}

function stageSuperOnce(seed = 1) {
  const match = new Match('orin', 'tallow', 'foundry', seed);
  match.chars = ['frost', 'willow']; // BROTHER FROST's cage vs WILLOW (v4 cast)
  const p1 = aiProvider('FLAME', seed * 3 + 1);
  const p2 = aiProvider('FLAME', seed * 5 + 2);
  let frames = 0;
  let superUsed = false;
  while (frames < 60 * 60) {
    const i1 = p1(match, 0), i2 = p2(match, 1);
    const o = match.fighters[0], t = match.fighters[1];
    // Give ORIN full meter ONLY on the frame the director forces the super:
    // a standing 100 meter lets the AI fire it on its own at long range.
    if (!superUsed && match.phase === 'fight' && Math.abs(t.x - o.x) < 110 && (o.state === 'idle' || o.state === 'walk')) {
      o.meter = 100;
      i1.pressed.push('super');
      superUsed = true;
    }
    if (superUsed) i2.pressed = []; // TALLOW holds guard in place — no dash-away
    i2.axis = 0; // stand guard in place (retreating breaks the frame)
    match.step([i1, i2]);
    frames += 1;
    if (o.moveKey !== 'super') o.meter = 0;
    if (match.events.find((e) => e.type === 'flash')) break;
  }
  return { match, frames, superUsed };
}

// Shot 3: KO frame — the TALLOW-discipline duelist down in the burst of
// the VESK-discipline winner's colour (PORCELAIN over BISHOP CERA in v4).
export function stageKO(seed = 1) {
  const match = new Match('vesk', 'tallow', 'rooftops', seed);
  match.chars = ['porcelain', 'cera'];
  const p1 = aiProvider('BEACON', seed * 3 + 1);
  const p2 = aiProvider('SPARK', seed * 5 + 2);
  let frames = 0;
  while (frames < 60 * 90) {
    match.step([p1(match, 0), p2(match, 1)]);
    frames += 1;
    if (match.phase === 'roundEnd' || match.phase === 'matchEnd') break;
  }
  // If no KO yet (SPARK survived), force it: set TALLOW hp low and let VESK finish.
  if (match.phase === 'fight') {
    match.fighters[1].hp = 30;
    let extra = 0;
    while (match.phase === 'fight' && extra < 60 * 30) {
      match.step([p1(match, 0), p2(match, 1)]);
      extra += 1;
    }
    frames += extra;
  }
  return { match, frames };
}

// Shot 4: select screen (rendered by renderSelect, not a match) — the
// roster grid is the breadth shot in v4.
export const SELECT_SHOT = { name: 'select', fighters: Object.keys(FIGHTERS) };

export function stageShot(name, seed = 1) {
  if (name === 'impact') return stageImpact(seed);
  if (name === 'super') return stageSuper(seed);
  if (name === 'ko') return stageKO(seed);
  return null;
}
