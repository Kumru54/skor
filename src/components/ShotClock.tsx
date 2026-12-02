import React, { useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { sounds } from '../utils/sound';

interface ShotClockProps {
  secondsLeft: number;
  maxSeconds: number;
  isRunning: boolean;
  isExtraTime: boolean;
  onTogglePlay?: () => void;
  soundEnabled: boolean;
}

export const ShotClock: React.FC<ShotClockProps> = ({
  secondsLeft,
  maxSeconds,
  isRunning,
  isExtraTime,
  onTogglePlay,
  soundEnabled,
}) => {
  const prevSecondsRef = useRef(secondsLeft);

  // Trigger audio beeps and buzzers at critical thresholds
  useEffect(() => {
    if (!isRunning || !soundEnabled) {
      prevSecondsRef.current = secondsLeft;
      return;
    }

    if (secondsLeft === 10 && prevSecondsRef.current === 11) {
      sounds.playWarningBeep();
    } else if (secondsLeft <= 5 && secondsLeft > 0 && prevSecondsRef.current === secondsLeft + 1) {
      sounds.playUrgentBeep();
    } else if (secondsLeft === 0 && prevSecondsRef.current === 1) {
      sounds.playBuzzer();
    }

    prevSecondsRef.current = secondsLeft;
  }, [secondsLeft, isRunning, soundEnabled]);

  const percentage = maxSeconds > 0 ? Math.min(100, Math.max(0, (secondsLeft / maxSeconds) * 100)) : 100;

  // Determine color theme based on urgency
  let strokeColor = '#10b981'; // emerald-500
  let textColorClass = 'text-emerald-400';
  let bgGlowClass = 'shadow-[0_0_25px_rgba(16,185,129,0.15)]';

  if (secondsLeft <= 5 && secondsLeft > 0) {
    strokeColor = '#ef4444'; // red-500
    textColorClass = 'text-red-500 animate-pulse-warning';
    bgGlowClass = 'shadow-[0_0_35px_rgba(239,68,68,0.45)] border-red-500/50';
  } else if (secondsLeft <= 10 && secondsLeft > 0) {
    strokeColor = '#f59e0b'; // amber-500
    textColorClass = 'text-amber-400';
    bgGlowClass = 'shadow-[0_0_25px_rgba(245,158,11,0.25)] border-amber-500/40';
  } else if (secondsLeft === 0) {
    strokeColor = '#dc2626';
    textColorClass = 'text-red-600';
    bgGlowClass = 'shadow-[0_0_35px_rgba(220,38,38,0.6)] border-red-600';
  }

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div
      onClick={onTogglePlay}
      className={`relative flex flex-col items-center justify-center p-4 rounded-3xl bg-neutral-900/90 border border-neutral-800 backdrop-blur-md transition-all duration-300 cursor-pointer group select-none ${bgGlowClass}`}
      title="Süreyi duraklatmak / devam ettirmek için tıklayın"
    >
      {/* Header bar */}
      <div className="flex items-center justify-between w-full px-1 mb-1">
        <span className="text-[11px] font-bold tracking-wider uppercase text-neutral-400 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-neutral-400" />
          Vuruş Süresi
        </span>
        {isExtraTime ? (
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-950/60 border border-amber-700/60 px-1.5 py-0.5 rounded">
            +Mola Süresi
          </span>
        ) : (
          <span className="text-[10px] font-medium text-neutral-500">
            {isRunning ? 'Çalışıyor' : 'Duraklatıldı'}
          </span>
        )}
      </div>

      {/* Large Circular Clock Graphic */}
      <div className="relative w-28 h-28 lg:w-36 lg:h-36 xl:w-40 xl:h-40 flex items-center justify-center my-2">
        <svg className="w-full h-full" style={{ transform: 'rotate(-90deg)' }} viewBox="0 0 136 136">
          {/* Background Track */}
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth="9"
          />
          {/* Progress Arc */}
          <circle
            cx="68"
            cy="68"
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth="9"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-300 ease-linear"
          />
        </svg>

        {/* Center Numbers */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className={`font-scoreboard text-5xl lg:text-6xl xl:text-7xl font-extrabold tracking-tight tabular-nums transition-colors ${textColorClass}`}
            style={{ textShadow: secondsLeft <= 5 ? '0 0 20px rgba(239, 68, 68, 0.6)' : 'none' }}
          >
            {secondsLeft}
          </span>
          <span className="text-[10px] uppercase font-bold tracking-widest text-neutral-500 -mt-1">
            SANİYE
          </span>
        </div>
      </div>
    </div>
  );
};
