import React, { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import { Volume2, VolumeX, SlidersHorizontal, RotateCcw } from 'lucide-react';
import {
  PUZZLE_BANK,
  PuzzleCategory,
  PuzzleItem,
  layoutPuzzleToGrid,
  normalizeForSolve,
  isVowel,
  getUniqueLettersInPhrase,
} from './data/puzzles';
import {
  WheelWedge,
  VOWEL_COST,
  SOLO_MAX_LIVES,
} from './data/wheelConfig';
import { soundEngine } from './utils/soundEngine';
import { PuzzleBoard } from './components/PuzzleBoard';
import { SpinningWheel, SpinningWheelHandle } from './components/SpinningWheel';
import { Scoreboard, Player, formatGBP } from './components/Scoreboard';
import {
  ActionButtons,
  LetterKeyboard,
  TurnPhase,
} from './components/ControlDeck';
import { StartScreen, GameStartConfig } from './components/StartScreen';
import {
  SolveModal,
  CustomPuzzleModal,
  FreeSpinModal,
  RoundEndModal,
} from './components/Modals';
import { ConfettiOverlay } from './components/ConfettiOverlay';

const HIGH_SCORE_STORAGE_KEY = 'grand_wheel_solo_high_score';

function loadSoloHighScore(): number {
  try {
    const raw = localStorage.getItem(HIGH_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveSoloHighScore(score: number): void {
  try {
    localStorage.setItem(HIGH_SCORE_STORAGE_KEY, String(score));
  } catch {
    // ignore storage errors
  }
}

type BannerTone = 'neutral' | 'gold' | 'teal' | 'danger';

interface StatusBanner {
  headline: string;
  detail: string;
  tone: BannerTone;
}

interface PendingFreeSpin {
  reason: string;
  costLifeInSolo: boolean;
}

export default function App() {
  const [screen, setScreen] = useState<'START' | 'GAME'>('START');
  const [muted, setMuted] = useState<boolean>(false);

  // Game session state
  const [players, setPlayers] = useState<Player[]>([
    { id: 0, name: 'Solo Contestant', roundBank: 0, totalScore: 0, freeSpins: 0 },
  ]);
  const [activePlayerIndex, setActivePlayerIndex] = useState<number>(0);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [categoryFilter, setCategoryFilter] = useState<PuzzleCategory | 'ALL'>('ALL');
  const [usedPuzzleIds, setUsedPuzzleIds] = useState<string[]>([]);

  // Solo mode state
  const [soloLives, setSoloLives] = useState<number>(SOLO_MAX_LIVES);
  const [soloHighScore, setSoloHighScore] = useState<number>(() => loadSoloHighScore());
  const [isNewHighScore, setIsNewHighScore] = useState<boolean>(false);

  // Active puzzle state
  const [currentPuzzle, setCurrentPuzzle] = useState<PuzzleItem>(PUZZLE_BANK[0]);
  const [guessedLetters, setGuessedLetters] = useState<Set<string>>(() => new Set());
  const [revealedPositions, setRevealedPositions] = useState<Set<string>>(() => new Set());
  const [highlightedPositions, setHighlightedPositions] = useState<Set<string>>(() => new Set());

  // Turn state
  const [phase, setPhase] = useState<TurnPhase>('CHOOSE_ACTION');
  const [activeWedge, setActiveWedge] = useState<WheelWedge | null>(null);
  const [banner, setBanner] = useState<StatusBanner>({
    headline: 'Ready to Spin',
    detail: 'Spin the wheel, drag it directly, or solve the puzzle.',
    tone: 'neutral',
  });

  // Modals & celebration
  const [solveOpen, setSolveOpen] = useState<boolean>(false);
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);
  const [pendingStartConfig, setPendingStartConfig] = useState<GameStartConfig | null>(null);
  const [pendingFreeSpin, setPendingFreeSpin] = useState<PendingFreeSpin | null>(null);
  const [lastRoundBanked, setLastRoundBanked] = useState<number>(0);
  const [roundWinner, setRoundWinner] = useState<Player | null>(null);
  const [confettiActive, setConfettiActive] = useState<boolean>(false);

  const wheelRef = useRef<SpinningWheelHandle | null>(null);
  const timersRef = useRef<number[]>([]);

  const isSoloMode = players.length === 1;
  const activePlayer = players[activePlayerIndex] ?? players[0];

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearScheduledTimers();
  }, [clearScheduledTimers]);

  // Compute grid layout for current puzzle
  const boardLayout = useMemo(
    () => layoutPuzzleToGrid(currentPuzzle.phrase),
    [currentPuzzle.phrase]
  );

  // Track remaining unguessed consonants and vowels in the puzzle
  const { hasRemainingConsonants, hasRemainingVowels, allLetterKeys } = useMemo(() => {
    const unique = getUniqueLettersInPhrase(currentPuzzle.phrase);
    let remCons = false;
    let remVow = false;
    unique.forEach((ch) => {
      if (!guessedLetters.has(ch)) {
        if (isVowel(ch)) remVow = true;
        else remCons = true;
      }
    });

    const keys: string[] = [];
    boardLayout.grid.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (cell.isLetter) {
          keys.push(`${r}-${c}`);
        }
      });
    });

    return {
      hasRemainingConsonants: remCons,
      hasRemainingVowels: remVow,
      allLetterKeys: keys,
    };
  }, [currentPuzzle.phrase, guessedLetters, boardLayout.grid]);

  // Pick a fresh puzzle from the built-in bank
  const pickNextPuzzle = useCallback(
    (filter: PuzzleCategory | 'ALL', alreadyUsed: string[]): { puzzle: PuzzleItem; nextUsed: string[] } => {
      const pool =
        filter === 'ALL'
          ? PUZZLE_BANK
          : PUZZLE_BANK.filter((p) => p.category === filter);

      let available = pool.filter((p) => !alreadyUsed.includes(p.id));
      let updatedUsed = [...alreadyUsed];

      if (available.length === 0) {
        // Cycled through all puzzles in category; reset cycle
        available = pool;
        updatedUsed = [];
      }

      const chosen = available[Math.floor(Math.random() * available.length)];
      updatedUsed.push(chosen.id);
      return { puzzle: chosen, nextUsed: updatedUsed };
    },
    []
  );

  // Initialize a round with a specific puzzle
  const startRoundWithPuzzle = useCallback(
    (
      puzzle: PuzzleItem,
      nextRoundNum: number,
      startingPlayerIdx: number,
      playerList: Player[]
    ) => {
      clearScheduledTimers();
      setCurrentPuzzle(puzzle);
      setRoundNumber(nextRoundNum);
      setGuessedLetters(new Set());
      setRevealedPositions(new Set());
      setHighlightedPositions(new Set());
      setActiveWedge(null);
      setPhase('CHOOSE_ACTION');
      setSolveOpen(false);
      setPendingFreeSpin(null);
      setRoundWinner(null);
      setConfettiActive(false);
      setIsNewHighScore(false);
      setActivePlayerIndex(startingPlayerIdx);

      // Reset round banks for all players at the start of a new round
      setPlayers(playerList.map((p) => ({ ...p, roundBank: 0 })));

      const starterName = playerList[startingPlayerIdx]?.name ?? 'Player 1';
      setBanner({
        headline: `${starterName}'s Turn`,
        detail: 'Spin the wheel or solve the puzzle to begin the round.',
        tone: 'neutral',
      });
    },
    [clearScheduledTimers]
  );

  // Start a new game from StartScreen
  const handleStartGame = useCallback(
    (config: GameStartConfig, customPuzzle?: PuzzleItem) => {
      soundEngine.unlock();
      const freshPlayers: Player[] = config.playerNames.map((name, idx) => ({
        id: idx,
        name,
        roundBank: 0,
        totalScore: 0,
        freeSpins: 0,
      }));

      setCategoryFilter(config.selectedCategory);
      setSoloLives(SOLO_MAX_LIVES);

      if (customPuzzle) {
        setUsedPuzzleIds([]);
        setScreen('GAME');
        startRoundWithPuzzle(customPuzzle, 1, 0, freshPlayers);
      } else {
        const { puzzle, nextUsed } = pickNextPuzzle(config.selectedCategory, []);
        setUsedPuzzleIds(nextUsed);
        setScreen('GAME');
        startRoundWithPuzzle(puzzle, 1, 0, freshPlayers);
      }
    },
    [pickNextPuzzle, startRoundWithPuzzle]
  );

  // Advance turn (or deduct life in Solo mode)
  const applyTurnPenalty = useCallback(
    (reasonText: string, costLifeInSolo: boolean) => {
      setActiveWedge(null);
      if (isSoloMode) {
        if (costLifeInSolo) {
          setSoloLives((prev) => {
            const remaining = Math.max(0, prev - 1);
            if (remaining === 0) {
              // Reveal entire board & end solo run
              setRevealedPositions(new Set(allLetterKeys));
              setPhase('SOLO_GAME_OVER');
              setBanner({
                headline: 'Out of Lives',
                detail: 'The full puzzle has been revealed.',
                tone: 'danger',
              });
            } else {
              setPhase('CHOOSE_ACTION');
              setBanner({
                headline: `${reasonText} · ${remaining} ${remaining === 1 ? 'life' : 'lives'} left`,
                detail: 'Spin again, buy a vowel, or solve the puzzle.',
                tone: 'danger',
              });
            }
            return remaining;
          });
        } else {
          setPhase('CHOOSE_ACTION');
          setBanner({
            headline: reasonText,
            detail: 'Round bank reset to £0. Spin again to rebuild!',
            tone: 'danger',
          });
        }
      } else {
        const nextIdx = (activePlayerIndex + 1) % players.length;
        const nextName = players[nextIdx].name;
        setActivePlayerIndex(nextIdx);
        setPhase('CHOOSE_ACTION');
        setBanner({
          headline: `${reasonText} · ${nextName}'s Turn`,
          detail: `${nextName}, spin the wheel or solve the puzzle.`,
          tone: 'neutral',
        });
      }
    },
    [isSoloMode, allLetterKeys, activePlayerIndex, players]
  );

  // Trigger round victory celebration
  const triggerRoundWin = useCallback(
    (winningPlayerIdx: number, updatedPlayers: Player[]) => {
      clearScheduledTimers();
      const winner = updatedPlayers[winningPlayerIdx];
      const earned = winner.roundBank;
      const newTotal = winner.totalScore + earned;

      const finalPlayers = updatedPlayers.map((p, idx) =>
        idx === winningPlayerIdx
          ? { ...p, totalScore: newTotal, roundBank: 0 }
          : { ...p, roundBank: 0 }
      );

      setPlayers(finalPlayers);
      setRoundWinner(finalPlayers[winningPlayerIdx]);
      setLastRoundBanked(earned);
      setRevealedPositions(new Set(allLetterKeys));
      setHighlightedPositions(new Set());
      setActiveWedge(null);
      setSolveOpen(false);
      setPhase('ROUND_WON');
      setConfettiActive(true);
      soundEngine.playVictoryFanfare();

      if (updatedPlayers.length === 1) {
        // Restore 1 life up to max in Solo mode on round completion
        setSoloLives((prev) => Math.min(SOLO_MAX_LIVES, prev + 1));
        if (newTotal > soloHighScore) {
          setSoloHighScore(newTotal);
          saveSoloHighScore(newTotal);
          setIsNewHighScore(true);
        }
      }

      setBanner({
        headline: `${winner.name} Solved the Puzzle!`,
        detail: `Banked ${formatGBP(earned)} into total score.`,
        tone: 'gold',
      });
    },
    [clearScheduledTimers, allLetterKeys, soloHighScore]
  );

  // Wheel spin lifecycle
  const canSpin =
    screen === 'GAME' && phase === 'CHOOSE_ACTION' && hasRemainingConsonants;

  const canBuyVowel =
    screen === 'GAME' &&
    phase === 'CHOOSE_ACTION' &&
    activePlayer.roundBank >= VOWEL_COST &&
    hasRemainingVowels;

  const canSolve =
    screen === 'GAME' &&
    (phase === 'CHOOSE_ACTION' || phase === 'PICK_VOWEL');

  const handleSpinButton = useCallback(() => {
    if (!canSpin) return;
    wheelRef.current?.spin();
  }, [canSpin]);

  const handleWheelSpinStart = useCallback(() => {
    setPhase('SPINNING');
    setActiveWedge(null);
    setBanner({
      headline: `${activePlayer.name} is Spinning...`,
      detail: 'Good luck!',
      tone: 'gold',
    });
  }, [activePlayer.name]);

  const handleWheelSpinComplete = useCallback(
    (wedge: WheelWedge) => {
      setActiveWedge(wedge);

      if (wedge.type === 'bankrupt') {
        soundEngine.playBankrupt();
        // Reset active player's round bank to £0
        setPlayers((prev) =>
          prev.map((p, idx) =>
            idx === activePlayerIndex ? { ...p, roundBank: 0 } : p
          )
        );

        if (activePlayer.freeSpins > 0 && !isSoloMode) {
          setPendingFreeSpin({
            reason: 'You landed on BANKRUPT (round bank reset to £0).',
            costLifeInSolo: false,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          setBanner({
            headline: 'BANKRUPT!',
            detail: `${activePlayer.name} loses their round bank.`,
            tone: 'danger',
          });
          scheduleTimer(() => {
            applyTurnPenalty('BANKRUPT', false);
          }, 900);
        }
        return;
      }

      if (wedge.type === 'lose_turn') {
        soundEngine.playLoseTurn();
        if (activePlayer.freeSpins > 0) {
          setPendingFreeSpin({
            reason: 'You landed on LOSE A TURN.',
            costLifeInSolo: true,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          setBanner({
            headline: 'LOSE A TURN',
            detail: isSoloMode
              ? 'Tough break — 1 life lost.'
              : `${activePlayer.name}'s turn ends.`,
            tone: 'danger',
          });
          scheduleTimer(() => {
            applyTurnPenalty('Lose a Turn', true);
          }, 850);
        }
        return;
      }

      if (wedge.type === 'free_spin') {
        soundEngine.playFreeSpin();
        setPlayers((prev) =>
          prev.map((p, idx) =>
            idx === activePlayerIndex
              ? { ...p, freeSpins: p.freeSpins + 1 }
              : p
          )
        );
        setPhase('CHOOSE_ACTION');
        setBanner({
          headline: 'FREE SPIN Earned!',
          detail: `${activePlayer.name} collected a Free Spin token. Spin again!`,
          tone: 'teal',
        });
        return;
      }

      // Cash wedge
      if (wedge.isTopValue) {
        soundEngine.playFreeSpin();
      }
      setPhase('PICK_CONSONANT');
      setBanner({
        headline: `${wedge.label} per Consonant`,
        detail: `${activePlayer.name}, pick any available consonant.`,
        tone: 'gold',
      });
    },
    [
      activePlayerIndex,
      activePlayer.freeSpins,
      activePlayer.name,
      isSoloMode,
      scheduleTimer,
      applyTurnPenalty,
    ]
  );

  // Handle letter pick (consonant after spin OR vowel after Buy a Vowel)
  const handleSelectLetter = useCallback(
    (rawLetter: string) => {
      const letter = rawLetter.toUpperCase();
      if (guessedLetters.has(letter)) return;
      if (phase !== 'PICK_CONSONANT' && phase !== 'PICK_VOWEL') return;

      const isBuyingVowel = phase === 'PICK_VOWEL';
      if (isBuyingVowel && !isVowel(letter)) return;
      if (!isBuyingVowel && isVowel(letter)) return;

      soundEngine.unlock();

      // Mark letter as guessed
      const nextGuessed = new Set(guessedLetters);
      nextGuessed.add(letter);
      setGuessedLetters(nextGuessed);

      // Deduct vowel cost immediately if buying vowel
      let workingPlayers = players;
      if (isBuyingVowel) {
        workingPlayers = players.map((p, idx) =>
          idx === activePlayerIndex
            ? { ...p, roundBank: Math.max(0, p.roundBank - VOWEL_COST) }
            : p
        );
        setPlayers(workingPlayers);
      }

      // Find all matching cells in board order (left-to-right, top-to-bottom)
      const matchingKeys: string[] = [];
      boardLayout.grid.forEach((row, r) => {
        row.forEach((cell, c) => {
          if (cell.isLetter && cell.char === letter) {
            matchingKeys.push(`${r}-${c}`);
          }
        });
      });

      if (matchingKeys.length === 0) {
        // Wrong letter guess
        soundEngine.playBuzzer();
        const currentP = workingPlayers[activePlayerIndex];
        if (currentP.freeSpins > 0) {
          setPendingFreeSpin({
            reason: `There is no "${letter}" in the puzzle.`,
            costLifeInSolo: true,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          setPhase('REVEALING');
          setBanner({
            headline: `No "${letter}" on the Board`,
            detail: isSoloMode ? 'Wrong guess — 1 life lost.' : 'Passing turn...',
            tone: 'danger',
          });
          scheduleTimer(() => {
            applyTurnPenalty(`No "${letter}"`, true);
          }, 750);
        }
        return;
      }

      // Matching letter found! Staggered highlight + 3D tile flip sequence
      setPhase('REVEALING');
      const count = matchingKeys.length;
      const earned =
        !isBuyingVowel && activeWedge ? activeWedge.value * count : 0;

      setBanner({
        headline:
          count === 1
            ? `1 "${letter}" Found!${earned > 0 ? ` +${formatGBP(earned)}` : ''}`
            : `${count} "${letter}"s Found!${earned > 0 ? ` +${formatGBP(earned)}` : ''}`,
        detail: 'Revealing tiles on the board...',
        tone: isBuyingVowel ? 'teal' : 'gold',
      });

      // Highlight matching tiles first
      setHighlightedPositions(new Set(matchingKeys));

      matchingKeys.forEach((key, index) => {
        scheduleTimer(() => {
          soundEngine.playTileChime(index);
          setRevealedPositions((prev) => {
            const next = new Set(prev);
            next.add(key);
            return next;
          });
          setHighlightedPositions((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
        }, 180 + index * 260);
      });

      const finishDelay = 180 + matchingKeys.length * 260 + 260;
      scheduleTimer(() => {
        let updatedPlayers = workingPlayers;
        if (earned > 0) {
          updatedPlayers = workingPlayers.map((p, idx) =>
            idx === activePlayerIndex
              ? { ...p, roundBank: p.roundBank + earned }
              : p
          );
          setPlayers(updatedPlayers);
        }

        // Check if every letter on the board is now revealed
        const nextRevealed = new Set(revealedPositions);
        matchingKeys.forEach((k) => nextRevealed.add(k));
        const allSolved = allLetterKeys.every((k) => nextRevealed.has(k));

        if (allSolved) {
          triggerRoundWin(activePlayerIndex, updatedPlayers);
        } else {
          // Check if consonants are exhausted after this reveal
          const unique = getUniqueLettersInPhrase(currentPuzzle.phrase);
          let consLeft = false;
          unique.forEach((ch) => {
            if (!isVowel(ch) && !nextGuessed.has(ch)) consLeft = true;
          });

          setPhase('CHOOSE_ACTION');
          setBanner({
            headline: `${updatedPlayers[activePlayerIndex].name} Keeps Their Turn`,
            detail: !consLeft
              ? 'All consonants revealed — Buy a Vowel or Solve the puzzle!'
              : 'Spin again, buy a vowel, or solve the puzzle.',
            tone: 'neutral',
          });
        }
      }, finishDelay);
    },
    [
      guessedLetters,
      phase,
      players,
      activePlayerIndex,
      boardLayout.grid,
      activeWedge,
      isSoloMode,
      scheduleTimer,
      applyTurnPenalty,
      revealedPositions,
      allLetterKeys,
      triggerRoundWin,
      currentPuzzle.phrase,
    ]
  );

  // Handle Solve submission
  const handleSubmitSolve = useCallback(
    (guess: string) => {
      soundEngine.unlock();
      const normalizedGuess = normalizeForSolve(guess);
      const normalizedAnswer = normalizeForSolve(currentPuzzle.phrase);

      if (normalizedGuess === normalizedAnswer) {
        triggerRoundWin(activePlayerIndex, players);
      } else {
        soundEngine.playBuzzer();
        setSolveOpen(false);
        if (activePlayer.freeSpins > 0) {
          setPendingFreeSpin({
            reason: `"${guess.toUpperCase()}" was not correct.`,
            costLifeInSolo: true,
          });
          setPhase('FREE_SPIN_PROMPT');
        } else {
          applyTurnPenalty('Incorrect Solve', true);
        }
      }
    },
    [
      currentPuzzle.phrase,
      triggerRoundWin,
      activePlayerIndex,
      players,
      activePlayer.freeSpins,
      applyTurnPenalty,
    ]
  );

  // Free Spin modal handlers
  const handleUseFreeSpin = useCallback(() => {
    soundEngine.playFreeSpin();
    setPlayers((prev) =>
      prev.map((p, idx) =>
        idx === activePlayerIndex
          ? { ...p, freeSpins: Math.max(0, p.freeSpins - 1) }
          : p
      )
    );
    setPendingFreeSpin(null);
    setPhase('CHOOSE_ACTION');
    setBanner({
      headline: `Free Spin Used · ${activePlayer.name} Keeps Turn`,
      detail: 'Spin the wheel, buy a vowel, or solve the puzzle.',
      tone: 'teal',
    });
  }, [activePlayerIndex, activePlayer.name]);

  const handleDeclineFreeSpin = useCallback(() => {
    const info = pendingFreeSpin;
    setPendingFreeSpin(null);
    applyTurnPenalty('Turn Passed', info?.costLifeInSolo ?? true);
  }, [pendingFreeSpin, applyTurnPenalty]);

  // Next round handler
  const handleNextRound = useCallback(() => {
    const { puzzle, nextUsed } = pickNextPuzzle(categoryFilter, usedPuzzleIds);
    setUsedPuzzleIds(nextUsed);
    const nextStarter = isSoloMode ? 0 : roundNumber % players.length;
    startRoundWithPuzzle(puzzle, roundNumber + 1, nextStarter, players);
  }, [
    pickNextPuzzle,
    categoryFilter,
    usedPuzzleIds,
    isSoloMode,
    roundNumber,
    players,
    startRoundWithPuzzle,
  ]);

  // Solo Play Again handler
  const handlePlayAgainSolo = useCallback(() => {
    const resetPlayers = players.map((p) => ({
      ...p,
      roundBank: 0,
      totalScore: 0,
      freeSpins: 0,
    }));
    setSoloLives(SOLO_MAX_LIVES);
    const { puzzle, nextUsed } = pickNextPuzzle(categoryFilter, usedPuzzleIds);
    setUsedPuzzleIds(nextUsed);
    startRoundWithPuzzle(puzzle, 1, 0, resetPlayers);
  }, [players, pickNextPuzzle, categoryFilter, usedPuzzleIds, startRoundWithPuzzle]);

  // Custom puzzle loader
  const handleLoadCustomPuzzle = useCallback(
    (category: string, phrase: string) => {
      const customItem: PuzzleItem = {
        id: `custom-${Date.now()}`,
        category,
        phrase,
      };
      setCustomModalOpen(false);

      if (screen === 'START' && pendingStartConfig) {
        const cfg = pendingStartConfig;
        setPendingStartConfig(null);
        handleStartGame(cfg, customItem);
      } else {
        const nextRoundNum = phase === 'ROUND_WON' ? roundNumber + 1 : roundNumber;
        startRoundWithPuzzle(customItem, nextRoundNum, activePlayerIndex, players);
      }
    },
    [
      screen,
      pendingStartConfig,
      handleStartGame,
      phase,
      roundNumber,
      startRoundWithPuzzle,
      activePlayerIndex,
      players,
    ]
  );

  // Mute toggle
  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  // Physical keyboard shortcuts
  useEffect(() => {
    if (screen !== 'GAME' || solveOpen || customModalOpen || pendingFreeSpin) {
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (e.code === 'Space' && canSpin) {
        e.preventDefault();
        wheelRef.current?.spin();
        return;
      }

      if (e.key === 'Escape' && phase === 'PICK_VOWEL') {
        setPhase('CHOOSE_ACTION');
        setBanner({
          headline: `${activePlayer.name}'s Turn`,
          detail: 'Spin the wheel, buy a vowel, or solve the puzzle.',
          tone: 'neutral',
        });
        return;
      }

      if (
        (phase === 'PICK_CONSONANT' || phase === 'PICK_VOWEL') &&
        /^[a-zA-Z]$/.test(e.key)
      ) {
        const upper = e.key.toUpperCase();
        if (phase === 'PICK_CONSONANT' && !isVowel(upper)) {
          handleSelectLetter(upper);
        } else if (phase === 'PICK_VOWEL' && isVowel(upper)) {
          handleSelectLetter(upper);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    solveOpen,
    customModalOpen,
    pendingFreeSpin,
    canSpin,
    phase,
    activePlayer.name,
    handleSelectLetter,
  ]);

  const bannerColors: Record<BannerTone, string> = {
    neutral: 'bg-[#0B1734]/95 border-[#223A6B] text-white',
    gold: 'bg-[#172854]/95 border-[#F5B942]/80 text-[#FFE08A]',
    teal: 'bg-[#0B2640]/95 border-[#2DD4BF]/75 text-[#5EEAD4]',
    danger: 'bg-[#2A1026]/95 border-[#F43F5E]/75 text-[#FDA4AF]',
  };

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden studio-stage-bg flex flex-col">
      {/* Top Broadcast Bar (Clean 3-Zone Header) */}
      <header className="h-13 shrink-0 border-b border-[#182B54] bg-[#050C1E]/85 backdrop-blur-sm px-4 lg:px-6">
        <div className="h-full max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              clearScheduledTimers();
              setScreen('START');
            }}
            className="text-xl sm:text-2xl font-bold tracking-[0.08em] uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#FFF3C4] to-[#E5A920] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A] rounded"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Grand Wheel
          </button>

          {/* Zone 2: Clean Contextual Nav Actions */}
          {screen === 'GAME' ? (
            <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-[#9DB2D6]">
              <span className="hidden sm:inline whitespace-nowrap shrink-0 text-[#CBD5E1]">
                Round {roundNumber} · {currentPuzzle.category}
              </span>
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="inline-flex items-center gap-1.5 hover:text-[#FFE08A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Host Puzzle</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearScheduledTimers();
                  setScreen('START');
                }}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>New Game</span>
              </button>
            </nav>
          ) : (
            <div className="hidden sm:block text-xs text-[#8FA5CC] whitespace-nowrap">
              46 Built-in Puzzles · 5 Categories · Custom Host Mode
            </div>
          )}

          {/* Zone 3: Sound Mute / Unmute Toggle */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D1C40] border border-[#1E3563] text-xs font-semibold text-[#D6E3FA] hover:border-[#F5B942]/70 hover:text-white transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFE08A]"
            >
              {muted ? (
                <>
                  <VolumeX className="w-4 h-4 text-[#FB7185]" />
                  <span className="hidden sm:inline">Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#FFE08A]" />
                  <span className="hidden sm:inline">Sound On</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {screen === 'START' ? (
        <StartScreen
          soloHighScore={soloHighScore}
          onStartGame={(cfg) => handleStartGame(cfg)}
          onOpenCustomPuzzle={(cfg) => {
            setPendingStartConfig(cfg);
            setCustomModalOpen(true);
          }}
        />
      ) : (
        <main className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-3 lg:py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
          {/* LEFT STAGE COLUMN: Interactive 24-Wedge Wheel + Turn Banner + Action Buttons */}
          <section className="lg:col-span-5 flex flex-col items-center justify-between gap-2.5 min-h-0 order-2 lg:order-1">
            {/* Spinning Wheel Canvas */}
            <SpinningWheel
              ref={wheelRef}
              canSpin={canSpin}
              onSpinStart={handleWheelSpinStart}
              onSpinComplete={handleWheelSpinComplete}
            />

            {/* Status Readout + Primary Action Controls */}
            <div className="w-full max-w-md space-y-2.5 shrink-0">
              {/* Live Stage Readout Banner */}
              <div
                aria-live="polite"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-center transition-colors duration-200 ${bannerColors[banner.tone]}`}
              >
                <div
                  className="text-base sm:text-lg font-bold tracking-wide uppercase leading-tight truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  {banner.headline}
                </div>
                <div className="text-xs text-[#C8D7F2] mt-0.5 truncate">
                  {banner.detail}
                </div>
              </div>

              {/* Action Buttons: Spin / Buy Vowel / Solve */}
              <ActionButtons
                phase={phase}
                canSpin={canSpin}
                canBuyVowel={canBuyVowel}
                canSolve={canSolve}
                hasRemainingConsonants={hasRemainingConsonants}
                hasRemainingVowels={hasRemainingVowels}
                playerRoundBank={activePlayer.roundBank}
                onSpin={handleSpinButton}
                onBuyVowel={() => {
                  setPhase('PICK_VOWEL');
                  setBanner({
                    headline: `Buy a Vowel · £${VOWEL_COST}`,
                    detail: `${activePlayer.name}, select A, E, I, O, or U.`,
                    tone: 'teal',
                  });
                }}
                onCancelVowel={() => {
                  setPhase('CHOOSE_ACTION');
                  setBanner({
                    headline: `${activePlayer.name}'s Turn`,
                    detail: 'Spin the wheel, buy a vowel, or solve the puzzle.',
                    tone: 'neutral',
                  });
                }}
                onSolve={() => setSolveOpen(true)}
              />
            </div>
          </section>

          {/* RIGHT STAGE COLUMN: Puzzle Board + Scoreboard + A-Z Keyboard */}
          <section className="lg:col-span-7 flex flex-col justify-between gap-3 min-h-0 order-1 lg:order-2">
            {/* 4-Row Game Show Puzzle Board + Category Banner */}
            <div className="shrink-0">
              <PuzzleBoard
                grid={boardLayout.grid}
                category={currentPuzzle.category}
                revealedPositions={revealedPositions}
                highlightedPositions={highlightedPositions}
              />
            </div>

            {/* 1-3 Player Scoreboard */}
            <div className="shrink-0">
              <Scoreboard
                players={players}
                activePlayerIndex={activePlayerIndex}
                isSoloMode={isSoloMode}
                soloLives={soloLives}
                soloHighScore={soloHighScore}
              />
            </div>

            {/* Separated Consonants & Vowels On-Screen Keyboard */}
            <div className="shrink-0">
              <LetterKeyboard
                phase={phase}
                guessedLetters={guessedLetters}
                onSelectLetter={handleSelectLetter}
                activeWedgeValue={activeWedge?.type === 'cash' ? activeWedge.value : null}
              />
            </div>
          </section>
        </main>
      )}

      {/* Confetti Celebration */}
      <ConfettiOverlay active={confettiActive} />

      {/* Solve Modal */}
      <SolveModal
        isOpen={solveOpen}
        category={currentPuzzle.category}
        playerName={activePlayer.name}
        onClose={() => setSolveOpen(false)}
        onSubmitSolve={handleSubmitSolve}
      />

      {/* Host / Custom Puzzle Modal */}
      <CustomPuzzleModal
        isOpen={customModalOpen}
        onClose={() => {
          setCustomModalOpen(false);
          setPendingStartConfig(null);
        }}
        onLoadCustomPuzzle={handleLoadCustomPuzzle}
      />

      {/* Free Spin Decision Modal */}
      <FreeSpinModal
        isOpen={phase === 'FREE_SPIN_PROMPT' && pendingFreeSpin !== null}
        playerName={activePlayer.name}
        reason={pendingFreeSpin?.reason ?? ''}
        remainingTokens={activePlayer.freeSpins}
        onUseFreeSpin={handleUseFreeSpin}
        onDecline={handleDeclineFreeSpin}
      />

      {/* Round Won / Solo Game Over Modal */}
      <RoundEndModal
        mode={
          phase === 'ROUND_WON'
            ? 'ROUND_WON'
            : phase === 'SOLO_GAME_OVER'
            ? 'SOLO_GAME_OVER'
            : null
        }
        winner={roundWinner}
        bankedAmount={lastRoundBanked}
        phrase={currentPuzzle.phrase}
        category={currentPuzzle.category}
        players={players}
        isSoloMode={isSoloMode}
        soloHighScore={soloHighScore}
        isNewHighScore={isNewHighScore}
        onNextRound={handleNextRound}
        onPlayAgain={handlePlayAgainSolo}
        onOpenCustom={() => setCustomModalOpen(true)}
      />
    </div>
  );
}
