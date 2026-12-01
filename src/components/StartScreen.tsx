import React, { useState } from 'react';
import { Play, Users, User, Trophy, SlidersHorizontal } from 'lucide-react';
import { PUZZLE_CATEGORIES, PuzzleCategory } from '../data/puzzles';
import { formatGBP } from './Scoreboard';

export interface GameStartConfig {
  playerCount: 1 | 2 | 3;
  playerNames: string[];
  selectedCategory: PuzzleCategory | 'ALL';
}

interface StartScreenProps {
  soloHighScore: number;
  onStartGame: (config: GameStartConfig) => void;
  onOpenCustomPuzzle: (config: GameStartConfig) => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  soloHighScore,
  onStartGame,
  onOpenCustomPuzzle,
}) => {
  const [playerCount, setPlayerCount] = useState<1 | 2 | 3>(1);
  const [names, setNames] = useState<string[]>([
    'Player 1',
    'Player 2',
    'Player 3',
  ]);
  const [selectedCategory, setSelectedCategory] = useState<
    PuzzleCategory | 'ALL'
  >('ALL');

  const handleNameChange = (index: number, value: string) => {
    setNames((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const buildConfig = (): GameStartConfig => {
    const finalNames = Array.from({ length: playerCount }, (_, idx) => {
      const trimmed = names[idx]?.trim();
      if (trimmed) return trimmed;
      return playerCount === 1 ? 'Solo Contestant' : `Player ${idx + 1}`;
    });
    return {
      playerCount,
      playerNames: finalNames,
      selectedCategory,
    };
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartGame(buildConfig());
  };

  return (
    <div className="flex-1 w-full flex items-center justify-center px-4 py-6 sm:py-8">
      <div className="w-full max-w-2xl rounded-2xl p-[2px] gold-bezel shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
        <div className="rounded-[14px] bg-gradient-to-b from-[#0C1B3E] to-[#060E24] p-6 sm:p-8">
          {/* Show Marquee Header */}
          <div className="text-center mb-6">
            <h1
              className="text-4xl sm:text-5xl font-bold tracking-[0.08em] uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#FFF3C4] via-[#F5B942] to-[#C88416] text-balance"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Grand Wheel
            </h1>
            <p className="mt-2 text-sm sm:text-base text-[#A8BCE0] max-w-lg mx-auto">
              Spin the 24-wedge studio wheel, reveal letters on the board, buy vowels, and solve the puzzle to bank your prize cash.
            </p>
            {soloHighScore > 0 && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#FFE08A]">
                <Trophy className="w-3.5 h-3.5" />
                <span>Solo High Score: {formatGBP(soloHighScore)}</span>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Player Count Segmented Selector */}
            <div>
              <label className="block text-xs font-semibold text-[#9DB2D6] mb-2">
                Select Contestants
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([1, 2, 3] as const).map((count) => {
                  const active = playerCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setPlayerCount(count)}
                      className={`flex flex-col items-center justify-center py-3 px-3 rounded-xl border transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] ${
                        active
                          ? 'bg-[#16306B] border-[#F5B942] text-white shadow-[0_0_20px_rgba(245,185,66,0.2)]'
                          : 'bg-[#09142E] border-[#1E335C] text-[#9DB2D6] hover:border-[#345491] hover:text-white'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-sm">
                        {count === 1 ? (
                          <User className="w-4 h-4 text-[#F5B942]" />
                        ) : (
                          <Users className="w-4 h-4 text-[#F5B942]" />
                        )}
                        <span>{count === 1 ? 'Solo Mode' : `${count} Players`}</span>
                      </div>
                      <span className="text-[11px] text-[#8FA5CC] mt-0.5">
                        {count === 1 ? '5 Lives · High Score' : 'Pass & Play'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Contestant Names */}
            <div>
              <label className="block text-xs font-semibold text-[#9DB2D6] mb-2">
                Contestant {playerCount === 1 ? 'Name' : 'Names'}
              </label>
              <div
                className={`grid gap-2.5 ${
                  playerCount === 1
                    ? 'grid-cols-1'
                    : playerCount === 2
                    ? 'grid-cols-1 sm:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-3'
                }`}
              >
                {Array.from({ length: playerCount }, (_, idx) => (
                  <input
                    key={idx}
                    type="text"
                    maxLength={18}
                    value={names[idx]}
                    onChange={(e) => handleNameChange(idx, e.target.value)}
                    placeholder={
                      playerCount === 1 ? 'Solo Contestant' : `Player ${idx + 1}`
                    }
                    className="w-full rounded-lg bg-[#081229] border border-[#233B6B] px-3.5 py-2.5 text-sm text-white placeholder-[#5B729C] focus:outline-none focus:border-[#F5B942] focus:ring-1 focus:ring-[#F5B942]"
                  />
                ))}
              </div>
            </div>

            {/* Category Preference */}
            <div>
              <label className="block text-xs font-semibold text-[#9DB2D6] mb-2">
                Puzzle Category
              </label>
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', ...PUZZLE_CATEGORIES] as const).map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] ${
                        active
                          ? 'bg-[#F5B942] text-[#071028]'
                          : 'bg-[#0B1736] text-[#9DB2D6] border border-[#1E335C] hover:text-white hover:border-[#345491]'
                      }`}
                    >
                      {cat === 'ALL' ? 'All Categories' : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="submit"
                className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] font-bold text-base shadow-[0_6px_24px_rgba(245,185,66,0.35)] hover:brightness-110 active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Game</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenCustomPuzzle(buildConfig())}
                className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#10234E] text-[#E2ECFF] border border-[#2B4882] font-semibold text-sm hover:bg-[#17316B] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4]"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#5EEAD4]" />
                <span>Host Custom Puzzle</span>
              </button>
            </div>
          </form>

          {/* Compact Rules Summary */}
          <div className="mt-6 pt-4 border-t border-[#1A2F5A] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#8FA5CC]">
            <div>
              <strong className="text-[#E2ECFF] block mb-0.5">Spin &amp; Earn</strong>
              Land on cash up to £2,500, guess a consonant, and collect value × matches.
            </div>
            <div>
              <strong className="text-[#E2ECFF] block mb-0.5">Vowels &amp; Free Spins</strong>
              Buy vowels for £250 each. Land on Free Spin to save yourself from a miss.
            </div>
            <div>
              <strong className="text-[#E2ECFF] block mb-0.5">Solve to Bank</strong>
              Solve the phrase to lock your round bank into your total score.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
