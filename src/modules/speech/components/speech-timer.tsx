"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Maximize, Minimize, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { SPEECH_TYPES, getSpeechType, timingSchema, type TableTopic, type Timing } from "../content";
import { INITIAL_TIMER, elapsedMs, formatDuration, pauseTimer, startTimer, timingLight, type TimingLight } from "../service";

const LIGHTS: Record<TimingLight, { label: string; hint: string; surface: string; dot: string }> = {
  ready: { label: "Before green · build your message", hint: "Take a breath. Give your idea room to grow.", surface: "bg-muted text-foreground", dot: "bg-muted-foreground" },
  green: { label: "Green · minimum time reached", hint: "You are in the time window. Keep your point clear.", surface: "bg-leaf-soft text-leaf-ink", dot: "bg-leaf" },
  yellow: { label: "Yellow · head toward your close", hint: "Bring your example back to your main idea.", surface: "bg-sun-soft text-sun-ink", dot: "bg-sun" },
  red: { label: "Red · wrap up", hint: "The target time is reached. Finish your closing line.", surface: "bg-coral-soft text-coral-ink", dot: "bg-coral" },
  overtime: { label: "Over time · grace period ended", hint: "Finish when you are ready. Every practice is progress.", surface: "bg-coral-soft text-coral-ink", dot: "bg-coral" },
};

export function SpeechTimer({ initialType = "table-topics", topic, canLog = false }: {
  initialType?: string; topic?: TableTopic; canLog?: boolean;
}) {
  const [presetId, setPresetId] = useState(getSpeechType(initialType)?.id ?? "table-topics");
  const [custom, setCustom] = useState<Timing>(getSpeechType("custom")!);
  const [customError, setCustomError] = useState("");
  const [clock, setClock] = useState(INITIAL_TIMER);
  const [elapsed, setElapsed] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState("");
  const surface = useRef<HTMLDivElement>(null);
  const preset = getSpeechType(presetId)!;
  const timing = presetId === "custom" ? custom : preset;
  const running = clock.startedAt !== null;
  const light = timingLight(elapsed, timing);
  const signal = LIGHTS[light];

  useEffect(() => {
    if (clock.startedAt === null) return;
    const update = () => setElapsed(elapsedMs(clock, Date.now()));
    const interval = window.setInterval(update, 200);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", update);
    };
  }, [clock]);

  useEffect(() => {
    const element = surface.current;
    const changed = () => setFullscreen(document.fullscreenElement === element);
    const failed = () => setFullscreenError("Fullscreen could not open. The timer still works here; try your browser's fullscreen controls.");
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("fullscreenerror", failed);
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("fullscreenerror", failed);
      if (element && document.fullscreenElement === element && document.exitFullscreen) {
        void document.exitFullscreen().catch((error: unknown) => console.error("[speech] Fullscreen cleanup failed", error));
      }
    };
  }, []);

  function reset() {
    setClock(INITIAL_TIMER);
    setElapsed(0);
  }

  function toggleTimer() {
    const now = Date.now();
    const next = running ? pauseTimer(clock, now) : startTimer(clock, now);
    setClock(next);
    setElapsed(elapsedMs(next, now));
  }

  async function toggleFullscreen() {
    setFullscreenError("");
    const element = surface.current;
    if (!element?.requestFullscreen || !document.exitFullscreen) {
      setFullscreenError("Fullscreen isn't supported in this browser. The timer still works here; use browser zoom or your browser's fullscreen controls for projection.");
      return;
    }
    try {
      if (document.fullscreenElement === element) await document.exitFullscreen();
      else if (document.fullscreenElement) setFullscreenError("Close the other fullscreen view, then try projector mode again.");
      else await element.requestFullscreen();
    } catch {
      setFullscreenError("Your browser didn't allow the fullscreen change. The timer is still running normally; try again or use your browser's fullscreen controls.");
    }
  }

  const seconds = Math.floor(elapsed / 1000);
  const logQuery = new URLSearchParams({ type: presetId, duration: String(Math.min(7200, Math.max(1, seconds))) });
  if (topic) logQuery.set("topic", topic.id);

  return (
    <div ref={surface} className={cn("space-y-6 rounded-2xl bg-card p-4 shadow-xs ring-1 ring-foreground/8 sm:p-6", fullscreen && "flex h-screen flex-col justify-center overflow-y-auto rounded-none bg-background p-5 sm:p-10")}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Label htmlFor="speech-timer-preset">Speech type</Label>
          <NativeSelect id="speech-timer-preset" className="w-full max-w-sm [&_select]:h-10" value={presetId} disabled={running}
            onChange={(event) => { setPresetId(event.target.value); reset(); setCustomError(""); }}>
            {SPEECH_TYPES.map((type) => <NativeSelectOption key={type.id} value={type.id}>{type.name}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <Button type="button" size="lg" variant="outline" onClick={toggleFullscreen}>
          {fullscreen ? <Minimize aria-hidden /> : <Maximize aria-hidden />}
          {fullscreen ? "Exit fullscreen" : "Projector / fullscreen"}
        </Button>
      </div>
      {fullscreenError && <p role="alert" className="rounded-lg bg-sun-soft p-3 text-sm text-sun-ink">{fullscreenError}</p>}
      {!fullscreen && <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{preset.description} Changing type resets the timer.</p>}
      {topic && <p className="rounded-xl bg-secondary p-4 font-display text-lg text-secondary-foreground">{topic.prompt}</p>}
      {presetId === "custom" && !fullscreen && (
        <form onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const parsed = timingSchema.safeParse(Object.fromEntries(["greenSec", "yellowSec", "redSec", "graceSec"].map((field) => [field, Number(data.get(field))])));
          if (!parsed.success) { setCustomError("Use whole seconds: 1 ≤ green < yellow < red ≤ 7,200; grace 0–300."); return; }
          setCustom(parsed.data); setCustomError(""); reset();
        }} className="space-y-3 rounded-xl border p-4">
          <fieldset disabled={running} className="space-y-3">
            <legend className="mb-3 text-sm font-semibold">Custom lights · seconds</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(["greenSec", "yellowSec", "redSec", "graceSec"] as const).map((field) => (
                <div key={field} className="space-y-2">
                  <Label htmlFor={`timer-${field}`}>{field === "graceSec" ? "Grace" : field.replace("Sec", "")}</Label>
                  <Input id={`timer-${field}`} name={field} type="number" min={field === "graceSec" ? 0 : 1}
                    max={field === "graceSec" ? 300 : 7200} step={1} required defaultValue={custom[field]} className="h-10"
                    aria-describedby={customError ? "custom-timing-error" : undefined} />
                </div>
              ))}
            </div>
            {customError && <p id="custom-timing-error" role="alert" className="text-sm text-destructive">{customError}</p>}
            <Button type="submit" variant="secondary" size="lg">Apply &amp; reset</Button>
          </fieldset>
        </form>
      )}
      <div className={cn("relative overflow-hidden rounded-2xl px-4 py-8 text-center motion-safe:transition-colors sm:py-12", signal.surface)}>
        <div aria-hidden className="pattern-dots pattern-fade absolute inset-0 opacity-30" />
        <div className="relative space-y-5">
          <p className="text-sm font-semibold uppercase tracking-[0.14em]">{running ? "Your voice, your pace" : elapsed ? "Paused · take a breath" : "The floor is yours"}</p>
          <output role="timer" aria-label={`Elapsed time ${formatDuration(seconds)}`} aria-live="off"
            className={cn("block font-sans text-[clamp(4rem,16vw,9rem)] leading-none font-semibold tracking-tight whitespace-nowrap tabular-nums", fullscreen && "text-[clamp(5rem,22vw,16rem)]")}>
            {formatDuration(seconds)}
          </output>
          <div role="status" aria-live="polite" aria-atomic="true">
            <p className="flex items-center justify-center gap-2 text-base font-semibold sm:text-xl">
              <span aria-hidden className={cn("size-4 shrink-0 rounded-full ring-2 ring-current/20", signal.dot)} />{signal.label}
              <span className="sr-only">. {running ? "Running." : "Paused."}</span>
            </p>
          </div>
          <p className="text-sm sm:text-base">{signal.hint}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {([
          ["Green", timing.greenSec, "bg-leaf-soft text-leaf-ink"],
          ["Yellow", timing.yellowSec, "bg-sun-soft text-sun-ink"],
          ["Red", timing.redSec, "bg-coral-soft text-coral-ink"],
          ["Grace ends", timing.redSec + timing.graceSec, "bg-muted text-foreground"],
        ] as const).map(([name, value, style]) => (
          <div key={name} className={cn("rounded-xl px-3 py-3", style)}>
            <dt className="text-xs font-semibold">{name}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{formatDuration(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-center gap-3">
        <Button type="button" size="lg" onClick={toggleTimer} className="min-w-36">
          {running ? <Pause aria-hidden /> : <Play aria-hidden />}{running ? "Pause" : elapsed ? "Resume" : "Start speaking"}
        </Button>
        <Button type="button" size="lg" variant="outline" onClick={reset} disabled={!elapsed && !running}><RotateCcw aria-hidden />Reset</Button>
        {canLog && seconds > 0 && !running && !fullscreen && <Button asChild variant="secondary" size="lg"><Link href={`/speech/log/new?${logQuery}`}>Log this practice</Link></Button>}
      </div>
      <p className="flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted-foreground">
        <Timer aria-hidden className="mt-0.5 size-4 shrink-0" />
        {fullscreen ? "Press Escape to leave fullscreen. No recording or sound." : "No recording, no uploads. Timing continues in a background tab; closing this page resets it. The timer does not award XP."}
      </p>
    </div>
  );
}
