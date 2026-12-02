import React from 'react';

interface BilliardBallProps {
  type: 'white' | 'yellow' | 'red';
  hasDots?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  glow?: boolean;
}

export const BilliardBall: React.FC<BilliardBallProps> = ({
  type,
  hasDots = true,
  size = 'md',
  className = '',
  glow = false,
}) => {
  const sizeMap = {
    xs: 'w-5 h-5',
    sm: 'w-7 h-7',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
  };

  const dotSizeMap = {
    xs: 'w-1 h-1',
    sm: 'w-1.5 h-1.5',
    md: 'w-2 h-2',
    lg: 'w-3 h-3',
    xl: 'w-4 h-4',
  };

  // Ball backgrounds with authentic resin gloss gradient
  const backgroundStyle: React.CSSProperties = {
    white: {
      background: 'radial-gradient(circle at 35% 30%, #ffffff 0%, #f1f5f9 45%, #cbd5e1 80%, #94a3b8 100%)',
      boxShadow: glow
        ? '0 0 20px rgba(255, 255, 255, 0.4), inset -2px -2px 6px rgba(0, 0, 0, 0.25)'
        : '0 4px 8px rgba(0, 0, 0, 0.35), inset -2px -2px 5px rgba(0, 0, 0, 0.3)',
    },
    yellow: {
      background: 'radial-gradient(circle at 35% 30%, #fef08a 0%, #facc15 45%, #eab308 80%, #ca8a04 100%)',
      boxShadow: glow
        ? '0 0 20px rgba(250, 204, 21, 0.5), inset -2px -2px 6px rgba(0, 0, 0, 0.25)'
        : '0 4px 8px rgba(0, 0, 0, 0.35), inset -2px -2px 5px rgba(0, 0, 0, 0.3)',
    },
    red: {
      background: 'radial-gradient(circle at 35% 30%, #f87171 0%, #dc2626 50%, #991b1b 85%, #7f1d1d 100%)',
      boxShadow: glow
        ? '0 0 20px rgba(239, 68, 68, 0.5), inset -2px -2px 6px rgba(0, 0, 0, 0.25)'
        : '0 4px 8px rgba(0, 0, 0, 0.35), inset -2px -2px 5px rgba(0, 0, 0, 0.3)',
    },
  }[type];

  return (
    <div
      className={`relative rounded-full select-none shrink-0 flex items-center justify-center transition-transform ${sizeMap[size]} ${className}`}
      style={backgroundStyle}
      aria-label={`${type} billiard ball`}
    >
      {/* Specular light highlight reflection */}
      <div
        className="absolute top-[12%] left-[18%] w-[28%] h-[24%] rounded-full bg-white/70 pointer-events-none blur-[0.5px]"
        style={{ transform: 'rotate(-25deg)' }}
      />

      {/* Aramith Pro Cup Red Dots */}
      {hasDots && type !== 'red' && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {/* Center-top dot */}
          <span
            className={`absolute rounded-full bg-red-600 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] ${dotSizeMap[size]}`}
            style={{ transform: 'translate(0, -65%)' }}
          />
          {/* Bottom-left dot */}
          <span
            className={`absolute rounded-full bg-red-600 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] ${dotSizeMap[size]}`}
            style={{ transform: 'translate(-60%, 45%)' }}
          />
          {/* Bottom-right dot */}
          <span
            className={`absolute rounded-full bg-red-600 shadow-[inset_0_1px_1px_rgba(0,0,0,0.5)] ${dotSizeMap[size]}`}
            style={{ transform: 'translate(60%, 45%)' }}
          />
        </div>
      )}
    </div>
  );
};
