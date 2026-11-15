CREATE TABLE `response` (
	`roster_entry_id` text PRIMARY KEY,
	`rows` text NOT NULL,
	`time_zone` text NOT NULL,
	`first_submitted_at` integer NOT NULL,
	`last_changed_at` integer NOT NULL,
	CONSTRAINT `fk_response_roster_entry_id_roster_entry_id_fk` FOREIGN KEY (`roster_entry_id`) REFERENCES `roster_entry`(`id`) ON DELETE CASCADE
);
