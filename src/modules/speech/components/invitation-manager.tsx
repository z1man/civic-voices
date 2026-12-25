"use client";

import { useState } from "react";
import { LockKeyhole, UserPlus } from "lucide-react";
import { useActionForm } from "@/components/auth/use-action-form";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { FormMessage, getFieldError } from "@/components/shared/form-message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { ContentStatus } from "@/lib/moderation/types";
import { requestSpeechFeedbackAction, revokeSpeechFeedbackRequestAction, type RequestActionState } from "../actions";
import type { ReviewerOption, SpeechRequest } from "../queries";

export function InvitationManager({ logId, status, reviewers, requests, canPost }: {
  logId: string; status: ContentStatus; reviewers: ReviewerOption[]; requests: SpeechRequest[]; canPost: boolean;
}) {
  const { state, pending, formProps } = useActionForm<RequestActionState>(requestSpeechFeedbackAction, null);
  const [search, setSearch] = useState("");
  const [reviewerId, setReviewerId] = useState("");
  const active = requests.filter((request) => !request.revokedAt);
  const available = reviewers.filter((reviewer) => !active.some((request) => request.reviewerId === reviewer.id)
    && `${reviewer.displayName} ${reviewer.username}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  // Nobody is chosen once this person is invited or searched away. The browser would pick the next one on the list, and one
  // more click would share the speech with someone the speaker didn't choose.
  const chosen = available.some((reviewer) => reviewer.id === reviewerId) ? reviewerId : "";
  const canInvite = canPost && status === "published" && active.length < 5;

  return <div className="space-y-5">
    <div className="flex gap-3 rounded-xl bg-secondary p-4 text-sm leading-relaxed text-secondary-foreground">
      <LockKeyhole aria-hidden className="mt-0.5 size-5 shrink-0" />
      <p>Choosing a reviewer shares this log&apos;s title, date, duration, and reflection with that person. They can write one structured review, but cannot see anyone else&apos;s feedback. This is not a chat or club-wide feed. Moderators retain safety access.</p>
    </div>
    {active.length ? <ul className="divide-y rounded-xl border bg-card">
      {active.map((request) => <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="font-medium">{request.reviewerName}</p><p className="text-xs text-muted-foreground">@{request.reviewerUsername} · invited to this speech</p></div>
        <ConfirmDialog title={`Revoke ${request.reviewerName}'s invitation?`}
          description="This invitation will no longer grant access or allow new feedback. Existing feedback stays with your log. A reviewer who is also a moderator keeps their safety-review access."
          confirmLabel="Revoke invitation" trigger={<Button variant="outline" size="lg">Revoke</Button>}
          onConfirm={() => revokeSpeechFeedbackRequestAction({ logId, requestId: request.id })} />
      </li>)}
    </ul> : <EmptyState icon={LockKeyhole} title="No reviewers invited" size="sm"
      description="This log is just for you and the safety moderation team. Invite someone only when you want their feedback." />}
    {canInvite ? <form {...formProps} className="space-y-4 rounded-xl border bg-card p-4">
      <input type="hidden" name="logId" value={logId} />
      <FormMessage result={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="reviewer-search">Find a reviewer</Label>
          <Input id="reviewer-search" type="search" placeholder="Display name or username" value={search}
            onChange={(event) => setSearch(event.target.value)} maxLength={80} className="h-10" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="reviewer-id">Choose who can read this log</Label>
          <NativeSelect id="reviewer-id" name="reviewerId" value={chosen} onChange={(event) => setReviewerId(event.target.value)} required disabled={pending || !available.length}
            className="w-full [&_select]:h-10" aria-invalid={!!getFieldError(state, "reviewerId")} aria-describedby="reviewer-error">
            <NativeSelectOption value="" disabled>{available.length ? "Select a member…" : "No eligible members match"}</NativeSelectOption>
            {available.map((reviewer) => <NativeSelectOption key={reviewer.id} value={reviewer.id}>{reviewer.displayName} (@{reviewer.username})</NativeSelectOption>)}
          </NativeSelect>
          <p id="reviewer-error" className="text-sm text-destructive">{getFieldError(state, "reviewerId")}</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Only active members with posting permission appear. Up to five active invitations per speech.</p>
      <Button type="submit" size="lg" disabled={pending || !available.length} aria-busy={pending}><UserPlus aria-hidden />{pending ? "Inviting…" : "Share this log & request feedback"}</Button>
    </form> : <p className="text-sm text-muted-foreground">{status !== "published"
      ? "You can invite reviewers once this speech is approved. Existing reviewers cannot open an unapproved speech."
      : active.length >= 5 ? "Five reviewers are invited. Revoke an invitation to make room for someone else."
      : "Posting permission is needed to send a new feedback request. You can still revoke existing invitations."}</p>}
  </div>;
}
