CREATE TABLE `mobile_recipe_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`recipe_json` text,
	`expires_at` integer NOT NULL,
	`lease_owner` text,
	`lease_until` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mobile_recipe_cache_expiry` ON `mobile_recipe_cache` (`expires_at`);