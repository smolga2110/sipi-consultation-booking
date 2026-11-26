import { redirect } from "next/navigation";
import { cancelBookingAction } from "../actions";
import { Flash, type PageParams } from "../components";
import { appointments, requireViewer } from "../queries";
import { formatMoscow } from "@/domain/rules";
import s from "../site.module.css";

export default async function Appointments({ searchParams }: PageParams) {
  const person = await requireViewer();
  if (person.role !== "student") redirect("/manage");
  const rows = await appointments(person.id);
  return <><h1 className={s.title}>Мои записи</h1><Flash params={await searchParams}/>
    <div className={s.cards}>
      {rows.length === 0 && <p className={s.panel}>У вас пока нет записей на консультации.</p>}
      {rows.map(({slot, booking, teacher}) => {
        const ended = slot.startsAt <= new Date();
        const state = booking.cancelledAt ? "Запись отменена" : slot.cancelledAt ? "Консультация отменена" : ended ? "Время записи прошло" : "Вы записаны";
        return <article className={s.card} key={booking.id}>
          <div><h3>{slot.topic}</h3><p>{teacher}</p><p className={s.meta}>{formatMoscow(slot.startsAt)} · {slot.place}</p>
          <span className={s.status} data-muted={booking.cancelledAt || slot.cancelledAt || ended ? "" : undefined}>{state}</span>
          {!booking.cancelledAt && slot.cancelReason && <p className={s.meta}>Причина отмены: {slot.cancelReason}</p>}</div>
          {!ended && !slot.cancelledAt && !booking.cancelledAt && <form action={cancelBookingAction}><input type="hidden" name="bookingId" value={booking.id}/><button className={s.secondary}>Отменить запись</button></form>}
        </article>;
      })}
    </div>
  </>;
}
