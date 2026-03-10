import { db } from "./db";
import {
  users, departments, departmentBudgets, expenseRequests,
  budgetLedgerEntries, recurringExpenses, notifications, auditLogs,
  type User, type Department, type DepartmentBudget,
  type ExpenseRequest, type BudgetLedgerEntry, type RecurringExpense, type Notification, type AuditLog,
  type CreateDepartmentRequest, type UpdateDepartmentRequest,
  type CreateBudgetRequest, type CreateExpenseRequest,
  type UpdateExpenseRequest,
  type DepartmentWithBudget, type ExpenseRequestWithDetails
} from "@shared/schema";
import { eq, and, sql, desc, inArray } from "drizzle-orm";

export interface IStorage {
  // Users
  getUsers(): Promise<User[]>;
  createAuthUser(user: typeof users.$inferInsert): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  deleteUser(id: string): Promise<void>;

  // Departments
  getDepartments(): Promise<DepartmentWithBudget[]>;
  createDepartment(dept: CreateDepartmentRequest): Promise<Department>;
  updateDepartment(id: number, updates: UpdateDepartmentRequest): Promise<Department>;
  setDepartmentBudget(budgetId: number, budget: CreateBudgetRequest): Promise<DepartmentBudget>;
  
  // Requests
  getRequests(departmentId?: number, status?: string, userId?: string): Promise<ExpenseRequestWithDetails[]>;
  getRequest(id: number): Promise<ExpenseRequestWithDetails | undefined>;
  createRequest(request: CreateExpenseRequest): Promise<ExpenseRequest>;
  updateRequestStatus(id: number, status: string, approverId?: string, comment?: string): Promise<ExpenseRequest>;
  
  // Recurring
  getRecurringExpenses(departmentId?: number): Promise<RecurringExpense[]>;
  stopRecurringExpense(id: number, reason: string, stoppedBy: string): Promise<RecurringExpense>;

  // Ledger & notifications
  createLedgerEntry(entry: typeof budgetLedgerEntries.$inferInsert): Promise<void>;
  getNotifications(userId: string): Promise<Notification[]>;
  markNotificationRead(id: number): Promise<Notification>;
  createNotification(userId: string, type: string, payload: any): Promise<void>;

  // Stats
  getOrgStats(): Promise<any>;

  // Audit logs
  createAuditLog(userId: string, action: string, entityType: string, entityId?: number, details?: any): Promise<void>;
  getAuditLogs(action?: string, entityType?: string, userId?: string, limit?: number, offset?: number): Promise<AuditLog[]>;
}

export class DatabaseStorage implements IStorage {
  async getUsers(): Promise<User[]> {
    const allUsers = await db.select().from(users);
    return allUsers.map(u => {
      const { password, resetToken, resetTokenExpiry, ...safeUser } = u as any;
      return safeUser;
    });
  }

  async createAuthUser(userData: typeof users.$inferInsert): Promise<User> {
    const [newUser] = await db.insert(users).values(userData).returning();
    return newUser;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    return user;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async getDepartments(): Promise<DepartmentWithBudget[]> {
    const allDepts = await db.select().from(departments);
    const allBudgets = await db.select().from(departmentBudgets);
    const allUsers = await db.select().from(users);
    
    // Compute utilized
    const approvedRequests = await db.select().from(expenseRequests).where(eq(expenseRequests.status, "APPROVED"));

    return allDepts.map(dept => {
      const budget = allBudgets.find(b => b.departmentId === dept.id) || null;
      const approver = allUsers.find(u => u.id === dept.approverId) || null;
      
      const utilized = approvedRequests
        .filter(r => r.departmentId === dept.id)
        .reduce((sum, r) => sum + Number(r.amount), 0);
        
      const available = budget ? Number(budget.allocatedAmount) - utilized : 0;

      return {
        ...dept,
        budget,
        approver,
        utilized,
        available
      };
    });
  }

  async createDepartment(dept: CreateDepartmentRequest): Promise<Department> {
    const [created] = await db.insert(departments).values(dept).returning();
    return created;
  }

  async updateDepartment(id: number, updates: UpdateDepartmentRequest): Promise<Department> {
    const [updated] = await db.update(departments).set(updates).where(eq(departments.id, id)).returning();
    return updated;
  }

  async setDepartmentBudget(deptId: number, budgetReq: CreateBudgetRequest): Promise<DepartmentBudget> {
    // Upsert budget
    const existing = await db.select().from(departmentBudgets).where(eq(departmentBudgets.departmentId, deptId));
    let budget;
    if (existing.length > 0) {
      [budget] = await db.update(departmentBudgets).set({
        allocatedAmount: budgetReq.allocatedAmount.toString(),
        periodType: budgetReq.periodType,
        currency: budgetReq.currency
      }).where(eq(departmentBudgets.departmentId, deptId)).returning();
    } else {
      [budget] = await db.insert(departmentBudgets).values({
        departmentId: deptId,
        allocatedAmount: budgetReq.allocatedAmount.toString(),
        periodType: budgetReq.periodType,
        currency: budgetReq.currency || "USD"
      }).returning();
    }
    return budget;
  }

  async getRequests(departmentId?: number, status?: string, userId?: string): Promise<ExpenseRequestWithDetails[]> {
    let conditions = [];
    if (departmentId) conditions.push(eq(expenseRequests.departmentId, departmentId));
    if (status) conditions.push(eq(expenseRequests.status, status));
    if (userId) conditions.push(eq(expenseRequests.requesterId, userId));

    const query = db.select().from(expenseRequests).orderBy(desc(expenseRequests.submittedAt));
    const reqs = conditions.length > 0 ? await query.where(and(...conditions)) : await query;
    
    const allUsers = await db.select().from(users);
    const allDepts = await db.select().from(departments);

    return reqs.map(r => ({
      ...r,
      requester: allUsers.find(u => u.id === r.requesterId) as User,
      approver: allUsers.find(u => u.id === r.approverId) as User,
      department: allDepts.find(d => d.id === r.departmentId) as Department
    }));
  }

  async getRequest(id: number): Promise<ExpenseRequestWithDetails | undefined> {
    const [req] = await db.select().from(expenseRequests).where(eq(expenseRequests.id, id));
    if (!req) return undefined;
    
    const [requester] = await db.select().from(users).where(eq(users.id, req.requesterId));
    const [department] = await db.select().from(departments).where(eq(departments.id, req.departmentId));
    const approver = req.approverId ? (await db.select().from(users).where(eq(users.id, req.approverId)))[0] : undefined;

    return { ...req, requester, department, approver };
  }

  async createRequest(req: CreateExpenseRequest): Promise<ExpenseRequest> {
    const [created] = await db.insert(expenseRequests).values({
      ...req,
      amount: req.amount.toString(),
    }).returning();
    
    if (created.isRecurring) {
      await db.insert(recurringExpenses).values({
        requestId: created.id,
        departmentId: created.departmentId,
        nextRunDate: created.recurrenceEndDate
      });
    }
    return created;
  }

  async updateRequestStatus(id: number, status: string, approverId?: string, comment?: string): Promise<ExpenseRequest> {
    const [updated] = await db.update(expenseRequests)
      .set({ status, approverId, approverComment: comment, decidedAt: new Date() })
      .where(eq(expenseRequests.id, id))
      .returning();
      
    if (status === "APPROVED") {
      await this.createLedgerEntry({
        departmentId: updated.departmentId,
        entryType: "APPROVAL",
        amountDelta: updated.amount,
        referenceType: "REQUEST",
        referenceId: updated.id,
        note: comment
      });
    }
    
    return updated;
  }

  async getRecurringExpenses(departmentId?: number): Promise<RecurringExpense[]> {
    if (departmentId) {
      return await db.select().from(recurringExpenses).where(eq(recurringExpenses.departmentId, departmentId));
    }
    return await db.select().from(recurringExpenses);
  }

  async stopRecurringExpense(id: number, reason: string, stoppedBy: string): Promise<RecurringExpense> {
    const [stopped] = await db.update(recurringExpenses)
      .set({ status: "STOPPED", stopReason: reason, stoppedBy, stoppedAt: new Date() })
      .where(eq(recurringExpenses.id, id))
      .returning();
    return stopped;
  }

  async createLedgerEntry(entry: typeof budgetLedgerEntries.$inferInsert): Promise<void> {
    await db.insert(budgetLedgerEntries).values(entry);
  }

  async getNotifications(userId: string): Promise<Notification[]> {
    return await db.select().from(notifications).where(eq(notifications.userId, userId)).orderBy(desc(notifications.createdAt));
  }

  async markNotificationRead(id: number): Promise<Notification> {
    const [notif] = await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id)).returning();
    return notif;
  }

  async createNotification(userId: string, type: string, payload: any): Promise<void> {
    await db.insert(notifications).values({ userId, type, payload });
  }

  async getOrgStats(): Promise<any> {
    const allBudgets = await db.select().from(departmentBudgets);
    const approvedRequests = await db.select().from(expenseRequests).where(eq(expenseRequests.status, "APPROVED"));
    
    const totalAllocated = allBudgets.reduce((sum, b) => sum + Number(b.allocatedAmount), 0);
    const totalUtilized = approvedRequests.reduce((sum, r) => sum + Number(r.amount), 0);
    
    return {
      totalAllocated,
      totalUtilized,
      available: totalAllocated - totalUtilized,
      pendingApprovals: (await db.select().from(expenseRequests).where(eq(expenseRequests.status, "PENDING"))).length
    };
  }

  async createAuditLog(userId: string, action: string, entityType: string, entityId?: number, details?: any): Promise<void> {
    await db.insert(auditLogs).values({
      userId,
      action,
      entityType,
      entityId,
      details: details || {}
    });
  }

  async getAuditLogs(action?: string, entityType?: string, userId?: string, limit?: number, offset?: number): Promise<AuditLog[]> {
    let conditions = [];
    if (action) conditions.push(eq(auditLogs.action, action));
    if (entityType) conditions.push(eq(auditLogs.entityType, entityType));
    if (userId) conditions.push(eq(auditLogs.userId, userId));

    let query = db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt));
    if (conditions.length > 0) query = query.where(and(...conditions));
    if (limit) query = query.limit(limit);
    if (offset) query = query.offset(offset);

    return await query;
  }
}

export const storage = new DatabaseStorage();
