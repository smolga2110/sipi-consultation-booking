import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { booking, roleChange, slot, user } from "../src/db/schema";

const url = process.env.TEST_DATABASE_URL;
const fixture = ["student", "student", "teacher", "teacher", "coordinator"] as const;
const ids = fixture.map(() => randomUUID());
const [student, rival, teacher, otherTeacher, coordinator] = ids;

if (url) {
  process.env.DATABASE_URL = url;
  const { db, pool } = await import("../src/db");
  const { cancelBooking, cancelSlot, publishSlot, reserveSlot, setTeacherRole } = await import("../src/domain/consultations");
  const start = new Date(Date.now() + 86_400_000);
  const input = { startsAt: start, endsAt: new Date(+start + 1_800_000), place: "А-305", topic: "Проверка" };

  beforeAll(async () => {
    await db.insert(user).values(fixture.map((role, i) => ({ id: ids[i], name: role, email: ids[i] + "@example.test", role })));
  });

  afterAll(async () => {
    const slots = db.select({ id: slot.id }).from(slot).where(inArray(slot.teacherId, ids));
    await db.delete(booking).where(inArray(booking.slotId, slots));
    await db.delete(slot).where(inArray(slot.teacherId, ids));
    await db.delete(roleChange).where(inArray(roleChange.coordinatorId, ids));
    await db.delete(user).where(inArray(user.id, ids));
    await pool.end();
  });

  it("F07, N01 проверяет роль и отсутствие пересечения", async () => {
    await expect(publishSlot(student, input)).rejects.toThrow("Недостаточно прав");
    await publishSlot(teacher, input);
    await expect(publishSlot(teacher, input)).rejects.toThrow("пересекается");
  });

  it("F04, F05, N04 два студента, одна запись и повторное бронирование после отмены", async () => {
    const second = { ...input, startsAt: new Date(+start + 3600000), endsAt: new Date(+start + 5400000) };
    const interval = await publishSlot(teacher, second);
    const results = await Promise.allSettled([reserveSlot(student, interval.id), reserveSlot(rival, interval.id)]);
    const [success] = results.filter((result) => result.status === "fulfilled");
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((result) => result.status === "rejected")).toHaveLength(1);
    const mine = success.value;
    const loser = mine.studentId === student ? rival : student;
    await expect(cancelBooking(loser, mine.id)).rejects.toThrow("не найдена");
    await cancelBooking(mine.studentId, mine.id);
    await reserveSlot(loser, interval.id);
    expect(await db.select().from(booking).where(and(eq(booking.slotId, interval.id), isNull(booking.cancelledAt)))).toHaveLength(1);
  });

  it("N04 ограничивает даже независимые вставки в PostgreSQL", async () => {
    const third = { ...input, startsAt: new Date(+start + 7200000), endsAt: new Date(+start + 9000000) };
    const interval = await publishSlot(teacher, third);
    const results = await Promise.allSettled([student, rival].map((studentId) =>
      db.insert(booking).values({ studentId, slotId: interval.id }).returning(),
    ));
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
  });

  it("F09, F11, N01 координатор отменяет чужую консультацию, преподаватель не может", async () => {
    const interval = await publishSlot(otherTeacher, input);
    await reserveSlot(student, interval.id);
    await expect(cancelSlot(teacher, interval.id, "Проверка")).rejects.toThrow("только свою");
    await cancelSlot(coordinator, interval.id, "Изменение расписания");
    const [cancelled] = await db.select().from(slot).where(eq(slot.id, interval.id));
    expect(cancelled.cancelReason).toBe("Изменение расписания");
    await expect(reserveSlot(rival, interval.id)).rejects.toThrow("недоступна");
  });

  it("F10, N02 фиксирует выдачу и отзыв роли с немедленной проверкой прав", async () => {
    await expect(setTeacherRole(student, rival, "teacher")).rejects.toThrow("Недостаточно прав");
    await setTeacherRole(coordinator, rival, "teacher");
    const interval = await publishSlot(rival, input);
    await setTeacherRole(coordinator, rival, "student");
    await expect(publishSlot(rival, input)).rejects.toThrow("Недостаточно прав");
    await expect(reserveSlot(student, interval.id)).rejects.toThrow("Преподаватель недоступен");
    const audit = await db.select().from(roleChange).where(eq(roleChange.userId, rival));
    expect(audit.map((record) => record.newRole)).toEqual(["teacher", "student"]);
  });

  it("SQL N05, N06 проверяет внешние ключи и порядок даты в самой БД", async () => {
    await expect(db.insert(booking).values({ studentId: student, slotId: randomUUID() }))
      .rejects.toMatchObject({ cause: { code: "23503" } });
    await expect(db.insert(slot).values({ ...input, teacherId: teacher, endsAt: input.startsAt }))
      .rejects.toMatchObject({ cause: { code: "23514" } });
  });
} else {
  it.skip("Интеграционные проверки PostgreSQL требуют TEST_DATABASE_URL", () => {});
}
