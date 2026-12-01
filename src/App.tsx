import React, {
  useState,
  useRef,
  useMemo,
  useCallback,
  useEffect,
} from 'react';
import { Volume2, VolumeX, SlidersHorizontal } from 'lucide-react';
import {
  PUZZLE_BANK,
  PuzzleItem,
  layoutPuzzleToGrid,
  normalizeForSolve,
  isVowel,
  CONSONANTS,
  VOWELS,
  getUniqueLettersInPhrase,
} from './data/puzzles';
import { WheelWedge } from './data/wheelConfig';
import { soundEngine } from './utils/soundEngine';
import { PuzzleBoard } from './components/PuzzleBoard';
import {
  SpinningWheel,
  SpinningWheelHandle,
} from './components/SpinningWheel';
import {
  RoundPotBar,
  VotingChartPanel,
  HostControlsBar,
  DemocracyPhase,
  VoteLeader,
  formatGBP,
} from './components/DemocracyPanels';
import {
  CompactLetterTracker,
  SessionLeaderboard,
  StreamChatPanel,
  LeaderboardEntry,
  ChatMessage,
} from './components/LeaderboardChat';
import { WinnerBanner } from './components/WinnerBanner';
import { CustomPuzzleModal } from './components/Modals';
import { ConfettiOverlay } from './components/ConfettiOverlay';

const STARTING_ROUND_POT = 500;
const MIN_SOLVE_REWARD = 500;
const AUTO_NEXT_SECONDS = 5;
const MAX_CHAT_MESSAGES = 60;

const SIMULATED_VIEWERS = [
  'PixelFox',
  'NeonMoth',
  'TriviaKing',
  'LunaStar',
  'QuizWhiz',
  'Kestrel99',
  'Bramble',
  'EchoWave',
  'SunnySide',
  'VelvetOwl',
  'MintTea',
  'Cobalt_7',
  'WaffleCat',
  'ArcadeJay',
  'Starling',
  'CipherMax',
  'MapleLeaf',
  'GlitchBee',
  'NovaDrift',
  'CloverHQ',
  'BiscuitUK',
  'SaffronX',
  'PebbleRun',
  'Quasar88',
];

const COMMON_LETTERS = ['R', 'S', 'T', 'L', 'N', 'E', 'A', 'O', 'I', 'D', 'C', 'M', 'P', 'H'];

interface StatusInfo {
  headline: string;
  detail: string;
  tone: 'neutral' | 'gold' | 'teal' | 'danger';
}

export default function App() {
  const [muted, setMuted] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [voteDuration, setVoteDuration] = useState<number>(10);
  const [customModalOpen, setCustomModalOpen] = useState<boolean>(false);

  // Puzzle & round progression
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [usedPuzzleIds, setUsedPuzzleIds] = useState<string[]>(() => [
    PUZZLE_BANK[0].id,
  ]);
  const [currentPuzzle, setCurrentPuzzle] = useState<PuzzleItem>(() => {
    const initial = PUZZLE_BANK[Math.floor(Math.random() * PUZZLE_BANK.length)];
    return initial;
  });

  // Shared Round Pot & Session Leaderboard
  const [roundPot, setRoundPot] = useState<number>(STARTING_ROUND_POT);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lastWinnerUsername, setLastWinnerUsername] = useState<string | null>(null);

  // Board & voting state
  const [phase, setPhase] = useState<DemocracyPhase>('PREPARING');
  const [activeWedge, setActiveWedge] = useState<WheelWedge | null>(null);
  const [guessedLetters, setGuessedLetters] = useState<Set<string>>(() => new Set());
  const [revealedPositions, setRevealedPositions] = useState<Set<string>>(() => new Set());
  const [highlightedPositions, setHighlightedPositions] = useState<Set<string>>(() => new Set());

  // Voting countdown & tally
  const [voteTimeLeft, setVoteTimeLeft] = useState<number>(10);
  const [voteCounts, setVoteCounts] = useState<Record<string, number>>({});

  // Status display
  const [status, setStatus] = useState<StatusInfo>({
    headline: 'Democracy Mode Live',
    detail: 'Spinning wheel automatically — type A–Z to vote or full phrase to Instant Solve.',
    tone: 'gold',
  });

  // Winner & 5s auto-next state
  const [winnerInfo, setWinnerInfo] = useState<{
    username: string | null;
    awarded: number;
  } | null>(null);
  const [nextCountdown, setNextCountdown] = useState<number>(AUTO_NEXT_SECONDS);
  const [confettiActive, setConfettiActive] = useState<boolean>(false);

  // Chat state
  const [chatUsername, setChatUsername] = useState<string>('Player1');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      username: 'Studio',
      text: 'Welcome to Democracy Mode! Vote single letters (A–Z) during countdowns, or type the full phrase anytime to Instant Solve.',
      tag: 'system',
    },
  ]);

  // Refs for race-free async loop & Instant Solve interruption
  const wheelRef = useRef<SpinningWheelHandle | null>(null);
  const roundIdRef = useRef<number>(1);
  const phaseRef = useRef<DemocracyPhase>('PREPARING');
  const isPausedRef = useRef<boolean>(false);
  const roundPotRef = useRef<number>(STARTING_ROUND_POT);
  const currentPuzzleRef = useRef<PuzzleItem>(currentPuzzle);
  const guessedLettersRef = useRef<Set<string>>(guessedLetters);
  const revealedPositionsRef = useRef<Set<string>>(revealedPositions);
  const activeWedgeRef = useRef<WheelWedge | null>(null);
  const voteDurationRef = useRef<number>(voteDuration);
  const votesByUserRef = useRef<Map<string, string>>(new Map());
  const voteCountsRef = useRef<Record<string, number>>({});
  const voteTimeLeftRef = useRef<number>(10);
  const timersRef = useRef<number[]>([]);
  const voteIntervalRef = useRef<number | null>(null);
  const nextRoundIntervalRef = useRef<number | null>(null);
  const msgCounterRef = useRef<number>(1);

  // Sync refs with latest state
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);
  useEffect(() => {
    roundPotRef.current = roundPot;
  }, [roundPot]);
  useEffect(() => {
    currentPuzzleRef.current = currentPuzzle;
  }, [currentPuzzle]);
  useEffect(() => {
    guessedLettersRef.current = guessedLetters;
  }, [guessedLetters]);
  useEffect(() => {
    revealedPositionsRef.current = revealedPositions;
  }, [revealedPositions]);
  useEffect(() => {
    activeWedgeRef.current = activeWedge;
  }, [activeWedge]);
  useEffect(() => {
    voteDurationRef.current = voteDuration;
  }, [voteDuration]);

  // Keep initial usedPuzzleIds aligned with randomized first puzzle
  useEffect(() => {
    setUsedPuzzleIds([currentPuzzle.id]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const boardLayout = useMemo(
    () => layoutPuzzleToGrid(currentPuzzle.phrase),
    [currentPuzzle.phrase]
  );

  const allLetterKeys = useMemo(() => {
    const keys: string[] = [];
    boardLayout.grid.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (cell.isLetter) keys.push(`${r}-${c}`);
      });
    });
    return keys;
  }, [boardLayout.grid]);

  const allLetterKeysRef = useRef<string[]>(allLetterKeys);
  useEffect(() => {
    allLetterKeysRef.current = allLetterKeys;
  }, [allLetterKeys]);

  const boardLayoutRef = useRef(boardLayout);
  useEffect(() => {
    boardLayoutRef.current = boardLayout;
  }, [boardLayout]);

  const pushChat = useCallback(
    (
      username: string,
      text: string,
      tag?: ChatMessage['tag'],
      note?: string
    ) => {
      const id = `msg-${++msgCounterRef.current}`;
      setChatMessages((prev) => {
        const next = [...prev, { id, username, text, tag, note }];
        return next.length > MAX_CHAT_MESSAGES
          ? next.slice(next.length - MAX_CHAT_MESSAGES)
          : next;
      });
    },
    []
  );

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (voteIntervalRef.current !== null) {
      window.clearInterval(voteIntervalRef.current);
      voteIntervalRef.current = null;
    }
    if (nextRoundIntervalRef.current !== null) {
      window.clearInterval(nextRoundIntervalRef.current);
      nextRoundIntervalRef.current = null;
    }
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Compute live Top-3 Voted Letters
  const { topThree, totalVotes } = useMemo(() => {
    const entries = Object.entries(voteCounts).filter(([, c]) => c > 0);
    const total = entries.reduce((sum, [, c]) => sum + c, 0);
    entries.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const leaders: VoteLeader[] = entries.slice(0, 3).map(([letter, count]) => ({
      letter,
      count,
      percent: total > 0 ? (count / total) * 100 : 0,
    }));
    return { topThree: leaders, totalVotes: total };
  }, [voteCounts]);

  // Pick a fresh puzzle from built-in bank
  const pickFreshPuzzle = useCallback((): PuzzleItem => {
    let available = PUZZLE_BANK.filter((p) => !usedPuzzleIds.includes(p.id));
    let nextUsed = [...usedPuzzleIds];
    if (available.length === 0) {
      available = PUZZLE_BANK.filter((p) => p.id !== currentPuzzleRef.current.id);
      nextUsed = [];
    }
    const chosen = available[Math.floor(Math.random() * available.length)];
    nextUsed.push(chosen.id);
    setUsedPuzzleIds(nextUsed);
    return chosen;
  }, [usedPuzzleIds]);

  // Schedule an automatic wheel spin if not paused
  const scheduleAutoSpin = useCallback(
    (delayMs: number, expectedRoundId: number) => {
      scheduleTimeout(() => {
        if (roundIdRef.current !== expectedRoundId) return;
        if (isPausedRef.current) return;
        if (phaseRef.current === 'ROUND_WON' || phaseRef.current === 'SPINNING') {
          return;
        }
        wheelRef.current?.spin();
      }, delayMs);
    },
    [scheduleTimeout]
  );

  // Start a new round with a given puzzle
  const loadPuzzleRound = useCallback(
    (puzzle: PuzzleItem, nextRoundNum: number, customAnnouncement?: string) => {
      wheelRef.current?.stop();
      clearAllTimers();
      roundIdRef.current += 1;
      const myRoundId = roundIdRef.current;

      currentPuzzleRef.current = puzzle;
      setCurrentPuzzle(puzzle);
      setRoundNumber(nextRoundNum);

      roundPotRef.current = STARTING_ROUND_POT;
      setRoundPot(STARTING_ROUND_POT);

      const emptySet = new Set<string>();
      guessedLettersRef.current = emptySet;
      setGuessedLetters(emptySet);
      revealedPositionsRef.current = new Set<string>();
      setRevealedPositions(new Set<string>());
      setHighlightedPositions(new Set<string>());

      activeWedgeRef.current = null;
      setActiveWedge(null);

      votesByUserRef.current = new Map();
      voteCountsRef.current = {};
      setVoteCounts({});
      voteTimeLeftRef.current = voteDurationRef.current;
      setVoteTimeLeft(voteDurationRef.current);

      setWinnerInfo(null);
      setConfettiActive(false);
      setNextCountdown(AUTO_NEXT_SECONDS);

      phaseRef.current = 'PREPARING';
      setPhase('PREPARING');
      setStatus({
        headline: customAnnouncement || `Round ${nextRoundNum} · ${puzzle.category}`,
        detail: isPausedRef.current
          ? 'Auto-spin is paused. Press Resume Auto or Force Spin.'
          : 'Auto-spinning wheel in a moment...',
        tone: 'gold',
      });

      pushChat(
        'Studio',
        customAnnouncement
          ? `${customAnnouncement} (${puzzle.category}) — Round Pot starts at ${formatGBP(STARTING_ROUND_POT)}.`
          : `Round ${nextRoundNum} started: ${puzzle.category} · Round Pot reset to ${formatGBP(STARTING_ROUND_POT)}.`,
        'system'
      );

      if (!isPausedRef.current) {
        scheduleAutoSpin(1200, myRoundId);
      }
    },
    [clearAllTimers, pushChat, scheduleAutoSpin]
  );

  // Trigger round completion (either Instant Solve by a username, or crowd completed final tile)
  const triggerRoundComplete = useCallback(
    (solverUsername: string | null) => {
      wheelRef.current?.stop();
      clearAllTimers();
      const myRoundId = roundIdRef.current;

      phaseRef.current = 'ROUND_WON';
      setPhase('ROUND_WON');

      // Reveal every tile immediately
      const fullRevealed = new Set(allLetterKeysRef.current);
      revealedPositionsRef.current = fullRevealed;
      setRevealedPositions(fullRevealed);
      setHighlightedPositions(new Set());

      const prize = Math.max(MIN_SOLVE_REWARD, roundPotRef.current);

      if (solverUsername) {
        setLastWinnerUsername(solverUsername);
        setLeaderboard((prev) => {
          const idx = prev.findIndex(
            (e) => e.username.toLowerCase() === solverUsername.toLowerCase()
          );
          let next: LeaderboardEntry[];
          if (idx >= 0) {
            next = prev.map((e, i) =>
              i === idx
                ? { ...e, points: e.points + prize, solves: e.solves + 1 }
                : e
            );
          } else {
            next = [
              ...prev,
              { username: solverUsername, points: prize, solves: 1 },
            ];
          }
          return next.sort(
            (a, b) => b.points - a.points || b.solves - a.solves
          );
        });
        setWinnerInfo({ username: solverUsername, awarded: prize });
        setStatus({
          headline: `Instant Solve by ${solverUsername}!`,
          detail: `Awarded ${formatGBP(prize)} to the Session Leaderboard.`,
          tone: 'gold',
        });
      } else {
        setWinnerInfo({ username: null, awarded: 0 });
        setStatus({
          headline: 'Board Completed!',
          detail: 'All letters revealed by democracy vote. Loading next puzzle...',
          tone: 'teal',
        });
      }

      setConfettiActive(true);
      soundEngine.playVictoryFanfare();
      setNextCountdown(AUTO_NEXT_SECONDS);

      let secondsLeft = AUTO_NEXT_SECONDS;
      nextRoundIntervalRef.current = window.setInterval(() => {
        if (roundIdRef.current !== myRoundId) return;
        secondsLeft -= 1;
        setNextCountdown(Math.max(0, secondsLeft));
        if (secondsLeft <= 0) {
          if (nextRoundIntervalRef.current !== null) {
            window.clearInterval(nextRoundIntervalRef.current);
            nextRoundIntervalRef.current = null;
          }
          const nextPuzzle = pickFreshPuzzle();
          loadPuzzleRound(nextPuzzle, roundNumber + 1);
        }
      }, 1000);
    },
    [clearAllTimers, pickFreshPuzzle, loadPuzzleRound, roundNumber]
  );

  // Resolve democracy voting when timer reaches 0
  const resolveVotingWindow = useCallback(() => {
    if (phaseRef.current !== 'VOTING') return;
    if (voteIntervalRef.current !== null) {
      window.clearInterval(voteIntervalRef.current);
      voteIntervalRef.current = null;
    }

    const myRoundId = roundIdRef.current;
    const counts = voteCountsRef.current;
    const entries = Object.entries(counts).filter(([, c]) => c > 0);

    if (entries.length === 0) {
      phaseRef.current = 'PREPARING';
      setPhase('PREPARING');
      setStatus({
        headline: 'No Votes Cast',
        detail: isPausedRef.current
          ? 'Paused — resume or force spin to continue.'
          : 'Re-spinning the wheel...',
        tone: 'neutral',
      });
      pushChat('Studio', 'No votes cast in time — re-spinning wheel.', 'system');
      if (!isPausedRef.current) {
        scheduleAutoSpin(1500, myRoundId);
      }
      return;
    }

    // Find max vote count & break ties randomly
    const maxCount = Math.max(...entries.map(([, c]) => c));
    const tiedLetters = entries
      .filter(([, c]) => c === maxCount)
      .map(([letter]) => letter);
    const chosen = tiedLetters[Math.floor(Math.random() * tiedLetters.length)];
    const wasTie = tiedLetters.length > 1;

    // Mark chosen letter as guessed
    const nextGuessed = new Set(guessedLettersRef.current);
    nextGuessed.add(chosen);
    guessedLettersRef.current = nextGuessed;
    setGuessedLetters(nextGuessed);

    // Find occurrences on the grid
    const matchingKeys: string[] = [];
    boardLayoutRef.current.grid.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (cell.isLetter && cell.char === chosen) {
          matchingKeys.push(`${r}-${c}`);
        }
      });
    });

    phaseRef.current = 'REVEALING';
    setPhase('REVEALING');

    if (matchingKeys.length === 0) {
      soundEngine.playBuzzer();
      setStatus({
        headline: `Vote Locked: "${chosen}" · Not on Board`,
        detail: wasTie
          ? `Won random tie-break (${maxCount} votes). Re-spinning shortly...`
          : `Won with ${maxCount} ${maxCount === 1 ? 'vote' : 'votes'}. Re-spinning shortly...`,
        tone: 'danger',
      });
      pushChat(
        'Studio',
        `Democracy picked "${chosen}" (${maxCount} ${maxCount === 1 ? 'vote' : 'votes'}${wasTie ? ', tie-break' : ''}) — Not in puzzle!`,
        'system'
      );

      scheduleTimeout(() => {
        if (roundIdRef.current !== myRoundId) return;
        if (phaseRef.current === 'ROUND_WON') return;
        phaseRef.current = 'PREPARING';
        setPhase('PREPARING');
        if (!isPausedRef.current) {
          scheduleAutoSpin(900, myRoundId);
        }
      }, 1100);
      return;
    }

    // Letter IS in puzzle! Flip matching tiles one-by-one
    const vowel = isVowel(chosen);
    const wedgeVal = activeWedgeRef.current?.value ?? 0;
    const count = matchingKeys.length;
    const cashEarned = vowel ? 0 : wedgeVal * count;

    setStatus({
      headline: vowel
        ? `Vowel "${chosen}" (${count}×) · Revealed (£0 Cash)`
        : `"${chosen}" (${count}×) · +${formatGBP(cashEarned)} to Pot!`,
      detail: wasTie
        ? `Won random tie-break (${maxCount} votes). Flipping tiles...`
        : `Won with ${maxCount} ${maxCount === 1 ? 'vote' : 'votes'}. Flipping tiles...`,
      tone: vowel ? 'teal' : 'gold',
    });

    pushChat(
      'Studio',
      vowel
        ? `Democracy picked vowel "${chosen}" (${count}× revealed, £0 added).`
        : `Democracy picked "${chosen}" (${count}× found) — +${formatGBP(cashEarned)} added to Round Pot!`,
      'system'
    );

    setHighlightedPositions(new Set(matchingKeys));

    matchingKeys.forEach((key, idx) => {
      scheduleTimeout(() => {
        if (roundIdRef.current !== myRoundId) return;
        if (phaseRef.current === 'ROUND_WON') return;
        soundEngine.playTileChime(idx);
        setRevealedPositions((prev) => {
          const next = new Set(prev);
          next.add(key);
          revealedPositionsRef.current = next;
          return next;
        });
        setHighlightedPositions((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      }, 160 + idx * 240);
    });

    const revealDoneMs = 160 + matchingKeys.length * 240 + 260;
    scheduleTimeout(() => {
      if (roundIdRef.current !== myRoundId) return;
      if (phaseRef.current === 'ROUND_WON') return;

      if (cashEarned > 0) {
        const nextPot = roundPotRef.current + cashEarned;
        roundPotRef.current = nextPot;
        setRoundPot(nextPot);
      }

      // Check if every letter on the board is now revealed
      const allDone = allLetterKeysRef.current.every((k) =>
        revealedPositionsRef.current.has(k)
      );
      if (allDone) {
        triggerRoundComplete(null);
      } else {
        phaseRef.current = 'PREPARING';
        setPhase('PREPARING');
        if (!isPausedRef.current) {
          scheduleAutoSpin(1300, myRoundId);
        }
      }
    }, revealDoneMs);
  }, [pushChat, scheduleAutoSpin, scheduleTimeout, triggerRoundComplete]);

  // Start the live voting countdown interval
  const startVotingCountdown = useCallback(
    (wedge: WheelWedge) => {
      const myRoundId = roundIdRef.current;
      votesByUserRef.current = new Map();
      voteCountsRef.current = {};
      setVoteCounts({});

      const initialSecs = voteDurationRef.current;
      voteTimeLeftRef.current = initialSecs;
      setVoteTimeLeft(initialSecs);

      phaseRef.current = 'VOTING';
      setPhase('VOTING');

      setStatus({
        headline: `Vote Now · ${wedge.label} per Consonant`,
        detail: 'Type A–Z in chat (1 vote per username). Vowels reveal for £0.',
        tone: 'teal',
      });

      if (voteIntervalRef.current !== null) {
        window.clearInterval(voteIntervalRef.current);
      }

      voteIntervalRef.current = window.setInterval(() => {
        if (roundIdRef.current !== myRoundId) return;
        if (phaseRef.current !== 'VOTING') return;
        if (isPausedRef.current) return; // Pause freezes countdown cleanly

        const next = Math.max(
          0,
          Math.round((voteTimeLeftRef.current - 0.1) * 10) / 10
        );
        voteTimeLeftRef.current = next;
        setVoteTimeLeft(next);

        if (next <= 0) {
          resolveVotingWindow();
        }
      }, 100);
    },
    [resolveVotingWindow]
  );

  // Wheel callbacks
  const handleSpinStart = useCallback(() => {
    phaseRef.current = 'SPINNING';
    setPhase('SPINNING');
    activeWedgeRef.current = null;
    setActiveWedge(null);
    setStatus({
      headline: 'Wheel Is Spinning...',
      detail: 'Know the answer? Type the full phrase in chat for an Instant Solve!',
      tone: 'gold',
    });
  }, []);

  const handleSpinComplete = useCallback(
    (wedge: WheelWedge) => {
      if (phaseRef.current === 'ROUND_WON') return;
      const myRoundId = roundIdRef.current;

      activeWedgeRef.current = wedge;
      setActiveWedge(wedge);

      if (wedge.type === 'bankrupt') {
        soundEngine.playBankrupt();
        roundPotRef.current = 0;
        setRoundPot(0);
        phaseRef.current = 'WEDGE_NOTICE';
        setPhase('WEDGE_NOTICE');
        setStatus({
          headline: 'BANKRUPT!',
          detail: 'Shared Round Pot reset to £0. Re-spinning in 2 seconds...',
          tone: 'danger',
        });
        pushChat(
          'Studio',
          'Wheel landed on BANKRUPT! Round Pot reset to £0. Re-spinning in 2s.',
          'system'
        );
        scheduleAutoSpin(2000, myRoundId);
        return;
      }

      if (wedge.type === 'lose_turn') {
        soundEngine.playLoseTurn();
        phaseRef.current = 'WEDGE_NOTICE';
        setPhase('WEDGE_NOTICE');
        setStatus({
          headline: 'LOSE A TURN',
          detail: 'Voting window skipped. Re-spinning shortly...',
          tone: 'neutral',
        });
        pushChat(
          'Studio',
          'Wheel landed on LOSE A TURN — skipping vote and re-spinning.',
          'system'
        );
        scheduleAutoSpin(1800, myRoundId);
        return;
      }

      if (wedge.type === 'free_spin') {
        soundEngine.playFreeSpin();
        const bonusPot = roundPotRef.current + 500;
        roundPotRef.current = bonusPot;
        setRoundPot(bonusPot);
        phaseRef.current = 'WEDGE_NOTICE';
        setPhase('WEDGE_NOTICE');
        setStatus({
          headline: 'FREE SPIN BONUS · +£500!',
          detail: 'Bonus cash added to the Round Pot! Re-spinning...',
          tone: 'teal',
        });
        pushChat(
          'Studio',
          'Wheel landed on FREE SPIN! +£500 bonus added to the Round Pot.',
          'system'
        );
        scheduleAutoSpin(1800, myRoundId);
        return;
      }

      // Cash wedge -> Start Voting Countdown
      if (wedge.isTopValue) {
        soundEngine.playFreeSpin();
      }
      startVotingCountdown(wedge);
    },
    [pushChat, scheduleAutoSpin, startVotingCountdown]
  );

  // Kick off the very first automated spin shortly after mount
  useEffect(() => {
    const firstRoundId = roundIdRef.current;
    const id = window.setTimeout(() => {
      if (
        roundIdRef.current === firstRoundId &&
        !isPausedRef.current &&
        phaseRef.current === 'PREPARING'
      ) {
        wheelRef.current?.spin();
      }
    }, 900);
    return () => window.clearTimeout(id);
  }, []);

  // Process any chat message (Instant Solve ALWAYS checked first, then single-letter democracy vote)
  const handleChatMessage = useCallback(
    (rawUsername: string, rawText: string) => {
      soundEngine.unlock();
      const username = rawUsername.trim() || 'Viewer1';
      const trimmed = rawText.trim();
      if (!trimmed) return;

      // 1. Instant Solve check — active at ANY point during the round (even spinning/voting/revealing)
      if (phaseRef.current !== 'ROUND_WON') {
        const normalizedMsg = normalizeForSolve(trimmed);
        const normalizedTarget = normalizeForSolve(currentPuzzleRef.current.phrase);
        if (normalizedMsg.length > 0 && normalizedMsg === normalizedTarget) {
          pushChat(username, trimmed.toUpperCase(), 'solve', 'INSTANT SOLVE!');
          triggerRoundComplete(username);
          return;
        }
      }

      // 2. Single-letter democracy vote (during VOTING phase)
      if (phaseRef.current === 'VOTING' && /^[a-zA-Z]$/.test(trimmed)) {
        const letter = trimmed.toUpperCase();
        const userKey = username.toLowerCase();

        if (guessedLettersRef.current.has(letter)) {
          pushChat(username, letter, 'duplicate', 'Already revealed');
          return;
        }

        if (votesByUserRef.current.has(userKey)) {
          pushChat(username, letter, 'duplicate', '1 vote/window');
          return;
        }

        votesByUserRef.current.set(userKey, letter);
        const nextCounts = {
          ...voteCountsRef.current,
          [letter]: (voteCountsRef.current[letter] || 0) + 1,
        };
        voteCountsRef.current = nextCounts;
        setVoteCounts(nextCounts);
        pushChat(username, letter, 'vote', `Vote · ${letter}`);
        return;
      }

      // 3. Regular chat message
      pushChat(username, trimmed);
    },
    [pushChat, triggerRoundComplete]
  );

  // Quick-click a letter on the A-Z tracker to vote as the current chatUsername
  const handleQuickVote = useCallback(
    (letter: string) => {
      if (phaseRef.current !== 'VOTING') return;
      handleChatMessage(chatUsername, letter);
    },
    [chatUsername, handleChatMessage]
  );

  // Simulate Burst of Votes (10-14 unique viewers voting on unused letters)
  const handleSimulateBurst = useCallback(() => {
    if (phaseRef.current !== 'VOTING') return;
    soundEngine.unlock();

    const myRoundId = roundIdRef.current;
    const allAlpha: string[] = [...CONSONANTS, ...VOWELS];
    const unused = allAlpha.filter((l) => !guessedLettersRef.current.has(l));
    if (unused.length === 0) return;

    // Available simulated viewers who haven't voted yet in this window
    const availableViewers = SIMULATED_VIEWERS.filter(
      (name) => !votesByUserRef.current.has(name.toLowerCase())
    );
    if (availableViewers.length === 0) return;

    // Shuffle available viewers and pick 10-14
    const shuffledViewers = [...availableViewers].sort(() => Math.random() - 0.5);
    const burstSize = Math.min(
      shuffledViewers.length,
      10 + Math.floor(Math.random() * 5)
    );
    const chosenViewers = shuffledViewers.slice(0, burstSize);

    // Pick 3-4 realistic candidate letters (mix of puzzle letters & common letters) so top-3 chart looks lively
    const puzzleLetters = Array.from(
      getUniqueLettersInPhrase(currentPuzzleRef.current.phrase)
    ).filter((l) => !guessedLettersRef.current.has(l));
    const commonUnused = COMMON_LETTERS.filter((l) => unused.includes(l));

    const candidates: string[] = [];
    const pickUnique = (pool: string[]) => {
      const filtered = pool.filter((l) => !candidates.includes(l));
      if (filtered.length === 0) return;
      candidates.push(filtered[Math.floor(Math.random() * filtered.length)]);
    };

    pickUnique(puzzleLetters);
    pickUnique(puzzleLetters);
    pickUnique(commonUnused);
    pickUnique(unused);
    if (candidates.length === 0) {
      candidates.push(unused[Math.floor(Math.random() * unused.length)]);
    }

    // Weight votes toward first 2 candidates for an exciting 1st vs 2nd vs 3rd race
    chosenViewers.forEach((viewer, idx) => {
      const delay = 40 + idx * 45 + Math.floor(Math.random() * 40);
      scheduleTimeout(() => {
        if (roundIdRef.current !== myRoundId) return;
        if (phaseRef.current !== 'VOTING') return;

        const r = Math.random();
        let pick: string;
        if (r < 0.42 && candidates[0]) pick = candidates[0];
        else if (r < 0.72 && candidates[1]) pick = candidates[1];
        else if (r < 0.9 && candidates[2]) pick = candidates[2];
        else pick = candidates[candidates.length - 1];

        handleChatMessage(viewer, pick);
      }, delay);
    });
  }, [handleChatMessage, scheduleTimeout]);

  // Host Controls Handlers
  const handleTogglePause = useCallback(() => {
    setIsPaused((prev) => {
      const next = !prev;
      isPausedRef.current = next;
      if (!next) {
        // Resuming: if we're idle in PREPARING or WEDGE_NOTICE, trigger next spin!
        if (
          phaseRef.current === 'PREPARING' ||
          phaseRef.current === 'WEDGE_NOTICE'
        ) {
          scheduleAutoSpin(500, roundIdRef.current);
        }
      }
      return next;
    });
  }, [scheduleAutoSpin]);

  const handleForceSpin = useCallback(() => {
    if (phaseRef.current === 'ROUND_WON' || phaseRef.current === 'REVEALING') {
      return;
    }
    soundEngine.unlock();
    clearAllTimers();
    votesByUserRef.current = new Map();
    voteCountsRef.current = {};
    setVoteCounts({});
    wheelRef.current?.spin();
  }, [clearAllTimers]);

  const handleSkipPuzzle = useCallback(() => {
    soundEngine.unlock();
    const nextPuzzle = pickFreshPuzzle();
    loadPuzzleRound(nextPuzzle, roundNumber + 1);
  }, [pickFreshPuzzle, loadPuzzleRound, roundNumber]);

  const handleVoteDurationChange = useCallback((seconds: number) => {
    const clamped = Math.max(5, Math.min(20, seconds));
    setVoteDuration(clamped);
    voteDurationRef.current = clamped;
    if (phaseRef.current !== 'VOTING') {
      setVoteTimeLeft(clamped);
      voteTimeLeftRef.current = clamped;
    } else if (voteTimeLeftRef.current > clamped) {
      setVoteTimeLeft(clamped);
      voteTimeLeftRef.current = clamped;
    }
  }, []);

  const handleResetLeaderboard = useCallback(() => {
    setLeaderboard([]);
    setLastWinnerUsername(null);
    pushChat('Studio', 'Session Leaderboard was reset by the host.', 'system');
  }, [pushChat]);

  const handleLoadCustomPuzzle = useCallback(
    (category: string, phrase: string) => {
      const customItem: PuzzleItem = {
        id: `custom-${Date.now()}`,
        category,
        phrase,
      };
      setCustomModalOpen(false);
      loadPuzzleRound(customItem, roundNumber + 1, 'Custom Host Puzzle Loaded');
    },
    [loadPuzzleRound, roundNumber]
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden studio-stage-bg flex flex-col">
      {/* Top Broadcast Header (Clean 3-Zone Bar) */}
      <header className="h-13 shrink-0 border-b border-[#182B54] bg-[#050C1E]/85 backdrop-blur-sm px-4 lg:px-6">
        <div className="h-full max-w-[1440px] mx-auto flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <div
            className="text-xl sm:text-2xl font-bold tracking-[0.08em] uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#FFF3C4] to-[#E5A920] whitespace-nowrap shrink-0 select-none"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Grand Wheel
          </div>

          {/* Zone 2: Clean Round Context + Host Custom Puzzle Trigger */}
          <nav className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-medium text-[#9DB2D6]">
            <span className="hidden sm:inline whitespace-nowrap shrink-0 text-[#CBD5E1]">
              Round {roundNumber} · Democracy Mode · {currentPuzzle.category}
            </span>
            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="inline-flex items-center gap-1.5 hover:text-[#FFE08A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Host Puzzle</span>
            </button>
          </nav>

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

      {/* Main Single-Viewport Broadcast Studio Grid */}
      <main className="flex-1 min-h-0 w-full max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 lg:py-3 grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-5 items-stretch">
        {/* LEFT COLUMN (5 cols): Shared Round Pot + 24-Wedge Wheel + Live Voting Chart + Host Controls */}
        <section className="lg:col-span-5 flex flex-col justify-between gap-2.5 min-h-0 order-2 lg:order-1">
          <RoundPotBar
            roundPot={roundPot}
            activeWedge={activeWedge}
            phase={phase}
            isPaused={isPaused}
          />

          <SpinningWheel
            ref={wheelRef}
            canSpin={phase === 'PREPARING' || phase === 'WEDGE_NOTICE'}
            onSpinStart={handleSpinStart}
            onSpinComplete={handleSpinComplete}
            autoMode
          />

          <VotingChartPanel
            phase={phase}
            voteTimeLeft={voteTimeLeft}
            voteDuration={voteDuration}
            topThree={topThree}
            totalVotes={totalVotes}
            statusHeadline={status.headline}
            statusDetail={status.detail}
            statusTone={status.tone}
            isPaused={isPaused}
          />

          <HostControlsBar
            isPaused={isPaused}
            voteDuration={voteDuration}
            canForceSpin={phase !== 'ROUND_WON' && phase !== 'REVEALING'}
            hasLeaderboardEntries={leaderboard.length > 0}
            onTogglePause={handleTogglePause}
            onForceSpin={handleForceSpin}
            onSkipPuzzle={handleSkipPuzzle}
            onVoteDurationChange={handleVoteDurationChange}
            onResetLeaderboard={handleResetLeaderboard}
          />
        </section>

        {/* RIGHT COLUMN (7 cols): Puzzle Board + A–Z Tracker + Leaderboard & Live Stream Chat */}
        <section className="lg:col-span-7 flex flex-col gap-2.5 min-h-0 order-1 lg:order-2">
          {/* 4-Row Game Show Puzzle Board + Category Banner */}
          <div className="shrink-0">
            <PuzzleBoard
              grid={boardLayout.grid}
              category={currentPuzzle.category}
              revealedPositions={revealedPositions}
              highlightedPositions={highlightedPositions}
            />
          </div>

          {/* Compact A–Z Letter Status & Quick-Vote Strip */}
          <CompactLetterTracker
            guessedLetters={guessedLetters}
            voteCounts={voteCounts}
            isVoting={phase === 'VOTING'}
            onQuickVote={handleQuickVote}
          />

          {/* Bottom Split: Session Leaderboard (5) + Live Chat & Instant Solve (7) */}
          <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-5 min-h-0">
              <SessionLeaderboard
                entries={leaderboard}
                lastWinnerUsername={lastWinnerUsername}
              />
            </div>
            <div className="sm:col-span-7 min-h-0">
              <StreamChatPanel
                messages={chatMessages}
                username={chatUsername}
                isVoting={phase === 'VOTING'}
                onUsernameChange={setChatUsername}
                onSendMessage={handleChatMessage}
                onSimulateBurst={handleSimulateBurst}
              />
            </div>
          </div>
        </section>
      </main>

      {/* Winner Banner (Non-blocking top broadcast overlay with 5s auto-next) */}
      <WinnerBanner
        visible={phase === 'ROUND_WON' && winnerInfo !== null}
        winnerUsername={winnerInfo?.username ?? null}
        awardedAmount={winnerInfo?.awarded ?? 0}
        phrase={currentPuzzle.phrase}
        category={currentPuzzle.category}
        nextCountdown={nextCountdown}
        onNextNow={handleSkipPuzzle}
      />

      {/* Confetti Celebration */}
      <ConfettiOverlay active={confettiActive} />

      {/* Host / Custom Puzzle Modal */}
      <CustomPuzzleModal
        isOpen={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onLoadCustomPuzzle={handleLoadCustomPuzzle}
      />
    </div>
  );
}
