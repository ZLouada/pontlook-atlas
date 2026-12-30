import { getDb } from "@/db";
import { requests } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { valid } from "@/lib/atlas";
export const dynamic = "force-dynamic";
const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const writable = (r: Request) =>
  r.headers.get("x-atlas-write") === "1" &&
  r.headers.get("content-type") === "application/json" &&
  !["cross-site", "same-site"].includes(r.headers.get("sec-fetch-site") || "");
export async function GET() {
  return result(
    await getDb().select().from(requests).orderBy(desc(requests.created)),
  );
}
export async function POST(req: Request) {
  if (!writable(req)) return result({}, 403);
  const x = await req.json().catch(() => null);
  if (!valid(x)) return result({}, 400);
  const { team, country, city, topic, language, format, month, seats } = x;
  const row = {
    team: team.trim(),
    country,
    city: city.trim(),
    topic,
    language,
    format,
    month,
    seats,
    created: Date.now(),
    id: crypto.randomUUID(),
  };
  await getDb().insert(requests).values(row);
  return result(row, 201);
}
export async function DELETE(req: Request) {
  if (!writable(req)) return result({}, 403);
  const id = ((await req.json().catch(() => null)) as { id?: unknown } | null)
    ?.id;
  if (typeof id !== "string" || id.length !== 36) return result({}, 400);
  await getDb().delete(requests).where(eq(requests.id, id));
  return result({ ok: true });
}
