import type { Metadata } from "next";
import { EmptyState } from "@/components/shared/empty-state";
import { Section } from "@/components/shared/section";
import { AddRole, RoleCard, RoleStarters } from "@/modules/events/components/staff/helper-roles";
import { EVENT_LIMITS } from "@/modules/events/constants";
import { organizerPage } from "@/modules/events/staff-page";
import { getHelperBoard } from "@/modules/events/staff-queries";

export async function generateMetadata({ params }: PageProps<"/admin/events/[eventId]/helpers">): Promise<Metadata> {
  const { event } = await organizerPage((await params).eventId);
  return { title: `Helpers: ${event.title}` };
}

/** Jobs members can take on, and who took them. */
export default async function HelpersPage({ params }: PageProps<"/admin/events/[eventId]/helpers">) {
  const { viewer, event, helpers } = await organizerPage((await params).eventId);
  const { roles, people } = await getHelperBoard(viewer, event.id);
  const canEdit = event.status !== "cancelled";
  const canAssign = event.status === "published";

  return (
    <Section
      id="roles"
      title="Helper roles"
      description={
        roles.length === 0
          ? undefined
          : event.status === "draft"
            ? "Members can pick these once the event is published. They need a spot at the event first."
            : `${helpers.taken} of ${helpers.slots} filled. Members with a spot pick a role on the event page and see how many people are needed, never who helps.`
      }
      actions={canEdit && roles.length > 0 && roles.length < EVENT_LIMITS.roles ? <AddRole eventId={event.id} /> : undefined}
    >
      {roles.length > 0 ? (
        <ul className="grid items-start gap-4 lg:grid-cols-2">
          {roles.map((role) => (
            <RoleCard key={role.id} eventId={event.id} role={role} people={people} canEdit={canEdit} canAssign={canAssign} />
          ))}
        </ul>
      ) : canEdit ? (
        <EmptyState
          emoji="handshake"
          tone="grape"
          level={3}
          title="Do you need a hand?"
          description="Add the jobs you need people for. Members pick one when they sign up, so everyone knows who does what."
          action={<AddRole eventId={event.id} />}
        >
          <RoleStarters eventId={event.id} />
        </EmptyState>
      ) : (
        <p className="text-sm text-muted-foreground">This event didn&apos;t have helper roles.</p>
      )}
    </Section>
  );
}
