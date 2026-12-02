import React, { useState, useEffect } from 'react';
import { Edit2, Check, Hourglass } from 'lucide-react';
import { Player } from '../types/billiards';
import { BilliardBall } from './BilliardBall';
import { getTopHighRuns } from '../utils/storage';

interface PlayerCardProps {
  player: Player;
  playerIndex: 0 | 1;
  isActive: boolean;
  isStarter: boolean;
  targetPoints: number;
  totalInnings: number;
  onUpdateName: (newName: string) => void;
  onToggleBall: () => void;
  disabled?: boolean;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  playerIndex,
  isActive,
  isStarter,
  targetPoints,
  totalInnings,
  onUpdateName,
  onToggleBall,
  disabled = false,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState(player.name);

  useEffect(() => {
    if (!isEditingName) {
      setEditNameValue(player.name);
    }
  }, [player.name, isEditingName]);

  const isWhite = player.ballColor === 'white';

  const handleSaveName = () => {
    if (editNameValue.trim()) {
      onUpdateName(editNameValue.trim());
    } else {
      setEditNameValue(player.name);
    }
    setIsEditingName(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSaveName();
    } else if (e.key === 'Escape') {
      setEditNameValue(player.name);
      setIsEditingName(false);
    }
  };

  // Calculate General Average over completed innings
  const inningsCount = Math.max(player.innings.length, 1);
  const average = (player.score / inningsCount).toFixed(3);
  const [top1HighRun, top2HighRun] = getTopHighRuns(player.innings, player.highRun);

  // Points needed to win
  const pointsRemaining = Math.max(0, targetPoints - player.score);

  // Ball-specific styling themes
  const theme = isWhite
    ? {
        cardBgActive:
          'bg-gradient-to-b from-slate-900/95 via-slate-950/95 to-slate-900/95 border-slate-300/90 shadow-[0_0_45px_rgba(255,255,255,0.18)] ring-2 ring-white/60',
        cardBgInactive:
          'bg-slate-950/80 border-slate-800/80 hover:border-slate-700/80',
        headerBorder: 'border-slate-800/80',
        ballBadgeText: 'BEYAZ TOP',
        ballBadgeClass:
          'text-slate-200 bg-slate-800/80 border border-slate-700/80',
        activeTurnBadge:
          'text-white bg-white/10 border border-white/50 shadow-[0_0_15px_rgba(255,255,255,0.25)]',
        activeTurnDot: 'bg-white shadow-[0_0_8px_#ffffff]',
        scoreColor: 'text-white drop-shadow-[0_0_25px_rgba(255,255,255,0.3)]',
        scoreShadow: isActive ? '0 0 40px rgba(255, 255, 255, 0.45)' : 'none',
        metricsBg: 'bg-slate-900/60 border-slate-800/80',
        metricHighlight: 'text-slate-100',
        runHighlight: 'text-white',
        timeoutPill: 'bg-slate-200 shadow-[0_0_6px_rgba(255,255,255,0.6)]',
        nameHover: 'hover:text-slate-200',
        accentGlowBar: 'from-slate-400 via-white to-slate-400',
      }
    : {
        cardBgActive:
          'bg-gradient-to-b from-[#1c1809]/95 via-neutral-950/95 to-[#1c1809]/95 border-amber-400/90 shadow-[0_0_45px_rgba(245,158,11,0.22)] ring-2 ring-amber-400/60',
        cardBgInactive:
          'bg-[#121008]/80 border-amber-950/60 hover:border-amber-900/60',
        headerBorder: 'border-amber-950/80',
        ballBadgeText: 'SARI TOP',
        ballBadgeClass:
          'text-amber-300 bg-amber-950/60 border border-amber-700/60',
        activeTurnBadge:
          'text-amber-300 bg-amber-950/80 border border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.3)]',
        activeTurnDot: 'bg-amber-400 shadow-[0_0_8px_#facc15]',
        scoreColor: 'text-amber-300 drop-shadow-[0_0_25px_rgba(245,158,11,0.4)]',
        scoreShadow: isActive ? '0 0 40px rgba(250, 204, 21, 0.5)' : 'none',
        metricsBg: 'bg-amber-950/30 border-amber-900/50',
        metricHighlight: 'text-amber-400',
        runHighlight: 'text-amber-300',
        timeoutPill: 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.6)]',
        nameHover: 'hover:text-amber-400',
        accentGlowBar: 'from-amber-500 via-yellow-300 to-amber-500',
      };

  return (
    <div
      className={`relative flex flex-col justify-between rounded-3xl p-4 sm:p-5 lg:p-7 xl:p-8 transition-all duration-300 border overflow-hidden flex-1 ${
        isActive ? theme.cardBgActive : theme.cardBgInactive
      }`}
    >
      {/* Top ambient color strip */}
      <div
        className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${theme.accentGlowBar} ${
          isActive ? 'opacity-100' : 'opacity-40'
        }`}
      />

      {/* Top Header: Player Name, Ball Color Badge, Starter indicator */}
      <div className={`flex items-center justify-between gap-3 border-b ${theme.headerBorder} pb-4`}>
        {/* Name with inline edit */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {isEditingName ? (
            <div className="flex items-center gap-1.5 w-full max-w-xs">
              <input
                type="text"
                value={editNameValue}
                onChange={(e) => setEditNameValue(e.target.value)}
                onKeyDown={handleKeyDown}
                onBlur={handleSaveName}
                autoFocus
                className={`w-full bg-neutral-900 text-white font-semibold text-lg px-3 py-1 rounded-lg border ${
                  isWhite ? 'border-slate-500 focus:border-white' : 'border-amber-600 focus:border-amber-400'
                } focus:outline-none`}
              />
              <button
                onClick={handleSaveName}
                className={`p-1.5 rounded-lg text-neutral-950 font-bold ${
                  isWhite ? 'bg-white hover:bg-slate-200' : 'bg-amber-400 hover:bg-amber-300'
                }`}
              >
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 group min-w-0">
              <h2
                onClick={() => setIsEditingName(true)}
                className={`text-2xl md:text-3xl font-extrabold tracking-tight text-white truncate cursor-pointer ${theme.nameHover} transition-colors`}
                title="İsmi düzenlemek için tıklayın"
              >
                {player.name}
              </h2>
              <button
                onClick={() => setIsEditingName(true)}
                className="opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-white transition-opacity p-1"
                aria-label="Oyuncu ismini düzenle"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Starter Tag & Ball badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Ball type tag */}
          <span
            className={`text-[11px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-md ${theme.ballBadgeClass}`}
          >
            {theme.ballBadgeText}
          </span>

          {isStarter && (
            <span className="text-[10px] font-semibold tracking-wider uppercase text-neutral-400 border border-neutral-700/60 bg-neutral-800/70 px-2 py-0.5 rounded-md">
              Açılış
            </span>
          )}

          {/* Interactive Ball Toggle */}
          <button
            onClick={onToggleBall}
            title={`Top: ${isWhite ? 'Beyaz' : 'Sarı'} (Rengi değiştirmek için tıklayın)`}
            className="flex items-center p-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer group"
          >
            <BilliardBall
              type={player.ballColor}
              hasDots={player.hasDots}
              size="lg"
              glow={isActive}
            />
          </button>
        </div>
      </div>

      {/* Main Score & Big Digits */}
      <div className="my-auto py-6 flex flex-col items-center justify-center">
        {/* Active turn badge */}
        <div className="h-8 flex items-center justify-center mb-2">
          {isActive ? (
            <span
              className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider px-4 py-1 rounded-full animate-pulse ${theme.activeTurnBadge}`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${theme.activeTurnDot}`} />
              Vuruş Sırası
            </span>
          ) : (
            <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Bekliyor</span>
          )}
        </div>

        {/* Giant Score Display */}
        <div className="relative group select-none my-2">
          <span
            className={`font-scoreboard text-8xl sm:text-9xl md:text-[7.5rem] lg:text-[10.5rem] xl:text-[13rem] leading-none font-black tracking-tight tabular-nums transition-colors ${theme.scoreColor}`}
            style={{ textShadow: theme.scoreShadow }}
          >
            {player.score}
          </span>
        </div>

        {/* Target distance subtitle */}
        <div className="flex items-center gap-3 text-sm font-semibold text-neutral-400 mt-2">
          <span>
            Kalan: <strong className="text-neutral-100 font-bold">{pointsRemaining}</strong>
          </span>
          <span className="text-neutral-600">·</span>
          <span>
            Hedef: <strong className="text-neutral-100 font-bold">{targetPoints}</strong>
          </span>
        </div>
      </div>

      {/* Secondary Metrics Bar: Inning Run, High Run, Average, Timeouts */}
      <div className={`grid grid-cols-4 gap-2 p-3.5 rounded-2xl border ${theme.metricsBg}`}>
        {/* Current Inning Run */}
        <div className="flex flex-col items-center justify-center border-r border-neutral-800/60 pr-1">
          <span className="text-[10px] md:text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Seri
          </span>
          <span
            className={`font-scoreboard text-2xl md:text-3xl font-extrabold tabular-nums ${
              player.currentRun > 0 ? theme.runHighlight : 'text-neutral-400'
            }`}
          >
            +{player.currentRun}
          </span>
        </div>

        {/* Top 2 High Runs (HR1 / HR2) */}
        <div className="flex flex-col items-center justify-center border-r border-neutral-800/60 pr-1">
          <span className="text-[10px] md:text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            E.Y. 2 Seri
          </span>
          <div
            className="flex items-baseline justify-center gap-1 font-scoreboard tabular-nums"
            title={`1. En Yüksek Seri: ${top1HighRun} · 2. En Yüksek Seri: ${top2HighRun}`}
          >
            <span className="text-2xl md:text-3xl font-bold text-neutral-100">
              {top1HighRun}
            </span>
            <span className="text-neutral-500 text-lg md:text-xl font-semibold">/</span>
            <span className="text-xl md:text-2xl font-bold text-neutral-300">
              {top2HighRun}
            </span>
          </div>
        </div>

        {/* General Average */}
        <div className="flex flex-col items-center justify-center border-r border-neutral-800/60 pr-1">
          <span className="text-[10px] md:text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Ortalama
          </span>
          <span className={`font-scoreboard text-xl md:text-2xl font-bold tabular-nums ${theme.metricHighlight}`}>
            {average}
          </span>
        </div>

        {/* Timeouts */}
        <div className="flex flex-col items-center justify-center">
          <span className="text-[10px] md:text-[11px] font-semibold uppercase tracking-wider text-neutral-400 flex items-center gap-0.5">
            <Hourglass className="w-2.5 h-2.5" />
            Mola
          </span>
          <div className="flex items-center gap-1 mt-1">
            {Array.from({ length: 3 }).map((_, i) => (
              <span
                key={i}
                className={`w-2.5 h-4 rounded-sm transition-colors ${
                  i < player.timeoutsLeft
                    ? theme.timeoutPill
                    : 'bg-neutral-800 border border-neutral-700/50'
                }`}
                title={`Kalan Mola: ${player.timeoutsLeft}`}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
