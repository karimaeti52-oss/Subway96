import { SavedProgress } from './types';

const STORAGE_KEY = 'metro_rush_progress_v1';

export const DEFAULT_PROGRESS: SavedProgress = {
  bestScore: 0,
  totalCoins: 50,
  hoverboards: 3,
  selectedSkinId: 'street_cyan',
  selectedBoardId: 'classic_orange',
  unlockedSkins: ['street_cyan'],
  unlockedBoards: ['classic_orange'],
  magnetLevel: 1,
  jetpackLevel: 1,
  multiplierLevel: 1,
  muted: false,
};

export function loadProgress(): SavedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedSkins: Array.isArray(parsed.unlockedSkins)
        ? parsed.unlockedSkins
        : ['street_cyan'],
      unlockedBoards: Array.isArray(parsed.unlockedBoards)
        ? parsed.unlockedBoards
        : ['classic_orange'],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
