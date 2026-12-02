import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, Award, RotateCcw, FileText, ArrowRight, X } from 'lucide-react';
import { MatchState } from '../types/billiards';
import { BilliardBall } from './BilliardBall';
import { sounds } from '../utils/sound';
import { getTopHighRuns } from '../utils/storage';

interface WinnerModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: MatchState;
  onStartRematch: () => void;
  onOpenScoresheet: () => void;
  onStartShootout: () => void;
}

export const WinnerModal: React.FC<WinnerModalProps> = ({
  isOpen,
  onClose,
  match,
  onStartRematch,
  onOpenScoresheet,
  onStartShootout,
}) => {
  const winnerIndex = match.winnerIndex;
  const isDraw = match.isDraw;

  useEffect(() => {
    if (isOpen) {
      sounds.playVictoryFanfare();
      if (!isDraw && winnerIndex !== null) {
        // Confetti explosion
        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#10b981', '#facc15', '#ffffff', '#ef4444'],
          });
          setTimeout(() => {
            confetti({
              particleCount: 50,
              angle: 60,
              spread: 55,
              origin: { x: 0 },
            });
            confetti({
              particleCount: 50,
              angle: 120,
              spread: 55,
              origin: { x: 1 },
            });
          }, 300);
        } catch {
          // ignore
        }
      }
    }
  }, [isOpen, isDraw, winnerIndex]);

  if (!isOpen) return null;

  const winner = winnerIndex !== null ? match.players[winnerIndex] : null;
  const p1 = match.players[0];
  const p2 = match.players[1];

  const p1Avg = (p1.score / Math.max(p1.innings.length, 1)).toFixed(3);
  const p2Avg = (p2.score / Math.max(p2.innings.length, 1)).toFixed(3);
  const [p1Top1, p1Top2] = getTopHighRuns(p1.innings, p1.highRun);
  const [p2Top1, p2Top2] = getTopHighRuns(p2.innings, p2.highRun);
  const totalInnings = Math.max(p1.innings.length, p2.innings.length, 1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-6 md:p-8 text-neutral-100 text-center animate-in fade-in zoom-in-95 duration-200">
        {/* Close */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Trophy icon */}
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center mb-4 shadow-[0_0_30px_rgba(245,158,11,0.2)]">
          <Trophy className="w-8 h-8" />
        </div>

        {/* Title */}
        {isDraw ? (
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
              Karşılaşma Berabere Bitti!
            </h2>
            <p className="text-sm text-neutral-400 mt-1">
              Eşitleme istekası sonucunda skor eşitlendi ({p1.score} - {p2.score})
            </p>
          </div>
        ) : winner ? (
          <div>
            <div className="flex items-center justify-center gap-2 mb-1">
              <BilliardBall type={winner.ballColor} hasDots={winner.hasDots} size="sm" />
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                Maçın Galibi
              </span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">
              {winner.name}
            </h2>
            <p className="text-sm text-neutral-400 mt-1">
              {match.settings.title} Karşılaşması Tamamlandı
            </p>
          </div>
        ) : (
          <h2 className="text-2xl font-bold text-white">Karşılaşma Sona Erdi</h2>
        )}

        {/* Final Scoreboard Box */}
        <div className="my-6 p-4 rounded-2xl bg-neutral-950/80 border border-neutral-800">
          <div className="flex items-center justify-around">
            {/* Player 1 */}
            <div className="flex flex-col items-center">
              <span className="text-xs font-semibold text-neutral-300 max-w-[120px] truncate">
                {p1.name}
              </span>
              <span className="font-scoreboard text-5xl font-black text-white my-1 tabular-nums">
                {p1.score}
              </span>
              <span className="text-[11px] text-neutral-400">
                Ort: <strong className="text-emerald-400">{p1Avg}</strong> · E.Y.:{' '}
                <strong className="text-amber-400">{p1Top1} / {p1Top2}</strong>
              </span>
            </div>

            <div className="text-xl font-bold text-neutral-600">-</div>

            {/* Player 2 */}
            <div className="flex flex-col items-center">
              <span className="text-xs font-semibold text-neutral-300 max-w-[120px] truncate">
                {p2.name}
              </span>
              <span className="font-scoreboard text-5xl font-black text-white my-1 tabular-nums">
                {p2.score}
              </span>
              <span className="text-[11px] text-neutral-400">
                Ort: <strong className="text-emerald-400">{p2Avg}</strong> · E.Y.:{' '}
                <strong className="text-amber-400">{p2Top1} / {p2Top2}</strong>
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-neutral-800/80 text-xs text-neutral-400 flex items-center justify-center gap-4">
            <span>Toplam İsteka: <strong className="text-white">{totalInnings}</strong></span>
            <span>·</span>
            <span>
              Maç Ortalaması:{' '}
              <strong className="text-emerald-400">
                {((p1.score + p2.score) / Math.max(p1.innings.length + p2.innings.length, 1)).toFixed(3)}
              </strong>
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5">
          {isDraw && (
            <button
              onClick={onStartShootout}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg shadow-amber-950/40"
            >
              <Award className="w-4 h-4" />
              <span>Penaltı Atışlarına Geç (Shootout)</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onOpenScoresheet}
              className="py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <FileText className="w-4 h-4" />
              <span>Maç Raporu</span>
            </button>

            <button
              onClick={onStartRematch}
              className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors shadow-md"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Rövanş / Yeni Maç</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
