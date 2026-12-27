CREATE TABLE `podcast_comment_pins` (
	`podcast_id` char(36) NOT NULL,
	`comment_id` char(36) NOT NULL,
	CONSTRAINT `podcast_comment_pins_podcast_id` PRIMARY KEY(`podcast_id`)
);
--> statement-breakpoint
ALTER TABLE `podcast_comment_pins` ADD CONSTRAINT `podcast_comment_pins_podcast_id_podcasts_id_fk` FOREIGN KEY (`podcast_id`) REFERENCES `podcasts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_comment_pins` ADD CONSTRAINT `podcast_comment_pins_comment_fk` FOREIGN KEY (`comment_id`,`podcast_id`) REFERENCES `comments`(`id`,`podcast_id`) ON DELETE cascade ON UPDATE no action;