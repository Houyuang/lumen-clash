// LUMEN CLASH — input.js
// Two players on one keyboard, 6-frame (100ms) input buffer + buffer-during-hitstop.
// P1: A/D move, W jump, S crouch, F light, G heavy, H special, T super, V throw,
//     double-tap A/D dash. P2: arrows move/jump/crouch, Numpad1 light,
//     Numpad2 heavy, Numpad3 special, Numpad0 super, NumpadEnter throw,
//     double-tap arrows dash. Fallback P2 attacks: , . / and RShift super.
export const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
  light: ['KeyF'], heavy: ['KeyG'], special: ['KeyH'], super: ['KeyT'],
  throw: ['KeyV'],
};
export const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  light: ['Numpad1', 'Comma'], heavy: ['Numpad2', 'Period'], special: ['Numpad3', 'Slash'],
  super: ['Numpad0', 'ShiftRight'], throw: ['NumpadEnter'],
};

// One player's live key state. `pressed` edges are consumed by the buffer.
export class KeyboardInput {
  constructor(map) {
    this.map = map;
    this.held = new Set();      // action names currently held
    this.queue = [];            // { action, frame } pressed edges
    this.codeToAction = new Map();
    for (const [action, codes] of Object.entries(map)) {
      for (const c of codes) this.codeToAction.set(c, action);
    }
    this.lastTap = { left: -999, right: -999 };
    this.tapFrame = 0;
  }
  keyDown(code, frame) {
    const action = this.codeToAction.get(code);
    if (!action) return;
    if (!this.held.has(action)) {
      this.queue.push({ action, frame });
      if (action === 'left' || action === 'right') {
        if (frame - this.lastTap[action] <= 14) this.queue.push({ action: 'dash' + (action === 'left' ? 'Left' : 'Right'), frame });
        this.lastTap[action] = frame;
      }
    }
    this.held.add(action);
  }
  keyUp(code) {
    const action = this.codeToAction.get(code);
    if (action) this.held.delete(action);
  }
  // Drain pressed edges into the sim's 6-frame buffer (called once per sim step).
  drain(frame) {
    const out = this.queue.splice(0);
    return out.filter((e) => frame - e.frame <= 6);
  }
  axis() {
    return (this.held.has('right') ? 1 : 0) - (this.held.has('left') ? 1 : 0);
  }
  crouching() { return this.held.has('down'); }
}

// Scripted input source for shots / attract / tests: a function of (frame) -> actions.
export function scriptedInput(plan) {
  // plan: array of { at, action, hold? } — returns a KeyboardInput-compatible drain.
  let idx = 0;
  return {
    drain(frame) {
      const out = [];
      while (idx < plan.length && plan[idx].at <= frame) {
        out.push({ action: plan[idx].action, frame: plan[idx].at });
        idx += 1;
      }
      return out;
    },
    axis() { return 0; },
    crouching() { return false; },
    held: new Set(),
  };
}
