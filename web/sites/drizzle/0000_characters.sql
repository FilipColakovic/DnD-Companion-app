CREATE TABLE `characters` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`revision` text NOT NULL,
	`payload` text,
	PRIMARY KEY(`owner`, `id`)
);
