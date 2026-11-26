import { and, asc, desc, eq, gt, isNull, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { booking, roleChange, slot, user } from "@/db/schema";
import { identity } from "./actions";

export const roles = { student: "Студент", teacher: "Преподаватель", coordinator: "Координатор" };

export async function viewer() {
  const session = await identity();
  if (!session) return null;
  const [account] = await db.select({ id: user.id, name: user.name, role: user.role }).from(user).where(eq(user.id, session.user.id));
  return account ?? null;
}

export async function requireViewer() {
  const person = await viewer();
  if (!person) redirect("/login");
  return person;
}

export async function schedule() {
  return db.select({ slot, teacher: user.name, bookingId: booking.id })
    .from(slot).innerJoin(user, eq(user.id, slot.teacherId))
    .leftJoin(booking, and(eq(booking.slotId, slot.id), isNull(booking.cancelledAt)))
    .where(and(eq(user.role, "teacher"), gt(slot.startsAt, new Date()), isNull(slot.cancelledAt)))
    .orderBy(asc(slot.startsAt));
}

export async function appointments(studentId: string) {
  return db.select({ slot, booking, teacher: user.name }).from(booking)
    .innerJoin(slot, eq(booking.slotId, slot.id)).innerJoin(user, eq(slot.teacherId, user.id))
    .where(eq(booking.studentId, studentId)).orderBy(desc(slot.startsAt));
}

export async function management(teacherId?: string) {
  return db.select().from(slot).where(teacherId ? eq(slot.teacherId, teacherId) : undefined).orderBy(desc(slot.startsAt));
}

export async function roster() {
  return db.select({ id: user.id, name: user.name, email: user.email, role: user.role })
    .from(user).where(ne(user.role, "coordinator")).orderBy(asc(user.name));
}

export async function activeAttendees(teacherId?: string) {
  return db.select({ slotId: booking.slotId, name: user.name }).from(booking)
    .innerJoin(user, eq(booking.studentId, user.id)).innerJoin(slot, eq(slot.id, booking.slotId))
    .where(and(isNull(booking.cancelledAt), teacherId ? eq(slot.teacherId, teacherId) : undefined));
}

export async function roleHistory() {
  return db.select({ name: user.name, role: roleChange.newRole, at: roleChange.createdAt })
    .from(roleChange).innerJoin(user, eq(roleChange.userId, user.id)).orderBy(desc(roleChange.createdAt)).limit(10);
}
