import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

export const experiences = sqliteTable(
  "experiences",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    category: text("category").notNull(),
    tagline: text("tagline").notNull(),
    description: text("description").notNull(),
    location: text("location").notNull(),
    durationMinutes: integer("duration_minutes").notNull(),
    maxParticipants: integer("max_participants").notNull(),
    rules: text("rules").notNull(),
    imageUrl: text("image_url").notNull(),
    accent: text("accent").notNull().default("#C21874"),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("experiences_category_idx").on(table.category),
    check("experiences_capacity_check", sql`${table.maxParticipants} >= 1`),
  ],
);

export const customers = sqliteTable("customers", {
  email: text("email").primaryKey(),
  fullName: text("full_name").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const teamAccounts = sqliteTable("team_accounts", {
  email: text("email").primaryKey(),
  displayName: text("display_name").notNull(),
  passwordSalt: text("password_salt").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const teamMembers = sqliteTable("team_members", {
  userId: text("user_id").primaryKey(),
  email: text("email").notNull(),
  displayName: text("display_name").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const slots = sqliteTable(
  "slots",
  {
    id: text("id").primaryKey(),
    experienceId: text("experience_id")
      .notNull()
      .references(() => experiences.id),
    slotDate: text("slot_date").notNull(),
    startsAt: text("starts_at").notNull(),
    timeLabel: text("time_label").notNull(),
    capacity: integer("capacity").notNull(),
    isOpen: integer("is_open", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("slots_experience_date_idx").on(table.experienceId, table.slotDate),
    index("slots_date_open_idx").on(table.slotDate, table.isOpen),
    check("slots_capacity_check", sql`${table.capacity} >= 1`),
  ],
);

export const bookings = sqliteTable(
  "bookings",
  {
    code: text("code").primaryKey(),
    slotId: text("slot_id")
      .notNull()
      .references(() => slots.id),
    customerEmail: text("customer_email")
      .notNull()
      .references(() => customers.email),
    customerName: text("customer_name").notNull(),
    participants: integer("participants").notNull(),
    status: text("status", {
      enum: [
        "solicitada",
        "confirmada",
        "concluida",
        "cancelada",
        "nao_compareceu",
      ],
    })
      .notNull()
      .default("confirmada"),
    rescheduleCount: integer("reschedule_count").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index("bookings_slot_status_idx").on(table.slotId, table.status),
    index("bookings_customer_created_idx").on(table.customerEmail, table.createdAt),
    check("bookings_participants_check", sql`${table.participants} BETWEEN 1 AND 20`),
    check(
      "bookings_status_check",
      sql`${table.status} IN ('solicitada', 'confirmada', 'concluida', 'cancelada', 'nao_compareceu')`,
    ),
    check("bookings_reschedule_check", sql`${table.rescheduleCount} BETWEEN 0 AND 1`),
  ],
);
