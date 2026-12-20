CREATE TABLE `google_pending_registrations` (
	`token_hash` varbinary(32) NOT NULL,
	`subject` varbinary(255) NOT NULL,
	`display_name` varchar(120) NOT NULL,
	`email` varchar(254),
	`email_verified` boolean,
	`expires_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `google_pending_registrations_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE INDEX `google_pending_expiry_idx` ON `google_pending_registrations` (`expires_at`);