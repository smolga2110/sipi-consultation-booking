import s from "./site.module.css";

type Params = Record<string, string | string[] | undefined>;
export type PageParams = { searchParams: Promise<Params> };

export function Flash({ params }: { params: Params }) {
  const value = typeof params.error === "string" ? params.error : typeof params.ok === "string" ? params.ok : "";
  return value ? <p className={s.notice} role={params.error ? "alert" : "status"} data-error={params.error ? "" : undefined}>{value}</p> : null;
}
