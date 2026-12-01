import React from 'react';
import { BoardCell } from '../data/puzzles';

interface PuzzleBoardProps {
  grid: BoardCell[][];
  category: string;
  revealedPositions: Set<string>;
  highlightedPositions: Set<string>;
  compact?: boolean;
}

export const PuzzleBoard: React.FC<PuzzleBoardProps> = ({
  grid,
  category,
  revealedPositions,
  highlightedPositions,
  compact = false,
}) => {
  return (
    <div className="w-full flex flex-col items-center">
      {/* Main Studio Frame */}
      <div className="w-full rounded-xl p-[3px] gold-bezel shadow-[0_14px_40px_rgba(0,0,0,0.6)]">
        <div
          className={`w-full rounded-[9px] bg-[#04141D] border border-[#0E3A40] board-inset-shadow ${
            compact ? 'p-1.5 sm:p-2' : 'p-2 sm:p-3 lg:p-3.5'
          }`}
        >
          <div className="grid grid-rows-4 gap-1 sm:gap-1.5">
            {grid.map((row, rowIdx) => (
              <div key={rowIdx} className="grid grid-cols-14 gap-1 sm:gap-1.5">
                {row.map((cell, colIdx) => {
                  const key = `${rowIdx}-${colIdx}`;

                  if (cell.isCorner) {
                    return (
                      <div
                        key={key}
                        aria-hidden="true"
                        className="aspect-[3/4] rounded-[4px] bg-[#051C24] border border-[#0B2D36]/80 shadow-inner"
                      />
                    );
                  }

                  // Unused dark emerald/teal board tile
                  if (!cell.char) {
                    return (
                      <div
                        key={key}
                        aria-hidden="true"
                        className="aspect-[3/4] rounded-[4px] bg-gradient-to-b from-[#0E6D66] to-[#084C48] border border-[#14887F]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),inset_0_-2px_4px_rgba(0,0,0,0.45)]"
                      />
                    );
                  }

                  const isRevealed =
                    cell.isAutoRevealed || revealedPositions.has(key);
                  const isHighlighted = highlightedPositions.has(key);

                  return (
                    <div
                      key={key}
                      className="aspect-[3/4] tile-perspective"
                    >
                      <div
                        className={`tile-inner ${isRevealed ? 'is-flipped' : ''}`}
                      >
                        {/* Front face: Blank crisp white tile awaiting reveal */}
                        <div
                          className={`tile-face rounded-[4px] border border-[#CBD5E1] shadow-[inset_0_1px_2px_rgba(255,255,255,0.9),inset_0_-2px_4px_rgba(15,23,42,0.18)] ${
                            isHighlighted
                              ? 'tile-highlight bg-[#38BDF8]'
                              : 'bg-gradient-to-b from-[#FFFFFF] to-[#E8EEF6]'
                          }`}
                        />

                        {/* Back face: Revealed bold game show letter */}
                        <div
                          className="tile-face tile-back rounded-[4px] bg-gradient-to-b from-[#FFFFFF] to-[#EEF3FA] border border-[#F5B942]/70 shadow-[inset_0_1px_2px_rgba(255,255,255,1),0_0_8px_rgba(245,185,66,0.25)] flex items-center justify-center select-none"
                        >
                          <span
                            className={`font-[var(--font-display)] font-bold leading-none text-[#071028] ${
                              compact
                                ? 'text-xs sm:text-sm'
                                : 'text-sm sm:text-xl md:text-2xl lg:text-[1.65rem]'
                            }`}
                            style={{ fontFamily: 'var(--font-display)' }}
                          >
                            {cell.char}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Category Banner directly below board */}
      {!compact && (
        <div className="relative -mt-1 z-10 w-[84%] sm:w-[70%] max-w-md">
          <div className="rounded-b-lg p-[2px] pt-0 gold-bezel shadow-[0_8px_22px_rgba(0,0,0,0.5)]">
            <div className="rounded-b-[6px] bg-gradient-to-b from-[#0E2457] to-[#081538] px-5 py-1.5 sm:py-2 text-center border-t border-[#F5B942]/30">
              <div
                className="text-sm sm:text-base lg:text-lg font-bold tracking-[0.14em] uppercase text-[#FFE08A] truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {category}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
