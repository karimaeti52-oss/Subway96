import { useState } from 'react';
import { BOARD_SKINS, RUNNER_SKINS, SavedProgress } from '../game/types';

interface ShopModalProps {
  progress: SavedProgress;
  onClose: () => void;
  onBuyOrEquipSkin: (skinId: string) => void;
  onBuyOrEquipBoard: (boardId: string) => void;
  onBuyHoverboard: () => void;
  onUpgradePowerup: (kind: 'magnet' | 'jetpack' | 'multiplier') => void;
}

export function ShopModal({
  progress,
  onClose,
  onBuyOrEquipSkin,
  onBuyOrEquipBoard,
  onBuyHoverboard,
  onUpgradePowerup,
}: ShopModalProps) {
  const [tab, setTab] = useState<'runners' | 'boards' | 'upgrades'>('runners');

  const upgradeCost = (level: number) => 60 * level;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 10, 20, 0.8)' }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        className="w-full max-w-2xl rounded-2xl border border-slate-700 p-6 flex flex-col gap-5 shadow-2xl max-h-[90vh] overflow-y-auto"
        style={{ backgroundColor: 'rgba(15, 23, 42, 0.98)' }}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="shop-title" className="text-2xl font-black text-white">
            المتجر والشخصيات
          </h2>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-numeric text-lg font-black text-amber-300">
              <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
              </svg>
              {Math.round(progress.totalCoins)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المتجر"
              className="w-10 h-10 rounded-xl border border-slate-600 text-slate-200 hover:border-amber-400 flex items-center justify-center cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Interactive Tabs */}
        <div className="flex items-center gap-2 p-1 rounded-xl bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('runners')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              tab === 'runners'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            الشخصيات
          </button>
          <button
            type="button"
            onClick={() => setTab('boards')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              tab === 'boards'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            ألواح التزلج
          </button>
          <button
            type="button"
            onClick={() => setTab('upgrades')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${
              tab === 'upgrades'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            الترقيات والمعدات
          </button>
        </div>

        {tab === 'runners' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {RUNNER_SKINS.map((skin) => {
              const unlocked = progress.unlockedSkins.includes(skin.id);
              const equipped = progress.selectedSkinId === skin.id;
              const canAfford = progress.totalCoins >= skin.cost;
              const hex = `#${skin.jacketColor.toString(16).padStart(6, '0')}`;
              const accHex = `#${skin.accentColor.toString(16).padStart(6, '0')}`;

              return (
                <div
                  key={skin.id}
                  className="rounded-xl border border-slate-700 bg-slate-800/70 p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-xl border-2 shrink-0"
                      style={{ backgroundColor: hex, borderColor: accHex }}
                    />
                    <div>
                      <div className="font-bold text-white">{skin.nameAr}</div>
                      <div className="text-xs text-slate-400 font-bold">
                        {unlocked ? 'مفتوحة' : `${skin.cost} عملة`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onBuyOrEquipSkin(skin.id)}
                    className={`px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap cursor-pointer ${
                      equipped
                        ? 'bg-emerald-500 text-slate-950'
                        : unlocked
                          ? 'bg-slate-700 hover:bg-slate-600 text-white'
                          : canAfford
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? 'مجهّز' : unlocked ? 'اختيار' : 'شراء'}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'boards' && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-orange-500/40 bg-slate-800/80 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold text-white">
                  شراء لوح تزلج إضافي (الرصيد: <span className="font-numeric text-orange-300">{progress.hoverboards}</span>)
                </div>
                <div className="text-xs text-slate-400">
                  يحميك من اصطدام واحد أثناء الجري عند تفعيله بزر H
                </div>
              </div>
              <button
                type="button"
                disabled={progress.totalCoins < 30}
                onClick={onBuyHoverboard}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-sm whitespace-nowrap cursor-pointer"
              >
                +1 لوح (30 عملة)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BOARD_SKINS.map((board) => {
                const unlocked = progress.unlockedBoards.includes(board.id);
                const equipped = progress.selectedBoardId === board.id;
                const canAfford = progress.totalCoins >= board.cost;
                const hex = `#${board.deckColor.toString(16).padStart(6, '0')}`;
                const glowHex = `#${board.glowColor.toString(16).padStart(6, '0')}`;

                return (
                  <div
                    key={board.id}
                    className="rounded-xl border border-slate-700 bg-slate-800/70 p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-6 rounded-full border-2 shrink-0"
                        style={{ backgroundColor: hex, borderColor: glowHex }}
                      />
                      <div>
                        <div className="font-bold text-white">{board.nameAr}</div>
                        <div className="text-xs text-slate-400 font-bold">
                          {unlocked ? 'مفتوح' : `${board.cost} عملة`}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked && !canAfford}
                      onClick={() => onBuyOrEquipBoard(board.id)}
                      className={`px-4 py-2 rounded-lg text-sm font-bold whitespace-nowrap cursor-pointer ${
                        equipped
                          ? 'bg-emerald-500 text-slate-950'
                          : unlocked
                            ? 'bg-slate-700 hover:bg-slate-600 text-white'
                            : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {equipped ? 'مجهّز' : unlocked ? 'اختيار' : 'شراء'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'upgrades' && (
          <div className="flex flex-col gap-3">
            {[
              {
                key: 'magnet' as const,
                title: 'مغناطيس العملات',
                desc: 'يزيد مدة جذب العملات تلقائياً',
                level: progress.magnetLevel,
              },
              {
                key: 'jetpack' as const,
                title: 'الحقيبة النفاثة',
                desc: 'يطيل مدة التحليق فوق المسارات',
                level: progress.jetpackLevel,
              },
              {
                key: 'multiplier' as const,
                title: 'مضاعف النقاط ×2',
                desc: 'يمدد فترة مضاعفة النقاط أثناء الجري',
                level: progress.multiplierLevel,
              },
            ].map((item) => {
              const maxed = item.level >= 5;
              const cost = upgradeCost(item.level);
              const canAfford = !maxed && progress.totalCoins >= cost;
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-700 bg-slate-800/70 p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-bold text-white">
                      {item.title} · <span className="text-sky-300 font-numeric">Lv {item.level}/5</span>
                    </div>
                    <div className="text-xs text-slate-400">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    disabled={maxed || !canAfford}
                    onClick={() => onUpgradePowerup(item.key)}
                    className="px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-sm whitespace-nowrap cursor-pointer"
                  >
                    {maxed ? 'الحد الأقصى' : `ترقية (${cost})`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
