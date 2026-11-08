CREATE TABLE `mobile_recipe_images` (
	`key` text PRIMARY KEY NOT NULL,
	`object_key` text,
	`mime_type` text,
	`lease_owner` text,
	`lease_until` integer DEFAULT 0 NOT NULL,
	`retry_at` integer DEFAULT 0 NOT NULL,
	`error_message` text
);
