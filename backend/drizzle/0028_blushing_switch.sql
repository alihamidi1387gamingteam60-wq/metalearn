CREATE TABLE `article_deletion_jobs` (
	`id` char(36) NOT NULL,
	`article_id` char(36) NOT NULL,
	`keys_json` longtext NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`completed_at` datetime(3),
	CONSTRAINT `article_deletion_jobs_id` PRIMARY KEY(`id`),
	CONSTRAINT `article_deletion_keys_json_check` CHECK(JSON_VALID(`article_deletion_jobs`.`keys_json`))
);
--> statement-breakpoint
CREATE INDEX `article_deletion_pending_idx` ON `article_deletion_jobs` (`completed_at`,`created_at`);