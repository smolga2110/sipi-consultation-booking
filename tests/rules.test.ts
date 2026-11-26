import { describe, expect, it } from "vitest";
import { formatMoscow, hasRole, parseMoscow, slotInput, validInterval } from "../src/domain/rules";

describe("Правила расписания", () => {
  const start = new Date("2030-02-10T09:00:00Z");
  const now = new Date("2030-02-10T08:00:00Z");
  it("N07 конвертирует московское время", () => {
    expect(parseMoscow("2030-02-10T12:00")?.toISOString()).toBe(start.toISOString());
    expect(formatMoscow(start)).toContain("12:00");
  });
  it("N09 отклоняет несуществующую дату и лишние символы", () => {
    expect(parseMoscow("2030-02-30T12:00")).toBeNull();
    expect(parseMoscow("2030-02-10T12:00<script>")).toBeNull();
  });
  it("F07 принимает граничную длительность 15 и 120 минут", () => {
    for (const minutes of [15, 120]) expect(validInterval(start, new Date(+start + minutes * 60000), now)).toBe(true);
  });
  it("F07 отклоняет прошлые, короткие и длинные интервалы", () => {
    for (const minutes of [-1, 14, 121]) expect(validInterval(start, new Date(+start + minutes * 60000), now)).toBe(false);
    expect(validInterval(start, new Date(+start + 900000), start)).toBe(false);
  });
  it("N01 разграничивает роли", () => {
    expect(hasRole("student", ["teacher", "coordinator"])).toBe(false);
    expect(hasRole("coordinator", ["teacher", "coordinator"])).toBe(true);
  });
  it("N09 проверяет поля темы и места", () => {
    expect(slotInput.safeParse({ startsAt: "", endsAt: "", topic: " ", place: "А-305" }).success).toBe(false);
  });
});
