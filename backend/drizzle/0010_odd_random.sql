CREATE TABLE `access_audit` (
	`id` char(36) NOT NULL,
	`actor_id` char(36) NOT NULL,
	`target_id` char(36) NOT NULL,
	`action` varchar(40) NOT NULL,
	`changes` text NOT NULL,
	`reason` varchar(500),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `access_audit_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `admin_access` (
	`user_id` char(36) NOT NULL,
	`version` char(36) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `admin_access_user_id` PRIMARY KEY(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `admin_permission_grants` (
	`user_id` char(36) NOT NULL,
	`permission` varchar(80) NOT NULL,
	CONSTRAINT `admin_permission_grants_user_id_permission_pk` PRIMARY KEY(`user_id`,`permission`)
);
--> statement-breakpoint
ALTER TABLE `access_audit` ADD CONSTRAINT `access_audit_actor_id_users_id_fk` FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `access_audit` ADD CONSTRAINT `access_audit_target_id_users_id_fk` FOREIGN KEY (`target_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `admin_access` ADD CONSTRAINT `admin_access_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `admin_permission_grants` ADD CONSTRAINT `admin_permission_grants_user_id_admin_access_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `admin_access`(`user_id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `access_audit_created_idx` ON `access_audit` (`created_at`,`id`);