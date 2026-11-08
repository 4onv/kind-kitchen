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

// Successful searches only, scoped to a signed installation. No audio or transcripts.
export const mobileSearchHistory = sqliteTable("mobile_search_history", {
  id: text("id").primaryKey(),
  device: text("device").notNull(),
  originalQuery: text("original_query").notNull(),
  normalizedQuery: text("normalized_query").notNull(),
  recipeId: text("recipe_id").notNull(),
  recipeTitle: text("recipe_title").notNull(),
  outcome: text("outcome").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("mobile_search_history_device_time").on(table.device, table.createdAt), index("mobile_search_history_expiry").on(table.expiresAt)]);

// Generated dish files live in R2; D1 coordinates one generator for each exact recipe.
export const mobileRecipeImages = sqliteTable("mobile_recipe_images", {
  key: text("key").primaryKey(),
  objectKey: text("object_key"),
  mimeType: text("mime_type"),
  leaseOwner: text("lease_owner"),
  leaseUntil: integer("lease_until").notNull().default(0),
  retryAt: integer("retry_at").notNull().default(0),
  errorMessage: text("error_message"),
});
