CREATE TABLE `auth_challenges` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`contact_id` char(36) NOT NULL,
	`purpose` enum('phone_verification','email_verification','password_recovery') NOT NULL,
	`code_digest` varbinary(64) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`attempts_count` int NOT NULL DEFAULT 0,
	`max_attempts` int NOT NULL,
	`consumed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `auth_challenges_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `auth_sessions` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`status` enum('active','revoked') NOT NULL DEFAULT 'active',
	`user_agent` varchar(255),
	`last_seen_at` datetime(3) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`revoked_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `auth_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `external_identities` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`provider` varchar(32) NOT NULL,
	`provider_subject` varbinary(255) NOT NULL,
	`provider_email` varchar(254),
	`provider_email_verified` boolean,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `external_identities_id` PRIMARY KEY(`id`),
	CONSTRAINT `external_provider_subject_unique` UNIQUE(`provider`,`provider_subject`)
);
--> statement-breakpoint
CREATE TABLE `password_credentials` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`password_changed_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `password_credentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_user_unique` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `platform_owner` (
	`singleton` int NOT NULL DEFAULT 1,
	`user_id` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `platform_owner_singleton` PRIMARY KEY(`singleton`),
	CONSTRAINT `owner_user_unique` UNIQUE(`user_id`),
	CONSTRAINT `owner_singleton_check` CHECK(`platform_owner`.`singleton` = 1)
);
--> statement-breakpoint
CREATE TABLE `refresh_tokens` (
	`id` char(36) NOT NULL,
	`session_id` char(36) NOT NULL,
	`family_id` char(36) NOT NULL,
	`token_hash` varbinary(64) NOT NULL,
	`consumed_at` datetime(3),
	`replaced_by_id` char(36),
	`revoked_at` datetime(3),
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `refresh_tokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `refresh_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` varchar(32) NOT NULL,
	CONSTRAINT `roles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `user_consents` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`consent_type` enum('terms','privacy') NOT NULL,
	`policy_version` varchar(64) NOT NULL,
	`accepted_at` datetime(3) NOT NULL,
	CONSTRAINT `user_consents_id` PRIMARY KEY(`id`),
	CONSTRAINT `consent_user_type_version_unique` UNIQUE(`user_id`,`consent_type`,`policy_version`)
);
--> statement-breakpoint
CREATE TABLE `user_contacts` (
	`id` char(36) NOT NULL,
	`user_id` char(36) NOT NULL,
	`type` enum('email','phone') NOT NULL,
	`value` varchar(254) NOT NULL,
	`normalized_value` varbinary(254) NOT NULL,
	`verified_at` datetime(3),
	`is_primary` boolean NOT NULL DEFAULT false,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_contacts_id` PRIMARY KEY(`id`),
	CONSTRAINT `contacts_type_value_unique` UNIQUE(`type`,`normalized_value`)
);
--> statement-breakpoint
CREATE TABLE `user_role_assignments` (
	`user_id` char(36) NOT NULL,
	`role_id` varchar(32) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `user_role_assignments_user_id_role_id_pk` PRIMARY KEY(`user_id`,`role_id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` char(36) NOT NULL,
	`display_name` varchar(120) NOT NULL,
	`account_status` enum('pending','active','suspended','deleted') NOT NULL DEFAULT 'pending',
	`onboarding_completed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `users_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `auth_challenges` ADD CONSTRAINT `auth_challenges_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `auth_challenges` ADD CONSTRAINT `auth_challenges_contact_id_user_contacts_id_fk` FOREIGN KEY (`contact_id`) REFERENCES `user_contacts`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `auth_sessions` ADD CONSTRAINT `auth_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `external_identities` ADD CONSTRAINT `external_identities_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `password_credentials` ADD CONSTRAINT `password_credentials_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `platform_owner` ADD CONSTRAINT `platform_owner_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `refresh_tokens` ADD CONSTRAINT `refresh_tokens_session_id_auth_sessions_id_fk` FOREIGN KEY (`session_id`) REFERENCES `auth_sessions`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_consents` ADD CONSTRAINT `user_consents_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_contacts` ADD CONSTRAINT `user_contacts_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_role_assignments` ADD CONSTRAINT `user_role_assignments_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `user_role_assignments` ADD CONSTRAINT `user_role_assignments_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `challenge_contact_purpose_idx` ON `auth_challenges` (`contact_id`,`purpose`);--> statement-breakpoint
CREATE INDEX `challenge_expiry_idx` ON `auth_challenges` (`expires_at`);--> statement-breakpoint
CREATE INDEX `sessions_user_status_idx` ON `auth_sessions` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `sessions_expiry_idx` ON `auth_sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `external_user_idx` ON `external_identities` (`user_id`);--> statement-breakpoint
CREATE INDEX `refresh_family_idx` ON `refresh_tokens` (`family_id`);--> statement-breakpoint
CREATE INDEX `refresh_session_idx` ON `refresh_tokens` (`session_id`);--> statement-breakpoint
CREATE INDEX `contacts_user_idx` ON `user_contacts` (`user_id`);