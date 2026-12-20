CREATE TABLE `pending_contacts` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`type` enum('email','phone') NOT NULL,
	`value` varchar(254) NOT NULL,
	`normalized_value` varbinary(254) NOT NULL,
	`code_digest` varbinary(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`attempts_count` int NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `pending_contacts_id` PRIMARY KEY(`id`),
	CONSTRAINT `pending_contacts_user_type_unique` UNIQUE(`user_id`,`type`)
);
--> statement-breakpoint
ALTER TABLE `pending_contacts` ADD CONSTRAINT `pending_contacts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `pending_contacts_expiry_idx` ON `pending_contacts` (`expires_at`);