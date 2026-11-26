import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { db } from "../db";
import { booking, roleChange, slot, user } from "../db/schema";
import { hasRole, validInterval, type Role } from "./rules";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** A business rule violation safe to show in the interface. */
export class ConsultationError extends Error {}

async function requireRole(tx: Tx, actorId: string, allowed: Role[]) {
  const [actor] = await tx.select({ role: user.role }).from(user).where(eq(user.id, actorId)).for("update");
  if (!actor || !hasRole(actor.role, allowed)) throw new ConsultationError("Недостаточно прав.");
  return actor.role;
}

/** Publishes an interval after checking ownership and schedule overlap. */
export async function publishSlot(actorId: string, input: Pick<typeof slot.$inferInsert, "startsAt" | "endsAt" | "place" | "topic">) {
  return db.transaction(async (tx) => {
    await requireRole(tx, actorId, ["teacher"]);
    if (!validInterval(input.startsAt, input.endsAt, new Date())) {
      throw new ConsultationError("Укажите будущий интервал длительностью от 15 до 120 минут.");
    }
    const [overlap] = await tx.select({ id: slot.id }).from(slot).where(and(
      eq(slot.teacherId, actorId), isNull(slot.cancelledAt),
      lt(slot.startsAt, input.endsAt), gt(slot.endsAt, input.startsAt),
    )).limit(1);
    if (overlap) throw new ConsultationError("Интервал пересекается с другой консультацией.");
    const [created] = await tx.insert(slot).values({ ...input, teacherId: actorId }).returning();
    return created;
  });
}

/** Reserves an open interval and serializes competing requests for that interval. */
export async function reserveSlot(actorId: string, slotId: string) {
  return db.transaction(async (tx) => {
    await requireRole(tx, actorId, ["student"]);
    const [interval] = await tx.select().from(slot).where(eq(slot.id, slotId)).for("update");
    if (!interval || interval.cancelledAt || interval.startsAt <= new Date()) {
      throw new ConsultationError("Консультация недоступна для записи.");
    }
    const [teacher] = await tx.select({ role: user.role }).from(user).where(eq(user.id, interval.teacherId));
    if (teacher?.role !== "teacher") throw new ConsultationError("Преподаватель недоступен для записи.");
    const [created] = await tx.insert(booking).values({ slotId, studentId: actorId }).onConflictDoNothing().returning();
    if (!created) throw new ConsultationError("Это время уже занято. Выберите другой интервал.");
    return created;
  });
}

/** Cancels a student's own active booking and makes the future interval available again. */
export async function cancelBooking(actorId: string, id: string) {
  await db.transaction(async (tx) => {
    await requireRole(tx, actorId, ["student"]);
    const [mine] = await tx.select().from(booking).where(and(eq(booking.id, id), eq(booking.studentId, actorId)));
    if (!mine) throw new ConsultationError("Запись не найдена.");
    const [interval] = await tx.select().from(slot).where(eq(slot.id, mine.slotId)).for("update");
    const now = new Date();
    if (!interval || interval.cancelledAt || interval.startsAt <= now) throw new ConsultationError("Запись уже недоступна для отмены.");
    const [updated] = await tx.update(booking).set({ cancelledAt: now })
      .where(and(eq(booking.id, id), isNull(booking.cancelledAt))).returning();
    if (!updated) throw new ConsultationError("Запись уже отменена.");
  });
}

/** Cancels a future consultation. An active booking retains the consultation cancellation reason. */
export async function cancelSlot(actorId: string, id: string, reason: string) {
  await db.transaction(async (tx) => {
    const actorRole = await requireRole(tx, actorId, ["teacher", "coordinator"]);
    const [interval] = await tx.select().from(slot).where(eq(slot.id, id)).for("update");
    const now = new Date();
    if (!interval || interval.cancelledAt || interval.startsAt <= now) throw new ConsultationError("Консультация уже недоступна для отмены.");
    if (actorRole === "teacher" && interval.teacherId !== actorId) throw new ConsultationError("Можно отменить только свою консультацию.");
    await tx.update(slot).set({ cancelledAt: now, cancelledBy: actorId, cancelReason: reason }).where(eq(slot.id, id));
  });
}

/** Grants or revokes the teacher role and records the coordinator's decision. */
export async function setTeacherRole(actorId: string, targetId: string, newRole: "student" | "teacher") {
  await db.transaction(async (tx) => {
    await requireRole(tx, actorId, ["coordinator"]);
    if (actorId === targetId) throw new ConsultationError("Нельзя изменить собственную роль.");
    const [target] = await tx.select().from(user).where(eq(user.id, targetId)).for("update");
    if (!target || target.role === "coordinator") throw new ConsultationError("Эта учётная запись недоступна для изменения.");
    if (target.role === newRole) return;
    await tx.update(user).set({ role: newRole, updatedAt: new Date() }).where(eq(user.id, targetId));
    await tx.insert(roleChange).values({ coordinatorId: actorId, userId: targetId, newRole });
  });
}
