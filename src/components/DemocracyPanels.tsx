import React from 'react';
import {
  Play,
  Pause,
  RotateCw,
  SkipForward,
  Trash2,
  Clock,
  Coins,
  BarChart3,
} from 'lucide-react';
import { WheelWedge } from '../data/wheelConfig';
import { isVowel } from '../data/puzzles';

export function formatGBP(amount: number): string {
  return `£${amount.toLocaleString('en-GB')}`;
}

export type DemocracyPhase =
  | 'PREPARING'
  | 'SPINNING'
  | 'WEDGE_NOTICE'
  | 'VOTING'
  | 'REVEALING'
  | 'ROUND_WON';

export interface VoteLeader {
  letter: string;
  count: number;
  percent: number;
}

/* -------------------------------------------------------------------------- */
/* Shared Round Pot & Active Wedge Bar                                         */
/* -------------------------------------------------------------------------- */
interface RoundPotBarProps {
  roundPot: number;
  activeWedge: WheelWedge | null;
  phase: DemocracyPhase;
  isPaused: boolean;
}

export const RoundPotBar: React.FC<RoundPotBarProps> = ({
  roundPot,
  activeWedge,
  phase,
  isPaused,
}) => {
  const getWedgeStatus = (): { label: string; sub: string; toneClass: string } => {
    if (isPaused && phase !== 'ROUND_WON') {
      return {
        label: 'Auto-Spin Paused',
        sub: 'Resume or Force Spin to continue',
        toneClass: 'text-[#9DB2D6]',
      };
    }
    if (phase === 'SPINNING') {
      return {
        label: 'Spinning...',
        sub: 'Instant Solve active in chat',
        toneClass: 'text-[#FFE08A]',
      };
    }
    if (phase === 'ROUND_WON') {
      return {
        label: 'Round Complete',
        sub: 'Loading next puzzle shortly',
        toneClass: 'text-[#5EEAD4]',
      };
    }
    if (!activeWedge) {
      return {
        label: 'Next Spin Ready',
        sub: 'Auto-spinning wheel',
        toneClass: 'text-[#CBD5E1]',
      };
    }
    if (activeWedge.type === 'bankrupt') {
      return {
        label: 'BANKRUPT',
        sub: 'Pot wiped · Re-spinning',
        toneClass: 'text-[#FB7185]',
      };
    }
    if (activeWedge.type === 'lose_turn') {
      return {
        label: 'LOSE A TURN',
        sub: 'Vote skipped · Re-spinning',
        toneClass: 'text-[#CBD5E1]',
      };
    }
    if (activeWedge.type === 'free_spin') {
      return {
        label: 'FREE SPIN +£500',
        sub: 'Bonus added · Re-spinning',
        toneClass: 'text-[#5EEAD4]',
      };
    }
    return {
      label: `${activeWedge.label} / Consonant`,
      sub: 'Vowels reveal for £0',
      toneClass: 'text-[#FFE08A]',
    };
  };

  const status = getWedgeStatus();

  return (
    <div className="w-full rounded-xl bg-[#0A1634]/95 border border-[#F5B942]/45 px-3.5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.4)] flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-gradient-to-b from-[#F5B942]/25 to-[#B87D14]/15 border border-[#F5B942]/50 flex items-center justify-center shrink-0">
          <Coins className="w-4.5 h-4.5 text-[#FFE08A]" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[#9DB2D6] leading-none">
            Shared Round Pot
          </div>
          <div
            className="text-2xl sm:text-[1.75rem] font-bold text-[#FFE08A] tabular-nums leading-tight mt-0.5"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {formatGBP(roundPot)}
          </div>
        </div>
      </div>

      <div className="text-right min-w-0">
        <div
          className={`text-sm sm:text-base font-bold uppercase tracking-wide leading-tight truncate ${status.toneClass}`}
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {status.label}
        </div>
        <div className="text-[11px] text-[#8FA5CC] truncate mt-0.5">
          {status.sub}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Live Voting Countdown & Top-3 Voted Letters Chart                           */
/* -------------------------------------------------------------------------- */
interface VotingChartPanelProps {
  phase: DemocracyPhase;
  voteTimeLeft: number;
  voteDuration: number;
  topThree: VoteLeader[];
  totalVotes: number;
  statusHeadline: string;
  statusDetail: string;
  statusTone: 'neutral' | 'gold' | 'teal' | 'danger';
  isPaused: boolean;
}

export const VotingChartPanel: React.FC<VotingChartPanelProps> = ({
  phase,
  voteTimeLeft,
  voteDuration,
  topThree,
  totalVotes,
  statusHeadline,
  statusDetail,
  statusTone,
  isPaused,
}) => {
  const isVoting = phase === 'VOTING';
  const progressPct =
    voteDuration > 0
      ? Math.max(0, Math.min(100, (voteTimeLeft / voteDuration) * 100))
      : 0;

  const toneStyles: Record<'neutral' | 'gold' | 'teal' | 'danger', string> = {
    neutral: 'border-[#203766] bg-[#09142F]/95',
    gold: 'border-[#F5B942]/75 bg-[#12224A]/95',
    teal: 'border-[#2DD4BF]/70 bg-[#0A223B]/95',
    danger: 'border-[#F43F5E]/70 bg-[#260F24]/95',
  };

  const headlineColor: Record<'neutral' | 'gold' | 'teal' | 'danger', string> = {
    neutral: 'text-white',
    gold: 'text-[#FFE08A]',
    teal: 'text-[#5EEAD4]',
    danger: 'text-[#FDA4AF]',
  };

  return (
    <div
      aria-live="polite"
      className={`w-full rounded-xl border px-3.5 py-2.5 transition-colors duration-200 shrink-0 ${
        isVoting
          ? 'border-[#2DD4BF]/75 bg-[#0A1D3D]/95 shadow-[0_0_24px_rgba(45,212,191,0.12)]'
          : toneStyles[statusTone]
      }`}
    >
      {isVoting ? (
        <div className="space-y-2">
          {/* Header & Countdown Digits */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <BarChart3 className="w-4 h-4 text-[#5EEAD4] shrink-0" />
              <span
                className="text-sm font-bold uppercase tracking-wide text-white truncate"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Live Letter Vote {isPaused ? '· Paused' : ''}
              </span>
              <span className="text-[11px] text-[#8FA5CC] whitespace-nowrap shrink-0">
                · {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
              </span>
            </div>
            <span
              className={`text-lg font-bold tabular-nums leading-none shrink-0 ${
                voteTimeLeft <= 3 ? 'text-[#FB7185]' : 'text-[#5EEAD4]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {voteTimeLeft.toFixed(1)}s
            </span>
          </div>

          {/* Smooth Countdown Progress Bar */}
          <div className="h-1.5 w-full rounded-full bg-[#060E24] overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ease-linear ${
                voteTimeLeft <= 3
                  ? 'bg-gradient-to-r from-[#FB7185] to-[#F43F5E]'
                  : 'bg-gradient-to-r from-[#2DD4BF] to-[#F5B942]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Top-3 Voted Letters Live Bar Chart */}
          {topThree.length === 0 ? (
            <div className="py-2 text-center text-xs text-[#9DB2D6]">
              Type any single letter <strong className="text-white">A–Z</strong> in chat or click a letter to vote!
            </div>
          ) : (
            <div className="space-y-1.5 pt-0.5">
              {topThree.map((item, idx) => {
                const vowel = isVowel(item.letter);
                return (
                  <div
                    key={item.letter}
                    className="grid grid-cols-[2.2rem_1fr_3.8rem] items-center gap-2"
                  >
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] font-semibold text-[#8FA5CC] tabular-nums">
                        {idx + 1}.
                      </span>
                      <span
                        className={`text-sm font-bold leading-none ${
                          idx === 0 ? 'text-[#FFE08A]' : 'text-white'
                        }`}
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {item.letter}
                      </span>
                    </div>

                    <div className="h-4 rounded bg-[#060E24] border border-[#1B315E] overflow-hidden relative">
                      <div
                        className={`h-full transition-all duration-200 ${
                          idx === 0
                            ? 'bg-gradient-to-r from-[#D99116] to-[#F5B942]'
                            : vowel
                            ? 'bg-[#0E7490]'
                            : 'bg-[#254B96]'
                        }`}
                        style={{ width: `${Math.max(6, item.percent)}%` }}
                      />
                      <span className="absolute inset-y-0 left-1.5 flex items-center text-[10px] font-semibold text-white/90 drop-shadow">
                        {vowel ? 'Vowel (£0)' : 'Consonant'}
                      </span>
                    </div>

                    <div className="text-right text-[11px] font-semibold text-[#D6E3FA] tabular-nums whitespace-nowrap">
                      {item.count} ({Math.round(item.percent)}%)
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="py-2.5 text-center min-h-[96px] flex flex-col items-center justify-center">
          <div
            className={`text-lg font-bold uppercase tracking-wide leading-tight ${headlineColor[statusTone]}`}
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {statusHeadline}
          </div>
          <div className="text-xs text-[#B9CBE8] mt-1 max-w-sm">
            {statusDetail}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Host Controls Strip                                                         */
/* -------------------------------------------------------------------------- */
interface HostControlsBarProps {
  isPaused: boolean;
  voteDuration: number;
  canForceSpin: boolean;
  hasLeaderboardEntries: boolean;
  onTogglePause: () => void;
  onForceSpin: () => void;
  onSkipPuzzle: () => void;
  onVoteDurationChange: (seconds: number) => void;
  onResetLeaderboard: () => void;
}

export const HostControlsBar: React.FC<HostControlsBarProps> = ({
  isPaused,
  voteDuration,
  canForceSpin,
  hasLeaderboardEntries,
  onTogglePause,
  onForceSpin,
  onSkipPuzzle,
  onVoteDurationChange,
  onResetLeaderboard,
}) => {
  return (
    <div className="w-full rounded-xl bg-[#08132B]/95 border border-[#1D3360] px-3 py-2.5 shrink-0 space-y-2">
      {/* Row 1: Primary Host Action Buttons */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onTogglePause}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] ${
            isPaused
              ? 'bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] text-[#04121A] font-bold'
              : 'bg-[#122452] text-[#E2ECFF] border border-[#274480] hover:bg-[#19326E]'
          }`}
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span className="truncate">Resume Auto</span>
            </>
          ) : (
            <>
              <Pause className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Pause Auto</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onForceSpin}
          disabled={!canForceSpin}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-bold bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] disabled:opacity-40 hover:brightness-110 transition-all whitespace-nowrap cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A]"
        >
          <RotateCw className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Force Spin</span>
        </button>

        <button
          type="button"
          onClick={onSkipPuzzle}
          className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold bg-[#122452] text-[#E2ECFF] border border-[#274480] hover:bg-[#19326E] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A]"
        >
          <SkipForward className="w-3.5 h-3.5 text-[#FFE08A] shrink-0" />
          <span className="truncate">Skip Puzzle</span>
        </button>
      </div>

      {/* Row 2: Vote Timer Duration (5s–20s) + Reset Leaderboard */}
      <div className="flex items-center justify-between gap-3 pt-0.5">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Clock className="w-3.5 h-3.5 text-[#9DB2D6] shrink-0" />
          <label
            htmlFor="vote-timer-range"
            className="text-[11px] font-semibold text-[#9DB2D6] whitespace-nowrap shrink-0"
          >
            Vote Timer: <strong className="text-white tabular-nums">{voteDuration}s</strong>
          </label>
          <input
            id="vote-timer-range"
            type="range"
            min={5}
            max={20}
            step={1}
            value={voteDuration}
            onChange={(e) => onVoteDurationChange(Number(e.target.value))}
            className="flex-1 min-w-[60px] accent-[#F5B942] cursor-pointer h-1.5"
          />
        </div>

        <button
          type="button"
          onClick={onResetLeaderboard}
          disabled={!hasLeaderboardEntries}
          title="Clear all Session Leaderboard scores"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold text-[#FDA4AF] bg-[#221024] border border-[#F43F5E]/35 hover:bg-[#321534] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3 h-3" />
          <span>Reset Scores</span>
        </button>
      </div>
    </div>
  );
};
