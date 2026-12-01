import React from 'react';
import { Heart, Ticket, Trophy } from 'lucide-react';
import { SOLO_MAX_LIVES } from '../data/wheelConfig';

export interface Player {
  id: number;
  name: string;
  roundBank: number;
  totalScore: number;
  freeSpins: number;
}

interface ScoreboardProps {
  players: Player[];
  activePlayerIndex: number;
  isSoloMode: boolean;
  soloLives: number;
  soloHighScore: number;
}

export function formatGBP(amount: number): string {
  return `£${amount.toLocaleString('en-GB')}`;
}

export const Scoreboard: React.FC<ScoreboardProps> = ({
  players,
  activePlayerIndex,
  isSoloMode,
  soloLives,
  soloHighScore,
}) => {
  if (isSoloMode) {
    const player = players[0];
    return (
      <div className="w-full rounded-xl bg-[#0B1734]/90 border border-[#F5B942]/45 px-4 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
          {/* Contestant & Round Bank */}
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#9DB2D6] truncate">
              {player.name} · Round Bank
            </div>
            <div
              className="text-2xl sm:text-[1.7rem] font-bold text-[#FFE08A] tabular-nums leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {formatGBP(player.roundBank)}
            </div>
          </div>

          {/* Total Banked */}
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#9DB2D6]">
              Total Score
            </div>
            <div
              className="text-xl sm:text-2xl font-bold text-white tabular-nums leading-tight"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {formatGBP(player.totalScore)}
            </div>
          </div>

          {/* Lives Remaining */}
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#9DB2D6] mb-1">
              Lives · {soloLives} / {SOLO_MAX_LIVES}
            </div>
            <div className="flex items-center gap-1">
              {Array.from({ length: SOLO_MAX_LIVES }, (_, idx) => (
                <Heart
                  key={idx}
                  className={`w-4 h-4 transition-all duration-200 ${
                    idx < soloLives
                      ? 'text-[#FB7185] fill-[#FB7185]'
                      : 'text-[#334155]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* High Score + Free Spins */}
          <div className="min-w-0 flex flex-col sm:items-end">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#9DB2D6]">
              <Trophy className="w-3.5 h-3.5 text-[#F5B942]" />
              <span>Best: {formatGBP(soloHighScore)}</span>
            </div>
            {player.freeSpins > 0 && (
              <div className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-[#2DD4BF]">
                <Ticket className="w-3.5 h-3.5" />
                <span>
                  {player.freeSpins} Free Spin{player.freeSpins > 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`w-full grid gap-2.5 ${
        players.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
      }`}
    >
      {players.map((player, idx) => {
        const isActive = idx === activePlayerIndex;
        return (
          <div
            key={player.id}
            className={`relative rounded-xl px-3.5 py-2.5 transition-all duration-200 border ${
              isActive
                ? 'bg-gradient-to-b from-[#13295C] to-[#0B1736] border-[#F5B942] shadow-[0_0_22px_rgba(245,185,66,0.22)]'
                : 'bg-[#09132B]/85 border-[#1E335C]/70 opacity-80'
            }`}
          >
            {/* Header row: Name + Active Turn label */}
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span
                className={`text-xs sm:text-sm font-semibold truncate ${
                  isActive ? 'text-white' : 'text-[#9DB2D6]'
                }`}
              >
                {player.name}
              </span>
              {isActive && (
                <span className="text-[11px] font-bold text-[#FFE08A] whitespace-nowrap shrink-0">
                  Active Turn
                </span>
              )}
            </div>

            {/* Round Bank */}
            <div
              className={`text-2xl sm:text-[1.7rem] font-bold tabular-nums leading-tight ${
                isActive ? 'text-[#FFE08A]' : 'text-[#E2E8F0]'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {formatGBP(player.roundBank)}
            </div>

            {/* Total Banked & Free Spins */}
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#94A9CE]">
              <span className="tabular-nums truncate">
                Total: <strong className="text-[#E2E8F0]">{formatGBP(player.totalScore)}</strong>
              </span>
              {player.freeSpins > 0 && (
                <span className="inline-flex items-center gap-1 text-[#2DD4BF] font-semibold whitespace-nowrap shrink-0">
                  <Ticket className="w-3 h-3" />
                  {player.freeSpins}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
