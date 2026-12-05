/** Arcade game catalog (client-safe). Game components live in ./games/<id>/index.tsx. */

export const GAME_IDS = [
  "2048",
  "minesweeper",
  "sudoku",
  "memory",
  "civicle",
  "snake",
  "blocks",
  "breakout",
  "typing",
  "gomoku",
] as const;
export type GameId = (typeof GAME_IDS)[number];

export type GameCategory = "puzzle" | "word" | "action" | "strategy";

export type GameMeta = {
  id: GameId;
  title: string;
  tagline: string;
  category: GameCategory;
  /** Fluent emoji key (see `@/lib/emoji`). */
  emoji: string;
  tone: "teal" | "coral" | "sun" | "leaf" | "sky" | "grape" | "berry" | "ink";
  /** What the submitted score means, e.g. "points", "seconds", "WPM". */
  scoreUnit: string;
  /** false for time-based games where a lower score is better. */
  higherIsBetter: boolean;
  /** Server-side sanity bounds for submitted scores. */
  minScore: number;
  maxScore: number;
  howToPlay: string[];
  /** Which wave-2 agent builds the game. */
  owner: "arcade-puzzle" | "arcade-action";
};

export const GAMES: Record<GameId, GameMeta> = {
  "2048": { id: "2048", title: "2048", tagline: "Slide, merge, and reach the 2048 tile.", category: "puzzle", emoji: "input-numbers", tone: "sun", scoreUnit: "points", higherIsBetter: true, minScore: 0, maxScore: 4_000_000, owner: "arcade-puzzle", howToPlay: ["Use arrow keys or swipe to slide every tile.", "Matching tiles merge into one.", "Reach 2048 — or keep going for a high score."] },
  minesweeper: { id: "minesweeper", title: "Minesweeper", tagline: "Clear the board without hitting a mine.", category: "puzzle", emoji: "bomb", tone: "ink", scoreUnit: "seconds", higherIsBetter: false, minScore: 1, maxScore: 9_999, owner: "arcade-puzzle", howToPlay: ["Reveal a square; numbers count neighboring mines.", "Flag squares you think hide mines.", "Clear every safe square to win."] },
  sudoku: { id: "sudoku", title: "Sudoku", tagline: "Fill the grid — every row, column, and box 1–9.", category: "puzzle", emoji: "brain", tone: "grape", scoreUnit: "seconds", higherIsBetter: false, minScore: 1, maxScore: 99_999, owner: "arcade-puzzle", howToPlay: ["Each row, column, and 3×3 box holds 1–9 once.", "Use notes to track candidates.", "Finish faster for a better time."] },
  memory: { id: "memory", title: "Memory Match", tagline: "Flip cards and find every pair.", category: "puzzle", emoji: "joker", tone: "berry", scoreUnit: "moves", higherIsBetter: false, minScore: 1, maxScore: 999, owner: "arcade-puzzle", howToPlay: ["Flip two cards per turn.", "Matching pairs stay face up.", "Finish in as few moves as you can."] },
  civicle: { id: "civicle", title: "Civicle", tagline: "Guess the civic word of the day in six tries.", category: "word", emoji: "ballot-box", tone: "teal", scoreUnit: "guesses", higherIsBetter: false, minScore: 1, maxScore: 6, owner: "arcade-puzzle", howToPlay: ["Guess the five-letter civic word.", "Green = right spot, yellow = in the word, gray = not in the word.", "A new word every day — learn its meaning after you play."] },
  snake: { id: "snake", title: "Snake", tagline: "Eat, grow, and don't bite your tail.", category: "action", emoji: "snake", tone: "leaf", scoreUnit: "points", higherIsBetter: true, minScore: 0, maxScore: 10_000, owner: "arcade-action", howToPlay: ["Steer with arrow keys, WASD, or swipe.", "Eat food to grow longer.", "Avoid walls and your own tail."] },
  blocks: { id: "blocks", title: "Blocks", tagline: "Stack falling blocks and clear lines.", category: "action", emoji: "brick", tone: "sky", scoreUnit: "points", higherIsBetter: true, minScore: 0, maxScore: 10_000_000, owner: "arcade-action", howToPlay: ["Move and rotate falling pieces.", "Fill a row to clear it.", "Clear several rows at once for bonus points."] },
  breakout: { id: "breakout", title: "Breakout", tagline: "Bounce the ball and break every brick.", category: "action", emoji: "ping-pong", tone: "coral", scoreUnit: "points", higherIsBetter: true, minScore: 0, maxScore: 1_000_000, owner: "arcade-action", howToPlay: ["Move the paddle with arrow keys, mouse, or touch.", "Keep the ball in play.", "Break all bricks to advance."] },
  typing: { id: "typing", title: "Typing Sprint", tagline: "Type famous civic words fast and accurately.", category: "word", emoji: "keyboard", tone: "teal", scoreUnit: "WPM", higherIsBetter: true, minScore: 0, maxScore: 250, owner: "arcade-action", howToPlay: ["Type the passage as quickly and accurately as you can.", "Mistakes slow you down.", "Your score is words per minute, adjusted for accuracy."] },
  gomoku: { id: "gomoku", title: "Gomoku", tagline: "Five in a row beats the computer.", category: "strategy", emoji: "white-circle", tone: "ink", scoreUnit: "moves", higherIsBetter: false, minScore: 5, maxScore: 225, owner: "arcade-action", howToPlay: ["Take turns placing stones with the computer.", "Get five in a row — across, down, or diagonal.", "Win in fewer moves for a better score."] },
};

export const GAME_LIST: GameMeta[] = GAME_IDS.map((id) => GAMES[id]);

export function isGameId(value: string): value is GameId {
  return (GAME_IDS as readonly string[]).includes(value);
}
