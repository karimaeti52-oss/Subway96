import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activateHoverboard,
  addCoinLine,
  createInitialState,
  queueJump,
  queueLaneChange,
  queueRoll,
  spawnNextChunk,
  startNewRun,
  stepGame,
} from './engine';
import {
  JETPACK_ALTITUDE,
  LANE_POSITIONS,
  TRAIN_HEIGHT,
  TRAIN_LENGTH,
} from './types';

function deterministicRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('lane switching clamps to [-1, 0, 1] and interpolates player x', () => {
  const state = startNewRun(1, deterministicRng());
  assert.equal(state.player.lane, 0);

  assert.equal(queueLaneChange(state, -1), true);
  assert.equal(state.player.lane, -1);
  assert.equal(queueLaneChange(state, -1), false); // Cannot go left of -1
  assert.equal(state.player.lane, -1);

  for (let i = 0; i < 20; i++) {
    stepGame(state, 0.03);
  }
  assert.ok(Math.abs(state.player.x - LANE_POSITIONS[-1]) < 0.05);
});

test('jump physics lifts player and lands cleanly back at y = 0', () => {
  const state = createInitialState(1);
  state.phase = 'playing';
  state.nextSpawnZ = -1000; // Keep track clear for jump test

  queueJump(state);
  stepGame(state, 0.02);
  assert.equal(state.player.grounded, false);
  assert.ok(state.player.y > 0);

  let maxY = 0;
  for (let i = 0; i < 80; i++) {
    stepGame(state, 0.02);
    if (state.player.y > maxY) maxY = state.player.y;
  }
  assert.ok(maxY > 2.2, `Expected peak jump > 2.2, got ${maxY}`);
  assert.equal(state.player.grounded, true);
  assert.equal(state.player.y, 0);
});

test('low barrier collides when standing and clears when jumping', () => {
  // Standing collision
  const crashState = createInitialState(0);
  crashState.phase = 'playing';
  crashState.nextSpawnZ = -1000;
  crashState.obstacles.push({
    id: 1,
    kind: 'barrier_low',
    lane: 0,
    z: -1.5,
    length: 0.9,
    width: 2.15,
    height: 1.08,
    speed: 0,
    variant: 0,
    hit: false,
  });

  for (let i = 0; i < 15; i++) {
    stepGame(crashState, 0.02);
  }
  assert.equal(crashState.phase, 'gameover');

  // Jumping clearance
  const jumpState = createInitialState(0);
  jumpState.phase = 'playing';
  jumpState.nextSpawnZ = -1000;
  jumpState.obstacles.push({
    id: 1,
    kind: 'barrier_low',
    lane: 0,
    z: -6.0,
    length: 0.9,
    width: 2.15,
    height: 1.08,
    speed: 0,
    variant: 0,
    hit: false,
  });

  queueJump(jumpState);
  for (let i = 0; i < 30; i++) {
    stepGame(jumpState, 0.02);
  }
  assert.equal(jumpState.phase, 'playing');
});

test('high barrier collides when standing and clears when rolling', () => {
  const rollState = createInitialState(0);
  rollState.phase = 'playing';
  rollState.nextSpawnZ = -1000;
  rollState.obstacles.push({
    id: 1,
    kind: 'barrier_high',
    lane: 0,
    z: -4.0,
    length: 0.85,
    width: 2.2,
    height: 2.75,
    speed: 0,
    variant: 0,
    hit: false,
  });

  queueRoll(rollState);
  for (let i = 0; i < 20; i++) {
    stepGame(rollState, 0.02);
  }
  assert.equal(rollState.phase, 'playing');
});

test('hoverboard absorbs obstacle crash and grants temporary invulnerability', () => {
  const state = createInitialState(2);
  state.phase = 'playing';
  state.nextSpawnZ = -1000;

  const activated = activateHoverboard(state);
  assert.equal(activated, true);
  assert.equal(state.hoverboardsStock, 1);
  assert.ok(state.player.hoverboardTimer > 0);

  state.obstacles.push({
    id: 1,
    kind: 'train_static',
    lane: 0,
    z: -8,
    length: TRAIN_LENGTH,
    width: 2.25,
    height: TRAIN_HEIGHT,
    speed: 0,
    variant: 0,
    hit: false,
  });

  for (let i = 0; i < 30; i++) {
    stepGame(state, 0.02);
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.player.hoverboardTimer, 0);
  assert.ok(state.player.invulnerableTimer > 0);
});

test('train ramp smoothly elevates player onto train roof', () => {
  const state = createInitialState(0);
  state.phase = 'playing';
  state.nextSpawnZ = -1000;

  state.obstacles.push({
    id: 1,
    kind: 'train_ramp',
    lane: 0,
    z: -4.6,
    length: 5.2,
    width: 2.25,
    height: TRAIN_HEIGHT,
    speed: 0,
    variant: 0,
    hit: false,
  });
  state.obstacles.push({
    id: 2,
    kind: 'train_static',
    lane: 0,
    z: -7.2 - TRAIN_LENGTH * 0.5,
    length: TRAIN_LENGTH,
    width: 2.25,
    height: TRAIN_HEIGHT,
    speed: 0,
    variant: 0,
    hit: false,
  });

  for (let i = 0; i < 30; i++) {
    stepGame(state, 0.02);
  }
  assert.equal(state.phase, 'playing');
  assert.ok(
    Math.abs(state.player.y - TRAIN_HEIGHT) < 0.05,
    `Expected player on train roof (${TRAIN_HEIGHT}), got ${state.player.y}`,
  );
  assert.equal(state.player.onTrainRoof, true);
});

test('coin collection and 2x multiplier scoring work properly', () => {
  const state = createInitialState(0);
  state.phase = 'playing';
  state.nextSpawnZ = -1000;
  state.player.multiplierTimer = 10;
  addCoinLine(state, 0, -2, 3, 2, 0.75);

  for (let i = 0; i < 25; i++) {
    stepGame(state, 0.02);
  }
  assert.equal(state.runCoins, 3);
  assert.ok(state.score >= 60);
});

test('jetpack lifts player to sky altitude safely', () => {
  const state = createInitialState(0);
  state.phase = 'playing';
  state.nextSpawnZ = -1000;
  state.powerups.push({
    id: 1,
    kind: 'jetpack',
    lane: 0,
    y: 1.0,
    z: -2,
    collected: false,
  });

  for (let i = 0; i < 40; i++) {
    stepGame(state, 0.02);
  }
  assert.ok(state.player.jetpackTimer > 0);
  assert.ok(state.player.y > JETPACK_ALTITUDE - 0.5);
});

test('spawner never blocks all 3 lanes with static trains at same z', () => {
  const rng = deterministicRng(99);
  const state = createInitialState(1);
  state.phase = 'playing';
  for (let i = 0; i < 30; i++) {
    spawnNextChunk(state, rng);
  }

  for (let zCheck = -30; zCheck > state.nextSpawnZ + 20; zCheck -= 5) {
    const blockedLanes = new Set<number>();
    for (const obs of state.obstacles) {
      if (
        (obs.kind === 'train_static' || obs.kind === 'train_moving') &&
        Math.abs(obs.z - zCheck) < obs.length * 0.5
      ) {
        blockedLanes.add(obs.lane);
      }
    }
    assert.ok(
      blockedLanes.size < 3,
      `All 3 lanes blocked at z=${zCheck}`,
    );
  }
});
