import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Only signed-device identifiers and keyed IP hashes enter quota keys. No tokens.
export const mobileUsage = sqliteTable("mobile_usage", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("mobile_usage_expiry").on(table.expiresAt)]);

// Query hashes address strictly validated recipe guides; never store original queries or keys.
export const mobileRecipeCache = sqliteTable("mobile_recipe_cache", {
  key: text("key").primaryKey(),
  recipeJson: text("recipe_json"),
  expiresAt: integer("expires_at").notNull(),
  leaseOwner: text("lease_owner"),
  leaseUntil: integer("lease_until").notNull(),
}, (table) => [index("mobile_recipe_cache_expiry").on(table.expiresAt)]);
