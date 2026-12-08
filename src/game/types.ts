export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type LaneIndex = -1 | 0 | 1;

export type ObstacleKind =
  | 'barrier_low'
  | 'barrier_high'
  | 'train_static'
  | 'train_moving'
  | 'train_ramp';

export type PowerupKind = 'magnet' | 'jetpack' | 'multiplier' | 'boots' | 'hoverboard';

export interface ObstacleEntity {
  id: number;
  kind: ObstacleKind;
  lane: LaneIndex;
  z: number; // Center or front Z; player runs toward -Z
  length: number;
  width: number;
  height: number;
  speed: number; // > 0 means moving toward +Z (toward player)
  variant: number; // visual color/style variant
  hit: boolean;
  hornPlayed?: boolean;
}

export interface CoinEntity {
  id: number;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  magnetized: boolean;
}

export interface PowerupEntity {
  id: number;
  kind: PowerupKind;
  lane: LaneIndex;
  y: number;
  z: number;
  collected: boolean;
}

export type GameEventType =
  | 'coin'
  | 'powerup'
  | 'jump'
  | 'land'
  | 'roll'
  | 'lane'
  | 'hoverboard_start'
  | 'hoverboard_break'
  | 'stumble'
  | 'crash'
  | 'horn';

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  z: number;
  powerup?: PowerupKind;
}

export interface PlayerState {
  lane: LaneIndex;
  targetLane: LaneIndex;
  x: number;
  y: number;
  z: number;
  vy: number;
  grounded: boolean;
  onTrainRoof: boolean;
  rollTimer: number;
  jumpBuffer: number;
  rollBuffer: number;
  coyoteTimer: number;
  invulnerableTimer: number;
  stumbleTimer: number; // Guard close behind when > 0
  hoverboardTimer: number;
  magnetTimer: number;
  jetpackTimer: number;
  multiplierTimer: number;
  bootsTimer: number;
  squashX: number;
  squashY: number;
  runDistance: number;
}

export interface GameState {
  phase: GamePhase;
  score: number;
  distance: number;
  runCoins: number;
  speed: number;
  elapsedTime: number;
  hitstopTimer: number;
  cameraTrauma: number;
  baseMultiplier: number;
  nextSpawnZ: number;
  nextEntityId: number;
  player: PlayerState;
  obstacles: ObstacleEntity[];
  coins: CoinEntity[];
  powerups: PowerupEntity[];
  events: GameEvent[];
  hoverboardsStock: number;
  deathReason: string;
}

export interface RunnerSkin {
  id: string;
  nameAr: string;
  jacketColor: number;
  accentColor: number;
  capColor: number;
  pantsColor: number;
  cost: number;
}

export interface BoardSkin {
  id: string;
  nameAr: string;
  deckColor: number;
  glowColor: number;
  cost: number;
}

export interface SavedProgress {
  bestScore: number;
  totalCoins: number;
  hoverboards: number;
  selectedSkinId: string;
  selectedBoardId: string;
  unlockedSkins: string[];
  unlockedBoards: string[];
  magnetLevel: number;
  jetpackLevel: number;
  multiplierLevel: number;
  muted: boolean;
}

export const LANE_WIDTH = 2.8;
export const LANE_POSITIONS: Record<LaneIndex, number> = {
  [-1]: -LANE_WIDTH,
  0: 0,
  1: LANE_WIDTH,
};

export const PLAYER_HALF_WIDTH = 0.42;
export const PLAYER_HEIGHT_STANDING = 1.75;
export const PLAYER_HEIGHT_ROLLING = 0.78;

export const BASE_SPEED = 17.5;
export const MAX_SPEED = 37;
export const SPEED_ACCEL = 0.24;

export const GRAVITY = 42;
export const JUMP_VELOCITY = 14.8;
export const BOOTS_JUMP_MULTIPLIER = 1.32;
export const ROLL_DURATION = 0.68;
export const ROLL_FAST_FALL_VY = -24;

export const TRAIN_WIDTH = 2.25;
export const TRAIN_HEIGHT = 3.15;
export const TRAIN_LENGTH = 13.5;
export const RAMP_LENGTH = 5.2;

export const BARRIER_LOW_HEIGHT = 1.08;
export const BARRIER_HIGH_BOTTOM = 1.18;
export const BARRIER_HIGH_TOP = 2.75;

export const JETPACK_ALTITUDE = 6.2;

export const RUNNER_SKINS: RunnerSkin[] = [
  {
    id: 'street_cyan',
    nameAr: 'جاك السريع',
    jacketColor: 0x0ea5e9,
    accentColor: 0xfacc15,
    capColor: 0xef4444,
    pantsColor: 0x1e293b,
    cost: 0,
  },
  {
    id: 'desert_gold',
    nameAr: 'صقر الصحراء',
    jacketColor: 0xf59e0b,
    accentColor: 0xffffff,
    capColor: 0x0f172a,
    pantsColor: 0x334155,
    cost: 80,
  },
  {
    id: 'crimson_dash',
    nameAr: 'الوميض الأحمر',
    jacketColor: 0xe11d48,
    accentColor: 0x38bdf8,
    capColor: 0xf8fafc,
    pantsColor: 0x0f172a,
    cost: 160,
  },
  {
    id: 'emerald_volt',
    nameAr: 'فولت الأخضر',
    jacketColor: 0x10b981,
    accentColor: 0xfde047,
    capColor: 0x064e3b,
    pantsColor: 0x1e293b,
    cost: 250,
  },
];

export const BOARD_SKINS: BoardSkin[] = [
  {
    id: 'classic_orange',
    nameAr: 'اللوح الكلاسيكي',
    deckColor: 0xf97316,
    glowColor: 0xfef08a,
    cost: 0,
  },
  {
    id: 'aqua_turbo',
    nameAr: 'تيربو أزرق',
    deckColor: 0x06b6d4,
    glowColor: 0x67e8f9,
    cost: 60,
  },
  {
    id: 'ruby_flame',
    nameAr: 'الشعلة الياقوتية',
    deckColor: 0xdc2626,
    glowColor: 0xfca5a5,
    cost: 140,
  },
];
