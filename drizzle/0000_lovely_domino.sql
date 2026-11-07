CREATE TABLE `mobile_usage` (
	`key` text PRIMARY KEY NOT NULL,
	`count` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mobile_usage_expiry` ON `mobile_usage` (`expires_at`);