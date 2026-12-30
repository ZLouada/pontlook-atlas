import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const requests = sqliteTable("atlas_requests", {
  id: text("id").primaryKey(),
  team: text("team").notNull(),
  country: text("country").notNull(),
  city: text("city").notNull(),
  topic: text("topic").notNull(),
  language: text("language").notNull(),
  format: text("format").notNull(),
  month: text("month").notNull(),
  seats: integer("seats").notNull(),
  created: integer("created").notNull(),
});
export const work = sqliteTable("atlas_work", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  payload: text("payload").notNull(),
  revision: integer("revision").notNull(),
  created: integer("created").notNull(),
  updated: integer("updated").notNull(),
});
