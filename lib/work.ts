import { z } from "zod";
export const stages = [
  "new",
  "contacted",
  "qualified",
  "proposal",
  "won",
  "lost",
  "blocked",
] as const;
export const steps = ["todo", "doing", "done"] as const;
export const stageName: Record<string, [string, string]> = {
  new: ["New", "جديد"],
  contacted: ["Contacted", "تم التواصل"],
  qualified: ["Qualified", "مؤهّل"],
  proposal: ["Proposal sent", "تم تقديم العرض"],
  won: ["Won", "فوز"],
  lost: ["Lost", "خسارة"],
  blocked: ["Do not contact", "عدم التواصل"],
  todo: ["To do", "للإنجاز"],
  doing: ["In progress", "قيد الإنجاز"],
  done: ["Done", "مكتمل"],
};
const date = z
  .string()
  .refine(
    (x) =>
      !x ||
      (/^\d{4}-\d\d-\d\d$/.test(x) &&
        Number.isFinite(Date.parse(x)) &&
        new Date(x).toISOString().slice(0, 10) === x),
  );
const base = z.object({
  title: z.string().trim().min(1).max(160),
  owner: z.string().trim().max(80),
  due: date,
  notes: z.string().max(5000),
  archived: z.boolean(),
});
export const currencies=["SAR","AED","MAD","USD","QAR","KWD","BHD","OMR"] as const;
const amount=z.string().regex(/^(?:[0-9]{1,10}(?:\.[0-9]{1,3})?)?$/);
const percent=amount.refine(x=>Number(x)<=100);
const lead = base.extend({
  currency:z.enum(currencies).optional(),
  dealValue:amount.optional(),
  commissionPct:percent.optional(),
  directCost:amount.optional(),
  probability:percent.optional(),
  kind: z.literal("lead"),
  stage: z.enum(stages),
  country: z.string().max(60),
  contact: z.string().trim().max(120),
  email: z.union([z.string().trim().email().max(255), z.literal("")]),
  phone: z.string().trim().max(50),
  action: z.string().max(180),
  source: z.string().trim().max(255),
  notice: z.number().int().min(0).max(999999).nullable(),
});
const task = base.extend({
  kind: z.literal("task"),
  stage: z.enum(steps),
  leadId: z.union([z.string().uuid(), z.literal("")]),
  priority: z.enum(["low", "normal", "high"]),
});
export const validate = z.discriminatedUnion("kind", [lead, task]);
export type Input = z.infer<typeof validate>;
export type Lead = z.infer<typeof lead>;
export type Task = z.infer<typeof task>;
export type Stamp = {
  id: string;
  revision: number;
  created: number;
  updated: number;
  history: { when: number; event: string; by: string }[];
};
export type Item = Input & Stamp;
export const closed = (row: Input) =>
  ["blocked", "won", "lost", "done"].includes(row.stage) || row.archived;
export const dueNow = (row: Input, day: string) =>
  !closed(row) && !!row.due && row.due <= day;
export const localDay = (d: Date) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
export const formatCSV = (rows: unknown[][]) =>
  "\ufeff" +
  rows
    .map((row) =>
      row
        .map((v) => {
          const s = String(v ?? "");
          return (
            '"' +
            (/^\s*[=\-+@]/.test(s) ? "'" : "") +
            s.replaceAll('"', '""') +
            '"'
          );
        })
        .join(","),
    )
    .join("\r\n");
