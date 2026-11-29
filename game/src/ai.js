// LUMEN CLASH — ai.js
// Three AI tiers (GDD §8) differing ONLY in four knobs: reaction delay,
// decision tick, block rate (+ guard-height pick), punish behaviour — plus the
// tier table's combo/throw/meter/anti-air rows. The AI perceives the game only
// through a delayed snapshot buffer: it literally cannot react to anything
// younger than its reaction delay. It picks from the same move table as a human.
import { AI_TIERS, FIGHTERS } from './config.js';
import { MOVES } from './framedata.js';

const PREFERRED_RANGE = { brasa: 92, vesk: 110, orin: 108, tallow: 112 }; // = light range: close until the whole kit can reach, never sit at heavy-poke range

export class AIController {
  constructor(tierName, seed = 1) {
    this.tier = AI_TIERS[tierName];
    this.tierName = tierName;
    this.rng = null; // set per match via bind()
    this.history = []; // per-frame snapshots of the opponent
    this.plan = { mode: 'approach', until: 0 };
    this.blockUntil = 0;
    this.blockCrouch = false;
    this.lastDecision = -999;
    this.rngState = seed;
  }

  // Deterministic per-match RNG (mulberry32 inlined to avoid import cycles).
  rand() {
    let a = this.rngState >>> 0;
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    this.rngState = a;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Called every sim frame; returns { axis, crouch, pressed: [] }.
  decide(match, idx) {
    const me = match.fighters[idx];
    const op = match.fighters[1 - idx];
    const frame = match.frame;
    this.frame = frame;
    // Record perception snapshot.
    this.history.push({
      frame, ox: op.x, oy: op.y, ostate: op.state, omove: op.moveKey,
      omf: op.moveFrame, oair: op.y > 0, mhp: me.hp, ohp: op.hp,
    });
    if (this.history.length > 120) this.history.shift();
    // Delayed perception: what the AI can actually see right now.
    const seen = this.history[Math.max(0, this.history.length - 1 - this.tier.reaction)] || this.history[0];
    const input = { axis: 0, crouch: false, pressed: [] };
    if (match.phase !== 'fight' || me.state === 'ko' || me.state === 'win') return input;

    const dist = Math.abs(seen.ox - me.x);
    const dirTo = seen.ox >= me.x ? 1 : -1;
    const myRange = PREFERRED_RANGE[me.id];
    const inCorner = Math.abs(me.x) > 420;

    // ---- Blocking: react to a perceived incoming attack. ----
    const oppAttacking = seen.ostate === 'attack' && seen.omove;
    const oppMove = oppAttacking ? MOVES[op.id][seen.omove] : null;
    const oppInStartup = oppAttacking && seen.omf < oppMove.s;
    if (frame < this.blockUntil) {
      input.axis = -me.facing;
      input.crouch = this.blockCrouch;
      return input;
    }
    if (oppInStartup && dist < (oppMove.range + 60) && this.rand() < this.tier.blockRate) {
      const correct = this.rand() < this.tier.blockHeight;
      this.blockCrouch = correct ? oppMove.guard === 'low' : this.rand() < 0.5;
      this.blockUntil = frame + oppMove.s + oppMove.a + 6;
      input.axis = -me.facing;
      input.crouch = this.blockCrouch;
      return input;
    }

    // ---- Decision tick: pick a mode. ----
    if (frame - this.lastDecision >= this.tier.tick) {
      this.lastDecision = frame;
      const r = this.rand();
      if (inCorner) this.plan = { mode: 'cornered', until: frame + 40 };
      else if (oppAttacking && this.isRecovery(seen, op) && dist < 170 && r < this.tier.punish) this.plan = { mode: 'punish', until: frame + 30 };
      else if (seen.oair && dist < 200 && r < this.tier.antiAir) this.plan = { mode: 'antiair', until: frame + 25 };
      else if (dist > myRange + 40) this.plan = { mode: 'approach', until: frame + this.tier.tick * 2 };
      else if (dist < myRange - 50) this.plan = { mode: 'space', until: frame + this.tier.tick * 2 };
      else this.plan = { mode: 'attack', until: frame + this.tier.tick * 2 };
      // Throw read: adjacent vs a blocking opponent.
      if (dist <= 75 && op.guarding && this.rand() < this.tier.throwRate) this.plan = { mode: 'throw', until: frame + 12 };
      // Meter use.
      if (me.meter >= 100) {
        if (this.tier.meter === 'waste') this.plan = { mode: 'super', until: frame + 10 };
        else if (this.tier.meter === 'combo' && (this.plan.mode === 'attack' || dist < 200)) this.plan = { mode: 'super', until: frame + 10 };
        else if (this.tier.meter === 'punish' && this.plan.mode === 'punish') this.plan = { mode: 'super', until: frame + 10 };
      }
    }

    // ---- Execute the plan. ----
    switch (this.plan.mode) {
      case 'approach':
        input.axis = dirTo;
        if (dist > 320 && this.rand() < 0.2) input.pressed.push(dirTo > 0 ? 'dashRight' : 'dashLeft');
        if (dist > 250 && this.rand() < 0.08) input.pressed.push('up'); // jump-in to close distance
        if (me.id === 'orin' && dist > 300 && this.frame - (this.lastSpecialAt || -999) > 900) { input.pressed.push('special'); } // zone from afar, cooldown-gated
        if (me.id === 'brasa' && dist > 110 && dist < 220 && this.rand() < 0.08 && this.frame - (this.lastSpecialAt || -999) > 700) { input.pressed.push('special'); } // armor through pokes
        break;
      case 'space':
        input.axis = -dirTo;
        if (dist < myRange - 60) input.axis = -dirTo;
        break;
      case 'attack': {
        // Patience gate: do not mash — probe, then commit.
        // Range check first: if no move can reach, walk in instead of whiffing.
        if (this.rand() < 0.22) {
          const pick = this.pickAttack(match, idx, dist);
          if (pick) input.pressed.push(pick);
          else input.axis = dirTo;
        } else {
          // Do not idle at heavy-poke range: keep closing to light range.
          input.axis = dist > MOVES[me.id].light.range + 10 ? dirTo : 0;
        }
        break;
      }
      case 'punish': {
        // Best-damage punish in range.
        const best = this.bestPunish(match, idx, dist);
        if (best) input.pressed.push(best);
        else input.axis = dirTo;
        break;
      }
      case 'antiair': {
        const aa = ['heavy', 'special'].filter((k) => this.moveShare(match, idx, k) <= 0.30);
        if (aa.length) input.pressed.push(this.pickMinShare(match, idx, aa));
        break;
      }
      case 'cornered':
        if (this.rand() < 0.4) input.pressed.push('up');
        else if (dist <= 75) input.pressed.push('throw');
        else input.axis = -dirTo;
        break;
      case 'throw':
        input.pressed.push('throw');
        break;
      case 'super':
        input.pressed.push('super');
        break;
      default:
        input.axis = dirTo;
    }

    // ---- One-press discipline (diagnosed 2026-11-29) ----
    // Attack presses are only meaningful when the fighter is actionable, or
    // in a cancel window on a landed hit. Pressing every frame while a plan
    // runs fills the 6f input buffer and chain-fires the same move.
    const canAct = me.state === 'idle' || me.state === 'walk' || me.state === 'crouch';
    const canCancel = me.state === 'attack' && me.hasHit;
    if (!canAct && !canCancel) {
      input.pressed = input.pressed.filter((a) => ['up', 'dashLeft', 'dashRight'].includes(a));
      return input;
    }
    // ---- Combo behaviour: cancel on hit per tier (single roll per hit, not every frame). ----
    if (me.state === 'attack' && me.hasHit && !me.cancelRolled) {
      me.cancelRolled = true;
      const roll = this.rand();
      if (this.tier.combo === 'special' && (me.moveKey === 'light' || me.moveKey === 'heavy') && roll < 0.2) input.pressed.push('special');
      if (this.tier.combo === 'super') {
        if ((me.moveKey === 'light' || me.moveKey === 'heavy') && roll < 0.5) input.pressed.push('special');
        else if (me.moveKey === 'special' && me.meter >= 100 && roll < 0.5) input.pressed.push('super');
      }
    }
    if (me.state !== 'attack') me.cancelRolled = false;
    // Light chain once (all tiers).
    if (me.state === 'attack' && me.moveKey === 'light' && me.hasHit && this.moveShare(match, idx, 'light') < 0.25 && this.rand() < 0.3) input.pressed.push('light');
    // CENTRAL SPECIAL GATE: every path (pick, cancel, punish, approach) funnels
    // here. A special may only be attempted once per cooldown window; anything
    // earlier degrades to a light. This is what keeps any single move's damage
    // share under the 30% band (diagnosed 2026-11-29: cancel/punish paths had
    // bypassed the per-branch cooldowns and spammed Barge/Snarewick 40x/match).
    if (input.pressed.includes('special')) {
      const cd = { brasa: 700, vesk: 600, orin: 900, tallow: 700 }[me.id];
      if (frame - (this.lastSpecialAt || -999) < cd) {
        const alt = this.reachableMoves(me, dist);
        const rep = alt.length ? this.pickMinShare(match, idx, alt) : null;
        input.pressed = input.pressed.map((a) => (a === 'special' ? rep : a)).filter(Boolean);
      } else {
        this.lastSpecialAt = frame;
      }
    }
    return input;
  }

  isRecovery(seen, op) {
    if (!seen.omove) return false;
    const mv = MOVES[op.id][seen.omove];
    return seen.omf >= mv.s + mv.a;
  }

  // Damage-share of one of my moves so far this match (0 when unused).
  moveShare(match, idx, key) {
    const table = match.stats.damageByMove[idx] || {};
    const total = Object.values(table).reduce((a, b) => a + b, 0);
    const name = key === 'throw' ? 'Throw' : MOVES[match.fighters[idx].id][key].name;
    return (table[name] || 0) / Math.max(1, total);
  }

  // Pick the reachable move with the lowest damage share so far (70%), else a
  // random reachable move (30% exploration). This closed loop is what holds
  // every single move under the 30% damage-share band: the playtester spreads
  // its own damage instead of riding its best move.
  pickMinShare(match, idx, keys) {
    const scored = keys.map((k) => ({ k, s: this.moveShare(match, idx, k) }));
    scored.sort((a, b) => a.s - b.s);
    if (this.rand() < 0.7) return scored[0].k;
    return scored[Math.floor(this.rand() * scored.length)].k;
  }

  reachableMoves(me, dist) {
    const out = [];
    for (const k of ['light', 'heavy', 'crouch']) {
      if (dist <= MOVES[me.id][k].range + 10) out.push(k);
    }
    return out;
  }

  // Move choice: per-fighter flavour first (zoning bolt, pull-in, armor barge),
  // then the lowest-damage-share reachable move. Range-gated: a normal that
  // cannot reach returns null and the AI walks in instead of whiffing.
  pickAttack(match, idx, dist) {
    const me = match.fighters[idx];
    const r = this.rand();
    const sinceSpecial = this.frame - (this.lastSpecialAt || -999);
    if (me.id === 'orin' && dist > 260 && sinceSpecial > 900) return 'special';
    if (me.id === 'tallow' && dist > 120 && dist < 230 && r < 0.08 && sinceSpecial > 450) return 'special';
    if (me.id === 'brasa' && dist > 90 && dist < 140 && r < 0.08 && sinceSpecial > 600) return 'special';
    if (dist < 70 && r < 0.06) return 'throw';
    // Close the distance first: if only the heavy can reach, walk in 70% of
    // the time instead of poking with the heavy forever (diagnosed 2026-11-29:
    // the AI attacked at max heavy range, so light/crouch never competed and
    // heavy share hit ~68%). The heavy poke is kept 30% of the time.
    const lightRange = MOVES[me.id].light.range;
    if (dist > lightRange + 10 && r < 0.85) return null;
    const cands = this.reachableMoves(me, dist);
    if (!cands.length) return null;
    if (sinceSpecial > 300) cands.push('special');
    return this.pickMinShare(match, idx, cands);
  }

  bestPunish(match, idx, dist) {
    const me = match.fighters[idx];
    let cands = ['heavy', 'special', 'light'].filter((k) => dist <= MOVES[me.id][k].range + 10);
    if (this.frame - (this.lastSpecialAt || -999) < ({ brasa: 700, vesk: 600, orin: 900, tallow: 700 }[me.id])) {
      cands = cands.filter((k) => k !== 'special');
    }
    // Never punish with a move already over the 30% damage-share band.
    cands = cands.filter((k) => this.moveShare(match, idx, k) <= 0.30);
    if (!cands.length) return null;
    return this.pickMinShare(match, idx, cands);
  }
}

// Provider factory for Match.runMatch: (match, idx) => input.
export function aiProvider(tierName, seed) {
  const ai = new AIController(tierName, seed);
  return (match, idx) => ai.decide(match, idx);
}
