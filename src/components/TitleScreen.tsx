import { SavedProgress } from '../game/types';

interface TitleScreenProps {
  progress: SavedProgress;
  onStart: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  progress,
  onStart,
  onOpenShop,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-6 md:p-10">
      {/* Subtle scrim on the right third for crisp Arabic typography contrast */}
      <div
        className="fixed inset-y-0 right-0 w-full md:w-[54%] pointer-events-none"
        style={{
          background:
            'linear-gradient(270deg, rgba(10, 15, 28, 0.84) 0%, rgba(10, 15, 28, 0.56) 62%, rgba(10, 15, 28, 0) 100%)',
        }}
      />

      {/* Top Row: Mute utility button on far left */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-6 text-sm text-slate-200 font-bold">
          <span>
            أفضل نتيجة:{' '}
            <strong className="font-numeric text-amber-300 text-base">
              {Math.round(progress.bestScore)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="10" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
              <circle cx="12" cy="12" r="6" fill="none" stroke="#fef08a" strokeWidth="1.5" />
            </svg>
            <strong className="font-numeric text-amber-300 text-base">
              {Math.round(progress.totalCoins)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-500">
            ·
          </span>
          <span>
            الألواح:{' '}
            <strong className="font-numeric text-sky-300 text-base">
              {progress.hoverboards}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={progress.muted ? 'تفعيل الصوت' : 'كتم الصوت'}
          className="pointer-events-auto w-11 h-11 rounded-xl flex items-center justify-center border border-slate-600/80 text-white hover:border-amber-400 transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
        >
          {progress.muted ? (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>
      </div>

      {/* Main Focal Title Lockup on Right Third (RTL) */}
      <div className="relative z-10 max-w-lg my-auto flex flex-col items-start gap-6">
        {/* Custom Inline SVG Subway Crest Emblem */}
        <svg
          viewBox="0 0 360 120"
          className="w-full max-w-[340px] h-auto overflow-visible"
          role="img"
          aria-label="شعار سباق المترو"
        >
          <defs>
            <filter id="emblem-shadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="5" stdDeviation="3" floodColor="#020617" floodOpacity="0.85" />
            </filter>
          </defs>
          <g filter="url(#emblem-shadow)">
            {/* Railway Wing Crest */}
            <path
              d="M16 26 L336 16 L348 86 L24 98 Z"
              fill="#0f172a"
              stroke="#f59e0b"
              strokeWidth="4"
              strokeLinejoin="round"
            />
            <path
              d="M28 36 L324 28 L334 76 L34 86 Z"
              fill="#1e293b"
            />
            {/* Speed accent bars */}
            <rect x="34" y="42" width="18" height="36" rx="3" fill="#ef4444" />
            <rect x="58" y="40" width="10" height="38" rx="3" fill="#facc15" />
            <text
              x="204"
              y="69"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="40"
              fontWeight="900"
              fontFamily="Cairo, sans-serif"
            >
              سباق المترو
            </text>
          </g>
        </svg>

        <p className="text-slate-200 text-base md:text-lg leading-relaxed max-w-md font-medium">
          انطلق بأقصى سرعة فوق مسارات السكك الحديدية، اقفز فوق القطارات المسرعة واجمع العملات الذهبية قبل أن يمسك بك المفتش.
        </p>

        {/* Primary & Secondary Actions (<= 3 menu actions) */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-4 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-9 py-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-0.5 text-slate-950 font-black text-xl shadow-[0_6px_0_#b45309] transition-all cursor-pointer whitespace-nowrap"
          >
            ابدأ الجري
          </button>

          <button
            type="button"
            onClick={onOpenShop}
            className="px-6 py-4 rounded-xl border-2 border-slate-500 hover:border-sky-400 text-white font-bold text-base transition-colors cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.9)' }}
          >
            المتجر والشخصيات
          </button>
        </div>
      </div>

      {/* Bottom Safe Margin: Single flat borderless inline control hint */}
      <div className="relative z-10 text-xs md:text-sm text-slate-300 font-medium tracking-wide">
        الأسهم أو WASD لتغيير المسار · مسافة للقفز · S للتدحرج · H لتفعيل لوح التزلج · Esc للإيقاف
      </div>
    </div>
  );
}
