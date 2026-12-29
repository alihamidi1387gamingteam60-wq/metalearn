CREATE TABLE `article_media` (
	`id` char(36) NOT NULL,
	`article_id` char(36) NOT NULL,
	`uploaded_by` char(36) NOT NULL,
	`storage_key` char(36) NOT NULL,
	`mime_type` varchar(100) NOT NULL,
	`byte_size` int unsigned NOT NULL,
	`width` int unsigned NOT NULL,
	`height` int unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `article_media_id` PRIMARY KEY(`id`),
	CONSTRAINT `article_media_storage_key_unique` UNIQUE(`storage_key`),
	CONSTRAINT `article_media_id_article_unique` UNIQUE(`id`,`article_id`),
	CONSTRAINT `article_media_dimensions_check` CHECK(`article_media`.`byte_size` > 0 AND `article_media`.`width` > 0 AND `article_media`.`height` > 0)
);
--> statement-breakpoint
CREATE TABLE `article_revision_media` (
	`revision_id` char(36) NOT NULL,
	`article_id` char(36) NOT NULL,
	`media_id` char(36) NOT NULL,
	CONSTRAINT `article_revision_media_revision_id_media_id_pk` PRIMARY KEY(`revision_id`,`media_id`)
);
--> statement-breakpoint
CREATE TABLE `article_revisions` (
	`id` char(36) NOT NULL,
	`article_id` char(36) NOT NULL,
	`title` varchar(200),
	`description` longtext,
	`content_json` longtext,
	`content_version` int unsigned NOT NULL DEFAULT 1,
	`tags_json` longtext,
	`cover_media_id` char(36),
	`cover_alt` varchar(500),
	`created_by` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `article_revisions_id` PRIMARY KEY(`id`),
	CONSTRAINT `article_revisions_id_article_unique` UNIQUE(`id`,`article_id`),
	CONSTRAINT `article_revisions_content_json_check` CHECK(`article_revisions`.`content_json` IS NULL OR JSON_VALID(`article_revisions`.`content_json`)),
	CONSTRAINT `article_revisions_tags_json_check` CHECK(`article_revisions`.`tags_json` IS NULL OR JSON_VALID(`article_revisions`.`tags_json`)),
	CONSTRAINT `article_revisions_version_check` CHECK(`article_revisions`.`content_version` > 0)
);
--> statement-breakpoint
CREATE TABLE `articles` (
	`id` char(36) NOT NULL,
	`author_id` char(36) NOT NULL,
	`slug` varchar(200),
	`slug_key` varbinary(800),
	`working_revision_id` char(36),
	`working_status` enum('draft','pending','changes_requested'),
	`feedback` longtext,
	`reviewer_id` char(36),
	`submitted_by` char(36),
	`submitted_at` datetime(3),
	`published_revision_id` char(36),
	`published_by` char(36),
	`published_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `articles_id` PRIMARY KEY(`id`),
	CONSTRAINT `articles_slug_key_unique` UNIQUE(`slug_key`),
	CONSTRAINT `articles_slug_pair_check` CHECK((`articles`.`slug` IS NULL AND `articles`.`slug_key` IS NULL) OR (`articles`.`slug` IS NOT NULL AND `articles`.`slug_key` IS NOT NULL AND CHAR_LENGTH(TRIM(`articles`.`slug`)) > 0 AND OCTET_LENGTH(`articles`.`slug_key`) > 0)),
	CONSTRAINT `articles_working_pair_check` CHECK((`articles`.`working_revision_id` IS NULL AND `articles`.`working_status` IS NULL AND `articles`.`feedback` IS NULL AND `articles`.`reviewer_id` IS NULL AND `articles`.`submitted_by` IS NULL AND `articles`.`submitted_at` IS NULL) OR (`articles`.`working_revision_id` IS NOT NULL AND `articles`.`working_status` IS NOT NULL)),
	CONSTRAINT `articles_distinct_revisions_check` CHECK(`articles`.`working_revision_id` IS NULL OR `articles`.`published_revision_id` IS NULL OR `articles`.`working_revision_id` <> `articles`.`published_revision_id`),
	CONSTRAINT `articles_publication_check` CHECK((`articles`.`published_revision_id` IS NULL AND `articles`.`published_at` IS NULL AND `articles`.`published_by` IS NULL) OR (`articles`.`published_revision_id` IS NOT NULL AND `articles`.`published_at` IS NOT NULL AND `articles`.`slug` IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE `article_media` ADD CONSTRAINT `article_media_article_id_articles_id_fk` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_media` ADD CONSTRAINT `article_media_uploaded_by_users_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_revision_media` ADD CONSTRAINT `article_revision_media_revision_fk` FOREIGN KEY (`revision_id`,`article_id`) REFERENCES `article_revisions`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_revision_media` ADD CONSTRAINT `article_revision_media_media_fk` FOREIGN KEY (`media_id`,`article_id`) REFERENCES `article_media`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_revisions` ADD CONSTRAINT `article_revisions_article_id_articles_id_fk` FOREIGN KEY (`article_id`) REFERENCES `articles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_revisions` ADD CONSTRAINT `article_revisions_created_by_users_id_fk` FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_revisions` ADD CONSTRAINT `article_revisions_cover_fk` FOREIGN KEY (`cover_media_id`,`article_id`) REFERENCES `article_media`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_author_id_users_id_fk` FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_reviewer_id_users_id_fk` FOREIGN KEY (`reviewer_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_submitted_by_users_id_fk` FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_published_by_users_id_fk` FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_working_revision_fk` FOREIGN KEY (`working_revision_id`,`id`) REFERENCES `article_revisions`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `articles` ADD CONSTRAINT `articles_published_revision_fk` FOREIGN KEY (`published_revision_id`,`id`) REFERENCES `article_revisions`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `article_media_article_idx` ON `article_media` (`article_id`,`id`);--> statement-breakpoint
CREATE INDEX `article_media_uploader_idx` ON `article_media` (`uploaded_by`);--> statement-breakpoint
CREATE INDEX `article_revision_media_media_idx` ON `article_revision_media` (`media_id`,`article_id`);--> statement-breakpoint
CREATE INDEX `article_revisions_article_created_idx` ON `article_revisions` (`article_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `article_revisions_creator_idx` ON `article_revisions` (`created_by`);--> statement-breakpoint
CREATE INDEX `articles_author_created_idx` ON `articles` (`author_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `articles_working_status_idx` ON `articles` (`working_status`,`submitted_at`,`id`);--> statement-breakpoint
CREATE INDEX `articles_published_at_idx` ON `articles` (`published_at`,`id`);--> statement-breakpoint
CREATE INDEX `articles_reviewer_idx` ON `articles` (`reviewer_id`);--> statement-breakpoint
CREATE INDEX `articles_submitter_idx` ON `articles` (`submitted_by`);--> statement-breakpoint
CREATE INDEX `articles_publisher_idx` ON `articles` (`published_by`);