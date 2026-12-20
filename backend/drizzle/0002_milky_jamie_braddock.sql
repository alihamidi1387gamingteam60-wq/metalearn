CREATE TABLE `registration_flows` (
	`token_hash` varbinary(32) NOT NULL,
	`user_id` char(36) NOT NULL,
	`contact_id` char(36) NOT NULL,
	`challenge_id` char(36) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`consumed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `registration_flows_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
ALTER TABLE `registration_flows` ADD CONSTRAINT `registration_flows_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registration_flows` ADD CONSTRAINT `registration_flows_contact_id_user_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `user_contacts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `registration_flows` ADD CONSTRAINT `registration_flows_challenge_id_auth_challenges_id_fk` FOREIGN KEY (`challenge_id`) REFERENCES `auth_challenges`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `registration_flows_expiry_idx` ON `registration_flows` (`expires_at`);