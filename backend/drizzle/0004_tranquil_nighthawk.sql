CREATE TABLE `google_oauth_flows` (
	`token_hash` varbinary(32) NOT NULL,
	`state_hash` varbinary(32) NOT NULL,
	`nonce` varchar(128) NOT NULL,
	`code_verifier` varchar(128) NOT NULL,
	`expires_at` datetime(3) NOT NULL,
	`consumed_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `google_oauth_flows_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE INDEX `google_oauth_flows_expiry_idx` ON `google_oauth_flows` (`expires_at`);