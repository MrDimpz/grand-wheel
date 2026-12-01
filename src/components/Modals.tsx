import React, { useState, useEffect } from 'react';
import { X, Eye, EyeOff, SlidersHorizontal } from 'lucide-react';
import {
  PUZZLE_CATEGORIES,
  layoutPuzzleToGrid,
  sanitizePhrase,
} from '../data/puzzles';
import { PuzzleBoard } from './PuzzleBoard';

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
                  placeholder="e.g. Stream Inside Joke, Song Lyric, Famous Quote"
                  className="w-full rounded-lg bg-[#060E24] border border-[#2C4A85] px-3.5 py-2 text-sm text-white placeholder-[#5B729C] focus:outline-none focus:border-[#5EEAD4]"
                />
              )}
            </div>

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

            <div>
              <div className="text-xs font-semibold text-[#9DB2D6] mb-1.5">
                Board Fit Preview {hidePhrase ? '(Letters hidden for viewers)' : ''}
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
