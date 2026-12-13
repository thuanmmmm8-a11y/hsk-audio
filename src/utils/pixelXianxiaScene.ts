/**
 * Pure 2D pixel-art Xianxia waterfall scene engine (no external images,
 * restricted 22-color palette, deterministic particle & crane simulation).
 */

export const PIXEL_BASE_HEIGHT = 180;
export const TARGET_FPS = 30;
export const FRAME_INTERVAL_MS = 1000 / TARGET_FPS;

export const PIXEL_PALETTE = {
  SKY_TOP: '#141028',
  SKY_UPPER: '#1b1d3d',
  SKY_MID: '#233052',
  SKY_LOW: '#2c4966',
  MTN_FAR: '#172133',
  MTN_MID: '#223247',
  CLIFF_DARK: '#121b22',
  CLIFF_MID: '#1e2f32',
  CLIFF_LIGHT: '#2f4a48',
  MIST_DIM: '#3b6156',
  PINE_DARK: '#16382f',
  JADE_DEEP: '#2d6e5d',
  JADE_BRIGHT: '#3f8f7a',
  JADE_GLOW: '#6fd4b5',
  FOAM_WHITE: '#d9f2ea',
  GOLD_LIGHT: '#f3d98b',
  GOLD_TRIM: '#c9a24b',
  VERMILION_DARK: '#8a2121',
  VERMILION_BRIGHT: '#b83232',
  BLOSSOM_DEEP: '#e87a90',
  BLOSSOM_SOFT: '#f5b8c8',
  BARK: '#4b3528',
} as const;

export const PALETTE_COLORS: readonly string[] = Object.values(PIXEL_PALETTE);

export interface PixelDimensions {
  width: number;
  height: number;
  isPortrait: boolean;
}

export interface StarSpec {
  offsetFromCenter: number;
  y: number;
  phase: number;
  warm: boolean;
}

export interface CloudSpec {
  x: number;
  y: number;
  width: number;
  speed: number;
  variant: 0 | 1 | 2;
}

export interface PetalParticle {
  x: number;
  y: number;
  vy: number;
  vx: number;
  phase: number;
  bright: boolean;
  doublePx: boolean;
}

export interface QiParticle {
  x: number;
  y: number;
  vy: number;
  phase: number;
  gold: boolean;
  size: 1 | 2;
}

export interface CraneState {
  active: boolean;
  x: number;
  y: number;
  direction: 1 | -1;
  speed: number;
  cooldown: number;
  wingPhase: number;
}

export interface PixelSceneState {
  width: number;
  height: number;
  elapsedSec: number;
  stars: StarSpec[];
  clouds: CloudSpec[];
  petals: PetalParticle[];
  qiOrbs: QiParticle[];
  crane: CraneState;
}

/**
 * Computes low-res internal canvas dimensions maintaining a 180px height and
 * matching the viewport aspect ratio so CSS `image-rendering: pixelated` stays square.
 */
export function computePixelCanvasDimensions(
  viewportWidth: number,
  viewportHeight: number,
): PixelDimensions {
  const safeW = Math.max(1, viewportWidth || 1);
  const safeH = Math.max(1, viewportHeight || 1);
  const aspect = safeW / safeH;
  const height = PIXEL_BASE_HEIGHT;
  const width = Math.max(78, Math.min(440, Math.round(height * aspect)));
  return {
    width,
    height,
    isPortrait: safeW < safeH,
  };
}

/**
 * Determines whether the animation loop should schedule/draw another frame.
 */
export function shouldAnimateScene(options: {
  hidden: boolean;
  reducedMotion: boolean;
}): boolean {
  return !options.hidden && !options.reducedMotion;
}

function seededUnit(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createPixelSceneState(width: number, height: number): PixelSceneState {
  const stars: StarSpec[] = [];
  for (let i = 0; i < 34; i += 1) {
    stars.push({
      offsetFromCenter: Math.round((seededUnit(i + 1) - 0.5) * 380),
      y: Math.round(4 + seededUnit(i + 41) * 70),
      phase: seededUnit(i + 91) * Math.PI * 2,
      warm: seededUnit(i + 131) > 0.68,
    });
  }

  const clouds: CloudSpec[] = [
    { x: 18, y: 18, width: 34, speed: 2.2, variant: 0 },
    { x: Math.max(85, Math.round(width * 0.45)), y: 34, width: 42, speed: 1.5, variant: 1 },
    { x: Math.max(140, Math.round(width * 0.8)), y: 14, width: 28, speed: 2.7, variant: 2 },
    { x: Math.max(52, Math.round(width * 0.25)), y: 54, width: 32, speed: 1.2, variant: 1 },
  ];

  const petals: PetalParticle[] = [];
  const petalCount = Math.max(12, Math.min(24, Math.round(width / 13)));
  for (let i = 0; i < petalCount; i += 1) {
    petals.push({
      x: seededUnit(i + 201) * width,
      y: seededUnit(i + 251) * (height - 25),
      vy: 7.5 + seededUnit(i + 301) * 6.5,
      vx: -(2.5 + seededUnit(i + 351) * 4.5),
      phase: seededUnit(i + 401) * Math.PI * 2,
      bright: seededUnit(i + 451) > 0.42,
      doublePx: seededUnit(i + 501) > 0.72,
    });
  }

  const qiOrbs: QiParticle[] = [];
  const qiCount = Math.max(16, Math.min(28, Math.round(width / 11)));
  const cx = width / 2;
  for (let i = 0; i < qiCount; i += 1) {
    const spread = Math.min(width * 0.85, 190);
    qiOrbs.push({
      x: cx + (seededUnit(i + 601) - 0.5) * spread,
      y: 78 + seededUnit(i + 651) * 94,
      vy: -(7 + seededUnit(i + 701) * 8),
      phase: seededUnit(i + 751) * Math.PI * 2,
      gold: seededUnit(i + 801) > 0.46,
      size: seededUnit(i + 851) > 0.78 ? 2 : 1,
    });
  }

  return {
    width,
    height,
    elapsedSec: 0,
    stars,
    clouds,
    petals,
    qiOrbs,
    crane: {
      active: false,
      x: -14,
      y: 34,
      direction: 1,
      speed: 22,
      // First crane glides across cleanly ~1.6s after load so visitors see it early
      cooldown: 1.6,
      wingPhase: 0,
    },
  };
}

export function resizePixelSceneState(
  prev: PixelSceneState,
  width: number,
  height: number,
): PixelSceneState {
  if (prev.width === width && prev.height === height) return prev;
  const fresh = createPixelSceneState(width, height);
  fresh.elapsedSec = prev.elapsedSec;
  return fresh;
}

/**
 * Advances simulation state by `dtSec` (clamped to avoid huge leaps after tab wake).
 */
export function stepPixelSceneState(state: PixelSceneState, rawDtSec: number): void {
  const dt = Math.max(0, Math.min(rawDtSec, 0.1));
  state.elapsedSec += dt;

  const { width } = state;
  const cx = width / 2;

  for (const cloud of state.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > width + 40) {
      cloud.x = -cloud.width - 12;
    }
  }

  for (const petal of state.petals) {
    petal.y += petal.vy * dt;
    petal.x += (petal.vx + Math.sin(state.elapsedSec * 2.1 + petal.phase) * 3.5) * dt;
    if (petal.y > 168) {
      petal.y = 40 + seededUnit(petal.phase * 100 + state.elapsedSec) * 45;
      petal.x = cx + (seededUnit(petal.phase * 57 + state.elapsedSec) - 0.35) * Math.min(width, 220);
    }
    if (petal.x < -4) petal.x = width + 2;
    if (petal.x > width + 4) petal.x = -2;
  }

  for (const orb of state.qiOrbs) {
    orb.y += orb.vy * dt;
    orb.x += Math.sin(state.elapsedSec * 1.9 + orb.phase) * 2.4 * dt;
    if (orb.y < 36) {
      orb.y = 138 + seededUnit(orb.phase * 77 + state.elapsedSec) * 34;
      orb.x = cx + (seededUnit(orb.phase * 39 + state.elapsedSec) - 0.5) * Math.min(width * 0.85, 175);
    }
  }

  const crane = state.crane;
  if (crane.active) {
    crane.x += crane.direction * crane.speed * dt;
    crane.wingPhase += dt * 7.5;
    if (
      (crane.direction === 1 && crane.x > width + 18) ||
      (crane.direction === -1 && crane.x < -18)
    ) {
      crane.active = false;
      crane.cooldown = 9.5 + seededUnit(state.elapsedSec * 3.1) * 5.5;
    }
  } else {
    crane.cooldown -= dt;
    if (crane.cooldown <= 0) {
      const goRight = seededUnit(state.elapsedSec * 7.3 + 11) > 0.35;
      crane.active = true;
      crane.direction = goRight ? 1 : -1;
      crane.x = goRight ? -12 : width + 12;
      crane.y = Math.round(28 + seededUnit(state.elapsedSec * 5.9 + 3) * 22);
      crane.speed = 19 + seededUnit(state.elapsedSec * 2.7 + 19) * 7;
      crane.wingPhase = 0;
    }
  }
}

// =============================================================================
// Pixel-Art Drawing Primitives (strictly integer coords & palette colors only)
// =============================================================================

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawSkyAndMoon(ctx: CanvasRenderingContext2D, state: PixelSceneState): void {
  const { width: w, elapsedSec, stars } = state;
  const cx = Math.floor(w / 2);

  // Stepped gradient sky bands with 2x2 Bayer pixel dithering transitions
  px(ctx, 0, 0, w, 138, PIXEL_PALETTE.SKY_LOW);
  px(ctx, 0, 0, w, 102, PIXEL_PALETTE.SKY_MID);
  px(ctx, 0, 0, w, 60, PIXEL_PALETTE.SKY_UPPER);
  px(ctx, 0, 0, w, 24, PIXEL_PALETTE.SKY_TOP);

  // Dither band 1: SKY_TOP -> SKY_UPPER (y = 20..27)
  ctx.fillStyle = PIXEL_PALETTE.SKY_UPPER;
  for (let y = 20; y < 25; y += 1) {
    for (let x = y % 2; x < w; x += 2) ctx.fillRect(x, y, 1, 1);
  }
  // Dither band 2: SKY_UPPER -> SKY_MID (y = 56..63)
  ctx.fillStyle = PIXEL_PALETTE.SKY_MID;
  for (let y = 56; y < 61; y += 1) {
    for (let x = y % 2; x < w; x += 2) ctx.fillRect(x, y, 1, 1);
  }
  // Dither band 3: SKY_MID -> SKY_LOW (y = 98..105)
  ctx.fillStyle = PIXEL_PALETTE.SKY_LOW;
  for (let y = 98; y < 103; y += 1) {
    for (let x = y % 2; x < w; x += 2) ctx.fillRect(x, y, 1, 1);
  }

  // Moon position stays inside frame on portrait mobile and peeks in open sky on wide desktop
  const moonX = w >= 240 ? cx + Math.round(w * 0.38) : cx + (w < 130 ? 19 : 34);
  const moonY = w >= 240 ? 28 : 25;
  const moonR = w < 120 ? 10 : 12;

  // Twinkling stars (skip inside moon halo)
  for (const s of stars) {
    const sx = cx + s.offsetFromCenter;
    if (sx < 1 || sx >= w - 1) continue;
    const dx = sx - moonX;
    const dy = s.y - moonY;
    if (dx * dx + dy * dy < (moonR + 6) * (moonR + 6)) continue;

    const pulse = Math.sin(elapsedSec * 2.4 + s.phase);
    const color = s.warm ? PIXEL_PALETTE.GOLD_LIGHT : PIXEL_PALETTE.FOAM_WHITE;
    if (pulse > 0.72) {
      px(ctx, sx, s.y, 1, 1, color);
      px(ctx, sx - 1, s.y, 1, 1, PIXEL_PALETTE.JADE_GLOW);
      px(ctx, sx + 1, s.y, 1, 1, PIXEL_PALETTE.JADE_GLOW);
      px(ctx, sx, s.y - 1, 1, 1, PIXEL_PALETTE.JADE_GLOW);
      px(ctx, sx, s.y + 1, 1, 1, PIXEL_PALETTE.JADE_GLOW);
    } else if (pulse > -0.2) {
      px(ctx, sx, s.y, 1, 1, color);
    }
  }

  // Moon pixel dither halo + rim + disc
  for (let dy = -moonR - 4; dy <= moonR + 4; dy += 1) {
    for (let dx = -moonR - 4; dx <= moonR + 4; dx += 1) {
      const distSq = dx * dx + dy * dy;
      const mx = moonX + dx;
      const my = moonY + dy;
      if (mx < 0 || mx >= w || my < 0 || my >= 138) continue;

      if (distSq <= (moonR - 1) * (moonR - 1)) {
        // Subtle moon craters
        const crater =
          (dx === -3 && dy === -2) ||
          (dx === -2 && dy === -2) ||
          (dx === 4 && dy === 2) ||
          (dx === 3 && dy === 3) ||
          (dx === -4 && dy === 4);
        px(ctx, mx, my, 1, 1, crater ? PIXEL_PALETTE.GOLD_LIGHT : PIXEL_PALETTE.FOAM_WHITE);
      } else if (distSq <= moonR * moonR) {
        px(ctx, mx, my, 1, 1, PIXEL_PALETTE.GOLD_LIGHT);
      } else if (distSq <= (moonR + 3) * (moonR + 3) && (Math.abs(mx + my) % 2 === 0)) {
        px(ctx, mx, my, 1, 1, PIXEL_PALETTE.GOLD_TRIM);
      }
    }
  }
}

function drawClouds(ctx: CanvasRenderingContext2D, state: PixelSceneState): void {
  for (const c of state.clouds) {
    const x = Math.round(c.x);
    const y = Math.round(c.y);
    const cw = c.width;
    // Flat-bottom stepped xianxia pixel cloud
    px(ctx, x + 4, y + 4, cw - 8, 3, PIXEL_PALETTE.MTN_MID);
    px(ctx, x, y + 6, cw, 2, PIXEL_PALETTE.MTN_MID);
    px(ctx, x + Math.floor(cw * 0.2), y + 2, Math.floor(cw * 0.45), 3, PIXEL_PALETTE.MIST_DIM);
    px(ctx, x + Math.floor(cw * 0.28), y + 1, Math.floor(cw * 0.26), 1, PIXEL_PALETTE.JADE_BRIGHT);
    // Trailing horizontal mist tail
    px(ctx, x - 5, y + 7, 7, 1, PIXEL_PALETTE.MIST_DIM);
    px(ctx, x + cw - 2, y + 7, 6, 1, PIXEL_PALETTE.MIST_DIM);
  }
}

function drawDistantMountains(ctx: CanvasRenderingContext2D, width: number): void {
  const cx = Math.floor(width / 2);

  // Far mountain ridge silhouette
  for (let x = 0; x < width; x += 1) {
    const rel = x - cx;
    const ridge1 =
      98 -
      Math.round(
        Math.sin(rel * 0.045 + 0.6) * 14 +
          Math.cos(rel * 0.11 - 0.3) * 7 +
          Math.max(0, 12 - Math.abs(rel) * 0.12),
      );
    if (ridge1 < 138) {
      px(ctx, x, ridge1, 1, 138 - ridge1, PIXEL_PALETTE.MTN_FAR);
    }

    const ridge2 =
      112 -
      Math.round(
        Math.cos(rel * 0.055 + 1.2) * 12 + Math.sin(rel * 0.14) * 5,
      );
    if (ridge2 < 138) {
      px(ctx, x, ridge2, 1, 138 - ridge2, PIXEL_PALETTE.MTN_MID);
    }
  }

  // Soft dithered valley mist band along mountain bases
  for (let y = 122; y < 138; y += 1) {
    for (let x = y % 2; x < width; x += 2) {
      if (y > 128 || (x + y) % 4 === 0) {
        px(ctx, x, y, 1, 1, PIXEL_PALETTE.MIST_DIM);
      }
    }
  }
}

function drawCurvedPagoda(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  baseY: number,
  tiers: 1 | 2,
  swingOffset: number,
): void {
  // Tier 1 walls & warm window
  px(ctx, centerX - 5, baseY - 6, 10, 6, PIXEL_PALETTE.VERMILION_DARK);
  px(ctx, centerX - 4, baseY - 6, 1, 6, PIXEL_PALETTE.VERMILION_BRIGHT);
  px(ctx, centerX + 3, baseY - 6, 1, 6, PIXEL_PALETTE.VERMILION_BRIGHT);
  px(ctx, centerX - 1, baseY - 4, 2, 3, PIXEL_PALETTE.GOLD_LIGHT);

  // Curved upturned roof tier 1
  px(ctx, centerX - 7, baseY - 7, 14, 1, PIXEL_PALETTE.GOLD_TRIM);
  px(ctx, centerX - 8, baseY - 8, 2, 1, PIXEL_PALETTE.GOLD_LIGHT);
  px(ctx, centerX + 6, baseY - 8, 2, 1, PIXEL_PALETTE.GOLD_LIGHT);
  px(ctx, centerX - 6, baseY - 8, 12, 1, PIXEL_PALETTE.MTN_FAR);
  px(ctx, centerX - 4, baseY - 9, 8, 1, PIXEL_PALETTE.CLIFF_MID);

  if (tiers === 2) {
    // Tier 2 smaller chamber
    px(ctx, centerX - 3, baseY - 13, 6, 4, PIXEL_PALETTE.VERMILION_DARK);
    px(ctx, centerX - 1, baseY - 12, 2, 2, PIXEL_PALETTE.GOLD_LIGHT);
    // Curved upturned roof tier 2
    px(ctx, centerX - 5, baseY - 14, 10, 1, PIXEL_PALETTE.GOLD_TRIM);
    px(ctx, centerX - 6, baseY - 15, 2, 1, PIXEL_PALETTE.GOLD_LIGHT);
    px(ctx, centerX + 4, baseY - 15, 2, 1, PIXEL_PALETTE.GOLD_LIGHT);
    px(ctx, centerX - 4, baseY - 15, 8, 1, PIXEL_PALETTE.MTN_FAR);
    px(ctx, centerX - 2, baseY - 16, 4, 1, PIXEL_PALETTE.CLIFF_LIGHT);
    // Spire finial
    px(ctx, centerX, baseY - 19, 1, 3, PIXEL_PALETTE.GOLD_LIGHT);
  } else {
    px(ctx, centerX - 2, baseY - 10, 4, 1, PIXEL_PALETTE.CLIFF_LIGHT);
    px(ctx, centerX, baseY - 12, 1, 2, PIXEL_PALETTE.GOLD_LIGHT);
  }

  // Hanging red lantern on right eave
  const lx = centerX + 6 + swingOffset;
  const ly = baseY - 6;
  px(ctx, lx, ly, 1, 1, PIXEL_PALETTE.GOLD_TRIM);
  px(ctx, lx - 1, ly + 1, 3, 2, PIXEL_PALETTE.VERMILION_BRIGHT);
  px(ctx, lx, ly + 1, 1, 1, PIXEL_PALETTE.GOLD_LIGHT);
}

function drawFloatingIslands(ctx: CanvasRenderingContext2D, state: PixelSceneState): void {
  const { width: w, elapsedSec } = state;
  const cx = Math.floor(w / 2);
  const swing = Math.round(Math.sin(elapsedSec * 2.0)) as -1 | 0 | 1;
  const bobA = Math.round(Math.sin(elapsedSec * 1.1));
  const bobB = Math.round(Math.sin(elapsedSec * 0.9 + 1.8));

  // Island A (upper-left near center, always visible on portrait mobile too)
  const ax = cx - (w < 130 ? 22 : 42);
  const ay = 50 + bobA;
  px(ctx, ax - 11, ay, 22, 3, PIXEL_PALETTE.PINE_DARK);
  px(ctx, ax - 9, ay + 1, 18, 2, PIXEL_PALETTE.JADE_DEEP);
  px(ctx, ax - 10, ay + 3, 20, 4, PIXEL_PALETTE.CLIFF_MID);
  px(ctx, ax - 7, ay + 7, 14, 4, PIXEL_PALETTE.CLIFF_DARK);
  px(ctx, ax - 4, ay + 11, 8, 4, PIXEL_PALETTE.CLIFF_DARK);
  px(ctx, ax - 1, ay + 15, 3, 4, PIXEL_PALETTE.CLIFF_DARK);
  px(ctx, ax - 9, ay + 3, 5, 3, PIXEL_PALETTE.CLIFF_LIGHT);
  // Floating rock crumbs
  px(ctx, ax - 6, ay + 16, 2, 2, PIXEL_PALETTE.CLIFF_MID);
  px(ctx, ax + 5, ay + 13, 2, 2, PIXEL_PALETTE.CLIFF_DARK);
  // Hanging vine
  px(ctx, ax + 7, ay + 7, 1, 6, PIXEL_PALETTE.PINE_DARK);
  drawCurvedPagoda(ctx, ax, ay, 1, swing === 0 ? 0 : 0);

  // Island B (panoramic right — 2-tier pagoda floating isle)
  if (w >= 165) {
    const bx = cx + Math.min(92, Math.floor(w * 0.31));
    const by = 45 + bobB;
    px(ctx, bx - 14, by, 28, 3, PIXEL_PALETTE.PINE_DARK);
    px(ctx, bx - 11, by + 1, 22, 2, PIXEL_PALETTE.JADE_DEEP);
    px(ctx, bx - 13, by + 3, 26, 4, PIXEL_PALETTE.CLIFF_MID);
    px(ctx, bx - 10, by + 7, 20, 5, PIXEL_PALETTE.CLIFF_DARK);
    px(ctx, bx - 6, by + 12, 12, 4, PIXEL_PALETTE.CLIFF_DARK);
    px(ctx, bx - 2, by + 16, 4, 5, PIXEL_PALETTE.CLIFF_DARK);
    px(ctx, bx - 11, by + 3, 7, 3, PIXEL_PALETTE.CLIFF_LIGHT);
    px(ctx, bx + 8, by + 14, 2, 2, PIXEL_PALETTE.CLIFF_MID);
    // Mini pine on right edge of island B
    px(ctx, bx + 10, by - 4, 1, 4, PIXEL_PALETTE.BARK);
    px(ctx, bx + 8, by - 6, 5, 2, PIXEL_PALETTE.PINE_DARK);
    px(ctx, bx + 9, by - 7, 3, 1, PIXEL_PALETTE.JADE_DEEP);
    drawCurvedPagoda(ctx, bx - 2, by, 2, swing);
  }

  // Island C (far left silhouette floating isle)
  if (w >= 210) {
    const fx = cx - Math.min(104, Math.floor(w * 0.35));
    const fy = 66 + bobB;
    px(ctx, fx - 9, fy, 18, 2, PIXEL_PALETTE.PINE_DARK);
    px(ctx, fx - 8, fy + 2, 16, 4, PIXEL_PALETTE.CLIFF_MID);
    px(ctx, fx - 5, fy + 6, 10, 4, PIXEL_PALETTE.CLIFF_DARK);
    px(ctx, fx - 2, fy + 10, 4, 4, PIXEL_PALETTE.CLIFF_DARK);
    drawCurvedPagoda(ctx, fx, fy, 1, 0);
  }
}

function drawCentralCliffAndWaterfall(ctx: CanvasRenderingContext2D, state: PixelSceneState): void {
  const { width: w, elapsedSec } = state;
  const cx = Math.floor(w / 2);

  // Main central craggy mountain cliff (y = 58..138)
  for (let y = 58; y < 138; y += 1) {
    const t = (y - 58) / 80;
    const halfW = Math.round(14 + t * 22 + Math.sin(y * 0.28) * 2);
    px(ctx, cx - halfW, y, halfW * 2, 1, PIXEL_PALETTE.CLIFF_DARK);

    // Rock ledges catching moonlight on left/right cliff faces
    const innerL = cx - halfW + 2;
    const innerR = cx + halfW - 6;
    if (y % 4 !== 0) {
      px(ctx, innerL, y, Math.max(3, Math.floor(halfW * 0.32)), 1, PIXEL_PALETTE.CLIFF_MID);
      px(ctx, innerR, y, Math.max(2, Math.floor(halfW * 0.22)), 1, PIXEL_PALETTE.CLIFF_MID);
    }
    if (y % 7 === 0 || y % 7 === 1) {
      px(ctx, innerL + 1, y, 4, 1, PIXEL_PALETTE.CLIFF_LIGHT);
      px(ctx, cx + 9 + Math.round(t * 6), y, 3, 1, PIXEL_PALETTE.CLIFF_LIGHT);
    }
  }

  // Summit rocky peaks framing the waterfall notch
  px(ctx, cx - 16, 54, 9, 6, PIXEL_PALETTE.CLIFF_MID);
  px(ctx, cx - 14, 51, 5, 3, PIXEL_PALETTE.CLIFF_LIGHT);
  px(ctx, cx + 7, 55, 10, 6, PIXEL_PALETTE.CLIFF_MID);
  px(ctx, cx + 9, 52, 6, 3, PIXEL_PALETTE.CLIFF_LIGHT);

  // Mossy grass patches on cliff ledges
  px(ctx, cx - 17, 58, 7, 2, PIXEL_PALETTE.PINE_DARK);
  px(ctx, cx + 10, 59, 8, 2, PIXEL_PALETTE.PINE_DARK);
  px(ctx, cx - 26, 94, 8, 2, PIXEL_PALETTE.JADE_DEEP);
  px(ctx, cx + 18, 104, 9, 2, PIXEL_PALETTE.JADE_DEEP);

  // Waterfall plunge stream (y = 63..138)
  const scroll = Math.floor(elapsedSec * 28);
  const wfTop = 63;
  const wfBottom = 138;
  for (let y = wfTop; y < wfBottom; y += 1) {
    const progress = (y - wfTop) / (wfBottom - wfTop);
    const halfStream = progress < 0.2 ? 5 : progress < 0.7 ? 6 : 7;

    // Base water column
    px(ctx, cx - halfStream, y, halfStream * 2 + 1, 1, PIXEL_PALETTE.JADE_BRIGHT);

    // Animated vertical water ribbons (palette/frame cycling)
    for (let dx = -halfStream; dx <= halfStream; dx += 1) {
      const laneSpeed = Math.abs(dx) % 2 === 0 ? scroll : scroll + Math.floor(elapsedSec * 12);
      const pattern = (y + laneSpeed + Math.abs(dx) * 5) % 9;
      if (Math.abs(dx) === halfStream) {
        if (pattern < 5) px(ctx, cx + dx, y, 1, 1, PIXEL_PALETTE.JADE_DEEP);
      } else if (pattern === 0 || pattern === 1 || (Math.abs(dx) <= 1 && pattern < 4)) {
        px(ctx, cx + dx, y, 1, 1, PIXEL_PALETTE.FOAM_WHITE);
      } else if (pattern < 6) {
        px(ctx, cx + dx, y, 1, 1, PIXEL_PALETTE.JADE_GLOW);
      }
    }
  }

  // Waterfall crest foam at top notch
  const crestPulse = Math.floor(elapsedSec * 8) % 2;
  px(ctx, cx - 5 + crestPulse, 62, 10, 2, PIXEL_PALETTE.FOAM_WHITE);

  // Plunge splash droplets jumping up at waterfall foot
  for (let i = 0; i < 8; i += 1) {
    const phase = elapsedSec * 6.5 + i * 1.1;
    const bounce = Math.round(Math.abs(Math.sin(phase)) * 5);
    const dx = Math.round((i - 3.5) * 2.4 + Math.cos(phase * 0.7));
    px(
      ctx,
      cx + dx,
      137 - bounce,
      1,
      1,
      i % 2 === 0 ? PIXEL_PALETTE.FOAM_WHITE : PIXEL_PALETTE.JADE_GLOW,
    );
  }
}

function drawLakeAndLotuses(ctx: CanvasRenderingContext2D, state: PixelSceneState): void {
  const { width: w, height: h, elapsedSec } = state;
  const cx = Math.floor(w / 2);

  // Lake water base bands (y = 138..179)
  px(ctx, 0, 138, w, h - 138, PIXEL_PALETTE.CLIFF_DARK);
  px(ctx, 0, 141, w, h - 141, PIXEL_PALETTE.PINE_DARK);
  px(ctx, 0, 150, w, h - 150, PIXEL_PALETTE.JADE_DEEP);
  px(ctx, 0, 166, w, h - 166, PIXEL_PALETTE.PINE_DARK);

  // Distant shoreline bank edges left & right
  px(ctx, 0, 136, Math.max(0, cx - 16), 3, PIXEL_PALETTE.CLIFF_DARK);
  px(ctx, cx + 17, 136, Math.max(0, w - (cx + 17)), 3, PIXEL_PALETTE.CLIFF_DARK);

  // Shimmering waterfall & moon reflections in the lake
  const shimmerTick = Math.floor(elapsedSec * 6);
  for (let y = 142; y < 178; y += 2) {
    const wave = Math.round(Math.sin(elapsedSec * 2.2 + y * 0.45) * 2);
    const rw = Math.max(4, 14 - Math.floor((y - 142) / 3));
    px(
      ctx,
      cx - Math.floor(rw / 2) + wave,
      y,
      rw,
      1,
      (y + shimmerTick) % 4 === 0 ? PIXEL_PALETTE.FOAM_WHITE : PIXEL_PALETTE.JADE_GLOW,
    );
  }

  // Moon reflection streak on lake
  const moonRefX = w >= 240 ? cx + Math.round(w * 0.38) : cx + (w < 130 ? 19 : 34);
  for (let y = 144; y < 174; y += 3) {
    const jitter = Math.round(Math.cos(elapsedSec * 2.6 + y) * 2);
    const len = 5 - Math.floor((y - 144) / 10);
    if (len > 0) {
      px(ctx, moonRefX - Math.floor(len / 2) + jitter, y, len, 1, PIXEL_PALETTE.GOLD_LIGHT);
    }
  }

  // Ambient lake horizontal ripples
  for (let i = 0; i < 14; i += 1) {
    const rx = Math.round(((i * 37 + shimmerTick * (i % 2 === 0 ? 1 : -1)) % w + w) % w);
    const ry = 145 + (i * 7) % 30;
    px(ctx, rx, ry, 4 + (i % 3), 1, PIXEL_PALETTE.JADE_BRIGHT);
  }

  // Rocky foreground bank corners at left & right of pool
  px(ctx, cx - 38, 138, 18, 6, PIXEL_PALETTE.CLIFF_MID);
  px(ctx, cx - 36, 136, 12, 3, PIXEL_PALETTE.CLIFF_LIGHT);
  px(ctx, cx + 21, 138, 19, 6, PIXEL_PALETTE.CLIFF_MID);
  px(ctx, cx + 23, 136, 12, 3, PIXEL_PALETTE.CLIFF_LIGHT);

  // Swirling animated mist at waterfall base (y = 131..143)
  const mistDrift = Math.round(Math.sin(elapsedSec * 1.1) * 3);
  const mistClusters = [
    { x: cx - 18 + mistDrift, y: 135, r: 6, color: PIXEL_PALETTE.MIST_DIM },
    { x: cx + 14 - mistDrift, y: 136, r: 6, color: PIXEL_PALETTE.MIST_DIM },
    { x: cx - 8 - mistDrift, y: 137, r: 5, color: PIXEL_PALETTE.JADE_GLOW },
    { x: cx + 7 + mistDrift, y: 137, r: 5, color: PIXEL_PALETTE.JADE_GLOW },
    { x: cx + mistDrift, y: 139, r: 4, color: PIXEL_PALETTE.FOAM_WHITE },
  ];
  for (const m of mistClusters) {
    for (let dy = -m.r; dy <= m.r; dy += 1) {
      for (let dx = -m.r * 2; dx <= m.r * 2; dx += 1) {
        const norm = (dx * dx) / (m.r * m.r * 4) + (dy * dy) / (m.r * m.r);
        if (norm <= 1 && (Math.abs(dx + dy + shimmerTick) % 2 === 0 || norm < 0.45)) {
          px(ctx, m.x + dx, m.y + dy, 1, 1, m.color);
        }
      }
    }
  }

  // Lotus leaves & blossoms floating on the lake
  const lotuses = [
    { x: cx - 22, y: 155, bloom: true },
    { x: cx + 19, y: 161, bloom: true },
    { x: cx - 7, y: 170, bloom: false },
    { x: cx + 31, y: 151, bloom: true },
    { x: cx - 54, y: 154, bloom: true },
    { x: cx + 56, y: 159, bloom: true },
    { x: cx - 84, y: 166, bloom: false },
    { x: cx + 88, y: 168, bloom: true },
  ];
  for (const lotus of lotuses) {
    if (lotus.x < 4 || lotus.x > w - 4) continue;
    // Pad
    px(ctx, lotus.x - 4, lotus.y, 9, 2, PIXEL_PALETTE.PINE_DARK);
    px(ctx, lotus.x - 3, lotus.y, 7, 1, PIXEL_PALETTE.JADE_BRIGHT);
    if (lotus.bloom) {
      px(ctx, lotus.x - 2, lotus.y - 1, 5, 1, PIXEL_PALETTE.BLOSSOM_DEEP);
      px(ctx, lotus.x - 1, lotus.y - 2, 3, 1, PIXEL_PALETTE.BLOSSOM_SOFT);
      px(ctx, lotus.x, lotus.y - 2, 1, 1, PIXEL_PALETTE.GOLD_LIGHT);
    }
  }
}

function drawPineTree(ctx: CanvasRenderingContext2D, rootX: number, rootY: number, flip: 1 | -1): void {
  // Twisted trunk
  for (let i = 0; i < 16; i += 1) {
    const tx = rootX + flip * Math.round(Math.sin(i * 0.25) * 3 + i * 0.25);
    px(ctx, tx, rootY - i, 2, 1, PIXEL_PALETTE.BARK);
  }
  // Reaching branch
  px(ctx, rootX + flip * 3, rootY - 12, flip * 9, 1, PIXEL_PALETTE.BARK);
  // Layered flat needle pads
  const pads = [
    { dx: flip * 10, dy: -13, w: 12 },
    { dx: flip * 3, dy: -17, w: 14 },
    { dx: flip * -2, dy: -11, w: 10 },
  ];
  for (const pad of pads) {
    const px0 = rootX + pad.dx - Math.floor(pad.w / 2);
    const py0 = rootY + pad.dy;
    px(ctx, px0, py0, pad.w, 3, PIXEL_PALETTE.PINE_DARK);
    px(ctx, px0 + 1, py0 - 1, pad.w - 2, 2, PIXEL_PALETTE.JADE_DEEP);
    px(ctx, px0 + 3, py0 - 1, Math.max(2, pad.w - 6), 1, PIXEL_PALETTE.JADE_BRIGHT);
  }
}

function drawPeachBlossomTree(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  flip: 1 | -1,
): void {
  // Gnarled trunk & branches
  for (let i = 0; i < 15; i += 1) {
    const tx = rootX + flip * Math.round(i * 0.35);
    px(ctx, tx, rootY - i, 2, 1, PIXEL_PALETTE.BARK);
  }
  px(ctx, rootX + flip * 4, rootY - 11, flip * 8, 1, PIXEL_PALETTE.BARK);

  // Pink blossom clusters
  const clusters = [
    { dx: flip * 5, dy: -16, r: 5 },
    { dx: flip * 12, dy: -13, r: 4 },
    { dx: flip * 1, dy: -12, r: 4 },
  ];
  for (const c of clusters) {
    const cx0 = rootX + c.dx;
    const cy0 = rootY + c.dy;
    px(ctx, cx0 - c.r, cy0 - 2, c.r * 2 + 1, 5, PIXEL_PALETTE.BLOSSOM_DEEP);
    px(ctx, cx0 - c.r + 1, cy0 - 3, c.r * 2 - 1, 4, PIXEL_PALETTE.BLOSSOM_SOFT);
    px(ctx, cx0 - 1, cy0 - 1, 2, 1, PIXEL_PALETTE.FOAM_WHITE);
  }
}

function drawLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  swing: number,
  waterY: number,
): void {
  const lx = x + swing;
  // Cord + cap
  px(ctx, x, y - 3, 1, 3, PIXEL_PALETTE.BARK);
  px(ctx, lx - 1, y, 3, 1, PIXEL_PALETTE.GOLD_TRIM);
  // Glowing red body
  px(ctx, lx - 2, y + 1, 5, 4, PIXEL_PALETTE.VERMILION_DARK);
  px(ctx, lx - 1, y + 1, 3, 4, PIXEL_PALETTE.VERMILION_BRIGHT);
  px(ctx, lx, y + 2, 1, 2, PIXEL_PALETTE.GOLD_LIGHT);
  // Bottom cap & tassel
  px(ctx, lx - 1, y + 5, 3, 1, PIXEL_PALETTE.GOLD_TRIM);
  px(ctx, lx, y + 6, 1, 2, PIXEL_PALETTE.VERMILION_BRIGHT);

  // Warm water reflection directly below
  for (let ry = waterY; ry < waterY + 14; ry += 3) {
    px(
      ctx,
      lx - 1 + ((ry + swing) % 2),
      ry,
      2,
      1,
      ry % 2 === 0 ? PIXEL_PALETTE.VERMILION_BRIGHT : PIXEL_PALETTE.GOLD_TRIM,
    );
  }
}

function drawForegroundFloraAndLanterns(
  ctx: CanvasRenderingContext2D,
  state: PixelSceneState,
): void {
  const { width: w, elapsedSec } = state;
  const cx = Math.floor(w / 2);
  const swing = Math.round(Math.sin(elapsedSec * 2.1)) as -1 | 0 | 1;

  // Inner cliffside pine (left) and peach blossom tree (right) — visible on mobile too
  drawPineTree(ctx, cx - 28, 137, 1);
  drawPeachBlossomTree(ctx, cx + 29, 137, -1);

  // Red lanterns hanging from pine branch & peach lantern post
  drawLantern(ctx, cx - 19, 127, swing, 145);
  px(ctx, cx + 22, 123, 1, 14, PIXEL_PALETTE.BARK);
  px(ctx, cx + 19, 123, 4, 1, PIXEL_PALETTE.BARK);
  drawLantern(ctx, cx + 19, 126, swing, 147);

  // Outer panoramic trees & lanterns on tablet / desktop
  if (w >= 175) {
    drawPeachBlossomTree(ctx, cx - 72, 137, 1);
    drawPineTree(ctx, cx + 76, 137, -1);
    drawLantern(ctx, cx - 60, 128, -swing, 149);
  }
  if (w >= 250) {
    drawPineTree(ctx, cx - 114, 138, 1);
    drawPeachBlossomTree(ctx, cx + 114, 138, -1);
    drawLantern(ctx, cx + 102, 128, swing, 148);
  }
}

function drawParticlesAndCrane(ctx: CanvasRenderingContext2D, state: PixelSceneState): void {
  const { elapsedSec, petals, qiOrbs, crane } = state;

  // Falling peach blossom petals
  for (const p of petals) {
    const color = p.bright ? PIXEL_PALETTE.BLOSSOM_SOFT : PIXEL_PALETTE.BLOSSOM_DEEP;
    px(ctx, p.x, p.y, p.doublePx ? 2 : 1, 1, color);
  }

  // Rising golden / jade spiritual qi orbs
  for (const orb of qiOrbs) {
    const flicker = Math.sin(elapsedSec * 5.2 + orb.phase);
    if (flicker < -0.65) continue;
    const color = orb.gold
      ? flicker > 0.35
        ? PIXEL_PALETTE.GOLD_LIGHT
        : PIXEL_PALETTE.GOLD_TRIM
      : flicker > 0.35
        ? PIXEL_PALETTE.FOAM_WHITE
        : PIXEL_PALETTE.JADE_GLOW;
    px(ctx, orb.x, orb.y, orb.size, orb.size, color);
  }

  // Periodic flying red-crowned crane
  if (crane.active) {
    const cx0 = Math.round(crane.x);
    const cy0 = Math.round(crane.y);
    const dir = crane.direction;
    const wingFrame = Math.floor(crane.wingPhase) % 4; // 0: up, 1: mid, 2: down, 3: mid

    // Neck & head
    px(ctx, cx0 + dir * 3, cy0, 3, 1, PIXEL_PALETTE.FOAM_WHITE);
    px(ctx, cx0 + dir * 5, cy0 - 1, 1, 1, PIXEL_PALETTE.VERMILION_BRIGHT); // Red crown
    px(ctx, cx0 + dir * 6, cy0, 2, 1, PIXEL_PALETTE.GOLD_LIGHT); // Beak

    // Body & trailing legs
    px(ctx, cx0 - 1, cy0 + 1, 5, 1, PIXEL_PALETTE.FOAM_WHITE);
    px(ctx, cx0 - dir * 4, cy0 + 1, 3, 1, PIXEL_PALETTE.CLIFF_DARK);

    // Flapping wings
    if (wingFrame === 0) {
      px(ctx, cx0, cy0 - 2, 3, 2, PIXEL_PALETTE.FOAM_WHITE);
      px(ctx, cx0 - dir, cy0 - 3, 2, 1, PIXEL_PALETTE.CLIFF_DARK);
    } else if (wingFrame === 2) {
      px(ctx, cx0, cy0 + 2, 3, 2, PIXEL_PALETTE.FOAM_WHITE);
      px(ctx, cx0 - dir, cy0 + 4, 2, 1, PIXEL_PALETTE.CLIFF_DARK);
    } else {
      px(ctx, cx0 - 1, cy0, 4, 1, PIXEL_PALETTE.FOAM_WHITE);
      px(ctx, cx0 - dir * 2, cy0 - 1, 2, 1, PIXEL_PALETTE.CLIFF_DARK);
    }
  }
}

/**
 * Renders the complete layered pixel-art Xianxia waterfall scene onto the canvas.
 */
export function renderPixelXianxiaScene(
  ctx: CanvasRenderingContext2D,
  state: PixelSceneState,
): void {
  ctx.imageSmoothingEnabled = false;
  drawSkyAndMoon(ctx, state);
  drawClouds(ctx, state);
  drawDistantMountains(ctx, state.width);
  drawFloatingIslands(ctx, state);
  drawCentralCliffAndWaterfall(ctx, state);
  drawLakeAndLotuses(ctx, state);
  drawForegroundFloraAndLanterns(ctx, state);
  drawParticlesAndCrane(ctx, state);
}
