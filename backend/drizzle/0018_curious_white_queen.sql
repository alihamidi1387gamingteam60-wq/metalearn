ALTER TABLE `podcast_publications` DROP FOREIGN KEY `podcast_publications_published_by_users_id_fk`;--> statement-breakpoint
ALTER TABLE `podcast_publications` MODIFY COLUMN `published_by` char(36);--> statement-breakpoint
ALTER TABLE `podcast_publications` ADD CONSTRAINT `podcast_publications_published_by_users_id_fk` FOREIGN KEY (`published_by`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;
