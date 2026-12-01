export type PuzzleCategory =
  | 'Phrases'
  | 'Movies & TV'
  | 'Food & Drink'
  | 'Places'
  | 'Things';

export const PUZZLE_CATEGORIES: PuzzleCategory[] = [
  'Phrases',
  'Movies & TV',
  'Food & Drink',
  'Places',
  'Things',
];

export interface PuzzleItem {
  id: string;
  category: string;
  phrase: string;
}

export const PUZZLE_BANK: PuzzleItem[] = [
  // Phrases (10)
  { id: 'ph-1', category: 'Phrases', phrase: 'A PENNY FOR YOUR THOUGHTS' },
  { id: 'ph-2', category: 'Phrases', phrase: 'ONCE IN A BLUE MOON' },
  { id: 'ph-3', category: 'Phrases', phrase: 'BREAK A LEG TONIGHT' },
  { id: 'ph-4', category: 'Phrases', phrase: 'BETTER LATE THAN NEVER' },
  { id: 'ph-5', category: 'Phrases', phrase: 'THE BEST OF BOTH WORLDS' },
  { id: 'ph-6', category: 'Phrases', phrase: 'ACTIONS SPEAK LOUDER THAN WORDS' },
  { id: 'ph-7', category: 'Phrases', phrase: 'EVERY CLOUD HAS A SILVER LINING' },
  { id: 'ph-8', category: 'Phrases', phrase: 'PIECE OF CAKE' },
  { id: 'ph-9', category: 'Phrases', phrase: 'KEEP YOUR CHIN UP' },
  { id: 'ph-10', category: 'Phrases', phrase: 'STRIKE WHILE THE IRON IS HOT' },

  // Movies & TV (9)
  { id: 'mt-1', category: 'Movies & TV', phrase: 'BACK TO THE FUTURE' },
  { id: 'mt-2', category: 'Movies & TV', phrase: 'THE GREAT BRITISH BAKE OFF' },
  { id: 'mt-3', category: 'Movies & TV', phrase: 'JURASSIC PARK' },
  { id: 'mt-4', category: 'Movies & TV', phrase: 'STRANGER THINGS' },
  { id: 'mt-5', category: 'Movies & TV', phrase: 'THE WIZARD OF OZ' },
  { id: 'mt-6', category: 'Movies & TV', phrase: 'DOCTOR WHO' },
  { id: 'mt-7', category: 'Movies & TV', phrase: 'SPIRITED AWAY' },
  { id: 'mt-8', category: 'Movies & TV', phrase: 'THE LORD OF THE RINGS' },
  { id: 'mt-9', category: 'Movies & TV', phrase: 'GAME OF THRONES' },

  // Food & Drink (9)
  { id: 'fd-1', category: 'Food & Drink', phrase: 'FISH AND CHIPS WITH MUSHY PEAS' },
  { id: 'fd-2', category: 'Food & Drink', phrase: 'STRAWBERRIES AND FRESH CREAM' },
  { id: 'fd-3', category: 'Food & Drink', phrase: 'CARAMEL MACCHIATO' },
  { id: 'fd-4', category: 'Food & Drink', phrase: 'SOURDOUGH AVOCADO TOAST' },
  { id: 'fd-5', category: 'Food & Drink', phrase: 'STICKY TOFFEE PUDDING' },
  { id: 'fd-6', category: 'Food & Drink', phrase: 'WOOD FIRED MARGHERITA PIZZA' },
  { id: 'fd-7', category: 'Food & Drink', phrase: 'CINNAMON SWIRL PANCAKES' },
  { id: 'fd-8', category: 'Food & Drink', phrase: 'EARL GREY AFTERNOON TEA' },
  { id: 'fd-9', category: 'Food & Drink', phrase: 'SPICY MANGO CHUTNEY' },

  // Places (9)
  { id: 'pl-1', category: 'Places', phrase: 'TOWER BRIDGE IN LONDON' },
  { id: 'pl-2', category: 'Places', phrase: 'THE SCOTTISH HIGHLANDS' },
  { id: 'pl-3', category: 'Places', phrase: 'GRAND CANYON NATIONAL PARK' },
  { id: 'pl-4', category: 'Places', phrase: 'THE AMALFI COAST' },
  { id: 'pl-5', category: 'Places', phrase: 'SYDNEY OPERA HOUSE' },
  { id: 'pl-6', category: 'Places', phrase: 'NORTHERN LIGHTS IN ICELAND' },
  { id: 'pl-7', category: 'Places', phrase: 'GOLDEN GATE BRIDGE' },
  { id: 'pl-8', category: 'Places', phrase: 'EDINBURGH ROYAL MILE' },
  { id: 'pl-9', category: 'Places', phrase: 'MOUNT FUJI IN JAPAN' },

  // Things (9)
  { id: 'th-1', category: 'Things', phrase: 'VINTAGE VINYL RECORD PLAYER' },
  { id: 'th-2', category: 'Things', phrase: 'HOT AIR BALLOON' },
  { id: 'th-3', category: 'Things', phrase: 'GRAND CONCERT PIANO' },
  { id: 'th-4', category: 'Things', phrase: 'BRASS POCKET COMPASS' },
  { id: 'th-5', category: 'Things', phrase: 'DOUBLE DECKER LONDON BUS' },
  { id: 'th-6', category: 'Things', phrase: 'POLAROID INSTANT CAMERA' },
  { id: 'th-7', category: 'Things', phrase: 'STAINED GLASS WINDOW' },
  { id: 'th-8', category: 'Things', phrase: 'HANDCRAFTED CHESS BOARD' },
  { id: 'th-9', category: 'Things', phrase: 'SOLAR POWERED LIGHTHOUSE' },
];

export const BOARD_ROWS = 4;
export const BOARD_COLS = 14;

export interface BoardCell {
  row: number;
  col: number;
  char: string | null; // null = unused teal/green tile
  isCorner: boolean; // studio corner bezel tile on (0,0), (0,13), (3,0), (3,13)
  isLetter: boolean; // A-Z
  isAutoRevealed: boolean; // punctuation like apostrophe, hyphen, &
}

export interface GridLayoutResult {
  grid: BoardCell[][];
  fits: boolean;
  reason?: string;
}

const ROW_MAX_CLASSIC = [12, 14, 14, 12];
const ROW_MAX_FULL = [14, 14, 14, 14];

function tryWrapWords(words: string[], rowLimits: number[]): string[] | null {
  // Try centering on middle rows first (2 rows -> rows 1,2; 1 row -> row 1; 3 rows -> rows 0,1,2 or 1,2,3)
  // First pack greedily into lines respecting max capacity starting from the tightest subset of rows.
  const layoutsToTry: number[][] = [
    [1],          // single middle row (14)
    [1, 2],       // two middle rows (14, 14)
    [0, 1, 2],    // top 3 rows
    [1, 2, 3],    // bottom 3 rows
    [0, 1, 2, 3], // all 4 rows
  ];

  for (const activeRows of layoutsToTry) {
    const lines: string[] = Array(BOARD_ROWS).fill('');
    let rowIdxPtr = 0;
    let success = true;

    for (const word of words) {
      let placed = false;
      while (rowIdxPtr < activeRows.length) {
        const targetRow = activeRows[rowIdxPtr];
        const limit = rowLimits[targetRow];
        const current = lines[targetRow];
        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length <= limit) {
          lines[targetRow] = candidate;
          placed = true;
          break;
        }
        rowIdxPtr++;
      }
      if (!placed) {
        success = false;
        break;
      }
    }

    if (success) {
      return lines;
    }
  }

  return null;
}

/**
 * Normalizes a puzzle string to uppercase letters, spaces, and clean punctuation.
 */
export function sanitizePhrase(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9\s'&\-!?.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips punctuation and normalizes whitespace for forgiving solve verification.
 */
export function normalizeForSolve(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Lays out any puzzle phrase cleanly onto the 4x14 game-show grid.
 * Prefers classic 12-14-14-12 geometry (dark corner blocks), expanding to 14-14-14-14 if needed.
 */
export function layoutPuzzleToGrid(rawPhrase: string): GridLayoutResult {
  const cleaned = sanitizePhrase(rawPhrase);
  const words = cleaned ? cleaned.split(' ') : [];

  const createEmptyGrid = (useCorners: boolean): BoardCell[][] =>
    Array.from({ length: BOARD_ROWS }, (_, row) =>
      Array.from({ length: BOARD_COLS }, (_, col) => {
        const isCorner =
          useCorners &&
          (row === 0 || row === BOARD_ROWS - 1) &&
          (col === 0 || col === BOARD_COLS - 1);
        return {
          row,
          col,
          char: null,
          isCorner,
          isLetter: false,
          isAutoRevealed: false,
        };
      })
    );

  if (words.length === 0) {
    return {
      grid: createEmptyGrid(true),
      fits: false,
      reason: 'Enter at least one word.',
    };
  }

  const longestWord = Math.max(...words.map((w) => w.length));
  if (longestWord > BOARD_COLS) {
    return {
      grid: createEmptyGrid(true),
      fits: false,
      reason: `Words can be at most ${BOARD_COLS} characters long.`,
    };
  }

  let useCorners = true;
  let packedLines = tryWrapWords(words, ROW_MAX_CLASSIC);
  if (!packedLines) {
    useCorners = false;
    packedLines = tryWrapWords(words, ROW_MAX_FULL);
  }

  if (!packedLines) {
    return {
      grid: createEmptyGrid(true),
      fits: false,
      reason: 'Phrase is too long for the 4-row board. Shorten it slightly.',
    };
  }

  const grid = createEmptyGrid(useCorners);

  for (let row = 0; row < BOARD_ROWS; row++) {
    const line = packedLines[row];
    if (!line) continue;
    const minCol = useCorners && (row === 0 || row === BOARD_ROWS - 1) ? 1 : 0;
    const availableCols =
      useCorners && (row === 0 || row === BOARD_ROWS - 1)
        ? BOARD_COLS - 2
        : BOARD_COLS;
    const startCol = minCol + Math.floor((availableCols - line.length) / 2);

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === ' ') continue;
      const isLetter = /^[A-Z]$/.test(ch);
      grid[row][startCol + i] = {
        row,
        col: startCol + i,
        char: ch,
        isCorner: false,
        isLetter,
        isAutoRevealed: !isLetter,
      };
    }
  }

  return { grid, fits: true };
}

export const VOWELS = ['A', 'E', 'I', 'O', 'U'] as const;
export const CONSONANTS = [
  'B', 'C', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'M',
  'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'X', 'Y', 'Z',
] as const;

export function isVowel(letter: string): boolean {
  return (VOWELS as readonly string[]).includes(letter.toUpperCase());
}

export function getUniqueLettersInPhrase(phrase: string): Set<string> {
  const set = new Set<string>();
  for (const ch of phrase.toUpperCase()) {
    if (/^[A-Z]$/.test(ch)) {
      set.add(ch);
    }
  }
  return set;
}
