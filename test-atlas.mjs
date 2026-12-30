import { valid, match } from "./lib/atlas.ts";
import assert from "node:assert/strict";
const sample = {
  team: "Alpha",
  country: "AE",
  topic: "lead",
  month: "2099-01",
  city: "Dubai",
  seats: 4,
  format: "onsite",
  language: "en",
};
const b = { ...sample, team: "Beta" };
assert(valid(sample));
assert(!valid({ ...sample, seats: 1.5 }));
assert(!valid({ ...sample, country: "ZZ" }));
assert(!valid({ ...sample, month: "1999-01" }));
assert(!valid({ ...sample, city: "" }));
assert(!match([sample])[0].ready);
assert(!match([sample, { ...sample, team: " ALPHA " }])[0].ready);
assert(!match([sample, { ...b, seats: 3 }])[0].ready);
assert(match([sample, { ...b, city: " dubai " }])[0].ready);
for (const patch of [
  { city: "Abu Dhabi" },
  { country: "SA" },
  { month: "2099-05" },
  { topic: "ai" },
  { language: "ar" },
  { format: "remote", city: "" },
]) {
  assert.equal(match([sample, { ...b, ...patch }]).length, 2);
}
assert(
  match([
    { ...sample, format: "remote", city: "" },
    { ...b, format: "remote", city: "", country: "OM" },
  ])[0].ready,
);
console.log("16 cohort and validation checks passed");
