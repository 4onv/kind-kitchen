import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Only signed-device identifiers and keyed IP hashes enter quota keys. No recipes or tokens.
export const mobileUsage = sqliteTable("mobile_usage", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("mobile_usage_expiry").on(table.expiresAt)]);
