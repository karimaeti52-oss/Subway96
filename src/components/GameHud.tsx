import { HudSnapshot } from '../game/SubwayScene';

interface GameHudProps {
  hud: HudSnapshot;
  bestScore: number;
  muted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onActivateHoverboard: () => void;
}

export function GameHud({
  hud,
  bestScore,
  muted,
  onPause,
  onToggleMute,
  onActivateHoverboard,
}: GameHudProps) {
  const activeMultiplier = hud.multiplierTimer > 0 ? 2 : 1;

  const powerups = [
    {
      key: 'magnet',
      label: 'مغناطيس',
      timer: hud.magnetTimer,
      max: 15,
      color: '#ef4444',
    },
    {
      key: 'jetpack',
      label: 'حقيبة نفاثة',
      timer: hud.jetpackTimer,
      max: 11,
      color: '#f97316',
    },
    {
      key: 'multiplier',
      label: 'مضاعف ×2',
      timer: hud.multiplierTimer,
      max: 18,
      color: '#38bdf8',
    },
    {
      key: 'boots',
      label: 'أحذية القفز',
      timer: hud.bootsTimer,
      max: 10,
      color: '#22c55e',
    },
    {
      key: 'hoverboard',
      label: 'لوح التزلج',
      timer: hud.hoverboardTimer,
      max: 18,
      color: '#a855f7',
    },
  ].filter((p) => p.timer > 0);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 md:p-6">
      {/* Peripheral Guard Warning Vignette when stumbling */}
      {hud.stumbleTimer > 0 && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.55)',
          }}
        />
      )}

      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Right (RTL): Score & Multiplier */}
        <div className="flex flex-col items-start gap-1">
          <div className="flex items-baseline gap-3">
            <span
              data-testid="hud-score"
              className="font-numeric text-3xl md:text-5xl font-black text-white hud-text-stroke leading-none"
            >
              {Math.round(hud.score).toLocaleString('en-US')}
            </span>
            {activeMultiplier > 1 && (
              <span className="font-numeric text-lg md:text-xl font-black text-sky-300 hud-kicker-stroke">
                ×{activeMultiplier}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs md:text-sm font-bold text-slate-200 hud-kicker-stroke">
            <span>
              المسافة:{' '}
              <span className="font-numeric">{Math.round(hud.distance)}m</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              الأفضل:{' '}
              <span className="font-numeric text-amber-300">
                {Math.max(Math.round(bestScore), Math.round(hud.score))}
              </span>
            </span>
          </div>
        </div>

        {/* Top-Left (RTL): Coins + Compact Utility Controls */}
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-amber-400/50"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
              <circle cx="12" cy="12" r="5.5" fill="none" stroke="#fef08a" strokeWidth="1.5" />
            </svg>
            <span
              data-testid="hud-coins"
              className="font-numeric text-xl font-black text-amber-300 leading-none"
            >
              {Math.round(hud.runCoins)}
            </span>
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={muted ? 'تفعيل الصوت [M]' : 'كتم الصوت [M]'}
            className="pointer-events-auto w-11 h-11 rounded-xl flex items-center justify-center border border-slate-600/80 text-white hover:border-amber-400 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
          >
            {muted ? (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="إيقاف مؤقت [P]"
            className="pointer-events-auto w-11 h-11 rounded-xl flex items-center justify-center border border-slate-600/80 text-white hover:border-amber-400 transition-colors cursor-pointer"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom Perimeter Clusters */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Right (RTL): Hoverboard quick trigger */}
        <button
          type="button"
          tabIndex={-1}
          disabled={hud.hoverboardsStock <= 0 || hud.hoverboardTimer > 0 || hud.jetpackTimer > 0}
          onClick={(e) => {
            e.currentTarget.blur();
            onActivateHoverboard();
          }}
          aria-label="تفعيل لوح التزلج [H]"
          className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-600/90 text-white disabled:opacity-45 hover:border-orange-400 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5 text-orange-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="9" width="18" height="6" rx="3" />
            <path d="M7 15v2M17 15v2" />
          </svg>
          <span className="text-sm font-bold whitespace-nowrap">لوح التزلج [H]</span>
          <span className="font-numeric text-base font-black text-orange-300">
            {hud.hoverboardsStock}
          </span>
        </button>

        {/* Bottom-Left (RTL): Active Powerup Bars */}
        <div className="flex flex-col gap-2 w-48 md:w-56">
          {powerups.map((pu) => {
            const pct = Math.max(4, Math.min(100, (pu.timer / pu.max) * 100));
            return (
              <div
                key={pu.key}
                className="px-3 py-1.5 rounded-lg border border-slate-700"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
              >
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="text-white">{pu.label}</span>
                  <span className="font-numeric text-slate-300">
                    {pu.timer.toFixed(1)}s
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: pu.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
