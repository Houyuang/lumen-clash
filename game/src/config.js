// LUMEN CLASH — config.js
// Single source of truth for every colour, material, light and tuning number.
// V-06: no hex literals in draw code — everything is read from here.
export const STEP = 1 / 60;
export const STAGE_HALF = 480; // fight plane half-width in px units
export const GRAVITY = 2600; // px/s^2, jump arc ~40f
export const JUMP_VY = 1040; // px/s initial jump velocity
export const FLOOR_Y = 0;

// ---- Palette (LOOK-LOCK.md is the authority; this table is its code form) ----
export const PALETTE = {
  ink: '#14161F',
  hudPanel: '#191C26',
  hudPanel2: '#222634',
  hudEdge: '#3A4156',
  paper: '#F2EDE3',
  white: '#FFFFFF',
  ghost: '#E8E8E8',
  alarm: '#FF4A3C',
  gold: '#C9A227',
  // Fighter light colours — the game's visual grammar.
  brasa: '#FF8A3C',
  brasaCore: '#FFC46B',
  vesk: '#39D5E8',
  veskCore: '#BFF6FF',
  orin: '#B78CFF',
  orinCore: '#E3D4FF',
  tallow: '#9BE15D',
  tallowCore: '#D6FF9E',
};

export const MATERIALS = {
  brasaArmor: { base: '#453A30', shade: '#241C16', light: '#7A6550', rough: 0.55, metal: 0.3 },
  brasaCloth: { base: '#4A3423', shade: '#2E2015', light: '#7A5A3A', rough: 0.95, metal: 0.0 },
  veskSteel: { base: '#C8D6DA', shade: '#7E939C', light: '#EFF7FA', rough: 0.45, metal: 0.35 },
  veskSlate: { base: '#33454F', shade: '#1B272E', light: '#4E6675', rough: 0.6, metal: 0.25 },
  orinRobe: { base: '#E8E2D4', shade: '#A89E88', light: '#FFF8EA', rough: 0.95, metal: 0.0 },
  orinShadow: { base: '#4A3C68', shade: '#2C2144', light: '#6A5890', rough: 0.9, metal: 0.0 },
  tallowWax: { base: '#D8C9A3', shade: '#9A8A68', light: '#F5EBCF', rough: 0.5, metal: 0.0 },
  tallowSoot: { base: '#54432E', shade: '#2E2417', light: '#6E5A3E', rough: 0.9, metal: 0.0 },
  stone: { base: '#5A6B6B', shade: '#37444A', light: '#8AA0A0', rough: 0.9, metal: 0.05 },
  iron: { base: '#4A464E', shade: '#2A272E', light: '#6E6A75', rough: 0.8, metal: 0.3 },
  tile: { base: '#3E4A6B', shade: '#262E44', light: '#5E6E94', rough: 0.6, metal: 0.1 },
  plank: { base: '#4A3826', shade: '#2E2115', light: '#6E5638', rough: 0.9, metal: 0.0 },
};

// ---- Stage light + grade (T2 one LIGHT per stage; T8 grade table) ----
export const STAGES = {
  promenade: {
    id: 'promenade', name: 'THE DROWNED PROMENADE',
    light: { angleDeg: 135, warm: 0.35, intensity: 1.15, dir: [-0.5, 0.9, 0.85] },
    grade: { sky: '#2A5566', horizon: '#E8A56B', ambient: '#2A4250', tint: '#6FB3C8', tintAlpha: 0.10, vignette: 0.22, fog: '#1E3038' },
    floor: 'stone', ambientType: 'rain',
  },
  foundry: {
    id: 'foundry', name: 'THE PRISM FOUNDRY',
    light: { angleDeg: 75, warm: 0.9, intensity: 1.05, dir: [0.15, 0.6, 1] },
    grade: { sky: '#232026', horizon: '#FF7A2E', ambient: '#33272E', tint: '#FF8A3C', tintAlpha: 0.08, vignette: 0.26, fog: '#1B1518' },
    floor: 'iron', ambientType: 'ember',
  },
  rooftops: {
    id: 'rooftops', name: 'WICKMARKET ROOFTOPS',
    light: { angleDeg: 45, warm: 0.25, intensity: 1.1, dir: [0.6, 0.9, 0.85] },
    grade: { sky: '#141B33', horizon: '#FFB347', ambient: '#232C4A', tint: '#8FA8D8', tintAlpha: 0.09, vignette: 0.20, fog: '#10142A' },
    floor: 'plank', ambientType: 'ash',
  },
};
export const STAGE_ORDER = ['promenade', 'foundry', 'rooftops'];

// ---- Tuning (GDD targets; calibration may move them — see CALIBRATION.md) ----
export const TUNING = {
  roundTime: 60,
  roundsToWin: 2,
  meterMax: 100,
  meterGainDeal: 0.025,   // per damage point dealt (calibration: GDD 0.06 filled a super
  meterGainTake: 0.035,   // per round; 0.025/0.035 lands ~1.2 attempts/match — see CALIBRATION.md)
  meterGainBlock: 0.02,  // per damage point blocked
  superCost: 100,
  chipNormal: 0,         // normals do not chip
  chipSpecial: 0.10,
  chipSuper: 0.15,
  throwRange: 70,
  throwDamage: 110,
  throwDamageTallow: 110,
  throwStartup: 5, throwActive: 2, throwWhiffRecovery: 26,
  dashTimeF: 13, dashBackTimeF: 15, dashDist: 150,
  inputBufferF: 6,
  hitstopLight: 3, hitstopHeavy: 4, hitstopSpecial: 5, hitstopSuper: 6,
  counterBonus: 2,
  juggleMax: 2,
  pushback: 26, // px per hit, scaled by move weight below in combat
  cornerPush: 0.5,
};

// Fighter roster data (visual + physical; frame data lives in framedata.js)
export const FIGHTERS = {
  brasa: {
    id: 'brasa', name: 'BRASA', title: 'the Brazier Knight', archetype: 'Rushdown bruiser',
    color: PALETTE.brasa, core: PALETTE.brasaCore, hp: 1100, walkSpeed: 175,
    height: 1.0, width: 1.22, // relative scale factors
    line: 'The kiln keeps what it catches.',
    moves: ['Cinder Jab', 'Kiln Maul', 'Ash Sweep', 'Falling Stove', 'Barge of Coals', 'KILNFALL'],
  },
  vesk: {
    id: 'vesk', name: 'VESK', title: 'the Needle Dancer', archetype: 'Footsies / poker',
    color: PALETTE.vesk, core: PALETTE.veskCore, hp: 840, walkSpeed: 175,
    height: 1.08, width: 0.78,
    line: 'One line, one ending.',
    moves: ['Needle Tap', 'Ribbon Cut', 'Ankle Stitch', 'Skewer Dive', 'Lunge Filament', 'THOUSAND CUTS'],
  },
  orin: {
    id: 'orin', name: 'ORIN', title: 'the Prism Monk', archetype: 'Zoner',
    color: PALETTE.orin, core: PALETTE.orinCore, hp: 1000, walkSpeed: 185,
    height: 1.0, width: 0.9,
    line: 'Light bends. So do you.',
    moves: ['Shard Tap', 'Twin Prism', 'Low Facet', 'Falling Facet', 'Prism Bolt', 'REFRACTION CAGE'],
  },
  tallow: {
    id: 'tallow', name: 'TALLOW', title: 'the Wick Trickster', archetype: 'Grappler / trickster',
    color: PALETTE.tallow, core: PALETTE.tallowCore, hp: 1050, walkSpeed: 175,
    height: 0.88, width: 1.05,
    line: 'Come closer. Closer still.',
    moves: ['Wick Snap', 'Candlewhip', 'Melt Pool', 'Drip Drop', 'Snarewick', 'SNUFF OUT'],
  },
};
export const FIGHTER_ORDER = ['brasa', 'vesk', 'orin', 'tallow'];

export const AI_TIERS = {
  SPARK: { name: 'SPARK', reaction: 32, tick: 28, blockRate: 0.10, blockHeight: 0.5, punish: 0.0, antiAir: 0.0, combo: 'single', throwRate: 0.0, meter: 'waste' },
  FLAME: { name: 'FLAME', reaction: 14, tick: 10, blockRate: 0.45, blockHeight: 0.7, punish: 0.7, antiAir: 0.3, combo: 'special', throwRate: 0.2, meter: 'combo' },
  BEACON: { name: 'BEACON', reaction: 8, tick: 6, blockRate: 0.65, blockHeight: 0.8, punish: 0.9, antiAir: 0.7, combo: 'super', throwRate: 0.5, meter: 'punish' },
};
export const AI_TIER_ORDER = ['SPARK', 'FLAME', 'BEACON'];
