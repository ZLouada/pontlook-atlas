export type Pair = [string, string];
export const countries: Record<
  string,
  { name: Pair; xy: number[]; cities: string[] }
> = {
  SA: {
    name: ["Saudi Arabia", "السعودية"],
    xy: [44.5, 23.6],
    cities: ["Riyadh", "Jeddah", "Dammam", "Khobar", "Mecca"],
  },
  OM: {
    name: ["Oman", "عُمان"],
    xy: [56.4, 20.2],
    cities: ["Muscat", "Salalah", "Sohar"],
  },
  AE: {
    name: ["UAE", "الإمارات"],
    xy: [54.9, 24.15],
    cities: ["Dubai", "Abu Dhabi", "Sharjah"],
  },
  KW: {
    name: ["Kuwait", "الكويت"],
    xy: [47.65, 29.35],
    cities: ["Kuwait City"],
  },
  QA: { name: ["Qatar", "قطر"], xy: [51.22, 25.26], cities: ["Doha"] },
  BH: { name: ["Bahrain", "البحرين"], xy: [50.55, 26.08], cities: ["Manama"] },
};
export const topics: Record<string, Pair> = {
  general: ["Training & development", "التدريب والتطوير"],
  lead: ["Leadership", "القيادة"],
  train: ["Train the trainer", "تدريب المدربين"],
  ai: ["Applied AI", "الذكاء الاصطناعي التطبيقي"],
  cyber: ["Cybersecurity", "الأمن السيبراني"],
  safety: ["Health & safety", "الصحة والسلامة"],
  project: ["Project management", "إدارة المشاريع"],
  sales: ["Sales", "المبيعات"],
  digital: ["Digital skills", "المهارات الرقمية"],
};
export const industries: Record<string, Pair> = {
  social: ["Social services", "الخدمات الاجتماعية"],
  environment: ["Environment", "البيئة"],
  energy: ["Energy", "الطاقة"],
  community: ["Community development", "تنمية المجتمع"],
};
export type Entry = {
  id: string;
  team: string;
  country: string;
  city: string;
  topic: string;
  language: string;
  format: string;
  month: string;
  seats: number;
  created: number;
};
export function valid(input: unknown): input is Entry {
  const x = input as Entry;
  if (!x || typeof x !== "object") return false;
  const now = new Date().toISOString().slice(0, 7);
  return (
    typeof x.team === "string" &&
    x.team.trim().length >= 2 &&
    x.team.length <= 65 &&
    typeof x.country === "string" &&
    Object.hasOwn(countries, x.country) &&
    typeof x.topic === "string" &&
    Object.hasOwn(topics, x.topic) &&
    ["ar", "en"].includes(x.language) &&
    ["onsite", "remote"].includes(x.format) &&
    typeof x.city === "string" &&
    x.city.length <= 55 &&
    (x.format === "remote" ? x.city === "" : x.city.trim().length >= 2) &&
    typeof x.month === "string" &&
    /^20\d\d-(0[1-9]|1[0-2])$/.test(x.month) &&
    x.month >= now &&
    Number.isInteger(x.seats) &&
    x.seats > 0 &&
    x.seats <= 1000
  );
}
export const normalize = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export function match(list: Entry[]) {
  const sets = new Map<string, Entry[]>();
  for (const row of list) {
    const key = JSON.stringify([
      row.topic,
      row.month,
      row.language,
      row.format,
      ...(row.format === "onsite" ? [row.country, normalize(row.city)] : []),
    ]);
    sets.set(key, [...(sets.get(key) || []), row]);
  }
  return Array.from(sets, ([key, items]) => {
    const total = items.reduce((a, b) => a + b.seats, 0),
      teams = new Set(items.map((i) => normalize(i.team))).size;
    const expired = items[0].month < new Date().toISOString().slice(0, 7);
    return {
      key,
      items,
      total,
      teams,
      expired,
      ready: !expired && teams >= 2 && total >= 8,
    };
  }).sort(
    (a, b) =>
      Number(b.ready) - Number(a.ready) ||
      a.items[0].month.localeCompare(b.items[0].month),
  );
}
