// LUMEN CLASH — render.js
// Three.js scene assembly + lighting rig + camera director + 2D HUD overlay.
// The sim owns all truth; this file only shows it. Post chain runs every
// frame (post.js). HUD is a 2D canvas: hard-edged ink panels, >=3 type levels,
// semantic colours, lantern-flame round pips (V-14/15/16/17).
import * as THREE from 'three';
import { FIGHTERS, STAGES, PALETTE } from './config.js';
import { MOVES } from './framedata.js';
import { buildFighter, applyPose, capsuleRadius, MOVE_FAMILY } from './fighters.js';
import { ROSTER, ROSTER_BY_ID, DISCIPLINE_LABEL, DEFAULT_CHAR, slotDisplay } from './roster.js';
import { makeEnvironment } from './envmap.js';
import { buildStage, buildAmbient, updateAmbient, updateStage } from './stages.js';
import { ParticleSystem, TrailRibbon, StarFlashes } from './particles.js';
import { PostChain } from './post.js';
import { mulberry32 } from './random.js';

export const W = 1280, H = 720;
const px = (v) => v / 100; // sim px -> world units

// Move lookup by display name (hit events carry the name) — used to spot
// launchers for the tumble choreography.
const MOVE_BY_NAME = {};
for (const fid of Object.keys(MOVES)) for (const k of Object.keys(MOVES[fid])) MOVE_BY_NAME[MOVES[fid][k].name] = MOVES[fid][k];

// KO fall: accelerate in, one floor bounce, settle (KOF knockdown grammar).
function koFallCurve(t) {
  if (t <= 0) return 0;
  if (t < 0.15) { const u = t / 0.15; return u * u * 0.92; }
  if (t < 0.34) { const u = (t - 0.15) / 0.19; return 0.92 + 0.08 * Math.sin(u * Math.PI * 0.5) - 0.05 * Math.sin(u * Math.PI); }
  return 1;
}
function easeInOutS(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

export class GameRenderer {
  constructor(canvas3d, hudCanvas) {
    this.canvas3d = canvas3d;
    this.hud = hudCanvas;
    this.hctx = hudCanvas.getContext('2d');
    this.renderer = new THREE.WebGLRenderer({ canvas: canvas3d, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(W, H, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // G3 fix: 1.15 blew ivory (ORIN) and wax (TALLOW) out to paper-white and
    // fogged the dark stages. 1.0 keeps mid-tones on the fighters.
    this.renderer.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene();
    // v4: the roster's metals / chrome / crystal need a reflection source.
    this.scene.environment = makeEnvironment(this.renderer);
    this.camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
    this.camera.position.set(0, 1.7, 4.1);
    this.post = new PostChain(this.renderer, W, H);
    this.particles = new ParticleSystem(this.scene);
    this.particles.rand = Math.random;
    this.time = 0;
    this.flash = 0;
    this.flashColor = 0xffffff;
    // v3 (merged in v5): render-side camera trauma boost — added on top of
    // the sim's trauma for the events the sim leaves at zero (KO, launcher
    // landings, throws, groundCrack). Decays exponentially in real time
    // (sync dt) and snaps to exactly 0 so the shake always returns to rest.
    this.traumaBoost = 0;
    this.dmgNumbers = []; // {wx, wy, text, life, color}
    this.announce = null; // {text, sub, until}
    this.stageId = 'promenade';
    // v4: duelist models are built on demand and cached (24 in the roster,
    // only two ever on stage). Key: charId, or charId#alt for the mirror
    // colour-shift instance.
    this.figCache = new Map();
    this.ambient = null;
    this.mode = 'fight'; // fight | select
    this.selectCursors = [0, 1];
    // v2 motion layer: impact stars, weapon trail ribbons, per-slot fx state.
    this.stars = new StarFlashes(this.scene);
    this.stars.rand = Math.random;
    this.trails = [new TrailRibbon(this.scene), new TrailRibbon(this.scene)];
    // v2.1 silhouette afterimages: cloned posed fighters (see spawnGhost),
    // replacing the coarse box ghosts the motion review could not read.
    this.ghosts = [];
    this.fovT = 0;
    this.frameNo = 0;
    // ORIN-discipline projectiles (the sim spawns them; v1 never drew
    // them). Per-mesh materials in v4: the bolt is tinted to whichever
    // duelist cast it, so any ORIN-discipline fighter's bolt reads as
    // theirs while rendering and flying exactly as before.
    this.projMeshes = [];
    {
      const geo = new THREE.OctahedronGeometry(0.1);
      for (let i = 0; i < 3; i++) {
        const matP = new THREE.MeshStandardMaterial({ color: 0x2a1e40, emissive: new THREE.Color(FIGHTERS.orin.color), emissiveIntensity: 2.4, roughness: 0.2 });
        const m = new THREE.Mesh(geo, matP); m.visible = false; this.scene.add(m); this.projMeshes.push(m);
      }
    }
    this.buildWorld('promenade');
  }

  freshFx() {
    return {
      recoilAmp: null, fold: false, landT: -1, getup: -1,
      thrownT: -1, throwFromX: 0, throwWhiff: false,
      launched: false, launchT: 0, downT: -1,
      koT: -1, koDust: false, walkDir: 1, lastX: null,
      // Contact layer (clipping + collision-feel passes): contactT counts
      // frames since this fighter's strike last connected (rebound /
      // absorb); hitBand/hitKind describe the last hit TAKEN (banded
      // flinch); bumpT drives the body-bump lean; pushOff is the render
      // half-step a blocked defender takes.
      contactT: -1, hitBand: 'mid', hitKind: null, bumpT: -1, pushOff: 0,
    };
  }

  // v4 roster: build a duelist's model on first use, cache it after.
  figFor(charId, alt = false) {
    const key = alt ? `${charId}#alt` : charId;
    let f = this.figCache.get(key);
    if (!f) {
      f = buildFighter(charId, { alt });
      f.group.visible = false;
      this.scene.add(f.group);
      this.figCache.set(key, f);
    }
    return f;
  }

  // The model for a match slot: the roster pick when the match carries
  // one (match.chars, set by main/shots/clips — the sim never sees it),
  // the discipline's default duelist otherwise. A mirror pick gives P2
  // the colour-shifted instance.
  slotFig(match, i) {
    const chars = match.chars;
    const cid = (chars && chars[i]) || DEFAULT_CHAR[match.fighters[i].id];
    const alt = !!(chars && i === 1 && chars[0] && chars[0] === chars[1]);
    return this.figFor(cid, alt);
  }

  hideAllFigs() {
    for (const f of this.figCache.values()) f.group.visible = false;
  }

  // ---- Contact layer (clipping + collision feel) ----
  // The sim's hit model is 2D (an x-distance and a fixed height), but the
  // gallery bodies are 3D and broad: a strike whose hitbox connects at a
  // 62 px gap can present its tip a full weapon-length past the defender's
  // chest. This layer keeps the PRESENTATION honest: bodies are capsules
  // in the fight plane, strikes rest on the capsule surface, and every
  // impact effect spawns at that one surface point.
  capsulePen(fig, px_, py_) {
    const baseY = fig.group.position.y;
    const y0 = baseY + 0.22, y1 = baseY + 1.72 * fig.def.height;
    const cy = Math.max(y0, Math.min(y1, py_));
    const dx = px_ - fig.group.position.x, dy = py_ - cy;
    const dist = Math.hypot(dx, dy);
    return { dist, ax: fig.group.position.x, ay: cy, nx: dist > 1e-4 ? dx / dist : 1, ny: dist > 1e-4 ? dy / dist : 0 };
  }

  bandOf(fig, cy) {
    const f = (cy - fig.group.position.y) / Math.max(0.5, fig.def.height);
    return f > 1.25 ? 'high' : f > 0.62 ? 'mid' : 'low';
  }

  // During a move's active frames, stop the presented strike at the
  // defender's capsule surface: shorten the weapon toward the hand and
  // flex the elbow until neither tip nor hand sits inside the capsule.
  // The hitstop freeze then holds the pose exactly at contact. Stores
  // the surface point in this.contact[i] for the event FX.
  clampContact(i, figs, sfs) {
    const fig = figs[i], sf = sfs[i];
    const mv = sf.moveKey ? MOVES[sf.id][sf.moveKey] : null;
    if (!mv || mv.projectile) return;
    if (sf.state !== 'attack' && sf.state !== 'jump') return;
    const mf = sf.moveFrame;
    if (mf < mv.s - 1 || mf > mv.s + mv.a + 1) return;
    const dFig = figs[1 - i], dSf = sfs[1 - i];
    if (dSf.state === 'ko') return;
    const r = capsuleRadius(dFig);
    const j = fig.joints;
    // The striking point is the weapon tip — except the jab family,
    // which strikes with the LEFT fist while the right hand guards:
    // clamping the guard arm would bend it INTO the defender.
    const fam = (MOVE_FAMILY[sf.id] && MOVE_FAMILY[sf.id][sf.moveKey] || [])[0];
    const isJab = fam === 'jab';
    const tipObj = isJab ? j.handL : j.weaponTip;
    const handObj = isJab ? j.handL : j.weapon;
    const elbow = isJab ? j.elbowL : j.elbowR;
    const shoulder = isJab ? j.shoulderL : j.shoulderR;
    // Attacker's side of the defender's axis (-1 = attacker is left).
    const atkSide = fig.group.position.x <= dFig.group.position.x ? -1 : 1;
    const measure = () => {
      // getWorldPosition refreshes each joint's ancestor chain only —
      // the clamp reads nothing else, and a full-subtree update per
      // measure (up to ~10 per frame across both fighters) is real
      // render-thread cost for zero extra information.
      const T = new THREE.Vector3(); tipObj.getWorldPosition(T);
      const Hp = new THREE.Vector3(); handObj.getWorldPosition(Hp);
      const pT = this.capsulePen(dFig, T.x, T.y);
      const pH = this.capsulePen(dFig, Hp.x, Hp.y);
      // Clearance: tip must clear r, the hand r - 0.02. Worst wins.
      // CROSSED points are the trap: a tip that went entirely through
      // the defender reads dist > r again on the far side — distance
      // alone calls it "clear" while the blade is visibly through the
      // body. A point beside the body (|dy| <= r) on the far side of
      // the axis gets a NEGATIVE clearance equal to its overshoot past
      // the near surface, so the correction pipeline engages for it.
      const clear = (P, p, rr) => {
        const crossed = atkSide < 0 ? P.x > p.ax : P.x < p.ax;
        if (crossed && p.dist >= rr && Math.abs(P.y - p.ay) <= rr) {
          const dy = P.y - p.ay;
          const need = Math.sqrt(Math.max(0.0025, rr * rr - dy * dy));
          return -(atkSide < 0 ? P.x - (p.ax - need) : (p.ax + need) - P.x);
        }
        return p.dist - rr;
      };
      const cT = clear(T, pT, r), cH = clear(Hp, pH, r - 0.02);
      return { T, Hp, pT, pH, cT, cH, worst: Math.min(cT, cH) };
    };
    // A correction step is accepted only if it improves the worst
    // clearance without regressing either point (no trading tip for
    // hand — the first draft's flex could feed the tip in while the
    // hand improved).
    const accept = (nm, m) => nm.worst > m.worst && nm.cT >= m.cT - 0.005 && nm.cH >= m.cH - 0.005;
    let m = measure();
    // Root yield (render space, reset next frame): shift the attacker
    // back by the SIGNED surface overshoot of the deeper of tip/hand:
    // a point that crossed the defender's axis must come back past the
    // near surface, not just r - dist; points that crossed ENTIRELY
    // through read dist > r again on the far side and count too when
    // they sit beside the body (|dy| <= r).
    const yieldStep = (factor) => {
      const leftSide = fig.group.position.x <= dFig.group.position.x;
      let shift = 0;
      for (const P of [m.T, m.Hp]) {
        const p = this.capsulePen(dFig, P.x, P.y);
        const crossed = leftSide ? P.x > p.ax : P.x < p.ax;
        if (p.dist >= r && !(crossed && Math.abs(P.y - p.ay) <= r)) continue;
        const dy = P.y - p.ay;
        const need = Math.sqrt(Math.max(0.0025, r * r - dy * dy)); // required |dx| from the axis
        const over = leftSide ? P.x - (p.ax - need) : (p.ax + need) - P.x;
        if (over > shift) shift = over;
      }
      if (shift > 0) {
        fig.group.position.x += (leftSide ? -1 : 1) * Math.min(0.8, shift * factor);
        m = measure();
      }
    };
    if (m.worst < 0) {
      // Step 1 — the bulk yield. At close range a full-extension
      // strike's HAND can already be past the defender's surface; no
      // weapon shortening fixes that, the root has to give ground.
      yieldStep(0.99);
    }
    if (m.worst < 0 && !isJab) {
      // Step 2 — shorten the weapon's presented length toward the
      // surface point: a thrust's blade stops at the body. This is
      // the natural correction for long weapons, whose tips overshoot
      // the most at close range.
      for (let step = 0; step < 3 && m.worst < 0; step++) {
        const prevScale = j.weapon.scale.x;
        // A crossed tip shortens toward the NEAR surface, not the far
        // one its capsule normal points at.
        const crossedT = atkSide < 0 ? m.T.x > m.pT.ax : m.T.x < m.pT.ax;
        let tx, ty;
        if (crossedT) {
          const dy = m.T.y - m.pT.ay;
          const need = Math.sqrt(Math.max(0.0025, r * r - dy * dy));
          tx = m.pT.ax + atkSide * need; ty = m.pT.ay;
        } else { tx = m.pT.ax + m.pT.nx * r; ty = m.pT.ay + m.pT.ny * r; }
        const cur = Math.hypot(m.T.x - m.Hp.x, m.T.y - m.Hp.y);
        const want = Math.hypot(tx - m.Hp.x, ty - m.Hp.y);
        if (cur <= 0.05) break;
        j.weapon.scale.multiplyScalar(Math.max(0.45, Math.min(1, want / cur)));
        const nm = measure();
        if (!accept(nm, m)) { j.weapon.scale.setScalar(prevScale); break; }
        m = nm;
      }
    }
    if (m.worst < 0) {
      // Step 3 — flex the striking elbow (the limb stays out too),
      // again only while clearance actually improves.
      for (let step = 0; step < 4 && m.worst < 0; step++) {
        const pe = elbow.rotation.x, ps = shoulder.rotation.x;
        elbow.rotation.x -= 0.1;
        shoulder.rotation.x += 0.03;
        const nm = measure();
        if (!accept(nm, m)) { elbow.rotation.x = pe; shoulder.rotation.x = ps; break; }
        m = nm;
      }
    }
    if (m.worst < 0) {
      // Step 4 — a second, precise yield pass from the corrected
      // pose: lands the deeper point exactly on the surface.
      yieldStep(1.0);
    }
    const p = m.pT;
    // The stored contact point sits on the surface the ATTACKER faces:
    // for a tip that crossed through, that is the near surface, not the
    // far-side point its capsule normal indicates.
    const crossedT = atkSide < 0 ? m.T.x > p.ax : m.T.x < p.ax;
    let cx, cy;
    if (crossedT) {
      const dy = m.T.y - p.ay;
      const need = Math.sqrt(Math.max(0.0025, r * r - dy * dy));
      cx = p.ax + atkSide * need; cy = p.ay;
    } else { cx = p.ax + p.nx * r; cy = p.ay + p.ny * r; }
    this.contact[i] = { x: cx, y: cy, z: m.T.z, band: this.bandOf(dFig, cy), frame: this.frameNo };
  }

  // The ONE contact point for an event: this frame's clamped surface
  // point when the attacker is mid-strike; otherwise (projectile hits,
  // trades) the sim's hit point projected onto the capsule surface.
  contactPoint(ev, match, figs) {
    const c = this.contact && this.contact[ev.attacker];
    if (c && c.frame === this.frameNo) return { x: c.x, y: c.y, z: 0.35, band: c.band };
    const dFig = figs[ev.fighter];
    const pen = this.capsulePen(dFig, px(ev.x ?? 0), px(ev.y ?? 120));
    const r = capsuleRadius(dFig);
    const side = Math.sign((match.fighters[ev.attacker]?.x ?? 0) - match.fighters[ev.fighter].x) || 1;
    const usePen = pen.dist >= 0.05;
    const nx = usePen ? pen.nx : side, ny = usePen ? pen.ny : 0;
    const x = pen.ax + nx * r, y = pen.ay + ny * r;
    return { x, y, z: 0.35, band: this.bandOf(dFig, y) };
  }

  buildWorld(stageId) {
    // Reset per-slot motion fx (a new stage/match starts clean).
    this.fx = [this.freshFx(), this.freshFx()];
    this.prevState = ['', ''];
    this.prevY = [0, 0];
    // Contact layer state: render separation offsets, last frame's
    // clamped contact points, body-bump bookkeeping.
    this.sep = [0, 0];
    this.contact = [null, null];
    this.prevGap = undefined;
    this.bumpCd = 0;
    // Clear previous stage group.
    if (this.stageGroup) {
      this.scene.remove(this.stageGroup);
      this.stageGroup.traverse((o) => { if (o.geometry) o.geometry.dispose?.(); });
    }
    if (this.ambient) { this.scene.remove(this.ambient.points); this.ambient = null; }
    this.stageId = stageId;
    const stage = STAGES[stageId];
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);
    this.stageInner = buildStage(this.stageGroup, stageId);
    this.ambient = buildAmbient(this.stageGroup, stageId, mulberry32(1234));
    this.post.setStage(stage);
    if (stageId === 'foundry') {
      // G3 2-super fix: the stage tint wash (0.08 orange) painted the whole
      // frame red. LOOK-LOCK says ember only at the furnace mouths.
      this.post.uniforms.tintAlpha.value = 0.03;
    }
    this.setupLights(stage);
    // Duelist models persist across worlds in the cache; hide them all
    // until a mode makes its two visible.
    this.hideAllFigs();
  }

  setupLights(stage) {
    if (this.lights) for (const l of this.lights) this.scene.remove(l);
    const dir = stage.light.dir;
    const warm = stage.light.warm > 0.6;
    // Key: the stage's ONE readable light, from its stated direction
    // (Promenade upper-left cool dusk; Foundry low front warm furnace;
    // Rooftops upper-right moonlight). Strong enough to read on the fighters.
    const keyColor = warm ? 0xFFB36B : (stage.id === 'rooftops' ? 0xC9D8F5 : 0xBFD9EA);
    const key = new THREE.DirectionalLight(new THREE.Color(keyColor), 2.4);
    key.position.set(dir[0] * 9, dir[1] * 9, dir[2] * 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -8; key.shadow.camera.right = 8;
    key.shadow.camera.top = 8; key.shadow.camera.bottom = -4;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0005;
    // Fill: cool, opposite side, dim — never competes with the key.
    const fill = new THREE.DirectionalLight(0x8FA8C8, 0.7);
    fill.position.set(-dir[0] * 8, 3, 6);
    // Rim: from behind on the light side, in the stage light colour — this
    // is what separates dark fighters (BRASA's charcoal armour) from dark
    // backgrounds, by outline alone (G3 V-02 fix).
    const rimColor = warm ? 0xFF9A4D : (stage.id === 'rooftops' ? 0xD8E4FF : 0xA8C8E8);
    const rim = new THREE.DirectionalLight(new THREE.Color(rimColor), 2.2);
    rim.position.set(dir[0] * 7, 6, -8);
    const hemi = new THREE.HemisphereLight(new THREE.Color(stage.grade.sky), new THREE.Color(stage.grade.fog), 0.9);
    // Hero: gentle front fill so faces read. Was 2.0 and washed ivory
    // (ORIN) out to near-white; 1.2 keeps mid-tones (G3 2-super fix).
    const hero = new THREE.DirectionalLight(0xFFF0DD, 1.2);
    hero.position.set(1.5, 3, 6);
    this.lights = [key, fill, rim, hemi, hero];
    for (const l of this.lights) this.scene.add(l);
  }

  // ---- per-frame sync from the sim ----
  sync(match, dt, opts = {}) {
    this.particles.showArc(0, 0, 0, 0xffffff, 0, 0); // arcs live one frame; re-shown below when active
    this.time += dt;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 9);
    const f0 = match.fighters[0], f1 = match.fighters[1];
    const figs = [this.slotFig(match, 0), this.slotFig(match, 1)];
    const disp = [slotDisplay(match, 0), slotDisplay(match, 1)];
    this.hideAllFigs();
    const sfs = [f0, f1];
    this.frameNo += 1;
    this.contact = [null, null];
    // Render-space body separation: the sim's pushbox holds centres
    // >= 62 px apart, but the broad gallery bodies are wider than that.
    // Ease the pair apart (in faster than out, so feet don't skate)
    // until the two capsules clear; a KO'd body makes no claim.
    if (!this.sep) this.sep = [0, 0];
    {
      const r0 = capsuleRadius(figs[0]), r1 = capsuleRadius(figs[1]);
      let t0 = 0, t1 = 0;
      const grounded = sfs[0].y < 60 && sfs[1].y < 60 && sfs[0].state !== 'ko' && sfs[1].state !== 'ko';
      if (grounded) {
        const need = (r0 + r1) - Math.abs(px(sfs[1].x) - px(sfs[0].x));
        if (need > 0) {
          const dirS = sfs[1].x >= sfs[0].x ? 1 : -1;
          t0 = -dirS * need / 2; t1 = dirS * need / 2;
        }
      }
      const targets = [t0, t1];
      for (let i = 0; i < 2; i++) {
        const rate = (Math.abs(targets[i]) > Math.abs(this.sep[i]) ? 3.6 : 1.8) * dt;
        this.sep[i] += Math.max(-rate, Math.min(rate, targets[i] - this.sep[i]));
      }
      // Body bump: the pair arrives at the separation distance at walk /
      // dash speed — both fighters lean back a touch and replant (dust),
      // instead of silently sliding apart.
      const gapNow = Math.abs(sfs[1].x - sfs[0].x);
      if (this.bumpCd > 0) this.bumpCd -= 1;
      if (this.prevGap !== undefined && this.bumpCd <= 0 && gapNow <= 64 && (this.prevGap - gapNow) > 1.2
        && sfs.every((s2) => s2.state === 'walk' || s2.state === 'dash' || s2.state === 'idle')) {
        this.fx[0].bumpT = 0; this.fx[1].bumpT = 0; this.bumpCd = 24;
        this.particles.dust(px(sfs[0].x), 0.05, 0, 3);
        this.particles.dust(px(sfs[1].x), 0.05, 0, 3);
      }
      this.prevGap = gapNow;
    }
    for (let i = 0; i < 2; i++) {
      const fig = figs[i], sf = sfs[i];
      const fx = this.fx[i];
      const prevSt = this.prevState[i];
      fig.group.visible = true;
      // Contact-layer timers.
      if (fx.contactT >= 0) { fx.contactT += 1; if (fx.contactT > 6) fx.contactT = -1; }
      if (fx.bumpT >= 0) fx.bumpT += dt;
      fx.pushOff *= Math.pow(0.92, dt * 60);
      if (Math.abs(fx.pushOff) < 0.002) fx.pushOff = 0;
      // Walk direction relative to facing (walk-cycle flavour).
      if (fx.lastX === null) fx.lastX = sf.x;
      const dxs = sf.x - fx.lastX;
      if (Math.abs(dxs) > 0.01) fx.walkDir = (dxs * sf.facing) > 0 ? 1 : -1;
      fx.lastX = sf.x;
      // Timers + transitions.
      if (fx.landT >= 0) fx.landT += dt;
      if (fx.thrownT >= 0) fx.thrownT += dt;
      if (sf.state === 'hitstun' && prevSt !== 'hitstun') fx.fold = (prevSt === 'crouch');
      if (sf.state !== 'throw') fx.throwWhiff = false;
      if (sf.state === 'ko' && prevSt !== 'ko') {
        // Staged shots arrive mid-roundEnd: start the fall clock from the
        // match's own phase time so the frozen frame reads settled. A fighter
        // first rendered already down (prevSt unset) starts fully fallen.
        fx.koT = prevSt === '' ? 0.4 : (match.phase === 'roundEnd' ? Math.min(0.4, match.phaseT / 60) : 0);
        fx.koDust = fx.koT > 0.13;
      }
      if (sf.state === 'ko') fx.koT += dt;
      if (fx.launched && sf.state === 'jump' && !sf.moveKey) fx.launchT += dt;
      if (fx.launched && sf.y === 0 && this.prevY[i] > 0) {
        fx.launched = false; fx.downT = 0;
        // v3 (merged in v5): a launched body landing is a mid-tier impact —
        // floor shockwave + dust + a camera nudge the sim never grants.
        this.particles.flatRing(fig.group.position.x, 0.1, disp[i].color, 1.5, 0.3);
        this.particles.dust(fig.group.position.x, 0.05, 0.1, 14);
        this.traumaBoost = Math.min(1, this.traumaBoost + 0.4);
      }
      if (fx.downT >= 0) {
        fx.downT += dt;
        fx.getup = Math.min(1, Math.max(0, (fx.downT - 0.14) / 0.3));
        if (fx.downT > 0.5 || sf.state === 'attack') { fx.downT = -1; fx.getup = -1; }
      }
      fig.group.position.set(px(sf.x) + this.sep[i] + fx.pushOff, px(sf.y), 0);
      fig.group.rotation.y = sf.facing > 0 ? 0 : Math.PI;
      fig.group.rotation.x = 0;
      // Body-rotation choreography: KO fall > thrown arc > knockdown > launch tumble.
      let rotZ = 0;
      const KO_TARGET = Math.PI / 2 * 0.94;
      if (sf.state === 'ko') {
        // v2.1 (defect 1): the fall clock is floored by the sim's own round
        // time (phaseT), so the fall reads identically at any render rate —
        // under batched stepping the old render-clock koT could be rendered
        // for the first time already past the curve's end (standing one
        // frame, fully prone the next). In sim-locked contexts both clocks
        // advance together; in the frozen shot path koT still settles the
        // staged frame. matchEnd freezes phaseT at 0, so the render clock
        // alone carries the final-round fall there.
        if (match.phase === 'roundEnd') fx.koT = Math.max(fx.koT, Math.min(0.4, match.phaseT / 60));
        rotZ = KO_TARGET * koFallCurve(fx.koT);
        // Exactly ONE floor bounce: a single hop peaking just after floor
        // contact (curve ~0.92 at t=0.15), settling to a small rest offset.
        // (Was a permanent +0.1 lift — the body hovered, never bounced.)
        const hop = fx.koT < 0.08 ? 0 : fx.koT < 0.32
          ? 0.055 * Math.sin((fx.koT - 0.08) / 0.24 * Math.PI)
          : 0.02;
        fig.group.position.y += hop;
        if (fx.koT > 0.13 && !fx.koDust) {
          fx.koDust = true;
          // v3 (merged in v5): the body meeting the floor is a ground
          // impact — dust plus a shockwave that travels ON the floor plane
          // under the body.
          this.particles.dust(fig.group.position.x, 0.06, 0.2, 18);
          this.particles.flatRing(fig.group.position.x, 0.1, disp[i].color, 1.9, 0.34);
        }
      } else if (fx.thrownT >= 0) {
        const p = Math.min(1, fx.thrownT / 0.24);
        rotZ = -0.85 * Math.sin(Math.PI * p);
        fig.group.position.y += Math.sin(Math.PI * p) * 0.5;
        fig.group.position.x = fx.throwFromX + (px(sf.x) - fx.throwFromX) * easeInOutS(p) + this.sep[i] + fx.pushOff;
        if (p >= 1) { fx.thrownT = -1; fx.downT = 0; }
      } else if (fx.downT >= 0) {
        rotZ = KO_TARGET * (fx.downT < 0.14 ? 1 : Math.max(0, 1 - (fx.downT - 0.14) / 0.3));
        if (fx.downT < 0.14) fig.group.position.y += Math.abs(Math.sin(fx.downT / 0.14 * Math.PI)) * 0.05;
      } else if (fx.launched && sf.state === 'jump' && !sf.moveKey) {
        rotZ = -2.1 * easeInOutS(Math.min(1, fx.launchT / 0.55)); // slow spin near the top
      }
      fig.group.rotation.z = rotZ;
      const mv = sf.moveKey ? MOVES[sf.id][sf.moveKey] : null;
      applyPose(fig, sf, mv, this.time, fx);
      // Contact clamp: the presented strike rests on the defender's
      // capsule surface, never inside the body (clipping pass).
      this.clampContact(i, figs, sfs);
      // Attacker-side contact feedback (collision pass): on the frame
      // after a connection the striking shoulder absorbs (one-frame
      // torso compression), and over the next 2–3 frames the weapon
      // rebounds off the surface — elbow flex + a reach dip — before
      // the recovery continues.
      if (fx.contactT === 1) {
        fig.joints.torso.scale.x *= 1.04; fig.joints.torso.scale.z *= 1.04; fig.joints.torso.scale.y *= 0.96;
        fig.joints.shoulderR.rotation.x += 0.10;
      }
      if (fx.contactT >= 1 && fx.contactT <= 3) {
        const dk = [1, 0.6, 0.3][fx.contactT - 1];
        fig.joints.elbowR.rotation.x -= 0.12 * dk;
        fig.joints.weapon.scale.multiplyScalar(1 - 0.07 * dk);
      }
      // Weapon arc during active frames (V1). v3 (merged in v5): opacity
      // graded by move class — lights whisper, heavies/supers shout.
      if (sf.state === 'attack' && mv && sf.moveFrame >= mv.s && sf.moveFrame < mv.s + mv.a) {
        const tip = fig.joints.weaponTip;
        const wp = new THREE.Vector3();
        tip.getWorldPosition(wp);
        const ang = mv.kind === 'heavy' ? -0.6 + (sf.moveFrame - mv.s) * 0.35 : 0.4;
        const arcOp = mv.kind === 'super' ? 0.6 : mv.kind === 'light' ? 0.32 : 0.5;
        this.particles.showArc(wp.x, wp.y, 0.3, disp[i].color, ang, arcOp);
      }
      // Weapon trail ribbon: follows the REAL tip path through the swing.
      // v2.1 (defect 2): the old strike-frame extrapolation sample (tip
      // pushed 1.4x past its real position, living the ribbon's whole life)
      // is REMOVED — it stretched the strip into a giant solid wedge. The
      // 1-frame smear is the weapon model's own strike-frame stretch in
      // fighters.js (scale 1.3 on moveFrame === move.s), nothing else.
      // v3 whoosh discipline (merged in v5): ribbons push only during the
      // swing — last 2 startup frames + active frames; the old window
      // trailed ~40% into recovery. Lifetime math (0.22 s, span/path caps
      // in TrailRibbon) is unchanged.
      if (sf.state === 'attack' && mv && sf.moveFrame >= mv.s - 2 && sf.moveFrame < mv.s + mv.a) {
        const wp = new THREE.Vector3(); fig.joints.weaponTip.getWorldPosition(wp);
        const bp = new THREE.Vector3(); fig.joints.weapon.getWorldPosition(bp);
        this.trails[i].push(wp, bp, disp[i].color);
      }
      // Super startup: silhouette afterimages as the attacker gathers.
      if (sf.state === 'attack' && mv && mv.kind === 'super' && (sf.moveFrame === 2 || sf.moveFrame === 6 || sf.moveFrame === 10)) {
        this.spawnGhost(fig, disp[i].color, 0.3);
      }
      // Ground dust: dash skids + BRASA's heavy steps.
      if (sf.state === 'dash' && sf.stateT % 4 === 0) this.particles.dust(fig.group.position.x, 0.05, 0, 4);
      if (sf.state === 'walk' && sf.id === 'brasa' && sf.stateT % 16 === 8) this.particles.dust(fig.group.position.x, 0.05, 0, 3);
      this.prevState[i] = sf.state;
      this.prevY[i] = sf.y;
    }
    // Camera: follow the midpoint, zoom slightly with separation; trauma shake.
    // KO framing (G3 3-ko fix): true midpoint (no 0.45 pull toward centre)
    // and a closer camera so the fallen body spans ~30% of frame width and
    // the winner stays fully in-frame with clear space around him.
    const koFighter = match.fighters.find((f) => f.state === 'ko');
    let midX = px((f0.x + f1.x) / 2) * 0.45;
    const sep = Math.abs(f0.x - f1.x) / 100;
    let camZ = 4.1 + Math.max(0, sep - 2.2) * 0.6;
    let lookY = 1.25;
    if (koFighter) {
      midX = px((f0.x + f1.x) / 2);
      const halfW = sep / 2 + 1.3; // both fighters + margin inside the frame
      camZ = Math.max(4.9, halfW / 0.647); // frame half-width = camZ * tan(20deg) * 16/9
      lookY = 1.0;
    }
    // Trauma: sim value + render boost (v3, merged in v5), amplitude =
    // trauma^2 (light hits barely move the camera, heavy ones punch). The
    // boost decays in real time (sync dt), never resets upward except by
    // events, caps at 1, and snaps to exactly 0 at rest.
    if (this.traumaBoost > 0) {
      this.traumaBoost *= Math.exp(-3.0 * dt);
      if (this.traumaBoost < 0.004) this.traumaBoost = 0;
    }
    const trauma = Math.min(1, (match.trauma || 0) + this.traumaBoost);
    const sh = trauma * trauma;
    const shX = Math.sin(this.time * 91.7) * sh * 0.17;
    const shY = Math.cos(this.time * 113.3) * sh * 0.12;
    // Super startup: slow push-in while the attacker gathers (focus rush).
    if (sfs.some((sf) => sf.state === 'attack' && sf.moveKey === 'super')) camZ *= 0.94;
    // Round end: gentle push-in as the loser falls.
    if (match.phase === 'roundEnd') camZ = Math.max(4.35, camZ - Math.min(30, match.phaseT) * 0.012);
    // Clip camera override (movement showcase: the full jump arc must stay
    // in frame — the default framing crops the apex for ~13 frames).
    let camY = 1.7;
    if (opts.camZ) camZ = opts.camZ;
    if (opts.camY) camY = opts.camY;
    if (opts.lookY) lookY = opts.lookY;
    this.camera.position.set(midX + shX, camY + shY, camZ);
    this.camera.lookAt(midX, lookY, 0);
    // Super-hit FOV punch (decays over ~0.28 s).
    if (this.fovT > 0) {
      this.fovT += dt;
      const k = this.fovT / 0.28;
      if (k >= 1) { this.fovT = 0; this.camera.fov = 40; }
      else this.camera.fov = 40 - 5 * Math.sin(Math.PI * k);
      this.camera.updateProjectionMatrix();
    }
    // Consume sim events.
    for (const ev of match.events || []) this.handleEvent(ev, match, figs);
    // ORIN-discipline projectiles from the sim (invisible in v1): glowing
    // spinning shards, tinted to the casting duelist in v4.
    const projs = match.projectiles || [];
    this.projMeshes.forEach((m, i) => {
      const p = projs[i];
      if (!p) { m.visible = false; return; }
      m.visible = true;
      const ownerDisp = p.owner !== undefined ? slotDisplay(match, p.owner) : null;
      const col = new THREE.Color(ownerDisp ? ownerDisp.color : FIGHTERS.orin.color);
      m.material.emissive.copy(col);
      m.position.set(px(p.x), px(p.y), 0.25);
      m.rotation.y += dt * 9; m.rotation.x += dt * 5;
      if (this.frameNo % 3 === 0) {
        this.particles.spawn({ x: m.position.x, y: m.position.y, z: 0.25, vx: 0, vy: 0, vz: 0, life: 0.22, size0: 0.12, size1: 0.01, r: col.r, g: col.g, b: col.b, drag: 0, grav: 0 });
      }
    });
    this.stars.update(dt);
    for (const t of this.trails) t.update(dt);
    this.updateGhosts(dt);
    updateStage(this.stageInner, this.time, dt);
    updateAmbient(this.ambient, dt, this.time);
    this.particles.update(dt);
    this.updateDmgNumbers(dt);
    // Render through the post chain.
    this.post.render(this.scene, this.camera, this.time, this.flash, this.flashColor);
    this.drawHUD(match, opts);
  }

  // v2.1 silhouette afterimage: clone the fighter's CURRENT posed hierarchy,
  // swap every mesh to one fading flat material in the fighter's colour
  // (blob shadow and point light hidden), and leave it standing where the
  // pose was struck. Reads as the fighter's own shape — the old pooled box
  // ghosts (two stacked boxes) read as nothing at clip speed.
  spawnGhost(fig, colorHex, alpha = 0.3) {
    const grp = fig.group.clone(true);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: alpha, depthWrite: false });
    grp.traverse((o) => {
      if (o.isPointLight) { o.visible = false; return; }
      if (o.isMesh) {
        o.castShadow = false; o.receiveShadow = false;
        if (o.geometry && o.geometry.type === 'CircleGeometry') { o.visible = false; return; }
        o.material = mat;
      }
    });
    grp.position.copy(fig.group.position);
    grp.rotation.copy(fig.group.rotation);
    this.scene.add(grp);
    this.ghosts.push({ group: grp, mat, life: 0.3, maxLife: 0.3, alpha });
    if (this.ghosts.length > 8) {
      const old = this.ghosts.shift();
      this.scene.remove(old.group); old.mat.dispose();
    }
  }

  updateGhosts(dt) {
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.scene.remove(g.group); g.mat.dispose();
        this.ghosts.splice(i, 1);
      } else {
        g.mat.opacity = g.alpha * (g.life / g.maxLife);
      }
    }
  }

  handleEvent(ev, match, figs) {
    const f = (i) => match.fighters[i];
    const col = (i) => slotDisplay(match, i).color;
    const at = (i, dx = 0) => ({ x: px(f(i).x + (f(i).facing * 55 + dx)), y: 1.35 + px(f(i).y), z: 0.3 });
    switch (ev.type) {
      case 'hit': {
        // ONE contact point drives everything (collision pass): the
        // clamped surface point from this frame's pose pass — burst,
        // ring, star and damage number all spawn exactly there, on the
        // defender's body surface.
        const p = this.contactPoint(ev, match, figs);
        // v3 hit-feel grading (merged in v5): debris flies along the hit
        // direction (away from the attacker); counts graded into the top
        // band for heavy/super; star and ring scale/life graded by class.
        // The ORIGIN is unchanged — v4's clamped contact point drives all
        // of it, never the unclamped weapon tip.
        const dirX = f(ev.fighter).x >= f(ev.attacker).x ? 1 : -1;
        const n = ev.kind === 'heavy' ? 20 : ev.kind === 'special' ? 16 : ev.kind === 'super' ? 28 : 8;
        this.particles.burst(p.x, p.y, p.z, col(ev.attacker), n, ev.kind === 'super' ? 1.6 : 1, dirX);
        if (ev.kind === 'heavy') this.particles.ring(p.x, p.y, p.z, col(ev.attacker), 1.6, 0.2);
        if (ev.kind === 'special') this.particles.ring(p.x, p.y, p.z, col(ev.attacker), 1.4);
        if (ev.kind === 'super') this.particles.ring(p.x, p.y, p.z, col(ev.attacker), 2.4, 0.26);
        // Kiln Maul's framedata carries groundCrack — the floor answers:
        // shockwave on the floor plane + dust + a small camera nudge.
        if ((MOVE_BY_NAME[ev.move] || {}).groundCrack) {
          this.particles.flatRing(px(f(ev.fighter).x), 0.1, col(ev.attacker), 1.7, 0.3);
          this.particles.dust(px(f(ev.fighter).x), 0.05, 0.1, 10);
          this.traumaBoost = Math.min(1, this.traumaBoost + 0.15);
        }
        // v2: impact star flash + per-kind recoil data for the pose layer.
        this.stars.spawn(p.x, p.y, 0.35, ev.kind === 'light' ? '#FFFFFF' : col(ev.attacker),
          ev.kind === 'super' ? 1.6 : ev.kind === 'heavy' ? 1.15 : ev.kind === 'special' ? 1.0 : 0.65,
          ev.kind === 'light' ? 0.11 : 0.14);
        const defFx = this.fx[ev.fighter];
        if (defFx) {
          defFx.recoilAmp = ev.kind === 'super' ? 1.15 : ev.kind === 'heavy' ? 0.9 : ev.kind === 'special' ? 0.85 : 0.6;
          defFx.hitBand = p.band; // the flinch answers in the band that was hit
          defFx.hitKind = ev.kind;
          const mvHit = MOVE_BY_NAME[ev.move];
          if (mvHit && mvHit.launch) { defFx.launched = true; defFx.launchT = 0; }
        }
        const atkFx = this.fx[ev.attacker];
        if (atkFx) atkFx.contactT = 0; // attacker's rebound/absorb clock starts
        this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.3, text: String(ev.damage), life: 0.7, color: ev.counter ? '#FFD76B' : '#FFFFFF' });
        if (ev.counter) this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.75, text: 'COUNTER', life: 0.7, color: '#FFD76B' });
        break;
      }
      case 'block': {
        // Guard collision reads as its own physical event: the strike
        // lands on the interposed guard at the same clamped contact
        // point — pale steel spark (not body colour), a tight ring, and
        // the braced defender takes a render half-step back.
        const p = this.contactPoint(ev, match, figs);
        // v3 (merged in v5): blocked debris also flies along the hit
        // direction; a blocked heavy/special/super still carries weight —
        // its ring grows to 1.0/0.16 (lights keep the tight guard ring).
        const dirX = f(ev.fighter).x >= f(ev.attacker).x ? 1 : -1;
        this.particles.burst(p.x, p.y, p.z, col(ev.fighter), 10, 0.7, dirX);
        const bKind = (MOVE_BY_NAME[ev.move] || {}).kind;
        if (bKind === 'heavy' || bKind === 'special' || bKind === 'super') {
          this.particles.ring(p.x, p.y, p.z, col(ev.fighter), 1.0, 0.16);
        } else {
          this.particles.ring(p.x, p.y, p.z, col(ev.fighter), 0.8);
        }
        this.stars.spawn(p.x, p.y, 0.35, '#EAF6FF', 0.7);
        const defFx = this.fx[ev.fighter];
        if (defFx) defFx.pushOff = (Math.sign(match.fighters[ev.fighter].x - match.fighters[ev.attacker].x) || 1) * 0.12;
        const atkFx = this.fx[ev.attacker];
        if (atkFx) atkFx.contactT = 0; // the weapon rebounds off the guard too
        this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.3, text: 'BLOCK', life: 0.6, color: '#BFE8FF' });
        break;
      }
      case 'flash':
        // V5: full-screen WHITE hit flash (was attacker-coloured; the super
        // frame read as a colour wash, not a super — G3 2-super fix).
        this.flash = 1;
        this.flashColor = 0xffffff;
        // v2: FOV punch + an afterimage at the attacker on super connection.
        this.fovT = 0.0001;
        if (figs[ev.fighter]) this.spawnGhost(figs[ev.fighter], col(ev.fighter), 0.35);
        break;
      case 'ko':
        this.flash = 1;
        this.flashColor = 0xffffff;
        this.announce = { text: 'K.O.', sub: '', until: this.time + 2.2 };
        // KO burst (V9, G3 3-ko fix): winner-colour burst + impact ring +
        // dust at the impact point, staged at the K.O. moment.
        {
          const wIdx = ev.winner ?? (match.fighters[0].state === 'ko' ? 1 : 0);
          const lIdx = 1 - wIdx;
          const p = at(lIdx, 0);
          // v3 (merged in v5): the KO blow always lands at the top tier,
          // whatever move class killed — the sim grants trauma only by the
          // killing move's kind, so a light that finished a round used to
          // land with zero shake.
          this.traumaBoost = 0.9;
          const dirX = f(lIdx).x >= f(wIdx).x ? 1 : -1;
          this.particles.burst(p.x, Math.max(0.35, p.y), p.z, col(wIdx), 32, 1.6, dirX);
          this.particles.burst(p.x, Math.max(0.35, p.y), p.z, col(wIdx), 14, 0.8, -dirX); // counter-spray
          this.particles.ring(p.x, 0.5, p.z, col(wIdx), 2.6, 0.3);
          this.particles.dust(p.x, 0.05, p.z, 16);
          this.stars.spawn(p.x, Math.max(0.5, p.y), 0.35, col(wIdx), 1.9, 0.16);
        }
        break;
      case 'fight':
        this.announce = { text: 'FIGHT!', sub: '', until: this.time + 1.0 };
        break;
      case 'dash': {
        const p = at(ev.fighter, 0);
        if (figs[ev.fighter]) this.spawnGhost(figs[ev.fighter], col(ev.fighter), 0.28);
        this.particles.dust(p.x, 0.05, 0, 5);
        break;
      }
      case 'afterimage': {
        if (figs[ev.fighter]) this.spawnGhost(figs[ev.fighter], col(ev.fighter), ev.alpha ?? 0.3);
        break;
      }
      case 'land': {
        const p = at(ev.fighter, 0);
        this.particles.dust(p.x, 0.05, 0, 8);
        // v3 (merged in v5): a small floor ring punctuates the landing
        // compression.
        this.particles.flatRing(p.x, 0.1, 0xCBB99B, 0.75, 0.22);
        if (this.fx[ev.fighter]) this.fx[ev.fighter].landT = 0;
        break;
      }
      case 'throwWhiff': {
        if (this.fx[ev.fighter]) this.fx[ev.fighter].throwWhiff = true;
        break;
      }
      case 'throw': {
        const p = at(ev.fighter, 40);
        // v3 (merged in v5): directional debris + impact star + a mid-tier
        // camera nudge — throws carried zero shake before.
        const dirX = f(1 - ev.fighter).x >= f(ev.fighter).x ? 1 : -1;
        this.particles.burst(p.x, p.y, p.z, col(ev.fighter), 18, 1.2, dirX);
        this.particles.ring(p.x, p.y, p.z, col(ev.fighter), 1.6, 0.2);
        this.stars.spawn(p.x, p.y, 0.35, col(ev.fighter), 1.1, 0.13);
        this.traumaBoost = Math.min(1, this.traumaBoost + 0.35);
        // v2: the thrown defender arcs through the air instead of popping
        // 120px sideways in one frame (the sim teleports; the render eases).
        const defFx = this.fx[1 - ev.fighter];
        if (defFx && figs[1 - ev.fighter]) {
          defFx.thrownT = 0;
          defFx.throwFromX = figs[1 - ev.fighter].group.position.x;
        }
        this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.3, text: String(ev.damage), life: 0.7, color: '#FFFFFF' });
        break;
      }
      case 'armor': {
        const p = at(ev.fighter, 0);
        this.particles.burst(p.x, p.y, p.z, '#FFFFFF', 6, 0.6);
        const atkFx = this.fx[1 - ev.fighter];
        if (atkFx) atkFx.contactT = 0; // absorbed hits still rebound the weapon
        break;
      }
      default: break;
    }
  }

  updateDmgNumbers(dt) {
    for (const d of this.dmgNumbers) { d.life -= dt; d.wy += dt * 0.9; }
    this.dmgNumbers = this.dmgNumbers.filter((d) => d.life > 0);
  }

  project(wx, wy) {
    const v = new THREE.Vector3(wx, wy, 0).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }

  // ---- Select screen (v4): a 24-slot grid (breadth) + one large live
  // preview per player (presence) — the Tekken layout. Only the two
  // highlighted duelists are ever live models; the grid is HUD. ----
  renderSelect(sel, stageId, time) {
    this.time = time;
    if (stageId !== this.stageId) this.buildWorld(stageId);
    this.hideAllFigs();
    const c1 = ROSTER[sel.p1], c2 = ROSTER[sel.p2];
    const fake = { state: 'idle', stateT: 0, moveKey: null, moveFrame: 0, y: 0, guarding: false, armor: false, facing: 1 };
    const f1 = this.figFor(c1.id, false);
    f1.group.position.set(-1.45, 0, 0);
    f1.group.rotation.set(0, 0, 0);
    applyPose(f1, fake, null, time);
    f1.group.visible = true;
    const f2 = this.figFor(c2.id, c1.id === c2.id);
    f2.group.position.set(1.45, 0, 0);
    f2.group.rotation.set(0, Math.PI, 0);
    applyPose(f2, fake, null, time + 1.3);
    f2.group.visible = true;
    this.camera.position.set(0, 1.5, 5.4);
    this.camera.lookAt(0, 1.0, 0);
    updateStage(this.stageInner, time, 1 / 60);
    updateAmbient(this.ambient, 1 / 60, time);
    this.particles.update(1 / 60);
    this.post.render(this.scene, this.camera, time, 0, 0xffffff);
    this.drawSelectHUD(sel, stageId);
  }

  // ---- HUD (2D canvas) ----
  panel(x, y, w, h, alpha = 0.92) {
    const c = this.hctx;
    c.fillStyle = `rgba(25,28,38,${alpha})`;
    c.fillRect(x, y, w, h);
    c.strokeStyle = '#3A4156'; c.lineWidth = 2;
    c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  text(str, x, y, font, fill, stroke = '#14161F', align = 'left') {
    const c = this.hctx;
    c.font = font; c.textAlign = align; c.textBaseline = 'alphabetic';
    c.lineWidth = 4; c.strokeStyle = stroke;
    c.strokeText(str, x, y);
    c.fillStyle = fill;
    c.fillText(str, x, y);
  }

  drawHealthBar(x, y, w, frac, ghostFrac, color, flip) {
    const c = this.hctx;
    this.panel(x - 6, y - 6, w + 12, 30);
    // Ghost (recent damage) segment.
    c.fillStyle = '#E8E8E8';
    const gx = flip ? x + w * (1 - ghostFrac) : x;
    c.fillRect(gx, y, w * ghostFrac, 18);
    // Live health.
    const grad = c.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, '#FFF3D6'); grad.addColorStop(1, '#FF5A3C');
    c.fillStyle = grad;
    const hw = w * frac;
    if (flip) c.fillRect(x + w - hw, y, hw, 18);
    else c.fillRect(x, y, hw, 18);
    // Meter ticks.
    c.fillStyle = 'rgba(0,0,0,0.35)';
    for (let i = 1; i < 4; i++) c.fillRect(x + (w / 4) * i - 1, y, 2, 18);
  }

  drawHUD(match, opts = {}) {
    const c = this.hctx;
    c.clearRect(0, 0, W, H);
    const [a, b] = match.fighters;
    const da = slotDisplay(match, 0), db = slotDisplay(match, 1);
    // Names.
    this.text(da.name, 46, 20, '900 26px Arial', da.color, '#14161F', 'left');
    this.text(db.name, W - 46, 20, '900 26px Arial', db.color, '#14161F', 'right');
    this.text(da.title.toUpperCase(), 46, 44, '700 13px Arial', '#C9CDD8', '#14161F', 'left');
    this.text(db.title.toUpperCase(), W - 46, 44, '700 13px Arial', '#C9CDD8', '#14161F', 'right');
    // Health bars (ghost = recent damage, from hp trajectory).
    const ga = Math.min(1, (a.hp + (a.ghostDmg || 0)) / a.maxHp);
    const gb = Math.min(1, (b.hp + (b.ghostDmg || 0)) / b.maxHp);
    this.drawHealthBar(40, 56, 500, a.hp / a.maxHp, ga, da.color, false);
    this.drawHealthBar(W - 540, 56, 500, b.hp / b.maxHp, gb, db.color, true);
    // Timer plate + round pips (lantern flames).
    this.panel(W / 2 - 52, 40, 104, 52);
    const t = Math.max(0, Math.ceil(match.timer / 60));
    this.text(String(t), W / 2, 78, '900 34px Arial', t <= 10 ? '#FF4A3C' : '#F2EDE3', '#14161F', 'center');
    this.text(`ROUND ${match.round}`, W / 2, 108, '700 13px Arial', '#C9CDD8', '#14161F', 'center');
    this.drawPips(W / 2 - 110, 56, match.wins[0], da.color);
    this.drawPips(W / 2 + 110, 56, match.wins[1], db.color, true);
    // Meter bars (bottom) + super-full pulse.
    this.drawMeter(40, 668, 500, a.meter / 100, da.color, 'P1  ' + da.name);
    this.drawMeter(W - 540, 668, 500, b.meter / 100, db.color, 'P2  ' + db.name);
    // Hit counter + tension gauge (centre bottom).
    const combo = Math.max(a.combo, b.combo);
    if (combo >= 2) {
      const whoIdx = a.combo >= b.combo ? 0 : 1;
      const col = slotDisplay(match, whoIdx).color;
      this.panel(W / 2 - 90, 620, 180, 36);
      this.text(`${combo} HITS`, W / 2, 647, '900 24px Arial', col, '#14161F', 'center');
    }
    // Tension gauge: trailing fighter's meter edge.
    const tension = Math.abs(a.hp / a.maxHp - b.hp / b.maxHp);
    this.panel(W / 2 - 70, 668, 140, 16);
    c.fillStyle = '#FFD76B';
    c.fillRect(W / 2 - 68, 670, 136 * tension, 12);
    this.text('TENSION', W / 2, 696, '700 11px Arial', '#C9CDD8', '#14161F', 'center');
    // Mode + AI tier (bottom corners) — HUD storytelling (Addendum).
    this.text(opts.modeLabel || 'VERSUS', 40, 632, '700 14px Arial', '#F2EDE3');
    this.text(opts.tierLabel || '', W - 40, 632, '700 14px Arial', '#F2EDE3', '#14161F', 'right');
    // Damage numbers (projected).
    for (const d of this.dmgNumbers) {
      const p = this.project(d.wx, d.wy);
      const alpha = Math.min(1, d.life / 0.4);
      c.globalAlpha = alpha;
      this.text(d.text, p.x, p.y, '900 30px Arial', d.color);
      c.globalAlpha = 1;
    }
    // Announcements.
    if (this.announce && this.time < this.announce.until) {
      this.text(this.announce.text, W / 2, 300, '900 84px Arial', '#F2EDE3', '#14161F', 'center');
      if (this.announce.sub) this.text(this.announce.sub, W / 2, 340, '700 20px Arial', '#FFD76B', '#14161F', 'center');
    }
    // Winner banner (G3 3-ko fix): second information layer on the KO frame.
    if (match.phase === 'roundEnd') {
      const koIdx = match.fighters.findIndex((f) => f.state === 'ko');
      if (koIdx >= 0) {
        const wd = slotDisplay(match, 1 - koIdx);
        const ld = slotDisplay(match, koIdx);
        this.panel(W / 2 - 280, 348, 560, 66);
        this.text(`${wd.name} WINS THE ROUND`, W / 2, 388, '900 30px Arial', wd.color, '#14161F', 'center');
        this.text(`ROUND ${match.round}  —  ${ld.name} IS DOWN`, W / 2, 412, '700 14px Arial', '#C9CDD8', '#14161F', 'center');
      }
    }
    if (match.phase === 'matchEnd' && match.matchWinner >= 0) {
      const wd = slotDisplay(match, match.matchWinner);
      this.panel(W / 2 - 330, 210, 660, 150);
      this.text(`${wd.name} WINS`, W / 2, 268, '900 56px Arial', wd.color, '#14161F', 'center');
      this.text(`"${wd.line}"`, W / 2, 306, 'italic 700 20px Arial', '#F2EDE3', '#14161F', 'center');
      this.text(`DMG ${match.stats.damageByFighter[match.matchWinner]}   BEST COMBO ${match.stats.longestCombo[match.matchWinner]}   SUPERS ${match.stats.supersLanded}`, W / 2, 336, '700 16px Arial', '#C9CDD8', '#14161F', 'center');
      this.text('R — REMATCH    C — CHANGE FIGHTERS    T — TITLE', W / 2, 396, '700 15px Arial', '#F2EDE3', '#14161F', 'center');
    }
  }

  drawPips(x, y, wins, color, flip = false) {
    const c = this.hctx;
    for (let i = 0; i < 2; i++) {
      const px = flip ? x - i * 26 : x + i * 26;
      // Lantern-flame pip.
      c.beginPath();
      c.moveTo(px, y + 14);
      c.quadraticCurveTo(px - 9, y + 2, px, y - 10);
      c.quadraticCurveTo(px + 9, y + 2, px, y + 14);
      c.closePath();
      if (i < wins) { c.fillStyle = color; c.fill(); }
      else { c.fillStyle = 'rgba(255,255,255,0.14)'; c.fill(); }
      c.strokeStyle = '#3A4156'; c.lineWidth = 2; c.stroke();
    }
  }

  drawMeter(x, y, w, frac, color, label) {
    const c = this.hctx;
    this.panel(x - 6, y - 6, w + 12, 26);
    c.fillStyle = color;
    c.globalAlpha = 0.35;
    c.fillRect(x, y, w, 14);
    c.globalAlpha = 1;
    c.fillRect(x, y, w * frac, 14);
    if (frac >= 1) {
      // Meter-full pulse (V10): rim pulses.
      const pulse = 0.5 + Math.sin(this.time * 8) * 0.5;
      c.strokeStyle = color; c.lineWidth = 2 + pulse * 2;
      c.strokeRect(x - 6, y - 6, w + 12, 26);
    }
    this.text(label, x, y - 10, '700 13px Arial', '#F2EDE3');
    if (frac >= 1) this.text('SUPER READY', x + w, y - 10, '900 13px Arial', color, '#14161F', 'right');
  }

  drawSelectHUD(sel, stageId) {
    const c = this.hctx;
    c.clearRect(0, 0, W, H);
    // Title logotype (composed poster, never a plain menu over an empty scene).
    this.text('LUMEN CLASH', W / 2, 62, '900 54px Arial', '#F2EDE3', '#14161F', 'center');
    this.text('24 DUELISTS  ·  4 DISCIPLINES  ·  3 STAGES  ·  3-TIER AI LADDER', W / 2, 90, '700 15px Arial', '#FFD76B', '#14161F', 'center');
    // Preview info panels: who is highlighted, their discipline, and the
    // discipline's SKILLS, labelled — special and super by name under
    // their own tags (the moves belong to the discipline; the panel
    // says so), with the four normals beneath.
    const info = (idx, x, tag, align) => {
      const ch = ROSTER[idx];
      const d = FIGHTERS[ch.discipline];
      this.panel(x, 112, 322, 178, 0.82);
      const tx = align === 'left' ? x + 16 : x + 306;
      this.text(`${tag} — ${ch.name}`, tx, 142, '900 23px Arial', ch.color, '#14161F', align);
      this.text(ch.title.toUpperCase(), tx, 164, '700 13px Arial', '#C9CDD8', '#14161F', align);
      this.text(DISCIPLINE_LABEL[ch.discipline], tx, 186, '700 11px Arial', d.color, '#14161F', align);
      const mv = d.moves; // [light, heavy, crouch, air, special, super]
      const skill = (label, name, y, nameColor) => {
        if (align === 'left') {
          this.text(label, x + 16, y, '900 11px Arial', '#8A90A2', '#14161F', 'left');
          this.text(name.toUpperCase(), x + 82, y, '900 12px Arial', nameColor, '#14161F', 'left');
        } else {
          this.text(label, x + 306, y, '900 11px Arial', '#8A90A2', '#14161F', 'right');
          this.text(name.toUpperCase(), x + 240, y, '900 12px Arial', nameColor, '#14161F', 'right');
        }
      };
      skill('SPECIAL', mv[4], 210, d.color);
      skill('SUPER', mv[5], 230, '#FFD76B');
      [mv[0], mv[1], mv[2], mv[3]].forEach((m, i) => {
        if (align === 'left') {
          this.text(m.toUpperCase(), x + 16 + (i % 2) * 158, 254 + Math.floor(i / 2) * 18, '700 11px Arial', '#F2EDE3', '#14161F', 'left');
        } else {
          this.text(m.toUpperCase(), x + 306 - (1 - (i % 2)) * 158, 254 + Math.floor(i / 2) * 18, '700 11px Arial', '#F2EDE3', '#14161F', 'right');
        }
      });
    };
    info(sel.p1, 30, 'P1', 'left');
    info(sel.p2, W - 352, 'P2', 'right');
    // The 24-slot grid: one row per discipline, six duelists per row.
    const gx = 150, gy = 448, cw = 178, chh = 50, gap = 6;
    const rows = ['brasa', 'vesk', 'orin', 'tallow'];
    rows.forEach((disc, r) => {
      const y = gy + r * (chh + gap);
      const d = FIGHTERS[disc];
      this.text(d.name, 138, y + 31, '900 17px Arial', d.color, '#14161F', 'right');
      for (let colI = 0; colI < 6; colI++) {
        const idx = r * 6 + colI;
        const ch = ROSTER[idx];
        const x = gx + colI * (cw + gap);
        this.panel(x, y, cw, chh, 0.85);
        c.fillStyle = d.color; c.fillRect(x, y, cw, 4);
        this.text(ch.name, x + cw / 2, y + 30, '900 15px Arial', '#F2EDE3', '#14161F', 'center');
        this.text(`No. ${String(ch.num).padStart(2, '0')}`, x + cw / 2, y + 45, '700 10px Arial', '#8A90A2', '#14161F', 'center');
        if (sel.p1 === idx) { c.strokeStyle = '#FFD76B'; c.lineWidth = 3; c.strokeRect(x - 2, y - 2, cw + 4, chh + 4); this.text('P1', x + 8, y + 18, '900 13px Arial', '#FFD76B', '#14161F', 'left'); }
        if (sel.p2 === idx) { c.strokeStyle = '#39D5E8'; c.lineWidth = 3; c.strokeRect(x + 2, y + 2, cw - 4, chh - 4); this.text('P2', x + cw - 8, y + 18, '900 13px Arial', '#39D5E8', '#14161F', 'right'); }
      }
    });
    // Controls strip + stage readout.
    this.text(`STAGE — ${STAGES[stageId].name}`, W / 2, 690, '700 14px Arial', '#F2EDE3', '#14161F', 'center');
    this.text('P1: A/D + W/S — CHOOSE    P2: ARROWS — CHOOSE    Z/X — STAGE    ENTER — FIGHT    T — AI LADDER', W / 2, 710, '700 12px Arial', '#C9CDD8', '#14161F', 'center');
  }
}
