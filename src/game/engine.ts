import {
  BARRIER_HIGH_BOTTOM,
  BARRIER_HIGH_TOP,
  BARRIER_LOW_HEIGHT,
  BASE_SPEED,
  BOOTS_JUMP_MULTIPLIER,
  CoinEntity,
  GameEvent,
  GamePhase,
  GameState,
  GRAVITY,
  JETPACK_ALTITUDE,
  JUMP_VELOCITY,
  LANE_POSITIONS,
  LaneIndex,
  MAX_SPEED,
  ObstacleEntity,
  PLAYER_HALF_WIDTH,
  PLAYER_HEIGHT_ROLLING,
  PLAYER_HEIGHT_STANDING,
  PowerupEntity,
  PowerupKind,
  RAMP_LENGTH,
  ROLL_DURATION,
  ROLL_FAST_FALL_VY,
  SPEED_ACCEL,
  TRAIN_HEIGHT,
  TRAIN_LENGTH,
  TRAIN_WIDTH,
} from './types';

export interface UpgradeDurations {
  magnet: number;
  jetpack: number;
  multiplier: number;
  boots: number;
  hoverboard: number;
}

export const DEFAULT_UPGRADES: UpgradeDurations = {
  magnet: 10,
  jetpack: 7.5,
  multiplier: 12,
  boots: 10,
  hoverboard: 18,
};

export function getUpgradedDurations(
  magnetLevel = 1,
  jetpackLevel = 1,
  multiplierLevel = 1,
): UpgradeDurations {
  return {
    magnet: 10 + (magnetLevel - 1) * 2.5,
    jetpack: 7.5 + (jetpackLevel - 1) * 1.5,
    multiplier: 12 + (multiplierLevel - 1) * 3,
    boots: 10,
    hoverboard: 18,
  };
}

export function createInitialState(hoverboardsStock = 2): GameState {
  return {
    phase: 'title',
    score: 0,
    distance: 0,
    runCoins: 0,
    speed: BASE_SPEED,
    elapsedTime: 0,
    hitstopTimer: 0,
    cameraTrauma: 0,
    baseMultiplier: 1,
    nextSpawnZ: -38,
    nextEntityId: 1,
    player: {
      lane: 0,
      targetLane: 0,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      grounded: true,
      onTrainRoof: false,
      rollTimer: 0,
      jumpBuffer: 0,
      rollBuffer: 0,
      coyoteTimer: 0,
      invulnerableTimer: 0,
      stumbleTimer: 0,
      hoverboardTimer: 0,
      magnetTimer: 0,
      jetpackTimer: 0,
      multiplierTimer: 0,
      bootsTimer: 0,
      squashX: 1,
      squashY: 1,
      runDistance: 0,
    },
    obstacles: [],
    coins: [],
    powerups: [],
    events: [],
    hoverboardsStock,
    deathReason: '',
  };
}

export function startNewRun(
  hoverboardsStock: number,
  randomFn: () => number = Math.random,
): GameState {
  const state = createInitialState(hoverboardsStock);
  state.phase = 'playing';
  // Pre-populate opening straightaway with welcoming coin line & first fair obstacle
  addCoinLine(state, 0, -18, 5, 2.6, 0.75);
  state.nextSpawnZ = -42;
  while (state.nextSpawnZ > -160) {
    spawnNextChunk(state, randomFn);
  }
  return state;
}

export function setPhase(state: GameState, phase: GamePhase): void {
  state.phase = phase;
}

export function queueLaneChange(state: GameState, delta: -1 | 1): boolean {
  if (state.phase !== 'playing') return false;
  const next = (state.player.targetLane + delta) as number;
  if (next < -1 || next > 1) {
    // Grazing the track wall gives a tiny bump feedback without dying
    return false;
  }
  state.player.targetLane = next as LaneIndex;
  state.player.lane = next as LaneIndex;
  state.events.push({
    type: 'lane',
    x: state.player.x,
    y: state.player.y,
    z: state.player.z,
  });
  return true;
}

export function queueJump(state: GameState): void {
  if (state.phase !== 'playing') return;
  state.player.jumpBuffer = 0.14;
}

export function queueRoll(state: GameState): void {
  if (state.phase !== 'playing') return;
  state.player.rollBuffer = 0.14;
}

export function activateHoverboard(state: GameState): boolean {
  if (state.phase !== 'playing') return false;
  if (state.player.hoverboardTimer > 0) return false;
  if (state.player.jetpackTimer > 0) return false;
  if (state.hoverboardsStock <= 0) return false;

  state.hoverboardsStock -= 1;
  state.player.hoverboardTimer = DEFAULT_UPGRADES.hoverboard;
  state.player.squashX = 1.2;
  state.player.squashY = 0.82;
  state.events.push({
    type: 'hoverboard_start',
    x: state.player.x,
    y: state.player.y,
    z: state.player.z,
  });
  return true;
}

function nextId(state: GameState): number {
  const id = state.nextEntityId;
  state.nextEntityId += 1;
  return id;
}

function addCoin(
  state: GameState,
  lane: LaneIndex,
  z: number,
  y = 0.75,
): void {
  const coin: CoinEntity = {
    id: nextId(state),
    lane,
    x: LANE_POSITIONS[lane],
    y,
    z,
    collected: false,
    magnetized: false,
  };
  state.coins.push(coin);
}

export function addCoinLine(
  state: GameState,
  lane: LaneIndex,
  startZ: number,
  count: number,
  spacing = 2.6,
  y = 0.75,
): void {
  for (let i = 0; i < count; i++) {
    addCoin(state, lane, startZ - i * spacing, y);
  }
}

function addCoinArc(
  state: GameState,
  lane: LaneIndex,
  centerZ: number,
  peakY = 2.4,
  span = 7.2,
  count = 5,
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const z = centerZ + (0.5 - t) * span;
    const parabola = 4 * t * (1 - t);
    const y = 0.75 + parabola * (peakY - 0.75);
    addCoin(state, lane, z, y);
  }
}

function addObstacle(
  state: GameState,
  kind: ObstacleEntity['kind'],
  lane: LaneIndex,
  z: number,
  variant = 0,
): ObstacleEntity {
  let length = 0.9;
  let width = 2.15;
  let height = BARRIER_LOW_HEIGHT;
  let speed = 0;

  if (kind === 'barrier_high') {
    length = 0.85;
    width = 2.2;
    height = BARRIER_HIGH_TOP;
  } else if (kind === 'train_static') {
    length = TRAIN_LENGTH;
    width = TRAIN_WIDTH;
    height = TRAIN_HEIGHT;
  } else if (kind === 'train_moving') {
    length = TRAIN_LENGTH;
    width = TRAIN_WIDTH;
    height = TRAIN_HEIGHT;
    speed = 11.5; // Approaches player
  } else if (kind === 'train_ramp') {
    length = RAMP_LENGTH;
    width = TRAIN_WIDTH;
    height = TRAIN_HEIGHT;
  }

  const obs: ObstacleEntity = {
    id: nextId(state),
    kind,
    lane,
    z,
    length,
    width,
    height,
    speed,
    variant,
    hit: false,
  };
  state.obstacles.push(obs);
  return obs;
}

function addPowerup(
  state: GameState,
  kind: PowerupKind,
  lane: LaneIndex,
  z: number,
  y = 1.05,
): void {
  const pu: PowerupEntity = {
    id: nextId(state),
    kind,
    lane,
    y,
    z,
    collected: false,
  };
  state.powerups.push(pu);
}

function pickRandomLane(randomFn: () => number): LaneIndex {
  const r = randomFn();
  if (r < 0.333) return -1;
  if (r < 0.666) return 0;
  return 1;
}

function pickPowerupKind(randomFn: () => number): PowerupKind {
  const r = randomFn();
  if (r < 0.28) return 'magnet';
  if (r < 0.5) return 'multiplier';
  if (r < 0.7) return 'boots';
  if (r < 0.86) return 'jetpack';
  return 'hoverboard';
}

export function spawnNextChunk(
  state: GameState,
  randomFn: () => number = Math.random,
): void {
  const z = state.nextSpawnZ;
  const difficulty = Math.min(1, state.distance / 1400);
  const patternRoll = randomFn();
  const variant = Math.floor(randomFn() * 3);

  const lanes: LaneIndex[] = [-1, 0, 1];
  const openLane = pickRandomLane(randomFn);
  const blockedLanes = lanes.filter((l) => l !== openLane);

  if (patternRoll < 0.22) {
    // Pattern A: Low & High barriers with coin arcs
    const lowLane = blockedLanes[0];
    const highLane = blockedLanes[1];
    addObstacle(state, 'barrier_low', lowLane, z, variant);
    addCoinArc(state, lowLane, z, 2.35, 6.8, 5);
    if (difficulty > 0.15) {
      addObstacle(state, 'barrier_high', highLane, z - 6, variant);
      addCoinLine(state, highLane, z - 2, 4, 2.4, 0.65);
    }
    addCoinLine(state, openLane, z + 2, 5, 2.5, 0.75);
    state.nextSpawnZ = z - (24 - difficulty * 4);
  } else if (patternRoll < 0.45) {
    // Pattern B: Train with boarding ramp + roof coins, second train beside it
    const rampTrainLane = openLane;
    const sideTrainLane = blockedLanes[0];
    const rampCenterZ = z + TRAIN_LENGTH * 0.5 + RAMP_LENGTH * 0.5;
    addObstacle(state, 'train_ramp', rampTrainLane, rampCenterZ, variant);
    addObstacle(state, 'train_static', rampTrainLane, z, variant);
    addCoinLine(
      state,
      rampTrainLane,
      z + TRAIN_LENGTH * 0.4,
      5,
      2.4,
      TRAIN_HEIGHT + 0.75,
    );

    if (randomFn() < 0.75) {
      addObstacle(state, 'train_static', sideTrainLane, z - 2, (variant + 1) % 3);
    }
    if (randomFn() < 0.35) {
      addPowerup(
        state,
        pickPowerupKind(randomFn),
        rampTrainLane,
        z - 2,
        TRAIN_HEIGHT + 1.1,
      );
    }
    addCoinLine(state, blockedLanes[1], z + 4, 5, 2.5, 0.75);
    state.nextSpawnZ = z - (31 - difficulty * 4);
  } else if (patternRoll < 0.68) {
    // Pattern C: Dual static trains with 1 clear lane + barrier inside clear lane
    addObstacle(state, 'train_static', blockedLanes[0], z, variant);
    addObstacle(state, 'train_static', blockedLanes[1], z - 1.5, (variant + 1) % 3);
    if (randomFn() < 0.55) {
      const barrierKind =
        randomFn() < 0.5 ? 'barrier_low' : 'barrier_high';
      addObstacle(state, barrierKind, openLane, z - 1, variant);
      if (barrierKind === 'barrier_low') {
        addCoinArc(state, openLane, z - 1, 2.4, 6.5, 5);
      } else {
        addCoinLine(state, openLane, z + 3, 5, 2.4, 0.65);
      }
    } else {
      addCoinLine(state, openLane, z + 5, 6, 2.4, 0.75);
    }
    state.nextSpawnZ = z - (29 - difficulty * 4);
  } else if (patternRoll < 0.86) {
    // Pattern D: Moving express train in one lane, always leaving at least 1 safe lane
    // Spawn moving train further ahead so it reaches player cleanly
    const movingLane = blockedLanes[0];
    addObstacle(state, 'train_moving', movingLane, z - 18, (variant + 2) % 3);
    if (difficulty > 0.25) {
      addObstacle(state, 'barrier_low', blockedLanes[1], z, variant);
    }
    addCoinLine(state, openLane, z + 4, 6, 2.5, 0.75);
    if (randomFn() < 0.28) {
      addPowerup(state, pickPowerupKind(randomFn), openLane, z - 12, 1.05);
    }
    state.nextSpawnZ = z - (30 - difficulty * 3);
  } else {
    // Pattern E: Slalom barriers across lanes
    addObstacle(state, 'barrier_low', -1, z, variant);
    addObstacle(state, 'barrier_high', 0, z - 7, variant);
    addObstacle(state, 'barrier_low', 1, z - 14, variant);
    addCoinLine(state, 0, z + 3, 4, 2.2, 0.75);
    addCoinArc(state, 1, z - 14, 2.4, 6.4, 5);
    if (randomFn() < 0.35) {
      addPowerup(state, pickPowerupKind(randomFn), -1, z - 10, 1.05);
    }
    state.nextSpawnZ = z - (28 - difficulty * 4);
  }
}

export function spawnJetpackSkyCoins(
  state: GameState,
  randomFn: () => number = Math.random,
): void {
  const startZ = state.player.z - 14;
  let lane: LaneIndex = state.player.lane;
  for (let i = 0; i < 24; i++) {
    if (i % 5 === 0) {
      lane = pickRandomLane(randomFn);
    }
    addCoin(state, lane, startZ - i * 3.0, JETPACK_ALTITUDE + 0.3);
  }
}

export function getSupportHeightAt(
  state: GameState,
  x: number,
  z: number,
): { supportY: number; onTrain: boolean } {
  let supportY = 0;
  let onTrain = false;

  for (let i = 0; i < state.obstacles.length; i++) {
    const obs = state.obstacles[i];
    if (obs.hit) continue;

    const laneX = LANE_POSITIONS[obs.lane];
    if (Math.abs(x - laneX) > obs.width * 0.5 + 0.35) continue;

    const minZ = obs.z - obs.length * 0.5;
    const maxZ = obs.z + obs.length * 0.5;
    if (z < minZ - 0.3 || z > maxZ + 0.3) continue;

    if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
      if (TRAIN_HEIGHT > supportY) {
        supportY = TRAIN_HEIGHT;
        onTrain = true;
      }
    } else if (obs.kind === 'train_ramp') {
      // Ramp rises from front (+Z) at y=0 to back (-Z) at y=TRAIN_HEIGHT
      const t = Math.max(0, Math.min(1, (maxZ - z) / obs.length));
      const rampY = t * TRAIN_HEIGHT;
      if (rampY > supportY) {
        supportY = rampY;
        onTrain = true;
      }
    }
  }

  return { supportY, onTrain };
}

function handleCollision(
  state: GameState,
  obs: ObstacleEntity,
  isSideGraze: boolean,
): boolean {
  const p = state.player;
  if (p.invulnerableTimer > 0 || p.jetpackTimer > 0) {
    return false;
  }

  if (p.hoverboardTimer > 0) {
    // Hoverboard absorbs the hit and clears nearby obstacles
    p.hoverboardTimer = 0;
    p.invulnerableTimer = 1.8;
    obs.hit = true;
    state.hitstopTimer = 0.05;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.65);
    state.events.push({
      type: 'hoverboard_break',
      x: p.x,
      y: p.y + 0.8,
      z: p.z,
    });
    return false;
  }

  if (isSideGraze && p.stumbleTimer <= 0) {
    // Forgiving side scrape: stumble and bounce back to previous lane!
    p.stumbleTimer = 4.5;
    p.invulnerableTimer = 0.45;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.4);
    state.events.push({
      type: 'stumble',
      x: p.x,
      y: p.y + 0.8,
      z: p.z,
    });
    return false;
  }

  // Lethal crash
  obs.hit = true;
  state.hitstopTimer = 0.06;
  state.cameraTrauma = 1.0;
  state.phase = 'gameover';
  state.deathReason =
    obs.kind === 'train_moving'
      ? 'اصطدام بقطار مسرع'
      : obs.kind === 'train_static'
        ? 'اصطدام بعربة مترو'
        : obs.kind === 'barrier_high'
          ? 'اصطدام بحاجز علوي'
          : 'اصطدام بحاجز أرضي';
  state.events.push({
    type: 'crash',
    x: p.x,
    y: p.y + 0.8,
    z: p.z,
  });
  return true;
}

export function stepGame(
  state: GameState,
  rawDt: number,
  upgrades: UpgradeDurations = DEFAULT_UPGRADES,
  randomFn: () => number = Math.random,
): void {
  state.events.length = 0;

  if (state.phase !== 'playing') {
    return;
  }

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.9);

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  state.elapsedTime += dt;
  const p = state.player;

  // Timers
  p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.rollBuffer = Math.max(0, p.rollBuffer - dt);
  p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  p.invulnerableTimer = Math.max(0, p.invulnerableTimer - dt);
  p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
  p.hoverboardTimer = Math.max(0, p.hoverboardTimer - dt);
  p.magnetTimer = Math.max(0, p.magnetTimer - dt);
  p.multiplierTimer = Math.max(0, p.multiplierTimer - dt);
  p.bootsTimer = Math.max(0, p.bootsTimer - dt);

  const wasJetpack = p.jetpackTimer > 0;
  p.jetpackTimer = Math.max(0, p.jetpackTimer - dt);
  if (wasJetpack && p.jetpackTimer <= 0) {
    // Brief safety grace when descending from jetpack
    p.invulnerableTimer = Math.max(p.invulnerableTimer, 1.5);
  }

  // Speed progression
  const jetpackBoost = p.jetpackTimer > 0 ? 1.38 : 1.0;
  state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.elapsedTime * SPEED_ACCEL);
  const currentSpeed = state.speed * jetpackBoost;

  const dz = currentSpeed * dt;
  p.z -= dz;
  p.runDistance += dz;
  state.distance += dz;

  const activeMultiplier =
    state.baseMultiplier * (p.multiplierTimer > 0 ? 2 : 1);
  state.score += dz * 1.5 * activeMultiplier;

  // Smooth lateral lane interpolation
  const targetX = LANE_POSITIONS[p.targetLane];
  const prevX = p.x;
  const laneLerp = 1 - Math.exp(-16 * dt);
  p.x += (targetX - p.x) * laneLerp;

  // Squash & stretch recovery
  const squashLerp = 1 - Math.exp(-14 * dt);
  p.squashX += (1 - p.squashX) * squashLerp;
  p.squashY += (1 - p.squashY) * squashLerp;

  // Execute buffered Roll
  if (p.rollBuffer > 0 && p.jetpackTimer <= 0) {
    p.rollBuffer = 0;
    p.rollTimer = ROLL_DURATION;
    if (!p.grounded) {
      p.vy = Math.min(p.vy, ROLL_FAST_FALL_VY);
    }
    p.squashX = 1.25;
    p.squashY = 0.62;
    state.events.push({ type: 'roll', x: p.x, y: p.y, z: p.z });
  }

  if (p.rollTimer > 0) {
    p.rollTimer = Math.max(0, p.rollTimer - dt);
  }

  // Execute buffered Jump
  if (p.jumpBuffer > 0 && (p.grounded || p.coyoteTimer > 0) && p.jetpackTimer <= 0) {
    p.jumpBuffer = 0;
    p.coyoteTimer = 0;
    p.grounded = false;
    p.rollTimer = 0;
    const mult = p.bootsTimer > 0 ? BOOTS_JUMP_MULTIPLIER : 1;
    p.vy = JUMP_VELOCITY * mult;
    p.squashX = 0.82;
    p.squashY = 1.22;
    state.events.push({ type: 'jump', x: p.x, y: p.y, z: p.z });
  }

  // Vertical motion & support surface
  if (p.jetpackTimer > 0) {
    p.y += (JETPACK_ALTITUDE - p.y) * (1 - Math.exp(-8 * dt));
    p.vy = 0;
    p.grounded = false;
    p.onTrainRoof = false;
    p.rollTimer = 0;
  } else {
    const prevY = p.y;
    const { supportY, onTrain } = getSupportHeightAt(state, p.x, p.z);

    if (p.grounded && p.vy <= 0) {
      // Snap cleanly along ramps or drop off train roof
      if (supportY >= p.y - 0.55 && supportY <= p.y + 0.65) {
        p.y = supportY;
        p.onTrainRoof = onTrain;
        p.coyoteTimer = 0.1;
      } else if (supportY < p.y - 0.55) {
        // Walked off edge of train roof
        p.grounded = false;
        p.onTrainRoof = false;
        p.coyoteTimer = 0.1;
      }
    }

    if (!p.grounded) {
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;

      if (p.y <= supportY && prevY >= supportY - 0.6 && p.vy <= 0) {
        p.y = supportY;
        p.vy = 0;
        p.grounded = true;
        p.onTrainRoof = onTrain;
        p.coyoteTimer = 0.1;
        p.squashX = 1.2;
        p.squashY = 0.78;
        state.events.push({ type: 'land', x: p.x, y: p.y, z: p.z });
      } else if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.grounded = true;
        p.onTrainRoof = false;
        p.coyoteTimer = 0.1;
        p.squashX = 1.2;
        p.squashY = 0.78;
        state.events.push({ type: 'land', x: p.x, y: p.y, z: p.z });
      }
    }
  }

  // Move dynamic obstacles (moving express trains) & check horn telegraph
  for (let i = 0; i < state.obstacles.length; i++) {
    const obs = state.obstacles[i];
    if (obs.speed > 0) {
      obs.z += obs.speed * dt;
      if (!obs.hornPlayed && obs.z - p.z > -42 && obs.z < p.z) {
        obs.hornPlayed = true;
        state.events.push({
          type: 'horn',
          x: LANE_POSITIONS[obs.lane],
          y: 1.5,
          z: obs.z,
        });
      }
    }
  }

  // Obstacle Collision Detection
  const playerHeight =
    p.rollTimer > 0 ? PLAYER_HEIGHT_ROLLING : PLAYER_HEIGHT_STANDING;
  const playerBottom = p.y;
  const playerTop = p.y + playerHeight;
  const playerMinX = p.x - PLAYER_HALF_WIDTH;
  const playerMaxX = p.x + PLAYER_HALF_WIDTH;
  const playerMinZ = p.z - 0.35;
  const playerMaxZ = p.z + 0.35;

  for (let i = 0; i < state.obstacles.length; i++) {
    const obs = state.obstacles[i];
    if (obs.hit || obs.kind === 'train_ramp') continue;

    const obsX = LANE_POSITIONS[obs.lane];
    const obsMinX = obsX - obs.width * 0.5;
    const obsMaxX = obsX + obs.width * 0.5;
    const obsMinZ = obs.z - obs.length * 0.5;
    const obsMaxZ = obs.z + obs.length * 0.5;

    if (playerMaxX < obsMinX || playerMinX > obsMaxX) continue;
    if (playerMaxZ < obsMinZ || playerMinZ > obsMaxZ) continue;

    let collidesY = false;
    if (obs.kind === 'barrier_low') {
      collidesY = playerBottom < BARRIER_LOW_HEIGHT - 0.12;
    } else if (obs.kind === 'barrier_high') {
      collidesY =
        playerTop > BARRIER_HIGH_BOTTOM + 0.08 &&
        playerBottom < BARRIER_HIGH_TOP;
    } else if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
      // Safe if standing on or above train roof
      collidesY = playerBottom < TRAIN_HEIGHT - 0.35;
    }

    if (collidesY) {
      // Determine if this was a side graze while switching lanes
      const lateralDelta = Math.abs(p.x - prevX);
      const isSideGraze =
        (obs.kind === 'train_static' || obs.kind === 'train_moving') &&
        lateralDelta > 0.04 &&
        Math.abs(p.x - obsX) > obs.width * 0.35;

      if (isSideGraze && p.stumbleTimer <= 0 && p.hoverboardTimer <= 0) {
        // Push player back toward safe side before applying stumble
        const sign = p.x >= obsX ? 1 : -1;
        const safeLane = Math.max(-1, Math.min(1, obs.lane + sign)) as LaneIndex;
        p.targetLane = safeLane;
        p.lane = safeLane;
        p.x = LANE_POSITIONS[safeLane];
      }

      if (handleCollision(state, obs, isSideGraze)) {
        return;
      }
    }
  }

  // Coin Collection & Magnet Pull
  const magnetActive = p.magnetTimer > 0;
  const magnetRadiusSq = 12.5 * 12.5;
  const collectRadiusSq = 1.35 * 1.35;

  for (let i = 0; i < state.coins.length; i++) {
    const c = state.coins[i];
    if (c.collected) continue;

    const dx = p.x - c.x;
    const dy = p.y + 0.9 - c.y;
    const dzCoin = p.z - c.z;
    const distSq = dx * dx + dy * dy + dzCoin * dzCoin;

    if (magnetActive && distSq < magnetRadiusSq) {
      c.magnetized = true;
    }

    if (c.magnetized) {
      const pull = 1 - Math.exp(-18 * dt);
      c.x += dx * pull;
      c.y += dy * pull;
      c.z += dzCoin * pull;
    }

    const fdx = p.x - c.x;
    const fdy = p.y + 0.9 - c.y;
    const fdz = p.z - c.z;
    if (fdx * fdx + fdy * fdy + fdz * fdz <= collectRadiusSq) {
      c.collected = true;
      state.runCoins += 1;
      state.score += 10 * activeMultiplier;
      state.events.push({ type: 'coin', x: c.x, y: c.y, z: c.z });
    }
  }

  // Power-up Collection
  for (let i = 0; i < state.powerups.length; i++) {
    const pu = state.powerups[i];
    if (pu.collected) continue;

    const puX = LANE_POSITIONS[pu.lane];
    const dx = p.x - puX;
    const dy = p.y + 0.9 - pu.y;
    const dzPu = p.z - pu.z;
    if (dx * dx + dy * dy + dzPu * dzPu <= 1.6 * 1.6) {
      pu.collected = true;
      if (pu.kind === 'magnet') {
        p.magnetTimer = upgrades.magnet;
      } else if (pu.kind === 'multiplier') {
        p.multiplierTimer = upgrades.multiplier;
      } else if (pu.kind === 'boots') {
        p.bootsTimer = upgrades.boots;
      } else if (pu.kind === 'jetpack') {
        p.jetpackTimer = upgrades.jetpack;
        p.rollTimer = 0;
        spawnJetpackSkyCoins(state, randomFn);
      } else if (pu.kind === 'hoverboard') {
        state.hoverboardsStock += 1;
      }
      state.score += 50 * activeMultiplier;
      state.events.push({
        type: 'powerup',
        x: puX,
        y: pu.y,
        z: pu.z,
        powerup: pu.kind,
      });
    }
  }

  // Spawn ahead & prune behind camera
  while (state.nextSpawnZ > p.z - 165) {
    spawnNextChunk(state, randomFn);
  }

  const pruneZ = p.z + 24;
  state.obstacles = state.obstacles.filter(
    (o) => o.z - o.length * 0.5 < pruneZ,
  );
  state.coins = state.coins.filter((c) => !c.collected && c.z < pruneZ);
  state.powerups = state.powerups.filter((pu) => !pu.collected && pu.z < pruneZ);
}
