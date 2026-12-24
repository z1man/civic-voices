import "server-only";
import type { CalendarSource } from "@/lib/calendar/types";
import { calendarSource as classes } from "@/modules/classes/calendar-source";
import { calendarSource as events } from "@/modules/events/calendar-source";
import { calendarSource as meetings } from "@/modules/meetings/calendar-source";

/** Every module that puts something on the members' calendar. */
export const CALENDAR_SOURCES: readonly CalendarSource[] = [classes, meetings, events];
