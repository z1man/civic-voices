import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { limitNesting } from "@/lib/text";

/**
 * Keeps Markdown quick to render, whatever members type. The parser pairs up emphasis marks and brackets in quadratic
 * time and nests them without end: a few kilobytes of "*_*_…" take it many seconds and then overflow the renderer's stack,
 * for every reader. So each paragraph, list item and table cell gets a budget far above what real writing needs (about
 * a hundred bold phrases or links). Marks past it are plain text.
 */
const BUDGET = 400;
const COST_OF_A_BRACKET = 2;

// The parser's own types belong to packages this project doesn't depend on directly.
type Code = number | null;
type State = (code: Code) => State | undefined;
type Effects = { enter(type: "data"): unknown; exit(type: "data"): unknown; consume(code: Code): unknown };
/** The parser makes one for each piece of running text. */
type TextContext = { previous: Code };

const EXCLAMATION_MARK = 33;
const ASTERISK = 42;
const OPENING_BRACKET = 91;
const CLOSING_BRACKET = 93;
const UNDERSCORE = 95;
const TILDE = 126;

const isSpace = (code: Code) => code === null || code < 0 || code === 32;
const spent = new WeakMap<TextContext, number>();

/** Reads "***", "[", "![" or "]" and either makes it text (`ok`) or leaves it to the usual rules (`nok`). */
function tokenize(this: TextContext, effects: Effects, ok: State, nok: State): State {
  const before = this.previous;
  let marker: Code = null;
  let length = 0;

  const asText: State = (code) => {
    effects.exit("data");
    return ok(code);
  };
  const pay = (cost: number, code: Code) => {
    const total = (spent.get(this) ?? 0) + cost;
    if (total > BUDGET) return asText(code);
    spent.set(this, total);
    return nok(code);
  };
  const afterBracket: State = (code) => pay(COST_OF_A_BRACKET, code);
  const afterExclamationMark: State = (code) => {
    if (code !== OPENING_BRACKET) return nok(code);
    effects.consume(code);
    return afterBracket;
  };
  const emphasis: State = (code) => {
    if (code === marker) {
      length++;
      effects.consume(code);
      return emphasis;
    }
    // Between spaces it can't format anything, like the blanks of a worksheet: "The ____ branch makes laws".
    return isSpace(before) && isSpace(code) ? asText(code) : pay(length, code);
  };

  return (code) => {
    marker = code;
    length = 1;
    effects.enter("data");
    effects.consume(code);
    if (code === EXCLAMATION_MARK) return afterExclamationMark;
    return code === OPENING_BRACKET || code === CLOSING_BRACKET ? afterBracket : emphasis;
  };
}

const construct = { name: "formattingBudget", tokenize };

/** A remark plugin. It comes after remark-gfm, because the parser asks the extension added last first. */
function limitFormatting(this: { data(): object }): void {
  const data = this.data() as { micromarkExtensions?: unknown[] };
  const markers = [EXCLAMATION_MARK, ASTERISK, OPENING_BRACKET, CLOSING_BRACKET, UNDERSCORE, TILDE];
  (data.micromarkExtensions ??= []).push({ text: Object.fromEntries(markers.map((marker) => [marker, construct])) });
}

/**
 * How `<Markdown>` reads a text (react-markdown options). Everything that has to see what readers will see, such as the
 * library's check for new outside links, uses these too: with other rules, a link could be on the page but not in the check.
 */
export function markdownOptions(source: string) {
  return { children: limitNesting(source), remarkPlugins: [remarkGfm, limitFormatting], rehypePlugins: [rehypeSanitize], skipHtml: true };
}
