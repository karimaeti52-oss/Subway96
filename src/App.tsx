import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameController, HudSnapshot, SubwayScene } from './game/SubwayScene';
import { loadProgress, saveProgress } from './game/storage';
import { BOARD_SKINS, RUNNER_SKINS, SavedProgress } from './game/types';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/GameModals';
import { ShopModal } from './components/ShopModal';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  score: 0,
  distance: 0,
  runCoins: 0,
  speed: 18,
  hoverboardsStock: 3,
  hoverboardTimer: 0,
  magnetTimer: 0,
  jetpackTimer: 0,
  multiplierTimer: 0,
  bootsTimer: 0,
  stumbleTimer: 0,
  deathReason: '',
};

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    phase: autostart ? 'playing' : 'title',
    hoverboardsStock: loadProgress().hoverboards,
  }));
  const [shopOpen, setShopOpen] = useState(false);
  const [isNewRecord, setIsNewRecord] = useState(false);

  const controllerRef = useRef<GameController | null>(null);

  const updateProgress = useCallback(
    (updater: (prev: SavedProgress) => SavedProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(next);
        return next;
      });
    },
    [],
  );

  const handleRunFinished = useCallback(
    (result: {
      score: number;
      coins: number;
      distance: number;
      hoverboardsRemaining: number;
    }) => {
      setProgress((prev) => {
        const beatBest = result.score > prev.bestScore;
        setIsNewRecord(beatBest);
        const next: SavedProgress = {
          ...prev,
          bestScore: Math.max(prev.bestScore, result.score),
          totalCoins: prev.totalCoins + result.coins,
          hoverboards: result.hoverboardsRemaining,
        };
        saveProgress(next);
        return next;
      });
    },
    [],
  );

  const handleToggleMute = useCallback(() => {
    updateProgress((prev) => {
      const nextMuted = !prev.muted;
      controllerRef.current?.setMuted(nextMuted);
      return { ...prev, muted: nextMuted };
    });
  }, [updateProgress]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyM' && !e.repeat) {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleToggleMute]);

  const handleStart = () => {
    setShopOpen(false);
    setIsNewRecord(false);
    controllerRef.current?.startRun();
  };

  const handleBuyOrEquipSkin = (skinId: string) => {
    const skin = RUNNER_SKINS.find((s) => s.id === skinId);
    if (!skin) return;
    updateProgress((prev) => {
      if (prev.unlockedSkins.includes(skinId)) {
        return { ...prev, selectedSkinId: skinId };
      }
      if (prev.totalCoins < skin.cost) return prev;
      return {
        ...prev,
        totalCoins: prev.totalCoins - skin.cost,
        unlockedSkins: [...prev.unlockedSkins, skinId],
        selectedSkinId: skinId,
      };
    });
  };

  const handleBuyOrEquipBoard = (boardId: string) => {
    const board = BOARD_SKINS.find((b) => b.id === boardId);
    if (!board) return;
    updateProgress((prev) => {
      if (prev.unlockedBoards.includes(boardId)) {
        return { ...prev, selectedBoardId: boardId };
      }
      if (prev.totalCoins < board.cost) return prev;
      return {
        ...prev,
        totalCoins: prev.totalCoins - board.cost,
        unlockedBoards: [...prev.unlockedBoards, boardId],
        selectedBoardId: boardId,
      };
    });
  };

  const handleBuyHoverboard = () => {
    updateProgress((prev) => {
      if (prev.totalCoins < 30) return prev;
      return {
        ...prev,
        totalCoins: prev.totalCoins - 30,
        hoverboards: prev.hoverboards + 1,
      };
    });
  };

  const handleUpgradePowerup = (kind: 'magnet' | 'jetpack' | 'multiplier') => {
    updateProgress((prev) => {
      const levelKey =
        kind === 'magnet'
          ? 'magnetLevel'
          : kind === 'jetpack'
            ? 'jetpackLevel'
            : 'multiplierLevel';
      const curLevel = prev[levelKey];
      const cost = 60 * curLevel;
      if (curLevel >= 5 || prev.totalCoins < cost) return prev;
      return {
        ...prev,
        totalCoins: prev.totalCoins - cost,
        [levelKey]: curLevel + 1,
      };
    });
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-slate-950">
      <SubwayScene
        progress={progress}
        autostart={autostart}
        controllerRef={controllerRef}
        onHudUpdate={setHud}
        onRunFinished={handleRunFinished}
      />

      {hud.phase === 'title' && (
        <TitleScreen
          progress={progress}
          onStart={handleStart}
          onOpenShop={() => setShopOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          bestScore={progress.bestScore}
          muted={progress.muted}
          onPause={() => controllerRef.current?.pauseRun()}
          onToggleMute={handleToggleMute}
          onActivateHoverboard={() => controllerRef.current?.triggerHoverboard()}
        />
      )}

      {hud.phase === 'paused' && (
        <PauseModal
          hud={hud}
          onResume={() => controllerRef.current?.resumeRun()}
          onRestart={handleStart}
          onTitle={() => controllerRef.current?.returnToTitle()}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          bestScore={progress.bestScore}
          isNewRecord={isNewRecord}
          onRestart={handleStart}
          onOpenShop={() => setShopOpen(true)}
          onTitle={() => controllerRef.current?.returnToTitle()}
        />
      )}

      {shopOpen && (
        <ShopModal
          progress={progress}
          onClose={() => setShopOpen(false)}
          onBuyOrEquipSkin={handleBuyOrEquipSkin}
          onBuyOrEquipBoard={handleBuyOrEquipBoard}
          onBuyHoverboard={handleBuyHoverboard}
          onUpgradePowerup={handleUpgradePowerup}
        />
      )}
    </main>
  );
}
