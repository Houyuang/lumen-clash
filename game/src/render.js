// LUMEN CLASH — render.js
// Three.js scene assembly + lighting rig + camera director + 2D HUD overlay.
// The sim owns all truth; this file only shows it. Post chain runs every
// frame (post.js). HUD is a 2D canvas: hard-edged ink panels, >=3 type levels,
// semantic colours, lantern-flame round pips (V-14/15/16/17).
import * as THREE from 'three';
import { FIGHTERS, STAGES, PALETTE } from './config.js';
import { MOVES } from './framedata.js';
import { buildFighter, applyPose } from './fighters.js';
import { buildStage, buildAmbient, updateAmbient } from './stages.js';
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
    this.camera = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
    this.camera.position.set(0, 1.7, 4.1);
    this.post = new PostChain(this.renderer, W, H);
    this.particles = new ParticleSystem(this.scene);
    this.particles.rand = Math.random;
    this.time = 0;
    this.flash = 0;
    this.flashColor = 0xffffff;
    this.dmgNumbers = []; // {wx, wy, text, life, color}
    this.announce = null; // {text, sub, until}
    this.stageId = 'promenade';
    this.fighters = [];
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
    // ORIN Prism Bolt projectiles (the sim spawns them; v1 never drew them).
    this.projMeshes = [];
    {
      const geo = new THREE.OctahedronGeometry(0.1);
      const matP = new THREE.MeshStandardMaterial({ color: 0x2a1e40, emissive: new THREE.Color(FIGHTERS.orin.color), emissiveIntensity: 2.4, roughness: 0.2 });
      for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(geo, matP); m.visible = false; this.scene.add(m); this.projMeshes.push(m); }
    }
    this.buildWorld('promenade');
  }

  freshFx() {
    return {
      recoilAmp: null, fold: false, landT: -1, getup: -1,
      thrownT: -1, throwFromX: 0, throwWhiff: false,
      launched: false, launchT: 0, downT: -1,
      koT: -1, koDust: false, walkDir: 1, lastX: null,
    };
  }

  buildWorld(stageId) {
    // Reset per-slot motion fx (a new stage/match starts clean).
    this.fx = [this.freshFx(), this.freshFx()];
    this.prevState = ['', ''];
    this.prevY = [0, 0];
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
    buildStage(this.stageGroup, stageId);
    this.ambient = buildAmbient(this.stageGroup, stageId, mulberry32(1234));
    this.post.setStage(stage);
    if (stageId === 'foundry') {
      // G3 2-super fix: the stage tint wash (0.08 orange) painted the whole
      // frame red. LOOK-LOCK says ember only at the furnace mouths.
      this.post.uniforms.tintAlpha.value = 0.03;
    }
    this.setupLights(stage);
    // (Re)build fighters — all hidden until a mode makes them visible.
    for (const f of this.fighters) this.scene.remove(f.group);
    this.fighters = Object.keys(FIGHTERS).map((id) => buildFighter(id));
    for (const f of this.fighters) { f.group.visible = false; this.scene.add(f.group); }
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
    const figs = [this.fighters.find((f) => f.def.id === f0.id), this.fighters.find((f) => f.def.id === f1.id)];
    const sfs = [f0, f1];
    this.frameNo += 1;
    for (let i = 0; i < 2; i++) {
      const fig = figs[i], sf = sfs[i];
      const fx = this.fx[i];
      const prevSt = this.prevState[i];
      fig.group.visible = true;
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
      if (fx.launched && sf.y === 0 && this.prevY[i] > 0) { fx.launched = false; fx.downT = 0; }
      if (fx.downT >= 0) {
        fx.downT += dt;
        fx.getup = Math.min(1, Math.max(0, (fx.downT - 0.14) / 0.3));
        if (fx.downT > 0.5 || sf.state === 'attack') { fx.downT = -1; fx.getup = -1; }
      }
      fig.group.position.set(px(sf.x), px(sf.y), 0);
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
        if (fx.koT > 0.13 && !fx.koDust) { fx.koDust = true; this.particles.dust(fig.group.position.x, 0.06, 0.2, 12); }
      } else if (fx.thrownT >= 0) {
        const p = Math.min(1, fx.thrownT / 0.24);
        rotZ = -0.85 * Math.sin(Math.PI * p);
        fig.group.position.y += Math.sin(Math.PI * p) * 0.5;
        fig.group.position.x = fx.throwFromX + (px(sf.x) - fx.throwFromX) * easeInOutS(p);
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
      // Weapon arc during active frames (V1).
      if (sf.state === 'attack' && mv && sf.moveFrame >= mv.s && sf.moveFrame < mv.s + mv.a) {
        const tip = fig.joints.weaponTip;
        const wp = new THREE.Vector3();
        tip.getWorldPosition(wp);
        const ang = mv.kind === 'heavy' ? -0.6 + (sf.moveFrame - mv.s) * 0.35 : 0.4;
        this.particles.showArc(wp.x, wp.y, 0.3, sf.id === f0.id ? FIGHTERS[f0.id].color : FIGHTERS[f1.id].color, ang, 0.5);
      }
      // Weapon trail ribbon: follows the REAL tip path through the swing.
      // v2.1 (defect 2): the old strike-frame extrapolation sample (tip
      // pushed 1.4x past its real position, living the ribbon's whole life)
      // is REMOVED — it stretched the strip into a giant solid wedge. The
      // 1-frame smear is the weapon model's own strike-frame stretch in
      // fighters.js (scale 1.3 on moveFrame === move.s), nothing else.
      if (sf.state === 'attack' && mv && sf.moveFrame >= mv.s - 2 && sf.moveFrame <= mv.s + mv.a + Math.ceil(mv.r * 0.4)) {
        const wp = new THREE.Vector3(); fig.joints.weaponTip.getWorldPosition(wp);
        const bp = new THREE.Vector3(); fig.joints.weapon.getWorldPosition(bp);
        this.trails[i].push(wp, bp, FIGHTERS[sf.id].color);
      }
      // Super startup: silhouette afterimages as the attacker gathers.
      if (sf.state === 'attack' && mv && mv.kind === 'super' && (sf.moveFrame === 2 || sf.moveFrame === 6 || sf.moveFrame === 10)) {
        this.spawnGhost(fig, FIGHTERS[sf.id].color, 0.3);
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
    const trauma = match.trauma || 0;
    const sh = trauma * trauma;
    const shX = Math.sin(this.time * 91.7) * sh * 0.14;
    const shY = Math.cos(this.time * 113.3) * sh * 0.1;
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
    // ORIN projectiles from the sim (invisible in v1): glowing spinning shards.
    const projs = match.projectiles || [];
    this.projMeshes.forEach((m, i) => {
      const p = projs[i];
      if (!p) { m.visible = false; return; }
      m.visible = true;
      m.position.set(px(p.x), px(p.y), 0.25);
      m.rotation.y += dt * 9; m.rotation.x += dt * 5;
      if (this.frameNo % 3 === 0) {
        this.particles.spawn({ x: m.position.x, y: m.position.y, z: 0.25, vx: 0, vy: 0, vz: 0, life: 0.22, size0: 0.12, size1: 0.01, r: 0.85, g: 0.75, b: 1, drag: 0, grav: 0 });
      }
    });
    this.stars.update(dt);
    for (const t of this.trails) t.update(dt);
    this.updateGhosts(dt);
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
    const col = (i) => FIGHTERS[f(i).id].color;
    const at = (i, dx = 0) => ({ x: px(f(i).x + (f(i).facing * 55 + dx)), y: 1.35 + px(f(i).y), z: 0.3 });
    switch (ev.type) {
      case 'hit': {
        const p = at(ev.fighter, 0);
        const n = ev.kind === 'heavy' ? 14 : ev.kind === 'special' ? 12 : ev.kind === 'super' ? 20 : 8;
        this.particles.burst(p.x, p.y, p.z, col(ev.attacker), n, ev.kind === 'super' ? 1.6 : 1);
        if (ev.kind === 'heavy' || ev.kind === 'special' || ev.kind === 'super') {
          this.particles.ring(p.x, p.y, p.z, col(ev.attacker), ev.kind === 'super' ? 2.2 : 1.4);
        }
        // v2: impact star flash + per-kind recoil data for the pose layer.
        this.stars.spawn(p.x, p.y, 0.35, ev.kind === 'light' ? '#FFFFFF' : col(ev.attacker),
          ev.kind === 'super' ? 1.5 : ev.kind === 'heavy' ? 1.0 : ev.kind === 'special' ? 0.9 : 0.6);
        const defFx = this.fx[ev.fighter];
        if (defFx) {
          defFx.recoilAmp = ev.kind === 'super' ? 1.15 : ev.kind === 'heavy' ? 0.9 : ev.kind === 'special' ? 0.85 : 0.6;
          const mvHit = MOVE_BY_NAME[ev.move];
          if (mvHit && mvHit.launch) { defFx.launched = true; defFx.launchT = 0; }
        }
        this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.3, text: String(ev.damage), life: 0.7, color: ev.counter ? '#FFD76B' : '#FFFFFF' });
        if (ev.counter) this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.75, text: 'COUNTER', life: 0.7, color: '#FFD76B' });
        break;
      }
      case 'block': {
        const p = at(ev.fighter, 0);
        this.particles.burst(p.x, p.y, p.z, col(ev.fighter), 10, 0.7);
        this.stars.spawn(p.x, p.y, 0.35, col(ev.fighter), 0.55);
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
          this.particles.burst(p.x, Math.max(0.35, p.y), p.z, col(wIdx), 24, 1.6);
          this.particles.ring(p.x, 0.5, p.z, col(wIdx), 2.2);
          this.particles.dust(p.x, 0.05, p.z, 16);
          this.stars.spawn(p.x, Math.max(0.5, p.y), 0.35, col(wIdx), 1.7);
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
        if (this.fx[ev.fighter]) this.fx[ev.fighter].landT = 0;
        break;
      }
      case 'throwWhiff': {
        if (this.fx[ev.fighter]) this.fx[ev.fighter].throwWhiff = true;
        break;
      }
      case 'throw': {
        const p = at(ev.fighter, 40);
        this.particles.burst(p.x, p.y, p.z, col(ev.fighter), 14, 1.2);
        this.particles.ring(p.x, p.y, p.z, col(ev.fighter), 1.6);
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

  // ---- Select screen: 4 fighters posed in a row, wide camera. ----
  renderSelect(cursors, stageId, time) {
    this.time = time;
    if (stageId !== this.stageId) this.buildWorld(stageId);
    const xs = [-2.0, -0.7, 0.7, 2.0];
    Object.keys(FIGHTERS).forEach((id, i) => {
      const fig = this.fighters.find((f) => f.def.id === id);
      fig.group.position.set(xs[i], 0, 0);
      fig.group.rotation.set(0, 0, 0);
      const fake = { state: 'idle', stateT: 0, moveKey: null, moveFrame: 0, y: 0, guarding: false, armor: false };
      applyPose(fig, fake, null, time + i * 1.3);
      fig.group.visible = true;
    });
    this.camera.position.set(0, 1.6, 7.2);
    this.camera.lookAt(0, 1.15, 0);
    updateAmbient(this.ambient, 1 / 60, time);
    this.particles.update(1 / 60);
    this.post.render(this.scene, this.camera, time, 0, 0xffffff);
    this.drawSelectHUD(cursors, stageId);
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
    const da = FIGHTERS[a.id], db = FIGHTERS[b.id];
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
      const who = a.combo >= b.combo ? a : b;
      const col = FIGHTERS[who.id].color;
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
        const w = match.fighters[1 - koIdx];
        const wd = FIGHTERS[w.id];
        const l = match.fighters[koIdx];
        this.panel(W / 2 - 280, 348, 560, 66);
        this.text(`${wd.name} WINS THE ROUND`, W / 2, 388, '900 30px Arial', wd.color, '#14161F', 'center');
        this.text(`ROUND ${match.round}  —  ${FIGHTERS[l.id].name} IS DOWN`, W / 2, 412, '700 14px Arial', '#C9CDD8', '#14161F', 'center');
      }
    }
    if (match.phase === 'matchEnd' && match.matchWinner >= 0) {
      const w = match.fighters[match.matchWinner];
      const wd = FIGHTERS[w.id];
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

  drawSelectHUD(cursors, stageId) {
    const c = this.hctx;
    c.clearRect(0, 0, W, H);
    // Title logotype (composed poster, never a plain menu over an empty scene).
    this.text('LUMEN CLASH', W / 2, 74, '900 64px Arial', '#F2EDE3', '#14161F', 'center');
    this.text('4 LAMPWRIGHT FIGHTERS  ·  24 ATTACKS  ·  3 STAGES  ·  3-TIER AI LADDER', W / 2, 104, '700 16px Arial', '#FFD76B', '#14161F', 'center');
    // Fighter cards: name, style, HP, speed — countable breadth.
    const xs = [160, 480, 800, 1120];
    Object.keys(FIGHTERS).forEach((id, i) => {
      const d = FIGHTERS[id];
      const sel = cursors.includes(i);
      this.panel(xs[i] - 130, 480, 260, 120, sel ? 0.95 : 0.8);
      if (sel) { c.strokeStyle = d.color; c.lineWidth = 3; c.strokeRect(xs[i] - 130, 480, 260, 120); }
      this.text(d.name, xs[i], 512, '900 26px Arial', d.color, '#14161F', 'center');
      this.text(d.title.toUpperCase(), xs[i], 536, '700 13px Arial', '#C9CDD8', '#14161F', 'center');
      this.text(`${d.archetype.toUpperCase()}   HP ${d.hp}`, xs[i], 562, '700 14px Arial', '#F2EDE3', '#14161F', 'center');
      this.text(cursors[0] === i ? 'P1 ◀' : cursors[1] === i ? '▶ P2' : '', xs[i], 588, '900 15px Arial', d.color, '#14161F', 'center');
    });
    // Selected fighter's 6-move list (left panel).
    const sel = FIGHTERS[Object.keys(FIGHTERS)[cursors[0]]];
    this.panel(40, 140, 300, 250, 0.75);
    this.text(`${sel.name} — MOVE LIST`, 60, 172, '900 18px Arial', sel.color, '#14161F', 'left');
    sel.moves.forEach((m, i) => {
      this.text(m, 60, 202 + i * 28, '700 16px Arial', '#F2EDE3', '#14161F', 'left');
    });
    // Stage thumbnails (right panel).
    this.panel(W - 340, 140, 300, 250, 0.75);
    this.text('STAGE — ' + STAGES[stageId].name, W - 320, 172, '700 15px Arial', '#F2EDE3', '#14161F', 'left');
    ['promenade', 'foundry', 'rooftops'].forEach((sid, i) => {
      const y = 196 + i * 56;
      c.fillStyle = sid === stageId ? STAGES[sid].grade.horizon : '#222634';
      c.fillRect(W - 340, y, 280, 44);
      c.strokeStyle = '#3A4156'; c.strokeRect(W - 340, y, 280, 44);
      this.text(STAGES[sid].name, W - 328, y + 29, '700 15px Arial', '#F2EDE3', '#14161F', 'left');
    });
    // Controls strip (both keyboard sides).
    this.text('P1: A/D MOVE · W JUMP · S CROUCH · F LIGHT · G HEAVY · H SPECIAL · T SUPER · V THROW', W / 2, 640, '700 14px Arial', '#F2EDE3', '#14161F', 'center');
    this.text('P2: ARROWS · NUMPAD 1/2/3 LIGHT/HEAVY/SPECIAL · NUMPAD 0 SUPER · NUMPAD ENTER THROW', W / 2, 664, '700 14px Arial', '#F2EDE3', '#14161F', 'center');
    this.text('ENTER — FIGHT    1/2/3 — AI TIER (TRIAL)    ARROWS — CHANGE FIGHTER / STAGE', W / 2, 692, '700 13px Arial', '#C9CDD8', '#14161F', 'center');
  }
}
