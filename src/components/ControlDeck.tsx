import React from 'react';
import { RotateCw, Sparkles, CheckCircle2, X } from 'lucide-react';
import { CONSONANTS, VOWELS } from '../data/puzzles';
import { VOWEL_COST } from '../data/wheelConfig';

export type TurnPhase =
  | 'CHOOSE_ACTION'
  | 'SPINNING'
  | 'PICK_CONSONANT'
  | 'PICK_VOWEL'
  | 'REVEALING'
  | 'FREE_SPIN_PROMPT'
  | 'ROUND_WON'
  | 'SOLO_GAME_OVER';

interface ActionButtonsProps {
  phase: TurnPhase;
  canSpin: boolean;
  canBuyVowel: boolean;
  canSolve: boolean;
  hasRemainingConsonants: boolean;
  hasRemainingVowels: boolean;
  playerRoundBank: number;
  onSpin: () => void;
  onBuyVowel: () => void;
  onCancelVowel: () => void;
  onSolve: () => void;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  phase,
  canSpin,
  canBuyVowel,
  canSolve,
  hasRemainingConsonants,
  hasRemainingVowels,
  playerRoundBank,
  onSpin,
  onBuyVowel,
  onCancelVowel,
  onSolve,
}) => {
  const vowelTitle = !hasRemainingVowels
    ? 'All vowels have been revealed'
    : playerRoundBank < VOWEL_COST
    ? `Need £${VOWEL_COST} in round bank to buy a vowel`
    : `Buy a vowel for £${VOWEL_COST}`;

  const spinTitle = !hasRemainingConsonants
    ? 'All consonants have been revealed — buy a vowel or solve!'
    : 'Spin the wheel (Spacebar)';

  return (
    <div className="w-full grid grid-cols-3 gap-2">
      <button
        type="button"
        onClick={onSpin}
        disabled={!canSpin}
        title={spinTitle}
        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg font-semibold text-sm transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] ${
          canSpin
            ? 'bg-gradient-to-b from-[#F9CC5B] to-[#D6921B] text-[#071028] shadow-[0_4px_16px_rgba(245,185,66,0.35)] hover:brightness-110 active:scale-[0.98] cursor-pointer'
            : 'bg-[#122042] text-[#60769E] border border-[#1E335C] cursor-not-allowed'
        }`}
      >
        <RotateCw className={`w-4 h-4 shrink-0 ${phase === 'SPINNING' ? 'animate-spin' : ''}`} />
        <span className="truncate">Spin Wheel</span>
      </button>

      {phase === 'PICK_VOWEL' ? (
        <button
          type="button"
          onClick={onCancelVowel}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg font-semibold text-sm bg-[#1E325D] text-white border border-[#38BDF8]/60 hover:bg-[#264075] transition-all duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
        >
          <X className="w-4 h-4 shrink-0" />
          <span className="truncate">Cancel Vowel</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onBuyVowel}
          disabled={!canBuyVowel}
          title={vowelTitle}
          className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg font-semibold text-sm transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF] ${
            canBuyVowel
              ? 'bg-[#0F2A56] text-[#5EEAD4] border border-[#14B8A6]/60 hover:bg-[#14376E] active:scale-[0.98] cursor-pointer'
              : 'bg-[#122042] text-[#60769E] border border-[#1E335C] cursor-not-allowed'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="truncate">Vowel (£{VOWEL_COST})</span>
        </button>
      )}

      <button
        type="button"
        onClick={onSolve}
        disabled={!canSolve}
        className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg font-semibold text-sm transition-all duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] ${
          canSolve
            ? 'bg-[#132959] text-white border border-[#F5B942]/50 hover:bg-[#1C3875] active:scale-[0.98] cursor-pointer'
            : 'bg-[#122042] text-[#60769E] border border-[#1E335C] cursor-not-allowed'
        }`}
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-[#F5B942]" />
        <span className="truncate">Solve Puzzle</span>
      </button>
    </div>
  );
};

interface LetterKeyboardProps {
  phase: TurnPhase;
  guessedLetters: Set<string>;
  onSelectLetter: (letter: string) => void;
  activeWedgeValue: number | null;
}

export const LetterKeyboard: React.FC<LetterKeyboardProps> = ({
  phase,
  guessedLetters,
  onSelectLetter,
  activeWedgeValue,
}) => {
  const consonantsActive = phase === 'PICK_CONSONANT';
  const vowelsActive = phase === 'PICK_VOWEL';

  return (
    <div className="w-full rounded-xl bg-[#09132B]/90 border border-[#1E335C] p-3 sm:p-3.5 shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Consonants Block */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-2">
            <span
              className={`text-xs font-semibold tracking-wide ${
                consonantsActive ? 'text-[#FFE08A]' : 'text-[#8FA5CC]'
              }`}
            >
              Consonants
              {consonantsActive && activeWedgeValue
                ? ` · £${activeWedgeValue.toLocaleString('en-GB')} each`
                : ''}
            </span>
            {consonantsActive && (
              <span className="text-[11px] font-semibold text-[#FFE08A]">
                Pick a letter
              </span>
            )}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {CONSONANTS.map((letter) => {
              const isGuessed = guessedLetters.has(letter);
              const isEnabled = consonantsActive && !isGuessed;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => onSelectLetter(letter)}
                  aria-label={`Guess consonant ${letter}${isGuessed ? ' (already guessed)' : ''}`}
                  className={`h-9 sm:h-10 rounded-md font-bold text-sm sm:text-base transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] ${
                    isGuessed
                      ? 'bg-[#0B1429] text-[#3B4E73] border border-[#142240] line-through cursor-not-allowed'
                      : isEnabled
                      ? 'bg-gradient-to-b from-[#1E3C7B] to-[#142958] text-white border border-[#F5B942]/75 shadow-[0_2px_8px_rgba(245,185,66,0.2)] hover:from-[#284D9C] hover:to-[#1C3775] hover:border-[#FFE08A] active:scale-95 cursor-pointer'
                      : 'bg-[#0E1B3B] text-[#7D94BD] border border-[#1A2D54] cursor-default'
                  }`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hairline Divider */}
        <div className="hidden sm:block w-px bg-[#1E335C] self-stretch" />
        <div className="sm:hidden h-px bg-[#1E335C] w-full" />

        {/* Vowels Block */}
        <div className="sm:w-[136px] shrink-0 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <span
              className={`text-xs font-semibold tracking-wide ${
                vowelsActive ? 'text-[#5EEAD4]' : 'text-[#8FA5CC]'
              }`}
            >
              Vowels · £{VOWEL_COST}
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-2 gap-1.5 flex-1">
            {VOWELS.map((letter) => {
              const isGuessed = guessedLetters.has(letter);
              const isEnabled = vowelsActive && !isGuessed;

              return (
                <button
                  key={letter}
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => onSelectLetter(letter)}
                  aria-label={`Buy vowel ${letter}${isGuessed ? ' (already guessed)' : ''}`}
                  className={`h-9 sm:h-10 rounded-md font-bold text-sm sm:text-base transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5EEAD4] ${
                    isGuessed
                      ? 'bg-[#0B1429] text-[#3B4E73] border border-[#142240] line-through cursor-not-allowed'
                      : isEnabled
                      ? 'bg-gradient-to-b from-[#0E7490] to-[#0B4F6C] text-white border border-[#2DD4BF] shadow-[0_2px_10px_rgba(45,212,191,0.28)] hover:from-[#128EAE] hover:to-[#0E6488] active:scale-95 cursor-pointer'
                      : 'bg-[#0C1D3A] text-[#5F8A9C] border border-[#163150] cursor-default'
                  }`}
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
