CREATE TABLE `mobile_search_history` (
	`id` text PRIMARY KEY NOT NULL,
	`device` text NOT NULL,
	`original_query` text NOT NULL,
	`normalized_query` text NOT NULL,
	`recipe_id` text NOT NULL,
	`recipe_title` text NOT NULL,
	`outcome` text NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mobile_search_history_device_time` ON `mobile_search_history` (`device`,`created_at`);--> statement-breakpoint
CREATE INDEX `mobile_search_history_expiry` ON `mobile_search_history` (`expires_at`);