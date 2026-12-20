CREATE TABLE `password_reset_grants` (
	`token_hash` varbinary(32) NOT NULL,
	`user_id` char(36) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`consumed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `password_reset_grants_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `recovery_flows` (
	`token_hash` varbinary(32) NOT NULL,
	`user_id` char(36) NOT NULL,
	`contact_id` char(36) NOT NULL,
	`challenge_id` char(36) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`consumed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `recovery_flows_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
ALTER TABLE `password_reset_grants` ADD CONSTRAINT `password_reset_grants_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `recovery_flows` ADD CONSTRAINT `recovery_flows_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `recovery_flows` ADD CONSTRAINT `recovery_flows_contact_id_user_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `user_contacts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `recovery_flows` ADD CONSTRAINT `recovery_flows_challenge_id_auth_challenges_id_fk` FOREIGN KEY (`challenge_id`) REFERENCES `auth_challenges`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `password_reset_grants_expiry_idx` ON `password_reset_grants` (`expires_at`);--> statement-breakpoint
CREATE INDEX `recovery_flows_expiry_idx` ON `recovery_flows` (`expires_at`);