import { z } from "zod";

/** The user role persisted in the application database. */
export type Role = "student" | "teacher" | "coordinator";

/** Verifies the actor's current role for a protected operation. */
export function hasRole(actor: Role, allowed: readonly Role[]): boolean {
  return allowed.includes(actor);
}

/** Parses a datetime-local value in the Moscow time zone. */
export function parseMoscow(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value + ":00+03:00");
  if (!Number.isFinite(date.getTime())) return null;
  const normalized = new Date(date.getTime() + 3 * 3600_000).toISOString().slice(0, 16);
  return normalized === value ? date : null;
}

export const slotInput = z.object({
  startsAt: z.string(),
  endsAt: z.string(),
  topic: z.string().trim().min(2).max(100),
  place: z.string().trim().min(2).max(100),
});

/** Checks whether a proposed interval is future-dated and of supported duration. */
export function validInterval(start: Date, end: Date, now: Date): boolean {
  const duration = (end.getTime() - start.getTime()) / 60_000;
  return start > now && duration >= 15 && duration <= 120;
}

/** Formats a date consistently for the consultation interface. */
export function formatMoscow(date: Date): string {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: "Europe/Moscow", dateStyle: "medium", timeStyle: "short",
  }).format(date);
}
