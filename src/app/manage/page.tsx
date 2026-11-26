import { redirect } from "next/navigation";
import { cancelSlotAction, publishAction, roleAction } from "../actions";
import { Flash, type PageParams } from "../components";
import { activeAttendees, management, requireViewer, roleHistory, roles, roster } from "../queries";
import { formatMoscow } from "@/domain/rules";
import s from "../site.module.css";

export default async function Manage({ searchParams }: PageParams) {
  const person = await requireViewer();
  if (person.role === "student") redirect("/appointments");
  const coordinator = person.role === "coordinator";
  const teacherId = coordinator ? undefined : person.id;
  const [rows, attendees, accounts, history] = await Promise.all([
    management(teacherId), activeAttendees(teacherId), coordinator ? roster() : [], coordinator ? roleHistory() : [],
  ]);
  const names = new Map(accounts.map((row) => [row.id, row.name]));
  const bySlot = new Map(attendees.map((row) => [row.slotId, row.name]));
  return <><h1 className={s.title}>{coordinator ? "Управление кафедры" : "Мои консультации"}</h1>
    <Flash params={await searchParams}/>
    {!coordinator && <section className={s.section}><h2>Открыть интервал</h2>
      <div className={s.panel}><p>Время московское. Длительность от 15 до 120 минут.</p><form className={s.form} action={publishAction}>
        <div className={s.two}><label>Начало<input type="datetime-local" name="startsAt" required/></label>
        <label>Окончание<input type="datetime-local" name="endsAt" required/></label></div>
        <div className={s.two}><label>Тема<input name="topic" required minLength={2} maxLength={100}/></label>
        <label>Место<input name="place" required minLength={2} maxLength={100}/></label></div>
        <div><button className={s.button}>Опубликовать</button></div>
      </form></div>
    </section>}
    <section className={s.section}><h2>{coordinator ? "Расписание кафедры" : "Опубликованные интервалы"}</h2>
      <div className={s.cards}>{rows.length === 0 && <p className={s.panel}>Интервалов пока нет.</p>}
        {rows.map(row => <article className={s.panel} key={row.id}>
          <h3>{row.topic}</h3><p className={s.meta}>{formatMoscow(row.startsAt)} · {row.place}{coordinator && names.has(row.teacherId) ? " · " + names.get(row.teacherId) : ""}</p>
          <p>{row.cancelReason ? "Отменено: " + row.cancelReason : bySlot.has(row.id) ? "Записан: " + bySlot.get(row.id) : "Записей нет"}</p>
          {!row.cancelledAt && row.startsAt > new Date() && <form className={s.inline} action={cancelSlotAction}>
            <input type="hidden" name="slotId" value={row.id}/>
            <label>Причина отмены<input name="reason" required minLength={3} maxLength={200}/></label>
            <button className={s.secondary}>Отменить консультацию</button>
          </form>}
        </article>)}
      </div>
    </section>
    {coordinator && <>
      <section className={s.section}><h2>Доступ преподавателей</h2><div className={s.cards}>
        {accounts.map((row) => <article className={s.card} key={row.id}>
          <div><h3>{row.name}</h3><p className={s.meta}>{row.email} · {roles[row.role]}</p></div>
          <form action={roleAction}>
            <input type="hidden" name="userId" value={row.id}/>
            <input type="hidden" name="newRole" value={row.role === "teacher" ? "student" : "teacher"}/>
            <button className={s.secondary}>{row.role === "teacher" ? "Отозвать доступ" : "Выдать доступ"}</button>
          </form>
        </article>)}
        {accounts.length === 0 && <p className={s.panel}>Доступных учётных записей пока нет.</p>}
      </div></section>
      <section className={s.section}><h2>Последние изменения ролей</h2><div className={s.panel}>
        {history.length ? <ul>{history.map((row, index) => <li key={index}>{row.name} · {roles[row.role]} · {formatMoscow(row.at)}</li>)}</ul> : <p>Изменений пока нет.</p>}
      </div></section>
    </>}
  </>;
}
