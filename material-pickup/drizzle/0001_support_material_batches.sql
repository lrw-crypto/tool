ALTER TABLE `loans` ADD `batch_key` text;--> statement-breakpoint
CREATE INDEX `loan_borrower_batch` ON `loans` (`borrower_id`,`batch_key`);--> statement-breakpoint
ALTER TABLE `materials` ADD `category` text DEFAULT '' NOT NULL;