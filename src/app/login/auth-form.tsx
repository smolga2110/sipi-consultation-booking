"use client";
import { createAuthClient } from "better-auth/react";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import s from "../site.module.css";

const client = createAuthClient();

export function SignOut() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return <><button type="button" className={s.secondary} disabled={pending} onClick={async () => {
    setPending(true);
    setError(false);
    try {
      const result = await client.signOut();
      if (result.error) setError(true);
      else { router.replace("/"); router.refresh(); }
    } catch { setError(true); }
    finally { setPending(false); }
  }}>Выйти</button>{error && <span role="alert">Не удалось выйти.</span>}</>;
}

export function AuthForm() {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    try {
      const result = register
        ? await client.signUp.email({ email, password, name: String(data.get("name")).trim() })
        : await client.signIn.email({ email, password });
      if (result.error) setError(register ? "Не удалось создать аккаунт. Проверьте введённые данные." : "Не удалось войти. Проверьте почту и пароль.");
      else { router.replace("/"); router.refresh(); }
    } catch {
      setError("Не удалось связаться с сервером. Повторите попытку.");
    } finally { setBusy(false); }
  }

  return <form className={s.form} onSubmit={submit}>
    {register && <label>Имя<input name="name" autoComplete="name" required minLength={2} maxLength={80}/></label>}
    <label>Электронная почта<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
    <label>Пароль<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} required minLength={8} maxLength={128}/></label>
    {error && <p role="alert" className={s.notice} data-error>{error}</p>}
    <button className={s.button} disabled={busy}>{register ? "Зарегистрироваться" : "Войти в кабинет"}</button>
    <button className={s.secondary} type="button" disabled={busy} onClick={() => { setRegister(!register); setError(""); }}>{register ? "У меня есть аккаунт" : "Создать аккаунт студента"}</button>
  </form>;
}
