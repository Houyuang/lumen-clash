// LUMEN CLASH — main.js
// Fixed-step loop (60fps sim), screens: title / select / versus / trial /
// attract / match-end. Keyboard: two players on one keyboard (GDD §11).
// Shot mode (?shot=impact|super|ko|select&seed=N) stages one deterministic
// frame and stops — the headless screenshot path.
import { Match } from './sim.js';
import { aiProvider } from './ai.js';
import { GameRenderer, W, H } from './render.js';
import { KeyboardInput, P1_KEYS, P2_KEYS } from './input.js';
import { AudioEngine } from './audio.js';
import { stageShot } from './shots.js';
import { stageClip } from './clips.js';
import { STAGE_ORDER, STEP } from './config.js';
import { ROSTER } from './roster.js';
import { mulberry32 } from './random.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const clipName = params.get('clip');
const seed = parseInt(params.get('seed') || '1', 10);

const canvas3d = document.getElementById('gl');
const hudCanvas = document.getElementById('hud');
const renderer = new GameRenderer(canvas3d, hudCanvas);
const audio = new AudioEngine();

function fit() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas3d.style.width = `${W * s}px`; canvas3d.style.height = `${H * s}px`;
  hudCanvas.style.width = `${W * s}px`; hudCanvas.style.height = `${H * s}px`;
}
window.addEventListener('resize', fit);
fit();

// ---------------- Shot mode: stage one frozen frame, then stop. ----------------
// ---- clip mode (motion evidence): step a staged director scenario at a
// fixed 60 Hz from rAF; sets document.title='CLIP-DONE' when finished and
// exposes window.__clipStats so the capture tool can verify the content. ----
function runClip(name) {
  // The roster sampler can be captured in segment parts (seg/endseg URL
  // params) so a long evidence capture survives as shorter pieces that
  // the capture tool concatenates; the default is the full run.
  const segOpts = name === 'roster'
    ? { startSeg: parseInt(params.get('seg') || '0', 10), endSeg: parseInt(params.get('endseg') || '4', 10) }
    : undefined;
  const sc = stageClip(name, seed, segOpts);
  if (!sc) { document.title = 'CLIP-DONE'; return; }
  renderer.buildWorld(sc.match.stageId);
  renderer.particles.rand = mulberry32(seed * 101 + 7);
  // Clip capture renders at the webm's native 854x480 (capture.py encodes
  // 854x480 either way): per-step sim-locked sync multiplies the render
  // count ~7x vs the old batched loop, and under software GL the 720p
  // frame cost dominates wall-clock. Aspect is unchanged (16:9), so the
  // framing/composition is identical — only the raster is smaller.
  renderer.renderer.setSize(854, 480, false);
  renderer.post.resize(854, 480);
  renderer.camera.aspect = 854 / 480;
  renderer.camera.updateProjectionMatrix();
  const stats = { hits: 0, blocks: 0, moves: [] };
  const moveSet = new Set();
  // Sim-locked frame capture for the evidence clips: ONE sim step per rAF,
  // one sync per step, one JPEG every 2nd sim frame (= 30 fps of game time).
  // v2.1 (defects 1+2): the old loop batched many sim steps per rAF and
  // synced once, so render-side clocks (KO fall, trail ages, ghosts) ran on
  // sync time instead of game time and per-step events (landings, hits)
  // were overwritten before the renderer ever saw them — a 0.4 s fall fell
  // entirely between two syncs and a 0.22 s trail lived ~3 s of game time.
  // Per-step sync makes every render clock a game-time clock and delivers
  // every event. Host speed no longer matters: rAF just runs slower.
  const wantCapture = params.get('capture') === '1';
  const frames64 = [];
  let frames = 0;
  let finished = false;
  const syncOpts = { modeLabel: sc.label, tierLabel: sc.tier };
  // Movement showcase: pull the camera back/up so the full jump arc stays
  // in frame (the default framing cropped the apex for ~13 frames).
  if (name === 'movement') { syncOpts.camZ = 7.3; syncOpts.camY = 2.5; syncOpts.lookY = 1.85; }
  // Throw showcase: the pair meets near the right side and the +120 px
  // throw carries the defender past the default frame edge — pull back so
  // the arc, the knockdown and the get-up all stay in frame.
  if (name === 'throw') { syncOpts.camZ = 5.9; syncOpts.lookY = 1.15; }
  function grab() {
    if (wantCapture && frames % 2 === 0) frames64.push(canvas3d.toDataURL('image/jpeg', 0.72));
  }
  renderer.sync(sc.match, 0, syncOpts); // frame 0: staged opening state
  grab();
  function frame() {
    if (frames < sc.maxFrames) {
      sc.match.step([sc.providers[0](sc.match, 0), sc.providers[1](sc.match, 1)]);
      for (const ev of sc.match.events) {
        if (ev.type === 'hit') { stats.hits += 1; if (!moveSet.has(ev.move)) { moveSet.add(ev.move); stats.moves.push(ev.move); } }
        if (ev.type === 'block') stats.blocks += 1;
      }
      frames += 1;
    }
    renderer.sync(sc.match, STEP, syncOpts);
    grab();
    if (!finished && (sc.done(sc.match, frames) || frames >= sc.maxFrames)) {
      finished = true;
      stats.frames = frames; // sim frames stepped (60 Hz) — capture paces the webm from this
      window.__clipStats = stats;
      if (wantCapture) window.__clipFrames = frames64;
      document.title = 'CLIP-DONE';
      document.getElementById('status').textContent = `clip ${name} done`;
      return;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (params.get('sweep')) {
  // Pose-sweep tooling (clipping pass verification): results on
  // window.__sweep, completion signalled via the title.
  import('./sweep.js').then((sw) => {
    const dbg = params.get('debug');
    const prb = params.get('probe');
    const flr = params.get('floor');
    if (flr) {
      const [cid, mk] = flr.split(':');
      window.__sweep = { floor: sw.floorDebug(renderer, cid, mk) };
    } else if (prb) {
      window.__sweep = { probe: sw.probe(renderer, prb) };
    } else if (dbg) {
      const [cid, mk, did, gp] = dbg.split(':');
      window.__sweep = { debug: sw.debugClamp(renderer, cid, mk, did || 'porcelain', gp ? parseFloat(gp) : 0.62) };
    } else {
      window.__sweep = sw.runSweep(renderer);
    }
    document.title = 'SWEEP-DONE';
    document.getElementById('status').textContent = 'sweep done';
  });
} else if (clipName) {
  runClip(clipName);
} else if (shotName) {
  renderer.particles.rand = mulberry32(seed * 101 + 7);
  let modeLabel = 'VERSUS';
  if (shotName === 'select') {
    renderer.renderSelect({ p1: 0, p2: 7 }, 'promenade', 1.7);
    renderer.renderSelect({ p1: 0, p2: 7 }, 'promenade', 1.7);
  } else {
    const { match } = stageShot(shotName, seed);
    if (shotName === 'super') modeLabel = 'VERSUS — SUPER';
    if (shotName === 'ko') modeLabel = 'VERSUS — K.O.';
    renderer.buildWorld(match.stageId);
    // Render a few frames so particles/ambient settle into the frozen frame.
    // G3 fix: the KO burst is staged at the K.O. moment — 9 settle frames let
    // the ring and burst fade to nothing before the capture. 5 frames keeps
    // the burst and ring at peak while the white hit-flash has decayed to a
    // veil (0.25 -> 0.11 post mix) instead of a fog that washes the scene.
    const settle = 5;
    for (let i = 0; i < settle; i++) {
      renderer.sync(match, STEP, { modeLabel, tierLabel: 'FLAME vs FLAME' });
      if (i === 0) match.events = [];
    }
  }
  document.title = 'SHOT-READY';
  document.getElementById('status').textContent = `shot ${shotName} ready`;
} else {
  runGame();
}

function runGame() {
  const p1kb = new KeyboardInput(P1_KEYS);
  const p2kb = new KeyboardInput(P2_KEYS);
  let screen = 'title';
  let match = null;
  // v4: selection state is a ROSTER index per player (grid order); the
  // sim only ever receives the picked duelist's discipline.
  let p1Idx = 0, p2Idx = 7, stageId = 'promenade';
  let trial = null; // { idx, opponents: [{char, tier}], wins }
  let attract = null;
  let prevPhase = '';
  let paused = false;
  let slowmo = 0; // frames of KO slow-mo remaining (render-side pacing)
  let acc = 0, last = performance.now();

  function newMatch(a, b, stage, s, chars) {
    match = new Match(a, b, stage, s);
    if (chars) match.chars = chars; // render-side roster picks; the sim ignores this
    renderer.buildWorld(stage);
    renderer.announce = { text: `ROUND 1`, sub: 'FIGHT!', until: 1.5 };
    prevPhase = '';
    return match;
  }
  function startVersus() {
    screen = 'fight';
    trial = null;
    const c1 = ROSTER[p1Idx], c2 = ROSTER[p2Idx];
    newMatch(c1.discipline, c2.discipline, stageId, (Math.random() * 1e9) | 0, [c1.id, c2.id]);
  }
  function startTrial() {
    // The ladder draws opponents from across the whole roster (never the
    // player's own duelist), tiers rising SPARK -> BEACON.
    const me = ROSTER[p1Idx].id;
    const pool = ROSTER.filter((c) => c.id !== me);
    const picks = [pool[2], pool[7], pool[11], pool[15], pool[19], pool[22]];
    const tiers = ['SPARK', 'SPARK', 'FLAME', 'FLAME', 'BEACON', 'BEACON'];
    trial = { idx: 0, opponents: picks.map((c, i) => ({ char: c.id, discipline: c.discipline, tier: tiers[i] })), wins: 0 };
    screen = 'fight';
    const o = trial.opponents[0];
    newMatch(ROSTER[p1Idx].discipline, o.discipline, STAGE_ORDER[0], (Math.random() * 1e9) | 0, [me, o.char]);
  }
  // Attract mode cycles roster matchups (fresh pairing + stage each time).
  const ATTRACT_PAIRS = [
    ['goliath', 'porcelain'], ['hanako', 'jin'], ['magma', 'ocelot'], ['lumen', 'kenji'],
    ['frost', 'willow'], ['tinny', 'rae'], ['vitra', 'miro'], ['pressure', 'zahir'],
    ['kuro', 'cera'], ['verde', 'mama'], ['bruno', 'oriko'], ['vesper', 'willow'],
  ];
  let attractIdx = 0;
  function nextAttract() {
    const [a, b] = ATTRACT_PAIRS[attractIdx % ATTRACT_PAIRS.length];
    const stage = STAGE_ORDER[attractIdx % STAGE_ORDER.length];
    attractIdx += 1;
    const m = new Match(ROSTER.find((c) => c.id === a).discipline, ROSTER.find((c) => c.id === b).discipline, stage, 42 + attractIdx * 7);
    m.chars = [a, b];
    renderer.buildWorld(stage);
    return m;
  }
  function startAttract() {
    screen = 'attract';
    attract = nextAttract();
  }

  const ai1 = aiProvider('FLAME', 11);
  const ai2 = aiProvider('FLAME', 23);
  let trialAI = null;

  window.addEventListener('keydown', (e) => {
    audio.ensure();
    if (e.code === 'KeyM') { audio.muted = !audio.muted; return; }
    if (e.code === 'KeyP' && screen === 'fight') { paused = !paused; return; }
    if (screen === 'title') {
      if (e.code === 'Enter') { screen = 'select'; return; }
      if (e.code === 'KeyA') { startAttract(); return; }
      p1kb.keyDown(e.code, match ? match.frame : 0);
      p2kb.keyDown(e.code, match ? match.frame : 0);
      return;
    }
    if (screen === 'select') {
      // Grid navigation: rows are disciplines, columns wrap within a row.
      const moveCursor = (idx, dc, dr) => {
        const row = Math.min(3, Math.max(0, Math.floor(idx / 6) + dr));
        const col = (idx % 6 + dc + 6) % 6;
        return row * 6 + col;
      };
      const si = STAGE_ORDER.indexOf(stageId);
      if (e.code === 'KeyA') p1Idx = moveCursor(p1Idx, -1, 0);
      if (e.code === 'KeyD') p1Idx = moveCursor(p1Idx, 1, 0);
      if (e.code === 'KeyW') p1Idx = moveCursor(p1Idx, 0, -1);
      if (e.code === 'KeyS') p1Idx = moveCursor(p1Idx, 0, 1);
      if (e.code === 'ArrowLeft') p2Idx = moveCursor(p2Idx, -1, 0);
      if (e.code === 'ArrowRight') p2Idx = moveCursor(p2Idx, 1, 0);
      if (e.code === 'ArrowUp') p2Idx = moveCursor(p2Idx, 0, -1);
      if (e.code === 'ArrowDown') p2Idx = moveCursor(p2Idx, 0, 1);
      if (e.code === 'KeyZ') stageId = STAGE_ORDER[(si + 2) % 3];
      if (e.code === 'KeyX') stageId = STAGE_ORDER[(si + 1) % 3];
      if (e.code === 'Enter') startVersus();
      if (e.code === 'KeyT') startTrial();
      if (e.code === 'Escape') screen = 'title';
      return;
    }
    if (screen === 'attract') { screen = 'title'; return; }
    if (screen === 'fight') {
      if (match && match.phase === 'matchEnd') {
        if (e.code === 'KeyR') {
          if (trial) { startTrial(); } else startVersus();
          return;
        }
        if (e.code === 'KeyC') { screen = 'select'; return; }
        if (e.code === 'KeyT') { screen = 'title'; return; }
      }
      p1kb.keyDown(e.code, match ? match.frame : 0);
      p2kb.keyDown(e.code, match ? match.frame : 0);
    }
  });
  window.addEventListener('keyup', (e) => { p1kb.keyUp(e.code); p2kb.keyUp(e.code); });

  function modeLabel() {
    if (screen === 'attract') return 'ATTRACT — AI vs AI';
    if (trial) return `LANTERN TRIAL — MATCH ${trial.idx + 1}/${trial.opponents.length}`;
    return 'VERSUS — LOCAL 2P';
  }
  function tierLabel() {
    if (screen === 'attract') return 'FLAME vs FLAME';
    if (trial) return trial.opponents[trial.idx].tier;
    return '';
  }

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;

    if (screen === 'title' || screen === 'select') {
      // Title: attract match running behind the poster; select: posed roster.
      if (screen === 'title') {
        // Attract match behind the poster — do NOT switch screens here.
        if (!attract) attract = nextAttract();
        acc += dt;
        while (acc >= STEP) {
          attract.step([ai1(attract, 0), ai2(attract, 1)]);
          acc -= STEP;
          if (attract.phase === 'matchEnd') attract = nextAttract();
        }
        renderer.sync(attract, STEP, { modeLabel: 'LUMEN CLASH', tierLabel: '' });
        const c = renderer.hctx;
        c.fillStyle = 'rgba(10,12,18,0.45)';
        c.fillRect(0, 0, W, H);
        renderer.text('LUMEN CLASH', W / 2, 200, '900 88px Arial', '#F2EDE3', '#14161F', 'center');
        renderer.text('24 DUELISTS  ·  4 DISCIPLINES  ·  3 STAGES  ·  3-TIER AI LADDER', W / 2, 240, '700 18px Arial', '#FFD76B', '#14161F', 'center');
        renderer.text('ENTER — CHARACTER SELECT      A — ATTRACT MODE', W / 2, 640, '700 18px Arial', '#F2EDE3', '#14161F', 'center');
      } else {
        renderer.renderSelect({ p1: p1Idx, p2: p2Idx }, stageId, now / 1000);
      }
      return;
    }

    if (screen === 'attract') {
      acc += dt;
      while (acc >= STEP) {
        attract.step([ai1(attract, 0), ai2(attract, 1)]);
        acc -= STEP;
        if (attract.phase === 'matchEnd') attract = nextAttract();
      }
      renderer.sync(attract, STEP, { modeLabel: modeLabel(), tierLabel: tierLabel() });
      return;
    }

    // Fight screen.
    if (!match) return;
    if (!paused) {
      // KO slow-mo: first 0.8s of roundEnd runs at 0.25x.
      let scale = 1;
      if (match.phase === 'roundEnd' && match.phaseT < 48) scale = 0.25;
      acc += dt * scale;
      let steps = 0;
      while (acc >= STEP && steps < 5) {
        const i1 = p1kb.drain(match.frame);
        const i2 = p2kb.drain(match.frame);
        let in1 = { axis: p1kb.axis(), crouch: p1kb.crouching(), pressed: i1.map((e) => e.action) };
        let in2 = { axis: p2kb.axis(), crouch: p2kb.crouching(), pressed: i2.map((e) => e.action) };
        if (trial) {
          if (!trialAI) trialAI = aiProvider(trial.opponents[trial.idx].tier, 99);
          in2 = trialAI(match, 1);
        }
        const evs = match.step([in1, in2]);
        for (const ev of evs) audio.playEvent(ev);
        acc -= STEP;
        steps += 1;
        if (match.phase === 'intro' && prevPhase !== 'intro') {
          renderer.announce = { text: `ROUND ${match.round}`, sub: 'FIGHT!', until: renderer.time + 1.2 };
        }
        prevPhase = match.phase;
        if (match.phase === 'matchEnd' && trial) {
          if (match.matchWinner === 0) {
            trial.wins += 1;
            trial.idx += 1;
            if (trial.idx < trial.opponents.length) {
              const o = trial.opponents[trial.idx];
              setTimeout(() => { newMatch(ROSTER[p1Idx].discipline, o.discipline, STAGE_ORDER[trial.idx % 3], (Math.random() * 1e9) | 0, [ROSTER[p1Idx].id, o.char]); trialAI = null; }, 60);
            }
          } else {
            trial = null; // trial failed; back to versus flow on rematch
          }
        }
      }
    }
    renderer.sync(match, STEP, { modeLabel: modeLabel(), tierLabel: tierLabel() });
    if (paused) {
      renderer.text('PAUSED — P TO RESUME', W / 2, 360, '900 40px Arial', '#F2EDE3', '#14161F', 'center');
    }
  }
  requestAnimationFrame(frame);
}
