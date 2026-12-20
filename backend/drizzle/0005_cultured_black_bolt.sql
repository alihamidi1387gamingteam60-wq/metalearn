CREATE TABLE `security_notifications` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`event` enum('password_changed') NOT NULL,
	`status` enum('pending','processing','accepted','needs_review','failed') NOT NULL DEFAULT 'pending',
	`attempts` int NOT NULL DEFAULT 0,
	`available_at` datetime(3) NOT NULL,
	`lease_token` char(36),
	`lease_until` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `security_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `security_notifications` ADD CONSTRAINT `security_notifications_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `security_notifications_poll_idx` ON `security_notifications` (`status`,`available_at`);--> statement-breakpoint
CREATE INDEX `security_notifications_user_idx` ON `security_notifications` (`user_id`);