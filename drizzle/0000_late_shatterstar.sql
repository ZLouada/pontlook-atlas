CREATE TABLE `atlas_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`team` text NOT NULL,
	`country` text NOT NULL,
	`city` text NOT NULL,
	`topic` text NOT NULL,
	`language` text NOT NULL,
	`format` text NOT NULL,
	`month` text NOT NULL,
	`seats` integer NOT NULL,
	`created` integer NOT NULL
);
