import React, { useState } from 'react';
import { X, Award, Plus, ArrowRight, RotateCcw } from 'lucide-react';
import { MatchState, Player } from '../types/billiards';
import { BilliardBall } from './BilliardBall';
import { sounds } from '../utils/sound';

interface ShootoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: MatchState;
  onFinishShootout: (winnerIndex: 0 | 1) => void;
}

export const ShootoutModal: React.FC<ShootoutModalProps> = ({
  isOpen,
  onClose,
  match,
  onFinishShootout,
}) => {
  const [round, setRound] = useState(1);
  const [activePlayer, setActivePlayer] = useState<0 | 1>(0);
  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [roundsHistory, setRoundsHistory] = useState<Array<{ round: number; p1: number; p2: number }>>([]);

  if (!isOpen) return null;

  const p1 = match.players[0];
  const p2 = match.players[1];

  const handleAddPoint = (delta: number) => {
    sounds.playBallHit();
    setScores((prev) => {
      const next: [number, number] = [...prev];
      next[activePlayer] = Math.max(0, next[activePlayer] + delta);
      return next;
    });
  };

  const handleEndTurn = () => {
    sounds.playSwitchTurn();
    if (activePlayer === 0) {
      // Switch to Player 2
      setActivePlayer(1);
    } else {
      // Both finished this shootout round
      const newRoundHistory = { round, p1: scores[0], p2: scores[1] };
      setRoundsHistory((prev) => [...prev, newRoundHistory]);

      if (scores[0] > scores[1]) {
        // Player 1 won
        onFinishShootout(0);
      } else if (scores[1] > scores[0]) {
        // Player 2 won
        onFinishShootout(1);
      } else {
        // Still tied! Next sudden-death shootout round
        setRound((r) => r + 1);
        setActivePlayer(0);
        setScores([0, 0]);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-6 text-neutral-100 text-center">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center mb-3">
          <Award className="w-6 h-6" />
        </div>

        <h2 className="text-2xl font-black text-white">Penaltı Atışları (Uzatma)</h2>
        <p className="text-xs text-neutral-400 mt-1">
          Açılış pozisyonundan başlanır. Kaçırana kadar devam eder. ({round}. Tur)
        </p>

        {/* Current Round Duel */}
        <div className="grid grid-cols-2 gap-4 my-6">
          {/* Player 1 */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              activePlayer === 0
                ? 'bg-neutral-950 border-emerald-500 ring-2 ring-emerald-500/30'
                : 'bg-neutral-950/60 border-neutral-800 opacity-60'
            }`}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <BilliardBall type={p1.ballColor} size="xs" />
              <span className="text-xs font-bold text-white truncate max-w-[120px]">
                {p1.name}
              </span>
            </div>
            <div className="font-scoreboard text-6xl font-black text-white my-2">
              {scores[0]}
            </div>
            {activePlayer === 0 ? (
              <div className="space-y-2 mt-3">
                <button
                  onClick={() => handleAddPoint(1)}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-1 shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>+1 Sayı</span>
                </button>
                <button
                  onClick={handleEndTurn}
                  className="w-full py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200"
                >
                  Kaçırdı (Bitir)
                </button>
              </div>
            ) : (
              <span className="text-xs text-neutral-500">
                {activePlayer === 1 ? 'Tamamladı' : 'Sırasını Bekliyor'}
              </span>
            )}
          </div>

          {/* Player 2 */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              activePlayer === 1
                ? 'bg-neutral-950 border-emerald-500 ring-2 ring-emerald-500/30'
                : 'bg-neutral-950/60 border-neutral-800 opacity-60'
            }`}
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <BilliardBall type={p2.ballColor} size="xs" />
              <span className="text-xs font-bold text-white truncate max-w-[120px]">
                {p2.name}
              </span>
            </div>
            <div className="font-scoreboard text-6xl font-black text-white my-2">
              {scores[1]}
            </div>
            {activePlayer === 1 ? (
              <div className="space-y-2 mt-3">
                <button
                  onClick={() => handleAddPoint(1)}
                  className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-1 shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>+1 Sayı</span>
                </button>
                <button
                  onClick={handleEndTurn}
                  className="w-full py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200"
                >
                  Kaçırdı (Sonuçlandır)
                </button>
              </div>
            ) : (
              <span className="text-xs text-neutral-500">
                {activePlayer === 0 ? 'Sırasını Bekliyor' : 'Tamamladı'}
              </span>
            )}
          </div>
        </div>

        {/* Previous rounds table */}
        {roundsHistory.length > 0 && (
          <div className="my-3 text-xs bg-neutral-950/50 p-2.5 rounded-xl border border-neutral-800 text-neutral-400">
            <span className="font-semibold text-neutral-300 block mb-1">Önceki Turlar:</span>
            {roundsHistory.map((r, i) => (
              <div key={i} className="flex justify-between py-0.5">
                <span>{r.round}. Tur</span>
                <span className="font-scoreboard text-sm text-white">
                  {r.p1} - {r.p2}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
