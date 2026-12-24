"use client";

import { useDeferredValue } from "react";
import dynamic from "next/dynamic";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import type { AnnouncementAudience, AnnouncementCategory } from "../../constants";
import { momentLabel, safeLink, summaryOf } from "../../service";
import { AudienceBadge, CategoryBadge, ConfirmationBadge, PinnedBadge } from "../badges";
import { NoticeList } from "../notice-list";
import { NotificationPreview } from "../publish-plan";

const AnnouncementBody = dynamic(() => import("../announcement-body").then((module) => module.AnnouncementBody), {
  loading: () => <Skeleton className="h-24 w-full" />,
});

export type PreviewValues = {
  title: string;
  summary: string;
  body: string;
  category: AnnouncementCategory;
  audience: AnnouncementAudience;
  pinned: boolean;
  needsAck: boolean;
  linkUrl: string;
  linkLabel: string;
};

/**
 * The announcement as readers will meet it: the page, its row on the notice board, and the notification. It
 * follows the form as you type. Everything inside is inert, so a stray click can't leave the unsaved form.
 */
export function LivePreview({ values, date, now }: { values: PreviewValues; date: Date; now: Date }) {
  const shown = useDeferredValue(values);
  const title = shown.title.trim() || "Your title";
  const summary = summaryOf(shown);

  return (
    <Tabs defaultValue="page" className="gap-3">
      <TabsList className="w-full" aria-label="Preview as">
        <TabsTrigger value="page">Page</TabsTrigger>
        <TabsTrigger value="board">Notice board</TabsTrigger>
        <TabsTrigger value="notification">Notification</TabsTrigger>
      </TabsList>

      <TabsContent value="page">
        <div inert className="max-h-[32rem] overflow-y-auto rounded-xl bg-card p-5 shadow-xs ring-1 ring-foreground/10 xl:max-h-[max(16rem,calc(100dvh-36rem))]">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={shown.category} />
            {shown.pinned && <PinnedBadge />}
            {shown.audience !== "members" && <AudienceBadge audience={shown.audience} />}
          </div>
          <p className="mt-3 font-display text-2xl leading-tight font-semibold tracking-tight text-balance break-words">{title}</p>
          {shown.summary.trim() && <p className="mt-2 break-words text-muted-foreground">{shown.summary}</p>}
          <p className="mt-2 text-xs text-muted-foreground">{momentLabel(date, now)}</p>
          <div className="mt-4 border-t border-border/70 pt-4">
            {shown.body.trim() || shown.linkUrl ? (
              <AnnouncementBody
                body={shown.body}
                linkUrl={safeLink(shown.linkUrl)}
                linkLabel={shown.linkLabel}
                size="sm"
                forVisitors={shown.audience === "public"}
              />
            ) : (
              <p className="text-sm text-muted-foreground italic">Start writing, and the announcement appears here.</p>
            )}
          </div>
          {shown.needsAck && (
            <div className="mt-5">
              <ConfirmationBadge confirmed={false} />
            </div>
          )}
        </div>
      </TabsContent>

      <TabsContent value="board">
        <div inert>
          <NoticeList
            label="Notice board preview"
            linked={false}
            now={now}
            notices={[
              {
                slug: "preview",
                title,
                summary,
                category: shown.category,
                audience: shown.audience,
                publishedAt: date,
                unread: true,
                needsConfirmation: shown.needsAck,
              },
            ]}
          />
        </div>
      </TabsContent>

      <TabsContent value="notification">
        <div inert>
          <NotificationPreview title={title} body={summaryOf(shown, 160)} category={shown.category} />
        </div>
      </TabsContent>
    </Tabs>
  );
}
