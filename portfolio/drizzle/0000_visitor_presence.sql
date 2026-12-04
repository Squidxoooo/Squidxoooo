CREATE TABLE `visits` (
	`session` text PRIMARY KEY NOT NULL,
	`place` text,
	`source` text NOT NULL,
	`arrived` integer NOT NULL,
	`last_seen` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `visits_last_seen` ON `visits` (`last_seen`);--> statement-breakpoint
CREATE INDEX `visits_arrived` ON `visits` (`arrived`);