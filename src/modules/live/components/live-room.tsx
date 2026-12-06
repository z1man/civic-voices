"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, Maximize, Minimize, Monitor, RefreshCw, ShieldCheck, Timer, Users, WifiOff } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { answerLabel } from "../service";
import type { LiveSessionView } from "../types";
import { AnswerForm } from "./answer-form";
import { HostControls } from "./host-controls";
import { FinishedRoom, HostSummary, PrivateProgress } from "./room-results";
import { useLiveSession, useServerTime } from "./use-live-session";

function RoundTimer({ remaining, limit }: { remaining: number; limit: number }) {
  return (
    <div className="min-w-28 space-y-2">
      <div role="timer" aria-live="off" aria-label={`${remaining} seconds remaining`} className={cn(
        "flex items-center justify-end gap-2 text-xl font-semibold tabular-nums",
        remaining <= 5 ? "text-coral-ink" : "text-primary",
      )}>
        <Timer aria-hidden className="size-5" /> {remaining}<span className="text-xs font-normal">seconds</span>
      </div>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", remaining <= 5 ? "bg-coral" : "bg-primary")} style={{ width: `${Math.min(100, remaining / limit * 100)}%` }} />
      </div>
      <span className="sr-only" role="status">
        {remaining === 0 ? "Time is up. Answers are closed." : remaining <= 5 ? "Five seconds or less remain." : "Answer time is open."}
      </span>
    </div>
  );
}

function QuestionPreview({ view }: { view: LiveSessionView }) {
  const question = view.question;
  if (!question) return null;
  if (question.type === "short") return <p className="rounded-xl bg-muted p-5 text-center text-muted-foreground">Players type a short answer on their own devices.</p>;
  const choices = question.type === "truefalse"
    ? [{ id: "true", text: "True" }, { id: "false", text: "False" }]
    : question.choices;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{question.type === "multi" ? "Select every correct answer." : "Choose one answer."}</p>
      <ol className="grid gap-3 sm:grid-cols-2">
        {choices.map((choice, index) => (
          <li key={choice.id} className="flex min-h-20 items-center gap-3 rounded-xl border border-border bg-card p-4 text-lg">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-grape-soft font-semibold text-grape-ink">{String.fromCharCode(65 + index)}</span>
            <span>{choice.text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Reveal({ view }: { view: LiveSessionView }) {
  if (!view.question || !view.reveal) return null;
  const answer = view.role === "player" ? view.own.currentAnswer : null;
  return (
    <div className="space-y-4">
      {view.role === "player" && (
        <p role="status" className="rounded-xl border border-border bg-card p-4 font-medium">
          {answer?.correct ? `That's right! +${answer.points} points.` :
            answer ? "A useful chance to learn. Here's the idea behind the answer." : "No answer this round. Let's take something from the explanation."}
        </p>
      )}
      <section aria-labelledby="live-explanation-title" className="space-y-4 rounded-xl bg-teal-soft p-5 text-teal-ink sm:p-6">
        <div>
          <h3 id="live-explanation-title" className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 aria-hidden className="size-5" /> {view.question.type === "short" ? "An accepted answer" : "The answer"}
          </h3>
          <p className="mt-2 break-words font-display text-2xl font-semibold">{answerLabel(view.question, view.reveal.answer)}</p>
        </div>
        <p className="whitespace-pre-wrap text-base leading-relaxed">{view.reveal.explanation}</p>
        {view.reveal.source && <p className="break-words text-xs leading-relaxed">Source: {view.reveal.source}</p>}
        {view.role === "player" && answer && (
          <p className="border-t border-current/15 pt-3 text-sm">Your answer: {answerLabel(view.question, answer.answer)}</p>
        )}
      </section>
    </div>
  );
}

export function LiveRoom({ initial }: { initial: LiveSessionView }) {
  const { view, issue, refresh, clockOffset } = useLiveSession(initial);
  const now = useServerTime(initial.serverTime, clockOffset);
  const root = useRef<HTMLDivElement>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const remaining = view.deadline ? Math.max(0, Math.ceil((Date.parse(view.deadline) - now) / 1000)) : 0;
  const isHost = view.role !== "player";
  const isProjector = view.role === "projector";
  const showingQuestion = view.state === "question" || view.state === "reveal";

  useEffect(() => {
    const changed = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);

  useEffect(() => {
    questionHeading.current?.focus();
  }, [view.questionId, view.state]);

  async function toggleFullscreen() {
    setNotice(null);
    try {
      if (document.fullscreenElement === root.current) await document.exitFullscreen();
      else if (root.current?.requestFullscreen) await root.current.requestFullscreen();
      else setNotice("Fullscreen isn't supported in this browser. Projector mode still works without it.");
    } catch {
      setNotice("Fullscreen couldn't open. You can keep using the room in this window.");
    }
  }

  async function copyPin() {
    if (!("pin" in view) || !view.pin) return;
    try {
      await navigator.clipboard.writeText(view.pin);
      setNotice("PIN copied. Share it with the people joining this quiz.");
    } catch {
      setNotice("Copy isn't available here. Read the six-digit PIN from the screen instead.");
    }
  }

  return (
    <div ref={root} className={cn("space-y-6 bg-background", fullscreen && "min-h-screen overflow-y-auto p-4 sm:p-8")} aria-label="Live quiz room">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="secondary">{isProjector ? "Projector" : isHost ? "Host" : "Player"}</Badge>
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground"><Users aria-hidden className="size-4" /> {view.participantCount} joined</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {isHost && <Button asChild variant="outline" size="lg"><Link href={`/live/${view.id}${isProjector ? "" : "?projector=1"}`}><Monitor aria-hidden data-icon="inline-start" /> {isProjector ? "Exit projector" : "Projector mode"}</Link></Button>}
          <Button variant="outline" size="lg" onClick={toggleFullscreen} aria-pressed={fullscreen}>
            {fullscreen ? <Minimize aria-hidden data-icon="inline-start" /> : <Maximize aria-hidden data-icon="inline-start" />}
            {fullscreen ? "Exit fullscreen" : "Fullscreen"}
          </Button>
        </div>
      </div>
      {fullscreen && <p className="text-xs text-muted-foreground">Press Escape to leave fullscreen.</p>}
      {notice && <p role="status" className="rounded-lg bg-muted p-3 text-sm">{notice}</p>}
      {issue && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/25 bg-destructive/8 p-4">
          <p className="flex items-start gap-2 text-sm"><WifiOff aria-hidden className="mt-0.5 size-4 shrink-0" /> {issue.message}</p>
          <div className="flex flex-wrap gap-2">
            {issue.href && <Button asChild size="lg"><Link href={issue.href}>{issue.linkLabel}</Link></Button>}
            <Button variant="outline" size="lg" onClick={refresh}><RefreshCw aria-hidden data-icon="inline-start" /> Retry connection</Button>
          </div>
        </div>
      )}
      {issue?.blocked ? (
        <EmptyState icon={ShieldCheck} title="This room is unavailable" description="Your access needs attention before the room can reconnect." action={<Button asChild variant="outline" size="lg"><Link href="/live">Back to Live Quiz</Link></Button>} />
      ) : (
        <>
          {view.state === "lobby" && (
            <section className="relative overflow-hidden rounded-2xl bg-grape-soft p-6 text-center text-grape-ink sm:p-10" aria-label="Quiz lobby">
              <div aria-hidden className="pattern-dots pattern-fade pointer-events-none absolute inset-0 opacity-30" />
              <div className="relative space-y-5">
                <p className="text-xs font-semibold tracking-widest uppercase">{view.title}</p>
                {isHost && "pin" in view ? (
                  <>
                    <h2 className="font-display text-2xl font-semibold">Bring your voices into the room.</h2>
                    <p className="text-sm">Open Live Quiz on your device and enter this PIN.</p>
                    <p className="break-all font-mono text-5xl font-semibold tracking-[0.18em] tabular-nums sm:text-7xl" aria-label={`Room PIN: ${view.pin?.split("").join(" ")}`}>{view.pin}</p>
                    <Button variant="outline" size="lg" onClick={copyPin}><Copy aria-hidden data-icon="inline-start" /> Copy PIN</Button>
                  </>
                ) : (
                  <>
                    <CheckCircle2 aria-hidden className="mx-auto size-12" />
                    <h2 className="font-display text-3xl font-semibold">You&apos;re in. Find your thinking space.</h2>
                    <p className="mx-auto max-w-lg leading-relaxed">Stay on this page. Your host will start when everyone is ready, and each question will arrive here automatically.</p>
                  </>
                )}
                <p className="text-sm font-medium" role="status">{view.participantCount} {view.participantCount === 1 ? "player has" : "players have"} joined</p>
              </div>
            </section>
          )}
          {view.state === "lobby" && isHost && view.participantCount === 0 && (
            <EmptyState size="sm" icon={Users} title="The first seat is waiting" description="Share the PIN with your group. Your host account guides the quiz and does not compete." />
          )}
          {showingQuestion && view.question && (
            <section aria-labelledby="live-question-title" className="space-y-6 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-foreground/10 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs font-semibold tracking-widest text-grape-ink uppercase">Question {view.questionIndex + 1} of {view.questionCount}</p>
                {view.state === "question" ? <RoundTimer key={view.question.id} remaining={remaining} limit={view.timeLimitSeconds} /> : <Badge variant="secondary">Time to reflect</Badge>}
              </div>
              <h2 id="live-question-title" ref={questionHeading} tabIndex={-1} className={cn(
                "rounded-sm font-display text-2xl leading-snug font-semibold outline-offset-4 sm:text-3xl",
                isProjector && "sm:text-4xl lg:text-5xl",
              )}>{view.question.prompt}</h2>
              {view.state === "question" ? (
                <>
                  {view.role === "player" ? (
                    <AnswerForm
                      key={view.question.id}
                      sessionId={view.id}
                      questionIndex={view.questionIndex}
                      question={view.question}
                      locked={!!view.own.currentAnswer}
                      closed={remaining === 0}
                      disconnected={!!issue}
                      onSaved={refresh}
                    />
                  ) : <QuestionPreview view={view} />}
                  <p className="text-sm text-muted-foreground">
                    {view.answeredCount} of {view.participantCount} answers received.
                    {remaining === 0 ? isHost ? " Answers are closed. Reveal when you're ready." : " Waiting for your host to reveal." : ""}
                  </p>
                </>
              ) : <Reveal view={view} />}
            </section>
          )}
          {view.state === "finished" && <FinishedRoom view={view} />}
          {view.state === "cancelled" && (
            <EmptyState
              icon={ShieldCheck}
              tone="grape"
              title="This room has closed"
              description="The host ended this quiz early, so no participation rewards were issued. Your saved answers stay private."
              action={<Button asChild size="lg"><Link href="/live">Back to Live Quiz</Link></Button>}
            />
          )}
          <HostControls view={view} disconnected={!!issue} onChanged={refresh} />
          {view.role === "player" && showingQuestion && <PrivateProgress own={view.own} total={view.questionCount} finished={false} />}
          {view.role === "host" && <HostSummary participants={view.participants} state={view.state} />}
          {view.state === "lobby" && (
            <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
              <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
              Your progress is private. The final podium only includes opted-in players when club leaderboards are enabled.
              {view.role === "player" && <Link href="/hub/settings" target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50">Settings <span className="sr-only">(opens a new tab)</span></Link>}
            </p>
          )}
        </>
      )}
    </div>
  );
}
