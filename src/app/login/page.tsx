import { redirect } from "next/navigation";
import { viewer } from "../queries";
import { AuthForm } from "./auth-form";
import s from "../site.module.css";

export default async function Login() {
  if (await viewer()) redirect("/");
  return <section className={s.auth}><h1 className={s.title}>Личный кабинет</h1><div className={s.panel}><AuthForm /></div></section>;
}
