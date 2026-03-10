import { sql } from "drizzle-orm";
import { pgTable, text, serial, integer, boolean, timestamp, jsonb, varchar, numeric } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export * from "./models/auth";
import { users } from "./models/auth";

// =======================
// EXPENSE TABLES
// =======================
export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  code: text("code"),
  approverId: varchar("approver_id"), // User ID of the approver
  status: varchar("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const departmentBudgets = pgTable("department_budgets", {
  id: serial("id").primaryKey(),
  departmentId: integer("department_id").notNull(),
  periodType: varchar("period_type").notNull().default("MONTHLY"), // MONTHLY, ANNUAL
  allocatedAmount: numeric("allocated_amount").notNull(),
  currency: varchar("currency").notNull().default("USD"),
  effectiveFrom: timestamp("effective_from").notNull().defaultNow(),
  effectiveTo: timestamp("effective_to"),
});

export const expenseRequests = pgTable("expense_requests", {
  id: serial("id").primaryKey(),
  departmentId: integer("department_id").notNull(),
  requesterId: varchar("requester_id").notNull(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  amount: numeric("amount").notNull(),
  currency: varchar("currency").notNull().default("USD"),
  description: text("description"),
  expenseDate: timestamp("expense_date").notNull(),
  neededBy: timestamp("needed_by"),
  isRecurring: boolean("is_recurring").default(false),
  recurrenceRule: text("recurrence_rule"), // e.g. "MONTHLY"
  recurrenceEndDate: timestamp("recurrence_end_date"),
  status: varchar("status").notNull().default("PENDING"), // DRAFT, SUBMITTED, PENDING, APPROVED, DECLINED, CANCELLED
  submittedAt: timestamp("submitted_at").defaultNow(),
  decidedAt: timestamp("decided_at"),
  approverId: varchar("approver_id"),
  approverComment: text("approver_comment"),
});

export const budgetLedgerEntries = pgTable("budget_ledger_entries", {
  id: serial("id").primaryKey(),
  departmentId: integer("department_id").notNull(),
  entryType: varchar("entry_type").notNull(), // ALLOCATION_CHANGE, APPROVAL, ADJUSTMENT, REVERSAL, RECURRING_STOP
  amountDelta: numeric("amount_delta").notNull(),
  referenceType: varchar("reference_type").notNull(), // REQUEST, BUDGET, RECURRING
  referenceId: integer("reference_id"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  note: text("note"),
});

export const recurringExpenses = pgTable("recurring_expenses", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id").notNull(),
  departmentId: integer("department_id").notNull(),
  status: varchar("status").notNull().default("ACTIVE"), // ACTIVE, PAUSED, STOPPED
  nextRunDate: timestamp("next_run_date"),
  stopReason: text("stop_reason"),
  stoppedAt: timestamp("stopped_at"),
  stoppedBy: varchar("stopped_by"),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  type: varchar("type").notNull(),
  payload: jsonb("payload").notNull(), // contains message, link, etc.
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id").notNull(),
  action: varchar("action").notNull(), // CREATE, APPROVE, DECLINE, STOP_RECURRING, UPDATE_BUDGET, etc.
  entityType: varchar("entity_type").notNull(), // REQUEST, RECURRING, BUDGET, DEPARTMENT, USER
  entityId: integer("entity_id"),
  details: jsonb("details"), // Store relevant details about what changed
  createdAt: timestamp("created_at").defaultNow(),
});

// =======================
// SCHEMAS & TYPES
// =======================
export const insertDepartmentSchema = createInsertSchema(departments).omit({ id: true, createdAt: true });
export const insertBudgetSchema = createInsertSchema(departmentBudgets).omit({ id: true });
export const insertExpenseRequestSchema = createInsertSchema(expenseRequests).omit({ 
  id: true, 
  status: true, 
  submittedAt: true, 
  decidedAt: true, 
  approverId: true, 
  approverComment: true 
});

export type Department = typeof departments.$inferSelect;
export type DepartmentBudget = typeof departmentBudgets.$inferSelect;
export type ExpenseRequest = typeof expenseRequests.$inferSelect;
export type BudgetLedgerEntry = typeof budgetLedgerEntries.$inferSelect;
export type RecurringExpense = typeof recurringExpenses.$inferSelect;
export type Notification = typeof notifications.$inferSelect;

export type CreateExpenseRequest = z.infer<typeof insertExpenseRequestSchema>;
export type UpdateExpenseRequest = Partial<CreateExpenseRequest>;

export type CreateDepartmentRequest = z.infer<typeof insertDepartmentSchema>;
export type UpdateDepartmentRequest = Partial<CreateDepartmentRequest>;

export type CreateBudgetRequest = z.infer<typeof insertBudgetSchema>;

// Shared API responses
export type DepartmentWithBudget = Department & {
  budget: DepartmentBudget | null;
  approver: typeof users.$inferSelect | null;
  utilized: number;
  available: number;
};

export type ExpenseRequestWithDetails = ExpenseRequest & {
  requester: typeof users.$inferSelect;
  department: Department;
  approver?: typeof users.$inferSelect;
};

export type AuditLog = typeof auditLogs.$inferSelect;
