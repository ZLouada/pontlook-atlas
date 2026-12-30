import { getDb } from "@/db";
import { work } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { validate, type Input, type Stamp } from "@/lib/work";
import { headers } from "next/headers";
export const dynamic = "force-dynamic";
const result = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const decode = ({ payload, ...rest }: typeof work.$inferSelect) =>
  ({ ...rest, ...JSON.parse(payload) }) as Input & Stamp;
async function actor() {
  if (process.env.NODE_ENV === "development") return "Preview";
  const encoded = (await headers()).get("x-atlas-member");
  if (!encoded) return null;
  return decodeURIComponent(encoded).split("@")[0].slice(0, 80);
}
export async function GET() {
  const name = await actor();
  if (!name) return result({}, 401);
  const rows = await getDb().select().from(work).orderBy(desc(work.updated));
  return result({ items: rows.map(decode), name });
}
export async function POST(req: Request) {
  const name = await actor();
  if (
    !name ||
    req.headers.get("x-atlas-write") !== "1" ||
    req.headers.get("content-type") !== "application/json" ||
    ["cross-site", "same-site"].includes(
      req.headers.get("sec-fetch-site") || "",
    )
  )
    return result({}, 403);
  const raw = await req.text();
  if (raw.length > 12000) return result({}, 413);
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return result({}, 400);
  }
  const parsed = validate.safeParse(data);
  if (!parsed.success) return result({}, 400);
  const db = getDb();
  const body = parsed.data;
  if (body.kind === "task" && body.leadId) {
    const [ref] = await db.select().from(work).where(eq(work.id, body.leadId));
    if (!ref || ref.kind !== "lead") return result({}, 400);
  }
  if (
    data.id !== undefined &&
    (typeof data.id !== "string" || !Number.isInteger(data.revision))
  )
    return result({}, 400);
  const [prev] = data.id
    ? await db.select().from(work).where(eq(work.id, data.id))
    : [];
  if (
    data.id &&
    (!prev || prev.revision !== data.revision || prev.kind !== body.kind)
  )
    return result({}, 409);
  const old = prev ? decode(prev) : null;
  const now = Date.now();
  const event = !old
    ? "created"
    : old.archived !== body.archived
      ? body.archived
        ? "archived"
        : "restored"
      : old.stage !== body.stage
        ? body.stage
        : old.due !== body.due
          ? "scheduled"
          : "edited";
  const history = [
    { by: name, when: now, event },
    ...(old?.history ?? []),
  ].slice(0, 35);
  const values = {
    payload: JSON.stringify({ ...body, history }),
    updated: now,
    revision: (old?.revision || 0) + 1,
  };
  const rows = prev
    ? await db
        .update(work)
        .set(values)
        .where(and(eq(work.id, prev.id), eq(work.revision, prev.revision)))
        .returning()
    : await db
        .insert(work)
        .values({
          ...values,
          created: now,
          id: crypto.randomUUID(),
          kind: body.kind,
        })
        .returning();
  if (!rows.length) return result({}, 409);
  return result(decode(rows[0]));
}
