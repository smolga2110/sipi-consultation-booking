"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/auth";
import { cancelBooking, cancelSlot, ConsultationError, publishSlot, reserveSlot, setTeacherRole } from "@/domain/consultations";
import { parseMoscow, slotInput } from "@/domain/rules";

export async function identity() {
  return auth.api.getSession({ headers: await headers() });
}

async function submit(path: string, success: string, operation: (id: string) => Promise<unknown>) {
  const session = await identity();
  if (!session) redirect("/login");
  let result = "?ok=" + encodeURIComponent(success);
  try {
    await operation(session.user.id);
  } catch (error) {
    if (!(error instanceof ConsultationError)) throw error;
    result = "?error=" + encodeURIComponent(error.message);
  }
  redirect(path + result);
}

function uuid(data: FormData, field: string) {
  const result = z.uuid().safeParse(data.get(field));
  if (!result.success) throw new ConsultationError("Некорректный идентификатор.");
  return result.data;
}

export async function bookAction(data: FormData) {
  await submit("/appointments", "Вы записаны на консультацию.", (id) => reserveSlot(id, uuid(data, "slotId")));
}

export async function cancelBookingAction(data: FormData) {
  await submit("/appointments", "Запись отменена.", (id) => cancelBooking(id, uuid(data, "bookingId")));
}

export async function publishAction(data: FormData) {
  await submit("/manage", "Интервал опубликован.", async (id) => {
    const input = slotInput.safeParse(Object.fromEntries(data));
    if (!input.success) throw new ConsultationError("Заполните дату, время, тему и место консультации.");
    const start = parseMoscow(input.data.startsAt);
    const end = parseMoscow(input.data.endsAt);
    if (!start || !end) throw new ConsultationError("Проверьте дату и время.");
    await publishSlot(id, { startsAt: start, endsAt: end, topic: input.data.topic, place: input.data.place });
  });
}

export async function cancelSlotAction(data: FormData) {
  await submit("/manage", "Консультация отменена.", async (id) => {
    const reason = z.string().trim().min(3).max(200).safeParse(data.get("reason"));
    if (!reason.success) throw new ConsultationError("Укажите причину отмены (от 3 до 200 символов).");
    await cancelSlot(id, uuid(data, "slotId"), reason.data);
  });
}

export async function roleAction(data: FormData) {
  await submit("/manage", "Роль обновлена.", async (id) => {
    const role = z.enum(["student", "teacher"]).safeParse(data.get("newRole"));
    const target = z.string().min(1).max(128).safeParse(data.get("userId"));
    if (!role.success || !target.success) throw new ConsultationError("Выберите пользователя и роль.");
    await setTeacherRole(id, target.data, role.data);
  });
}
