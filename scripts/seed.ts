import { eq } from "drizzle-orm";
import { auth } from "../src/auth";
import { db, pool } from "../src/db";
import { slot, user } from "../src/db/schema";
import type { Role } from "../src/domain/rules";

const password = "Consultation-demo-2026";
const accounts: Array<[string, string, Role]> = [
  ["student@example.test", process.env.DEMO_STUDENT_NAME?.trim() || "Анна Орлова", "student"],
  ["student2@example.test", "Илья Волков", "student"],
  ["teacher@example.test", "Мария Соколова", "teacher"],
  ["teacher2@example.test", "Павел Беляев", "teacher"],
  ["coordinator@example.test", "Елена Миронова", "coordinator"],
];

try {
  if (process.env.DEMO_SEED !== "1") throw new Error("Установите DEMO_SEED=1 только для локальной демонстрационной базы.");
  for (const [email, name, role] of accounts) {
    const [existing] = await db.select().from(user).where(eq(user.email, email));
    const id = existing?.id ?? (await auth.api.signUpEmail({ body: { name, email, password } })).user.id;
    await db.update(user).set({ role, name }).where(eq(user.id, id));
    if (role !== "teacher") continue;
    const [published] = await db.select().from(slot).where(eq(slot.teacherId, id)).limit(1);
    if (published) continue;
    const now = new Date();
    now.setUTCDate(now.getUTCDate() + (email === "teacher@example.test" ? 1 : 2));
    now.setUTCHours(10, 0, 0, 0);
    await db.insert(slot).values({
      teacherId: id, startsAt: now, endsAt: new Date(+now + 30 * 60_000),
      place: email === "teacher@example.test" ? "Аудитория А-305" : "Аудитория Б-218",
      topic: email === "teacher@example.test" ? "Подготовка к защите проекта" : "Разбор практических задач",
    });
  }
  console.log("Демонстрационные учётные записи и интервалы готовы.");
} finally {
  await pool.end();
}
