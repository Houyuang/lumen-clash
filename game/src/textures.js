// LUMEN CLASH — textures.js
// Procedural CanvasTexture painters (TEXTURE PASS: no flat material colours
// anywhere). Every texture is painted once at load from the palette table in
// config.js — grain, wear, variation, mottling. No external assets.
import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function tex(c, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function grain(ctx, w, h, n, alpha) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(120 + Math.random() * 135);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}
// Hex colour -> rgba() string at the given alpha.
function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function blotches(ctx, w, h, colors, n, rMin, rMax) {
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = rMin + Math.random() * (rMax - rMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const col = colors[Math.floor(Math.random() * colors.length)];
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// Stone floor: joints + mottling + wear (Promenade).
export function stoneTexture() {
  const w = 512, h = 512, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#5A6B6B'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, ['rgba(38,52,54,0.35)', 'rgba(138,160,160,0.30)', 'rgba(70,90,88,0.30)'], 46, 20, 90);
  // Stone joints.
  ctx.strokeStyle = 'rgba(20,28,30,0.85)'; ctx.lineWidth = 4;
  for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 64;
    for (let x = off; x <= w; x += 128) { ctx.beginPath(); ctx.moveTo(x, row * 64); ctx.lineTo(x, row * 64 + 64); ctx.stroke(); }
  }
  // Wet sheen streaks near the bottom (waterline).
  blotches(ctx, w, h, ['rgba(127,179,200,0.25)'], 18, 30, 80);
  grain(ctx, w, h, 2600, 0.08);
  return tex(c, 3, 1);
}

// Riveted iron floor (Foundry): plates + rivets + rust streaks.
export function ironTexture() {
  const w = 512, h = 512, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#4A464E'; ctx.fillRect(0, 0, w, h);
  blotches(ctx, w, h, ['rgba(122,74,46,0.35)', 'rgba(42,39,46,0.4)', 'rgba(110,106,117,0.3)'], 40, 20, 80);
  ctx.strokeStyle = 'rgba(20,18,24,0.9)'; ctx.lineWidth = 3;
  for (let y = 0; y <= h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let x = 0; x <= w; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  // Rivets.
  for (let y = 64; y < h; y += 128) for (let x = 64; x < w; x += 128) {
    ctx.fillStyle = '#6E6A75'; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 2.5, 0, 7); ctx.fill();
  }
  // Rust streaks running down.
  for (let i = 0; i < 22; i++) {
    const x = Math.random() * w, y = Math.random() * h, len = 20 + Math.random() * 60;
    ctx.strokeStyle = 'rgba(122,74,46,0.35)'; ctx.lineWidth = 3 + Math.random() * 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y + len); ctx.stroke();
  }
  grain(ctx, w, h, 2400, 0.09);
  return tex(c, 3, 1);
}

// Plank floor (Rooftops): grain lines + plank gaps + wear.
export function plankTexture() {
  const w = 512, h = 512, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#4A3826'; ctx.fillRect(0, 0, w, h);
  for (let p = 0; p < 8; p++) {
    const y0 = p * 64;
    ctx.fillStyle = ['#4A3826', '#54402C', '#423221', '#5A4832'][p % 4];
    ctx.fillRect(0, y0, w, 64);
    // Wood grain.
    ctx.strokeStyle = 'rgba(30,20,10,0.4)'; ctx.lineWidth = 1.5;
    for (let g = 0; g < 9; g++) {
      const gy = y0 + 6 + g * 6 + Math.random() * 3;
      ctx.beginPath(); ctx.moveTo(0, gy);
      ctx.bezierCurveTo(w * 0.3, gy + 3, w * 0.6, gy - 3, w, gy + 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(15,10,5,0.9)'; ctx.fillRect(0, y0, w, 3);
    const joint = (p * 173) % w;
    ctx.fillRect(joint, y0, 3, 64);
  }
  grain(ctx, w, h, 2000, 0.07);
  return tex(c, 3, 1);
}

// Cloth / robe paint: fine weave + directional fold shading (G3 fix —
// the old 30-blotch wear read as Dalmatian spots on every fighter).
// Fold shading follows the body: darker in the fold valleys, lighter on the
// raised ridges. Alphas are low so the wear is invisible at thumbnail scale
// and reads as material, not pattern, at full size. No blotches anywhere.
export function clothTexture(base, shade) {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  // Fine weave: faint horizontal + vertical threads.
  ctx.strokeStyle = 'rgba(0,0,0,0.05)'; ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 3) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < w; x += 3) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  // Directional fold bands: valley (shade) -> ridge (light) across each band.
  // Strong enough to survive the bright stage grade (ORIN's ivory robe
  // blew out to paper-white with the old 0.16 alpha).
  for (let x0 = 0; x0 < w; x0 += 36) {
    const g = ctx.createLinearGradient(x0, 0, x0 + 36, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.45, hexA(shade, 0.28));
    g.addColorStop(0.8, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x0, 0, 36, h);
  }
  grain(ctx, w, h, 1500, 0.06);
  return tex(c, 1, 1);
}

// Brushed satin steel (VESK): vertical streaks + one soft horizontal sheen
// band. Reads as metal at a glance — nothing like cloth or wax.
export function steelTexture(base, shade, light) {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 170; i++) {
    const x = Math.random() * w;
    const bright = Math.random() < 0.5;
    ctx.strokeStyle = bright ? `rgba(255,255,255,${0.04 + Math.random() * 0.10})` : hexA(shade, 0.05 + Math.random() * 0.09);
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 8, h); ctx.stroke();
  }
  // Soft sheen band across the upper third (light catching the steel).
  const g = ctx.createLinearGradient(0, 70, 0, 140);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, hexA(light, 0.12));
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 70, w, 70);
  grain(ctx, w, h, 900, 0.05);
  return tex(c, 1, 1);
}

// Melted wax (TALLOW): smooth base + soft vertical drip streaks + a faint
// top sheen. No grain scale, no folds — wax is not cloth.
export function waxTexture(base, shade) {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * w, y0 = Math.random() * h * 0.5, len = 60 + Math.random() * 140;
    const gw = 5 + Math.random() * 9;
    const g = ctx.createLinearGradient(x, y0, x, y0 + len);
    g.addColorStop(0, hexA(shade, 0.12));
    g.addColorStop(1, hexA(shade, 0));
    ctx.fillStyle = g; ctx.fillRect(x - gw / 2, y0, gw, len);
  }
  const sheen = ctx.createLinearGradient(0, 0, 0, 90);
  sheen.addColorStop(0, 'rgba(255,255,255,0.09)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen; ctx.fillRect(0, 0, w, 90);
  grain(ctx, w, h, 1000, 0.05);
  return tex(c, 1, 1);
}

// Matte armour (BRASA): fine speckle + faint horizontal brushing + panel
// seams with a light edge below each seam. Dark, heavy, nothing like steel.
export function armourTexture(base, shade, light) {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  // Faint horizontal brushing.
  ctx.strokeStyle = 'rgba(0,0,0,0.04)'; ctx.lineWidth = 1;
  for (let y = 0; y < h; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  // Panel seams: dark line + light edge below (plate construction).
  for (const y of [85, 170]) {
    ctx.fillStyle = hexA(shade, 0.35); ctx.fillRect(0, y, w, 2);
    ctx.fillStyle = hexA(light, 0.10); ctx.fillRect(0, y + 2, w, 2);
  }
  // Edge wear: small light specks clustered near the top edge.
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + Math.random() * 0.07})`;
    ctx.fillRect(Math.random() * w, Math.random() * 60, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  grain(ctx, w, h, 2200, 0.07);
  return tex(c, 1, 1);
}

// Roof tiles (Rooftops): rows of overlapping tile arcs with a moonlit top
// edge on each row. Painted in the stage tile palette (config MATERIALS.tile).
export function tileTexture() {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#3E4A6B'; ctx.fillRect(0, 0, w, h);
  const rowH = 32, tileW = 32;
  for (let row = 0; row < h / rowH; row++) {
    const y0 = row * rowH;
    const off = (row % 2) * tileW / 2;
    // Moonlit top edge of the row.
    ctx.fillStyle = 'rgba(210,222,245,0.28)'; ctx.fillRect(0, y0, w, 2);
    for (let x = -tileW; x < w + tileW; x += tileW) {
      const cx = x + off;
      // Tile body: shaded arc.
      ctx.fillStyle = row % 2 ? '#38435F' : '#424E70';
      ctx.beginPath(); ctx.arc(cx + tileW / 2, y0 + rowH, tileW / 2 - 1, Math.PI, 0); ctx.fill();
      // Tile edge shadow (the overlap gap).
      ctx.strokeStyle = 'rgba(20,24,40,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx + tileW / 2, y0 + rowH, tileW / 2 - 1, Math.PI, 0); ctx.stroke();
      // Highlight on the tile crown.
      ctx.strokeStyle = 'rgba(210,222,245,0.20)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(cx + tileW / 2, y0 + rowH, tileW / 2 - 5, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    }
  }
  grain(ctx, w, h, 1200, 0.05);
  return tex(c, 3, 2);
}

// Foundry back wall (G3 fix): charcoal + violet-dark rivet plates with ember
// glow falloff around each furnace mouth (mouths at world x -6.5/-2.2/2.2/6.5,
// y 0.7; wall spans x -8..8, y 0..7). No region is one flat colour.
export function foundryWallTexture() {
  const w = 1024, h = 512, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#232026'; ctx.fillRect(0, 0, w, h);
  // Violet-dark variation, low alpha, small scale (wall texture, not spots).
  blotches(ctx, w, h, ['rgba(46,35,64,0.30)', 'rgba(20,16,22,0.35)', 'rgba(58,44,80,0.22)'], 26, 18, 60);
  // Ember glow falloff around each furnace mouth.
  const mouths = [160, 397, 627, 864]; // canvas x of the four mouths
  for (const mx of mouths) {
    const my = 461; // canvas y of mouth centre (y 0.7 of 7)
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, 120);
    g.addColorStop(0, 'rgba(255,122,46,0.55)');
    g.addColorStop(0.35, 'rgba(255,122,46,0.22)');
    g.addColorStop(1, 'rgba(255,122,46,0)');
    ctx.fillStyle = g; ctx.fillRect(mx - 130, my - 130, 260, 260);
  }
  // Rivet plate grid: dark seams + rivets at intersections.
  ctx.strokeStyle = 'rgba(10,8,12,0.8)'; ctx.lineWidth = 3;
  for (let x = 0; x <= w; x += 128) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  for (let y = 0; y <= h; y += 128) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let y = 64; y < h; y += 128) for (let x = 64; x < w; x += 128) {
    ctx.fillStyle = '#6E6A75'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.arc(x - 1.5, y - 1.5, 2, 0, 7); ctx.fill();
  }
  // Dark ceiling band at the top.
  const top = ctx.createLinearGradient(0, 0, 0, 70);
  top.addColorStop(0, 'rgba(10,8,12,0.85)');
  top.addColorStop(1, 'rgba(10,8,12,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, w, 70);
  grain(ctx, w, h, 2000, 0.06);
  return tex(c, 1, 1);
}

// Brushed metal: vertical streaks.
export function metalTexture(base, streak) {
  const w = 256, h = 256, c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * w;
    ctx.strokeStyle = `rgba(${streak},${0.05 + Math.random() * 0.12})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 8, h); ctx.stroke();
  }
  // Small, faint wear only — large blotches on metal read as spots (G3).
  blotches(ctx, w, h, ['rgba(0,0,0,0.12)'], 6, 6, 18);
  grain(ctx, w, h, 900, 0.06);
  return tex(c, 1, 1);
}

// Radial glow sprite (additive): white core -> transparent.
export function glowTexture() {
  const w = 128, h = 128, c = canvas(w, h), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Rain streak sprite.
export function rainTexture() {
  const w = 32, h = 128, c = canvas(w, h), ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(200,225,240,0)');
  g.addColorStop(0.5, 'rgba(200,225,240,0.85)');
  g.addColorStop(1, 'rgba(200,225,240,0)');
  ctx.fillStyle = g;
  ctx.fillRect(13, 0, 6, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// v3: soft elongated cloud sprite (512x128) — overlapping radial blobs with
// transparent edges, for the Rooftops drifting cloud bands.
export function cloudTexture() {
  const w = 512, h = 128, c = canvas(w, h), ctx = c.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 30; i++) {
    const x = 40 + rnd() * (w - 80), y = 44 + rnd() * 40, r = 22 + rnd() * 38;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.16)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft round particle sprite.
export function dotTexture() {
  const w = 64, h = 64, c = canvas(w, h), ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
