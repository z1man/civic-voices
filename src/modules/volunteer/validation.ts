import { z } from "zod";
import { LOG_STATUSES, OPPORTUNITY_CATEGORIES, OTHER_ORGANIZATION, REVIEW_DECISIONS, VOLUNTEER_LIMITS as L } from "./constants";
import { isOpportunityId, isQuarterHour, isSafeWebUrl, isValidDay, normalizeOrganization } from "./service";

const flag = z.preprocess((value) => value === true || value === "on" || value === "true" || value === "1", z.boolean());

export const logIdSchema = z.uuid({ error: "That entry could not be found." });
export const opportunityIdSchema = z.string().trim().refine(isOpportunityId, { error: "That opportunity could not be found." });

export const hoursSchema = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.coerce
    .number({ error: "Enter how many hours you served." })
    .min(L.minHours, { error: "Log at least a quarter hour (0.25)." })
    .max(L.maxHours, { error: `One entry can be up to ${L.maxHours} hours. Split longer service into separate days.` })
    .refine(isQuarterHour, { error: "Use quarter hours, like 1, 1.25, 1.5 or 1.75." }),
);

/**
 * A member's log entry. `opportunityId` is a listing id, "other" (typed organization) or empty.
 * Date rules that depend on "today" are checked by the service.
 */
export const logInputSchema = z
  .object({
    opportunityId: z.string().trim().max(80).optional(),
    organization: z.string().trim().max(L.organization, { error: `Keep the organization name within ${L.organization} characters.` }).default(""),
    activity: z.string().trim()
      .min(L.activityMin, { error: "Describe what you did in a few words." })
      .max(L.activity, { error: `Keep it within ${L.activity} characters.` }),
    servedOn: z.string().trim().refine(isValidDay, { error: "Choose the date you served." }),
    hours: hoursSchema,
    reflection: z.string().trim().max(L.reflection, { error: `Keep your reflection within ${L.reflection.toLocaleString("en-US")} characters.` }).default(""),
  })
  .superRefine((data, ctx) => {
    const listing = data.opportunityId && data.opportunityId !== OTHER_ORGANIZATION ? data.opportunityId : null;
    if (listing && !isOpportunityId(listing)) {
      ctx.addIssue({ code: "custom", path: ["opportunityId"], message: "Choose an opportunity from the list." });
    } else if (!listing && normalizeOrganization(data.organization).length < 2) {
      if (data.opportunityId === "") ctx.addIssue({ code: "custom", path: ["opportunityId"], message: "Choose where you served, or pick “Somewhere else”." });
      else ctx.addIssue({ code: "custom", path: ["organization"], message: "Name the organization you helped." });
    }
  })
  .transform(({ opportunityId, organization, ...rest }) => {
    const listing = opportunityId && opportunityId !== OTHER_ORGANIZATION ? opportunityId : null;
    return { ...rest, opportunityId: listing, organization: listing ? "" : normalizeOrganization(organization) };
  });
export type LogInput = z.input<typeof logInputSchema>;
export type ParsedLogInput = z.output<typeof logInputSchema>;

export const reviewInputSchema = z
  .object({
    id: logIdSchema,
    decision: z.enum(REVIEW_DECISIONS, { error: "Choose approve or not approve." }),
    note: z.string().trim().max(L.reviewNote, { error: `Keep the note within ${L.reviewNote} characters.` }).default(""),
    /** The entry's `updatedAt` (ISO) the advisor saw; a changed entry must be re-read first. */
    version: z.iso.datetime({ error: "Reload the page and try again." }).optional(),
  })
  .refine((data) => data.decision === "approve" || data.note.length >= L.reviewNoteMin, {
    path: ["note"],
    error: "Add a short note so the member knows what to change.",
  });
export type ReviewInput = z.input<typeof reviewInputSchema>;

const optionalAge = z.preprocess(
  (value) => (value === "" || value === undefined || value === null ? null : value),
  z.coerce.number({ error: "Enter an age as a whole number." }).int({ error: "Enter an age as a whole number." })
    .min(0, { error: "Ages can't be negative." }).max(99, { error: "Enter an age under 100." }).nullable(),
);

const listingFields = {
  org: z.string().trim().min(2, { error: "Name the organization." }).max(L.listingOrg, { error: `Keep it within ${L.listingOrg} characters.` }),
  title: z.string().trim().min(3, { error: "Give the role or program a short title." }).max(L.listingTitle, { error: `Keep it within ${L.listingTitle} characters.` }),
  description: z.string().trim()
    .min(20, { error: "Describe it in a sentence or two (at least 20 characters)." })
    .max(L.listingDescription, { error: `Keep it within ${L.listingDescription} characters.` }),
  category: z.enum(OPPORTUNITY_CATEGORIES, { error: "Choose a category." }),
  ageRequirement: z.string().trim()
    .min(2, { error: "Copy the age requirement from the organization's page, or write “Check with organization”." })
    .max(L.listingAge, { error: `Keep it within ${L.listingAge} characters.` }),
  minAge: optionalAge,
  maxAge: optionalAge,
  withAdultUnder: optionalAge,
  location: z.string().trim().min(2, { error: "Add where it happens." }).max(L.listingLocation, { error: `Keep it within ${L.listingLocation} characters.` }),
  url: z.string().trim()
    .max(L.listingUrl, { error: `Keep the link within ${L.listingUrl} characters.` })
    .refine(isSafeWebUrl, { error: "Paste the full link to the organization's official page (https://…)." }),
  verifiedAt: z.string().trim().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { error: "Choose the month you checked the page." }),
  notes: z.string().trim().max(L.listingNotes, { error: `Keep the notes within ${L.listingNotes.toLocaleString("en-US")} characters.` }).default(""),
};

function agesInOrder(data: { minAge: number | null; maxAge: number | null }) {
  return data.minAge === null || data.maxAge === null || data.minAge <= data.maxAge;
}

/** A listing in content/volunteer/opportunities.json. */
export const opportunityContentSchema = z
  .object({ id: z.string().refine(isOpportunityId, { error: "Listing ids are kebab-case slugs." }), ...listingFields })
  .refine(agesInOrder, { path: ["maxAge"], error: "The oldest age must be at least the youngest age." });
export type OpportunityContent = z.output<typeof opportunityContentSchema>;

/** Staff add/edit form. `id` is set when editing. Not every organization posts an age, so that one can stay empty. */
export const opportunityInputSchema = z
  .object({
    id: opportunityIdSchema.optional(),
    ...listingFields,
    ageRequirement: z.string().trim().max(L.listingAge, { error: `Keep it within ${L.listingAge} characters.` }).default(""),
  })
  .refine(agesInOrder, { path: ["maxAge"], error: "The oldest age must be at least the youngest age." });
export type OpportunityInput = z.input<typeof opportunityInputSchema>;

export const setActiveSchema = z.object({ id: opportunityIdSchema, active: flag });

export const logStatusSchema = z.enum(LOG_STATUSES);
