import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Eye,
  EyeOff,
  Trophy,
  Ticket,
  ArrowRight,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  PUZZLE_CATEGORIES,
  layoutPuzzleToGrid,
  sanitizePhrase,
} from '../data/puzzles';
import { PuzzleBoard } from './PuzzleBoard';
import { Player, formatGBP } from './Scoreboard';

/* -------------------------------------------------------------------------- */
/* Solve Puzzle Modal                                                          */
/* -------------------------------------------------------------------------- */
interface SolveModalProps {
  isOpen: boolean;
  category: string;
  playerName: string;
  onClose: () => void;
  onSubmitSolve: (guess: string) => void;
}

export const SolveModal: React.FC<SolveModalProps> = ({
  isOpen,
  category,
  playerName,
  onClose,
  onSubmitSolve,
}) => {
  const [guess, setGuess] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setGuess('');
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guess.trim()) return;
    onSubmitSolve(guess);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#030713]/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="solve-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl p-[2px] gold-bezel shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
        <div className="rounded-[14px] bg-[#091533] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-3">
            <div>
              <h2
                id="solve-modal-title"
                className="text-xl font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Solve the Puzzle
              </h2>
              <p className="text-xs text-[#9DB2D6]">
                {playerName} · Category: {category}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close solve dialog"
              className="p-2 rounded-lg text-[#9DB2D6] hover:text-white hover:bg-[#142754] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              ref={inputRef}
              type="text"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Type the complete phrase..."
              autoComplete="off"
              className="w-full rounded-xl bg-[#060E24] border border-[#2C4A85] px-4 py-3 text-base font-semibold tracking-wide uppercase text-white placeholder-[#5B729C] focus:outline-none focus:border-[#F5B942] focus:ring-1 focus:ring-[#F5B942]"
            />

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-[#9DB2D6] hover:text-white hover:bg-[#132550] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!guess.trim()}
                className="px-5 py-2.5 rounded-lg text-sm font-bold bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] disabled:opacity-45 hover:brightness-110 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                Submit Answer
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Host / Custom Puzzle Modal                                                  */
/* -------------------------------------------------------------------------- */
interface CustomPuzzleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadCustomPuzzle: (category: string, phrase: string) => void;
}

export const CustomPuzzleModal: React.FC<CustomPuzzleModalProps> = ({
  isOpen,
  onClose,
  onLoadCustomPuzzle,
}) => {
  const [category, setCategory] = useState<string>('Phrases');
  const [customCategory, setCustomCategory] = useState<string>('');
  const [useCustomCategory, setUseCustomCategory] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [hidePhrase, setHidePhrase] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPhrase('');
      setHidePhrase(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeCategory = useCustomCategory
    ? customCategory.trim() || 'Custom'
    : category;
  const sanitized = sanitizePhrase(phrase);
  const layout = layoutPuzzleToGrid(sanitized);
  const hasLetters = /[A-Z]/.test(sanitized);
  const canLoad = layout.fits && hasLetters;

  // Reveal all letters in preview unless hidden for host privacy
  const previewRevealed = new Set<string>();
  if (!hidePhrase) {
    layout.grid.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell.char) previewRevealed.add(`${r}-${c}`);
      })
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canLoad) return;
    onLoadCustomPuzzle(activeCategory, sanitized);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030713]/80 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-puzzle-title"
    >
      <div className="w-full max-w-xl rounded-2xl p-[2px] gold-bezel shadow-[0_24px_60px_rgba(0,0,0,0.8)] my-auto">
        <div className="rounded-[14px] bg-[#091533] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="w-5 h-5 text-[#5EEAD4]" />
              <div>
                <h2
                  id="custom-puzzle-title"
                  className="text-xl font-bold text-white leading-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Host Custom Puzzle
                </h2>
                <p className="text-xs text-[#9DB2D6]">
                  Type your own category and phrase to load immediately onto the board.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close custom puzzle modal"
              className="p-2 rounded-lg text-[#9DB2D6] hover:text-white hover:bg-[#142754] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Category Selection */}
            <div>
              <label className="block text-xs font-semibold text-[#9DB2D6] mb-1.5">
                Category
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {PUZZLE_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setUseCustomCategory(false);
                      setCategory(cat);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      !useCustomCategory && category === cat
                        ? 'bg-[#F5B942] text-[#071028]'
                        : 'bg-[#0E1E45] text-[#9DB2D6] border border-[#1E335C] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setUseCustomCategory(true)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    useCustomCategory
                      ? 'bg-[#2DD4BF] text-[#04121A]'
                      : 'bg-[#0E1E45] text-[#9DB2D6] border border-[#1E335C] hover:text-white'
                  }`}
                >
                  Custom...
                </button>
              </div>
              {useCustomCategory && (
                <input
                  type="text"
                  maxLength={28}
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Family Inside Joke, Song Lyric, Famous Quote"
                  className="w-full rounded-lg bg-[#060E24] border border-[#2C4A85] px-3.5 py-2 text-sm text-white placeholder-[#5B729C] focus:outline-none focus:border-[#5EEAD4]"
                />
              )}
            </div>

            {/* Phrase Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#9DB2D6]">
                  Puzzle Phrase
                </label>
                <button
                  type="button"
                  onClick={() => setHidePhrase((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-[#9DB2D6] hover:text-white cursor-pointer"
                >
                  {hidePhrase ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Show letters</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hide while typing</span>
                    </>
                  )}
                </button>
              </div>
              <input
                type={hidePhrase ? 'password' : 'text'}
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                placeholder="e.g. TEA AND SCONES BY THE FIRE"
                maxLength={54}
                autoComplete="off"
                className="w-full rounded-xl bg-[#060E24] border border-[#2C4A85] px-4 py-2.5 text-base font-semibold tracking-wide uppercase text-white placeholder-[#5B729C] focus:outline-none focus:border-[#F5B942]"
              />
              {phrase.trim().length > 0 && !canLoad && (
                <p className="mt-1.5 text-xs text-[#FB7185]">
                  {!hasLetters
                    ? 'Include at least one A–Z letter.'
                    : layout.reason}
                </p>
              )}
            </div>

            {/* Live Board Layout Preview */}
            <div>
              <div className="text-xs font-semibold text-[#9DB2D6] mb-1.5">
                Board Fit Preview {hidePhrase ? '(Letters hidden for players)' : ''}
              </div>
              <PuzzleBoard
                grid={layout.grid}
                category={activeCategory}
                revealedPositions={previewRevealed}
                highlightedPositions={new Set()}
                compact
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg text-sm font-semibold text-[#9DB2D6] hover:text-white hover:bg-[#132550] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canLoad}
                className="px-5 py-2.5 rounded-lg text-sm font-bold bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] disabled:opacity-40 hover:brightness-110 transition-all cursor-pointer disabled:cursor-not-allowed"
              >
                Load onto Board
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Free Spin Decision Modal                                                    */
/* -------------------------------------------------------------------------- */
interface FreeSpinModalProps {
  isOpen: boolean;
  playerName: string;
  reason: string;
  remainingTokens: number;
  onUseFreeSpin: () => void;
  onDecline: () => void;
}

export const FreeSpinModal: React.FC<FreeSpinModalProps> = ({
  isOpen,
  playerName,
  reason,
  remainingTokens,
  onUseFreeSpin,
  onDecline,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#030713]/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl p-[2px] bg-gradient-to-br from-[#2DD4BF] to-[#0E7490] shadow-[0_24px_60px_rgba(0,0,0,0.8)]">
        <div className="rounded-[14px] bg-[#091533] p-6 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#0D2E47] border border-[#2DD4BF]/50 flex items-center justify-center mx-auto mb-3">
            <Ticket className="w-6 h-6 text-[#5EEAD4]" />
          </div>
          <h2
            className="text-2xl font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Use Your Free Spin?
          </h2>
          <p className="mt-2 text-sm text-[#A8BCE0]">
            {reason} {playerName}, you have{' '}
            <strong className="text-[#5EEAD4]">
              {remainingTokens} Free Spin{remainingTokens > 1 ? 's' : ''}
            </strong>
            . Spend one to keep your turn?
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onDecline}
              className="py-2.5 px-4 rounded-xl bg-[#102046] border border-[#243B6B] text-sm font-semibold text-[#A8BCE0] hover:text-white transition-colors cursor-pointer"
            >
              Pass Turn
            </button>
            <button
              type="button"
              onClick={onUseFreeSpin}
              className="py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#2DD4BF] to-[#0D9488] text-[#04121A] text-sm font-bold hover:brightness-110 transition-all cursor-pointer"
            >
              Use Free Spin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Round Won / Solo Game Over Modal                                            */
/* -------------------------------------------------------------------------- */
interface RoundEndModalProps {
  mode: 'ROUND_WON' | 'SOLO_GAME_OVER' | null;
  winner: Player | null;
  bankedAmount: number;
  phrase: string;
  category: string;
  players: Player[];
  isSoloMode: boolean;
  soloHighScore: number;
  isNewHighScore: boolean;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onOpenCustom: () => void;
}

export const RoundEndModal: React.FC<RoundEndModalProps> = ({
  mode,
  winner,
  bankedAmount,
  phrase,
  category,
  players,
  isSoloMode,
  soloHighScore,
  isNewHighScore,
  onNextRound,
  onPlayAgain,
  onOpenCustom,
}) => {
  if (!mode) return null;

  const isWin = mode === 'ROUND_WON';
  const sortedStandings = [...players].sort(
    (a, b) => b.totalScore - a.totalScore
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#030713]/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl p-[2px] gold-bezel shadow-[0_24px_64px_rgba(0,0,0,0.8)]">
        <div className="rounded-[14px] bg-gradient-to-b from-[#0E1E47] to-[#071028] p-6 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#1A2F63] border border-[#F5B942]/60 mb-3">
            <Trophy
              className={`w-6 h-6 ${isWin ? 'text-[#FFE08A]' : 'text-[#FB7185]'}`}
            />
          </div>

          <h2
            className="text-3xl font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isWin
              ? `${winner?.name ?? 'Contestant'} Solved It!`
              : 'Out of Lives'}
          </h2>

          {isWin ? (
            <p className="mt-1 text-sm text-[#FFE08A] font-semibold tabular-nums">
              Banked {formatGBP(bankedAmount)} into total score
              {isNewHighScore ? ' · New Personal Best!' : ''}
            </p>
          ) : (
            <p className="mt-1 text-sm text-[#A8BCE0] tabular-nums">
              Final Score: <strong className="text-white">{formatGBP(players[0]?.totalScore ?? 0)}</strong> · Best: {formatGBP(soloHighScore)}
            </p>
          )}

          {/* Solved Phrase Box */}
          <div className="mt-4 rounded-xl bg-[#060E24] border border-[#1E3563] px-4 py-3">
            <div className="text-[11px] font-medium text-[#8FA5CC] mb-1">
              {category}
            </div>
            <div
              className="text-xl sm:text-2xl font-bold tracking-wider text-[#FFE08A]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {phrase}
            </div>
          </div>

          {/* Standings for 2-3 players */}
          {!isSoloMode && (
            <div className="mt-4 divide-y divide-[#1A2F5A] rounded-xl bg-[#07112B] border border-[#1B315E] px-4">
              {sortedStandings.map((p, idx) => (
                <div
                  key={p.id}
                  className="py-2 flex items-center justify-between text-sm"
                >
                  <span className="font-medium text-[#E2ECFF]">
                    {idx + 1}. {p.name}
                  </span>
                  <span
                    className="font-bold text-[#FFE08A] tabular-nums"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {formatGBP(p.totalScore)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Actions */}
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            {isWin ? (
              <>
                <button
                  type="button"
                  onClick={onNextRound}
                  className="flex-1 flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] font-bold text-sm hover:brightness-110 transition-all cursor-pointer"
                >
                  <span>Next Round</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenCustom}
                  className="py-3 px-4 rounded-xl bg-[#10234E] border border-[#2B4882] text-sm font-semibold text-[#E2ECFF] hover:bg-[#17316B] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Custom Puzzle
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] font-bold text-sm hover:brightness-110 transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
