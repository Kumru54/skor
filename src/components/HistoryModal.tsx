import React from 'react';
import { X, History, Trash2, Trophy, Calendar } from 'lucide-react';
import { SavedMatchSummary } from '../types/billiards';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  history: SavedMatchSummary[];
  onDeleteMatch: (id: string) => void;
  onClearAll: () => void;
}

export const HistoryModal: React.FC<HistoryModalProps> = ({
  isOpen,
  onClose,
  history,
  onDeleteMatch,
  onClearAll,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-6 md:p-8 text-neutral-100 max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
          <div className="flex items-center gap-2.5">
            <History className="w-6 h-6 text-emerald-400" />
            <h2 className="text-xl font-bold tracking-tight text-white">Geçmiş Karşılaşmalar</h2>
          </div>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                onClick={onClearAll}
                className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-red-950/60 hover:text-red-400 text-xs font-semibold text-neutral-400 transition-colors"
              >
                Geçmişi Temizle
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto my-4 space-y-3 pr-1">
          {history.length === 0 ? (
            <div className="py-16 text-center text-neutral-500">
              <History className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">Henüz tamamlanmış kayıtlı bir karşılaşma bulunmuyor.</p>
              <p className="text-xs text-neutral-600 mt-1">
                Tamamlanan maçlar otomatik olarak buraya kaydedilir.
              </p>
            </div>
          ) : (
            history.map((m) => {
              const formattedDate = new Date(m.date).toLocaleDateString('tr-TR', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={m.id}
                  className="p-4 rounded-2xl bg-neutral-950/60 border border-neutral-800 hover:border-neutral-700 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-neutral-400 mb-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{formattedDate}</span>
                      <span>·</span>
                      <span className="text-neutral-300 font-medium truncate">{m.title}</span>
                      <span>·</span>
                      <span>Hedef: {m.targetPoints}</span>
                    </div>

                    {/* Match Score Row */}
                    <div className="flex items-center gap-4 my-1">
                      {/* Player 1 */}
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`text-sm font-bold truncate max-w-[130px] ${
                            m.winner === m.player1Name ? 'text-emerald-400' : 'text-neutral-200'
                          }`}
                        >
                          {m.player1Name}
                        </span>
                        <span className="font-scoreboard text-2xl font-black text-white">
                          {m.player1Score}
                        </span>
                      </div>

                      <span className="text-neutral-600 font-bold">-</span>

                      {/* Player 2 */}
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-scoreboard text-2xl font-black text-white">
                          {m.player2Score}
                        </span>
                        <span
                          className={`text-sm font-bold truncate max-w-[130px] ${
                            m.winner === m.player2Name ? 'text-emerald-400' : 'text-neutral-200'
                          }`}
                        >
                          {m.player2Name}
                        </span>
                      </div>
                    </div>

                    {/* Stats details */}
                    <div className="flex items-center gap-3 text-[11px] text-neutral-400 mt-1">
                      <span>İsteka: <strong className="text-neutral-200">{m.innings}</strong></span>
                      <span>·</span>
                      <span>
                        Ort: <strong className="text-neutral-200">{m.player1Average}</strong> vs{' '}
                        <strong className="text-neutral-200">{m.player2Average}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Seri: <strong className="text-amber-400">{m.player1HighRun}</strong> vs{' '}
                        <strong className="text-amber-400">{m.player2HighRun}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Winner / Delete */}
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 bg-amber-950/40 border border-amber-800/50 px-2.5 py-1 rounded-lg">
                      <Trophy className="w-3 h-3" />
                      <span>{m.winner}</span>
                    </span>

                    <button
                      onClick={() => onDeleteMatch(m.id)}
                      className="p-1.5 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-neutral-800 transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-neutral-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
