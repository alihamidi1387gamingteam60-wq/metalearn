CREATE TABLE `private_notifications` (
	`id` char(36) NOT NULL,
	`recipient_id` char(36) NOT NULL,
	`sender_id` char(36) NOT NULL,
	`sender_name` varchar(120) NOT NULL,
	`message` text NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `private_notifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `private_notifications` ADD CONSTRAINT `private_notifications_recipient_id_users_id_fk` FOREIGN KEY (`recipient_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `private_notifications_recipient_created_idx` ON `private_notifications` (`recipient_id`,`created_at`,`id`);