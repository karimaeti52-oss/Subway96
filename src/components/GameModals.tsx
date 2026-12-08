import { HudSnapshot } from '../game/SubwayScene';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onTitle,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(6, 10, 20, 0.72)' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
        className="w-full max-w-md rounded-2xl border border-slate-700 p-7 flex flex-col gap-6 shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.96)' }}
      >
        <h2 id="pause-title" className="text-2xl font-black text-white text-center">
          اللعبة متوقفة مؤقتاً
        </h2>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
            <div className="text-xs text-slate-400 font-bold">النتيجة الحالية</div>
            <div className="font-numeric text-2xl font-black text-white mt-0.5">
              {Math.round(hud.score).toLocaleString('en-US')}
            </div>
          </div>
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
            <div className="text-xs text-slate-400 font-bold">عملات الجولة</div>
            <div className="font-numeric text-2xl font-black text-amber-300 mt-0.5">
              {Math.round(hud.runCoins)}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg transition-colors cursor-pointer"
          >
            استئناف اللعب
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold transition-colors cursor-pointer"
          >
            إعادة المحاولة
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full py-3 rounded-xl bg-transparent hover:bg-slate-800/60 border border-slate-700 text-slate-300 font-bold transition-colors cursor-pointer"
          >
            القائمة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  bestScore: number;
  isNewRecord: boolean;
  onRestart: () => void;
  onOpenShop: () => void;
  onTitle: () => void;
}

export function GameOverModal({
  hud,
  bestScore,
  isNewRecord,
  onRestart,
  onOpenShop,
  onTitle,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(6, 10, 20, 0.76)' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="w-full max-w-md rounded-2xl border border-slate-700 p-7 flex flex-col gap-5 shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.97)' }}
      >
        <div className="text-center">
          <h2 id="gameover-title" className="text-3xl font-black text-white">
            انتهت الجولة
          </h2>
          {hud.deathReason && (
            <p className="text-sm text-rose-300 font-bold mt-1">
              {hud.deathReason}
            </p>
          )}
          {isNewRecord && (
            <p className="text-sm text-amber-300 font-black mt-1">
              رقم قياسي جديد!
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
            <div className="text-xs text-slate-400 font-bold">النتيجة</div>
            <div className="font-numeric text-xl font-black text-white mt-0.5">
              {Math.round(hud.score).toLocaleString('en-US')}
            </div>
          </div>
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
            <div className="text-xs text-slate-400 font-bold">الأفضل</div>
            <div className="font-numeric text-xl font-black text-amber-300 mt-0.5">
              {Math.round(bestScore).toLocaleString('en-US')}
            </div>
          </div>
          <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
            <div className="text-xs text-slate-400 font-bold">العملات</div>
            <div className="font-numeric text-xl font-black text-amber-300 mt-0.5">
              +{Math.round(hud.runCoins)}
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-slate-400 font-bold">
          المسافة المقطوعة:{' '}
          <span className="font-numeric text-slate-200">
            {Math.round(hud.distance)}m
          </span>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-lg shadow-[0_4px_0_#b45309] transition-all cursor-pointer"
          >
            العب مجدداً
          </button>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onOpenShop}
              className="py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-bold text-sm transition-colors cursor-pointer"
            >
              المتجر والشخصيات
            </button>
            <button
              type="button"
              onClick={onTitle}
              className="py-3 rounded-xl bg-transparent hover:bg-slate-800/60 border border-slate-700 text-slate-300 font-bold text-sm transition-colors cursor-pointer"
            >
              القائمة الرئيسية
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
