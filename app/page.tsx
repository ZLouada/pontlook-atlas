"use client";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronDown,
  Download,
  Globe2,
  Map as MapIcon,
  Plus,
  Search,
  Users,
  X,
  BriefcaseBusiness,
  Trash2,
  Clock3,
  CircleHelp,
  BookOpen,
} from "lucide-react";
import {
  countries,
  topics,
  industries,
  match,
  valid,
  type Entry,
} from "@/lib/atlas";
import { notices, type Notice } from "@/lib/data";
import Geo from "./Geo";
import Desk from "./Desk";
type Modal = "request" | "sources" | "detail" | "remove" | "";
const endpoint = "/api/requests",
  initMonth = () => {
    const d = new Date();
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
      .toISOString()
      .slice(0, 7);
  };
const headers = { "Content-Type": "application/json", "X-Atlas-Write": "1" };
const blank = (): Entry => ({
  id: "",
  created: 0,
  country: "AE",
  team: "",
  city: "Dubai",
  topic: "lead",
  language: "en",
  format: "onsite",
  month: initMonth(),
  seats: 4,
});
function Flag({ code }: { code: string }) {
  return (
    <span aria-hidden className={"flag " + code}>
      {code === "SA"
        ? "🇸🇦"
        : code === "OM"
          ? "🇴🇲"
          : code === "AE"
            ? "🇦🇪"
            : code === "KW"
              ? "🇰🇼"
              : code === "QA"
                ? "🇶🇦"
                : "🇧🇭"}
    </span>
  );
}
export default function Atlas() {
  const [ar, lang] = useState(false),
    [country, choose] = useState(""),
    [industry, filter] = useState(""),
    [term, search] = useState(""),
    [day, setDay] = useState(29);
  const [modal, show] = useState<Modal>(""),
    [selected, select] = useState<Notice>(notices[0]),
    [hover, setHover] = useState(""),
    [saved, save] = useState<number[]>([]),
    [savedOnly, book] = useState(false),
    [demand, setDemand] = useState(false);
  const [list, setList] = useState<Entry[]>([]),
    [draft, edit] = useState(blank),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [fetchState, setFetch] = useState("loading"),
    [toast, notify] = useState("");
  const dialog = useRef<HTMLDialogElement>(null),
    box = useRef<HTMLDivElement>(null);
  const i = Number(ar),
    t = (a: string, b: string) => (ar ? b : a);
  const fmt = (s: string, year = false) =>
    new Date(s + "T12:00Z").toLocaleDateString(t("en-GB", "ar-EG"), {
      month: "short",
      day: "numeric",
      year: year ? "numeric" : undefined,
      timeZone: "UTC",
    });
  const monthName = (s: string) =>
    new Date(s + "-01T12:00Z").toLocaleDateString(t("en-GB", "ar-EG"), {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  async function load() {
    setFetch("loading");
    try {
      const r = await fetch(endpoint, { cache: "no-store" });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (!Array.isArray(data)) throw Error();
      setList(data);
      setFetch("ok");
    } catch {
      setFetch("error");
    }
  }
  useEffect(() => {
    load();
    try {
      const ids = JSON.parse(localStorage.getItem("atlas-saved") || "[]");
      if (Array.isArray(ids)) save(ids);
      lang(localStorage.getItem("atlas-lang") === "ar");
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = ar ? "ar" : "en";
  }, [ar]);
  useEffect(() => {
    if (!toast) return;
    let id = setTimeout(() => notify(""), 3300);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => {
    if (modal) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
    setError("");
  }, [modal]);
  useEffect(() => {
    box.current?.scrollTo(0, 0);
    setHover("");
  }, [country, industry, term, savedOnly, demand]);
  const wr = (id: number) => {
    const next = saved.includes(id)
      ? saved.filter((k) => k !== id)
      : [...saved, id];
    save(next);
    try {
      localStorage.setItem("atlas-saved", JSON.stringify(next));
    } catch {
      notify(t("Saved for this visit only", "الحفظ مؤقت لهذه الزيارة"));
    }
  };
  const reset = () => {
    choose("");
    filter("");
    search("");
    setDay(29);
    book(false);
  };
  const view = (v: boolean, only = false) => {
    reset();
    setDemand(v);
    book(only);
  };
  const options = notices.filter(
    (n) =>
      (!savedOnly || saved.includes(n.id)) &&
      (!industry || industry === n.sector) &&
      +n.date.slice(-2) <= day &&
      [
        ...n.buyer,
        ...n.title,
        ...countries[n.country].name,
        ...topics[n.topic],
        ...industries[n.sector],
      ]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const rows = options.filter((n) => !country || n.country === country);
  const counts: Record<string, number> = {};
  if (demand) {
    for (const x of list)
      if (x.month >= new Date().toISOString().slice(0, 7))
        counts[x.country] = (counts[x.country] || 0) + x.seats;
  } else
    for (const n of options) counts[n.country] = (counts[n.country] || 0) + 1;
  const groups = match(list).filter(
    (g) => !country || g.items.some((a) => a.country === country),
  );
  function openForm(row?: Entry) {
    const next = blank();
    if (country) {
      next.country = country;
      next.city = countries[country].cities[0];
    }
    edit(row ? { ...row, team: "", id: "", created: 0, seats: 4 } : next);
    show("request");
  }
  async function submit(del = false) {
    if (busy) return;
    if (!del && !valid(draft)) {
      setError(
        t(
          "Check the team name, location, month and number of seats.",
          "تحقق من اسم الفريق والموقع والشهر وعدد المقاعد.",
        ),
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await fetch(endpoint, {
        method: del ? "DELETE" : "POST",
        headers,
        body: JSON.stringify(del ? { id: draft.id } : draft),
      });
      if (!r.ok) throw Error();
      const row = (await r.json()) as Entry;
      if (!del && !row.id) throw Error();
      setList((old) =>
        del ? old.filter((x) => x.id !== draft.id) : [row, ...old],
      );
      show("");
      switchMap.current?.(true);
      notify(
        del
          ? t("Request removed", "تم حذف الطلب")
          : t(
              "Request saved. Cohorts updated.",
              "تم حفظ الطلب وتحديث المجموعات.",
            ),
      );
      await load();
      if (window.innerWidth < 861)
        document
          .getElementById("panel")
          ?.scrollIntoView({ behavior: "smooth" });
    } catch {
      setError(
        t(
          "Could not save the change. Refresh and check before retrying.",
          "تعذر الحفظ. حدّث الصفحة وتحقق قبل إعادة المحاولة.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function exportRows() {
    const data = demand
      ? [
          [
            "team",
            "country",
            "city",
            "month",
            "language",
            "delivery",
            "topic",
            "seats",
            "group_status",
          ],
          ...groups.flatMap((g) =>
            g.items.map((x) => [
              x.team,
              x.country,
              x.city,
              x.month,
              x.language,
              x.format,
              topics[x.topic][i],
              x.seats,
              g.expired ? "Past" : g.ready ? "Review" : "Forming",
            ]),
          ),
        ]
      : [
          [
            "country",
            "buyer",
            "opportunity",
            "industry",
            "published",
            "deadline",
            "sources",
          ],
          ...rows.map((n) => [
            n.country,
            n.buyer[i],
            n.title[i],
            industries[n.sector][i],
            n.date,
            n.deadline,
            n.sources.map((s) => s.url).join(" "),
          ]),
        ];
    const csv = data
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              (/^\s*[-+=@]/.test(String(v)) ? "'" : "") +
              String(v).replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "Atlas-" + (demand ? "cohorts" : "opportunities") + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  const title = demand
    ? t("Shared cohorts", "مجموعات التدريب")
    : savedOnly
      ? t("Saved opportunities", "الفرص المحفوظة")
      : t("Training opportunities", "فرص التدريب");
  const convert = useRef<((n: Notice) => void) | null>(null);
  const switchMap = useRef<((v: boolean) => void) | null>(null);
  const saveBtn = (n: Notice) => (
    <button
      className={"save " + (saved.includes(n.id) ? "active" : "")}
      aria-label={
        saved.includes(n.id)
          ? t("Unsave", "إلغاء الحفظ")
          : t("Save opportunity", "حفظ الفرصة")
      }
      aria-pressed={saved.includes(n.id)}
      onClick={() => wr(n.id)}
    >
      <Bookmark fill={saved.includes(n.id) ? "currentColor" : "none"} />
    </button>
  );
  const loc = (
    <div className="select">
      <Globe2 />
      <select
        aria-label={t("Country", "البلد")}
        value={country}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">{t("All countries", "جميع الدول")}</option>
        {Object.entries(countries).map(([id, c]) => (
          <option key={id} value={id}>
            {c.name[i]}
          </option>
        ))}
      </select>
      <ChevronDown />
    </div>
  );
  const countryName = (id: string) =>
    id === "SA" ? t("Saudi Arabia", "السعودية") : countries[id].name[i];
  const field = (
    k: keyof Entry,
    label: string,
    opts: Record<string, string>,
  ) => (
    <label>
      {label}
      <div className="select">
        <select
          aria-label={label}
          value={draft[k]}
          onChange={(e) => {
            const v = e.target.value;
            edit({
              ...draft,
              [k]: v,
              ...(k === "country"
                ? {
                    city:
                      draft.format === "remote" ? "" : countries[v].cities[0],
                  }
                : k === "format"
                  ? {
                      city:
                        v === "remote"
                          ? ""
                          : countries[draft.country].cities[0],
                    }
                  : {}),
            });
          }}
        >
          {Object.entries(opts).map(([v, l]) => (
            <option value={v} key={v}>
              {l}
            </option>
          ))}
        </select>
        <ChevronDown />
      </div>
    </label>
  );
  return (
    <main dir={ar ? "rtl" : "ltr"}>
      <Desk
        ar={ar}
        change={() => {
          lang(!ar);
          try {
            localStorage.setItem("atlas-lang", ar ? "en" : "ar");
          } catch {}
        }}
        mapView={view}
        openRequest={() => openForm()}
        notice={(n) => {
          select(n);
          show("detail");
        }}
        convert={convert}
        switchMap={switchMap}
        saved={saved.length}
      >
        <section className="workspace">
          <Geo
            {...{ ar, country, counts, choose, demand, day, setDay }}
            setDemand={(v) => switchMap.current?.(v)}
            info={() => show("sources")}
            highlight={hover}
          />
          <div className="panel" id="panel">
            <div className="head">
              <div className="line">
                <h1>{title}</h1>
                <button
                  title={t("Export CSV", "تصدير CSV")}
                  className="export"
                  onClick={exportRows}
                  disabled={!(demand ? groups.length : rows.length)}
                >
                  <Download />
                </button>
              </div>
              <div className="sub">
                {demand ? (
                  t(
                    "Private workspace · requests only",
                    "مساحة خاصة · طلبات داخلية",
                  )
                ) : (
                  <button onClick={() => show("sources")}>
                    {t("Radar snapshot", "بيانات الرادار")} ·{" "}
                    {fmt("2026-12-29", true)} <CircleHelp />
                  </button>
                )}
              </div>
              {!demand && (
                <div className="search">
                  <Search />
                  <input
                    aria-label={t("Search", "بحث")}
                    value={term}
                    onChange={(e) => search(e.target.value)}
                    placeholder={t(
                      "Search topics or organizations",
                      "ابحث عن موضوع أو جهة",
                    )}
                  />
                  {term && (
                    <button
                      onClick={() => search("")}
                      aria-label={t("Clear", "مسح")}
                    >
                      <X />
                    </button>
                  )}
                </div>
              )}
              <div className="filters">
                {loc}
                {!demand ? (
                  <div className="select">
                    <BriefcaseBusiness />
                    <select
                      aria-label={t("Industry", "القطاع")}
                      value={industry}
                      onChange={(e) => filter(e.target.value)}
                    >
                      <option value="">
                        {t("All industries", "جميع القطاعات")}
                      </option>
                      {Object.entries(industries).map(([id, n]) => (
                        <option key={id} value={id}>
                          {n[i]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown />
                  </div>
                ) : (
                  <button className="mutebtn" onClick={() => show("sources")}>
                    <CircleHelp />
                    {t("How it works", "طريقة العمل")}
                  </button>
                )}
              </div>
            </div>
            <div className="summary">
              <b>
                {demand
                  ? groups.length +
                    " " +
                    t(
                      groups.length === 1 ? "cohort" : "cohorts",
                      groups.length === 1 ? "مجموعة" : "مجموعات",
                    )
                  : rows.length +
                    " " +
                    t(
                      rows.length === 1 ? "opportunity" : "opportunities",
                      "فرص",
                    )}
              </b>
              {country || industry || term ? (
                <button
                  className="clear"
                  onClick={() => {
                    choose("");
                    filter("");
                    search("");
                  }}
                >
                  {t("Clear filters", "إزالة التصفية")} <X />
                </button>
              ) : demand ? (
                <span>
                  {groups.filter((g) => g.ready).length}{" "}
                  {t("ready for review", "جاهزة للمراجعة")}
                </span>
              ) : (
                <span>
                  <Clock3 />
                  {day === 29
                    ? t("Earliest deadline", "الأقرب موعدًا")
                    : t("Published by ", "نُشرت بحلول ") +
                      fmt("2026-12-" + day)}
                </span>
              )}
            </div>
            <div className="list" ref={box}>
              {!demand &&
                rows.map((n) => (
                  <article
                    key={n.id}
                    onMouseEnter={() => setHover(n.country)}
                    onMouseLeave={() => setHover("")}
                  >
                    <button
                      className="record"
                      onClick={() => {
                        select(n);
                        show("detail");
                      }}
                    >
                      <span className="meta">
                        <Flag code={n.country} />
                        {countryName(n.country)}
                        <span className="dotsep">·</span>
                        <span className="date">
                          {t("Closes", "ينتهي")} {fmt(n.deadline)}
                        </span>
                      </span>
                      <strong>{n.title[i]}</strong>
                      <span className="buyer">{n.buyer[i]}</span>
                    </button>
                    {saveBtn(n)}
                  </article>
                ))}
              {!demand && !rows.length && (
                <div className="empty">
                  <BookOpen />
                  <h2>
                    {savedOnly && !saved.length
                      ? t("Save an opportunity", "احفظ فرصة")
                      : t("No matching notices", "لا توجد نتائج")}
                  </h2>
                  <p>
                    {savedOnly && !saved.length
                      ? t(
                          "Use the bookmark icon to keep notices on this device.",
                          "استخدم علامة الحفظ للاحتفاظ بالفرص على جهازك.",
                        )
                      : t(
                          "This snapshot covers a limited set of public listings.",
                          "تشمل هذه اللقطة عددًا محدودًا من الإعلانات العامة.",
                        )}
                  </p>
                  <button className="secondary" onClick={() => view(false)}>
                    {t("Show all opportunities", "عرض كل الفرص")}
                  </button>
                </div>
              )}
              {demand && fetchState === "error" && (
                <div className="empty">
                  <p>{t("Requests unavailable", "تعذر تحميل الطلبات")}</p>
                  <button className="secondary" onClick={load}>
                    {t("Retry", "أعد المحاولة")}
                  </button>
                </div>
              )}
              {demand && fetchState === "loading" && (
                <div className="empty">
                  {t("Loading requests…", "جار التحميل…")}
                </div>
              )}
              {demand && fetchState === "ok" && !groups.length && (
                <div className="empty">
                  <Users />
                  <h2>{t("Start a shared cohort", "ابدأ مجموعة تدريب")}</h2>
                  <p>
                    {t(
                      "Add two compatible teams with at least eight seats in total to create a group for review.",
                      "أضف فريقين متوافقين بإجمالي ثمانية مقاعد على الأقل لتكوين مجموعة للمراجعة.",
                    )}
                  </p>
                  <button className="primary" onClick={() => openForm()}>
                    <Plus />
                    {t("Add request", "إضافة طلب")}
                  </button>
                </div>
              )}
              {demand &&
                groups.map((g) => {
                  const a = g.items[0];
                  return (
                    <div className="group" key={g.key}>
                      <div className="line">
                        <h2>{topics[a.topic][i]}</h2>
                        <span className={g.ready ? "ready" : "forming"}>
                          {g.expired
                            ? t("Past", "سابقة")
                            : g.ready
                              ? t("Review", "جاهزة للمراجعة")
                              : t("Forming", "قيد التكوين")}
                        </span>
                      </div>
                      <p>
                        {monthName(a.month)} ·{" "}
                        {a.format === "remote"
                          ? t("Online", "عن بُعد")
                          : a.city}{" "}
                        ·{" "}
                        {a.language === "en"
                          ? t("English", "الإنجليزية")
                          : t("Arabic", "العربية")}
                      </p>
                      <b>
                        {g.total} {t(g.total === 1 ? "seat" : "seats", "مقاعد")}{" "}
                        · {g.teams}{" "}
                        {t(
                          g.teams === 1 ? "team" : "teams",
                          g.teams === 1 ? "فريق" : "فرق",
                        )}
                      </b>
                      {g.items.map((x) => (
                        <div key={x.id} className="team">
                          <Flag code={x.country} />
                          <span>{x.team}</span>
                          <b>{x.seats}</b>
                          <button
                            title={t("Remove request", "حذف الطلب")}
                            onClick={() => {
                              edit(x);
                              show("remove");
                            }}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      ))}
                      {!g.expired && (
                        <button className="clear" onClick={() => openForm(a)}>
                          <Plus />
                          {t("Add a matching team", "أضف فريقًا متوافقًا")}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </section>
      </Desk>
      <dialog
        ref={dialog}
        aria-labelledby="modalname"
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) show("");
        }}
        onClick={(e) => {
          if (e.target === dialog.current && !busy) show("");
        }}
      >
        <div className="sheet">
          <button
            className="close"
            aria-label={t("Close", "إغلاق")}
            disabled={busy}
            onClick={() => show("")}
          >
            <X />
          </button>
          {modal === "detail" && (
            <>
              <span className="meta">
                <Flag code={selected.country} />
                {countryName(selected.country)} ·{" "}
                {industries[selected.sector][i]}
              </span>
              <h2 id="modalname">{selected.title[i]}</h2>
              <p>{selected.buyer[i]}</p>
              <div className="pair">
                <div>
                  {t("Published", "تاريخ النشر")}
                  <b>{fmt(selected.date, true)}</b>
                </div>
                <div>
                  {t("Closing date", "الموعد النهائي")}
                  <b>{fmt(selected.deadline, true)}</b>
                </div>
              </div>
              <p>{selected.detail[i]}</p>
              <h3>{t("Source listings", "الإعلانات الأصلية")}</h3>
              {selected.sources.map((s, j) => (
                <a key={s.url} href={s.url} rel="noreferrer" target="_blank">
                  {selected.country === "SA"
                    ? "Saudi Arabia Tenders"
                    : "Oman Tenders"}
                  {selected.sources.length > 1 ? " · " + (j + 1) : ""}
                </a>
              ))}
              <p className="fine">
                {t(
                  "Verify eligibility and deadlines on the buyer’s portal before responding.",
                  "تحقق من الأهلية والمواعيد على بوابة الجهة قبل التقديم.",
                )}
              </p>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => {
                    show("");
                    convert.current?.(selected);
                  }}
                >
                  <Plus />
                  {t("Track lead", "متابعة العميل")}
                </button>
                <button className="secondary" onClick={() => wr(selected.id)}>
                  <Bookmark
                    fill={saved.includes(selected.id) ? "currentColor" : "none"}
                  />
                  {saved.includes(selected.id)
                    ? t("Remove from saved", "إلغاء الحفظ")
                    : t("Save opportunity", "حفظ الفرصة")}
                </button>
              </div>
            </>
          )}
          {modal === "sources" && (
            <>
              <h2 id="modalname">{t("About this map", "حول الخريطة")}</h2>
              <h3>{t("Public opportunities", "الفرص العامة")}</h3>
              <p>
                {t(
                  "PontLook Radar captured seven listings on 29 December 2026 from Oman Tenders and Saudi Arabia Tenders. Three related records are grouped together. The timeline shows the publication dates of these listings.",
                  "جمع رادار بونت لوك سبعة إعلانات في 29 ديسمبر 2026 من عُمان والسعودية. جُمعَت ثلاثة إعلانات متشابهة. يعرض المخطط الزمني تواريخ النشر.",
                )}
              </p>
              <p>
                {t(
                  "Markers represent country totals. A blank marker means no matching records in this snapshot. Check current deadlines with the buyer.",
                  "تُظهر العلامات المجاميع لكل دولة. تعني العلامة الفارغة عدم وجود سجلات مطابقة في هذه اللقطة. تأكد من المواعيد لدى الجهة.",
                )}
              </p>
              <h3>{t("Shared cohorts", "مجموعات التدريب")}</h3>
              <p>
                {t(
                  "Requests in this private workspace match on month, language, topic and delivery format. On-site teams must share the same city and country. Online teams can join across borders. Eight seats and two different team names trigger review. No bookings or messages are sent.",
                  "تتطابق الطلبات حسب الشهر واللغة والموضوع ونمط التدريب. يتطلب التدريب الحضوري المدينة والدولة نفسيهما. يمكن الجمع بين فرق من دول مختلفة عن بُعد. تبدأ المراجعة عند توافر ثمانية مقاعد وفريقين مختلفين. لا تُرسل أي حجوزات أو رسائل.",
                )}
              </p>
              <p className="fine">
                {t("Cartography", "الخرائط")} · Natural Earth / world-atlas ·{" "}
                <a
                  target="_blank"
                  rel="noreferrer"
                  href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md"
                >
                  Mapzen terrain attribution
                </a>{" "}
                ·{" "}
                <a href="/licenses.txt" target="_blank" rel="noreferrer">
                  {t("Licenses", "التراخيص")}
                </a>
              </p>
            </>
          )}
          {modal === "request" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <h2 id="modalname">
                {t("Add training request", "إضافة طلب تدريب")}
              </h2>
              <p>
                {t(
                  "Record seats for a team. Use a private alias and leave out personal details.",
                  "سجّل مقاعد فريق باستخدام اسم مستعار دون بيانات شخصية.",
                )}
              </p>
              <label>
                {t("Team alias", "اسم الفريق المستعار")}
                <input
                  minLength={2}
                  maxLength={65}
                  required
                  placeholder={t("e.g. Team Cedar", "مثال فريق الأرز")}
                  value={draft.team}
                  onChange={(e) => edit({ ...draft, team: e.target.value })}
                />
              </label>
              {field(
                "topic",
                t("Training topic", "موضوع التدريب"),
                Object.fromEntries(
                  Object.entries(topics).map(([k, v]) => [k, v[i]]),
                ),
              )}
              <div className="formGrid">
                {field("format", t("Delivery", "النمط"), {
                  onsite: t("In person", "حضوري"),
                  remote: t("Online", "عن بُعد"),
                })}
                {field("language", t("Language", "اللغة"), {
                  en: t("English", "الإنجليزية"),
                  ar: t("Arabic", "العربية"),
                })}
                {field(
                  "country",
                  t("Country", "الدولة"),
                  Object.fromEntries(
                    Object.entries(countries).map(([k, v]) => [k, v.name[i]]),
                  ),
                )}
                {draft.format === "onsite" && (
                  <label>
                    {t("City", "المدينة")}
                    <input
                      list="cities"
                      required
                      minLength={2}
                      maxLength={55}
                      value={draft.city}
                      onChange={(e) => edit({ ...draft, city: e.target.value })}
                    />
                    <datalist id="cities">
                      {countries[draft.country].cities.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </datalist>
                  </label>
                )}
                <label>
                  {t("Target month", "الشهر")}
                  <input
                    type="month"
                    required
                    min={new Date().toISOString().slice(0, 7)}
                    value={draft.month}
                    onChange={(e) => edit({ ...draft, month: e.target.value })}
                  />
                </label>
                <label>
                  {t("Seats", "المقاعد")}
                  <input
                    type="number"
                    required
                    min={1}
                    max={1000}
                    value={draft.seats || ""}
                    onChange={(e) =>
                      edit({ ...draft, seats: Number(e.target.value) })
                    }
                  />
                </label>
              </div>
              <button disabled={busy} className="primary wide">
                {busy
                  ? t("Saving…", "جار الحفظ…")
                  : t("Save and match", "حفظ ومطابقة")}
              </button>
            </form>
          )}
          {modal === "remove" && (
            <>
              <h2 id="modalname">{t("Remove request?", "حذف الطلب؟")}</h2>
              <p>
                {draft.team} · {draft.seats} {t("seats", "مقاعد")}
              </p>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => submit(true)}
              >
                {t("Remove request", "حذف الطلب")}
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      </dialog>
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
    </main>
  );
}
