CREATE TABLE `demo_wallet_entries` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`user_id` char(36) NOT NULL,
	`request_id` char(36) NOT NULL,
	`amount_toman` int unsigned NOT NULL,
	`balance_after_toman` bigint unsigned NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `demo_wallet_entries_id` PRIMARY KEY(`id`),
	CONSTRAINT `demo_wallet_user_request_unique` UNIQUE(`user_id`,`request_id`),
	CONSTRAINT `demo_wallet_amount_range` CHECK(`demo_wallet_entries`.`amount_toman` >= 10000 AND `demo_wallet_entries`.`amount_toman` <= 10000000)
);
--> statement-breakpoint
ALTER TABLE `demo_wallet_entries` ADD CONSTRAINT `demo_wallet_entries_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `demo_wallet_user_id_idx` ON `demo_wallet_entries` (`user_id`,`id`);