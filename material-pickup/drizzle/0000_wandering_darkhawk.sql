CREATE TABLE `loans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`request_key` text NOT NULL,
	`borrower_id` text NOT NULL,
	`borrower` text NOT NULL,
	`material_code` text NOT NULL,
	`material_name` text NOT NULL,
	`unit` text NOT NULL,
	`quantity` integer NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	`resolved_at` text,
	FOREIGN KEY (`material_code`) REFERENCES `materials`(`code`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "loan_quantity_range" CHECK("loans"."quantity" BETWEEN 1 AND 999999999),
	CONSTRAINT "loan_status_valid" CHECK("loans"."status" IN ('pending', 'issued', 'cancelled'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `loan_borrower_request` ON `loans` (`borrower_id`,`request_key`);--> statement-breakpoint
CREATE INDEX `loan_material_status` ON `loans` (`material_code`,`status`);--> statement-breakpoint
CREATE TABLE `materials` (
	`code` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`unit` text NOT NULL,
	`location` text NOT NULL,
	`stock` integer NOT NULL,
	CONSTRAINT "material_stock_range" CHECK("materials"."stock" BETWEEN 0 AND 999999999)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
