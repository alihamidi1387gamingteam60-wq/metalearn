ALTER TABLE `podcast_working_copies` ADD `submitted_by` char(36);--> statement-breakpoint
UPDATE `podcast_working_copies` w JOIN `podcasts` p ON p.id=w.podcast_id SET w.submitted_by=p.author_id WHERE w.status='pending';--> statement-breakpoint
ALTER TABLE `podcast_working_copies` ADD CONSTRAINT `podcast_working_copies_submitted_by_users_id_fk` FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `podcast_working_submitter_idx` ON `podcast_working_copies` (`submitted_by`);