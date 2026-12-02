import React, { useState } from 'react';
import { X, Printer, Edit2, Check, Download, TrendingUp } from 'lucide-react';
import { MatchState } from '../types/billiards';
import { BilliardBall } from './BilliardBall';
import { getTopHighRuns } from '../utils/storage';

interface MatchSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  match: MatchState;
  onUpdateInningScore?: (playerIndex: 0 | 1, inningIdx: number, newScore: number) => void;
}

export const MatchSheetModal: React.FC<MatchSheetModalProps> = ({
  isOpen,
  onClose,
  match,
  onUpdateInningScore,
}) => {
  const [editingCell, setEditingCell] = useState<{
    playerIndex: 0 | 1;
    inningIdx: number;
    value: string;
  } | null>(null);

  if (!isOpen) return null;

  const p1 = match.players[0];
  const p2 = match.players[1];

  // Number of innings to display
  const maxInningsRecorded = Math.max(
    p1.innings.length,
    p2.innings.length,
    match.currentInning - 1,
    1
  );

  // Progressive totals calculation
  const p1Progressive: number[] = [];
  let sum1 = 0;
  p1.innings.forEach((pts) => {
    sum1 += pts;
    p1Progressive.push(sum1);
  });

  const p2Progressive: number[] = [];
  let sum2 = 0;
  p2.innings.forEach((pts) => {
    sum2 += pts;
    p2Progressive.push(sum2);
  });

  const p1Avg = (p1.score / Math.max(p1.innings.length, 1)).toFixed(3);
  const p2Avg = (p2.score / Math.max(p2.innings.length, 1)).toFixed(3);
  const [p1Top1, p1Top2] = getTopHighRuns(p1.innings, p1.highRun);
  const [p2Top1, p2Top2] = getTopHighRuns(p2.innings, p2.highRun);

  const handlePrint = () => {
    window.print();
  };

  const handleSaveEdit = () => {
    if (!editingCell || !onUpdateInningScore) return;
    const parsed = parseInt(editingCell.value, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      onUpdateInningScore(editingCell.playerIndex, editingCell.inningIdx, parsed);
    }
    setEditingCell(null);
  };

  const isP1White = p1.ballColor === 'white';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl p-6 md:p-8 my-8 text-neutral-100 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-neutral-800">
          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-emerald-400" />
              <span>Resmi Karşılaşma ve İsteka Dökümü</span>
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              {match.settings.title} · Hedef: {match.settings.targetPoints} Sayı
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Yazdır veya PDF Kaydet"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">Yazdır / PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Metric Cards with Ball Theming */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
          {/* Player 1 Card */}
          <div
            className={`p-3 rounded-2xl border ${
              isP1White
                ? 'bg-slate-950/80 border-slate-700/80 text-white'
                : 'bg-[#181408]/80 border-amber-900/80 text-amber-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider truncate">
                {p1.name}
              </span>
              <BilliardBall type={p1.ballColor} size="xs" />
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-scoreboard text-3xl font-extrabold ${
                  isP1White ? 'text-white' : 'text-amber-300'
                }`}
              >
                {p1.score}
              </span>
              <span className="text-xs text-neutral-400">
                Ort: <strong className={isP1White ? 'text-slate-200' : 'text-amber-400'}>{p1Avg}</strong>
              </span>
            </div>
            <div className="text-[11px] text-neutral-400 mt-1">
              E.Y. 2 Seri: <strong className={isP1White ? 'text-white' : 'text-amber-300'}>{p1Top1} / {p1Top2}</strong>
            </div>
          </div>

          {/* Player 2 Card */}
          <div
            className={`p-3 rounded-2xl border ${
              !isP1White
                ? 'bg-slate-950/80 border-slate-700/80 text-white'
                : 'bg-[#181408]/80 border-amber-900/80 text-amber-300'
            }`}
          >
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider truncate">
                {p2.name}
              </span>
              <BilliardBall type={p2.ballColor} size="xs" />
            </div>
            <div className="flex items-baseline gap-2">
              <span
                className={`font-scoreboard text-3xl font-extrabold ${
                  !isP1White ? 'text-white' : 'text-amber-300'
                }`}
              >
                {p2.score}
              </span>
              <span className="text-xs text-neutral-400">
                Ort: <strong className={!isP1White ? 'text-slate-200' : 'text-amber-400'}>{p2Avg}</strong>
              </span>
            </div>
            <div className="text-[11px] text-neutral-400 mt-1">
              E.Y. 2 Seri: <strong className={!isP1White ? 'text-white' : 'text-amber-300'}>{p2Top1} / {p2Top2}</strong>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-neutral-950/60 border border-neutral-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Toplam İsteka
            </span>
            <div className="font-scoreboard text-3xl font-extrabold text-white mt-1">
              {maxInningsRecorded}
            </div>
            <div className="text-[11px] text-neutral-400 mt-1">
              {match.status === 'finished' ? 'Maç Tamamlandı' : 'Maç Devam Ediyor'}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-neutral-950/60 border border-neutral-800">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Genel Ortalama
            </span>
            <div className="font-scoreboard text-3xl font-extrabold text-emerald-400 mt-1">
              {(
                (p1.score + p2.score) /
                Math.max(p1.innings.length + p2.innings.length, 1)
              ).toFixed(3)}
            </div>
            <div className="text-[11px] text-neutral-400 mt-1">Toplam Sayı: {p1.score + p2.score}</div>
          </div>
        </div>

        {/* Inning-by-Inning Table */}
        <div className="flex-1 overflow-y-auto border border-neutral-800 rounded-2xl bg-neutral-950/40">
          <table className="w-full text-left border-collapse text-xs md:text-sm">
            <thead className="sticky top-0 bg-neutral-900 border-b border-neutral-800 z-10 text-neutral-300 font-semibold">
              <tr>
                <th className="py-2.5 px-3 text-center w-16">İsteka</th>
                <th
                  className={`py-2.5 px-3 text-center border-l border-neutral-800/80 ${
                    isP1White ? 'bg-slate-900/90 text-white' : 'bg-amber-950/60 text-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <BilliardBall type={p1.ballColor} size="xs" />
                    <span>{p1.name} (Seri)</span>
                  </div>
                </th>
                <th
                  className={`py-2.5 px-3 text-center ${
                    isP1White ? 'bg-slate-900/60 text-slate-200' : 'bg-amber-950/40 text-amber-200'
                  }`}
                >
                  Toplam
                </th>
                <th
                  className={`py-2.5 px-3 text-center border-l border-neutral-800/80 ${
                    !isP1White ? 'bg-slate-900/90 text-white' : 'bg-amber-950/60 text-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <BilliardBall type={p2.ballColor} size="xs" />
                    <span>{p2.name} (Seri)</span>
                  </div>
                </th>
                <th
                  className={`py-2.5 px-3 text-center ${
                    !isP1White ? 'bg-slate-900/60 text-slate-200' : 'bg-amber-950/40 text-amber-200'
                  }`}
                >
                  Toplam
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/60 font-scoreboard text-base tabular-nums">
              {Array.from({ length: maxInningsRecorded }).map((_, idx) => {
                const inningNum = idx + 1;
                const p1Run = p1.innings[idx];
                const p1Tot = p1Progressive[idx];
                const p2Run = p2.innings[idx];
                const p2Tot = p2Progressive[idx];

                return (
                  <tr
                    key={inningNum}
                    className="hover:bg-neutral-800/30 transition-colors"
                  >
                    {/* Inning Number */}
                    <td className="py-2 px-3 text-center font-bold text-neutral-400 bg-neutral-900/20">
                      {inningNum}
                    </td>

                    {/* Player 1 Run (Editable) */}
                    <td className="py-2 px-3 text-center border-l border-neutral-800/60">
                      {editingCell?.playerIndex === 0 && editingCell.inningIdx === idx ? (
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="50"
                            value={editingCell.value}
                            onChange={(e) =>
                              setEditingCell({ ...editingCell, value: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit();
                              if (e.key === 'Escape') setEditingCell(null);
                            }}
                            autoFocus
                            className="w-14 text-center bg-neutral-800 text-white font-bold text-base rounded px-1 py-0.5 border border-emerald-500"
                          />
                          <button
                            onClick={handleSaveEdit}
                            className="p-1 text-emerald-400 hover:text-emerald-300"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-1 group">
                          <span
                            className={
                              p1Run !== undefined && p1Run > 0
                                ? 'font-bold text-emerald-400'
                                : 'text-neutral-500'
                            }
                          >
                            {p1Run !== undefined ? p1Run : '-'}
                          </span>
                          {onUpdateInningScore && p1Run !== undefined && (
                            <button
                              onClick={() =>
                                setEditingCell({
                                  playerIndex: 0,
                                  inningIdx: idx,
                                  value: p1Run.toString(),
                                })
                              }
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 hover:text-white"
                              title="Düzelt"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Player 1 Cumulative Total */}
                    <td className="py-2 px-3 text-center font-bold text-white bg-neutral-900/10">
                      {p1Tot !== undefined ? p1Tot : '-'}
                    </td>

                    {/* Player 2 Run (Editable) */}
                    <td className="py-2 px-3 text-center border-l border-neutral-800/60">
                      {editingCell?.playerIndex === 1 && editingCell.inningIdx === idx ? (
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="50"
                            value={editingCell.value}
                            onChange={(e) =>
                              setEditingCell({ ...editingCell, value: e.target.value })
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveEdit();
                              if (e.key === 'Escape') setEditingCell(null);
                            }}
                            autoFocus
                            className="w-14 text-center bg-neutral-800 text-white font-bold text-base rounded px-1 py-0.5 border border-emerald-500"
                          />
                          <button
                            onClick={handleSaveEdit}
                            className="p-1 text-emerald-400 hover:text-emerald-300"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-1 group">
                          <span
                            className={
                              p2Run !== undefined && p2Run > 0
                                ? 'font-bold text-amber-400'
                                : 'text-neutral-500'
                            }
                          >
                            {p2Run !== undefined ? p2Run : '-'}
                          </span>
                          {onUpdateInningScore && p2Run !== undefined && (
                            <button
                              onClick={() =>
                                setEditingCell({
                                  playerIndex: 1,
                                  inningIdx: idx,
                                  value: p2Run.toString(),
                                })
                              }
                              className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 hover:text-white"
                              title="Düzelt"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>

                    {/* Player 2 Cumulative Total */}
                    <td className="py-2 px-3 text-center font-bold text-white bg-neutral-900/10">
                      {p2Tot !== undefined ? p2Tot : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between text-xs text-neutral-400 pt-3 border-t border-neutral-800 mt-3">
          <span>* İsteka sayılarını düzeltmek için üzerine gelin ve kalem simgesine tıklayın.</span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-semibold transition-colors"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
};
