import { FormMessage } from "@/components/shared/form-message";
import type { EditorState } from "../actions";

export function EditorFeedback({ state }: { state: EditorState }) {
  const errors = state && !state.ok ? [...new Set(Object.values(state.fieldErrors ?? {}).flat().filter(Boolean))] : [];
  return (
    <div className="space-y-2">
      <FormMessage result={state} />
      {errors.length > 0 && <ul aria-label="Fields to check" className="list-inside list-disc space-y-1 text-sm text-destructive">
        {errors.map((error) => <li key={error}>{error}</li>)}
      </ul>}
    </div>
  );
}
