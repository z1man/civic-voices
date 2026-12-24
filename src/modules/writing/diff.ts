/**
 * Word-level comparison of two versions of a piece. Pure and client-safe: the editor compares a saved version with
 * the text on screen, including words that haven't been saved yet.
 */

export type DiffPart = { type: "same" | "added" | "removed"; text: string };

/** Give up on a fine-grained match after this many edits (the texts are simply different). */
const MAX_EDITS = 1200;

type Op = DiffPart["type"];

/** Greedy Myers diff: the shortest list of additions and removals, or null when there are more than `maxEdits`. */
function shortestEdit(before: readonly string[], after: readonly string[], maxEdits: number): Op[] | null {
  const n = before.length;
  const m = after.length;
  const limit = Math.min(n + m, maxEdits);
  const offset = limit + 1;
  const furthest = new Int32Array(2 * limit + 3);
  const trace: Int32Array[] = [];
  for (let edits = 0; edits <= limit; edits += 1) {
    trace.push(furthest.slice());
    for (let k = -edits; k <= edits; k += 2) {
      const down = k === -edits || (k !== edits && furthest[offset + k - 1] < furthest[offset + k + 1]);
      let x = down ? furthest[offset + k + 1] : furthest[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && before[x] === after[y]) {
        x += 1;
        y += 1;
      }
      furthest[offset + k] = x;
      if (x >= n && y >= m) return backtrack(trace, n, m, offset);
    }
  }
  return null;
}

function backtrack(trace: readonly Int32Array[], n: number, m: number, offset: number): Op[] {
  const ops: Op[] = [];
  let x = n;
  let y = m;
  for (let edits = trace.length - 1; edits > 0; edits -= 1) {
    const furthest = trace[edits];
    const k = x - y;
    const down = k === -edits || (k !== edits && furthest[offset + k - 1] < furthest[offset + k + 1]);
    const previousK = down ? k + 1 : k - 1;
    const previousX = furthest[offset + previousK];
    const previousY = previousX - previousK;
    while (x > previousX && y > previousY) {
      ops.push("same");
      x -= 1;
      y -= 1;
    }
    ops.push(down ? "added" : "removed");
    x = previousX;
    y = previousY;
  }
  while (x > 0 && y > 0) {
    ops.push("same");
    x -= 1;
    y -= 1;
  }
  return ops.reverse();
}

function push(parts: DiffPart[], type: Op, text: string): void {
  if (!text) return;
  const last = parts.at(-1);
  if (last?.type === type) last.text += text;
  else parts.push({ type, text });
}

function diffTokens(before: readonly string[], after: readonly string[]): DiffPart[] | null {
  const ops = shortestEdit(before, after, MAX_EDITS);
  if (!ops) return null;
  const parts: DiffPart[] = [];
  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === "added") push(parts, op, after[j++]);
    else {
      push(parts, op, before[i]);
      i += 1;
      if (op === "same") j += 1;
    }
  }
  return parts;
}

/** Whole lines, each with its line break. */
const lines = (text: string) => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
/** Words with the spaces after them, and line breaks on their own. */
const words = (text: string) => text.match(/\n|[^\S\n]+|[^\s]+[^\S\n]*/g) ?? [];

/**
 * `before` → `after` as unchanged, added and removed runs of text. Lines are matched first, then the words inside the
 * lines that changed, so an edit in one paragraph doesn't disturb the others. Joining "same" + "removed" gives
 * `before`; joining "same" + "added" gives `after`.
 */
export function diffWords(before: string, after: string): DiffPart[] {
  if (before === after) return before ? [{ type: "same", text: before }] : [];
  const blocks = diffTokens(lines(before), lines(after)) ?? [
    { type: "removed" as const, text: before },
    { type: "added" as const, text: after },
  ];
  const parts: DiffPart[] = [];
  let removed = "";
  let added = "";
  const settle = () => {
    if (removed && added) {
      const inner = diffTokens(words(removed), words(added));
      if (inner) inner.forEach((part) => push(parts, part.type, part.text));
      else {
        push(parts, "removed", removed);
        push(parts, "added", added);
      }
    } else {
      push(parts, "removed", removed);
      push(parts, "added", added);
    }
    removed = "";
    added = "";
  };
  for (const block of blocks) {
    if (block.type === "removed") removed += block.text;
    else if (block.type === "added") added += block.text;
    else {
      settle();
      push(parts, "same", block.text);
    }
  }
  settle();
  return parts;
}

export type DiffSummary = { added: number; removed: number };

/** How many words were added and removed. */
export function summarizeDiff(parts: readonly DiffPart[]): DiffSummary {
  const count = (type: Op) =>
    parts.filter((part) => part.type === type).reduce((total, part) => total + (part.text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0), 0);
  return { added: count("added"), removed: count("removed") };
}
