import React from 'react';
import { Trophy, ArrowRight } from 'lucide-react';
import { formatGBP } from './DemocracyPanels';

interface WinnerBannerProps {
  visible: boolean;
  winnerUsername: string | null;
  awardedAmount: number;
  phrase: string;
  category: string;
  nextCountdown: number;
  onNextNow: () => void;
}

export const WinnerBanner: React.FC<WinnerBannerProps> = ({
  visible,
  winnerUsername,
  awardedAmount,
  phrase,
  category,
  nextCountdown,
  onNextNow,
}) => {
  if (!visible) return null;

  const isCrowdFinish = winnerUsername === null;

  return (
    <div
      className="fixed inset-x-0 top-16 z-40 flex justify-center px-4 pointer-events-none"
      role="status"
      aria-live="assertive"
    >
      <div className="pointer-events-auto w-full max-w-xl rounded-2xl p-[2px] gold-bezel shadow-[0_20px_56px_rgba(0,0,0,0.82)]">
        <div className="rounded-[14px] bg-gradient-to-b from-[#102454] to-[#07112B] px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-center sm:text-left min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#1A336E] border border-[#F5B942]/70 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#FFE08A]" />
            </div>
            <div className="min-w-0">
              <div
                className="text-xl sm:text-2xl font-bold uppercase tracking-wide text-white leading-tight truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {isCrowdFinish
                  ? 'Board Completed!'
                  : `${winnerUsername} Wins ${formatGBP(awardedAmount)}!`}
              </div>
              <div className="text-xs text-[#FFE08A] font-semibold truncate mt-0.5">
                {category} · {phrase}
              </div>
              <div className="text-[11px] text-[#9DB2D6] mt-0.5 tabular-nums">
                Next puzzle auto-loading in {nextCountdown}s...
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onNextNow}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] text-xs font-bold hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Next Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
