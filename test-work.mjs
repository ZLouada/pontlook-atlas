import assert from "node:assert/strict";
import { validate, localDay, formatCSV, dueNow, closed } from "./lib/work.ts";
const day = "2026-12-30";
const base = { title: "Test", owner: "", due: day, notes: "", archived: false };
const lead = {
  ...base,
  kind: "lead",
  stage: "new",
  country: "",
  contact: "",
  email: "",
  phone: "",
  action: "",
  source: "Manual",
  notice: null,
};
const task = {
  ...base,
  kind: "task",
  stage: "todo",
  priority: "normal",
  leadId: "",
};
for (const item of [task, lead]) {
  assert.equal(validate.safeParse(item).success, true);
  assert.equal(dueNow(item, day), true);
  assert.equal(dueNow({ ...item, due: "2027-01-01" }, day), false);
  assert.equal(dueNow({ ...item, archived: true }, day), false);
  for (const bad of [
    { title: "  " },
    { due: "2026-02-30" },
    { stage: "unknown" },
  ])
    assert.equal(validate.safeParse({ ...item, ...bad }).success, false);
}
for (const stage of ["blocked", "lost", "won"])
  assert.equal(dueNow({ ...lead, stage }, day), false);
assert.equal(closed({ ...task, stage: "done" }), true);
assert.equal(validate.safeParse({ ...lead, email: "invalid" }).success, false);
assert.equal(validate.safeParse({ ...task, leadId: "invalid" }).success, false);
assert.equal(localDay(new Date("2026-12-30T12:15:00Z")), day);
assert.equal(localDay(new Date("2026-07-01T23:15:00Z")), "2026-07-02");
assert.equal(formatCSV([["=4", 'a"b']]), '\ufeff"\'=4","a""b"');
console.log("Atlas workflow checks passed");
