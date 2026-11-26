import type { Metadata } from "next";
import Link from "next/link";
import { viewer } from "./queries";
import { SignOut } from "./login/auth-form";
import s from "./site.module.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Консультации преподавателей",
  description: "Запись на консультации преподавателей",
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const person = await viewer();
  return <html lang="ru"><body>
    <a className={s.skip} href="#main">К содержанию</a>
    <header className={s.header}><div className={s.frame}>
      <Link href="/" className={s.brand}><span aria-hidden="true">✓</span>Консультации</Link>
      <nav aria-label="Основная навигация"><Link href="/">Расписание</Link>
        {person?.role === "student" && <Link href="/appointments">Мои записи</Link>}
        {person && person.role !== "student" && <Link href="/manage">Управление</Link>}
        <Link href="/help">Справка</Link>
      </nav>
      {person ? <div className={s.account}><span>{person.name}</span><SignOut /></div> : <Link className={s.button} href="/login">Войти</Link>}
    </div></header>
    <main className={s.main} id="main">{children}</main>
    <footer className={s.footer}><span>Консультации преподавателей</span><Link href="/help">Справка по работе с сайтом</Link></footer>
  </body></html>;
}
