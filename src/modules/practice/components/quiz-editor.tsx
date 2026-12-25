"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, LoaderCircle, Plus, Save, Trash2 } from "lucide-react";
import { z } from "zod";
import { FormMessage } from "@/components/shared/form-message";
import { useUnsavedText } from "@/components/shared/unsaved-guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { tryAction, type ActionResult } from "@/lib/actions";
import { saveQuizAction } from "../actions";
import { CATEGORY_LABELS, DIFFICULTY_LABELS, QUESTION_TYPES, QUIZ_CATEGORIES, QUIZ_DIFFICULTIES, type HostQuiz, type QuestionContent, type QuestionType } from "../types";
import { quizDefinitionSchema } from "../validation";

function blankQuestion(type: QuestionType): QuestionContent {
  const base = { prompt: "", explanation: "", source: null, acceptable: [], choices: [] };
  if (type === "truefalse") return { ...base, type, answer: true };
  if (type === "short") return { ...base, type, answer: "" };
  const choices = [{ id: "a", text: "" }, { id: "b", text: "" }];
  return type === "multi"
    ? { ...base, type, choices, answer: ["a"] }
    : { ...base, type, choices, answer: "a" };
}

const TYPE_LABELS: Record<QuestionType, string> = {
  single: "Choose one",
  multi: "Choose all that apply",
  truefalse: "True or false",
  short: "Short answer",
};

function QuestionEditor({
  question,
  id,
  onChange,
  onError,
}: {
  question: QuestionContent;
  id: string;
  onChange: (question: QuestionContent) => void;
  onError: (message: string) => void;
}) {
  const [alternatives, setAlternatives] = useState(question.acceptable.join("\n"));
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-[14rem_1fr]">
        <div className="space-y-2"><Label htmlFor={`${id}-type`}>Question type</Label>
          <NativeSelect id={`${id}-type`} value={question.type} onChange={(event) => {
            const parsed = z.enum(QUESTION_TYPES).safeParse(event.target.value);
            if (!parsed.success) { onError("Choose a valid question type."); return; }
            onChange({ ...blankQuestion(parsed.data), prompt: question.prompt, explanation: question.explanation, source: question.source });
          }}>
            {QUESTION_TYPES.map((type) => <NativeSelectOption key={type} value={type}>{TYPE_LABELS[type]}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <div className="space-y-2"><Label htmlFor={`${id}-prompt`}>Question</Label>
          <Textarea id={`${id}-prompt`} value={question.prompt} rows={2} maxLength={1200} required
            onChange={(event) => onChange({ ...question, prompt: event.target.value })} />
        </div>
      </div>
      {(question.type === "single" || question.type === "multi") && (
        <fieldset className="space-y-3">
          <legend className="mb-2 text-sm font-semibold">Choices and correct answer{question.type === "multi" ? "s" : ""}</legend>
          {question.choices.map((choice, index) => (
            <div key={choice.id} className="flex items-center gap-3">
              {question.type === "single" ? (
                <input type="radio" className="size-4 shrink-0 accent-primary" name={`${id}-correct`}
                  aria-label={`Choice ${index + 1} is the correct answer`} checked={question.answer === choice.id}
                  onChange={() => onChange({ ...question, answer: choice.id })} />
              ) : (
                <input type="checkbox" className="size-4 shrink-0 accent-primary"
                  aria-label={`Choice ${index + 1} is a correct answer`} checked={question.answer.includes(choice.id)}
                  onChange={(event) => onChange({ ...question, answer: event.target.checked
                    ? [...question.answer, choice.id]
                    : question.answer.filter((answer) => answer !== choice.id) })} />
              )}
              <Input aria-label={`Choice ${index + 1} text`} value={choice.text} required maxLength={500}
                placeholder={`Choice ${index + 1}`} onChange={(event) => onChange({
                  ...question, choices: question.choices.map((item) => item.id === choice.id ? { ...item, text: event.target.value } : item),
                })} />
              <Button type="button" variant="ghost" size="icon" disabled={question.choices.length <= 2}
                aria-label={`Remove choice ${index + 1}`} onClick={() => {
                  const choices = question.choices.filter((item) => item.id !== choice.id);
                  onChange(question.type === "single"
                    ? { ...question, choices, answer: question.answer === choice.id ? "" : question.answer }
                    : { ...question, choices, answer: question.answer.filter((answer) => answer !== choice.id) });
                }}><Trash2 aria-hidden className="size-4" /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={question.choices.length >= 8} onClick={() => {
            const nextId = "abcdefgh".split("").find((candidate) => !question.choices.some((choice) => choice.id === candidate));
            if (!nextId) { onError("A question can have at most eight choices."); return; }
            onChange({ ...question, choices: [...question.choices, { id: nextId, text: "" }] });
          }}><Plus aria-hidden />Add a choice</Button>
        </fieldset>
      )}
      {question.type === "truefalse" && (
        <div className="max-w-xs space-y-2"><Label htmlFor={`${id}-answer`}>Correct answer</Label>
          <NativeSelect id={`${id}-answer`} value={String(question.answer)}
            onChange={(event) => onChange({ ...question, answer: event.target.value === "true" })}>
            <NativeSelectOption value="true">True</NativeSelectOption><NativeSelectOption value="false">False</NativeSelectOption>
          </NativeSelect>
        </div>
      )}
      {question.type === "short" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor={`${id}-answer`}>Expected answer</Label>
            <Input id={`${id}-answer`} value={question.answer} required maxLength={300}
              onChange={(event) => onChange({ ...question, answer: event.target.value })} />
          </div>
          <div className="space-y-2"><Label htmlFor={`${id}-alternatives`}>Other accepted answers</Label>
            <Textarea id={`${id}-alternatives`} value={alternatives} rows={3} maxLength={6000}
              onChange={(event) => {
                setAlternatives(event.target.value);
                onChange({ ...question, acceptable: event.target.value.split("\n").map((line) => line.trim()).filter(Boolean) });
              }} />
            <p className="text-xs text-muted-foreground">One per line. Capitalization and extra spaces are already ignored.</p>
          </div>
        </div>
      )}
      <div className="space-y-2"><Label htmlFor={`${id}-explanation`}>Explain the answer</Label>
        <Textarea id={`${id}-explanation`} rows={3} required maxLength={2000} value={question.explanation}
          onChange={(event) => onChange({ ...question, explanation: event.target.value })} />
      </div>
      <div className="space-y-2"><Label htmlFor={`${id}-source`}>Source link (for factual claims)</Label>
        <Input id={`${id}-source`} type="url" maxLength={2000} placeholder="https://..." value={question.source ?? ""}
          onChange={(event) => onChange({ ...question, source: event.target.value || null })} />
      </div>
    </div>
  );
}

function slugify(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
}

export function QuizEditor({ initial, allowed = true }: { initial?: HostQuiz & { published: boolean }; allowed?: boolean }) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [questions, setQuestions] = useState<{ key: string; content: QuestionContent }[]>(() =>
    initial?.questions.map((question) => ({ key: question.id, content: question })) ??
    [{ key: "first-question", content: blankQuestion("single") }]);
  const [result, setResult] = useState<ActionResult<{ id: string; slug: string }> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useUnsavedText(formRef, result);
  const [pending, startTransition] = useTransition();
  const added = useRef<string | null>(null);
  const emojis = [...new Set([initial?.emoji ?? "clipboard", "clipboard", "microphone", "memo", "books", "newspaper", "classical-building", "handshake"])];

  function addQuestion() {
    added.current = crypto.randomUUID();
    const question = { key: added.current, content: blankQuestion("single") };
    setQuestions((current) => [...current, question]);
  }

  // Show the new question, ready to type.
  useEffect(() => {
    if (!added.current) return;
    const card = document.getElementById(`question-${added.current}`);
    added.current = null;
    card?.scrollIntoView({ block: "start" });
    card?.querySelector("textarea")?.focus({ preventScroll: true });
  }, [questions]);

  function move(index: number, direction: -1 | 1) {
    setQuestions((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <form ref={formRef} className="space-y-6" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const parsed = quizDefinitionSchema.safeParse({
        id: initial?.id,
        title,
        slug,
        description: form.get("description"),
        category: form.get("category"),
        difficulty: form.get("difficulty"),
        emoji: form.get("emoji"),
        published: form.get("published") === "on",
        questions: questions.map((question) => question.content),
      });
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const prefix = issue?.path[0] === "questions" && typeof issue.path[1] === "number" ? `Question ${issue.path[1] + 1}: ` : "";
        setResult({ ok: false, error: `${prefix}${issue?.message ?? "Check the quiz details."}` });
        return;
      }
      setResult(null);
      startTransition(async () => {
        const saved = await tryAction(saveQuizAction(parsed.data));
        setResult(saved);
        if (saved.ok) {
          router.replace(`/admin/quizzes/${saved.data.id}`);
          router.refresh();
        }
      });
    }}>
      {!allowed && <p role="status" className="rounded-xl bg-sun-soft p-4 text-sm">Your account can view quiz details, but cannot edit club content yet. Ask the advisor to confirm your permission.</p>}
      <fieldset disabled={pending || !allowed} className="min-w-0 space-y-6">
        <legend className="sr-only">Quiz details and questions</legend>
        <div className="space-y-5 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-border sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="quiz-title">Title</Label>
              <Input id="quiz-title" required minLength={3} maxLength={150} value={title} onChange={(event) => {
                if (!initial && (!slug || slug === slugify(title))) setSlug(slugify(event.target.value));
                setTitle(event.target.value);
              }} />
            </div>
            <div className="space-y-2"><Label htmlFor="quiz-slug">Quiz address</Label><Input id="quiz-slug" required minLength={3} maxLength={100}
              pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => setSlug(event.target.value)} />
              <p className="text-xs text-muted-foreground">/practice/{slug || "your-quiz-title"}</p>
            </div>
          </div>
          <div className="space-y-2"><Label htmlFor="quiz-description">Short description</Label>
            <Textarea id="quiz-description" name="description" required minLength={10} maxLength={1000} rows={3} defaultValue={initial?.description ?? ""} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2"><Label htmlFor="quiz-category">Topic</Label><NativeSelect id="quiz-category" name="category" defaultValue={initial?.category ?? "civics"}>
              {QUIZ_CATEGORIES.map((category) => <NativeSelectOption key={category} value={category}>{CATEGORY_LABELS[category]}</NativeSelectOption>)}
            </NativeSelect></div>
            <div className="space-y-2"><Label htmlFor="quiz-difficulty">Level</Label><NativeSelect id="quiz-difficulty" name="difficulty" defaultValue={initial?.difficulty ?? "easy"}>
              {QUIZ_DIFFICULTIES.map((difficulty) => <NativeSelectOption key={difficulty} value={difficulty}>{DIFFICULTY_LABELS[difficulty]}</NativeSelectOption>)}
            </NativeSelect></div>
            <div className="space-y-2"><Label htmlFor="quiz-emoji">Illustration</Label><NativeSelect id="quiz-emoji" name="emoji" defaultValue={initial?.emoji ?? "clipboard"}>
              {emojis.map((emoji) => <NativeSelectOption key={emoji} value={emoji}>{emoji.replaceAll("-", " ")}</NativeSelectOption>)}
            </NativeSelect></div>
          </div>
          <label className="flex items-start gap-3 rounded-lg bg-muted p-4">
            <input type="checkbox" name="published" defaultChecked={initial?.published ?? false} className="mt-1 size-4 accent-primary" />
            <span><span className="block font-medium">Make this quiz available to members</span><span className="text-sm text-muted-foreground">Leave unchecked to save a private staff draft.</span></span>
          </label>
        </div>
        <section aria-labelledby="quiz-questions">
          <h2 id="quiz-questions" className="mb-4 font-display text-2xl">Questions <span className="text-muted-foreground">({questions.length})</span></h2>
          <div className="space-y-5">
            {questions.map((entry, index) => (
              <article key={entry.key} id={`question-${entry.key}`} className="scroll-mt-24 rounded-2xl bg-card p-5 shadow-xs ring-1 ring-border sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <h3 className="font-display text-lg">Question {index + 1}</h3>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" aria-label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp aria-hidden /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Move question ${index + 1} down`} disabled={index === questions.length - 1} onClick={() => move(index, 1)}><ArrowDown aria-hidden /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove question ${index + 1}`} disabled={questions.length <= 1}
                      onClick={() => setQuestions((current) => current.filter((item) => item.key !== entry.key))}><Trash2 aria-hidden /></Button>
                  </div>
                </div>
                <QuestionEditor key={`${entry.key}-${entry.content.type}`} question={entry.content} id={`question-${entry.key}`}
                  onError={(error) => setResult({ ok: false, error })}
                  onChange={(content) => setQuestions((current) => current.map((item) => item.key === entry.key ? { ...item, content } : item))} />
              </article>
            ))}
          </div>
          <Button type="button" variant="outline" size="lg" className="mt-5" disabled={questions.length >= 30} onClick={addQuestion}><Plus aria-hidden />Add question</Button>
        </section>
        <Button type="submit" size="lg" disabled={pending || !allowed} aria-busy={pending}>
          {pending ? <LoaderCircle aria-hidden className="animate-spin motion-reduce:animate-none" /> : <Save aria-hidden />}
          {pending ? "Saving..." : "Save quiz"}
        </Button>
      </fieldset>
      <FormMessage result={result} />
      <p className="text-sm text-muted-foreground">Editing a quiz does not change answers or scores already saved in someone&apos;s practice run.</p>
    </form>
  );
}
