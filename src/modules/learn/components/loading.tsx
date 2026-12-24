import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const CARD = "space-y-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/8 sm:p-6";

function Bar({ className }: { className?: string }) {
  return <Skeleton className={cn("motion-reduce:animate-none", className)} />;
}

function LoadingFrame({ label, tabs = false, children }: { label: string; tabs?: boolean; children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-8">
      <span className="sr-only">{label}</span>
      <div aria-hidden className={cn("space-y-3 border-b border-border", tabs ? "pb-3" : "pb-8")}>
        <Bar className="h-4 w-32" />
        <Bar className="h-10 w-96 max-w-full" />
        <Bar className="h-4 w-72 max-w-full" />
        {tabs && <div className="flex gap-3 pt-6"><Bar className="h-5 w-16" /><Bar className="h-5 w-24" /><Bar className="h-5 w-14" /></div>}
      </div>
      <div aria-hidden>{children}</div>
    </div>
  );
}

function TextLines({ widths }: { widths: string[] }) {
  return widths.map((width, index) => <Bar key={index} className={cn("h-4", width)} />);
}

export function LearnLoading({ reader = false }: { reader?: boolean }) {
  return (
    <LoadingFrame label="Opening your learning notebook…">
      {reader ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className={cn(CARD, "py-8")}>
            <TextLines widths={["w-full", "w-11/12", "w-full", "w-4/5"]} />
            <Bar className="mt-8 h-6 w-1/2" />
            <TextLines widths={["w-full", "w-full", "w-10/12", "w-full", "w-2/3"]} />
          </div>
          <div className="space-y-6">
            <div className="space-y-3"><TextLines widths={["w-24", "w-48", "w-40", "w-52", "w-32"]} /></div>
            <div className={CARD}><Bar className="h-5 w-24" /><Bar className="h-32 w-full" /></div>
          </div>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className={CARD}>
              <Bar className="h-20 w-full" />
              <Bar className="h-6 w-3/4" />
              <TextLines widths={["w-full", "w-5/6"]} />
            </div>
          ))}
        </div>
      )}
    </LoadingFrame>
  );
}

export function ProgressLoading() {
  return (
    <LoadingFrame label="Adding up your learning…" tabs>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className={CARD}><Bar className="h-3 w-20" /><Bar className="h-8 w-14" /><Bar className="h-3 w-24" /></div>)}
      </div>
      <div className={cn(CARD, "mt-10")}>
        <Bar className="h-5 w-56" />
        <div className="flex h-40 items-end gap-3">
          {["h-1/4", "h-1/2", "h-1/6", "h-3/5", "h-1/3", "h-3/4", "h-1/2", "h-2/5"].map((height, index) => <Bar key={index} className={cn("flex-1 rounded-b-none", height)} />)}
        </div>
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-3">{Array.from({ length: 2 }, (_, index) => <div key={index} className={CARD}><Bar className="h-5 w-1/2" /><Bar className="h-2 w-full" /><Bar className="h-4 w-2/3" /></div>)}</div>
        <div className={CARD}><Bar className="h-16 w-full" /></div>
      </div>
    </LoadingFrame>
  );
}

export function NotesLoading() {
  return (
    <LoadingFrame label="Getting your notes…" tabs>
      <Bar className="h-10 w-full max-w-md" />
      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={CARD}><Bar className="h-5 w-1/2" /><TextLines widths={["w-full", "w-11/12", "w-3/4"]} /></div>
        ))}
      </div>
    </LoadingFrame>
  );
}

export function CertificateLoading() {
  return (
    <LoadingFrame label="Getting your certificate…">
      <div className="mx-auto w-full max-w-4xl bg-card p-4 shadow-md ring-1 ring-foreground/10 sm:aspect-[11/8.5]">
        <div className="flex h-full min-h-96 flex-col items-center justify-center gap-6 border-2 border-foreground/15 p-6">
          <Bar className="h-4 w-56 max-w-full" />
          <Bar className="h-14 w-80 max-w-full" />
          <Bar className="h-8 w-64 max-w-full" />
          <Bar className="mt-8 size-20 rounded-full" />
        </div>
      </div>
    </LoadingFrame>
  );
}
