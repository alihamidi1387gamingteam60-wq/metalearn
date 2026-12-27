CREATE TABLE `comments` (
	`id` char(36) NOT NULL,
	`podcast_id` char(36),
	`article_id` char(36),
	`course_id` char(36),
	`parent_id` char(36),
	`author_id` char(36) NOT NULL,
	`body` text NOT NULL,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`reviewed_by` char(36),
	`reviewed_at` datetime(3),
	`rejection_reason` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `comments_id` PRIMARY KEY(`id`),
	CONSTRAINT `comments_id_podcast_unique` UNIQUE(`id`,`podcast_id`),
	CONSTRAINT `comments_id_article_unique` UNIQUE(`id`,`article_id`),
	CONSTRAINT `comments_id_course_unique` UNIQUE(`id`,`course_id`),
	CONSTRAINT `comments_target_check` CHECK((`comments`.`podcast_id` IS NOT NULL) + (`comments`.`article_id` IS NOT NULL) + (`comments`.`course_id` IS NOT NULL) = 1),
	CONSTRAINT `comments_future_targets_disabled_check` CHECK(`comments`.`article_id` IS NULL AND `comments`.`course_id` IS NULL),
	CONSTRAINT `comments_parent_not_self_check` CHECK(`comments`.`parent_id` IS NULL OR `comments`.`parent_id` <> `comments`.`id`),
	CONSTRAINT `comments_body_length_check` CHECK(CHAR_LENGTH(TRIM(`comments`.`body`)) BETWEEN 1 AND 5000)
);
--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_podcast_id_podcasts_id_fk` FOREIGN KEY (`podcast_id`) REFERENCES `podcasts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_author_id_users_id_fk` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_reviewed_by_users_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_parent_podcast_fk` FOREIGN KEY (`parent_id`,`podcast_id`) REFERENCES `comments`(`id`,`podcast_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_parent_article_fk` FOREIGN KEY (`parent_id`,`article_id`) REFERENCES `comments`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `comments` ADD CONSTRAINT `comments_parent_course_fk` FOREIGN KEY (`parent_id`,`course_id`) REFERENCES `comments`(`id`,`course_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `comments_podcast_status_created_idx` ON `comments` (`podcast_id`,`status`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `comments_article_status_created_idx` ON `comments` (`article_id`,`status`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `comments_course_status_created_idx` ON `comments` (`course_id`,`status`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `comments_status_created_idx` ON `comments` (`status`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `comments_parent_podcast_created_idx` ON `comments` (`parent_id`,`podcast_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `comments_author_idx` ON `comments` (`author_id`,`id`);--> statement-breakpoint
CREATE INDEX `comments_reviewer_idx` ON `comments` (`reviewed_by`);