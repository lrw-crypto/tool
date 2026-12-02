import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const materials = sqliteTable("materials", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  category: text("category").notNull().default(""),
  location: text("location").notNull(),
  stock: integer("stock").notNull(),
}, (table) => [
  check("material_stock_range", sql`${table.stock} BETWEEN 0 AND 999999999`),
]);

export const loans = sqliteTable("loans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  requestKey: text("request_key").notNull(),
  batchKey: text("batch_key"),
  borrowerId: text("borrower_id").notNull(),
  borrower: text("borrower").notNull(),
  materialCode: text("material_code").notNull().references(() => materials.code),
  materialName: text("material_name").notNull(),
  unit: text("unit").notNull(),
  quantity: integer("quantity").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: text("created_at").notNull(),
  resolvedAt: text("resolved_at"),
}, (table) => [
  uniqueIndex("loan_borrower_request").on(table.borrowerId, table.requestKey),
  index("loan_material_status").on(table.materialCode, table.status),
  index("loan_borrower_batch").on(table.borrowerId, table.batchKey),
  check("loan_quantity_range", sql`${table.quantity} BETWEEN 1 AND 999999999`),
  check("loan_status_valid", sql`${table.status} IN ('pending', 'issued', 'cancelled')`),
]);
