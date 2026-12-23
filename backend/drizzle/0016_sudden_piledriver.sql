CREATE TABLE `podcast_publications` (
	`podcast_id` char(36) NOT NULL,
	`revision_id` char(36) NOT NULL,
	`published_by` char(36) NOT NULL,
	`published_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `podcast_publications_podcast_id` PRIMARY KEY(`podcast_id`)
);
--> statement-breakpoint
CREATE TABLE `podcast_related` (
	`revision_id` char(36) NOT NULL,
	`podcast_id` char(36) NOT NULL,
	`position` tinyint unsigned NOT NULL,
	`related_podcast_id` char(36) NOT NULL,
	CONSTRAINT `podcast_related_revision_id_position_pk` PRIMARY KEY(`revision_id`,`position`),
	CONSTRAINT `podcast_related_distinct_idx` UNIQUE(`revision_id`,`related_podcast_id`),
	CONSTRAINT `podcast_related_position_check` CHECK(`podcast_related`.`position` BETWEEN 1 AND 4),
	CONSTRAINT `podcast_related_not_self_check` CHECK(`podcast_related`.`podcast_id` <> `podcast_related`.`related_podcast_id`)
);
--> statement-breakpoint
CREATE TABLE `podcast_revision_tags` (
	`revision_id` char(36) NOT NULL,
	`tag_id` char(36) NOT NULL,
	CONSTRAINT `podcast_revision_tags_revision_id_tag_id_pk` PRIMARY KEY(`revision_id`,`tag_id`)
);
--> statement-breakpoint
CREATE TABLE `podcast_revisions` (
	`id` char(36) NOT NULL,
	`podcast_id` char(36) NOT NULL,
	`title` varchar(200) NOT NULL,
	`description` text,
	`cover_key` char(36),
	`audio_key` char(36),
	`audio_format` enum('mp3','m4a'),
	`audio_bytes` int unsigned,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `podcast_revisions_id` PRIMARY KEY(`id`),
	CONSTRAINT `podcast_revisions_id_podcast_unique` UNIQUE(`id`,`podcast_id`),
	CONSTRAINT `podcast_audio_metadata_check` CHECK((`podcast_revisions`.`audio_key` IS NULL AND `podcast_revisions`.`audio_format` IS NULL AND `podcast_revisions`.`audio_bytes` IS NULL) OR (`podcast_revisions`.`audio_key` IS NOT NULL AND `podcast_revisions`.`audio_format` IS NOT NULL AND `podcast_revisions`.`audio_bytes` IS NOT NULL AND `podcast_revisions`.`audio_bytes` BETWEEN 1 AND 104857600))
);
--> statement-breakpoint
CREATE TABLE `podcast_tags` (
	`id` char(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`normalized_key` varbinary(320) NOT NULL,
	CONSTRAINT `podcast_tags_id` PRIMARY KEY(`id`),
	CONSTRAINT `podcast_tags_normalized_unique` UNIQUE(`normalized_key`)
);
--> statement-breakpoint
CREATE TABLE `podcast_working_copies` (
	`podcast_id` char(36) NOT NULL,
	`revision_id` char(36) NOT NULL,
	`status` enum('draft','pending','changes_requested','rejected') NOT NULL DEFAULT 'draft',
	`feedback` text,
	`reviewer_id` char(36),
	`submitted_at` datetime(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `podcast_working_copies_podcast_id` PRIMARY KEY(`podcast_id`)
);
--> statement-breakpoint
CREATE TABLE `podcasts` (
	`id` char(36) NOT NULL,
	`author_id` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `podcasts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `podcast_publications` ADD CONSTRAINT `podcast_publications_podcast_id_podcasts_id_fk` FOREIGN KEY (`podcast_id`) REFERENCES `podcasts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_publications` ADD CONSTRAINT `podcast_publications_published_by_users_id_fk` FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_publications` ADD CONSTRAINT `podcast_publication_revision_fk` FOREIGN KEY (`revision_id`,`podcast_id`) REFERENCES `podcast_revisions`(`id`,`podcast_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_related` ADD CONSTRAINT `podcast_related_related_podcast_id_podcasts_id_fk` FOREIGN KEY (`related_podcast_id`) REFERENCES `podcasts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_related` ADD CONSTRAINT `podcast_related_revision_fk` FOREIGN KEY (`revision_id`,`podcast_id`) REFERENCES `podcast_revisions`(`id`,`podcast_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_revision_tags` ADD CONSTRAINT `podcast_revision_tags_revision_id_podcast_revisions_id_fk` FOREIGN KEY (`revision_id`) REFERENCES `podcast_revisions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_revision_tags` ADD CONSTRAINT `podcast_revision_tags_tag_id_podcast_tags_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `podcast_tags`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_revisions` ADD CONSTRAINT `podcast_revisions_podcast_id_podcasts_id_fk` FOREIGN KEY (`podcast_id`) REFERENCES `podcasts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_working_copies` ADD CONSTRAINT `podcast_working_copies_podcast_id_podcasts_id_fk` FOREIGN KEY (`podcast_id`) REFERENCES `podcasts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_working_copies` ADD CONSTRAINT `podcast_working_copies_reviewer_id_users_id_fk` FOREIGN KEY (`reviewer_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcast_working_copies` ADD CONSTRAINT `podcast_working_revision_fk` FOREIGN KEY (`revision_id`,`podcast_id`) REFERENCES `podcast_revisions`(`id`,`podcast_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `podcasts` ADD CONSTRAINT `podcasts_author_id_users_id_fk` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `podcast_publications_date_idx` ON `podcast_publications` (`published_at`,`podcast_id`);--> statement-breakpoint
CREATE INDEX `podcast_publications_publisher_idx` ON `podcast_publications` (`published_by`);--> statement-breakpoint
CREATE INDEX `podcast_related_target_idx` ON `podcast_related` (`related_podcast_id`);--> statement-breakpoint
CREATE INDEX `podcast_revision_tags_tag_idx` ON `podcast_revision_tags` (`tag_id`,`revision_id`);--> statement-breakpoint
CREATE INDEX `podcast_revisions_podcast_created_idx` ON `podcast_revisions` (`podcast_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `podcast_working_status_submitted_idx` ON `podcast_working_copies` (`status`,`submitted_at`,`podcast_id`);--> statement-breakpoint
CREATE INDEX `podcast_working_reviewer_idx` ON `podcast_working_copies` (`reviewer_id`);--> statement-breakpoint
CREATE INDEX `podcasts_author_created_idx` ON `podcasts` (`author_id`,`created_at`,`id`);