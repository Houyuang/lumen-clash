// LUMEN CLASH character gallery — 24 design recipes on ONE shared factory.
// Each recipe is a data row + a small add-on builder (playbook U1): it sets
// proportions/materials on the factory, then bolts on its identity parts
// (head piece + weapon + signature extras). No recipe re-implements a body.
// All designs are originals; Tekken is referenced only as the bar for
// sculpted anatomy and material richness, KOF only for stance grammar.
import * as THREE from 'three';
import { buildFighter, PROFILES, ball, box, cyl, cone, torus, put, beam, lathe, blade } from './gallery-factory.js';
import { surfMat, grainMat } from './gallery-textures.js';

// ------------------------------------------------------------- shared bits
// Painted-face kit: at hero scale, small placed features beat a guessed UV
// (playbook 4.4's painted-face rule, executed as decals on the skull).
export function face(rig, o = {}) {
  const R = rig.spec.headR * rig.k, cy = R * 0.92;
  const eyeMat = o.eyeGlow
    ? grainMat(o.eyeGlow, { emissivePlain: o.eyeGlow, emissiveIntensity: 2.2 })
    : grainMat(o.eye || '#191411', { roughness: 0.25, clearcoat: 0.6 });
  for (const s of [1, -1]) {
    put(rig.head, ball(R * 0.125 * (o.eyeS || 1), eyeMat, 1, 0.8, 0.45, 12, 10), s * R * 0.37, cy + R * 0.10, R * 0.87);
    if (o.brow) put(rig.head, box(R * 0.32, R * 0.055, R * 0.05, grainMat(o.brow)), s * R * 0.37, cy + R * 0.36, R * 0.90, 0, 0, s * -0.14);
    if (o.blush) put(rig.head, ball(R * 0.17, grainMat(o.blush, { transparent: true, opacity: 0.5, roughness: 1 }), 1, 0.7, 0.3, 12, 10), s * R * 0.60, cy - R * 0.16, R * 0.72);
  }
  if (o.lip) put(rig.head, ball(R * 0.17, grainMat(o.lip, { roughness: 0.4, clearcoat: 0.4 }), 1.25, 0.5, 0.5, 12, 10), 0, cy - R * 0.36, R * 0.90);
  if (o.nose) put(rig.head, ball(R * 0.09, o.noseMat || grainMat('#C68A5E'), 0.8, 1.1, 0.9, 10, 8), 0, cy - R * 0.08, R * 0.99);
}
export function flame(parent, x, y, z, s = 1, c1 = '#FF8A3C', c2 = '#FFD76B') {
  put(parent, cone(0.036 * s, 0.14 * s, grainMat(c1, { emissivePlain: c1, emissiveIntensity: 2.4, roughness: 1 })), x, y + 0.055 * s, z);
  put(parent, cone(0.018 * s, 0.085 * s, grainMat(c2, { emissivePlain: c2, emissiveIntensity: 3.0, roughness: 1 })), x, y + 0.04 * s, z);
}
const M = {
  steel: (r = 0.32) => surfMat('brushed', { base: '#C8D6DA', scratch: 1 }, { roughness: r, metalness: 0.9, envMapIntensity: 1.1 }),
  ironDark: () => surfMat('patina', { base: '#63503F', pat: 'rgba(122,74,46,0.45)' }, { roughness: 0.48, metalness: 0.6, envMapIntensity: 1.1 }),
  brass: (r = 0.34) => surfMat('patina', { base: '#B08D3C', pat: 'rgba(62,110,96,0.35)' }, { roughness: r, metalness: 0.95, envMapIntensity: 1.15 }),
  gold: () => surfMat('brushed', { base: '#D9A441' }, { roughness: 0.28, metalness: 1.0, envMapIntensity: 1.25 }),
  skin: (tone) => surfMat('skin', { base: tone }, { roughness: 0.52, clearcoat: 0.35, clearcoatRoughness: 0.55, envMapIntensity: 0.5, sheen: 0.3, sheenColor: '#FF9A70' }),
  blackCloth: () => surfMat('weave', { base: '#1D1B20' }, { roughness: 0.94 }),
};

// ================================================================ 01 KENJI
const kenji = {
  name: 'KENJI — Empty-Hand Saint',
  build() {
    const skin = M.skin('#C68A5E');
    const gi = surfMat('weave', { base: '#E9E3D3' }, { roughness: 0.92, sheen: 0.4, sheenColor: '#FFFFFF' });
    const rig = buildFighter({
      bulk: 1.06, torsoProfile: PROFILES.torsoAthletic,
      torsoMat: gi, pelvisMat: gi, armMatU: gi, armMatF: skin,
      legMatU: gi, legMatF: gi, headMat: skin, handMat: skin, footMat: skin,
      limbR: { arm: 0.052, fore: 0.046, thigh: 0.088, shin: 0.062 },
    });
    const beltM = grainMat('#1C1A18', { roughness: 0.85 });
    const belt = torus(0.205 * rig.k, 0.026 * rig.k, beltM);
    put(rig.hips, belt, 0, 0.055 * rig.k, 0, Math.PI / 2); belt.scale.set(1.12, 0.8, 1);
    put(rig.hips, box(0.07, 0.05, 0.03, beltM), 0, 0.05, 0.20); // knot
    put(rig.hips, box(0.034, 0.15, 0.010, beltM), 0.045, -0.045, 0.148, 0.12, 0, -0.08); // belt ends
    put(rig.hips, box(0.034, 0.12, 0.010, beltM), -0.038, -0.06, 0.148, 0.2, 0, 0.1);
    // gi lapels: two angled panels forming the V over a skin chest wedge
    const giTrim = grainMat('#DCD8CE', { roughness: 0.9 });
    put(rig.chest, box(0.055, 0.32, 0.014, giTrim), 0.062, 0.40, 0.112, -0.08, 0, -0.30);
    put(rig.chest, box(0.055, 0.32, 0.014, giTrim), -0.062, 0.40, 0.112, -0.08, 0, 0.30);
    put(rig.chest, ball(0.10, skin, 1.15, 1.5, 0.5, 12, 10), 0, 0.40, 0.085); // bare chest in the V
    // sleeve cuffs at both elbows + heavier fists
    for (const el of [rig.elL, rig.elR]) put(el, torus(0.055 * rig.k, 0.013 * rig.k, gi), 0, -0.01, 0, Math.PI / 2);
    // hand wraps: cloth band around each wrist over the articulated fist
    for (const hd of [rig.handL, rig.handR]) put(hd, torus(0.037, 0.009, giTrim), 0, -0.004, 0, Math.PI / 2);
    const bandM = grainMat('#B33A2B', { roughness: 0.8 });
    const band = torus(rig.spec.headR * rig.k * 1.02, 0.020 * rig.k, bandM);
    put(rig.head, band, 0, rig.spec.headR * 1.18 * rig.k, 0, Math.PI / 2 + 0.12);
    put(rig.head, box(0.03, 0.16, 0.008, bandM), 0.05, rig.spec.headR * 0.95 * rig.k, -rig.spec.headR * 1.0 * rig.k, 0.25, 0, 0.15); // headband tails
    put(rig.head, box(0.03, 0.12, 0.008, bandM), -0.02, rig.spec.headR * 0.98 * rig.k, -rig.spec.headR * 1.0 * rig.k, 0.18, 0, -0.1);
    // gi jacket flaps hanging from the belt line (the profile gi read)
    put(rig.hips, box(0.17, 0.19, 0.012, gi), 0, -0.16, 0.135, 0.16, 0, 0);
    put(rig.hips, box(0.17, 0.19, 0.012, gi), 0, -0.16, -0.135, -0.16, 0, 0);
    put(rig.chest, box(0.012, 0.34, 0.05, giTrim), -0.175, 0.32, 0, 0, 0, 0.03); // side seam panel
    face(rig, { brow: '#241A12', nose: true });
    return rig;
  },
  pose: { chest: [0.10, -0.14, 0], head: [0, 0.14, 0], hipL: [-0.52, 0, 0.06], kneeL: [0.72, 0, 0], hipR: [0.38, 0, -0.05], kneeR: [0.28, 0, 0], shL: [-1.05, 0, 0.22], elL: [-1.05, 0, 0], shR: [-0.72, 0, -0.18], elR: [-1.85, 0, 0], rootY: -0.055 },
};

// ============================================================ 02 PORCELAIN
const porcelain = {
  name: 'PORCELAIN — Cracked Duelist',
  build() {
    const porc = (P, prm) => surfMat('porcelain', P, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.0, ...prm });
    const body = porc({ base: '#F4EFE6', crack: 'rgba(96,84,72,0.55)' });
    const floral = porc({ base: '#F6F1E7', crack: 'rgba(96,84,72,0.4)', floral: '#3A5A8C' });
    const joint = grainMat('#8C5A5E', { roughness: 0.3, metalness: 0.65, envMapIntensity: 1.0 }); // rose-gold doll joints
    const rig = buildFighter({
      bulk: 0.94, torsoProfile: PROFILES.torsoFem, pelvisProfile: PROFILES.pelvisFem,
      torsoMat: floral, pelvisMat: body, armMatU: body, armMatF: body,
      legMatU: body, legMatF: body, headMat: body, handMat: body, footMat: porc({ base: '#3A5A8C' }),
      jointMat: joint, jointScale: 1.38, handGeoR: 'grip', gripRadR: 0.018,
      limbR: { arm: 0.038, fore: 0.033, thigh: 0.062, shin: 0.046 },
    });
    const hairM = grainMat('#17151A', { roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 });
    const R = rig.spec.headR * rig.k;
    put(rig.head, ball(R * 0.97, body, 0.84, 1.02, 0.92, 20, 16), 0, R * 0.92, R * 0.06); // face plate proud of the hair
    put(rig.head, ball(R * 1.0, hairM, 1.02, 0.98, 1.02, 20, 16), 0, R * 1.16, -R * 0.42); // hair mass behind
    put(rig.head, ball(R * 0.42, hairM, 1, 1, 1, 14, 12), 0, R * 2.0, -R * 0.44); // top bun
    put(rig.head, cyl(0.006, 0.006, R * 1.5, M.gold(), 6), R * 0.4, R * 1.9, -R * 0.2, 0, 0, 0.9); // kanzashi pin
    face(rig, { eye: '#23203A', brow: '#3A2E2A', lip: '#C46A7A', blush: '#E8A0A8', eyeS: 1.15 });
    // rapier in near hand: hair-thin blade, cup guard, rose pommel
    const hg = rig.handR;
    put(hg, cyl(0.016, 0.02, 0.11, grainMat('#2A2320', { roughness: 0.6 })), 0, -0.10, 0);
    put(hg, ball(0.045, M.gold(), 1, 0.55, 1, 14, 10), 0, -0.155, 0);
    const rap = blade(0.84, 0.035, 0.008, M.steel(0.14)); put(hg, rap, 0, -0.16, 0, Math.PI, 0, 0);
    // detail pass: gold wrap rings on the visible grip, rose gem set into
    // the cup guard's face, dark ricasso collar at the blade base
    for (const ry of [-0.108, -0.132]) put(hg, torus(0.0195, 0.0032, M.gold(), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, ball(0.016, grainMat('#C46A7A', { roughness: 0.25, clearcoat: 0.8 })), 0, -0.158, 0.030);
    put(hg, box(0.020, 0.030, 0.013, grainMat('#3A3F45', { roughness: 0.35, metalness: 0.8 })), 0, -0.178, 0);
    return rig;
  },
  pose: { chest: [0.04, -0.3, 0], head: [0, 0.3, 0], hipL: [-0.42, 0, 0.04], kneeL: [0.4, 0, 0], hipR: [0.30, 0, -0.04], kneeR: [0.35, 0, 0], shL: [-0.5, 0, 0.55], elL: [-0.7, 0, 0], shR: [-1.52, 0, -0.06], elR: [-0.12, 0, 0], rootY: -0.04 },
  rootX: -0.55,
};

// ============================================================ 03 GOLIATH-9
const golem = {
  name: 'GOLIATH-9 — Lamp Golem',
  build() {
    const iron = M.ironDark();
    const rig = buildFighter({
      h: 1.94, bulk: 1.52, torsoProfile: PROFILES.torsoBarrel, pelvisProfile: PROFILES.pelvisHeavy,
      torsoMat: iron, pelvisMat: iron, armMatU: iron, armMatF: iron,
      legMatU: iron, legMatF: iron, headMat: iron, handMat: iron, footMat: iron,
      limbR: { arm: 0.085, fore: 0.078, thigh: 0.125, shin: 0.10 }, jointScale: 1.05,
      limbL: { upperArm: 0.32, foreArm: 0.30, thigh: 0.44, shin: 0.40 }, handGeo: 'fist', handScale: 2.7, headR: 0.125,
    });
    const k = rig.k;
    // lamp heart: glass core in the chest + cage bars
    const glass = surfMat('crystal', { base: '#FFB347' }, { roughness: 0.12, metalness: 0, transparent: true, opacity: 0.92, emissivePlain: '#FF9A2E', emissiveIntensity: 1.9, envMapIntensity: 1.4 });
    put(rig.chest, ball(0.105 * k, glass, 1, 1.15, 0.7, 18, 14), 0, 0.30 * k, 0.225 * k);
    for (const dx of [-0.07, 0, 0.07]) put(rig.chest, box(0.018 * k, 0.24 * k, 0.02 * k, iron), dx * k, 0.30 * k, 0.275 * k);
    put(rig.chest, torus(0.115 * k, 0.016 * k, M.brass()), 0, 0.30 * k, 0.265 * k);
    // glowing furnace seams on both flanks — the profile read of the core
    for (const s of [1, -1]) put(rig.chest, box(0.014, 0.20 * k, 0.055 * k, grainMat('#FF9A2E', { emissivePlain: '#FF8A2E', emissiveIntensity: 1.7 })), s * 0.455 * k, 0.28 * k, 0);
    const waist = torus(0.30 * k, 0.02 * k, M.brass()); put(rig.hips, waist, 0, 0.02, 0, Math.PI / 2); waist.scale.set(1.18, 0.72, 1);
    // chimney stack + flame on the head
    put(rig.head, cyl(0.045 * k, 0.058 * k, 0.17 * k, iron, 12), 0.02, rig.spec.headR * 2.05 * k, -0.02);
    flame(rig.head, 0.02, rig.spec.headR * 2.05 * k + 0.10 * k, -0.02, 1.1);
    // glowing eye slit
    put(rig.head, box(0.11 * k, 0.016 * k, 0.01, grainMat('#FFC46B', { emissivePlain: '#FFB347', emissiveIntensity: 2.4 })), 0, rig.spec.headR * 0.98 * k, rig.spec.headR * 0.94 * k);
    // riveted pauldrons
    for (const [grp, s] of [[rig.shL, 1], [rig.shR, -1]]) {
      put(rig.chest, ball(0.115 * k, iron, 1.15, 0.8, 1.15, 16, 12), s * 0.42 * k, 0.50 * k, 0);
      for (let i = 0; i < 5; i++) { const a = i / 4 * Math.PI - Math.PI / 2; put(rig.chest, ball(0.014 * k, M.brass(), 1, 1, 1, 8, 6), s * 0.42 * k + Math.cos(a) * 0.10 * k, 0.50 * k + Math.sin(a) * 0.07 * k, 0.085 * k); }
    }
    // (fists are the factory's articulated fist at handScale 2.7 — iron
    // knuckle segments sized to the golem's forearms, no sphere overlay)
    // exhaust pipes on the back
    put(rig.chest, cyl(0.028 * k, 0.028 * k, 0.34 * k, iron, 10), 0.13 * k, 0.42 * k, -0.20 * k, 0.15);
    put(rig.chest, cyl(0.028 * k, 0.028 * k, 0.28 * k, iron, 10), -0.13 * k, 0.39 * k, -0.20 * k, 0.15);
    return rig;
  },
  pose: { hips: [0.06, 0, 0], chest: [0.22, -0.1, 0], head: [-0.08, 0.1, 0], hipL: [-0.34, 0, 0.16], kneeL: [0.42, 0, 0], hipR: [0.22, 0, -0.16], kneeR: [0.38, 0, 0], shL: [-0.85, 0, 0.30], elL: [-0.85, 0, 0], shR: [-0.95, 0, -0.30], elR: [-0.95, 0, 0], rootY: -0.075 },
};

// =========================================================== 04 DR. VESPER
const vesper = {
  name: 'DR. VESPER — Plague Alchemist',
  build() {
    const coat = surfMat('weave', { base: '#262230', stain: 1 }, { roughness: 0.95 });
    const leather = surfMat('weave', { base: '#4A3423' }, { roughness: 0.8 });
    const rig = buildFighter({
      bulk: 0.96, torsoProfile: PROFILES.torsoRobe, pelvisProfile: PROFILES.pelvisSlim,
      torsoMat: coat, pelvisMat: coat, armMatU: coat, armMatF: leather,
      legMatU: grainMat('#191922', { roughness: 0.9 }), legMatF: grainMat('#191922', { roughness: 0.9 }),
      headMat: grainMat('#CBB99A', { roughness: 0.55 }), handMat: leather, footMat: leather,
      limbR: { arm: 0.042, fore: 0.036, thigh: 0.064, shin: 0.048 }, handGeoR: 'grip', gripRadR: 0.016,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // long coat skirt (lathe shell hanging from the hips)
    const skirt = lathe([[-0.52, 0.315], [-0.34, 0.265], [-0.16, 0.215], [0.02, 0.175]], coat, { sx: 1.05, sz: 0.78 });
    rig.hips.add(skirt);
    // beak mask: sphere skull + long cone beak + goggle lenses
    put(rig.head, ball(R * 1.0, grainMat('#3A3230', { roughness: 0.5 }), 0.95, 1.05, 1.0, 18, 14), 0, R * 0.92, 0);
    put(rig.head, cone(R * 0.34, R * 1.5, grainMat('#4A4038', { roughness: 0.45 })), 0, R * 0.78, R * 1.15, Math.PI / 2 + 0.18);
    for (const s of [1, -1]) {
      put(rig.head, torus(R * 0.21, R * 0.045, M.brass(), Math.PI * 2, 16, 8), s * R * 0.38, R * 1.05, R * 0.88, 0, s * 0.42, 0);
      put(rig.head, ball(R * 0.17, surfMat('crystal', { base: '#7BE495' }, { roughness: 0.1, transparent: true, opacity: 0.55, envMapIntensity: 1.6 }), 1, 1, 0.3, 12, 10), s * R * 0.38, R * 1.05, R * 0.90);
    }
    // wide-brim hat
    put(rig.head, cyl(R * 1.55, R * 1.55, 0.016, grainMat('#201D26', { roughness: 0.9 }), 22), 0, R * 1.62, 0);
    put(rig.head, cyl(R * 0.78, R * 0.88, R * 0.75, grainMat('#201D26', { roughness: 0.9 }), 18), 0, R * 1.95, 0);
    // bandolier of glowing vials across the chest
    const band = torus(0.24 * k, 0.028 * k, leather); put(rig.chest, band, 0, 0.30 * k, 0.02, 0, 0, 0.7); band.scale.set(1, 1.25, 0.6);
    const vialGlass = surfMat('crystal', { base: '#7BE495' }, { roughness: 0.08, transparent: true, opacity: 0.75, emissivePlain: '#4ADE6E', emissiveIntensity: 1.5, envMapIntensity: 1.5 });
    for (let i = 0; i < 5; i++) { const t = i / 4 - 0.5; put(rig.chest, cyl(0.016 * k, 0.02 * k, 0.075 * k, vialGlass, 8), t * 0.30 * k, 0.30 * k - Math.abs(t) * 0.10 * k, 0.175 * k, 0.2, 0, 0.7); }
    // alchemist staff with flask top, in the near hand
    const hg = rig.handR;
    put(hg, cyl(0.014, 0.017, 1.30, surfMat('wood', { base: '#5A3A22' }, { roughness: 0.8 })), 0, -0.72, 0);
    put(hg, ball(0.055, vialGlass, 1, 1.25, 1, 14, 12), 0, -1.42, 0);
    put(hg, torus(0.035, 0.008, M.brass(), Math.PI * 2, 14, 6), 0, -1.30, 0, Math.PI / 2);
    // detail pass: leather wrap rings just below the fist, brass butt cap
    for (const ry of [-0.104, -0.128]) put(hg, torus(0.0175, 0.0035, leather, Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, cyl(0.018, 0.015, 0.028, M.brass(), 10), 0, -1.375, 0);
    return rig;
  },
  pose: { chest: [0.08, -0.2, 0], head: [0.05, 0.2, 0], hipL: [-0.3, 0, 0.05], kneeL: [0.35, 0, 0], hipR: [0.24, 0, -0.05], kneeR: [0.3, 0, 0], shL: [-1.9, 0, 0.5], elL: [-0.5, 0, 0], shR: [-0.55, 0, -0.15], elR: [-0.25, 0, 0], rootY: -0.035 },
};

// =============================================================== 05 HANAKO
const hanako = {
  name: 'HANAKO — Kabuki Performer',
  build() {
    const kimono = surfMat('quilt', { a: '#A31621', b: '#2A3A6E', cell: 58 }, { roughness: 0.85, sheen: 0.5, sheenColor: '#FF8A7A' });
    const skinW = grainMat('#F5F0E8', { roughness: 0.6 }); // stage-white face/body paint
    const rig = buildFighter({
      bulk: 0.97, torsoProfile: PROFILES.torsoFem, pelvisProfile: PROFILES.pelvisFem,
      torsoMat: kimono, pelvisMat: kimono, armMatU: kimono, armMatF: skinW,
      legMatU: kimono, legMatF: grainMat('#E8E2D4', { roughness: 0.8 }), headMat: skinW, handMat: skinW,
      footMat: grainMat('#3A2A1A', { roughness: 0.7 }),
      limbR: { arm: 0.042, fore: 0.036, thigh: 0.066, shin: 0.05 }, handGeoR: 'grip', gripRadR: 0.0145,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // kimono skirt flare + gold obi
    const skirt = lathe([[-0.46, 0.27], [-0.26, 0.225], [-0.08, 0.185], [0.03, 0.168]], kimono, { sx: 1.02, sz: 0.8 });
    rig.hips.add(skirt);
    const obi = torus(0.185 * k, 0.042 * k, M.gold()); put(rig.hips, obi, 0, 0.06 * k, 0, Math.PI / 2); obi.scale.set(1.1, 0.82, 1);
    put(rig.hips, box(0.13 * k, 0.11 * k, 0.035, M.gold()), 0, 0.06 * k, -0.185 * k); // obi bow plate at back
    // shimada hair: glossy black mass + wings + kanzashi
    const hairM = grainMat('#121014', { roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.2, envMapIntensity: 1.1 });
    put(rig.head, ball(R * 1.03, hairM, 1.0, 1.04, 1.0, 20, 16), 0, R * 1.10, -R * 0.18);
    put(rig.head, ball(R * 0.62, hairM, 1.5, 0.62, 0.9, 14, 10), 0, R * 1.62, -R * 0.10); // top wing
    for (const s of [1, -1]) put(rig.head, ball(R * 0.4, hairM, 0.6, 1.0, 0.8, 12, 10), s * R * 0.98, R * 1.05, -R * 0.1);
    put(rig.head, cyl(0.005, 0.005, R * 1.7, grainMat('#C0272D', { roughness: 0.4 })), R * 0.55, R * 1.75, 0, 0, 0, 1.1);
    put(rig.head, ball(R * 0.09, grainMat('#E8A0BF', { roughness: 0.4 })), R * 0.95, R * 2.35, 0);
    face(rig, { eye: '#14100E', brow: '#8C2432', lip: '#B01E3C', eyeS: 0.9 });
    // naginata in the near hand
    const hg = rig.handR;
    put(hg, cyl(0.013, 0.015, 1.5, surfMat('wood', { base: '#4A2C18' }, { roughness: 0.75 })), 0, -0.55, 0);
    const nb = blade(0.52, 0.075, 0.012, M.steel(0.16)); put(hg, nb, 0, -1.28, 0, Math.PI, 0, 0);
    // detail pass: cord wrap below the fist, brass tsuba at the blade
    // base, brass ishizuki butt cap on the shaft's top end
    for (const ry of [-0.102, -0.124]) put(hg, torus(0.0155, 0.003, grainMat('#7A1E2C', { roughness: 0.8 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, cyl(0.034, 0.034, 0.009, M.brass(), 16), 0, -1.272, 0);
    put(hg, cyl(0.016, 0.013, 0.030, M.brass(), 10), 0, 0.205, 0);
    return rig;
  },
  pose: { chest: [0.06, -0.24, 0], head: [0, 0.24, 0], hipL: [-0.38, 0, 0.05], kneeL: [0.38, 0, 0], hipR: [0.28, 0, -0.05], kneeR: [0.32, 0, 0], shL: [-0.65, 0, 0.4], elL: [-0.55, 0, 0], shR: [-1.15, 0, -0.1], elR: [-0.35, 0, 0], rootY: -0.04 },
};

// ================================================================ 06 ITZEL
const itzel = {
  name: 'ITZEL — Aztec Sun Priest',
  build() {
    const skin = M.skin('#9A6A42');
    const rig = buildFighter({
      bulk: 1.04, torsoProfile: PROFILES.torsoAthletic,
      torsoMat: skin, pelvisMat: surfMat('spots', { base: '#C8922E', spot: '#241A10' }, { roughness: 0.8 }),
      armMatU: skin, armMatF: skin, legMatU: skin, legMatF: skin,
      headMat: skin, handMat: skin, footMat: grainMat('#5A3A22', { roughness: 0.9 }),
      limbR: { arm: 0.05, fore: 0.044, thigh: 0.084, shin: 0.06 }, handGeoR: 'grip', gripRadR: 0.019,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // sun disc on the chest
    put(rig.chest, cyl(0.085 * k, 0.085 * k, 0.02 * k, M.gold(), 24), 0, 0.34 * k, 0.148 * k, Math.PI / 2);
    put(rig.chest, ball(0.038 * k, grainMat('#1F8A70', { roughness: 0.2, clearcoat: 0.8, envMapIntensity: 1.2 }), 1, 1, 0.6, 12, 10), 0, 0.34 * k, 0.165 * k);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; put(rig.chest, cone(0.014 * k, 0.05 * k, M.gold(), 6), Math.cos(a) * 0.105 * k, 0.34 * k + Math.sin(a) * 0.105 * k, 0.145 * k, 0, 0, a - Math.PI / 2); }
    // feather headdress: fan swept in the PROFILE plane (Y/Z) so the
    // silhouette reads from the showcase camera — arc over and behind.
    const featherCols = ['#1F8A70', '#27AE60', '#2E86C1', '#F39C12', '#C0392B'];
    for (let i = 0; i < 9; i++) {
      const phi = -0.45 + (i / 8) * 2.15;
      const f = box(0.052 * k, 0.42 * k, 0.006, grainMat(featherCols[i % 5], { roughness: 0.7, sheen: 0.6, sheenColor: '#BFF6FF' }));
      put(rig.head, f, 0, R * 1.30 + Math.cos(phi) * R * 1.02, -R * 0.12 - Math.sin(phi) * R * 1.02, -phi, 0, 0);
    }
    put(rig.head, torus(R * 1.02, R * 0.09, M.gold()), 0, R * 1.12, 0, Math.PI / 2 + 0.15);
    face(rig, { brow: '#1E1408', nose: true, noseMat: skin });
    // macuahuitl: wooden paddle edged with obsidian teeth, near hand.
    // Built in a subgroup turned 90 deg so the paddle's wide face (and its
    // teeth) reads from the profile camera instead of edge-on.
    const hg = rig.handR;
    const mac = new THREE.Group(); mac.rotation.y = Math.PI / 2; hg.add(mac);
    put(mac, box(0.055, 0.62, 0.02, surfMat('wood', { base: '#6E4A26' }, { roughness: 0.8 })), 0, -0.42, 0);
    const obs = grainMat('#121216', { roughness: 0.12, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.5 });
    for (let i = 0; i < 5; i++) for (const s of [1, -1]) put(mac, cone(0.016, 0.05, obs, 6), s * 0.038, -0.18 - i * 0.115, 0, 0, 0, s * Math.PI / 2);
    put(mac, cyl(0.018, 0.02, 0.14, grainMat('#3A2412', { roughness: 0.85 })), 0, -0.05, 0);
    // detail pass: wrap rings on the handle's visible section, a gold
    // pommel disc, and a turquoise inlay line + jade studs down the paddle
    for (const ry of [-0.104, -0.126]) put(mac, torus(0.0205, 0.0032, grainMat('#2A1A0E', { roughness: 0.85 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(mac, cyl(0.027, 0.027, 0.011, M.gold(), 14), 0, 0.026, 0);
    put(mac, box(0.011, 0.46, 0.005, grainMat('#1F8A70', { roughness: 0.25, clearcoat: 0.7 })), 0, -0.44, 0.013);
    for (let i = 0; i < 3; i++) put(mac, ball(0.0095, grainMat('#27AE60', { roughness: 0.2, clearcoat: 0.8 })), 0, -0.28 - i * 0.16, 0.017);
    return rig;
  },
  pose: { chest: [0.12, -0.16, 0], head: [-0.04, 0.16, 0], hipL: [-0.46, 0, 0.07], kneeL: [0.55, 0, 0], hipR: [0.3, 0, -0.06], kneeR: [0.3, 0, 0], shL: [-2.6, 0, 0.65], elL: [-0.35, 0, 0], shR: [-1.35, 0, -0.2], elR: [-0.55, 0, 0], rootY: -0.05 },
};

export const RECIPES_A = [kenji, porcelain, golem, vesper, hanako, itzel];

// ================================================================= 07 RAE
const rae = {
  name: 'RAE — Dieselpunk Mechanic',
  build() {
    const denim = surfMat('weave', { base: '#33506E', diag: 1, stain: 1 }, { roughness: 0.9 });
    const tee = surfMat('weave', { base: '#C05A28', stain: 1 }, { roughness: 0.92 });
    const skin = M.skin('#B98A64');
    const rig = buildFighter({
      bulk: 1.02, torsoProfile: PROFILES.torsoFem, pelvisProfile: PROFILES.pelvisFem,
      torsoMat: denim, pelvisMat: denim, armMatU: tee, armMatF: skin,
      legMatU: denim, legMatF: denim, headMat: skin, handMat: skin,
      footMat: grainMat('#2E2118', { roughness: 0.7 }),
      limbR: { arm: 0.046, fore: 0.04, thigh: 0.076, shin: 0.056 }, handGeoR: 'grip', gripRadR: 0.022,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // bandana + hair bun
    put(rig.head, torus(R * 1.03, R * 0.10, grainMat('#8C2432', { roughness: 0.85 })), 0, R * 1.30, 0, Math.PI / 2 + 0.1);
    put(rig.head, ball(R * 0.5, grainMat('#4A2E1A', { roughness: 0.7 }), 1, 0.9, 1, 12, 10), 0, R * 1.78, -R * 0.35);
    put(rig.head, ball(R * 1.0, grainMat('#5A3A22', { roughness: 0.65 }), 0.95, 0.9, 0.95, 16, 12), 0, R * 1.18, -R * 0.22); // hair mass
    // welding goggles pushed up on the forehead
    for (const s of [1, -1]) {
      put(rig.head, torus(R * 0.20, R * 0.04, M.brass(), Math.PI * 2, 14, 8), s * R * 0.36, R * 1.52, R * 0.72, 0.5, s * 0.3, 0);
      put(rig.head, ball(R * 0.15, surfMat('crystal', { base: '#7FB3C8' }, { roughness: 0.08, envMapIntensity: 1.6 }), 1, 1, 0.3, 12, 10), s * R * 0.36, R * 1.52, R * 0.74);
    }
    face(rig, { brow: '#2A1A0E', nose: true, noseMat: skin });
    // one riveted pauldron (camera-side shoulder) + tool belt
    put(rig.chest, ball(0.105 * k, M.ironDark(), 1.2, 0.75, 1.2, 14, 10), -0.27 * k, 0.52 * k, 0);
    const tb = torus(0.20 * k, 0.024 * k, grainMat('#4A3423', { roughness: 0.8 })); put(rig.hips, tb, 0, 0.05 * k, 0, Math.PI / 2); tb.scale.set(1.1, 0.8, 1);
    for (let i = 0; i < 3; i++) put(rig.hips, box(0.045 * k, 0.07 * k, 0.03, M.steel()), (i - 1) * 0.09 * k, 0.0, 0.155 * k);
    // exhaust stack on the back
    put(rig.chest, cyl(0.024 * k, 0.03 * k, 0.30 * k, M.ironDark(), 10), 0.10 * k, 0.44 * k, -0.185 * k, 0.12);
    // the wrench: shaft + open jaw
    const hg = rig.handR;
    put(hg, cyl(0.02, 0.024, 0.34, M.steel(0.4)), 0, -0.22, 0);
    const jaw = torus(0.07, 0.025, M.steel(0.4), 4.1, 18, 10); put(hg, jaw, 0, -0.44, 0, 0, 0, 2.2);
    put(hg, ball(0.042, M.steel(0.4), 1, 1, 1, 10, 8), 0, -0.40, 0);
    // detail pass: tape wrap rings below the fist, a jaw pivot bolt
    // through the hub, and a hanging hole at the shaft's end
    for (const ry of [-0.104, -0.128]) put(hg, torus(0.0235, 0.0035, grainMat('#26221E', { roughness: 0.85 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, cyl(0.015, 0.015, 0.062, grainMat('#4A5058', { roughness: 0.3, metalness: 0.9 }), 10), 0, -0.40, 0, Math.PI / 2);
    put(hg, torus(0.013, 0.0045, M.steel(0.4), Math.PI * 2, 12, 6), 0, -0.375, 0, Math.PI / 2);
    return rig;
  },
  pose: { chest: [0.08, -0.18, 0], head: [0, 0.18, 0], hipL: [-0.4, 0, 0.08], kneeL: [0.45, 0, 0], hipR: [0.26, 0, -0.07], kneeR: [0.3, 0, 0], shL: [-0.7, 0, 0.45], elL: [-1.2, 0, 0], shR: [-1.55, 0, -0.25], elR: [-1.15, 0, 0], rootY: -0.045 },
};

// ========================================================== 08 BROTHER FROST
const frost = {
  name: 'BROTHER FROST — Ice Monk',
  build() {
    const ice = (base) => surfMat('crystal', { base }, { roughness: 0.13, metalness: 0, transparent: true, opacity: 0.88, envMapIntensity: 1.7, emissivePlain: '#16324A', emissiveIntensity: 0.5 });
    const iceBody = ice('#A8D8F0'), iceDeep = ice('#5E9CC4');
    const rig = buildFighter({
      bulk: 1.0, torsoProfile: PROFILES.torsoRobe,
      torsoMat: iceBody, pelvisMat: iceDeep, armMatU: iceBody, armMatF: iceBody,
      legMatU: iceDeep, legMatF: iceBody, headMat: iceBody, handMat: iceBody, footMat: iceDeep,
      jointMat: iceDeep, limbR: { arm: 0.044, fore: 0.038, thigh: 0.07, shin: 0.052 }, handGeoR: 'grip', gripRadR: 0.015, handGeoL: 'claw',
    });
    const k = rig.k, R = rig.spec.headR * k;
    // robe skirt of deep frost-cloth + sash
    const robe = surfMat('weave', { base: '#274B73' }, { roughness: 0.9 });
    const skirt = lathe([[-0.44, 0.27], [-0.24, 0.225], [-0.06, 0.185], [0.03, 0.17]], robe, { sx: 1.03, sz: 0.8 });
    rig.hips.add(skirt);
    const sash = torus(0.185 * k, 0.02 * k, grainMat('#BFD9E8', { roughness: 0.5 })); put(rig.hips, sash, 0, 0.07 * k, 0, Math.PI / 2); sash.scale.set(1.1, 0.8, 1);
    // crown of ice shards — tall, tilted, silhouette-first
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 1.9; put(rig.head, cone(R * 0.24, R * (1.35 - Math.abs(i - 2) * 0.22), iceBody, 5), Math.sin(a) * R * 0.62, R * 1.95, -R * 0.05 + Math.cos(a) * R * 0.16, -0.28, 0, -a * 0.6); }
    put(rig.head, torus(R * 1.0, R * 0.09, iceDeep), 0, R * 1.28, 0, Math.PI / 2 + 0.08);
    // ice shard pauldrons
    for (const s of [1, -1]) {
      put(rig.chest, cone(0.05 * k, 0.24 * k, iceBody, 5), s * 0.25 * k, 0.60 * k, -0.03, -0.3, 0, s * -0.35);
      put(rig.chest, cone(0.035 * k, 0.16 * k, iceBody, 5), s * 0.29 * k, 0.57 * k, 0.03, -0.2, 0, s * -0.6);
    }
    face(rig, { eyeGlow: '#BFF6FF', brow: '#DFF4FF' });
    // prayer beads: ring of small ice balls at the neck
    for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; put(rig.chest, ball(0.016 * k, iceDeep, 1, 1, 1, 8, 6), Math.cos(a) * 0.085 * k, 0.545 * k - Math.abs(Math.sin(a)) * 0.035 * k, Math.sin(a) * 0.075 * k + 0.045 * k); }
    // ice staff with a great shard head, near hand
    const hg = rig.handR;
    put(hg, cyl(0.013, 0.016, 1.25, iceDeep), 0, -0.68, 0);
    put(hg, cone(0.055, 0.30, iceBody, 5), 0, -1.44, 0, Math.PI);
    put(hg, ball(0.035, iceBody, 1, 1.4, 1, 10, 8), 0, -1.28, 0);
    // detail pass: frost-cloth wrap below the fist, an ice collar ring
    // under the head, and two small side shards flanking the shaft top
    for (const ry of [-0.102, -0.124]) put(hg, torus(0.0165, 0.003, robe, Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, torus(0.024, 0.005, iceBody, Math.PI * 2, 14, 6), 0, -1.235, 0, Math.PI / 2);
    for (const s of [1, -1]) put(hg, cone(0.013, 0.07, iceBody, 5), s * 0.026, -1.19, 0, 0, 0, s * -0.7);
    return rig;
  },
  pose: { chest: [0.03, -0.12, 0], head: [0, 0.12, 0], hipL: [-0.32, 0, 0.05], kneeL: [0.34, 0, 0], hipR: [0.22, 0, -0.05], kneeR: [0.26, 0, 0], shL: [-1.35, 0, 0.35], elL: [-0.3, 0, 0], shR: [-0.95, 0, -0.12], elR: [-0.45, 0, 0], rootY: -0.03 },
};

// =========================================================== 09 BISHOP CERA
const cera = {
  name: 'BISHOP CERA — Wax Bishop',
  build() {
    const wax = (b) => surfMat('wax', { base: b }, { roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.5, envMapIntensity: 0.7 });
    const waxBody = wax('#E8DCC0'), waxOld = wax('#D9C8A2');
    const rig = buildFighter({
      bulk: 1.05, torsoProfile: PROFILES.torsoRobe,
      torsoMat: waxBody, pelvisMat: waxOld, armMatU: waxBody, armMatF: waxBody,
      legMatU: waxOld, legMatF: waxBody, headMat: waxBody, handMat: waxBody, footMat: waxOld,
      limbR: { arm: 0.046, fore: 0.04, thigh: 0.072, shin: 0.054 }, handGeoR: 'grip', gripRadR: 0.018, handGeoL: 'claw',
    });
    const k = rig.k, R = rig.spec.headR * k;
    const skirt = lathe([[-0.46, 0.285], [-0.26, 0.235], [-0.08, 0.19], [0.03, 0.175]], waxOld, { sx: 1.04, sz: 0.8 });
    rig.hips.add(skirt);
    // crimson stole panels down the front + shoulder drips
    for (const s of [1, -1]) {
      put(rig.chest, box(0.055 * k, 0.42 * k, 0.014, grainMat('#8C2432', { roughness: 0.75 })), s * 0.075 * k, 0.28 * k, 0.118 * k, 0.03);
      put(rig.chest, cone(0.05 * k, 0.17 * k, waxBody, 10), s * 0.25 * k, 0.46 * k, 0, Math.PI);
      put(rig.chest, cone(0.032 * k, 0.12 * k, waxBody, 10), s * 0.20 * k, 0.49 * k, 0.06 * k, Math.PI);
      put(rig.chest, cone(0.028 * k, 0.10 * k, waxBody, 10), s * 0.27 * k, 0.44 * k, -0.06 * k, Math.PI);
    }
    // mitre with a living flame
    put(rig.head, cyl(R * 0.18, R * 1.02, R * 1.55, waxBody, 16), 0, R * 1.95, 0);
    put(rig.head, torus(R * 0.99, R * 0.075, M.gold()), 0, R * 1.30, 0, Math.PI / 2 + 0.06);
    put(rig.head, box(R * 0.1, R * 0.9, 0.012, grainMat('#8C2432', { roughness: 0.7 })), 0, R * 2.1, R * 0.62, 0.15);
    flame(rig.head, 0, R * 2.78, 0, 1.15);
    face(rig, { eye: '#4A3A26', brow: '#8A7648' });
    // candle staff, near hand
    const hg = rig.handR;
    put(hg, cyl(0.016, 0.02, 1.05, M.brass(0.4)), 0, -0.55, 0);
    put(hg, cyl(0.032, 0.036, 0.30, waxBody, 12), 0, -1.22, 0);
    flame(hg, 0, -1.36, 0, 1.2);
    // detail pass: brass grip rings below the fist, a drip pan under the
    // candle, and wax drips running down the candle's sides
    for (const ry of [-0.104, -0.128]) put(hg, torus(0.019, 0.0032, M.brass(), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, cyl(0.052, 0.040, 0.009, M.brass(), 16), 0, -1.062, 0);
    put(hg, cone(0.011, 0.075, waxBody, 8), 0.030, -1.16, 0.008, Math.PI);
    put(hg, cone(0.008, 0.05, waxBody, 8), -0.026, -1.13, -0.012, Math.PI);
    return rig;
  },
  pose: { chest: [0.02, -0.1, 0], head: [-0.03, 0.1, 0], hipL: [-0.3, 0, 0.05], kneeL: [0.3, 0, 0], hipR: [0.2, 0, -0.05], kneeR: [0.24, 0, 0], shL: [-1.5, 0, 0.42], elL: [-0.35, 0, 0], shR: [-1.12, 0, -0.1], elR: [-0.3, 0, 0], rootY: -0.028 },
};

// ================================================================ 10 BRUNO
const bruno = {
  name: 'BRUNO — Bronze Automaton Boxer',
  build() {
    const bronze = surfMat('patina', { base: '#8C6A34', pat: 'rgba(62,122,110,0.55)' }, { roughness: 0.42, metalness: 0.92, envMapIntensity: 1.2 });
    const copper = surfMat('patina', { base: '#A66A3A', pat: 'rgba(62,110,96,0.3)' }, { roughness: 0.38, metalness: 0.95, envMapIntensity: 1.25 });
    const gloveM = surfMat('weave', { base: '#8C4A2E', stain: 1 }, { roughness: 0.62, clearcoat: 0.3 });
    const rig = buildFighter({
      h: 1.86, bulk: 1.34, torsoProfile: PROFILES.torsoBarrel, pelvisProfile: PROFILES.pelvisHeavy,
      torsoMat: bronze, pelvisMat: copper, armMatU: bronze, armMatF: copper,
      legMatU: bronze, legMatF: copper, headMat: bronze, handMat: gloveM, footMat: copper,
      limbR: { arm: 0.07, fore: 0.066, thigh: 0.105, shin: 0.082 }, jointMat: copper, handGeo: 'fist', handScale: 2.1, headR: 0.12,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // grill mouth + boiler eyes
    for (let i = 0; i < 3; i++) put(rig.head, box(R * 0.62, R * 0.07, 0.012, grainMat('#1E1A14', { roughness: 0.6 })), 0, R * (0.52 + i * 0.17), R * 0.93);
    for (const s of [1, -1]) put(rig.head, ball(R * 0.13, grainMat('#FFC46B', { emissivePlain: '#FFB347', emissiveIntensity: 1.8 }), 1, 1, 0.5, 10, 8), s * R * 0.36, R * 1.12, R * 0.88);
    put(rig.head, cyl(R * 0.5, R * 0.56, R * 0.3, copper, 14), 0, R * 1.78, 0); // boiler cap
    for (const s of [1, -1]) put(rig.head, cyl(R * 0.30, R * 0.30, R * 0.10, copper, 14), s * R * 0.92, R * 0.95, 0, 0, 0, Math.PI / 2); // ear-cap discs (profile read)
    put(rig.head, cyl(R * 0.10, R * 0.13, R * 0.22, copper, 10), 0, R * 2.02, -R * 0.3, 0.4); // stack bolt
    // chest pressure gauge
    put(rig.chest, torus(0.055 * k, 0.014 * k, M.brass()), -0.15 * k, 0.36 * k, 0.175 * k, 0.35, 0.5, 0);
    put(rig.chest, ball(0.045 * k, grainMat('#E8E2D4', { roughness: 0.3 }), 1, 1, 0.4, 12, 10), -0.15 * k, 0.36 * k, 0.18 * k);
    // rivet seam down the camera flank
    for (let i = 0; i < 6; i++) put(rig.chest, ball(0.013 * k, copper, 1, 1, 1, 8, 6), -0.335 * k, (0.08 + i * 0.085) * k, 0.02 * k);
    // boxing gloves: the factory's articulated fist at handScale 2.1 in
    // glove leather (knuckle segments read through the leather), with the
    // lace cuff kept at the wrist
    for (const hd of [rig.handL, rig.handR]) {
      put(hd, torus(0.074 * k, 0.016 * k, grainMat('#D8C9A3', { roughness: 0.8 })), 0, -0.002, 0, Math.PI / 2);
      put(hd, ball(0.013 * k, M.brass(), 1, 1, 1, 8, 6), 0, -0.002, 0.074 * k);
    }
    // wind-up key on the back
    put(rig.chest, cyl(0.016 * k, 0.016 * k, 0.10 * k, M.brass(), 8), 0, 0.40 * k, -0.235 * k, Math.PI / 2);
    const key1 = torus(0.05 * k, 0.013 * k, M.brass(), Math.PI * 2, 16, 8); put(rig.chest, key1, 0.055 * k, 0.40 * k, -0.30 * k, 0, 0.5, 0); key1.scale.set(1, 1.5, 1);
    const key2 = torus(0.05 * k, 0.013 * k, M.brass(), Math.PI * 2, 16, 8); put(rig.chest, key2, -0.055 * k, 0.40 * k, -0.30 * k, 0, -0.5, 0); key2.scale.set(1, 1.5, 1);
    return rig;
  },
  pose: { hips: [0.04, 0, 0], chest: [0.14, -0.22, 0], head: [0, 0.22, 0], hipL: [-0.42, 0, 0.09], kneeL: [0.5, 0, 0], hipR: [0.3, 0, -0.08], kneeR: [0.36, 0, 0], shL: [-0.95, 0, 0.28], elL: [-1.55, 0, 0], shR: [-0.85, 0, -0.22], elR: [-1.7, 0, 0], rootY: -0.06 },
};

// ========================================================== 11 CAPT. VERDE
const verde = {
  name: 'CAPT. VERDE — Sea-Glass Pirate',
  build() {
    const glass = (b, o = {}) => surfMat('crystal', { base: b }, { roughness: 0.2, transparent: true, opacity: 0.82, envMapIntensity: 1.6, ...o });
    const coat = glass('#3FA08C'), coatDeep = glass('#2A7A68');
    const linen = surfMat('weave', { base: '#D8C9A3' }, { roughness: 0.92 });
    const skin = M.skin('#A87652');
    const rig = buildFighter({
      bulk: 1.03, torsoProfile: PROFILES.torsoAthletic,
      torsoMat: coat, pelvisMat: coatDeep, armMatU: linen, armMatF: skin,
      legMatU: grainMat('#2E2A33', { roughness: 0.9 }), legMatF: grainMat('#2E2A33', { roughness: 0.9 }),
      headMat: skin, handMat: skin, footMat: grainMat('#33241A', { roughness: 0.75 }),
      limbR: { arm: 0.047, fore: 0.041, thigh: 0.078, shin: 0.058 }, handGeoR: 'grip', gripRadR: 0.017,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // tricorn hat
    put(rig.head, cyl(R * 1.5, R * 1.62, 0.02, grainMat('#22303A', { roughness: 0.85 }), 20), 0, R * 1.52, 0);
    const crown = ball(R * 0.92, grainMat('#22303A', { roughness: 0.85 }), 1.05, 0.78, 1.15, 16, 12); put(rig.head, crown, 0, R * 1.60, 0);
    put(rig.head, ball(R * 0.16, M.gold(), 1, 1, 0.6, 10, 8), 0, R * 1.55, R * 1.28); // hat jewel at the point
    face(rig, { brow: '#241608', nose: true, noseMat: skin });
    put(rig.head, torus(R * 0.14, R * 0.028, M.gold(), Math.PI * 2, 14, 8), R * 0.78, R * 0.72, R * 0.55); // ear hoop
    // red sash + belt bottle
    const sash = torus(0.20 * k, 0.034 * k, grainMat('#A31621', { roughness: 0.85 })); put(rig.hips, sash, 0, 0.06 * k, 0, Math.PI / 2); sash.scale.set(1.12, 0.8, 1);
    put(rig.hips, cyl(0.026 * k, 0.032 * k, 0.11 * k, glass('#57C46E', { emissivePlain: '#2E7A3E', emissiveIntensity: 0.5 }), 10), -0.17 * k, -0.03 * k, 0.10 * k, 0.15);
    // barnacle cluster on the far shoulder
    for (let i = 0; i < 6; i++) put(rig.chest, cone(0.016 * k, 0.035 * k, grainMat('#D8D2C2', { roughness: 0.9 }), 8), 0.26 * k + (i % 3) * 0.03 * k, 0.53 * k - ((i / 3) | 0) * 0.035 * k, 0.03 * k);
    // sea-glass cutlass, near hand
    const hg = rig.handR;
    put(hg, cyl(0.015, 0.018, 0.11, grainMat('#2A2018', { roughness: 0.6 })), 0, -0.09, 0);
    put(hg, torus(0.05, 0.011, M.brass(), 3.6, 14, 8), 0, -0.15, 0.01, 0, 0, 1.2);
    const cb = blade(0.72, 0.062, 0.01, glass('#8FD8C8', { opacity: 0.9 })); put(hg, cb, 0, -0.17, 0, Math.PI, 0, -0.10);
    // detail pass: cord wrap on the grip's visible section, a brass ring
    // inlay on the basket guard, and a gold doubloon charm at the guard
    for (const ry of [-0.106, -0.126]) put(hg, torus(0.0185, 0.003, grainMat('#7A1E2C', { roughness: 0.85 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, cyl(0.011, 0.011, 0.004, M.gold(), 12), 0.032, -0.185, 0.012, Math.PI / 2);
    return rig;
  },
  pose: { chest: [0.06, -0.28, 0], head: [0, 0.28, 0], hipL: [-0.44, 0, 0.05], kneeL: [0.42, 0, 0], hipR: [0.3, 0, -0.05], kneeR: [0.34, 0, 0], shL: [-0.55, 0, 0.5], elL: [-0.8, 0, 0], shR: [-1.88, 0, -0.3], elR: [-0.72, 0, 0], rootY: -0.045 },
};

// ============================================================= 12 NEON JIN
const jin = {
  name: 'NEON JIN — Cyber Monk',
  build() {
    const suit = (line) => surfMat('circuit', { base: '#101014', line }, { roughness: 0.55, metalness: 0.25, emissive: '#FFFFFF', emissiveIntensity: 1.5, envMapIntensity: 0.9 });
    const suitM = suit('#FF3EA5'), suitC = suit('#39D5E8');
    const rig = buildFighter({
      bulk: 0.98, torsoProfile: PROFILES.torsoSlim, pelvisProfile: PROFILES.pelvisSlim,
      torsoMat: suitM, pelvisMat: suitC, armMatU: suitM, armMatF: suitC,
      legMatU: suitC, legMatF: suitM, headMat: grainMat('#0C0C10', { roughness: 0.3, clearcoat: 0.7 }),
      handMat: suitC, footMat: suitM, jointMat: grainMat('#1A1A22', { roughness: 0.4, metalness: 0.5 }),
      limbR: { arm: 0.042, fore: 0.037, thigh: 0.068, shin: 0.05 }, handGeoR: 'grip', gripRadR: 0.014,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // visor band + halo ring
    put(rig.head, box(R * 1.5, R * 0.20, 0.02, grainMat('#39D5E8', { emissivePlain: '#39D5E8', emissiveIntensity: 2.2 })), 0, R * 1.0, R * 0.90, -0.06);
    const halo = torus(R * 1.45, R * 0.05, grainMat('#FF3EA5', { emissivePlain: '#FF3EA5', emissiveIntensity: 1.9, roughness: 0.4 }));
    put(rig.head, halo, 0, R * 1.05, -R * 0.55);
    // angular shoulder pads
    for (const s of [1, -1]) put(rig.chest, box(0.13 * k, 0.05 * k, 0.15 * k, grainMat('#14141C', { roughness: 0.25, clearcoat: 0.8, envMapIntensity: 1.2 })), s * 0.26 * k, 0.545 * k, 0, 0, 0, s * -0.18);
    // plasma staff across the body, near hand: dark shaft + lit core
    const hg = rig.handR;
    put(hg, cyl(0.014, 0.014, 1.34, grainMat('#1A1A20', { roughness: 0.35, metalness: 0.6 })), 0, -0.62, 0);
    put(hg, cyl(0.009, 0.009, 0.52, grainMat('#FF3EA5', { emissivePlain: '#FF3EA5', emissiveIntensity: 2.6 })), 0, -1.06, 0);
    put(hg, cyl(0.009, 0.009, 0.30, grainMat('#39D5E8', { emissivePlain: '#39D5E8', emissiveIntensity: 2.6 })), 0, -0.22, 0);
    // detail pass: metal end caps on both shaft tips, collar rings
    // bounding the lit core sections, dark wrap rings below the fist
    put(hg, cyl(0.017, 0.017, 0.032, grainMat('#3A3A44', { roughness: 0.3, metalness: 0.8 }), 12), 0, 0.038, 0);
    put(hg, cyl(0.017, 0.017, 0.032, grainMat('#3A3A44', { roughness: 0.3, metalness: 0.8 }), 12), 0, -1.278, 0);
    for (const cy of [-0.385, -0.795]) put(hg, torus(0.016, 0.004, grainMat('#3A3A44', { roughness: 0.3, metalness: 0.8 }), Math.PI * 2, 14, 6), 0, cy, 0, Math.PI / 2);
    for (const ry of [-0.102, -0.124]) put(hg, torus(0.0155, 0.003, grainMat('#26262E', { roughness: 0.7 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    return rig;
  },
  pose: { chest: [0.10, -0.2, 0], head: [0, 0.2, 0], hipL: [-0.5, 0, 0.07], kneeL: [0.62, 0, 0], hipR: [0.34, 0, -0.06], kneeR: [0.34, 0, 0], shL: [-0.9, 0, 0.3], elL: [-0.9, 0, 0], shR: [-1.15, 0, -0.35], elR: [-0.45, 0, 0], rootY: -0.055 },
};

export const RECIPES_B = [rae, frost, cera, bruno, verde, jin];

// ================================================================ 13 KURO
const kuro = {
  name: 'KURO — Wooden Puppet Swordsman',
  build() {
    const woodLight = surfMat('wood', { base: '#9A6A42' }, { roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    const woodDark = surfMat('wood', { base: '#5A3A22' }, { roughness: 0.7 });
    const rig = buildFighter({
      bulk: 0.95, torsoProfile: PROFILES.torsoSlim, pelvisProfile: PROFILES.pelvisSlim,
      torsoMat: woodDark, pelvisMat: woodDark, armMatU: woodLight, armMatF: woodLight,
      legMatU: woodLight, legMatF: woodLight, headMat: woodLight, handMat: woodLight, footMat: woodDark,
      jointMat: grainMat('#2A2320', { roughness: 0.45, metalness: 0.6 }), jointScale: 1.3, handGeoR: 'grip', gripRadR: 0.015,
      limbR: { arm: 0.04, fore: 0.035, thigh: 0.064, shin: 0.048 },
    });
    const k = rig.k, R = rig.spec.headR * k;
    // painted puppet face + topknot
    put(rig.head, ball(R * 0.99, grainMat('#E8DCC8', { roughness: 0.5 }), 0.9, 1.05, 0.6, 16, 12), 0, R * 0.92, R * 0.30);
    face(rig, { eye: '#14100E', brow: '#14100E', lip: '#A31621', eyeS: 0.9 });
    put(rig.head, cyl(R * 0.16, R * 0.2, R * 0.5, woodDark, 10), 0, R * 1.95, -R * 0.1);
    put(rig.head, ball(R * 0.2, woodDark, 1, 1, 1, 10, 8), 0, R * 2.22, -R * 0.1);
    // control cross on the back + strings rising out of frame
    put(rig.chest, box(0.30 * k, 0.025 * k, 0.02, woodDark), 0, 0.52 * k, -0.155 * k);
    put(rig.chest, box(0.025 * k, 0.24 * k, 0.02, woodDark), 0, 0.52 * k, -0.155 * k);
    const stringM = grainMat('#3A3A42', { roughness: 0.5 });
    beam(rig.chest, [-0.15 * k, 0.53 * k, -0.16 * k], [-0.05 * k, 1.30 * k, -0.22 * k], 0.0035, stringM);
    beam(rig.chest, [0.15 * k, 0.53 * k, -0.16 * k], [0.05 * k, 1.30 * k, -0.22 * k], 0.0035, stringM);
    beam(rig.chest, [0, 0.64 * k, -0.16 * k], [0, 1.32 * k, -0.22 * k], 0.0035, stringM);
    // katana, near hand
    const hg = rig.handR;
    put(hg, cyl(0.014, 0.016, 0.24, grainMat('#1C1A20', { roughness: 0.7 })), 0, -0.16, 0);
    put(hg, cyl(0.048, 0.048, 0.012, M.brass(), 16), 0, -0.29, 0);
    const kb = blade(0.78, 0.052, 0.009, M.steel(0.15)); put(hg, kb, 0, -0.30, 0, Math.PI, 0, 0);
    // detail pass: tsuka wrap rings + crossed wrap diamonds on the
    // visible grip section, a gold menuki stud, kashira cap, habaki collar
    for (const ry of [-0.105, -0.165, -0.225]) put(hg, torus(0.0165, 0.003, grainMat('#4A2A20', { roughness: 0.8 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    for (const rz of [0.55, -0.55]) put(hg, box(0.006, 0.17, 0.003, grainMat('#4A2A20', { roughness: 0.8 })), 0, -0.165, 0.0155, 0, 0, rz);
    put(hg, ball(0.008, M.gold(), 1, 1, 0.6, 8, 6), 0, -0.165, 0.016);
    put(hg, cyl(0.017, 0.017, 0.014, M.brass(), 12), 0, -0.033, 0);
    put(hg, cyl(0.013, 0.013, 0.030, M.brass(), 10), 0, -0.312, 0);
    return rig;
  },
  pose: { chest: [0.05, -0.08, 0], head: [0.06, 0.08, 0.06], hipL: [-0.34, 0, 0.03], kneeL: [0.3, 0, 0], hipR: [0.22, 0, -0.03], kneeR: [0.26, 0, 0], shL: [-0.45, 0, 0.3], elL: [-0.4, 0, 0], shR: [-1.25, 0, -0.12], elR: [-0.3, 0, 0], rootY: -0.03 },
};

// =========================================================== 14 SAINT VITRA
const vitra = {
  name: 'SAINT VITRA — Stained-Glass Saint',
  build() {
    const glassCols = ['#B01E3C', '#2456A6', '#E8A51C', '#3FA08C', '#7A3A8C'];
    const stained = surfMat('stained', { colors: glassCols }, { roughness: 0.15, transparent: true, opacity: 0.94, envMapIntensity: 1.5, emissivePlain: '#4A3418', emissiveIntensity: 0.95 });
    const lead = grainMat('#26262C', { roughness: 0.45, metalness: 0.65, envMapIntensity: 0.9 });
    const rig = buildFighter({
      bulk: 0.97, torsoProfile: PROFILES.torsoRobe,
      torsoMat: stained, pelvisMat: stained, armMatU: lead, armMatF: stained,
      legMatU: lead, legMatF: lead, headMat: stained, handMat: lead, footMat: lead,
      jointMat: lead, limbR: { arm: 0.04, fore: 0.036, thigh: 0.066, shin: 0.05 }, handGeoR: 'grip', gripRadR: 0.016,
    });
    const k = rig.k, R = rig.spec.headR * k;
    const skirt = lathe([[-0.44, 0.27], [-0.24, 0.225], [-0.06, 0.185], [0.03, 0.17]], stained, { sx: 1.03, sz: 0.8 });
    rig.hips.add(skirt);
    // halo: lead ring + glass shard rays behind the head (profile-plane disc)
    put(rig.head, torus(R * 1.8, R * 0.06, lead), 0, R * 1.0, -R * 0.55);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const sh = cone(R * 0.24, R * 0.72, stained, 4);
      put(rig.head, sh, Math.cos(a) * R * 1.8, R * 1.0 + Math.sin(a) * R * 1.8, -R * 0.55, 0, 0, a - Math.PI / 2);
    }
    face(rig, { eyeGlow: '#FFD76B' });
    // glass greatsword, point down in prayer — turned so the coloured face shows
    const hg = rig.handR;
    put(hg, cyl(0.015, 0.017, 0.16, lead), 0, -0.12, 0);
    put(hg, box(0.13, 0.02, 0.02, M.gold()), 0, -0.21, 0);
    const gb = blade(0.8, 0.07, 0.012, stained); gb.rotation.y = Math.PI / 2; put(hg, gb, 0, -0.22, 0, Math.PI, 0, 0);
    // detail pass: lead wrap rings on the grip, a stained-glass pommel
    // ball, a gold gem at the crossguard's heart, and a lead came strip
    // down the blade's face (the window's leading, on the sword too)
    for (const ry of [-0.104, -0.126]) put(hg, torus(0.0175, 0.0032, lead, Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, ball(0.026, stained, 1, 1, 1, 12, 10), 0, -0.028, 0);
    put(hg, ball(0.014, M.gold(), 1, 1, 0.7, 10, 8), 0, -0.21, 0.016);
    put(hg, box(0.009, 0.60, 0.015, lead), 0, -0.56, 0);
    return rig;
  },
  pose: { chest: [0.10, -0.06, 0], head: [0.14, 0.06, 0], hipL: [-0.26, 0, 0.04], kneeL: [0.26, 0, 0], hipR: [0.18, 0, -0.04], kneeR: [0.22, 0, 0], shL: [-0.85, 0, 0.28], elL: [-0.75, 0, 0], shR: [-0.95, 0, -0.15], elR: [-0.55, 0, 0], rootY: -0.025 },
};

// ================================================================ 15 ZAHIR
const zahir = {
  name: 'ZAHIR — Sandstone Nomad',
  build() {
    const wrap = surfMat('weave', { base: '#C8A878', stain: 1 }, { roughness: 0.95 });
    const stone = surfMat('stone', { base: '#B08D5F' }, { roughness: 0.85 });
    const skin = M.skin('#8A5A38');
    const rig = buildFighter({
      bulk: 1.02, torsoProfile: PROFILES.torsoAthletic,
      torsoMat: wrap, pelvisMat: wrap, armMatU: wrap, armMatF: skin,
      legMatU: wrap, legMatF: grainMat('#7A6248', { roughness: 0.9 }), headMat: skin, handMat: skin,
      footMat: grainMat('#4A3423', { roughness: 0.85 }),
      limbR: { arm: 0.047, fore: 0.041, thigh: 0.078, shin: 0.058 }, handGeoR: 'grip', gripRadR: 0.016,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // sandstone chest plate: partial-phi lathe shells over the torso front
    // AND over the camera flank (phi -PI/2 = local -X), so the stone reads
    // in profile instead of only edge-on.
    const plate = lathe([[0.06, 0.155], [0.2, 0.15], [0.36, 0.175], [0.48, 0.20], [0.56, 0.165]], stone, { sx: 1.22, sz: 0.72, phiStart: -0.85, phiLength: 1.7, closed: false });
    rig.chest.add(plate);
    const flank = lathe([[0.06, 0.155], [0.2, 0.15], [0.36, 0.175], [0.48, 0.20], [0.56, 0.165]], stone, { sx: 1.22, sz: 0.72, phiStart: -Math.PI / 2 - 0.55, phiLength: 1.1, closed: false });
    rig.chest.add(flank);
    for (const s of [1, -1]) put(rig.chest, box(0.10 * k, 0.16 * k, 0.03 * k, stone), s * 0.20 * k, 0.47 * k, 0.02, 0, 0, s * -0.15); // stone pauldrons
    // turban: two wraps + crown + tail, indigo band
    put(rig.head, torus(R * 1.04, R * 0.16, wrap), 0, R * 1.28, 0, Math.PI / 2 + 0.06);
    put(rig.head, torus(R * 0.94, R * 0.13, grainMat('#2A3A6E', { roughness: 0.85 })), 0, R * 1.52, 0, Math.PI / 2 - 0.05);
    put(rig.head, ball(R * 0.62, wrap, 1, 0.8, 1, 12, 10), 0, R * 1.72, -R * 0.1);
    put(rig.head, box(R * 0.7, R * 0.9, 0.012, wrap), 0, R * 0.95, -R * 0.95, 0.15); // turban tail at back
    put(rig.head, box(R * 1.15, R * 0.42, 0.014, wrap), 0, R * 0.48, R * 0.82, 0.1); // face veil
    face(rig, { eye: '#17100A', brow: '#17100A' });
    // scimitar, near hand; round shield on the far forearm
    const hg = rig.handR;
    put(hg, cyl(0.014, 0.017, 0.12, grainMat('#3A2A16', { roughness: 0.6 })), 0, -0.10, 0);
    put(hg, ball(0.035, M.brass(), 1, 0.6, 1, 12, 8), 0, -0.17, 0);
    const sb = blade(0.74, 0.066, 0.01, M.steel(0.18)); put(hg, sb, 0, -0.18, 0, Math.PI, 0, -0.16);
    // detail pass: brass pommel cap, wrap rings on the visible grip, and
    // a gold inlay line running down the blade's upper third
    put(hg, cyl(0.019, 0.019, 0.013, M.brass(), 12), 0, -0.036, 0);
    for (const ry of [-0.112, -0.134]) put(hg, torus(0.0175, 0.003, grainMat('#5A3A1A', { roughness: 0.8 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, box(0.0035, 0.32, 0.0125, M.gold()), 0.026, -0.35, 0, 0, 0, -0.16);
    // round shield slung on the back — its disc sits in the profile plane
    const shield = cyl(0.165, 0.165, 0.028, M.brass(0.45), 22); put(rig.chest, shield, 0, 0.30 * k, -0.215 * k, Math.PI / 2);
    put(rig.chest, ball(0.045, M.brass(), 1, 1, 0.6, 10, 8), 0, 0.30 * k, -0.235 * k);
    return rig;
  },
  pose: { chest: [0.08, -0.2, 0], head: [0, 0.2, 0], hipL: [-0.42, 0, 0.06], kneeL: [0.45, 0, 0], hipR: [0.28, 0, -0.05], kneeR: [0.3, 0, 0], shL: [-1.05, 0, 0.3], elL: [-0.65, 0, 0], shR: [-1.78, 0, -0.2], elR: [-0.78, 0, 0], rootY: -0.045 },
};

// ================================================================ 16 ORIKO
const oriko = {
  name: 'ORIKO — Origami Fighter',
  build() {
    const paperW = surfMat('paper', { base: '#F2EEE3' }, { roughness: 0.85, flatShading: true });
    const paperR = surfMat('paper', { base: '#C0392B' }, { roughness: 0.85, flatShading: true });
    const paperI = surfMat('paper', { base: '#2E4A7A' }, { roughness: 0.85, flatShading: true });
    const rig = buildFighter({
      bulk: 0.96, torsoProfile: PROFILES.torsoSlim, pelvisProfile: PROFILES.pelvisSlim,
      torsoMat: paperW, pelvisMat: paperR, armMatU: paperW, armMatF: paperW,
      legMatU: paperW, legMatF: paperI, headMat: paperW, handMat: paperW, footMat: paperR,
      jointMat: paperR, limbR: { arm: 0.04, fore: 0.035, thigh: 0.062, shin: 0.047 }, handGeoR: 'grip', gripRadR: 0.014,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // pyramid paper hat (4-sided cone) + angular brow fold
    put(rig.head, cone(R * 1.32, R * 0.95, paperR, 4), 0, R * 2.02, 0, 0, Math.PI / 4, 0);
    put(rig.head, box(R * 1.15, R * 0.16, 0.015, paperI), 0, R * 1.22, R * 0.88, -0.15);
    face(rig, { eye: '#23232A', brow: '#23232A', eyeS: 0.85 });
    // folded collar: two angled paper planes at the neck
    put(rig.chest, box(0.16 * k, 0.10 * k, 0.012, paperR), 0.07 * k, 0.545 * k, 0.07 * k, -0.5, 0, -0.4);
    put(rig.chest, box(0.16 * k, 0.10 * k, 0.012, paperR), -0.07 * k, 0.545 * k, 0.07 * k, -0.5, 0, 0.4);
    // an origami crane riding the far shoulder — red paper, display scale
    const crane = new THREE.Group(); crane.position.set(0.25 * k, 0.63 * k, 0.02); crane.scale.setScalar(1.7); rig.chest.add(crane);
    put(crane, cone(0.02, 0.09, paperR, 4), 0, 0.02, 0.03, Math.PI / 2.3);
    put(crane, box(0.012, 0.05, 0.07, paperR), 0, 0.03, -0.01, -0.4);
    put(crane, box(0.09, 0.008, 0.045, paperR), 0, 0.045, 0, 0, 0, 0.5);
    put(crane, box(0.09, 0.008, 0.045, paperR), 0, 0.045, 0, 0, 0, -0.5);
    // paper blade, near hand — flat face turned to the camera
    const hg = rig.handR;
    put(hg, cyl(0.013, 0.015, 0.13, paperI, 6), 0, -0.10, 0);
    const pb = blade(0.72, 0.06, 0.006, paperW); pb.rotation.y = Math.PI / 2; put(hg, pb, 0, -0.17, 0, Math.PI, 0, 0);
    put(hg, box(0.05, 0.10, 0.008, paperR), 0, -0.20, 0, 0, 0, 0.3); // red fold at the blade base
    // detail pass: indigo paper bands on the grip, a red fold finial at
    // the pommel, and a diagonal crease strip across the blade's face
    for (const ry of [-0.104, -0.126]) put(hg, torus(0.0155, 0.003, paperI, Math.PI * 2, 12, 6), 0, ry, 0, Math.PI / 2);
    put(hg, cone(0.020, 0.055, paperR, 4), 0, -0.005, 0, 0, Math.PI / 4, 0);
    put(hg, box(0.056, 0.009, 0.008, paperR), 0, -0.48, 0, 0, 0, 0.6);
    return rig;
  },
  pose: { chest: [0.04, -0.18, 0], head: [0, 0.18, 0], hipL: [-0.44, 0, 0.05], kneeL: [0.4, 0, 0], hipR: [0.3, 0, -0.05], kneeR: [0.3, 0, 0], shL: [-0.8, 0, 0.5], elL: [-1.1, 0, 0], shR: [-1.45, 0, -0.15], elR: [-0.25, 0, 0], rootY: -0.04 },
};

// =============================================================== 17 OCELOT
const ocelot = {
  name: 'OCELOT — Obsidian Jaguar Warrior',
  build() {
    const pelt = surfMat('spots', { base: '#C8922E', spot: '#191410' }, { roughness: 0.78, sheen: 0.35, sheenColor: '#FFD9A0' });
    const peltD = surfMat('spots', { base: '#A87624', spot: '#191410' }, { roughness: 0.8 });
    const rig = buildFighter({
      bulk: 1.05, torsoProfile: PROFILES.torsoAthletic,
      torsoMat: pelt, pelvisMat: peltD, armMatU: pelt, armMatF: pelt,
      legMatU: pelt, legMatF: peltD, headMat: pelt, handMat: peltD, footMat: peltD,
      limbR: { arm: 0.05, fore: 0.045, thigh: 0.084, shin: 0.06 }, handGeo: 'claw', handScale: 1.1,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // jaguar head helmet: ears, snout, jaw
    for (const s of [1, -1]) put(rig.head, cone(R * 0.30, R * 0.5, pelt, 8), s * R * 0.52, R * 1.85, -R * 0.05, 0, 0, s * -0.15);
    put(rig.head, ball(R * 0.52, peltD, 1.1, 0.75, 1.0, 14, 10), 0, R * 0.55, R * 0.72); // snout
    put(rig.head, ball(R * 0.16, grainMat('#2A1A12', { roughness: 0.35, clearcoat: 0.6 }), 1.1, 0.7, 0.8, 10, 8), 0, R * 0.78, R * 1.55); // nose
    put(rig.head, box(R * 0.66, R * 0.16, R * 0.5, peltD), 0, R * 0.18, R * 0.55); // jaw block
    face(rig, { eyeGlow: '#FFC46B', eyeS: 0.95 });
    // tail: beam segments + joint balls so it reads as one curving tail
    const tailPts = [[0, -0.04, -0.15], [0, -0.13, -0.27], [0, -0.17, -0.40], [0, -0.14, -0.52], [0, -0.05, -0.61], [0, 0.03, -0.66]];
    for (let i = 0; i < tailPts.length - 1; i++) beam(rig.hips, tailPts[i], tailPts[i + 1], 0.027 * (1 - i * 0.1), pelt);
    for (let i = 0; i < tailPts.length; i++) put(rig.hips, ball(0.028 * (1 - i * 0.1), pelt, 1, 1, 1, 10, 8), tailPts[i][0], tailPts[i][1], tailPts[i][2]);
    // obsidian claw blades on both hands — seated on a knuckle mount bar
    // at the claw hand's fingertips
    const obs = grainMat('#101014', { roughness: 0.1, clearcoat: 1, envMapIntensity: 1.6 });
    for (const hd of [rig.handL, rig.handR]) {
      put(hd, box(0.066, 0.018, 0.024, obs), 0, -0.066, 0.024);
      for (let i = 0; i < 3; i++)
        put(hd, cone(0.0135, 0.115, obs, 6), (i - 1) * 0.024, -0.096, 0.034, Math.PI / 2 + 0.42);
    }
    return rig;
  },
  pose: { hips: [0.10, 0, 0], chest: [0.30, -0.12, 0], head: [-0.12, 0.12, 0], hipL: [-0.55, 0, 0.08], kneeL: [0.75, 0, 0], hipR: [0.35, 0, -0.07], kneeR: [0.5, 0, 0], shL: [-1.05, 0, 0.35], elL: [-0.6, 0, 0], shR: [-1.2, 0, -0.3], elR: [-0.65, 0, 0], rootY: -0.115 },
};

// ======================================================== 18 CAPT. PRESSURE
const pressure = {
  name: 'CAPT. PRESSURE — Brass Diver Brawler',
  build() {
    const canvasM = surfMat('weave', { base: '#6E6250', stain: 1 }, { roughness: 0.95 });
    const rig = buildFighter({
      h: 1.84, bulk: 1.3, torsoProfile: PROFILES.torsoHeavy, pelvisProfile: PROFILES.pelvisHeavy,
      torsoMat: canvasM, pelvisMat: canvasM, armMatU: canvasM, armMatF: canvasM,
      legMatU: canvasM, legMatF: canvasM, headMat: M.brass(), handMat: grainMat('#4A3A26', { roughness: 0.8 }),
      footMat: grainMat('#3A3A40', { roughness: 0.5, metalness: 0.7 }),
      limbR: { arm: 0.068, fore: 0.06, thigh: 0.10, shin: 0.08 }, headR: 0.155, handGeoR: 'grip', gripRadR: 0.022, handGeoL: 'fist', handScale: 1.9,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // diving helmet: porthole ring + glass, side portholes, top handle
    put(rig.head, torus(R * 0.52, R * 0.09, M.brass(0.3)), 0, R * 0.92, R * 0.78, 0.15);
    put(rig.head, ball(R * 0.44, surfMat('crystal', { base: '#2A3E4A' }, { roughness: 0.06, envMapIntensity: 1.8 }), 1, 1, 0.35, 14, 12), 0, R * 0.92, R * 0.86);
    for (const s of [1, -1]) {
      put(rig.head, torus(R * 0.30, R * 0.06, M.brass(0.3)), s * R * 0.88, R * 0.95, 0, 0, s * Math.PI / 2, 0);
      put(rig.head, ball(R * 0.24, surfMat('crystal', { base: '#2A3E4A' }, { roughness: 0.06, envMapIntensity: 1.8 }), 0.35, 1, 1, 12, 10), s * R * 0.92, R * 0.95, 0);
    }
    put(rig.head, torus(R * 0.34, R * 0.05, M.brass(0.3)), 0, R * 2.0, 0, Math.PI / 2);
    put(rig.head, cyl(R * 1.02, R * 1.12, R * 0.35, M.brass(0.4), 18), 0, R * 0.18, 0); // helmet skirt
    // brass chest plate + back air tank + hose (beam segments)
    const plate = lathe([[0.10, 0.19], [0.24, 0.185], [0.40, 0.205], [0.52, 0.19]], M.brass(0.42), { sx: 1.2, sz: 0.7, phiStart: -0.8, phiLength: 1.6, closed: false });
    rig.chest.add(plate);
    put(rig.chest, cyl(0.075 * k, 0.075 * k, 0.42 * k, M.brass(0.35), 14), 0, 0.34 * k, -0.26 * k);
    const hoseM = grainMat('#2E2A24', { roughness: 0.85 });
    beam(rig.chest, [0.05 * k, 0.62 * k, -0.20 * k], [0.16 * k, 0.52 * k, -0.30 * k], 0.020 * k, hoseM, true);
    beam(rig.chest, [0.16 * k, 0.52 * k, -0.30 * k], [0.08 * k, 0.44 * k, -0.28 * k], 0.020 * k, hoseM, true);
    // lead soles
    for (const ft of [rig.footL, rig.footR]) put(ft, box(0.10 * k, 0.03 * k, 0.27 * k, grainMat('#3A3A40', { roughness: 0.45, metalness: 0.75 })), 0, -0.048 * k, 0.05 * k);
    // anchor flail, near hand: chain links + anchor
    const hg = rig.handR;
    put(hg, cyl(0.02, 0.024, 0.16, M.ironDark()), 0, -0.10, 0);
    for (let i = 0; i < 4; i++) put(hg, torus(0.026, 0.008, M.ironDark(), Math.PI * 2, 10, 6), 0, -0.22 - i * 0.045, 0, i % 2 ? Math.PI / 2 : 0);
    const anc = new THREE.Group(); anc.position.set(0, -0.46, 0); hg.add(anc);
    put(anc, cyl(0.014, 0.014, 0.30, M.ironDark()), 0, -0.13, 0);
    put(anc, box(0.16, 0.025, 0.025, M.ironDark()), 0, -0.05, 0);
    const arc = torus(0.085, 0.016, M.ironDark(), Math.PI, 14, 8); put(anc, arc, 0, -0.27, 0, 0, 0, Math.PI);
    for (const s of [1, -1]) put(anc, cone(0.024, 0.07, M.ironDark(), 8), s * 0.085, -0.27, 0, 0, 0, s * -2.2);
    // detail pass: wrap rings on the handle, a counterweight ball at its
    // top, a swivel ring between handle and chain, an eye ring on the anchor
    for (const ry of [-0.104, -0.128]) put(hg, torus(0.0235, 0.0035, grainMat('#2E2A24', { roughness: 0.85 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, ball(0.027, M.ironDark(), 1, 1, 1, 10, 8), 0, 0.004, 0);
    put(hg, torus(0.020, 0.006, M.ironDark(), Math.PI * 2, 12, 6), 0, -0.198, 0);
    put(anc, torus(0.024, 0.006, M.ironDark(), Math.PI * 2, 12, 6), 0, 0.032, 0, Math.PI / 2);
    return rig;
  },
  pose: { hips: [0.05, 0, 0], chest: [0.16, -0.12, 0], head: [-0.05, 0.12, 0], hipL: [-0.36, 0, 0.13], kneeL: [0.4, 0, 0], hipR: [0.24, 0, -0.12], kneeR: [0.34, 0, 0], shL: [-0.8, 0, 0.32], elL: [-0.9, 0, 0], shR: [-1.05, 0, -0.28], elR: [-0.5, 0, 0], rootY: -0.065 },
};

export const RECIPES_C = [kuro, vitra, zahir, oriko, ocelot, pressure];

// =============================================================== 19 WILLOW
const willow = {
  name: 'WILLOW — Willow Dryad',
  build() {
    const bark = surfMat('wood', { base: '#4A3826', rough: 1, knots: 7 }, { roughness: 0.95 });
    const barkL = surfMat('wood', { base: '#6A4C30', knots: 5 }, { roughness: 0.9 });
    const leafM = surfMat('leaf', { base: '#3E6B2A' }, { roughness: 0.8, sheen: 0.5, sheenColor: '#BFF6C8', side: THREE.DoubleSide });
    const leafL = surfMat('leaf', { base: '#55853A' }, { roughness: 0.8, sheen: 0.5, sheenColor: '#D2FFC8', side: THREE.DoubleSide });
    const rig = buildFighter({
      bulk: 0.94, torsoProfile: PROFILES.torsoFem, pelvisProfile: PROFILES.pelvisFem,
      torsoMat: bark, pelvisMat: bark, armMatU: barkL, armMatF: barkL,
      legMatU: bark, legMatF: barkL, headMat: barkL, handMat: barkL, footMat: bark,
      limbR: { arm: 0.04, fore: 0.034, thigh: 0.064, shin: 0.047 }, handGeoR: 'grip', gripRadR: 0.02, handGeoL: 'claw',
    });
    const k = rig.k, R = rig.spec.headR * k;
    // leaf skirt: dark foliage bell + overlapping leaf planes over it
    const skirt = lathe([[-0.42, 0.26], [-0.24, 0.215], [-0.06, 0.18], [0.03, 0.165]], leafM, { sx: 1.03, sz: 0.8 });
    rig.hips.add(skirt);
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2;
      const lf = box(0.085 * k, 0.30 * k, 0.008, i % 2 ? leafM : leafL);
      put(rig.hips, lf, Math.sin(a) * 0.20 * k, -0.26 * k, Math.cos(a) * 0.155 * k, Math.cos(a) * 0.5, a, Math.sin(a) * 0.5);
    }
    // leaf hair: long layered planes sweeping back and down
    for (let i = 0; i < 11; i++) {
      const a = (i / 10 - 0.5) * 2.6;
      const lf = box(0.085 * k, 0.44 * k, 0.008, i % 2 ? leafM : leafL);
      put(rig.head, lf, Math.sin(a) * R * 0.80, R * 1.22 + Math.cos(a) * R * 0.45, -R * 0.34 - Math.abs(Math.sin(a)) * R * 0.25, 0.62 + Math.abs(a) * 0.35, 0, -a * 0.7);
    }
    put(rig.head, ball(R * 0.85, leafM, 1, 0.8, 1, 12, 10), 0, R * 1.55, -R * 0.15);
    face(rig, { eye: '#1E2A12', brow: '#2E4420', lip: '#7A9A4E' });
    // blossom clusters at the hair and shoulder
    const blos = grainMat('#E8A0BF', { roughness: 0.55 });
    for (const [x, y, z] of [[0.09, 1.95, 0.3], [-0.12, 1.8, 0.42], [0.24, 0.52, 0.05]]) {
      const parent = z > 0.4 || y > 1 ? rig.head : rig.chest;
      const px = parent === rig.head ? x * R / 0.112 : x * k, py = parent === rig.head ? y * R : y * k, pz = parent === rig.head ? z * R : z * k;
      for (let i = 0; i < 4; i++) put(parent, ball(0.016 * k + 0.008, blos, 1, 1, 1, 8, 6), px + (i % 2) * 0.03, py + ((i / 2) | 0) * 0.028, pz);
    }
    // (hands are the factory's articulated grip/claw in bark — the
    // segmented fingers read as twigs; the old cone overlays are gone)
    // blossom branch staff, near hand: bent branch, blossom cluster at the crown
    const hg = rig.handR;
    beam(hg, [0, 0.05, 0], [0.04, -0.48, 0.01], 0.021, bark);
    beam(hg, [0.04, -0.48, 0.01], [-0.03, -0.94, 0], 0.017, bark);
    for (let i = 0; i < 5; i++) put(hg, ball(0.026 + (i % 2) * 0.010, blos, 1, 1, 1, 8, 6), -0.03 + (i % 3 - 1) * 0.035, -1.0 - ((i / 3) | 0) * 0.04, (i % 2) * 0.03);
    put(hg, box(0.07, 0.16, 0.008, leafL), 0.03, -0.90, 0.02, 0.4, 0, 0.5);
    put(hg, box(0.06, 0.13, 0.008, leafM), -0.08, -0.86, -0.01, 0.3, 0, -0.6);
    // detail pass: vine wrap rings where the hand seats on the branch,
    // and two leaves sprouting along the shaft
    for (const [vx, vy, vz] of [[0.008, -0.105, 0.002], [0.014, -0.135, 0.004]]) put(hg, torus(0.0225, 0.0035, leafM, Math.PI * 2, 12, 6), vx, vy, vz, Math.PI / 2);
    put(hg, box(0.055, 0.11, 0.008, leafL), 0.065, -0.56, 0.02, 0.3, 0, 0.7);
    put(hg, box(0.05, 0.10, 0.008, leafM), 0.005, -0.72, -0.015, 0.2, 0, -0.8);
    return rig;
  },
  pose: { chest: [0.02, -0.24, 0], head: [-0.04, 0.24, 0], hipL: [-0.36, 0, 0.05], kneeL: [0.34, 0, 0], hipR: [0.26, 0, -0.05], kneeR: [0.3, 0, 0], shL: [-2.75, 0, 0.55], elL: [-0.4, 0, 0], shR: [-0.82, 0, -0.2], elR: [-0.3, 0, 0], rootY: -0.035 },
};

// ================================================================ 20 TINNY
const tinny = {
  name: 'TINNY — Tin Toy Soldier',
  build() {
    const coatM = surfMat('tin', { base: '#B03030' }, { roughness: 0.38, metalness: 0.55, clearcoat: 0.5, envMapIntensity: 1.1 });
    const trouM = surfMat('tin', { base: '#2A3A6E' }, { roughness: 0.42, metalness: 0.55, envMapIntensity: 1.0 });
    const rig = buildFighter({
      bulk: 1.0, torsoProfile: PROFILES.torsoRobe, pelvisProfile: PROFILES.pelvis,
      torsoMat: coatM, pelvisMat: trouM, armMatU: coatM, armMatF: coatM,
      legMatU: trouM, legMatF: trouM, headMat: surfMat('tin', { base: '#E8B898' }, { roughness: 0.4, metalness: 0.3 }),
      handMat: grainMat('#E8B898', { roughness: 0.5 }), footMat: grainMat('#1E1E24', { roughness: 0.4, metalness: 0.4 }),
      limbR: { arm: 0.045, fore: 0.04, thigh: 0.07, shin: 0.054 }, handGeoR: 'grip', gripRadR: 0.024,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // shako hat with brass badge
    put(rig.head, cyl(R * 0.98, R * 0.88, R * 1.05, grainMat('#1E1E24', { roughness: 0.35, clearcoat: 0.6 }), 18), 0, R * 1.85, 0);
    put(rig.head, cyl(R * 1.02, R * 1.02, 0.015, grainMat('#1E1E24', { roughness: 0.35 }), 18), 0, R * 1.36, R * 0.35);
    put(rig.head, ball(R * 0.17, M.gold(), 1, 1.25, 0.5, 10, 8), 0, R * 1.95, R * 0.88);
    face(rig, { eye: '#1E1A16', brow: '#1E1A16', blush: '#D87A6A' });
    // white cross-belt + gold buttons down the side seam
    const beltW = grainMat('#EDEAE2', { roughness: 0.6 });
    put(rig.chest, box(0.05 * k, 0.52 * k, 0.012, beltW), -0.155 * k, 0.30 * k, 0.055 * k, 0, 0.35, 0.6);
    for (let i = 0; i < 4; i++) put(rig.chest, ball(0.013 * k, M.gold(), 1, 1, 1, 8, 6), -0.168 * k, (0.14 + i * 0.11) * k, 0.028 * k);
    const wb = torus(0.195 * k, 0.02 * k, beltW); put(rig.hips, wb, 0, 0.05 * k, 0, Math.PI / 2); wb.scale.set(1.12, 0.8, 1);
    // side drum on the far hip
    const drum = new THREE.Group(); drum.position.set(0.20 * k, -0.10 * k, 0.02); drum.rotation.z = 0.12; rig.hips.add(drum);
    put(drum, cyl(0.145 * k, 0.145 * k, 0.105 * k, coatM, 20), 0, 0, 0, 0, 0, Math.PI / 2);
    put(drum, cyl(0.148 * k, 0.148 * k, 0.012, beltW, 20), 0.055 * k, 0, 0, 0, 0, Math.PI / 2);
    put(drum, cyl(0.148 * k, 0.148 * k, 0.012, beltW, 20), -0.055 * k, 0, 0, 0, 0, Math.PI / 2);
    // wind-up key on the back
    put(rig.chest, cyl(0.014 * k, 0.014 * k, 0.09 * k, M.gold(), 8), 0, 0.38 * k, -0.175 * k, Math.PI / 2);
    const wk = torus(0.042 * k, 0.011 * k, M.gold(), Math.PI * 2, 14, 8); put(rig.chest, wk, 0, 0.38 * k, -0.245 * k); wk.scale.set(1.5, 1, 1);
    // rifle with bayonet, near hand, held vertically
    const hg = rig.handR;
    put(hg, box(0.035, 0.30, 0.05, surfMat('wood', { base: '#5A3A22' }, { roughness: 0.7 })), 0, -0.05, 0);
    put(hg, cyl(0.011, 0.011, 0.62, grainMat('#2A2A30', { roughness: 0.3, metalness: 0.8 })), 0, -0.48, 0);
    const bay = blade(0.20, 0.03, 0.006, M.steel(0.2)); put(hg, bay, 0, -0.79, 0, Math.PI, 0, 0);
    // detail pass: brass barrel bands, a trigger guard under the stock,
    // a bolt handle, a brass butt plate, and a ring at the bayonet's base
    for (const by of [-0.30, -0.62]) put(hg, cyl(0.0135, 0.0135, 0.013, M.brass(), 12), 0, by, 0);
    put(hg, torus(0.020, 0.004, grainMat('#2A2A30', { roughness: 0.35, metalness: 0.8 }), Math.PI, 12, 6), 0, -0.155, 0.030, 0, 0, Math.PI);
    put(hg, ball(0.012, grainMat('#2A2A30', { roughness: 0.3, metalness: 0.8 }), 1, 1, 1, 8, 6), 0.026, -0.235, 0);
    put(hg, box(0.037, 0.028, 0.052, M.brass(0.45)), 0, 0.112, 0);
    put(hg, cyl(0.009, 0.009, 0.022, M.steel(0.3), 10), 0, -0.795, 0);
    return rig;
  },
  pose: { chest: [0.02, -0.06, 0], head: [0, 0.06, 0], hipL: [-0.30, 0, 0.03], kneeL: [0.12, 0, 0], hipR: [0.14, 0, -0.03], kneeR: [0.10, 0, 0], shL: [-0.25, 0, 0.18], elL: [-0.35, 0, 0], shR: [-0.55, 0, -0.12], elR: [-0.5, 0, 0], rootY: -0.015 },
};

// ================================================================ 21 MAGMA
const magma = {
  name: 'MAGMA — Magma Elemental',
  build() {
    const rock = surfMat('magma', { base: '#232022' }, { roughness: 0.9, emissive: '#FFFFFF', emissiveIntensity: 1.7, envMapIntensity: 0.4 });
    const rockD = surfMat('magma', { base: '#171517' }, { roughness: 0.95, emissive: '#FFFFFF', emissiveIntensity: 1.3, envMapIntensity: 0.3 });
    const rig = buildFighter({
      h: 1.9, bulk: 1.48, torsoProfile: PROFILES.torsoBarrel, pelvisProfile: PROFILES.pelvisHeavy,
      torsoMat: rock, pelvisMat: rockD, armMatU: rock, armMatF: rockD,
      legMatU: rock, legMatF: rockD, headMat: rock, handMat: rockD, footMat: rockD,
      limbR: { arm: 0.082, fore: 0.075, thigh: 0.118, shin: 0.095 }, jointMat: rockD, handGeo: 'fist', handScale: 2.75, headR: 0.128,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // molten core in the chest
    put(rig.chest, ball(0.085 * k, grainMat('#FF7A1F', { emissivePlain: '#FF6A1F', emissiveIntensity: 2.6, roughness: 1 }), 1, 1.2, 0.6, 14, 12), 0, 0.30 * k, 0.20 * k);
    // asymmetric rock masses: huge far shoulder, lesser near shoulder
    put(rig.chest, ball(0.17 * k, rockD, 1.2, 0.95, 1.1, 12, 10), 0.30 * k, 0.54 * k, -0.02);
    put(rig.chest, cone(0.06 * k, 0.20 * k, rockD, 7), 0.34 * k, 0.68 * k, -0.04, -0.2, 0, -0.4);
    put(rig.chest, ball(0.115 * k, rockD, 1.1, 0.85, 1.05, 12, 10), -0.28 * k, 0.52 * k, 0);
    // head: rock skull, emissive eye slits, basalt crown spikes
    for (const s of [1, -1]) put(rig.head, box(R * 0.34, R * 0.07, 0.012, grainMat('#FFC46B', { emissivePlain: '#FFB347', emissiveIntensity: 2.6 })), s * R * 0.36, R * 1.02, R * 0.90, 0, s * 0.4, 0);
    for (let i = 0; i < 4; i++) put(rig.head, cone(R * 0.16, R * (0.5 + (i % 2) * 0.25), rockD, 6), (i - 1.5) * R * 0.4, R * 1.95, -R * 0.15, -0.2, 0, (i - 1.5) * -0.2);
    // rock fists: the factory's articulated fist at handScale 2.75 in
    // basalt, with a knuckle spike driven through the fist's front
    for (const hd of [rig.handL, rig.handR]) {
      put(hd, cone(0.028, 0.085, rockD, 6), 0.035, -0.148, 0.022, Math.PI * 0.92);
    }
    return rig;
  },
  pose: { hips: [0.05, 0, 0], chest: [0.20, -0.08, 0], head: [-0.06, 0.08, 0], hipL: [-0.32, 0, 0.17], kneeL: [0.4, 0, 0], hipR: [0.2, 0, -0.17], kneeR: [0.36, 0, 0], shL: [-0.8, 0, 0.3], elL: [-0.7, 0, 0], shR: [-0.9, 0, -0.3], elR: [-0.75, 0, 0], rootY: -0.07 },
};

// ============================================================ 22 MAMA BONE
const mama = {
  name: 'MAMA BONE — Bone Shaman',
  build() {
    const boneM = surfMat('bone', { base: '#E6DCC4' }, { roughness: 0.55, envMapIntensity: 0.6 });
    const boneD = surfMat('bone', { base: '#CBBB98' }, { roughness: 0.65 });
    const rig = buildFighter({
      bulk: 1.0, torsoProfile: PROFILES.torsoSlim, pelvisProfile: PROFILES.pelvisSlim,
      torsoMat: boneD, pelvisMat: grainMat('#26221E', { roughness: 0.95 }), armMatU: boneD, armMatF: boneM,
      legMatU: boneD, legMatF: boneM, headMat: boneM, handMat: boneM, footMat: boneD,
      limbR: { arm: 0.042, fore: 0.037, thigh: 0.068, shin: 0.05 }, handGeoR: 'grip', gripRadR: 0.015,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // ribcage: three bone arcs wrapped around the torso
    for (let i = 0; i < 3; i++) {
      const rib = torus(0.148 * k, 0.013 * k, boneM, Math.PI * 1.55, 18, 8);
      put(rig.chest, rib, 0, (0.22 + i * 0.11) * k, 0.01, Math.PI / 2, 0, 2.2 + i * 0.15);
      rib.scale.set(1.18, 0.78, 1);
    }
    // skull mask: oversized cranium + jaw + crest + glowing spirit eyes
    put(rig.head, ball(R * 1.14, boneM, 0.95, 1.08, 1.0, 18, 14), 0, R * 1.04, R * 0.04);
    put(rig.head, box(R * 0.80, R * 0.44, R * 0.66, boneM), 0, R * 0.34, R * 0.44);
    for (let i = 0; i < 3; i++) put(rig.head, cone(R * 0.13, R * 0.42, boneM, 7), (i - 1) * R * 0.34, R * 2.06, -R * 0.12, -0.25, 0, (i - 1) * -0.25);
    for (let i = 0; i < 4; i++) put(rig.head, box(R * 0.07, R * 0.3, 0.02, boneD), (i - 1.5) * R * 0.17, R * 0.22, R * 0.74);
    for (const s of [1, -1]) {
      put(rig.head, ball(R * 0.20, grainMat('#0E0C0A', { roughness: 0.9 }), 1, 1.15, 0.5, 10, 8), s * R * 0.37, R * 1.08, R * 0.88);
      put(rig.head, ball(R * 0.085, grainMat('#57E6C9', { emissivePlain: '#57E6C9', emissiveIntensity: 2.6 }), 1, 1, 0.6, 8, 6), s * R * 0.37, R * 1.08, R * 0.97);
    }
    put(rig.head, ball(R * 0.13, grainMat('#0E0C0A', { roughness: 0.9 }), 1.2, 1.3, 0.5, 8, 6), 0, R * 0.72, R * 1.0); // nose cavity
    // feather + bone necklace
    for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 1.6; put(rig.chest, cone(0.013 * k, 0.075 * k, i % 2 ? boneM : grainMat('#57E6C9', { roughness: 0.5 }), 6), Math.sin(a) * 0.105 * k, 0.50 * k - Math.cos(a) * 0.045 * k, 0.085 * k, Math.PI + 0.25, 0, -a * 0.5); }
    // loincloth panels
    put(rig.hips, box(0.15 * k, 0.24 * k, 0.012, grainMat('#26221E', { roughness: 0.95 })), 0, -0.17 * k, 0.125 * k, 0.1);
    put(rig.hips, box(0.15 * k, 0.20 * k, 0.012, grainMat('#26221E', { roughness: 0.95 })), 0, -0.15 * k, -0.125 * k, -0.1);
    // bone staff with a small skull, near hand
    const hg = rig.handR;
    put(hg, cyl(0.013, 0.016, 1.3, boneD, 10), 0, -0.7, 0);
    put(hg, ball(0.048, boneM, 0.95, 1.05, 1, 12, 10), 0, -1.42, 0);
    put(hg, box(0.05, 0.035, 0.045, boneM), 0, -1.475, 0.005);
    for (const s of [1, -1]) put(hg, ball(0.013, grainMat('#57E6C9', { emissivePlain: '#57E6C9', emissiveIntensity: 2.2 }), 1, 1, 0.6, 8, 6), s * 0.017, -1.415, 0.042);
    // detail pass: dark cloth wrap below the fist, a bone collar ring
    // under the skull, and a hanging feather charm beside it
    for (const ry of [-0.104, -0.126]) put(hg, torus(0.0165, 0.0032, grainMat('#26221E', { roughness: 0.95 }), Math.PI * 2, 14, 6), 0, ry, 0, Math.PI / 2);
    put(hg, torus(0.024, 0.005, boneD, Math.PI * 2, 14, 6), 0, -1.345, 0, Math.PI / 2);
    beam(hg, [0.020, -1.36, 0], [0.052, -1.455, 0], 0.0035, boneD);
    put(hg, cone(0.011, 0.055, grainMat('#57E6C9', { roughness: 0.5 }), 6), 0.055, -1.475, 0, Math.PI);
    return rig;
  },
  pose: { chest: [0.12, -0.14, 0], head: [0.05, 0.14, 0], hipL: [-0.38, 0, 0.06], kneeL: [0.42, 0, 0], hipR: [0.26, 0, -0.05], kneeR: [0.3, 0, 0], shL: [-2.5, 0, 0.5], elL: [-0.55, 0, 0], shR: [-1.12, 0, -0.12], elR: [-0.25, 0, 0], rootY: -0.04 },
};

// ================================================================= 23 MIRO
const miro = {
  name: 'MIRO — Chrome Mirror Mime',
  build() {
    const chrome = surfMat('plain', { base: '#FFFFFF' }, { roughness: 0.04, metalness: 1.0, envMapIntensity: 2.3 });
    const chromeD = surfMat('plain', { base: '#14141A' }, { roughness: 0.25, metalness: 0.9, envMapIntensity: 1.2 });
    const pearl = surfMat('plain', { base: '#E9E9EE' }, { roughness: 0.38, metalness: 0.15, envMapIntensity: 0.9 }); // matte mime shirt
    const rig = buildFighter({
      bulk: 0.98, torsoProfile: PROFILES.torsoSlim, pelvisProfile: PROFILES.pelvisSlim,
      torsoMat: pearl, pelvisMat: chromeD, armMatU: chrome, armMatF: chrome,
      legMatU: chromeD, legMatF: chrome, headMat: chrome, handMat: grainMat('#F5F5F5', { roughness: 0.85 }),
      footMat: chromeD, jointMat: chromeD, handGeo: 'open',
      limbR: { arm: 0.043, fore: 0.038, thigh: 0.068, shin: 0.05 },
    });
    const R = rig.spec.headR * rig.k;
    // white face plate proud of the chrome skull + painted mime features
    put(rig.head, ball(R * 0.99, grainMat('#F5F2EA', { roughness: 0.55 }), 0.88, 1.04, 0.98, 18, 14), 0, R * 0.94, R * 0.13);
    face(rig, { eye: '#14141A', brow: '#14141A', lip: '#C0272D', eyeS: 0.9 });
    // black beret + stem
    put(rig.head, ball(R * 1.02, grainMat('#14141A', { roughness: 0.9 }), 1.05, 0.42, 1.05, 16, 10), R * 0.18, R * 1.78, -R * 0.05);
    put(rig.head, cyl(R * 0.07, R * 0.07, R * 0.22, grainMat('#14141A', { roughness: 0.9 }), 8), R * 0.18, R * 2.05, -R * 0.05);
    // red neckerchief
    put(rig.chest, torus(0.085 * rig.k, 0.020 * rig.k, grainMat('#C0272D', { roughness: 0.8 })), 0, 0.565 * rig.k, 0, Math.PI / 2 + 0.15);
    put(rig.chest, cone(0.022 * rig.k, 0.07 * rig.k, grainMat('#C0272D', { roughness: 0.8 }), 8), -0.03 * rig.k, 0.50 * rig.k, 0.075 * rig.k, Math.PI);
    return rig;
  },
  // the invisible wall: both palms pressed toward the opponent
  pose: { chest: [0.16, -0.1, 0], head: [0.05, 0.18, 0.08], hipL: [-0.48, 0, 0.05], kneeL: [0.5, 0, 0], hipR: [0.18, 0, -0.04], kneeR: [0.2, 0, 0], shL: [-1.38, 0, 0.22], elL: [-0.28, 0, 0], handL: [-0.5, 0, 0], shR: [-1.30, 0, -0.20], elR: [-0.22, 0, 0], handR: [-0.5, 0, 0], rootY: -0.05 },
};

// ================================================================ 24 LUMEN
const lumen = {
  name: 'LUMEN — Lantern-Festival Dancer',
  build() {
    const silk = surfMat('silk', { a: '#9E1B23', b: '#D98E32' }, { roughness: 0.5, sheen: 0.9, sheenColor: '#FFD9A0', side: THREE.DoubleSide });
    const silkJ = surfMat('silk', { a: '#3FA08C', b: '#7AC8B8' }, { roughness: 0.55, sheen: 0.8, sheenColor: '#D8FFF2', side: THREE.DoubleSide });
    const skin = M.skin('#D9A077');
    const rig = buildFighter({
      bulk: 0.95, torsoProfile: PROFILES.torsoFem, pelvisProfile: PROFILES.pelvisFem,
      torsoMat: silk, pelvisMat: silk, armMatU: silk, armMatF: skin,
      legMatU: silk, legMatF: skin, headMat: skin, handMat: skin,
      footMat: grainMat('#8C2432', { roughness: 0.6 }),
      limbR: { arm: 0.04, fore: 0.035, thigh: 0.064, shin: 0.048 }, handGeoR: 'grip', gripRadR: 0.0135,
    });
    const k = rig.k, R = rig.spec.headR * k;
    // layered festival skirt + jade sash
    const skirt = lathe([[-0.40, 0.26], [-0.22, 0.215], [-0.05, 0.175], [0.03, 0.165]], silk, { sx: 1.03, sz: 0.8 });
    rig.hips.add(skirt);
    const skirt2 = lathe([[-0.30, 0.225], [-0.14, 0.19], [0.0, 0.165]], silkJ, { sx: 1.05, sz: 0.82 });
    rig.hips.add(skirt2);
    const sash = torus(0.175 * k, 0.018 * k, grainMat('#E8B84B', { roughness: 0.4, metalness: 0.6 })); put(rig.hips, sash, 0, 0.07 * k, 0, Math.PI / 2); sash.scale.set(1.1, 0.8, 1);
    // short sleeve flares at the elbows + long ribbons hanging from the waist
    for (const el of [rig.elL, rig.elR]) {
      const rib = box(0.055 * k, 0.26 * k, 0.006, silkJ); put(el, rib, 0, -0.16 * k, -0.045 * k, 0.22, 0, 0.06);
      const rib2 = box(0.04 * k, 0.20 * k, 0.006, silk); put(el, rib2, 0.01, -0.13 * k, -0.06 * k, 0.34, 0, -0.05);
    }
    for (const s of [1, -1]) {
      const wr = box(0.05 * k, 0.46 * k, 0.006, s > 0 ? silkJ : silk);
      put(rig.hips, wr, s * 0.10 * k, -0.30 * k, -0.10 * k, 0.35, 0, s * 0.12);
    }
    // twin buns with glowing lantern pins
    const hairM = grainMat('#17130F', { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.25 });
    put(rig.head, ball(R * 1.0, hairM, 0.98, 1.0, 0.98, 18, 14), 0, R * 1.10, -R * 0.20);
    for (const s of [1, -1]) {
      put(rig.head, ball(R * 0.44, hairM, 1, 1, 1, 12, 10), s * R * 0.82, R * 1.72, -R * 0.1);
      put(rig.head, cyl(0.005, 0.005, R * 0.9, M.gold(), 6), s * R * 0.95, R * 1.95, -R * 0.05, 0, 0, s * -0.5);
      put(rig.head, ball(R * 0.10, grainMat('#FFD9A0', { emissivePlain: '#FFC98A', emissiveIntensity: 2.0 }), 1, 1.15, 1, 8, 6), s * R * 1.22, R * 2.28, -R * 0.05);
    }
    face(rig, { eye: '#241610', brow: '#241610', lip: '#C0272D', blush: '#E89A8A' });
    // lantern staff, near hand: crossbar with two hanging paper lanterns
    const hg = rig.handR;
    put(hg, cyl(0.012, 0.014, 1.12, surfMat('wood', { base: '#6E3A1E' }, { roughness: 0.7 })), 0, -0.52, 0);
    put(hg, cyl(0.009, 0.009, 0.42, surfMat('wood', { base: '#6E3A1E' }, { roughness: 0.7 })), 0, -1.05, 0, 0, 0, Math.PI / 2);
    const lampM = grainMat('#FFD9A0', { emissivePlain: '#FFBE78', emissiveIntensity: 1.65, roughness: 0.7 });
    for (const s of [1, -1]) {
      put(hg, cyl(0.004, 0.004, 0.07, grainMat('#8C2432', { roughness: 0.7 })), s * 0.19, -1.09, 0);
      put(hg, ball(0.052, lampM, 1, 1.2, 1, 14, 12), s * 0.19, -1.19, 0);
      put(hg, cone(0.016, 0.06, grainMat('#C0272D', { roughness: 0.7 }), 8), s * 0.19, -1.285, 0, Math.PI);
    }
    flame(hg, 0, -1.07, 0, 0.8);
    // detail pass: red cord wrap below the fist, a gold collar ring at
    // the crossbar joint, and tiny gold bells at the crossbar ends
    for (const ry of [-0.102, -0.122]) put(hg, torus(0.0145, 0.003, grainMat('#C0272D', { roughness: 0.75 }), Math.PI * 2, 12, 6), 0, ry, 0, Math.PI / 2);
    put(hg, torus(0.016, 0.004, M.gold(), Math.PI * 2, 14, 6), 0, -1.05, 0, 0, Math.PI / 2, 0);
    for (const s of [1, -1]) put(hg, ball(0.011, M.gold(), 1, 1, 1, 8, 6), s * 0.215, -1.05, 0);
    return rig;
  },
  pose: { chest: [0.03, -0.3, 0], head: [0, 0.3, 0], hipL: [-0.40, 0, 0.05], kneeL: [0.36, 0, 0], hipR: [0.30, 0, -0.05], kneeR: [0.38, 0, 0], footR: [-0.5, 0, 0], shL: [-2.85, 0, 0.6], elL: [-0.45, 0, 0], shR: [-1.28, 0, -0.25], elR: [-0.2, 0, 0], rootY: -0.04 },
};

export const RECIPES_D = [willow, tinny, magma, mama, miro, lumen];
export const RECIPES = [...RECIPES_A, ...RECIPES_B, ...RECIPES_C, ...RECIPES_D];
