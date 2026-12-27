ALTER TABLE `comments` DROP FOREIGN KEY `comments_reviewed_by_users_id_fk`;
--> statement-breakpoint
DROP INDEX `comments_reviewer_idx` ON `comments`;--> statement-breakpoint
ALTER TABLE `comments` DROP COLUMN `reviewed_by`;--> statement-breakpoint
ALTER TABLE `comments` DROP COLUMN `reviewed_at`;--> statement-breakpoint
ALTER TABLE `comments` DROP COLUMN `rejection_reason`;