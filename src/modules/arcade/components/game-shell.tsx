"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";
import type { ComponentType } from "react";
import Link from "next/link";
import { ArrowLeft, CircleHelp, Pause, Play, RotateCcw } from "lucide-react";
import { celebrate } from "@/components/shared/celebrate";
import { Emoji } from "@/components/shared/emoji";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { tone } from "@/lib/tones";
import { cn } from "@/lib/utils";
import { submitScoreAction } from "@/modules/arcade/actions";
import { GAMES, type GameId, type GameMeta } from "@/modules/arcade/games";
import { GAME_COMPONENTS } from "@/modules/arcade/games/index";
import type { GameProps, GameResult } from "@/modules/arcade/types";

type Phase = "ready" | "playing" | "paused" | "over";

type Submission =
  | { status: "idle" | "saving" | "skipped" }
  | { status: "saved"; isPersonalBest: boolean; best: number | null; xpAwarded: number }
  | { status: "error"; error: string };

const nf = new Intl.NumberFormat("en-US");

/** Human score text: "1,240 points", "1:15" (seconds), "42 moves". */
export function formatScore(score: number, game: Pick<GameMeta, "scoreUnit">): { text: string; spoken: string } {
  if (game.scoreUnit === "seconds") {
    const total = Math.max(0, Math.round(score));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return { text: m > 0 ? `${m}:${String(s).padStart(2, "0")}` : `${s}s`, spoken: `${nf.format(total)} seconds` };
  }
  const n = nf.format(Math.round(score * 100) / 100);
  return { text: n, spoken: `${n} ${game.scoreUnit}` };
}

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT";
}

function isInteractive(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return isEditable(el) || el.closest("button, a, [role=button], [role=menuitem]") !== null;
}

export type GameShellProps = {
  gameId: GameId;
  /** Personal best from the server (`getPersonalBest`), or null when the player has none yet. */
  initialBest?: number | null;
  /** Save runs with `submitScoreAction`. Turn off for previews/practice. Default true. */
  submit?: boolean;
  /** Override the game component (styleguide/tests). Defaults to `GAME_COMPONENTS[gameId]`. */
  component?: ComponentType<GameProps>;
  /** Called after a run is saved. */
  onSubmitted?: (result: { isPersonalBest: boolean; best: number | null; xpAwarded: number }) => void;
  /** Where "Back to arcade" goes. Default /arcade. */
  backHref?: string;
  /** Heading level of the game title. Use 1 when the shell is the page's main header. Default 2. */
  headingLevel?: 1 | 2;
  /** Focus the Start button on mount so Enter/Space starts right away. Default true. */
  autoFocusStart?: boolean;
  className?: string;
};

/**
 * Frame for every arcade game: header with how-to-play, live score + personal best, a start/pause overlay
 * (Esc pauses, Space/Enter resumes, R restarts), focus management so arrow keys reach the game, and a
 * game-over dialog that saves the run and celebrates personal bests (respecting reduced motion).
 *
 *   const best = await getPersonalBest(user.id, "snake");
 *   <GameShell gameId="snake" initialBest={best} />
 *
 * Game authors: render your board inside; call `onGameOver` once per run, `onScoreChange` for live score,
 * reset on `resetSignal` changes, and freeze input while `paused`. Put `data-autofocus` on an element
 * (e.g. a text input) that should receive focus when play starts; otherwise the stage itself is focused.
 */
export function GameShell({
  gameId,
  initialBest = null,
  submit = true,
  component,
  onSubmitted,
  backHref = "/arcade",
  headingLevel = 2,
  autoFocusStart = true,
  className,
}: GameShellProps) {
  const game = GAMES[gameId];
  const Game = component ?? GAME_COMPONENTS[gameId];
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const t = tone(game.tone);
  const ids = useId();
  const stageRef = useRef<HTMLDivElement>(null);

  const [phase, setPhase] = useState<Phase>("ready");
  const [resetSignal, setResetSignal] = useState(0);
  const [score, setScore] = useState(0);
  const [announced, setAnnounced] = useState("");
  const [best, setBest] = useState<number | null>(initialBest);
  const [lastResult, setLastResult] = useState<GameResult | null>(null);
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });
  const [, startTransition] = useTransition();
  const phaseRef = useRef(phase);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const focusStage = useCallback(() => {
    requestAnimationFrame(() => {
      const stage = stageRef.current;
      if (!stage) return;
      if (stage.contains(document.activeElement) && document.activeElement !== stage) return;
      const target = stage.querySelector<HTMLElement>("[data-autofocus]") ?? stage;
      target.focus({ preventScroll: true });
    });
  }, []);

  const start = useCallback(() => {
    setPhase("playing");
    focusStage();
  }, [focusStage]);

  const pause = useCallback(() => setPhase((p) => (p === "playing" ? "paused" : p)), []);

  const resume = useCallback(() => {
    setPhase("playing");
    focusStage();
  }, [focusStage]);

  const restart = useCallback(() => {
    setResetSignal((n) => n + 1);
    setScore(0);
    setLastResult(null);
    setSubmission({ status: "idle" });
    setPhase("playing");
    focusStage();
  }, [focusStage]);

  const save = useCallback(
    (result: GameResult) => {
      if (!submit) {
        setSubmission({ status: "skipped" });
        return;
      }
      setSubmission({ status: "saving" });
      startTransition(async () => {
        try {
          const res = await submitScoreAction(gameId, result);
          if (res.ok) {
            setSubmission({ status: "saved", ...res.data });
            if (res.data.best !== null) setBest(res.data.best);
            if (res.data.isPersonalBest) void celebrate("stars");
            onSubmitted?.(res.data);
          } else {
            setSubmission({ status: "error", error: res.error });
          }
        } catch {
          setSubmission({ status: "error", error: "We couldn't save your score. Check your connection and try again." });
        }
      });
    },
    [gameId, onSubmitted, submit],
  );

  const handleGameOver = useCallback(
    (result: GameResult) => {
      if (phaseRef.current === "over") return;
      phaseRef.current = "over";
      setLastResult(result);
      setScore(result.score);
      setPhase("over");
      save(result);
    },
    [save],
  );

  // Throttled screen-reader score announcements (at most every 2s).
  useEffect(() => {
    if (phase !== "playing") return;
    const id = setTimeout(() => setAnnounced(`Score ${formatScore(score, game).spoken}`), 2000);
    return () => clearTimeout(id);
  }, [score, phase, game]);

  // Keyboard: Esc pauses/resumes; Space/Enter start or resume from the overlay; R restarts while paused.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const current = phaseRef.current;
      if (current === "over") return;
      // Let popovers/menus (e.g. "How to play") handle their own Escape.
      if (event.target instanceof Element && event.target.closest('[role="dialog"], [role="menu"]')) return;
      if (event.key === "Escape") {
        if (current === "playing") pause();
        else if (current === "paused") resume();
        else return;
        event.preventDefault();
        return;
      }
      if (current === "playing") return;
      if ((event.key === " " || event.key === "Enter") && !isInteractive(event.target)) {
        event.preventDefault();
        if (current === "ready") start();
        else resume();
      } else if (event.key.toLowerCase() === "r" && current === "paused" && !isEditable(event.target)) {
        event.preventDefault();
        restart();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pause, resume, start, restart]);

  // Auto-pause when the tab is hidden.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [pause]);

  // Keep arrow keys / space from scrolling the page while the game has focus.
  const onStageKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (phase !== "playing" || isEditable(event.target)) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  };

  const shownScore = formatScore(phase === "over" && lastResult ? lastResult.score : score, game);
  const shownBest = best !== null ? formatScore(best, game) : null;
  const saved = submission.status === "saved" ? submission : null;
  const isBest = saved?.isPersonalBest ?? false;
  const overTitle = isBest
    ? "New personal best!"
    : lastResult?.won === true
      ? "You did it!"
      : lastResult?.won === false
        ? "Good try!"
        : "Nice run!";

  return (
    <section
      aria-labelledby={`${ids}-title`}
      data-slot="game-shell"
      className={cn("overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-foreground/8", className)}
    >
      <header className={cn("relative flex flex-wrap items-center gap-4 border-b border-border/70 px-4 py-4 sm:px-6", t.gradient)}>
        <span aria-hidden className={cn("grid size-14 shrink-0 place-items-center rounded-2xl shadow-xs", t.softBg)}>
          <Emoji name={game.emoji} size={38} decorative priority />
        </span>
        <div className="min-w-0 flex-1">
          <Heading id={`${ids}-title`} className="font-display text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
            {game.title}
          </Heading>
          <p className="truncate text-sm text-muted-foreground">{game.tagline}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="bg-card/80">
                <CircleHelp aria-hidden data-icon="inline-start" />
                <span className="hidden sm:inline">How to play</span>
                <span className="sr-only sm:hidden">How to play</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <p className="font-display text-base font-semibold">How to play {game.title}</p>
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground marker:font-semibold marker:text-foreground">
                {game.howToPlay.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Kbd>Esc</Kbd> pause
                </span>
                <span className="flex items-center gap-1.5">
                  <Kbd>Space</Kbd> resume
                </span>
                <span className="flex items-center gap-1.5">
                  <Kbd>R</Kbd> restart (paused)
                </span>
              </div>
            </PopoverContent>
          </Popover>
          <Button
            variant="outline"
            size="icon-sm"
            className="bg-card/80"
            onClick={() => (phase === "playing" ? pause() : resume())}
            disabled={phase === "ready" || phase === "over"}
            aria-label={phase === "paused" ? "Resume (Esc)" : "Pause (Esc)"}
          >
            {phase === "paused" ? <Play aria-hidden /> : <Pause aria-hidden />}
          </Button>
          <Button variant="outline" size="icon-sm" className="bg-card/80" onClick={restart} disabled={phase === "ready"} aria-label="Restart">
            <RotateCcw aria-hidden />
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-muted/30 px-4 py-2.5 text-sm sm:px-6">
        <span className="inline-flex items-baseline gap-1.5 rounded-full bg-card px-3 py-1 shadow-xs ring-1 ring-foreground/8">
          <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Score</span>
          <span className="font-display text-base font-semibold tabular-nums">{shownScore.text}</span>
          {game.scoreUnit !== "seconds" && <span className="text-xs text-muted-foreground">{game.scoreUnit}</span>}
        </span>
        <span className="inline-flex items-baseline gap-1.5 rounded-full bg-sun-soft px-3 py-1 text-sun-ink ring-1 ring-sun/40">
          <span className="text-xs font-semibold tracking-wide uppercase">Best</span>
          <span className="font-display text-base font-semibold tabular-nums">{shownBest ? shownBest.text : "—"}</span>
        </span>
        <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
          <Kbd>Esc</Kbd> pause · {game.higherIsBetter ? "higher" : "lower"} scores are better
        </span>
        <span className="sr-only" aria-live="polite" aria-atomic="true">
          {announced}
        </span>
      </div>

      <div className="relative">
        <div
          ref={stageRef}
          tabIndex={0}
          role="group"
          aria-label={`${game.title} game area`}
          aria-describedby={`${ids}-hint`}
          onKeyDown={onStageKeyDown}
          className="relative min-h-80 p-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:ring-inset sm:p-5"
        >
          <Game onGameOver={handleGameOver} onScoreChange={setScore} resetSignal={resetSignal} paused={phase !== "playing"} />
        </div>
        <p id={`${ids}-hint`} className="sr-only">
          Use the keyboard, mouse or touch to play. Press Escape to pause.
        </p>

        {(phase === "ready" || phase === "paused") && (
          <div className="absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-background/70 p-4 backdrop-blur-[3px] animate-in fade-in duration-200">
            <div className="flex max-w-sm flex-col items-center rounded-2xl bg-card px-7 py-6 text-center shadow-lg ring-1 ring-foreground/8">
              <Emoji name={phase === "ready" ? game.emoji : "hourglass"} size={48} decorative className="animate-float" />
              <p className="mt-3 font-display text-2xl font-semibold">{phase === "ready" ? "Ready to play?" : "Paused"}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {phase === "ready" ? game.howToPlay[0] : "Take a breather — your game will wait."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button
                  size="lg"
                  className="rounded-full px-6"
                  onClick={phase === "ready" ? start : resume}
                  autoFocus={phase === "paused" || autoFocusStart}
                >
                  <Play aria-hidden data-icon="inline-start" />
                  {phase === "ready" ? "Start" : "Resume"}
                </Button>
                {phase === "paused" && (
                  <Button size="lg" variant="outline" className="rounded-full px-5" onClick={restart}>
                    <RotateCcw aria-hidden data-icon="inline-start" />
                    Restart
                  </Button>
                )}
              </div>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                Press <Kbd>{phase === "ready" ? "Enter" : "Space"}</Kbd> to {phase === "ready" ? "start" : "resume"}
              </p>
            </div>
          </div>
        )}
      </div>

      <Dialog
        open={phase === "over"}
        onOpenChange={(open) => {
          if (!open) {
            setResetSignal((n) => n + 1);
            setScore(0);
            setSubmission({ status: "idle" });
            setPhase("ready");
          }
        }}
      >
        <DialogContent className="sm:max-w-sm" showCloseButton={false}>
          <DialogHeader className="items-center text-center">
            <span className={cn("grid size-20 place-items-center rounded-full", isBest ? "bg-sun-soft" : t.softBg)}>
              <Emoji name={isBest ? "trophy" : game.emoji} size={52} decorative className={cn(isBest && "animate-pop")} />
            </span>
            <DialogTitle className="mt-2 font-display text-2xl font-semibold">{overTitle}</DialogTitle>
            <DialogDescription>
              {game.title} · {lastResult ? formatScore(lastResult.score, game).spoken : ""}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-muted/60 px-3 py-3">
              <p className="text-[0.6875rem] font-semibold tracking-wide text-muted-foreground uppercase">Score</p>
              <p className="mt-0.5 font-display text-3xl font-semibold tabular-nums">{shownScore.text}</p>
            </div>
            <div className={cn("rounded-xl px-3 py-3", isBest ? "bg-sun-soft text-sun-ink" : "bg-muted/60")}>
              <p className="text-[0.6875rem] font-semibold tracking-wide uppercase opacity-80">Personal best</p>
              <p className="mt-0.5 font-display text-3xl font-semibold tabular-nums">{shownBest ? shownBest.text : "—"}</p>
            </div>
          </div>

          <div aria-live="polite" className="min-h-6 text-center text-sm">
            {submission.status === "saving" && (
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <Spinner aria-hidden /> Saving your score…
              </span>
            )}
            {saved && (
              <span className="inline-flex items-center gap-2 font-medium text-leaf-ink">
                Score saved{saved.xpAwarded > 0 ? ` · +${saved.xpAwarded} XP` : ""}
              </span>
            )}
            {submission.status === "error" && (
              <span className="flex flex-col items-center gap-2 text-destructive">
                {submission.error}
                {lastResult && (
                  <Button size="xs" variant="outline" onClick={() => save(lastResult)}>
                    Try saving again
                  </Button>
                )}
              </span>
            )}
            {submission.status === "skipped" && <span className="text-muted-foreground">Practice run — not saved.</span>}
          </div>

          <DialogFooter className="sm:justify-center">
            <Button asChild variant="outline">
              <Link href={backHref}>
                <ArrowLeft aria-hidden data-icon="inline-start" />
                Back to arcade
              </Link>
            </Button>
            <Button onClick={restart} autoFocus>
              <RotateCcw aria-hidden data-icon="inline-start" />
              Play again
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
