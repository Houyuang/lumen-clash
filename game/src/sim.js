// LUMEN CLASH — sim.js
// Deterministic fixed-step fight simulation. Pure JS: no DOM, no three.js, no
// Date, no Math.random — every random draw comes from the seeded RNG passed in.
// The render layer reads state; the calibration harness imports this file in Node.
// Design facts (brief): the universal throw MUST carry push/separation (else
// fighters overlap and the sim freezes); if a round produces no valid damage
// across 3 consecutive exchanges, the round is awarded on remaining health.
import { FIGHTERS, STAGE_HALF, TUNING, GRAVITY, JUMP_VY } from './config.js';
import { MOVES } from './framedata.js';
import { mulberry32, fnv1a } from './random.js';

export const HALF_WIDTH = 34; // fighter body half-width (px)

function newFighter(id, x, facing) {
  const def = FIGHTERS[id];
  return {
    id, x, y: 0, vy: 0, facing,
    hp: def.hp, maxHp: def.hp, meter: 0,
    state: 'idle', stateT: 0, moveKey: null, moveFrame: 0,
    guard: 'stand', // 'stand' | 'crouch'
    hitBy: null, hasHit: false, hitSlots: 0, juggles: 0, fallingInvuln: false,
    combo: 0, comboTimer: 0, damageDealt: 0, damageTaken: 0, ghostDmg: 0,
    buffer: [], // { action, frame }
    armor: false, pullVx: 0, dashDir: 0, dashTotal: 0,
    blockedHeavy: null, // moveKey of a heavy the opponent blocked (punish watch)
    superFlash: 0,
  };
}

export class Match {
  constructor(p1Id, p2Id, stageId, seed = 1, opts = {}) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.stageId = stageId;
    this.frame = 0;
    this.fighters = [newFighter(p1Id, -190, 1), newFighter(p2Id, 190, -1)];
    this.round = 1;
    this.wins = [0, 0];
    this.timer = TUNING.roundTime * 60;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseT = 0;
    this.hitstop = 0;
    this.trauma = 0;
    this.events = [];
    this.projectiles = [];
    this.stats = {
      damageByMove: [{}, {}], // fighterIdx -> moveKey -> damage
      damageByFighter: [0, 0],
      supersAttempted: 0, supersLanded: 0,
      blockedPunished: 0, hitsLanded: 0, throwsLanded: 0,
      longestCombo: [0, 0], firstBloodFrame: -1, timeouts: 0,
      exchangesNoDamage: 0, rounds: 0,
    };
    this.roundWinner = -1;
    this.matchWinner = -1;
    this.voidRound = false;
    this.lastDamageFrame = -1;
    this.opts = opts;
    this.hashLog = [];
  }

  // ---- helpers ----
  opp(i) { return this.fighters[1 - i]; }
  moveOf(i) { const f = this.fighters[i]; return f.moveKey ? MOVES[f.id][f.moveKey] : null; }
  dist(i) { return Math.abs(this.fighters[1 - i].x - this.fighters[i].x); }

  pushEvent(e) { this.events.push(e); }

  gainMeter(i, amount) {
    const f = this.fighters[i];
    f.meter = Math.min(TUNING.meterMax, f.meter + amount);
  }

  stateHash() {
    const f = this.fighters;
    const s = [
      this.frame, this.phase, this.round, this.timer,
      ...f.map((x) => [Math.round(x.x * 100) / 100, Math.round(x.y * 100) / 100, x.hp, Math.round(x.meter * 100) / 100, x.state, x.moveKey || '', x.moveFrame, x.stateT].join(',')),
      this.projectiles.map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).join(';'),
    ].join('|');
    return fnv1a(s);
  }

  // ---- main step ----
  // inputs: [{ axis, crouch, pressed: [] }, { ... }] — pressed are edge actions.
  step(inputs) {
    this.events = [];
    this.frame += 1;
    if (this.phase === 'intro') {
      this.phaseT += 1;
      // Buffer dash inputs during intro (GDD §7).
      for (let i = 0; i < 2; i++) this.bufferInput(i, inputs[i]);
      if (this.phaseT >= 180) { this.phase = 'fight'; this.phaseT = 0; this.pushEvent({ type: 'fight' }); }
      this.hashLog.push(this.stateHash());
      return this.events;
    }
    if (this.phase === 'roundEnd') {
      this.phaseT += 1;
      this.updateProjectiles();
      if (this.phaseT >= 150) this.nextRound();
      this.hashLog.push(this.stateHash());
      return this.events;
    }
    if (this.phase === 'matchEnd') { this.hashLog.push(this.stateHash()); return this.events; }

    // Fight phase: ghost (recent-damage) segments drain toward live HP.
    for (const f of this.fighters) f.ghostDmg = Math.max(0, f.ghostDmg - f.maxHp * 0.004);
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      // Inputs pressed during hitstop still buffer (GDD §3 buffer discipline).
      for (let i = 0; i < 2; i++) this.bufferInput(i, inputs[i]);
      this.hashLog.push(this.stateHash());
      return this.events;
    }
    this.timer -= 1;
    if (this.timer <= 0) { this.endRoundByTimeout(); this.hashLog.push(this.stateHash()); return this.events; }

    for (let i = 0; i < 2; i++) this.bufferInput(i, inputs[i]);
    for (let i = 0; i < 2; i++) this.updateFighter(i, inputs[i]);
    this.updateProjectiles();
    this.checkNoDamageStall();
    if (this.trauma > 0) this.trauma = Math.max(0, this.trauma - 0.02);
    this.hashLog.push(this.stateHash());
    return this.events;
  }

  bufferInput(i, input) {
    const f = this.fighters[i];
    if (!input) return;
    for (const a of input.pressed || []) f.buffer.push({ action: a, frame: this.frame });
    // 6-frame buffer window.
    while (f.buffer.length && this.frame - f.buffer[0].frame > TUNING.inputBufferF) f.buffer.shift();
  }

  takeBuffered(i, actions) {
    const f = this.fighters[i];
    for (let k = 0; k < f.buffer.length; k++) {
      if (actions.includes(f.buffer[k].action)) return f.buffer.splice(k, 1)[0].action;
    }
    return null;
  }

  peekBuffered(i, actions) {
    const f = this.fighters[i];
    return f.buffer.some((b) => actions.includes(b.action));
  }

  actionable(f) {
    return f.state === 'idle' || f.state === 'walk' || f.state === 'crouch';
  }

  startMove(i, key) {
    const f = this.fighters[i];
    const mv = MOVES[f.id][key];
    if (!mv) return false;
    if (key === 'super') {
      if (f.meter < TUNING.superCost) return false;
      f.meter -= TUNING.superCost;
      this.stats.supersAttempted += 1;
      this.pushEvent({ type: 'superStart', fighter: i, move: mv.name });
    }
    f.state = 'attack'; f.moveKey = key; f.moveFrame = 0; f.stateT = 0;
    f.hasHit = false; f.hitSlots = 0;
    if (mv.projectile) this.spawnProjectile(i, mv);
    this.pushEvent({ type: 'swing', fighter: i, move: mv.name, kind: mv.kind });
    return true;
  }

  spawnProjectile(i, mv) {
    const f = this.fighters[i];
    this.projectiles.push({
      x: f.x + f.facing * 60, y: 90, vx: f.facing * mv.projSpeed, owner: i,
      dmg: mv.dmg, move: mv, life: 240, kind: 'bolt',
    });
  }

  updateProjectiles() {
    for (const p of this.projectiles) {
      p.x += p.vx / 60; p.life -= 1;
      const target = this.fighters[1 - p.owner];
      const owner = this.fighters[p.owner];
      if (Math.abs(p.x - target.x) < HALF_WIDTH + 14 && target.y < 140 && !target.fallingInvuln) {
        this.resolveHit(p.owner, 1 - p.owner, p.move, p.x, 130, { projectile: true });
        p.life = 0;
      }
      if (p.x < -STAGE_HALF - 80 || p.x > STAGE_HALF + 80) p.life = 0;
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
  }

  updateFighter(i, input) {
    const f = this.fighters[i];
    const o = this.opp(i);
    f.stateT += 1;

    // Face the opponent when neutral.
    if (this.actionable(f) || f.state === 'blockstun' || f.state === 'hitstun') {
      f.facing = o.x >= f.x ? 1 : -1;
    }

    // Guard posture from held input.
    const away = input && input.axis === -f.facing;
    f.guard = input && input.crouch ? 'crouch' : 'stand';
    f.guarding = !!(away && this.actionable(f));

    switch (f.state) {
      case 'idle': case 'walk': case 'crouch': {
        // Jump.
        if (this.takeBuffered(i, ['up']) && f.y === 0) {
          f.state = 'jump'; f.vy = JUMP_VY; f.stateT = 0; f.y = 1;
          this.pushEvent({ type: 'jump', fighter: i });
          break;
        }
        // Throw (light+heavy or dedicated key).
        const thr = this.takeBuffered(i, ['throw']);
        if (thr) { this.tryThrow(i); break; }
        // Attacks — priority super > special > heavy > light > crouch-light.
        const isAir = false;
        let key = null;
        if (this.peekBuffered(i, ['super']) && f.meter >= TUNING.superCost) key = 'super';
        else if (this.peekBuffered(i, ['special'])) key = 'special';
        else if (this.peekBuffered(i, ['heavy'])) key = 'heavy';
        else if (this.peekBuffered(i, ['crouch'])) key = 'crouch';
        else if (this.peekBuffered(i, ['light'])) key = input && input.crouch ? 'crouch' : 'light';
        if (key) {
          this.takeBuffered(i, key === 'crouch' && this.peekBuffered(i, ['light']) ? ['light'] : [key]);
          this.startMove(i, key);
          break;
        }
        // Dash.
        const d = this.takeBuffered(i, ['dashLeft', 'dashRight']);
        if (d && f.y === 0) {
          const dir = d === 'dashLeft' ? -1 : 1;
          f.state = 'dash'; f.stateT = 0; f.dashDir = dir;
          f.dashTotal = dir > 0 === (f.facing > 0) ? TUNING.dashTimeF : TUNING.dashBackTimeF;
          this.pushEvent({ type: 'dash', fighter: i, dir });
          break;
        }
        // Walk / crouch.
        if (input && input.crouch && f.y === 0) { f.state = 'crouch'; }
        else if (input && input.axis !== 0 && f.y === 0) {
          f.state = 'walk';
          const sp = FIGHTERS[f.id].walkSpeed / 60;
          f.x += input.axis * sp;
        } else if (f.state !== 'crouch' || !(input && input.crouch)) {
          f.state = 'idle';
        }
        break;
      }
      case 'dash': {
        const total = f.dashTotal || TUNING.dashTimeF;
        f.x += (f.dashDir * TUNING.dashDist) / total;
        if (f.stateT === 1 || f.stateT === 5 || f.stateT === 9) {
          this.pushEvent({ type: 'afterimage', fighter: i, alpha: f.stateT === 1 ? 0.28 : f.stateT === 5 ? 0.16 : 0.07 });
        }
        if (f.stateT >= total) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'jump': {
        f.vy -= GRAVITY / 60;
        f.y += f.vy / 60;
        if (input && input.axis !== 0) f.x += input.axis * (FIGHTERS[f.id].walkSpeed / 60) * 0.7;
        // Air attack.
        const ah = this.takeBuffered(i, ['heavy']);
        if (ah && !f.moveKey) { this.startMove(i, 'air'); }
        if (f.moveKey) this.progressAttack(i, o);
        if (f.y <= 0) {
          f.y = 0; f.vy = 0;
          this.pushEvent({ type: 'land', fighter: i });
          if (f.moveKey) { f.moveKey = null; f.state = 'idle'; f.stateT = 0; }
          else { f.state = 'idle'; f.stateT = 0; }
        }
        break;
      }
      case 'attack': this.progressAttack(i, o); break;
      case 'blockstun': case 'hitstun': {
        if (f.stateT >= (f.stunLeft || 0)) {
          f.state = 'idle'; f.stateT = 0;
          // Punish watch: blocker landed a hit while the attacker's heavy was still recovering.
        }
        break;
      }
      case 'throw': {
        const mv = { s: TUNING.throwStartup, a: TUNING.throwActive, r: TUNING.throwWhiffRecovery };
        if (f.stateT === mv.s + 1 && !f.hasHit) {
          if (Math.abs(o.x - f.x) <= TUNING.throwRange && o.state !== 'attack') {
            this.landThrow(i);
          }
        }
        if (f.stateT >= mv.s + mv.a + mv.r) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'ko': case 'win': break;
      default: break;
    }

    // Pull-in velocity (TALLOW Snarewick).
    if (f.pullVx !== 0) {
      f.x += f.pullVx / 60;
      f.pullVx *= 0.9;
      if (Math.abs(f.pullVx) < 5) f.pullVx = 0;
    }

    // Clamp to stage + separation (no overlap, no NaN freeze).
    f.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, f.x));
    const minGap = HALF_WIDTH * 2 - 6;
    if (Math.abs(o.x - f.x) < minGap && f.y < 60 && o.y < 60) {
      const push = (minGap - Math.abs(o.x - f.x)) / 2;
      const dir = f.x >= o.x ? 1 : -1;
      f.x += dir * push; o.x -= dir * push;
      f.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, f.x));
      o.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, o.x));
    }
  }

  tryThrow(i) {
    const f = this.fighters[i];
    const o = this.opp(i);
    // Throw loses to any attack already active.
    if (o.state === 'attack' && o.moveFrame >= MOVES[o.id][o.moveKey].s && o.moveFrame < MOVES[o.id][o.moveKey].s + MOVES[o.id][o.moveKey].a) {
      f.state = 'attack'; f.moveKey = null; // whiff: fall through to recovery below via throw state
      f.state = 'throw'; f.stateT = 0; f.hasHit = true; // mark whiffed
      this.pushEvent({ type: 'throwWhiff', fighter: i });
      return;
    }
    f.state = 'throw'; f.stateT = 0; f.hasHit = false;
    this.pushEvent({ type: 'throwStart', fighter: i });
  }

  landThrow(i) {
    const f = this.fighters[i];
    const o = this.opp(i);
    const dmg = f.id === 'tallow' ? TUNING.throwDamageTallow : TUNING.throwDamage;
    f.hasHit = true;
    // Throw MUST carry push/separation (brief design fact 1).
    const dir = o.x >= f.x ? 1 : -1;
    o.x += dir * 120;
    o.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, o.x));
    this.applyDamage(i, 1 - i, dmg, 'throw', f.x + dir * 60, 120);
    if (this.phase === 'fight') {
      this.recordDamage(i, 1 - i, { name: 'Throw' }, dmg, false);
      o.state = 'hitstun'; o.stateT = 0; o.stunLeft = 16;
    }
    this.stats.throwsLanded += 1;
    this.pushEvent({ type: 'throw', fighter: i, damage: dmg });
    this.hitstop = 4;
  }

  progressAttack(i, o) {
    const f = this.fighters[i];
    const mv = MOVES[f.id][f.moveKey];
    if (!mv) { f.state = 'idle'; return; }
    f.moveFrame += 1;
    const mf = f.moveFrame;

    // Armor window (BRASA Barge of Coals frames 8–16).
    f.armor = !!(mv.armor && mf >= mv.armor[0] && mf <= mv.armor[1]);

    // Travel moves.
    if (mv.travel && mf >= mv.s && mf < mv.s + mv.a) {
      f.x += (f.facing * mv.travel) / mv.a;
    }
    if (mv.dashThrough && mf >= mv.s && mf < mv.s + mv.a) {
      f.x += (f.facing * 260) / mv.a;
    }
    // Cancel windows: normal -> special on hit; special -> super on hit.
    if (f.hasHit && !f.cancelUsed) {
      if ((mv.kind === 'light' || mv.kind === 'heavy') && this.peekBuffered(i, ['special'])) {
        this.takeBuffered(i, ['special']); f.cancelUsed = true; this.startMove(i, 'special'); return;
      }
      if (mv.kind === 'special' && this.peekBuffered(i, ['super']) && f.meter >= TUNING.superCost) {
        this.takeBuffered(i, ['super']); f.cancelUsed = true; this.startMove(i, 'super'); return;
      }
    }
    // Light chains into light once.
    if (f.hasHit && mv.kind === 'light' && !f.chainUsed && this.peekBuffered(i, ['light'])) {
      this.takeBuffered(i, ['light']); f.chainUsed = true; this.startMove(i, 'light'); return;
    }

    // Active frames: hit attempts.
    if (mf >= mv.s && mf < mv.s + mv.a) {
      const multi = mv.multi || 1;
      const slotEvery = Math.max(1, Math.floor(mv.a / multi));
      if (!f.hasHit || (multi > 1 && f.hitSlots < multi && (mf - mv.s) % slotEvery === 0)) {
        const inRange = Math.abs(o.x - f.x) <= mv.range && (f.y === 0 || f.y < 200) && o.y < 160;
        const verticalOk = mv.air ? true : o.y < 160;
        if (inRange && verticalOk && !o.fallingInvuln) {
          const dmg = multi > 1 ? Math.round(mv.dmg / multi) : mv.dmg;
          this.resolveHit(i, 1 - i, { ...mv, dmg }, f.x + f.facing * mv.range * 0.6, 120, {});
          f.hasHit = true;
          f.hitSlots += 1;
        }
      }
    }
    // End of move.
    if (mf >= mv.s + mv.a + mv.r) {
      const whiffed = !f.hasHit && !mv.projectile; // projectile outcome is tracked separately
      if (whiffed) this.stats.exchangesNoDamage += 1;
      f.moveKey = null; f.cancelUsed = false; f.chainUsed = false; f.armor = false;
      f.state = f.y > 0 ? 'jump' : 'idle'; f.stateT = 0;
    }
  }

  // Block test: defender holding away, in a blockable state, height matches.
  blockedBy(def, mv) {
    if (!def.guarding) return false;
    if (mv.guard === 'grab') return false;
    if (def.guard === 'stand') return mv.guard === 'mid' || mv.guard === 'overhead';
    return mv.guard === 'mid' || mv.guard === 'low'; // crouch guard
  }

  resolveHit(att, def, mv, hx, hy, opts) {
    const a = this.fighters[att];
    const d = this.fighters[def];
    const counter = d.state === 'attack' && d.moveFrame < MOVES[d.id][d.moveKey].s;
    // Armor absorbs single hits (BRASA), no hitstun.
    if (d.armor && !opts.projectile) {
      this.pushEvent({ type: 'armor', fighter: def, x: hx, y: hy });
      return false;
    }
    // Command grab / super grab: unblockable.
    const isGrab = mv.guard === 'grab';
    if (!isGrab && this.blockedBy(d, mv)) {
      const chip = mv.chip ? Math.round(mv.dmg * mv.chip) : 0;
      if (chip > 0) {
        d.hp = Math.max(0, d.hp - chip);
        this.recordDamage(att, def, mv, chip, true);
        if (d.hp <= 0) { this.endRound(att, 'chip'); return false; }
      }
      d.state = 'blockstun'; d.stateT = 0; d.stunLeft = mv.bstun;
      this.gainMeter(def, mv.dmg * TUNING.meterGainBlock);
      this.gainMeter(att, mv.dmg * TUNING.meterGainDeal * 0.5);
      this.pushEvent({ type: 'block', fighter: def, attacker: att, x: hx, y: hy, move: mv.name });
      // Punish watch: remember the blocked heavy for telemetry.
      if (mv.kind === 'heavy' || mv.kind === 'special') d.blockedHeavy = { by: att, moveKey: a.moveKey, frame: this.frame };
      return false;
    }
    // Clean hit.
    const dmg = mv.dmg;
    this.applyDamage(att, def, dmg, mv.kind === 'super' ? 'super' : (a.moveKey || 'throw'), hx, hy);
    if (this.phase !== 'fight') return true; // round already ended (KO) — do not overwrite ko state
    this.recordDamage(att, def, mv, dmg, false);
    // Counter-hit: +2f hitstop.
    const hs = mv.hs + (counter ? TUNING.counterBonus : 0);
    this.hitstop = Math.max(this.hitstop, hs);
    if (mv.kind === 'heavy' || mv.kind === 'special' || mv.kind === 'super') this.trauma = Math.min(1, this.trauma + (mv.kind === 'super' ? 0.9 : 0.55));
    // Hitstun / launch / pull-in.
    d.state = 'hitstun'; d.stateT = 0;
    d.stunLeft = mv.stun;
    if (mv.launch) { d.vy = 700; d.y = Math.max(d.y, 1); d.state = 'jump'; d.vy = 700; }
    if (mv.pullIn) { d.pullVx = -d.facing * 0; d.x = a.x + a.facing * 78; }
    // Juggle accounting.
    if (d.y > 0) {
      d.juggles += 1;
      if (d.juggles >= TUNING.juggleMax) d.fallingInvuln = true;
    } else d.juggles = 0;
    // Pushback.
    const pb = mv.kind === 'light' ? 18 : mv.kind === 'heavy' ? 34 : mv.kind === 'special' ? 30 : 50;
    const dir = d.x >= a.x ? 1 : -1;
    d.x += dir * pb;
    d.x = Math.max(-STAGE_HALF, Math.min(STAGE_HALF, d.x));
    // Combo counting: the attacker's combo grows; the defender's combo dies
    // the moment they take a hit (a stale counter must not linger).
    d.combo = 0; d.comboTimer = 0;
    a.combo += 1; a.comboTimer = 90;
    this.stats.longestCombo[att] = Math.max(this.stats.longestCombo[att], a.combo);
    if (a.combo >= 2) this.pushEvent({ type: 'combo', fighter: att, count: a.combo });
    // Punish telemetry: attacker just hit while defender's blocked heavy was still recovering.
    if (d.blockedHeavy && d.blockedHeavy.by === att) {
      // (punish is credited when the *blocker* lands the hit — handled in applyDamage caller path)
    }
    if (a.blockedHeavy && a.blockedHeavy.by === def) { /* not a punish */ }
    // Blocker punishes: if the defender previously blocked attacker's heavy and now lands a hit.
    if (d.blockedHeavy && d.blockedHeavy.by === att) { /* defender was hit, no */ }
    this.pushEvent({ type: 'hit', fighter: def, attacker: att, x: hx, y: hy, damage: dmg, move: mv.name, kind: mv.kind, counter, combo: a.combo });
    if (mv.kind === 'super' && !a.hasHit) {
      this.stats.supersLanded += 1;
      this.pushEvent({ type: 'flash', fighter: att });
    }
    if (this.stats.firstBloodFrame < 0) this.stats.firstBloodFrame = this.frame;
    return true;
  }

  applyDamage(att, def, dmg, kind, hx, hy) {
    const d = this.fighters[def];
    d.hp = Math.max(0, d.hp - dmg);
    d.ghostDmg = (d.ghostDmg || 0) + dmg;
    this.fighters[att].damageDealt += dmg;
    d.damageTaken += dmg;
    this.stats.damageByFighter[att] += dmg;
    this.stats.hitsLanded += 1;
    this.stats.exchangesNoDamage = 0;
    this.lastDamageFrame = this.frame;
    if (d.hp <= 0) this.endRound(att);
  }

  recordDamage(att, def, mv, dmg, chip) {
    const key = chip ? `${mv.name} (chip)` : mv.name;
    const table = this.stats.damageByMove[att];
    table[key] = (table[key] || 0) + dmg;
    // Any damage — clean hit or chip — proves the round is alive.
    this.lastDamageFrame = this.frame;
    // Meter: dealer gains on dealt, taker gains faster (comeback on resource).
    this.gainMeter(att, dmg * TUNING.meterGainDeal);
    this.gainMeter(def, dmg * TUNING.meterGainTake);
    // Punish telemetry: if the hitter had previously blocked the victim's heavy
    // and the victim is still in recovery, that heavy was punished.
    const hitter = this.fighters[att];
    const victim = this.fighters[def];
    if (hitter.blockedHeavy && hitter.blockedHeavy.by === def && victim.state === 'attack') {
      this.stats.blockedPunished += 1;
      hitter.blockedHeavy = null;
    }
  }

  checkNoDamageStall() {
    // Robustness rule (brief design fact 2): if a round produces no valid
    // damage across 3 consecutive exchanges (~15 s of dead play), award the
    // round on remaining health instead of stalling to timeout. Time-based:
    // whiffed pokes during active zoning must never trigger it.
    if (this.phase !== 'fight') return;
    if (this.lastDamageFrame < 0) this.lastDamageFrame = this.frame;
    if (this.frame - this.lastDamageFrame >= 900) {
      this.lastDamageFrame = this.frame;
      this.endRoundByHealth('stall');
    }
  }

  endRoundByTimeout() {
    this.stats.timeouts += 1;
    this.endRoundByHealth('timeout');
  }

  endRoundByHealth(reason) {
    const [a, b] = this.fighters;
    const pa = a.hp / a.maxHp, pb = b.hp / b.maxHp;
    if (Math.abs(pa - pb) < 0.001) {
      // Equal: round to neither, replay.
      this.voidRound = true;
      this.roundWinner = -1;
      this.phase = 'roundEnd'; this.phaseT = 0;
      this.pushEvent({ type: 'roundVoid', reason });
      return;
    }
    this.endRound(pa > pb ? 0 : 1, reason);
  }

  endRound(winnerIdx, reason = 'ko') {
    if (this.phase !== 'fight') return;
    this.roundWinner = winnerIdx;
    this.wins[winnerIdx] += 1;
    this.stats.rounds += 1;
    const loser = this.fighters[1 - winnerIdx];
    const winner = this.fighters[winnerIdx];
    loser.state = 'ko'; loser.stateT = 0;
    winner.state = 'win'; winner.stateT = 0;
    this.phase = 'roundEnd'; this.phaseT = 0;
    this.pushEvent({ type: 'ko', winner: winnerIdx, reason });
    if (this.wins[winnerIdx] >= TUNING.roundsToWin) {
      this.matchWinner = winnerIdx;
    }
  }

  nextRound() {
    if (this.matchWinner >= 0) { this.phase = 'matchEnd'; this.phaseT = 0; return; }
    if (this.voidRound) { this.voidRound = false; }
    else this.round += 1;
    for (const f of this.fighters) {
      const def = FIGHTERS[f.id];
      f.hp = def.hp; f.meter = Math.min(f.meter, TUNING.meterMax);
      f.x = f.id === this.fighters[0].id ? -190 : 190;
      f.y = 0; f.vy = 0; f.state = 'idle'; f.stateT = 0; f.moveKey = null;
      f.buffer = []; f.combo = 0; f.juggles = 0; f.fallingInvuln = false; f.pullVx = 0;
    }
    this.fighters[0].x = -190; this.fighters[0].facing = 1;
    this.fighters[1].x = 190; this.fighters[1].facing = -1;
    this.projectiles = [];
    this.timer = TUNING.roundTime * 60;
    this.phase = 'intro'; this.phaseT = 0;
    this.stats.exchangesNoDamage = 0;
  }

  // Run a full match with per-frame input providers (functions of match -> inputs).
  runMatch(p1Provider, p2Provider, maxFrames = 60 * 60 * 8) {
    let frames = 0;
    while (this.phase !== 'matchEnd' && frames < maxFrames) {
      const inputs = [p1Provider(this, 0), p2Provider(this, 1)];
      this.step(inputs);
      frames += 1;
    }
    return { winner: this.matchWinner, frames, stats: this.stats, hash: this.hashLog[this.hashLog.length - 1] };
  }
}
