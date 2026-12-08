CREATE TABLE `bookings` (
	`code` text PRIMARY KEY NOT NULL,
	`slot_id` text NOT NULL,
	`customer_email` text NOT NULL,
	`customer_name` text NOT NULL,
	`participants` integer NOT NULL,
	`status` text DEFAULT 'confirmada' NOT NULL,
	`reschedule_count` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`slot_id`) REFERENCES `slots`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`customer_email`) REFERENCES `customers`(`email`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "bookings_participants_check" CHECK("bookings"."participants" BETWEEN 1 AND 20),
	CONSTRAINT "bookings_status_check" CHECK("bookings"."status" IN ('solicitada', 'confirmada', 'concluida', 'cancelada', 'nao_compareceu')),
	CONSTRAINT "bookings_reschedule_check" CHECK("bookings"."reschedule_count" BETWEEN 0 AND 1)
);
--> statement-breakpoint
CREATE INDEX `bookings_slot_status_idx` ON `bookings` (`slot_id`,`status`);--> statement-breakpoint
CREATE INDEX `bookings_customer_created_idx` ON `bookings` (`customer_email`,`created_at`);--> statement-breakpoint
CREATE TABLE `customers` (
	`email` text PRIMARY KEY NOT NULL,
	`full_name` text NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE `experiences` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`category` text NOT NULL,
	`tagline` text NOT NULL,
	`description` text NOT NULL,
	`location` text NOT NULL,
	`duration_minutes` integer NOT NULL,
	`max_participants` integer NOT NULL,
	`rules` text NOT NULL,
	`image_url` text NOT NULL,
	`accent` text DEFAULT '#C21874' NOT NULL,
	`featured` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "experiences_capacity_check" CHECK("experiences"."max_participants" >= 1)
);
--> statement-breakpoint
CREATE INDEX `experiences_category_idx` ON `experiences` (`category`);--> statement-breakpoint
CREATE TABLE `slots` (
	`id` text PRIMARY KEY NOT NULL,
	`experience_id` text NOT NULL,
	`slot_date` text NOT NULL,
	`starts_at` text NOT NULL,
	`time_label` text NOT NULL,
	`capacity` integer NOT NULL,
	`is_open` integer DEFAULT true NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`experience_id`) REFERENCES `experiences`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "slots_capacity_check" CHECK("slots"."capacity" >= 1)
);
--> statement-breakpoint
CREATE INDEX `slots_experience_date_idx` ON `slots` (`experience_id`,`slot_date`);--> statement-breakpoint
CREATE INDEX `slots_date_open_idx` ON `slots` (`slot_date`,`is_open`);--> statement-breakpoint
CREATE TRIGGER `bookings_customer_upsert`
BEFORE INSERT ON `bookings`
BEGIN
	INSERT INTO `customers` (`email`, `full_name`)
	VALUES (lower(trim(NEW.`customer_email`)), trim(NEW.`customer_name`))
	ON CONFLICT(`email`) DO UPDATE SET
		`full_name` = excluded.`full_name`,
		`updated_at` = CURRENT_TIMESTAMP;
END;--> statement-breakpoint
CREATE TRIGGER `bookings_capacity_before_insert`
BEFORE INSERT ON `bookings`
WHEN NEW.`status` IN ('solicitada', 'confirmada')
BEGIN
	SELECT CASE WHEN NOT EXISTS (
		SELECT 1
		FROM `slots` AS s
		JOIN `experiences` AS e ON e.`id` = s.`experience_id`
		WHERE s.`id` = NEW.`slot_id`
			AND s.`is_open` = 1
			AND julianday(s.`starts_at`) > julianday('now', '+2 hours')
			AND NEW.`participants` <= e.`max_participants`
			AND s.`capacity` - COALESCE((
				SELECT SUM(b.`participants`)
				FROM `bookings` AS b
				WHERE b.`slot_id` = s.`id`
					AND b.`status` IN ('solicitada', 'confirmada')
			), 0) >= NEW.`participants`
	) THEN RAISE(ABORT, 'SLOT_UNAVAILABLE') END;
END;--> statement-breakpoint
CREATE TRIGGER `bookings_capacity_before_update`
BEFORE UPDATE OF `slot_id`, `status`, `participants` ON `bookings`
WHEN NEW.`status` IN ('solicitada', 'confirmada')
	AND (NEW.`slot_id` <> OLD.`slot_id` OR OLD.`status` NOT IN ('solicitada', 'confirmada') OR NEW.`participants` <> OLD.`participants`)
BEGIN
	SELECT CASE WHEN NOT EXISTS (
		SELECT 1
		FROM `slots` AS s
		JOIN `experiences` AS e ON e.`id` = s.`experience_id`
		WHERE s.`id` = NEW.`slot_id`
			AND s.`is_open` = 1
			AND NEW.`participants` <= e.`max_participants`
			AND s.`capacity` - COALESCE((
				SELECT SUM(b.`participants`)
				FROM `bookings` AS b
				WHERE b.`slot_id` = s.`id`
					AND b.`status` IN ('solicitada', 'confirmada')
					AND b.`code` <> OLD.`code`
			), 0) >= NEW.`participants`
	) THEN RAISE(ABORT, 'SLOT_UNAVAILABLE') END;
END;
