import Link from "next/link";
import { bookAction } from "./actions";
import { type PageParams } from "./components";
import { schedule, viewer } from "./queries";
import { formatMoscow } from "@/domain/rules";
import s from "./site.module.css";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: PageParams) {
  const [params, rows, person] = await Promise.all([searchParams, schedule(), viewer()]);
  const teacher = typeof params.teacher === "string" ? params.teacher : "";
  const names = Array.from(new Map(rows.map((row) => [row.slot.teacherId, row.teacher])));
  const results = teacher ? rows.filter(({ slot }) => slot.teacherId === teacher) : rows;
  return <>
    <section className={s.hero}>
      <div><h1>Запись на консультации<br/>преподавателей</h1>
      <p>Выберите преподавателя и время. Управляйте своими записями в личном кабинете.</p></div>
      <div className={s.calendar} aria-hidden="true"><strong>Расписание</strong><div>{Array.from({length:21}, (_, i) => <i key={i} />)}</div></div>
    </section>
    <section className={s.section} aria-labelledby="schedule">
      <h2 id="schedule">Ближайшие консультации</h2>
      <form className={s.inline}>
        <label>Преподаватель<select name="teacher" defaultValue={teacher}><option value="">Все преподаватели</option>{names.map(([id,name]) => <option value={id} key={id}>{name}</option>)}</select></label>
        <button className={s.secondary}>Показать</button><span className={s.meta}>Время московское</span>
      </form>
      <div className={s.cards}>
        {results.length === 0 && <p className={s.panel}>Предстоящих консультаций пока нет.</p>}
        {results.map(({ slot, teacher, bookingId }) => <article className={s.card} key={slot.id}>
          <div><h3>{slot.topic}</h3><p>{teacher}</p><p className={s.meta}>{formatMoscow(slot.startsAt)} · {slot.place}</p>
          <span className={s.status} data-muted={bookingId ? "" : undefined}>{bookingId ? "Занято" : "Есть место"}</span></div>
          {!bookingId && (person?.role === "student" ? <form action={bookAction}>
            <input type="hidden" name="slotId" value={slot.id}/><button className={s.button}>Записаться</button>
          </form> : !person && <Link href="/login" className={s.button}>Войти для записи</Link>)}
        </article>)}
      </div>
    </section>
  </>;
}
