// LUMEN CLASH — framedata.js
// The GDD §4 tables as data. Columns: S startup · A active · R recovery (frames
// at 60fps) · Dmg · HS hitstop · Stun hitstun/blockstun · Guard height · range.
// Reach ladder: VESK heavy > TALLOW heavy > ORIN shards > BRASA anything.
// Damage ladder runs exactly backwards (stronger costs recovery frames + HP).
// Ranges are in px on the fight plane (fighter half-width ~34px, throw range 70).
export const MOVES = {
  brasa: {
    light:   { name: 'Cinder Jab',    input: 'L',   s: 5,  a: 3, r: 10, dmg: 50,  hs: 3, stun: 11, bstun: 8,  guard: 'mid',  range: 100,  vfx: 'V1+V2', kind: 'light' },
    heavy:   { name: 'Kiln Maul',     input: 'H',   s: 16, a: 5, r: 22, dmg: 80, hs: 5, stun: 18, bstun: 13, guard: 'overhead', range: 112, vfx: 'V1+V2+V3', kind: 'heavy', groundCrack: true },
    crouch:  { name: 'Ash Sweep',     input: 'dL',  s: 7,  a: 3, r: 12, dmg: 50,  hs: 3, stun: 10, bstun: 7,  guard: 'low',  range: 108, vfx: 'V7', kind: 'light' },
    air:     { name: 'Falling Stove', input: 'aH',  s: 9,  a: 6, r: 8,  dmg: 95,  hs: 4, stun: 16, bstun: 12, guard: 'overhead', range: 110, vfx: 'V1+V7', kind: 'heavy', air: true },
    special: { name: 'Barge of Coals',input: 'Sp',  s: 12, a: 6, r: 20, dmg: 75,  hs: 5, stun: 19, bstun: 14, guard: 'mid',  range: 130, vfx: 'V2', kind: 'special', armor: [10, 14], chip: 0.10, travel: 60 },
    super:   { name: 'KILNFALL',      input: 'Su',  s: 16, a: 8, r: 30, dmg: 240, hs: 6, stun: 30, bstun: 20, guard: 'overhead', range: 150, vfx: 'V5+V3', kind: 'super', chip: 0.15, launch: true },
  },
  vesk: {
    light:   { name: 'Needle Tap',    input: 'L',   s: 6,  a: 2, r: 15, dmg: 28,  hs: 3, stun: 9,  bstun: 6,  guard: 'mid',  range: 110, vfx: 'V1', kind: 'light' },
    heavy:   { name: 'Ribbon Cut',    input: 'H',   s: 14, a: 4, r: 20, dmg: 46,  hs: 4, stun: 15, bstun: 11, guard: 'mid',  range: 125, vfx: 'V1', kind: 'heavy' },
    crouch:  { name: 'Ankle Stitch',  input: 'dL',  s: 5,  a: 2, r: 9,  dmg: 32,  hs: 3, stun: 9,  bstun: 6,  guard: 'low',  range: 118, vfx: 'V1', kind: 'light' },
    air:     { name: 'Skewer Dive',   input: 'aH',  s: 8,  a: 5, r: 8,  dmg: 68,  hs: 4, stun: 14, bstun: 10, guard: 'overhead', range: 130, vfx: 'V4', kind: 'heavy', air: true },
    special: { name: 'Lunge Filament',input: 'Sp',  s: 11, a: 4, r: 18, dmg: 60,  hs: 4, stun: 16, bstun: 12, guard: 'mid',  range: 150, vfx: 'V1+V4', kind: 'special', chip: 0.10, travel: 150 },
    super:   { name: 'THOUSAND CUTS', input: 'Su',  s: 12, a: 10, r: 24, dmg: 200, hs: 2,  stun: 20, bstun: 16, guard: 'mid',  range: 170, vfx: 'V4+V2', kind: 'super', chip: 0.15, multi: 6, dashThrough: true },
  },
  orin: {
    light:   { name: 'Shard Tap',     input: 'L',   s: 6,  a: 3, r: 10, dmg: 45,  hs: 3, stun: 10, bstun: 7,  guard: 'mid',  range: 108, vfx: 'V2', kind: 'light' },
    heavy:   { name: 'Twin Prism',    input: 'H',   s: 12, a: 4, r: 18, dmg: 46,  hs: 4, stun: 16, bstun: 12, guard: 'mid',  range: 128, vfx: 'V1', kind: 'heavy', multi: 2 },
    crouch:  { name: 'Low Facet',     input: 'dL',  s: 6,  a: 3, r: 11, dmg: 40,  hs: 3, stun: 10, bstun: 7,  guard: 'low',  range: 104, vfx: 'V1', kind: 'light' },
    air:     { name: 'Falling Facet', input: 'aH',  s: 10, a: 5, r: 8,  dmg: 85,  hs: 4, stun: 15, bstun: 11, guard: 'overhead', range: 120, vfx: 'V1', kind: 'heavy', air: true },
    special: { name: 'Prism Bolt',    input: 'Sp',  s: 15, a: 0, r: 20, dmg: 55,  hs: 4, stun: 15, bstun: 12, guard: 'mid',  range: 999, vfx: 'V1', kind: 'special', chip: 0.10, projectile: true, projSpeed: 520 },
    super:   { name: 'REFRACTION CAGE', input: 'Su', s: 18, a: 30, r: 26, dmg: 230, hs: 5, stun: 24, bstun: 22, guard: 'mid',  range: 200, vfx: 'V5', kind: 'super', chip: 0.15, multi: 5 },
  },
  tallow: {
    light:   { name: 'Wick Snap',     input: 'L',   s: 5,  a: 3, r: 9,  dmg: 33,  hs: 3, stun: 10, bstun: 7,  guard: 'mid',  range: 120, vfx: 'V1', kind: 'light' },
    heavy:   { name: 'Candlewhip',    input: 'H',   s: 14, a: 4, r: 24, dmg: 42,  hs: 4, stun: 16, bstun: 12, guard: 'mid',  range: 122, vfx: 'V1', kind: 'heavy' },
    crouch:  { name: 'Melt Pool',     input: 'dL',  s: 6,  a: 3, r: 11, dmg: 45,  hs: 3, stun: 10, bstun: 7,  guard: 'low',  range: 106, vfx: 'V7', kind: 'light' },
    air:     { name: 'Drip Drop',     input: 'aH',  s: 9,  a: 5, r: 8,  dmg: 85,  hs: 4, stun: 15, bstun: 11, guard: 'overhead', range: 112, vfx: 'V1', kind: 'heavy', air: true },
    special: { name: 'Snarewick',     input: 'Sp',  s: 13, a: 4, r: 22, dmg: 60,  hs: 5, stun: 18, bstun: 13, guard: 'mid',  range: 190, vfx: 'V1', kind: 'special', chip: 0.10, pullIn: true },
    super:   { name: 'SNUFF OUT',     input: 'Su',  s: 10, a: 3, r: 34, dmg: 250, hs: 6, stun: 30, bstun: 0,  guard: 'grab', range: 90,  vfx: 'V5', kind: 'super', chip: 0, grab: true },
  },
};

// Advantage on block (GDD estimate, contact on first active frame):
// AdvB = blockstun - ((active - 1) + recovery). Recomputed live in combat.js.
export function advantageOnBlock(move) {
  return move.bstun - ((move.a - 1) + move.r);
}
