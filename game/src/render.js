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
import { ParticleSystem } from './particles.js';
import { PostChain } from './post.js';
import { mulberry32 } from './random.js';

export const W = 1280, H = 720;
const px = (v) => v / 100; // sim px -> world units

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
    this.buildWorld('promenade');
  }

  buildWorld(stageId) {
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
    for (let i = 0; i < 2; i++) {
      const fig = figs[i], sf = sfs[i];
      fig.group.visible = true;
      fig.group.position.set(px(sf.x), px(sf.y), 0);
      fig.group.rotation.y = sf.facing > 0 ? 0 : Math.PI;
      if (sf.state === 'ko') {
        // Fallen sideways along the fight plane (head away from the winner),
        // so the body reads horizontally at ~30% of frame width instead of
        // foreshortening into a small smear (G3 3-ko fix).
        fig.group.rotation.x = 0;
        fig.group.rotation.z = Math.PI / 2 * 0.94;
        fig.group.position.y = 0.12;
        fig.group.rotation.y = sf.facing > 0 ? 0 : Math.PI;
      } else {
        fig.group.rotation.x = 0;
        fig.group.rotation.z = 0;
      }
      const mv = sf.moveKey ? MOVES[sf.id][sf.moveKey] : null;
      applyPose(fig, sf, mv, this.time);
      // Weapon arc during active frames (V1).
      if (sf.state === 'attack' && mv && sf.moveFrame >= mv.s && sf.moveFrame < mv.s + mv.a) {
        const tip = fig.joints.weaponTip;
        const wp = new THREE.Vector3();
        tip.getWorldPosition(wp);
        const ang = mv.kind === 'heavy' ? -0.6 + (sf.moveFrame - mv.s) * 0.35 : 0.4;
        this.particles.showArc(wp.x, wp.y, 0.3, sf.id === f0.id ? FIGHTERS[f0.id].color : FIGHTERS[f1.id].color, ang, 0.5);
      }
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
    this.camera.position.set(midX + shX, 1.7 + shY, camZ);
    this.camera.lookAt(midX, lookY, 0);
    // Consume sim events.
    for (const ev of match.events || []) this.handleEvent(ev, match, figs);
    updateAmbient(this.ambient, dt, this.time);
    this.particles.update(dt);
    this.updateDmgNumbers(dt);
    // Render through the post chain.
    this.post.render(this.scene, this.camera, this.time, this.flash, this.flashColor);
    this.drawHUD(match, opts);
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
        this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.3, text: String(ev.damage), life: 0.7, color: ev.counter ? '#FFD76B' : '#FFFFFF' });
        if (ev.counter) this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.75, text: 'COUNTER', life: 0.7, color: '#FFD76B' });
        break;
      }
      case 'block': {
        const p = at(ev.fighter, 0);
        this.particles.burst(p.x, p.y, p.z, col(ev.fighter), 10, 0.7);
        this.dmgNumbers.push({ wx: p.x, wy: p.y + 0.3, text: 'BLOCK', life: 0.6, color: '#BFE8FF' });
        break;
      }
      case 'flash':
        // V5: full-screen WHITE hit flash (was attacker-coloured; the super
        // frame read as a colour wash, not a super — G3 2-super fix).
        this.flash = 1;
        this.flashColor = 0xffffff;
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
        }
        break;
      case 'fight':
        this.announce = { text: 'FIGHT!', sub: '', until: this.time + 1.0 };
        break;
      case 'dash': {
        const p = at(ev.fighter, 0);
        this.particles.ghost(p.x, 0, 0, col(ev.fighter), 0.28);
        this.particles.dust(p.x, 0.05, 0, 5);
        break;
      }
      case 'afterimage': {
        const p = at(ev.fighter, 0);
        this.particles.ghost(p.x, 0, 0, col(ev.fighter), ev.alpha);
        break;
      }
      case 'land': {
        const p = at(ev.fighter, 0);
        this.particles.dust(p.x, 0.05, 0, 8);
        break;
      }
      case 'throw': {
        const p = at(ev.fighter, 40);
        this.particles.burst(p.x, p.y, p.z, col(ev.fighter), 14, 1.2);
        this.particles.ring(p.x, p.y, p.z, col(ev.fighter), 1.6);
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
