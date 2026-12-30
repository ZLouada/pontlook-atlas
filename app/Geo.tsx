"use client";
import { useRef, useState, useEffect } from "react";
import { countries } from "@/lib/atlas";
import {
  Plus,
  Minus,
  LocateFixed,
  Layers,
  Info,
  CalendarRange,
  X,
  Pause,
  Play,
  FileText,
  Users,
} from "lucide-react";
const project = (lon: number, lat: number) => [
  ((lon - 22.5) * 2560) / 56.25,
  2048 - (Math.asinh(Math.tan((lat * Math.PI) / 180)) * 8192) / Math.PI,
];
const other: [number, number, string, string][] = [
  [54, 29.65, "Iran", "إيران"],
  [42.8, 15.4, "Yemen", "اليمن"],
  [43, 32.1, "Iraq", "العراق"],
  [33, 26, "Egypt", "مصر"],
  [36.8, 20.8, "Red Sea", "البحر الأحمر"],
  [61.7, 17.05, "Arabian Sea", "بحر العرب"],
  [53.25, 26.85, "Arabian Gulf", "الخليج العربي"],
  [36.7, 31.7, "Jordan", "الأردن"],
  [31.3, 17.7, "Sudan", "السودان"],
];
type Props = {
  ar: boolean;
  country: string;
  counts: Record<string, number>;
  choose: (id: string) => void;
  info: () => void;
  demand: boolean;
  setDemand: (v: boolean) => void;
  day: number;
  setDay: (v: number) => void;
  highlight: string;
};
export default function Geo({
  ar,
  country,
  counts,
  choose,
  info,
  demand,
  setDemand,
  day,
  setDay,
  highlight,
}: Props) {
  const map = useRef<HTMLDivElement>(null),
    drag = useRef<number[]>([]),
    [size, setSize] = useState([950, 700]),
    [camera, setCamera] = useState([1, 0, 0]),
    [layer, setLayer] = useState(true),
    [timeline, setTimeline] = useState(false),
    [run, play] = useState(false),
    [moving, setMoving] = useState(false);
  const t = (en: string, arabic: string) => (ar ? arabic : en),
    [w, h] = size,
    small = w < 650;
  const [z, dx, dy] = camera,
    [tilt, pitch] = useState(false);
  const center = project(small ? 51.05 : 48, small ? 24.72 : 23.9);
  const unit =
      Math.min(w / (small ? 20.0 : 29.5), h / (small ? 19.25 : 24.5)) / 45.51,
    scale = unit * z;
  const sx = scale * (tilt ? (small ? 1.025 : 1.09) : 1),
    sy = scale * (tilt ? 0.82 : 1),
    left = w * 0.5 - center[0] * sx + dx,
    top = h * 0.5 - center[1] * sy + dy;
  useEffect(() => {
    const observer = new ResizeObserver(([r]) => {
      setSize([r.contentRect.width, r.contentRect.height]);
      setCamera([1, 0, 0]);
    });
    observer.observe(map.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!run) return;
    const timeout = setTimeout(() => {
      if (day >= 29) play(false);
      else setDay(day + 1);
    }, 520);
    return () => clearTimeout(timeout);
  }, [run, day, setDay]);
  function adjust(a: number, x: number, y: number) {
    const limit = (v: number, b: number) => Math.min(b, Math.max(-b, v));
    setCamera([
      a,
      limit(
        x,
        Math.min(
          w * 0.32 * a,
          (2560 - center[0]) * unit * a -
            w / 2 +
            Math.max(0, w / 2 - 900 * unit),
        ),
      ),
      Math.max(
        h / 2 - (2048 - center[1]) * unit * a * (tilt ? 0.82 : 1),
        Math.min(y, center[1] * unit * a * (tilt ? 0.82 : 1) - h / 2),
      ),
    ]);
  }
  function zoom(amount: number) {
    const next = Math.min(3.5, Math.max(1, z * amount));
    adjust(next, (dx * next) / z, (dy * next) / z);
  }
  function reset() {
    setCamera([1, 0, 0]);
    choose("");
  }
  const pos = (x: number, y: number) => {
    const [px, py] = project(x, y);
    return { left: left + px * sx, top: top + py * sy };
  };
  return (
    <div className="geo" ref={map} dir="ltr">
      <div
        className={"geoContent " + (moving ? "moving" : "")}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          drag.current = [e.clientX, e.clientY, dx, dy];
          e.currentTarget.setPointerCapture(e.pointerId);
          setMoving(true);
        }}
        onPointerMove={(e) => {
          if (
            !e.currentTarget.hasPointerCapture(e.pointerId) ||
            !drag.current.length
          )
            return;
          let [a, b, c, d] = drag.current;
          adjust(z, c + e.clientX - a, d + e.clientY - b);
        }}
        onLostPointerCapture={() => {
          setMoving(false);
          drag.current = [];
        }}
      >
        <div
          className="terrain"
          style={{
            left,
            top,
            width: 2560 * sx,
            height: 2048 * sy,
            backgroundImage:
              "url(/" + (tilt ? "tilt" : layer ? "relief" : "plain") + ".webp)",
          }}
        />
        <div className="shade" />
        {other.map(([x, y, en, arabic], i) =>
          pos(x, y).left < 52 ||
          pos(x, y).left > w - 53 ||
          pos(x, y).top < 15 ||
          pos(x, y).top > h - 15 ? null : (
            <span
              key={en}
              style={pos(x, y)}
              className={"land " + ([4, 5, 6].includes(i) ? "sea s" + i : "")}
            >
              {t(en, arabic)}
            </span>
          ),
        )}
        {Object.entries(countries).map(([id, c]) => {
          const num = counts[id] || 0;
          return (
            <button
              key={id}
              className={
                "marker m" +
                id +
                (num ? " has" : "") +
                (id === country ? " picked" : "") +
                (highlight === id ? " emphasis" : "")
              }
              style={pos(c.xy[0], c.xy[1])}
              onClick={() => choose(id === country ? "" : id)}
              aria-pressed={id === country}
              aria-label={c.name[Number(ar)] + " · " + num}
            >
              <span className="pin">{num || ""}</span>
              <span className="place">{c.name[Number(ar)]}</span>
            </button>
          );
        })}
      </div>
      <div className="switch" dir={ar ? "rtl" : "ltr"}>
        <button
          className={!demand ? "on" : ""}
          onClick={() => setDemand(false)}
        >
          <FileText />
          {t("Opportunities", "الفرص")}
        </button>
        <button
          className={demand ? "on" : ""}
          onClick={() => {
            play(false);
            setTimeline(false);
            setDay(29);
            setDemand(true);
          }}
        >
          <Users />
          {t("Seat demand", "الطلب على المقاعد")}
        </button>
      </div>
      <div className="tools">
        <button
          title={t("Oblique terrain", "عرض التضاريس المائل")}
          aria-pressed={tilt}
          onClick={() => {
            pitch(!tilt);
            setLayer(true);
            setCamera([1, 0, 0]);
          }}
        >
          {tilt ? "2D" : "3D"}
        </button>
        <button
          title={t("Toggle terrain", "تغيير التضاريس")}
          onClick={() => {
            pitch(false);
            setLayer(!layer);
          }}
          aria-pressed={layer}
        >
          <Layers />
        </button>
        <div className="zooms">
          <button
            title={t("Zoom in", "تكبير")}
            onClick={() => zoom(1.32)}
            disabled={z >= 3.5}
          >
            <Plus />
          </button>
          <button
            title={t("Zoom out", "تصغير")}
            onClick={() => zoom(0.76)}
            disabled={z === 1}
          >
            <Minus />
          </button>
        </div>
        <button title={t("Reset map", "إعادة ضبط الخريطة")} onClick={reset}>
          <LocateFixed />
        </button>
      </div>
      <div className="legend" dir={ar ? "rtl" : "ltr"}>
        <i />
        {demand
          ? t("Requested seats", "مقاعد مطلوبة")
          : t("Opportunity groups", "مجموعات الفرص")}
        <i className="hollow" />
        {t("No records", "لا توجد بيانات")}
      </div>
      <button className="credit" onClick={info}>
        <Info size={14} />
        {t("Sources", "المصادر")}
      </button>
      {!demand &&
        (!timeline ? (
          <button className="time" onClick={() => setTimeline(true)}>
            <CalendarRange />
            {t("Timeline", "الخط الزمني")}
          </button>
        ) : (
          <div className="time openTime">
            <button
              aria-label={t("Play or pause", "تشغيل أو إيقاف")}
              onClick={() => {
                if (day === 29) setDay(16);
                play(!run);
              }}
            >
              {run ? <Pause /> : <Play />}
            </button>
            <span>
              {day} {t("Dec", "ديسمبر")}
            </span>
            <input
              aria-label={t("Publication date", "تاريخ النشر")}
              type="range"
              min={16}
              max={29}
              value={day}
              onChange={(e) => {
                play(false);
                setDay(+e.target.value);
              }}
            />
            <button
              title={t("Close", "إغلاق")}
              onClick={() => {
                setTimeline(false);
                play(false);
                setDay(29);
              }}
            >
              <X />
            </button>
          </div>
        ))}
    </div>
  );
}
