CREATE TABLE `roster_entry` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`position` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `poll` ADD `pin` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `poll` ADD `management_key_hash` text DEFAULT '' NOT NULL;