// LUMEN CLASH character gallery — procedural surface library.
// Playbook U5/U6: every surface is painted on canvas at build time; detail
// lives in colour, never in geometry. Each painter draws THREE channels in
// one pass (colour + height + optional emissive), in the spirit of gta1's
// dual-channel canvasTextures.js. Height is converted to a real normal map
// (Sobel), so materials carry true normal variation, not just albedo noise.
// Builds are reproducible: all painters run off a seeded RNG (checklist #9).
import * as THREE from 'three';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function shade(hex, amt) {
  const c = new THREE.Color(hex);
  const t = amt > 0 ? new THREE.Color('#ffffff') : new THREE.Color('#000000');
  c.lerp(t, Math.abs(amt));
  return `#${c.getHexString()}`;
}

// height canvas -> normal map canvas (Sobel)
function heightToNormal(hc, strength = 2.0) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = cnv(w, h); const octx = out.getContext('2d');
  const img = octx.createImageData(w, h); const d = img.data;
  const hv = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (hv(x + 1, y) - hv(x - 1, y)) * strength;
    const dy = (hv(x, y + 1) - hv(x, y - 1)) * strength;
    const inv = 1 / Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4;
    d[i] = (-dx * inv * 0.5 + 0.5) * 255;
    d[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
    d[i + 2] = inv * 255;
    d[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  return out;
}

// Generic grain: speckle + soft blotches on both channels.
function grain(g, P, n = 2600, blotch = 26, contrast = 0.10) {
  const { c, h, W, H, rnd } = g;
  for (let i = 0; i < blotch; i++) {
    const x = rnd() * W, y = rnd() * H, r = 20 + rnd() * 90;
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    const col = rnd() > 0.5 ? '255,255,255' : '0,0,0';
    gr.addColorStop(0, `rgba(${col},${0.05 + rnd() * 0.06})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  const id = c.getImageData(0, 0, W, H), dd = id.data;
  for (let i = 0; i < dd.length; i += 4) {
    const nz = (rnd() - 0.5) * 255 * contrast;
    dd[i] += nz; dd[i + 1] += nz; dd[i + 2] += nz;
  }
  c.putImageData(id, 0, 0);
  h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
  for (let i = 0; i < n; i++) {
    const v = 110 + (rnd() * 90) | 0;
    h.fillStyle = `rgb(${v},${v},${v})`;
    h.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}

function baseFill(g, hex) {
  g.c.fillStyle = hex; g.c.fillRect(0, 0, g.W, g.H);
  g.h.fillStyle = '#808080'; g.h.fillRect(0, 0, g.W, g.H);
  if (g.e) { g.e.fillStyle = '#000'; g.e.fillRect(0, 0, g.W, g.H); }
}

// ---------------------------------------------------------------- painters
// Each painter: (g, P) with g={c,h,e,W,H,rnd}, P = palette/params.
export const PAINTERS = {
  // cloth weave — gi, kimono, nomad wraps (diagonal=true gives denim)
  weave(g, P) {
    baseFill(g, P.base); grain(g, P, 1500, 18, 0.06);
    const { c, h, W, H } = g; const step = P.step || 5;
    c.globalAlpha = 0.16; h.globalAlpha = 0.5;
    for (let x = 0; x < W; x += step) { c.fillStyle = (x / step) % 2 ? shade(P.base, -0.16) : shade(P.base, 0.10); c.fillRect(x, 0, step / 2, H); }
    for (let y = 0; y < H; y += step) { c.fillStyle = (y / step) % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'; c.fillRect(0, y, W, step / 2); }
    if (P.diag) { c.save(); c.translate(W / 2, H / 2); c.rotate(Math.PI / 4); c.globalAlpha = 0.10; for (let x = -W; x < W; x += step) { c.fillStyle = '#000'; c.fillRect(x, -H, 1.5, H * 2); } c.restore(); }
    c.globalAlpha = 1; h.globalAlpha = 1;
    if (P.stain) { // grease/wear blotches (mechanic, golem cloth)
      for (let i = 0; i < 14; i++) { const x = g.rnd() * W, y = g.rnd() * H, r = 12 + g.rnd() * 42; const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(20,14,8,0.35)'); gr.addColorStop(1, 'rgba(20,14,8,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    }
  },
  // brushed metal — steel, chrome-ish satin, rapier blades
  brushed(g, P) {
    baseFill(g, P.base); grain(g, P, 900, 10, 0.05);
    const { c, h, W, H, rnd } = g;
    for (let i = 0; i < 340; i++) {
      const x = rnd() * W; const light = rnd() > 0.5;
      c.strokeStyle = light ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)';
      c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (rnd() - 0.5) * 6, H); c.stroke();
      h.strokeStyle = 'rgba(255,255,255,0.06)'; h.beginPath(); h.moveTo(x, 0); h.lineTo(x, H); h.stroke();
    }
    if (P.scratch) for (let i = 0; i < 22; i++) { const x = rnd() * W, y = rnd() * H; c.strokeStyle = 'rgba(230,235,240,0.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 60, y + (rnd() - 0.5) * 14); c.stroke(); }
  },
  // porcelain glaze with crackle (doll)
  porcelain(g, P) {
    baseFill(g, P.base || '#F4EFE6'); grain(g, P, 700, 22, 0.03);
    const { c, h, W, H, rnd } = g;
    c.strokeStyle = P.crack || 'rgba(90,80,70,0.5)'; h.strokeStyle = 'rgba(40,40,40,0.8)';
    for (let i = 0; i < 46; i++) { // crackle web
      let x = rnd() * W, y = rnd() * H; c.lineWidth = 0.7; h.lineWidth = 1;
      c.beginPath(); c.moveTo(x, y); h.beginPath(); h.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += (rnd() - 0.5) * 46; y += (rnd() - 0.5) * 46; c.lineTo(x, y); h.lineTo(x, y); }
      c.stroke(); h.stroke();
    }
    if (P.floral) { // painted blue floral sprigs
      c.fillStyle = P.floral;
      for (let i = 0; i < 12; i++) { const x = rnd() * W, y = rnd() * H; for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.4, 2.4, a, 0, 7); c.fill(); } c.fillStyle = P.floral; c.beginPath(); c.arc(x, y, 2.2, 0, 7); c.fillStyle = '#C46A7A'; c.fill(); c.fillStyle = P.floral; }
    }
  },
  // wood grain — puppet, dryad bark (rough=true -> bark)
  wood(g, P) {
    baseFill(g, P.base); const { c, h, W, H, rnd } = g;
    for (let x = 0; x < W; x += 3) {
      const wob = Math.sin(x * 0.05) * 3 + Math.sin(x * 0.013) * 7;
      c.strokeStyle = `rgba(30,18,8,${0.05 + 0.10 * Math.abs(Math.sin(x * 0.11))})`;
      c.lineWidth = 1 + rnd() * 1.6; c.beginPath(); c.moveTo(x, -6);
      c.bezierCurveTo(x + wob, H * 0.33, x - wob, H * 0.66, x + wob * 0.5, H + 6); c.stroke();
      h.strokeStyle = 'rgba(0,0,0,0.25)'; h.lineWidth = 1; h.beginPath(); h.moveTo(x, 0); h.lineTo(x + wob * 0.4, H); h.stroke();
    }
    for (let i = 0; i < (P.knots || 4); i++) { const x = rnd() * W, y = rnd() * H; for (let r = 9; r > 1; r -= 2) { c.strokeStyle = 'rgba(25,14,6,0.4)'; c.beginPath(); c.ellipse(x, y, r * 1.4, r, 0.3, 0, 7); c.stroke(); } }
    if (P.rough) { grain(g, P, 3200, 30, 0.16); for (let i = 0; i < 60; i++) { const x = rnd() * W; c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1 + rnd() * 3; c.beginPath(); c.moveTo(x, rnd() * H); c.lineTo(x + (rnd() - 0.5) * 10, rnd() * H); c.stroke(); } }
    else grain(g, P, 900, 12, 0.05);
  },
  // crystal facets — ice monk, prism, sea glass
  crystal(g, P) {
    baseFill(g, P.base); const { c, h, W, H, rnd } = g;
    for (let i = 0; i < 90; i++) {
      const x = rnd() * W, y = rnd() * H, r = 14 + rnd() * 52;
      const tone = shade(P.base, (rnd() - 0.5) * 0.5);
      c.fillStyle = tone; c.globalAlpha = 0.5;
      c.beginPath(); c.moveTo(x, y);
      c.lineTo(x + r, y + r * (rnd() - 0.5)); c.lineTo(x + r * (rnd() - 0.5), y + r); c.closePath(); c.fill();
      h.fillStyle = `rgba(${140 + rnd() * 100},0,0,0.5)`; h.fillStyle = `rgb(${140 + rnd() * 100},${140},${140})`; h.globalAlpha = 0.55; h.beginPath(); h.moveTo(x, y); h.lineTo(x + r, y + r * 0.3); h.lineTo(x + r * 0.3, y + r); h.closePath(); h.fill();
    }
    c.globalAlpha = 1; h.globalAlpha = 1;
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 70, y + (rnd() - 0.5) * 70); c.stroke(); }
  },
  // sandstone / desert rock
  stone(g, P) {
    baseFill(g, P.base); grain(g, P, 5200, 34, 0.13);
    const { c, W, H, rnd } = g;
    for (let y = 0; y < H; y += 22 + rnd() * 26) { // strata bands
      c.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,210' : '60,40,20'},${0.05 + rnd() * 0.08})`;
      c.fillRect(0, y, W, 5 + rnd() * 9);
      g.h.fillStyle = 'rgba(0,0,0,0.3)'; g.h.fillRect(0, y, W, 2);
    }
  },
  // paper fibre with fold creases — origami
  paper(g, P) {
    baseFill(g, P.base || '#F2EEE3'); grain(g, P, 2000, 8, 0.04);
    const { c, h, W, H, rnd } = g;
    c.strokeStyle = 'rgba(120,110,90,0.35)'; h.strokeStyle = 'rgba(0,0,0,0.65)';
    for (let i = 0; i < 7; i++) { const x = rnd() * W; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + (rnd() - 0.5) * 40, H); c.stroke(); h.lineWidth = 2; h.beginPath(); h.moveTo(x, 0); h.lineTo(x, H); h.stroke(); }
    for (let i = 0; i < 5; i++) { const y = rnd() * H; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y + (rnd() - 0.5) * 30); c.stroke(); }
  },
  // bone / ivory
  bone(g, P) {
    baseFill(g, P.base || '#E6DCC4'); grain(g, P, 2400, 20, 0.07);
    const { c, W, H, rnd } = g;
    for (let i = 0; i < 40; i++) { const x = rnd() * W, y = rnd() * H; c.strokeStyle = 'rgba(150,130,95,0.25)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 22, y + 14 + rnd() * 30); c.stroke(); }
  },
  // jaguar rosettes
  spots(g, P) {
    baseFill(g, P.base); grain(g, P, 1600, 16, 0.07);
    const { c, W, H, rnd } = g;
    for (let i = 0; i < 54; i++) {
      const x = rnd() * W, y = rnd() * H, r = 5 + rnd() * 9;
      c.strokeStyle = P.spot || '#191410'; c.lineWidth = 2.6;
      c.beginPath(); c.arc(x, y, r, rnd() * 2, rnd() * 2 + 4.4); c.stroke();
      c.fillStyle = shade(P.base, -0.18); c.beginPath(); c.arc(x, y, r * 0.4, 0, 7); c.fill();
    }
  },
  // diamond quilt — kabuki kimono / harlequin
  quilt(g, P) {
    baseFill(g, P.a); const { c, h, W, H } = g; const s = P.cell || 64;
    for (let y = -1; y < H / s + 1; y++) for (let x = -1; x < W / s + 1; x++) {
      if ((x + y) % 2 === 0) continue;
      c.fillStyle = P.b; c.beginPath();
      c.moveTo(x * s + s / 2, y * s); c.lineTo(x * s + s, y * s + s / 2); c.lineTo(x * s + s / 2, y * s + s); c.lineTo(x * s, y * s + s / 2); c.closePath(); c.fill();
    }
    c.strokeStyle = 'rgba(0,0,0,0.28)'; h.strokeStyle = 'rgba(0,0,0,0.5)';
    for (let i = -H / s; i < W / s + H / s; i++) { c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s + H, H); c.stroke(); c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s - H, H); c.stroke(); }
    grain(g, P, 1200, 10, 0.05);
  },
  // bronze patina / rust oxidation
  patina(g, P) {
    baseFill(g, P.base); grain(g, P, 1600, 26, 0.09);
    const { c, W, H, rnd } = g;
    for (let i = 0; i < 30; i++) {
      const x = rnd() * W, y = rnd() * H, r = 10 + rnd() * 56;
      const gr = c.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, P.pat || 'rgba(62,122,110,0.5)'); gr.addColorStop(1, 'rgba(62,122,110,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
    for (let i = 0; i < 26; i++) { const x = rnd() * W, y = rnd() * H; c.fillStyle = 'rgba(30,20,12,0.25)'; c.beginPath(); c.arc(x, y, 1 + rnd() * 3, 0, 7); c.fill(); } // pitting
  },
  // stained glass cells with lead came
  stained(g, P) {
    const { c, h, W, H, rnd } = g; const cols = P.colors;
    c.fillStyle = cols[0]; c.fillRect(0, 0, W, H); h.fillStyle = '#808080'; h.fillRect(0, 0, W, H);
    const cells = [];
    for (let i = 0; i < 26; i++) cells.push([rnd() * W, rnd() * H]);
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
      let best = 1e9, bi = 0;
      for (let i = 0; i < cells.length; i++) { const d = (cells[i][0] - x) ** 2 + (cells[i][1] - y) ** 2; if (d < best) { best = d; bi = i; } }
      c.fillStyle = cols[bi % cols.length]; c.fillRect(x, y, 4, 4);
    }
    grain(g, P, 800, 6, 0.05);
    c.strokeStyle = '#232329'; c.lineWidth = 5; h.strokeStyle = '#2a2a2a'; h.lineWidth = 6;
    for (let i = 0; i < 12; i++) { const x = rnd() * W, y = rnd() * H; c.beginPath(); c.moveTo(x, y); c.lineTo(rnd() * W, rnd() * H); c.stroke(); h.beginPath(); h.moveTo(x, y); h.lineTo(rnd() * W, rnd() * H); h.stroke(); }
    c.strokeRect(2, 2, W - 4, H - 4);
  },
  // magma rock: dark basalt + emissive cracks (dual channel like gta1)
  magma(g, P) {
    baseFill(g, P.base || '#1E1C1E'); grain(g, P, 4200, 30, 0.14);
    const { c, e, W, H, rnd } = g;
    for (let i = 0; i < 22; i++) {
      let x = rnd() * W, y = rnd() * H;
      for (const ctx of [c, e]) {
        ctx.beginPath(); ctx.moveTo(x, y);
        let px = x, py = y;
        for (let s = 0; s < 6; s++) { px += (rnd() - 0.5) * 60; py += rnd() * 42; ctx.lineTo(px, py); }
      }
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 5; c.stroke();
      if (e) { const gr = e.createLinearGradient(0, 0, 0, H); e.strokeStyle = '#FF6A1F'; e.lineWidth = 2.6; e.stroke(); e.strokeStyle = 'rgba(255,196,107,0.8)'; e.lineWidth = 1.1; e.stroke(); }
      g.h.strokeStyle = 'rgba(0,0,0,0.8)'; g.h.lineWidth = 4; g.h.beginPath(); g.h.moveTo(x, y); g.h.lineTo(x + 20, y + 60); g.h.stroke();
    }
  },
  // leaf with veins
  leaf(g, P) {
    baseFill(g, P.base); grain(g, P, 1200, 14, 0.07);
    const { c, h, W, H, rnd } = g;
    c.strokeStyle = shade(P.base, -0.3); h.strokeStyle = 'rgba(0,0,0,0.5)';
    c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); h.beginPath(); h.moveTo(W / 2, 0); h.lineTo(W / 2, H); h.stroke();
    for (let y = 14; y < H; y += 16) { c.beginPath(); c.moveTo(W / 2, y); c.lineTo(W / 2 + (rnd() - 0.5) * W * 0.8, y + 12); c.stroke(); }
  },
  // melted wax drips
  wax(g, P) {
    baseFill(g, P.base || '#E8DCC0'); grain(g, P, 1100, 18, 0.05);
    const { c, h, W, H, rnd } = g;
    for (let i = 0; i < 26; i++) {
      const x = rnd() * W, len = 30 + rnd() * 130, wdt = 4 + rnd() * 9;
      c.fillStyle = 'rgba(255,250,235,0.5)';
      c.beginPath(); c.ellipse(x, len / 2, wdt / 2, len / 2, 0, 0, 7); c.fill();
      c.beginPath(); c.arc(x, len, wdt / 2, 0, 7); c.fill();
      h.fillStyle = 'rgba(255,255,255,0.55)'; h.beginPath(); h.ellipse(x, len / 2, wdt / 2, len / 2, 0, 0, 7); h.fill();
    }
  },
  // painted tin with chips + scratches (toy soldier)
  tin(g, P) {
    baseFill(g, P.base); grain(g, P, 1000, 14, 0.06);
    const { c, W, H, rnd } = g;
    for (let i = 0; i < 30; i++) { // paint chips showing bare metal
      const x = rnd() * W, y = rnd() * H, r = 1.5 + rnd() * 4;
      c.fillStyle = '#B9BEC6'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.3)'; c.stroke();
    }
    for (let i = 0; i < 18; i++) { const x = rnd() * W, y = rnd() * H; c.strokeStyle = 'rgba(220,225,230,0.4)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 46, y + (rnd() - 0.5) * 10); c.stroke(); }
  },
  // neon circuit traces on dark (emissive channel carries the glow lines)
  circuit(g, P) {
    baseFill(g, P.base || '#101014'); grain(g, P, 900, 8, 0.05);
    const { c, e, W, H, rnd } = g;
    const line = P.line || '#FF3EA5';
    for (let i = 0; i < 30; i++) {
      let x = (rnd() * W / 16 | 0) * 16, y = (rnd() * H / 16 | 0) * 16;
      c.strokeStyle = 'rgba(70,70,90,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y);
      if (e) { e.strokeStyle = line; e.lineWidth = 2.4; e.beginPath(); e.moveTo(x, y); }
      for (let s = 0; s < 4; s++) { if (rnd() > 0.5) x += (rnd() - 0.5) * 128; else y += (rnd() - 0.5) * 128; c.lineTo(x, y); if (e) e.lineTo(x, y); }
      c.stroke(); if (e) e.stroke();
      if (e) { e.fillStyle = line; e.beginPath(); e.arc(x, y, 3.4, 0, 7); e.fill(); }
      c.fillStyle = 'rgba(160,170,200,0.8)'; c.beginPath(); c.arc(x, y, 2.4, 0, 7); c.fill();
    }
  },
  // skin — subtle mottling + pores (Tekken sheen comes from material params)
  skin(g, P) {
    baseFill(g, P.base); grain(g, P, 3600, 30, 0.045);
    const { c, W, H, rnd } = g;
    for (let i = 0; i < 16; i++) { const x = rnd() * W, y = rnd() * H, r = 16 + rnd() * 50; const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(160,60,40,0.06)'); gr.addColorStop(1, 'rgba(160,60,40,0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  },
  // silk gradient bands (dancer)
  silk(g, P) {
    const { c, W, H } = g;
    const gr = c.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, P.a); gr.addColorStop(0.5, P.b); gr.addColorStop(1, P.a);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    grain(g, P, 700, 6, 0.03);
    c.globalAlpha = 0.10;
    for (let x = 0; x < W; x += 7) { c.fillStyle = x % 14 ? '#fff' : '#000'; c.fillRect(x, 0, 2, H); }
    c.globalAlpha = 1;
  },
  // plain grain (stage floor, generic stone/metal)
  plain(g, P) { baseFill(g, P.base); grain(g, P, P.n || 3000, 30, P.contrast || 0.10); },
};

// ------------------------------------------------------------ surface build
const surfaceCache = new Map();
export function makeSurface(kind, P = {}, opts = {}) {
  const key = kind + JSON.stringify(P) + (opts.seed || 0);
  if (surfaceCache.has(key)) return surfaceCache.get(key);
  const S = opts.size || 512;
  const cc = cnv(S, S), hc = cnv(S, S), ec = cnv(S, S);
  const g = { c: cc.getContext('2d'), h: hc.getContext('2d'), e: ec.getContext('2d'), W: S, H: S, rnd: mulberry32((opts.seed || 1) * 7919 + kind.length * 131) };
  g.h.fillStyle = '#808080'; g.h.fillRect(0, 0, S, S);
  PAINTERS[kind](g, P);
  const nc = heightToNormal(hc, opts.normalStrength || 1.6);
  // roughness variation derived from height + speckle (champion: one canvas,
  // several channels — CarMaterials' swatch idea applied per-surface)
  const rc = cnv(S, S); const rctx = rc.getContext('2d');
  rctx.fillStyle = '#b4b4b4'; rctx.fillRect(0, 0, S, S);
  rctx.globalAlpha = 0.45; rctx.drawImage(hc, 0, 0); rctx.globalAlpha = 1;
  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const hasEmissive = PAINTERS[kind] === PAINTERS.magma || PAINTERS[kind] === PAINTERS.circuit;
  const surf = {
    map: tex(cc, true),
    normalMap: tex(nc, false),
    roughnessMap: tex(rc, false),
    emissiveMap: hasEmissive ? tex(ec, true) : null,
  };
  surfaceCache.set(key, surf);
  return surf;
}

// Build a physical material from a surface + Tekken-style PBR params.
export function surfMat(kind, P, params = {}, surfOpts = {}) {
  const s = makeSurface(kind, P, surfOpts);
  const m = new THREE.MeshPhysicalMaterial({
    map: s.map,
    normalMap: s.normalMap,
    normalScale: new THREE.Vector2(params.normalScale ?? 0.7, params.normalScale ?? 0.7),
    roughnessMap: s.roughnessMap,
    roughness: params.roughness ?? 0.8,
    metalness: params.metalness ?? 0.0,
    clearcoat: params.clearcoat ?? 0,
    clearcoatRoughness: params.clearcoatRoughness ?? 0.4,
    sheen: params.sheen ?? 0,
    sheenColor: params.sheenColor ? new THREE.Color(params.sheenColor) : undefined,
    sheenRoughness: params.sheenRoughness ?? 0.5,
    envMapIntensity: params.envMapIntensity ?? 0.7,
    flatShading: params.flatShading ?? false,
    transparent: params.transparent ?? false,
    opacity: params.opacity ?? 1,
    side: params.side ?? THREE.FrontSide,
  });
  if (s.emissiveMap && params.emissive) {
    m.emissiveMap = s.emissiveMap;
    m.emissive = new THREE.Color(params.emissive);
    m.emissiveIntensity = params.emissiveIntensity ?? 1.6;
  }
  if (params.emissivePlain) { m.emissive = new THREE.Color(params.emissivePlain); m.emissiveIntensity = params.emissiveIntensity ?? 1.6; }
  if (params.color) m.color = new THREE.Color(params.color);
  return m;
}

// Plain material with a grain surface but a fixed colour (crowd-style vertex
// colour discipline translated: colour from the palette table, grain shared).
export function grainMat(hex, params = {}, kind = 'plain') {
  return surfMat(kind, { base: hex }, params, { size: 256 });
}
