CREATE TABLE `article_related` (
	`revision_id` char(36) NOT NULL,
	`article_id` char(36) NOT NULL,
	`position` tinyint unsigned NOT NULL,
	`related_article_id` char(36) NOT NULL,
	CONSTRAINT `article_related_revision_id_position_pk` PRIMARY KEY(`revision_id`,`position`),
	CONSTRAINT `article_related_distinct_idx` UNIQUE(`revision_id`,`related_article_id`),
	CONSTRAINT `article_related_position_check` CHECK(`article_related`.`position` BETWEEN 1 AND 4),
	CONSTRAINT `article_related_not_self_check` CHECK(`article_related`.`article_id` <> `article_related`.`related_article_id`)
);
--> statement-breakpoint
ALTER TABLE `article_related` ADD CONSTRAINT `article_related_related_article_id_articles_id_fk` FOREIGN KEY (`related_article_id`) REFERENCES `articles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `article_related` ADD CONSTRAINT `article_related_revision_fk` FOREIGN KEY (`revision_id`,`article_id`) REFERENCES `article_revisions`(`id`,`article_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `article_related_target_idx` ON `article_related` (`related_article_id`);