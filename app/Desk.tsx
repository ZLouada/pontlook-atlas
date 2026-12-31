"use client";
import {Horizon} from "./Horizon";
import {Overview,useBoard} from "./Overview";
import "./experience.css";
import {TimeBoard,Revenue} from "./Performance";
import {Timer, Banknote} from "lucide-react";
import {currencies} from "@/lib/work";
import {Brief} from "./Brief";
import {Sources} from "./Sources";
import {Workspace} from "./Workspace";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type MutableRefObject,
} from "react";
import {
  LayoutDashboard,
  Columns3,
  ChartLine,
  ContactRound,
  SquareCheckBig,
  Map as MapIcon,
  Users,
  Bookmark,
  Globe2,
  Plus,
  Search,
  X,
  Check,
  CalendarClock,
  CalendarDays,
  LockKeyhole,
  Menu,
  PanelLeft,
  Download,
  Archive,
  History,
  Building2,
  Sun,
  RotateCcw,
  ChevronDown,
  MapPinned,
  ClipboardList,
  Layers,
  Target,
  UserPlus,
} from "lucide-react";
import { Team } from "./Team";
import { countries } from "@/lib/atlas";
import { notices, type Notice } from "@/lib/data";
import {
  localDay,
  closed,
  dueNow,
  formatCSV,
  stageName,
  validate,
  steps,
  stages,
  type Lead,
  type Task,
  type Input,
  type Item,
} from "@/lib/work";
type Page = "time" | "revenue" | "today" | "office" | "marketing" | "workspace" | "home" | "lead" | "task" | "map" | "cohorts" | "saved";
type Draft = Input | Item;
type Props = {
  switchMap: MutableRefObject<((v: boolean) => void) | null>;
  ar: boolean;
  change: () => void;
  mapView: (demand: boolean, saved: boolean) => void;
  openRequest: () => void;
  notice: (n: Notice) => void;
  convert: MutableRefObject<((n: Notice) => void) | null>;
  children: ReactNode;
  saved: number;
};
const dataUrl = "/api/work";
const sortByDue = (a: Item, b: Item) =>
  (a.due || "9999").localeCompare(b.due || "9999") || b.updated - a.updated;
export default function Desk({
  switchMap,
  ar,
  change,
  mapView,
  openRequest,
  notice,
  convert,
  children,
  saved,
}: Props) {
  const [account, setAccount] = useState({owner:false,mfa:false});
  const [online,setOnline]=useState<number[]|null>(null);
  const [member, setMember] = useState("");
  const blank = {
    owner: member,
    notes: "",
    title: "",
    due: "",
    archived: false,
  };
  const lead = (): Lead => ({
    ...blank,
    kind: "lead",
    currency:"SAR",
    contact: "",
    stage: "new",
    email: "",
    phone: "",
    country: "",
    source: "Manual",
    action: "",
    notice: null,
  });
  const task = (): Task => ({
    ...blank,
    kind: "task",
    stage: "todo",
    priority: "normal",
    leadId: "",
  });
  const [page, setPage] = useState<Page>("home"),
    [drawer, toggle] = useState(false),
    [compact, collapse] = useState(false);
  const [records, recordsSet] = useState<Item[]>([]),
    [phase, setPhase] = useState("loading");
  const [day, setDay] = useState(""),
    [message, tell] = useState(""),
    [pending, setPending] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null),
    [failure, fail] = useState(""),
    [stage, filter] = useState("all"),
    [query, find] = useState(""),
    [owner, byOwner] = useState("");
  const [mode, display] = useState<"list" | "board">("list"),
    [searching, lookup] = useState(false),
    [keyword, search] = useState("");
  const pop = useRef<HTMLDialogElement>(null),
    seq = useRef(0);
  const t = (en: string, arabic: string) => (ar ? arabic : en),
    i = +ar;
  const menu = [
    { id: "home", icon: LayoutDashboard, label: t("Command Center", "مركز القيادة") },
    { id: "today", icon: Sun, label: t("My Day","يومي") },
    { id: "office", icon: Building2, label: t("Digital Office","المكتب الرقمي") },
    { id: "workspace", icon: Columns3, label: t("Workspace", "مساحة العمل") },
    { id: "lead", icon: ContactRound, label: t("Leads", "العملاء المحتملون") },
    { id: "task", icon: SquareCheckBig, label: t("Tasks", "المهام") },
    { id: "marketing", icon: ChartLine, label: t("Marketing", "التسويق") },
    { id: "revenue", icon: Banknote, label: t("Revenue", "الإيرادات") },
    { id: "time", icon: Timer, label: t("Time & Travel", "الوقت والسفر") },
    { id: "map", icon: MapIcon, label: t("GCC map", "خريطة الخليج") },
    { id: "cohorts", icon: Users, label: t("Cohorts", "المجموعات") },
    { id: "saved", icon: Bookmark, label: t("Saved", "المحفوظات") },
  ] as const;
  const map = page === "map" || page === "cohorts" || page === "saved";
  const remote=useBoard(page==="home"||page==="workspace"||searching);
  const [boardStart,setBoardStart]=useState("all");
  const [boardQuery,seedBoard]=useState("");
  function showBoard(view:string,term=""){go("workspace");setBoardStart(view);seedBoard(term)}
  const matchesNotion=keyword.trim()?remote.tasks.filter(x=>(x.title+" "+x.owner).toLowerCase().includes(keyword.toLowerCase().trim())).slice(0,6):[];
  const jump=menu.filter(x=>(x.label+" "+x.id).toLowerCase().includes(keyword.toLowerCase().trim()));
  const isLead = page === "lead",
    loading = phase !== "ok";
  const date = (s: string, long = false) =>
    s
      ? new Date(s + "T12:00:00Z").toLocaleDateString(t("en-GB", "ar-MA"), {
          day: "numeric",
          month: long ? "long" : "short",
          weekday: long ? "long" : undefined,
          year: long ? "numeric" : undefined,
          timeZone: "UTC",
        })
      : "—";
  async function refresh() {
    const id = ++seq.current;
    try {
      const r = await fetch(dataUrl, { cache: "no-store" });
      if (r.status===401 || r.status===403) { location.replace("/login"); return; }
      if (!r.ok) throw Error();
      const data = (await r.json()) as { items: Item[]; name: string; owner:boolean;mfa:boolean };
      if (id === seq.current) {
        recordsSet(data.items);
        setMember(data.name);
        setAccount({owner:data.owner,mfa:data.mfa});
        setPhase("ok");
      }
    } catch {
      if (id === seq.current) setPhase("error");
    }
  }
  useEffect(() => {
    const sync = () => {
      setDay(localDay(new Date()));
      if (document.visibilityState === "visible") refresh();
    };
    sync();
    const timer = setInterval(sync, 15000);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", sync);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => tell(""), 3400);
    return () => clearTimeout(timeout);
  }, [message]);
  useEffect(() => {
    const hot = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search("");
        lookup(true);
      }
      if (e.key === "Escape") toggle(false);
    };
    window.addEventListener("keydown", hot);
    return () => window.removeEventListener("keydown", hot);
  }, []);
  useEffect(() => {
    if (draft || searching) {
      pop.current?.showModal();
      pop.current?.scrollTo(0, 0);
    } else pop.current?.close();
  }, [!!draft, searching]);
  const close = () => {
    if (pending) return;
    setDraft(null);
    fail("");
    lookup(false);
  };
  const open = (item: Draft) => {
    lookup(false);
    fail("");
    setDraft(item);
    pop.current?.scrollTo(0, 0);
  };
  function go(p: Page, s = "all") {
    seedBoard("");
    setBoardStart("all");
    setPage(p);
    toggle(false);
    filter(s);
    find("");
    byOwner("");
    lookup(false);
    window.scrollTo(0, 0);
    if (["map", "cohorts", "saved"].includes(p))
      mapView(p === "cohorts", p === "saved");
  }
  function convertLead(n: Notice) {
    const exists = records.find((r) => r.kind === "lead" && r.notice === n.id);
    open(
      exists || {
        ...lead(),
        title: n.buyer[i],
        country: n.country,
        action: t("Check tender requirements", "مراجعة شروط المناقصة"),
        due: n.deadline >= day ? n.deadline : "",
        source: "Atlas",
        notice: n.id,
        notes: [n.title[i], ...n.sources.map((s) => s.url)].join("\n"),
      },
    );
  }
  convert.current = convertLead;
  switchMap.current = (v) => go(v ? "cohorts" : "map");
  const active = records.filter((r) => !r.archived),
    leads = active.filter((r) => r.kind === "lead"),
    tasks = active.filter((r) => r.kind === "task");
  const agenda = active
    .filter((r) => !closed(r))
    .filter((r) => r.due || r.kind === "task")
    .sort(sortByDue);
  const due = agenda.filter((r) => dueNow(r, day)),
    next = agenda.filter((r) => !dueNow(r, day));
  const openTasks = tasks.filter((x) => !closed(x));
  const events = active
    .flatMap((row) => row.history.map((h) => ({ ...h, row })))
    .sort((a, b) => b.when - a.when)
    .slice(0, 5);
  const activity: Record<string, string> = {
    created: t("Created", "أُضيف"),
    edited: t("Updated", "حُدّث"),
    scheduled: t("Date changed", "تغيّر التاريخ"),
    archived: t("Archived", "أُرشف"),
    restored: t("Restored", "استُعيد"),
  };
  const action = (key: string) => activity[key] || stageName[key]?.[i] || key;
  const filtered = records.filter(
    (row) =>
      row.kind === page &&
      (stage === "archive" ? row.archived : !row.archived) &&
      (stage === "all" ||
        stage === "archive" ||
        (stage === "due"
          ? dueNow(row, day)
          : stage === "open"
            ? !closed(row)
            : row.stage === stage)) &&
      (!owner || row.owner === owner) &&
      matches(row, query),
  );
  function matches(row: Item, q: string) {
    return [
      row.title,
      row.owner,
      row.notes,
      ...(row.kind === "lead"
        ? [
            row.email,
            row.contact,
            row.source,
            row.phone,
            row.action,
            countries[row.country]?.name[i],
          ]
        : [records.find((x) => x.id === row.leadId)?.title]),
    ]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase().trim());
  }
  const relevant = active.filter((row) => matches(row, keyword)).slice(0, 10);
  const related = notices
    .filter((n) =>
      [...n.title, ...n.buyer]
        .join(" ")
        .toLowerCase()
        .includes(keyword.trim().toLowerCase()),
    )
    .slice(0, 5);
  const owners = Array.from(
    new Set(
      ["Zakaria","Said","Aymen",...records
        .filter((r) => r.kind === page)
        .map((x) => x.owner)
        .filter(Boolean)],
    ),
  );
  async function store(row: Draft, quick = false) {
    if (pending) return;
    if (!validate.safeParse(row).success) {
      fail(
        t(
          "Check the required fields, date and email address.",
          "تحقق من الحقول المطلوبة والتاريخ والبريد الإلكتروني.",
        ),
      );
      return;
    }
    const { history, ...data } = { history: undefined as unknown, ...row };
    setPending(true);
    fail("");
    try {
      const r = await fetch(dataUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-atlas-write": "1" },
        body: JSON.stringify(data),
      });
      if (r.status === 409) {
        if((await r.json() as {duplicate?:boolean}).duplicate)throw Error("duplicate");
        await refresh();
        throw Error("conflict");
      }
      if (r.status===401 || r.status===403) { location.replace("/login"); return; }
      if (!r.ok) throw Error();
      const item = (await r.json()) as Item;
      if (!item.id) throw Error();
      seq.current++;
      recordsSet((old) => [item, ...old.filter((x) => x.id !== item.id)]);
      setPhase("ok");
      setDraft(null);
      if (!quick && !("id" in row)) go(item.kind);
      tell(
        item.archived
          ? t("Moved to archive", "نُقل للأرشيف")
          : item.kind === "lead"
            ? t("Lead saved", "تم حفظ العميل")
            : t("Task saved", "تم حفظ المهمة"),
      );
    } catch (e) {
      const msg =
        e instanceof Error && e.message === "duplicate" ? t("A lead already uses this tender or company and email.", "العميل موجود بنفس المناقصة أو الشركة والبريد.") : e instanceof Error && e.message === "conflict"
          ? t(
              "A newer version exists. Copy your edits, close, then reopen the record.",
              "يوجد تحديث أحدث. انسخ تعديلاتك وأعد فتح السجل.",
            )
          : t("Unable to save. Try again.", "تعذر الحفظ. أعد المحاولة.");
      if (quick) tell(msg);
      else fail(msg);
    } finally {
      setPending(false);
    }
  }
  function download() {
    const csv = formatCSV([
      isLead
        ? [
            "Company",
            "Contact",
            "Email",
            "Phone",
            "Country",
            "Stage",
            "Owner",
            "Follow up",
            "Next action",
            "Source",
            "Notes",
          ]
        : [
            "Task",
            "Linked company",
            "Status",
            "Owner",
            "Priority",
            "Due",
            "Notes",
          ],
      ...filtered.map((r) =>
        r.kind === "lead"
          ? [
              r.title,
              r.contact,
              r.email,
              r.phone,
              r.country,
              r.stage,
              r.owner,
              r.due,
              r.action,
              r.source,
              r.notes,
            ]
          : [
              r.title,
              records.find((l) => l.id === r.leadId)?.title,
              r.stage,
              r.owner,
              r.priority,
              r.due,
              r.notes,
            ],
      ),
    ]);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "PontLook-" + page + "s-" + day + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  const addLead = t("Add lead", "إضافة عميل"),
    addTask = t("New task", "مهمة جديدة");
  const badge = (s: string) => (
    <span className={"statusTag st-" + s}>{stageName[s]?.[i] || s}</span>
  );
  const chip = (x: Item) => (
    <span className={"when " + (dueNow(x, day) ? "urgent" : "")}>
      {x.due === day ? t("Today", "اليوم") : date(x.due)}
    </span>
  );
  const check = (x: Item) =>
    x.kind === "task" ? (
      <button
        disabled={pending}
        aria-label={
          (x.stage === "done"
            ? t("Reopen ", "إعادة فتح ")
            : t("Complete ", "إنجاز ")) + x.title
        }
        className={"donebtn " + (x.stage === "done" ? "done" : "")}
        onClick={() =>
          store({ ...x, stage: x.stage === "done" ? "todo" : "done" }, true)
        }
      >
        {x.stage === "done" && <Check />}
      </button>
    ) : (
      <span className="leadSymbol">
        <ContactRound />
      </span>
    );
  const metric = [
    {
      icon: ContactRound,
      label: t("Total leads", "إجمالي العملاء"),
      n: leads.length,
      p: "lead",
      s: "all",
    },
    {
      icon: CalendarClock,
      label: t("Follow-ups due", "متابعات مستحقة"),
      n: leads.filter((x) => dueNow(x, day)).length,
      p: "lead",
      s: "due",
    },
    {
      icon: SquareCheckBig,
      label: t("Open tasks", "المهام المفتوحة"),
      n: openTasks.length,
      p: "task",
      s: "open",
    },
    {
      icon: Target,
      label: t("Deals won", "صفقات ناجحة"),
      n: leads.filter((x) => x.stage === "won").length,
      p: "lead",
      s: "won",
    },
  ] as const;
  const listMenu = (a: number, b: number) =>
    menu.slice(a, b).map(({ id, icon: Icon, label }) => (
      <button
        key={id}
        className={page === id ? "chosen" : ""}
        aria-current={page === id ? "page" : undefined}
        onClick={() => go(id)}
        title={label}
      >
        <Icon />
        <span>{label}</span>
        {((id === "saved" && saved > 0) ||
          (id === "task" && openTasks.length > 0)) && (
          <small>{id === "saved" ? saved : openTasks.length}</small>
        )}
      </button>
    ));
  const title = menu.find((m) => m.id === page)!.label;
  const recentNotice = notices.filter((n) => n.deadline >= day);
  const dates = recentNotice.length ? recentNotice : notices;
  const changeField = (key: string, v: string | number | boolean) =>
    setDraft((d) => (d ? ({ ...d, [key]: v } as Draft) : null));
  const input = (
    key: string,
    label: string,
    type = "text",
    placeholder = "",
    required = false,
    max = 160,
  ) => (
    <label>
      {label}
      <input
        type={type}
        maxLength={max}
        required={required}
        placeholder={placeholder}
        value={String((draft as any)?.[key] ?? "")}
        onChange={(e) => changeField(key, e.target.value)}
      />
    </label>
  );
  const pick = (key: string, label: string, values: string[][]) => (
    <label>
      {label}
      <div className="select">
        <select
          aria-label={label}
          value={(draft as any)?.[key]??(key==="currency"?"SAR":"")}
          onChange={(e) => changeField(key, e.target.value)}
        >
          {values.map(([key, val]) => (
            <option key={key} value={key}>
              {val}
            </option>
          ))}
        </select>
        <ChevronDown />
      </div>
    </label>
  );
  const editMode = draft && "id" in draft;
  const matchName =
    draft?.kind === "lead" && draft.title.trim()
      ? leads.find(
          (r) =>
            r.title.trim().toLowerCase() === draft.title.trim().toLowerCase() &&
            (!editMode || r.id !== draft.id),
        )
      : undefined;
  const openLinked = (task: Draft) => {
    if (pending) return;
    if (
      editMode &&
      JSON.stringify(draft) !==
        JSON.stringify(records.find((r) => r.id === draft.id))
    ) {
      fail(
        t(
          "Save your changes before opening a linked task.",
          "احفظ التعديلات قبل فتح مهمة مرتبطة.",
        ),
      );
      return;
    }
    open(task);
  };
  const brief=(mode:"home"|"today"|"office")=>member&&day?
    <Brief remote={remote} seeBoard={showBoard} key={mode} mode={mode} member={member} online={online} items={records} day={day} ar={ar} go={go} open={open} create={name=>open({...task(),owner:name})}/>:null;
  const linked =
    draft?.kind === "lead" && editMode
      ? tasks.filter((x) => x.leadId === draft.id)
      : [];
  return (
    <div
      className={
        "desk " + (compact ? "compact " : "") + (drawer ? "drawer" : "")
      }
    >
      {drawer && (
        <button
          className="veil"
          onClick={() => toggle(false)}
          aria-label={t("Close menu", "إغلاق القائمة")}
        />
      )}
      <aside className="rail">
        <button className="insignia" dir="ltr" onClick={() => go("home")}>
          <img src="/pontlook.png" alt="" width="36" height="35" />
          <b>PontLook</b>
        </button>
        <div className="railGroup">
          <p>{t("Workspace", "مساحة العمل")}</p>
          {listMenu(0, 4)}
        </div>
        <div className="railGroup">
          <p>{t("Operations","العمليات")}</p>
          {listMenu(4, 9)}
        </div>
        <div className="railGroup">
          <p>{t("Atlas", "أطلس")}</p>
          {listMenu(9, 12)}
        </div>
        <div className="railBottom">
          <button onClick={change} title={t("العربية", "English")}>
            <Globe2 />
            <span>{t("العربية", "English")}</span>
          </button>
          <div className="profile">
            <b>{member.slice(0, 2).toUpperCase() || "PL"}</b>
            <div>
              {member || "PontLook"}
              <small>{account.owner?t("Owner","المالك"):t("Team member","عضو الفريق")}</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="deskMain">
        <div className="bar">
          <button
            className="collapse"
            onClick={() => collapse(!compact)}
            aria-label={t("Toggle sidebar", "تبديل القائمة")}
          >
            <PanelLeft />
          </button>
          <button
            className="mobileOpen"
            onClick={() => toggle(true)}
            aria-label={t("Open menu", "فتح القائمة")}
          >
            <Menu />
            <img width="28" height="27" src="/pontlook.png" alt="PontLook" />
          </button>
          <span className="bread">Atlas</span>
          <span className="slash">/</span>
          <strong>{title}</strong>
          <div className="barEnd">
            <Team online={online} set={setOnline} member={member} ar={ar} records={records} day={day} {...account} open={open}/>
            <button
              className="spot" aria-keyshortcuts="Control+k Meta+k" aria-label={t("Search workspace","بحث في مساحة العمل")}
              title={t("Search workspace", "بحث")}
              onClick={() => {
                search("");
                lookup(true);
              }}
            >
              <Search />
              <span>{t("Search workspace", "بحث في مساحة العمل")}</span>
              <kbd>Ctrl K</kbd>
            </button>
            {map ? (
              <button className="primary" onClick={openRequest}>
                <Plus />
                {t("Add request", "إضافة طلب")}
              </button>
            ) : (
              <span className="private">
                <LockKeyhole />
                {t("Private beta", "نسخة خاصة")}
              </span>
            )}
          </div>
        </div>
        {!map && (
          <div className="content" key={page}>
            {phase === "error" && (
              <p className="warn">
                {t(
                  "Unable to load the latest records.",
                  "تعذر تحميل أحدث السجلات.",
                )}{" "}
                <button onClick={refresh}>{t("Retry", "أعد المحاولة")}</button>
              </p>
            )}
            {page==="time"?<TimeBoard ar={ar} member={member} items={records}/>:
            page==="revenue"?<Revenue ar={ar} items={records} day={day} edit={open} create={currency=>open({...lead(),currency})} follow={row=>open({...task(),title:t("Follow up · ","متابعة · ")+row.title.slice(0,140),due:day,leadId:row.id,owner:row.owner||member})}/>:
            page==="today"||page==="office"?brief(page):page === "marketing" ? <Sources ar={ar} marketing /> : page === "workspace" ? <Workspace key={boardQuery+"-"+boardStart} term={boardQuery} initial={boardStart} remote={remote} ar={ar} items={records} member={member} day={day} open={open} create={()=>open(task())} phase={phase} /> : page === "home" ? (
              <>
                <section className="hero">
                  <button
                    className="miniMap"
                    onClick={() => go("map")}
                    aria-label={t("Open GCC map", "افتح الخريطة")}
                  >
                    <Horizon/>
                    <span>
                      <MapPinned />
                      {t("Explore map", "استكشف الخريطة")}
                    </span>
                  </button>
                  <div className="heroText">
                    <div>
                      <CalendarDays />
                      {date(day, true)}
                    </div>
                    <h1>
                      {t("Welcome back", "مرحبًا بعودتك") +
                        (member
                          ? (ar ? "، " : ", ") + member.split(/[._ -]/)[0]
                          : "")}
                    </h1>
                    <p>
                      {loading
                        ? t("Your PontLook workspace", "مساحة عمل بونت لوك")
                        : due.length
                          ? due.length === 1
                            ? t(
                                "1 item needs attention today.",
                                "لديك عنصر واحد يحتاج إلى المتابعة اليوم.",
                              )
                            : t(
                                due.length + " items need attention today.",
                                "لديك " +
                                  due.length +
                                  " عناصر تحتاج إلى المتابعة اليوم.",
                              )
                          : t(
                              "No Atlas deadlines today.",
                              "لا توجد مواعيد نهائية في أطلس اليوم.",
                            )}
                    </p>
                    <div className="actions">
                      <button className="primary" onClick={() => open(lead())}>
                        <Plus />
                        {addLead}
                      </button>
                      <button className="glass" onClick={() => open(task())}>
                        <SquareCheckBig />
                        {addTask}
                      </button>
                    </div>
                  </div>
                </section>
                <Overview remote={remote} items={records} ar={ar} loading={loading} show={showBoard}/>
                {brief("home")}
                <div className="sectionLine"><h2>{t("Commercial overview","نظرة تجارية")}</h2></div>
                <div className="perfLinks">
                  <button onClick={()=>go("time")}><Timer/> {t("Log work or travel","سجّل العمل أو السفر")}</button>
                  <button onClick={()=>go("revenue")}><Banknote/> {t("Review deal forecasts","راجع توقعات الصفقات")}</button>
                </div>
                <div className="numbers">
                  {metric.map(({ label, icon: Icon, n, p, s }) => (
                    <button key={s} onClick={() => go(p, s)}>
                      <span>
                        <Icon />
                      </span>
                      <div>
                        {label}
                        <b>{loading ? "—" : n}</b>
                      </div>
                    </button>
                  ))}
                </div>
                <div className="dashGrid">
                  <section className="tile">
                    <div className="tileHead">
                      <h2>{t("Work queue", "قائمة العمل")}</h2>
                      <button className="linkBtn" onClick={() => open(task())}>
                        <Plus />
                        {addTask}
                      </button>
                    </div>
                    {loading ? (
                      <div className="quiet">—</div>
                    ) : !agenda.length ? (
                      <div className="start">
                        <div className="paper">
                          <ClipboardList />
                          <i>
                            <Check />
                          </i>
                        </div>
                        <h3>{t("Your queue is clear", "قائمة العمل فارغة")}</h3>
                        <p>
                          {t(
                            "Add a task or set a follow-up date on a lead to see it here.",
                            "أضف مهمة أو حدد تاريخ متابعة لأحد العملاء ليظهر هنا.",
                          )}
                        </p>
                        <button
                          className="secondary"
                          onClick={() => open(lead())}
                        >
                          <UserPlus />
                          {addLead}
                        </button>
                      </div>
                    ) : (
                      <div className="queue">
                        {[due, next].map((set, j) =>
                          set.length ? (
                            <div key={j}>
                              <h4>
                                {j
                                  ? t("Up next", "التالي")
                                  : t("Due now", "مستحق الآن")}{" "}
                                · {set.length}
                              </h4>
                              {set.map((r) => (
                                <div className="todoRow" key={r.id}>
                                  {check(r)}
                                  <button onClick={() => open(r)}>
                                    <span>
                                      <b>{r.title}</b>
                                      <small>
                                        {r.kind === "lead"
                                          ? r.action || t("Follow up", "متابعة")
                                          : stageName[r.stage][i]}{" "}
                                        · {r.owner || "—"}
                                      </small>
                                    </span>
                                    {chip(r)}
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null,
                        )}
                      </div>
                    )}
                  </section>
                  <section className="tile tenders">
                    <div className="tileHead">
                      <h2>
                        {recentNotice.length
                          ? t("Tender deadlines", "مواعيد المناقصات")
                          : t("Tender archive", "أرشيف المناقصات")}
                      </h2>
                      <button className="linkBtn" onClick={() => go("map")}>
                        {t("View all", "عرض الكل")}
                      </button>
                    </div>
                    <p className="sourceDate">
                      {t(
                        "Radar snapshot · 29 Dec 2026",
                        "بيانات الرادار · 29 ديسمبر 2026",
                      )}
                    </p>
                    {dates.slice(0, 3).map((n) => (
                      <button
                        className="tender"
                        key={n.id}
                        onClick={() => notice(n)}
                      >
                        <span className="dateBox">
                          <b>{n.deadline.slice(-2)}</b>
                          {new Date(n.deadline + "T12:00Z").toLocaleDateString(
                            t("en", "ar"),
                            { month: "short" },
                          )}
                        </span>
                        <span>
                          <b>{n.title[i]}</b>
                          <small>
                            {countries[n.country].name[i]} · {n.buyer[i]}
                          </small>
                        </span>
                      </button>
                    ))}
                  </section>
                </div>
                {events.length > 0 && (
                  <section className="tile history">
                    <div className="tileHead">
                      <h2>{t("Recent activity", "آخر الأنشطة")}</h2>
                    </div>
                    {events.map(({ when, by, event, row }, idx) => (
                      <button key={idx} onClick={() => open(row)}>
                        <History />
                        <b>{row.title}</b>
                        <span>
                          {action(event)} · {by}
                        </span>
                        <small>
                          {new Date(when).toLocaleString(t("en-GB", "ar"), {
                            dateStyle: "medium",
                            timeStyle: "short",
                            timeZone: "Africa/Casablanca",
                          })}
                        </small>
                      </button>
                    ))}
                  </section>
                )}
              </>
            ) : (
              <>
                <div className="heading">
                  <div>
                    <h1>{title}</h1>
                    <p>
                      {isLead
                        ? t(
                            "Track contacts, deal stages and follow-ups.",
                            "تابع جهات الاتصال ومراحل الصفقات والمواعيد.",
                          )
                        : t(
                            "Manage priorities, deadlines and linked leads.",
                            "نظّم الأولويات والمواعيد والعملاء المرتبطين.",
                          )}
                    </p>
                  </div>
                  <div className="actions">
                    <button
                      className="secondary"
                      disabled={!filtered.length || !account.owner}
                      onClick={download}
                    >
                      <Download />
                      CSV
                    </button>
                    <button
                      className="primary"
                      onClick={() => open(isLead ? lead() : task())}
                    >
                      <Plus />
                      {isLead ? addLead : addTask}
                    </button>
                  </div>
                </div>
                <section className="tile register">
                  <div className="filterBar">
                    <div className="search">
                      <Search />
                      <input
                        type="search"
                        aria-label={t("Search records", "بحث")}
                        placeholder={
                          isLead
                            ? t("Search leads", "البحث عن عميل")
                            : t("Search tasks", "البحث عن مهمة")
                        }
                        value={query}
                        onChange={(e) => find(e.target.value)}
                      />
                    </div>
                    <div className="select">
                      <select
                        aria-label={t("Filter status", "تصفية الحالة")}
                        value={stage}
                        onChange={(e) => filter(e.target.value)}
                      >
                        <option value="all">
                          {t("All stages", "كل المراحل")}
                        </option>
                        <option value="open">{t("Open", "مفتوح")}</option>
                        <option value="due">
                          {t("Due now", "مستحق الآن")}
                        </option>
                        {(isLead ? stages : steps).map((s) => (
                          <option key={s} value={s}>
                            {stageName[s][i]}
                          </option>
                        ))}
                        <option value="archive">
                          {t("Archived", "مؤرشف")}
                        </option>
                      </select>
                      <ChevronDown />
                    </div>
                    <div className="select">
                      <select
                        aria-label={t("Filter owner", "تصفية المسؤول")}
                        value={owner}
                        onChange={(e) => byOwner(e.target.value)}
                      >
                        <option value="">
                          {t("All owners", "كل المسؤولين")}
                        </option>
                        {owners.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                      <ChevronDown />
                    </div>
                    <button
                      className="viewType"
                      onClick={() =>
                        display(mode === "list" ? "board" : "list")
                      }
                    >
                      {mode === "list" ? (
                        <>
                          <Layers />
                          {t("Board", "لوحة")}
                        </>
                      ) : (
                        <>
                          <ClipboardList />
                          {t("List", "قائمة")}
                        </>
                      )}
                    </button>
                  </div>
                  {filtered.length === 0 ? (
                    <div className="start">
                      <div className="paper">
                        {isLead ? <Building2 /> : <SquareCheckBig />}
                      </div>
                      <h3>
                        {loading
                          ? "…"
                          : stage !== "all" || owner || query
                            ? t("No matches", "لا توجد نتائج")
                            : isLead
                              ? t("Add your first lead", "أضف أول عميل محتمل")
                              : t("Plan your first task", "أنشئ أول مهمة")}
                      </h3>
                      <p>
                        {isLead
                          ? t(
                              "Enter a company manually or track a tender from the map.",
                              "أدخل شركة يدويًا أو تابع مناقصة من الخريطة.",
                            )
                          : t(
                              "Set a due date and connect the task to a lead.",
                              "حدّد الموعد واربط المهمة بعميل.",
                            )}
                      </p>
                      <button
                        className="secondary"
                        onClick={() =>
                          stage !== "all" || owner || query
                            ? go(page)
                            : isLead
                              ? go("map")
                              : open(task())
                        }
                      >
                        {stage !== "all" || owner || query
                          ? t("Reset filters", "إزالة التصفية")
                          : isLead
                            ? t("Browse opportunities", "تصفح الفرص")
                            : addTask}
                      </button>
                    </div>
                  ) : mode === "board" ? (
                    <div className="board">
                      {(isLead ? stages : steps).map((s) => (
                        <div key={s}>
                          <h4>
                            {stageName[s][i]} ·{" "}
                            {filtered.filter((x) => x.stage === s).length}
                          </h4>
                          {filtered
                            .filter((x) => x.stage === s)
                            .map((x) => (
                              <article key={x.id}>
                                <button onClick={() => open(x)}>
                                  <b>{x.title}</b>
                                  <small>
                                    {x.owner || "—"} · {date(x.due)}
                                  </small>
                                </button>
                                <div className="select">
                                  <select
                                    disabled={pending}
                                    value={s}
                                    aria-label={t(
                                      "Change stage",
                                      "تغيير المرحلة",
                                    )}
                                    onChange={(e) =>
                                      store(
                                        { ...x, stage: e.target.value } as Item,
                                        true,
                                      )
                                    }
                                  >
                                    {(isLead ? stages : steps).map((k) => (
                                      <option value={k} key={k}>
                                        {stageName[k][i]}
                                      </option>
                                    ))}
                                  </select>
                                  <ChevronDown />
                                </div>
                              </article>
                            ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="lines">
                      <div className="gridRow labels">
                        <span>
                          {isLead
                            ? t("Company", "الشركة")
                            : t("Task", "المهمة")}
                        </span>
                        <span>{t("Stage", "المرحلة")}</span>
                        <span>
                          {isLead
                            ? t("Next action", "الإجراء التالي")
                            : t("Priority", "الأولوية")}
                        </span>
                        <span>{t("Owner", "المسؤول")}</span>
                        <span>
                          {isLead
                            ? t("Follow-up", "المتابعة")
                            : t("Due date", "الموعد")}
                        </span>
                      </div>
                      {filtered.map((r) => (
                        <div className="gridRow" key={r.id}>
                          <div>
                            {r.kind === "task" && !r.archived ? check(r) : null}
                            <button className="cell" onClick={() => open(r)}>
                              <b>{r.title}</b>
                              <small>
                                {r.kind === "lead"
                                  ? [r.contact, countries[r.country]?.name[i]]
                                      .filter(Boolean)
                                      .join(" · ")
                                  : records.find((x) => x.id === r.leadId)
                                      ?.title}
                              </small>
                            </button>
                          </div>
                          <button onClick={() => open(r)}>
                            {badge(r.stage)}
                          </button>
                          <button onClick={() => open(r)}>
                            {r.kind === "lead"
                              ? r.action || "—"
                              : r.priority === "high"
                                ? t("High", "عالية")
                                : r.priority === "low"
                                  ? t("Low", "منخفضة")
                                  : t("Normal", "عادية")}
                          </button>
                          <button onClick={() => open(r)}>
                            {r.owner || "—"}
                          </button>
                          <button onClick={() => open(r)}>{chip(r)}</button>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
        {!map&&<div className="pocket" role="navigation" aria-label={t("Quick navigation","تنقل سريع")}>
          {[menu[0],menu[1],menu[3],menu[4],menu[8]].map(({id,label,icon:Icon},idx)=>
            <button key={id} aria-current={page===id?"page":undefined} onClick={()=>go(id)}><Icon size={20}/>{[t("Home","الرئيسية"),label,t("Board","اللوحة"),t("Leads","العملاء"),t("Time","الوقت")][idx]}</button>)}
        </div>}
        {map && children}
      </div>
      <dialog
        className="editor"
        onKeyDown={e=>{
          if(!searching||!["ArrowUp","ArrowDown","Enter"].includes(e.key))return;
          const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>(".results button"));
          if(!buttons.length)return;
          const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
          if(e.key==="Enter"){if(e.target instanceof HTMLInputElement){e.preventDefault();buttons[0].click()}return}
          e.preventDefault();
          const next=index+(e.key==="ArrowDown"?1:-1);
          if(next<0||next>=buttons.length)e.currentTarget.querySelector("input")?.focus();
          else buttons[next].focus();
        }}
        ref={pop}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        aria-labelledby="editorname"
      >
        <div className="sheet">
          <button
            className="close"
            aria-label={t("Close", "إغلاق")}
            onClick={close}
          >
            <X />
          </button>
          {searching && (
            <>
              <h2 id="editorname">
                {t("Search workspace", "بحث في مساحة العمل")}
              </h2>
              <div className="search">
                <Search />
                <input
                  autoFocus
                  aria-label={t("Search everything", "بحث")}
                  value={keyword}
                  onChange={(e) => search(e.target.value)}
                  placeholder={t(
                    "Pages, leads, tasks or opportunities",
                    "صفحات وعملاء ومهام وفرص",
                  )}
                />
              </div>
              <div className="results">
                {!keyword&&<div className="launch"><button onClick={()=>open(task())}><Plus size={15}/>{addTask}</button><button onClick={()=>open(lead())}><UserPlus size={15}/>{addLead}</button></div>}
                {jump.map(({id,icon:Icon,label})=><button key={id} onClick={()=>{close();go(id)}}><Icon size={17}/><span>{label}</span><small>↗</small></button>)}
                {relevant.map((x) => (
                  <button key={x.id} onClick={() => open(x)}>
                    <span>{x.title}</span>
                    {badge(x.stage)}
                  </button>
                ))}
                {matchesNotion.map((x,j)=><button key={"notion-"+j} onClick={()=>{close();showBoard("all",x.title)}}>
                  <Columns3 size={17}/><span dir="auto">{x.title}</span><small>Notion</small>
                </button>)}
                {related.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      close();
                      notice(n);
                    }}
                  >
                    <span>{n.title[i]}</span>
                    <small>{countries[n.country].name[i]}</small>
                  </button>
                ))}
                {!matchesNotion.length && !jump.length && !relevant.length && !related.length && (
                  <p>{t("No results", "لا توجد نتائج")}</p>
                )}
              </div>
            </>
          )}
          {draft && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                store(draft);
              }}
            >
              <div className="editKicker">
                {draft.kind === "lead" ? <ContactRound /> : <SquareCheckBig />}
                {draft.kind === "lead"
                  ? t("Lead tracking", "تتبع العملاء")
                  : t("Workflow", "سير العمل")}
              </div>
              <h2 id="editorname">
                {editMode
                  ? draft.kind === "lead"
                    ? t("Edit lead", "تعديل العميل")
                    : t("Edit task", "تعديل المهمة")
                  : draft.kind === "lead"
                    ? addLead
                    : addTask}
              </h2>
              {input(
                "title",
                draft.kind === "lead"
                  ? t("Company *", "الشركة *")
                  : t("Task name *", "اسم المهمة *"),
                "text",
                draft.kind === "lead"
                  ? t("Company or organization", "الشركة أو الجهة")
                  : t("What needs to get done?", "ما المطلوب إنجازه؟"),
                true,
              )}
              {matchName && (
                <p className="warn">
                  {t("Company already listed", "الشركة مسجلة من قبل")} ·{" "}
                  {stageName[matchName.stage][i]}
                </p>
              )}
              <div className="formGrid">
                {draft.kind === "lead" ? (
                  <>
                    {input(
                      "contact",
                      t("Contact person", "جهة الاتصال"),
                      "text",
                      "",
                      false,
                      120,
                    )}
                    {pick("country", t("Country", "الدولة"), [
                      ["", t("Unspecified", "غير محدد")],
                      ...Object.entries(countries).map(([id, c]) => [
                        id,
                        c.name[i],
                      ]),
                      ["other", t("Other", "أخرى")],
                    ])}
                    {input(
                      "email",
                      t("Work email", "البريد المهني"),
                      "email",
                      "",
                      false,
                      255,
                    )}
                    {input("phone", t("Phone", "الهاتف"), "tel", "", false, 50)}
                    {pick("currency",t("Deal currency","عملة الصفقة"),currencies.map(c=>[c,c]))}
                    {(["dealValue","commissionPct","directCost","probability"] as const).map((key,j)=>
                      <label key={key}>{[t("Contract value","قيمة العقد"),t("Commission %","العمولة ٪"),t("Direct costs","التكاليف المباشرة"),t("Win probability %","احتمال الفوز ٪")][j]}
                        <input type="number" min="0" max={j%2?100:9999999999} step="0.001" value={draft[key]??""}
                          onChange={e=>{setDraft({...draft,currency:draft.currency??"SAR",[key]:e.target.value});}}/>
                      </label>)}

                    {input(
                      "source",
                      t("Source", "المصدر"),
                      "text",
                      "",
                      false,
                      255,
                    )}
                  </>
                ) : (
                  <>
                    {pick("leadId", t("Linked lead", "العميل المرتبط"), [
                      ["", t("No linked lead", "بدون عميل")],
                      ...records
                        .filter(
                          (r) =>
                            r.kind === "lead" &&
                            (!r.archived || r.id === draft.leadId),
                        )
                        .map((x) => [x.id, x.title]),
                    ])}
                    {pick("priority", t("Priority", "الأولوية"), [
                      ["low", t("Low", "منخفضة")],
                      ["normal", t("Normal", "عادية")],
                      ["high", t("High", "عالية")],
                    ])}
                  </>
                )}
                {pick(
                  "stage",
                  t("Stage", "المرحلة"),
                  (draft.kind === "lead" ? stages : steps).map((k) => [
                    k,
                    stageName[k][i],
                  ]),
                )}
                {pick("owner",t("Owner","المسؤول"),[["",t("Unassigned","دون مسؤول")],...Array.from(new Set(["Zakaria","Said","Aymen",draft.owner])).filter(Boolean).map(x=>[x,x])])}
                {input(
                  "due",
                  draft.kind === "lead"
                    ? t("Follow-up date", "تاريخ المتابعة")
                    : t("Due date", "الموعد النهائي"),
                  "date",
                )}
              </div>
              {draft.kind === "lead" &&
                input(
                  "action",
                  t("Next action", "الإجراء التالي"),
                  "text",
                  t(
                    "e.g. Confirm training requirements",
                    "مثال تأكيد احتياجات التدريب",
                  ),
                  false,
                  180,
                )}
              <label>
                {t("Notes", "ملاحظات")}
                <textarea
                  rows={3}
                  maxLength={5000}
                  value={draft.notes}
                  onChange={(e) => changeField("notes", e.target.value)}
                />
              </label>
              {editMode && (
                <details>
                  <summary>
                    {t("Activity", "النشاط")} · {draft.history.length}
                  </summary>
                  {draft.history.map((h) => (
                    <p className="fine" key={h.when}>
                      {action(h.event)} · {h.by} ·{" "}
                      {new Date(h.when).toLocaleString(t("en-GB", "ar"), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  ))}
                </details>
              )}
              {editMode && draft.kind === "lead" && !draft.archived && (
                <div className="relations">
                  <b>
                    {t("Linked tasks", "المهام المرتبطة")} · {linked.length}
                  </b>
                  {linked.map((x) => (
                    <button
                      type="button"
                      key={x.id}
                      onClick={() => openLinked(x)}
                    >
                      {x.title}
                      {badge(x.stage)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="linkBtn"
                    onClick={() =>
                      openLinked({
                        ...task(),
                        leadId: draft.id,
                        owner: draft.owner,
                      })
                    }
                  >
                    <Plus />
                    {t("Add linked task", "إضافة مهمة مرتبطة")}
                  </button>
                </div>
              )}
              {failure && <p role="alert">{failure}</p>}
              <div className="footerBtns">
                {editMode && (
                  <button
                    type="button"
                    className="quietBtn"
                    disabled={pending}
                    onClick={() =>
                      store({ ...draft, archived: !draft.archived })
                    }
                  >
                    {draft.archived ? <RotateCcw /> : <Archive />}
                    {draft.archived
                      ? t("Restore", "استعادة")
                      : t("Archive", "أرشفة")}
                  </button>
                )}
                <button type="button" className="secondary" onClick={close}>
                  {t("Cancel", "إلغاء")}
                </button>
                <button type="submit" disabled={pending} className="primary">
                  {pending
                    ? t("Saving…", "جار الحفظ…")
                    : editMode
                      ? t("Save changes", "حفظ التغييرات")
                      : draft.kind === "lead"
                        ? t("Save lead", "حفظ العميل")
                        : t("Save task", "حفظ المهمة")}
                </button>
              </div>
            </form>
          )}
        </div>
      </dialog>
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
