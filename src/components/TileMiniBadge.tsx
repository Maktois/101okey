import React from 'react';
import { TileColor } from '../core/types';

interface TileMiniBadgeProps {
  number: number;
  color: TileColor;
  isOkey?: boolean;
  isFakeJoker?: boolean;
  label?: string;
}

const COLOR_TEXT: Record<TileColor, string> = {
  red: 'text-red-700',
  black: 'text-zinc-900',
  blue: 'text-blue-700',
  yellow: 'text-amber-600',
};

const COLOR_DOT: Record<TileColor, string> = {
  red: 'bg-red-700',
  black: 'bg-zinc-900',
  blue: 'bg-blue-700',
  yellow: 'bg-amber-600',
};

export const TileMiniBadge: React.FC<TileMiniBadgeProps> = ({
  number,
  color,
  isOkey = false,
  isFakeJoker = false,
  label,
}) => {
  return (
    <div className="inline-flex items-center gap-1.5">
      {label && <span className="text-[11px] text-[#c7b8a1] whitespace-nowrap">{label}</span>}
      <div
        className={`relative w-7 h-9 rounded-[4px] bg-[#f6eedc] border ${
          isOkey ? 'border-amber-500 ring-1 ring-amber-400/70' : 'border-[#cbbba0]'
        } shadow-sm flex flex-col items-center justify-center leading-none select-none`}
      >
        {isFakeJoker ? (
          <span className="text-[10px] font-bold text-red-800">SO</span>
        ) : (
          <>
            <span className={`font-display font-bold text-sm tabular-nums ${COLOR_TEXT[color]}`}>
              {number}
            </span>
            <span className={`w-1.5 h-1.5 rounded-full mt-0.5 ${COLOR_DOT[color]}`} />
          </>
        )}
      </div>
    </div>
  );
};
