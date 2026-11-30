// LUMEN CLASH — roster.js
// The 24-duelist roster layer (v4). The frozen sim knows only the FOUR
// disciplines (BRASA / VESK / ORIN / TALLOW) with their proven frame data
// and balance; each duelist is a gallery model + weapon + outfit + name
// fighting under one discipline. Six duelists per discipline, all
// selectable. In-game copy says exactly that — 24 duelists across four
// disciplines, never 24 unique move sets (the discipline owns the moves).
//
// Row order below IS the select-grid order: one row per discipline,
// six duelists per row. `recipe` indexes gallery-recipes.js RECIPES
// (gallery number - 1). `tip` is the weapon's natural reach from the
// hand origin (hand-local units, measured from the recipe geometry);
// `wpnScale` is the in-hand alignment scale derived in ROSTER.md so the
// strike tip lands where the discipline's original weapon tip landed.
import { FIGHTERS } from './config.js';

export const DISCIPLINES = ['brasa', 'vesk', 'orin', 'tallow'];
export const DISCIPLINE_LABEL = {
  brasa: 'BRASA DISCIPLINE — HEAVY POWER',
  vesk: 'VESK DISCIPLINE — FAST BLADE',
  orin: 'ORIN DISCIPLINE — POLE & PROJECTILE',
  tallow: 'TALLOW DISCIPLINE — TRICKSTER MID',
};
// Fallback duelist per discipline when a match carries no roster pick
// (tooling, staged shots before they declare their cast).
export const DEFAULT_CHAR = { brasa: 'goliath', vesk: 'porcelain', orin: 'frost', tallow: 'kenji' };

export const ROSTER = [
  // ---- BRASA discipline (heavy power) ----
  { id: 'goliath', num: 3, name: 'GOLIATH-9', title: 'the Lamp Golem', discipline: 'brasa', color: '#FFB347', core: '#FFD9A0', tip: 0.43, wpnScale: 1.0, line: 'The furnace walks. The furnace decides.' },
  { id: 'bruno', num: 10, name: 'BRUNO', title: 'the Bronze Boxer', discipline: 'brasa', color: '#E0A458', core: '#FFD9A0', tip: 0.34, wpnScale: 1.0, line: 'Wind him up and point him at the problem.' },
  { id: 'pressure', num: 18, name: 'CAPT. PRESSURE', title: 'the Brass Diver', discipline: 'brasa', color: '#C9973F', core: '#FFE9C4', tip: 0.82, wpnScale: 1.42, line: 'Every swing is final at this depth.' },
  { id: 'magma', num: 21, name: 'MAGMA', title: 'the Magma Elemental', discipline: 'brasa', color: '#FF7A1F', core: '#FFC46B', tip: 0.45, wpnScale: 1.0, line: 'The cracks are the map of the next eruption.' },
  { id: 'itzel', num: 6, name: 'ITZEL', title: 'the Sun Priest', discipline: 'brasa', color: '#F39C12', core: '#FFE1A0', tip: 0.73, wpnScale: 1.5, line: 'The duel itself is the offering.' },
  { id: 'vitra', num: 14, name: 'SAINT VITRA', title: 'the Stained-Glass Saint', discipline: 'brasa', color: '#E8A51C', core: '#FFD76B', tip: 1.02, wpnScale: 1.16, line: 'Light goes through her. Opponents do not.' },
  // ---- VESK discipline (fast blade) ----
  { id: 'porcelain', num: 2, name: 'PORCELAIN', title: 'the Cracked Duelist', discipline: 'vesk', color: '#7FB3E8', core: '#D6ECFF', tip: 1.0, wpnScale: 1.5, line: 'Already broken. Nothing left to lose.' },
  { id: 'kuro', num: 13, name: 'KURO', title: 'the Puppet Swordsman', discipline: 'vesk', color: '#C8D6DA', core: '#EFF7FA', tip: 1.08, wpnScale: 1.42, line: 'Nobody has ever seen who is winning his fights for him.' },
  { id: 'verde', num: 11, name: 'CAPT. VERDE', title: 'the Sea-Glass Pirate', discipline: 'vesk', color: '#3FA08C', core: '#A8E8D8', tip: 0.89, wpnScale: 1.5, line: 'Her blade was a bottle before it was a sword.' },
  { id: 'zahir', num: 15, name: 'ZAHIR', title: 'the Sandstone Nomad', discipline: 'vesk', color: '#C8A878', core: '#F0DDB8', tip: 0.92, wpnScale: 1.5, line: 'Half pilgrim, half monument.' },
  { id: 'ocelot', num: 17, name: 'OCELOT', title: 'the Obsidian Jaguar', discipline: 'vesk', color: '#C8922E', core: '#FFC46B', tip: 0.18, wpnScale: 1.0, tipVec: [0, -0.13, 0.15], line: 'The tail is not a costume. Neither are the claws.' },
  { id: 'oriko', num: 16, name: 'ORIKO', title: 'the Origami Fighter', discipline: 'vesk', color: '#E86A5E', core: '#FFD9D2', tip: 0.89, wpnScale: 1.5, line: 'Every crease is a decision she cannot unmake.' },
  // ---- ORIN discipline (pole & projectile) ----
  { id: 'frost', num: 8, name: 'BROTHER FROST', title: 'the Ice Monk', discipline: 'orin', color: '#5E9CC4', core: '#BFF6FF', tip: 1.59, wpnScale: 0.99, line: 'He prays with a spear of his own frozen breath.' },
  { id: 'hanako', num: 5, name: 'HANAKO', title: 'the Kabuki Performer', discipline: 'orin', color: '#E85A78', core: '#FFC4D0', tip: 1.8, wpnScale: 0.88, line: 'Choreography first. Violence second.' },
  { id: 'mama', num: 22, name: 'MAMA BONE', title: 'the Bone Shaman', discipline: 'orin', color: '#57E6C9', core: '#C8FFF2', tip: 1.49, wpnScale: 1.06, line: 'She consults her grandmother mid-fight.' },
  { id: 'lumen', num: 24, name: 'LUMEN', title: 'the Lantern Dancer', discipline: 'orin', color: '#FFBE78', core: '#FFD9A0', tip: 1.32, wpnScale: 1.2, line: 'She carries the lamps this world fights over.' },
  { id: 'tinny', num: 20, name: 'TINNY', title: 'the Tin Toy Soldier', discipline: 'orin', color: '#E85A4E', core: '#FFD9D2', tip: 0.99, wpnScale: 1.5, line: 'Painted cheeks. A completely real bayonet.' },
  { id: 'vesper', num: 4, name: 'DR. VESPER', title: 'the Plague Alchemist', discipline: 'orin', color: '#3FE07A', core: '#B8FFD0', tip: 1.47, wpnScale: 1.07, line: 'He treats duels as dosage problems.' },
  // ---- TALLOW discipline (trickster mid) ----
  { id: 'kenji', num: 1, name: 'KENJI', title: 'the Empty-Hand Saint', discipline: 'tallow', color: '#E9E3D3', core: '#FFFFFF', tip: 0.16, wpnScale: 1.0, line: 'No weapon. No doubt.' },
  { id: 'rae', num: 7, name: 'RAE', title: 'the Dieselpunk Mechanic', discipline: 'tallow', color: '#E87F3A', core: '#FFD0A8', tip: 0.51, wpnScale: 1.5, line: 'She hoists her wrench like a banner.' },
  { id: 'jin', num: 12, name: 'NEON JIN', title: 'the Cyber Monk', discipline: 'tallow', color: '#FF3FA4', core: '#FFC4E4', tip: 1.29, wpnScale: 1.1, line: 'His staff hums in two frequencies of light.' },
  { id: 'cera', num: 9, name: 'BISHOP CERA', title: 'the Wax Bishop', discipline: 'tallow', color: '#EDE4CE', core: '#FFF6DE', tip: 1.5, wpnScale: 0.95, line: 'He melts a little closer to God with every round.' },
  { id: 'willow', num: 19, name: 'WILLOW', title: 'the Willow Dryad', discipline: 'tallow', color: '#7AC74F', core: '#D2FFC8', tip: 1.04, wpnScale: 1.37, line: 'She takes every cut personally, in sap.' },
  { id: 'miro', num: 23, name: 'MIRO', title: 'the Chrome Mime', discipline: 'tallow', color: '#D8D8E8', core: '#FFFFFF', tip: 0.17, wpnScale: 1.0, line: 'The wall you cannot see is the one that stops you.' },
];

// Per-duelist idle life (fluidity pass): [phase, amplitude, rate] for the
// pose engine's idle sampler — every duelist breathes on their own clock.
// Heavy duelists breathe slow and deep; small/mechanical ones tick fast
// and shallow; MIRO barely moves but never reaches zero.
export const IDLE_PARAMS = {
  goliath: [0.0, 1.15, 0.8], bruno: [1.7, 1.0, 0.95], pressure: [3.1, 0.9, 0.85],
  magma: [4.4, 1.25, 0.7], itzel: [2.3, 0.95, 1.0], vitra: [5.2, 0.85, 0.9],
  porcelain: [0.6, 0.8, 1.05], kuro: [2.9, 0.9, 1.0], verde: [4.1, 1.05, 1.1],
  zahir: [1.2, 0.95, 0.9], ocelot: [5.6, 1.1, 1.25], oriko: [3.7, 0.75, 1.15],
  frost: [0.9, 0.85, 0.75], hanako: [2.6, 1.0, 0.95], mama: [4.9, 1.05, 0.85],
  lumen: [1.9, 0.95, 1.0], tinny: [3.3, 0.6, 1.5], vesper: [5.9, 0.9, 0.8],
  kenji: [0.4, 0.9, 0.85], rae: [2.1, 1.05, 1.1], jin: [4.6, 0.9, 1.05],
  cera: [1.4, 0.95, 0.8], willow: [3.9, 1.1, 0.9], miro: [5.4, 0.55, 0.7],
};

export const ROSTER_BY_ID = {};
for (const c of ROSTER) ROSTER_BY_ID[c.id] = c;
export const rosterIndex = (id) => ROSTER.findIndex((c) => c.id === id);
// Display data for a match slot: the duelist when the match carries a
// roster pick, the discipline's own card otherwise.
export function slotDisplay(match, i) {
  const sf = match.fighters[i];
  const d = FIGHTERS[sf.id];
  const cid = match.chars && match.chars[i];
  const c = cid ? ROSTER_BY_ID[cid] : null;
  if (!c) return { name: d.name, title: d.title, color: d.color, core: d.core, line: d.line, discipline: sf.id };
  return { name: c.name, title: c.title, color: c.color, core: c.core, line: c.line, discipline: sf.id, charId: c.id };
}
