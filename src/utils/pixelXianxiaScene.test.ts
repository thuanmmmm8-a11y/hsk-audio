import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FRAME_INTERVAL_MS,
  PALETTE_COLORS,
  PIXEL_BASE_HEIGHT,
  TARGET_FPS,
  computePixelCanvasDimensions,
  createPixelSceneState,
  resizePixelSceneState,
  shouldAnimateScene,
  stepPixelSceneState,
} from './pixelXianxiaScene';

test('palette stays strictly within 16 to 24 unique hex colors', () => {
  const uniqueColors = new Set(PALETTE_COLORS.map((c) => c.toLowerCase()));
  assert.ok(uniqueColors.size >= 16 && uniqueColors.size <= 24, `Got ${uniqueColors.size} colors`);
  for (const hex of uniqueColors) {
    assert.match(hex, /^#[0-9a-f]{6}$/);
  }
});

test('low-res canvas dimensions lock internal height to 180px and scale width by aspect ratio', () => {
  const desktop = computePixelCanvasDimensions(1440, 900);
  assert.equal(desktop.height, PIXEL_BASE_HEIGHT);
  assert.equal(desktop.width, 288);
  assert.equal(desktop.isPortrait, false);

  const mobilePortrait = computePixelCanvasDimensions(390, 844);
  assert.equal(mobilePortrait.height, PIXEL_BASE_HEIGHT);
  assert.equal(mobilePortrait.width, 83);
  assert.equal(mobilePortrait.isPortrait, true);
});

test('animation pacing targets ~30fps and halts when hidden or reduced-motion is active', () => {
  assert.equal(TARGET_FPS, 30);
  assert.ok(Math.abs(FRAME_INTERVAL_MS - 33.333) < 0.1);

  assert.equal(shouldAnimateScene({ hidden: false, reducedMotion: false }), true);
  assert.equal(shouldAnimateScene({ hidden: true, reducedMotion: false }), false);
  assert.equal(shouldAnimateScene({ hidden: false, reducedMotion: true }), false);
  assert.equal(shouldAnimateScene({ hidden: true, reducedMotion: true }), false);
});

test('scene simulation advances clouds, falling petals, rising qi orbs, and spawns periodic crane', () => {
  const state = createPixelSceneState(288, 180);
  const initialCloudX = state.clouds[0].x;
  const initialPetalY = state.petals[0].y;
  const initialQiY = state.qiOrbs[0].y;

  // Step 1 second
  for (let i = 0; i < 30; i += 1) {
    stepPixelSceneState(state, 1 / 30);
  }

  assert.ok(state.clouds[0].x !== initialCloudX, 'Cloud should drift horizontally');
  assert.ok(state.petals[0].y !== initialPetalY, 'Peach blossom petal should drift');
  assert.ok(state.qiOrbs[0].y !== initialQiY, 'Qi orb should rise');
  assert.equal(state.crane.active, false, 'Crane waits during initial cooldown');

  // Step another 1 second to cross initial 1.6s cooldown and trigger crane flight
  for (let i = 0; i < 30; i += 1) {
    stepPixelSceneState(state, 1 / 30);
  }
  assert.equal(state.crane.active, true, 'Crane should spawn and fly across the sky');

  // Resizing preserves elapsed time and updates bounds cleanly
  const resized = resizePixelSceneState(state, 83, 180);
  assert.equal(resized.width, 83);
  assert.equal(resized.height, 180);
  assert.ok(resized.elapsedSec > 1.5);
});
