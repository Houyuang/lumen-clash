# LUMEN CLASH — a two-player fighting game: 4 light-smiths, 24 moves, 3 arenas

[![Competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Houyuang/lumen-clash/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Houyuang/lumen-clash/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

A submission to [make.fun — Best Two-Player Fighting Game](https://make.fun/c/best-two-player-fighting-game-20261129-1200).

LUMEN CLASH is a two-player fighting game in which four "light-smith" duelists fight with weapons, sparks, trails and meters made entirely of their own light. The sim runs on a 2D plane with full frame data; the render layer is three.js — low-poly procedural fighters, real lighting and shadows, shader post-processing — so every hit lands as light.

## What is inside

- **4 fighters** — BRASA (kiln maul), VESK (steel), ORIN (prism), TALLOW (wax) — each with a distinct silhouette, weapon and light colour
- **24 moves with full frame data**, plus universal throw, dash, jump and two-height guard
- **3 arenas** — colonnade, furnace hall and rooftop — each a real 3D environment
- **3 AI tiers** — SPARK / FLAME / BEACON — a ladder the player climbs
- **Same-keyboard two-player** versus, AI ladder, and a live attract mode
- **Deterministic sim** — identical seeds replay byte-identical; calibrated over 1,300 matches / 3,291 rounds (tier separation 74.25% / 91.5%, median round 39.0 s, timeout rate 2.5%)
