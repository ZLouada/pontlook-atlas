CREATE TABLE `atlas_work` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL,
	`revision` integer NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL
);
