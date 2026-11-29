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
import { FIGHTER_ORDER, STAGE_ORDER, STEP } from './config.js';
import { mulberry32 } from './random.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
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
if (shotName) {
  renderer.particles.rand = mulberry32(seed * 101 + 7);
  let modeLabel = 'VERSUS';
  if (shotName === 'select') {
    renderer.renderSelect([0, 1], 'promenade', 1.7);
    renderer.renderSelect([0, 1], 'promenade', 1.7);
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
  let p1Id = 'brasa', p2Id = 'vesk', stageId = 'promenade';
  let trial = null; // { idx, opponents: [{fighter, tier}], wins }
  let attract = null;
  let prevPhase = '';
  let paused = false;
  let slowmo = 0; // frames of KO slow-mo remaining (render-side pacing)
  let acc = 0, last = performance.now();

  function newMatch(a, b, stage, s) {
    match = new Match(a, b, stage, s);
    renderer.buildWorld(stage);
    renderer.announce = { text: `ROUND 1`, sub: 'FIGHT!', until: 1.5 };
    prevPhase = '';
    return match;
  }
  function startVersus() {
    screen = 'fight';
    trial = null;
    newMatch(p1Id, p2Id, stageId, (Math.random() * 1e9) | 0);
  }
  function startTrial() {
    const others = FIGHTER_ORDER.filter((f) => f !== p1Id);
    trial = { idx: 0, opponents: [
      { fighter: others[0], tier: 'SPARK' },
      { fighter: others[1], tier: 'FLAME' },
      { fighter: others[2], tier: 'BEACON' },
      { fighter: p1Id, tier: 'BEACON' },
    ], wins: 0 };
    screen = 'fight';
    const o = trial.opponents[0];
    newMatch(p1Id, o.fighter, STAGE_ORDER[0], (Math.random() * 1e9) | 0);
  }
  function startAttract() {
    screen = 'attract';
    attract = new Match('brasa', 'orin', 'promenade', 42);
    renderer.buildWorld('promenade');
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
      const fi = FIGHTER_ORDER.indexOf(p1Id);
      const fj = FIGHTER_ORDER.indexOf(p2Id);
      const si = STAGE_ORDER.indexOf(stageId);
      if (e.code === 'KeyA') p1Id = FIGHTER_ORDER[(fi + 3) % 4];
      if (e.code === 'KeyD') p1Id = FIGHTER_ORDER[(fi + 1) % 4];
      if (e.code === 'ArrowLeft') p2Id = FIGHTER_ORDER[(fj + 3) % 4];
      if (e.code === 'ArrowRight') p2Id = FIGHTER_ORDER[(fj + 1) % 4];
      if (e.code === 'KeyW') stageId = STAGE_ORDER[(si + 3) % 3];
      if (e.code === 'KeyS') stageId = STAGE_ORDER[(si + 1) % 3];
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
    if (trial) return `LANTERN TRIAL — MATCH ${trial.idx + 1}/4`;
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
        if (!attract) { attract = new Match('brasa', 'orin', 'promenade', 42); renderer.buildWorld('promenade'); }
        acc += dt;
        while (acc >= STEP) {
          attract.step([ai1(attract, 0), ai2(attract, 1)]);
          acc -= STEP;
          if (attract.phase === 'matchEnd') { attract = new Match('vesk', 'tallow', 'foundry', 43); renderer.buildWorld('foundry'); }
        }
        renderer.sync(attract, STEP, { modeLabel: 'LUMEN CLASH', tierLabel: '' });
        const c = renderer.hctx;
        c.fillStyle = 'rgba(10,12,18,0.45)';
        c.fillRect(0, 0, W, H);
        renderer.text('LUMEN CLASH', W / 2, 200, '900 88px Arial', '#F2EDE3', '#14161F', 'center');
        renderer.text('4 LAMPWRIGHT FIGHTERS  ·  24 ATTACKS  ·  3 STAGES  ·  3-TIER AI LADDER', W / 2, 240, '700 18px Arial', '#FFD76B', '#14161F', 'center');
        renderer.text('ENTER — CHARACTER SELECT      A — ATTRACT MODE', W / 2, 640, '700 18px Arial', '#F2EDE3', '#14161F', 'center');
      } else {
        renderer.renderSelect([FIGHTER_ORDER.indexOf(p1Id), FIGHTER_ORDER.indexOf(p2Id)], stageId, now / 1000);
      }
      return;
    }

    if (screen === 'attract') {
      acc += dt;
      while (acc >= STEP) {
        attract.step([ai1(attract, 0), ai2(attract, 1)]);
        acc -= STEP;
        if (attract.phase === 'matchEnd') { attract = new Match('vesk', 'tallow', 'foundry', 43); renderer.buildWorld('foundry'); }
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
              setTimeout(() => { newMatch(p1Id, o.fighter, STAGE_ORDER[trial.idx % 3], (Math.random() * 1e9) | 0); trialAI = null; }, 60);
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
