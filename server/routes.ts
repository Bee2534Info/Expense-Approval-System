import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, isAuthenticated } from "./auth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);

  app.get(api.auth.users.path, isAuthenticated, async (req, res) => {
    const users = await storage.getUsers();
    res.json(users);
  });

  app.get("/api/users/pending", isAuthenticated, async (req, res) => {
    const currentUser = (req as any).user;
    if (currentUser.role !== "SUPER_ADMIN" && currentUser.role !== "APPROVER") {
      return res.status(403).json({ message: "Forbidden" });
    }

    const allUsers = await storage.getUsers();
    let pending = allUsers.filter(u => u.status === "PENDING_APPROVAL");

    if (currentUser.role === "APPROVER") {
      pending = pending.filter(u => u.departmentId === currentUser.departmentId || !u.departmentId);
    }

    res.json(pending);
  });

  app.post("/api/users/:id/approve", isAuthenticated, async (req, res) => {
    try {
      const currentUser = (req as any).user;
      if (currentUser.role !== "SUPER_ADMIN" && currentUser.role !== "APPROVER") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const user = await storage.updateUser(req.params.id, { status: "ACTIVE" });

      await storage.createAuditLog(currentUser.id, "APPROVE", "USER", parseInt(req.params.id) || 0, {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      });

      res.json(user);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to approve user" });
    }
  });

  app.post("/api/users/:id/reject", isAuthenticated, async (req, res) => {
    try {
      const currentUser = (req as any).user;
      if (currentUser.role !== "SUPER_ADMIN" && currentUser.role !== "APPROVER") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const user = await storage.updateUser(req.params.id, { status: "REJECTED" });

      await storage.createAuditLog(currentUser.id, "DECLINE", "USER", parseInt(req.params.id) || 0, {
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      });

      res.json(user);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to reject user" });
    }
  });

  app.post(api.auth.createUser.path, isAuthenticated, async (req, res) => {
    try {
      const currentUser = (req as any).user;
      if (currentUser.role !== "SUPER_ADMIN") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const input = api.auth.createUser.input.parse(req.body);

      const bcrypt = await import("bcryptjs");
      const crypto = await import("crypto");
      const tempPassword = crypto.randomBytes(8).toString("hex");
      const hashedPassword = await bcrypt.hash(tempPassword, 12);

      const newUser = await storage.createAuthUser({
        email: input.email,
        password: hashedPassword,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role || "REQUESTER",
        departmentId: input.departmentId || null,
        status: "ACTIVE",
      });

      console.log(`[Admin Created User] ${input.email} temp password: ${tempPassword}`);

      await storage.createAuditLog(currentUser.id, "CREATE", "USER", parseInt(newUser.id) || 0, {
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role
      });

      res.status(201).json(newUser);
    } catch (err) {
      console.error(err);
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.patch(api.auth.updateUser.path, isAuthenticated, async (req, res) => {
    try {
      const currentUser = (req as any).user;
      if (currentUser.role !== "SUPER_ADMIN") {
        return res.status(403).json({ message: "Only super admins can update users" });
      }
      const input = api.auth.updateUser.input.parse(req.body);
      const user = await storage.updateUser(req.params.id, input);
      res.json(user);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(500).json({ message: "Internal error" });
    }
  });

  app.delete("/api/users/:id", isAuthenticated, async (req, res) => {
    try {
      const currentUser = (req as any).user;
      if (currentUser.role !== "SUPER_ADMIN") {
        return res.status(403).json({ message: "Only super admins can delete users" });
      }

      if (req.params.id === currentUser.id) {
        return res.status(400).json({ message: "You cannot delete your own account" });
      }

      await storage.deleteUser(req.params.id);

      await storage.createAuditLog(currentUser.id, "DELETE", "USER", parseInt(req.params.id) || 0, {
        deletedUserId: req.params.id,
      });

      res.json({ message: "User deleted successfully" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  app.get(api.departments.list.path, isAuthenticated, async (req, res) => {
    const depts = await storage.getDepartments();
    res.json(depts);
  });

  app.post(api.departments.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.departments.create.input.parse(req.body);
      const dept = await storage.createDepartment(input);
      res.status(201).json(dept);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.patch(api.departments.update.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.departments.update.input.parse(req.body);
      const dept = await storage.updateDepartment(Number(req.params.id), input);
      res.json(dept);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.post(api.departments.setBudget.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.departments.setBudget.input.parse(req.body);
      const budget = await storage.setDepartmentBudget(Number(req.params.id), input);
      
      const currentUser = (req as any).user;
      await storage.createLedgerEntry({
        departmentId: Number(req.params.id),
        entryType: "ALLOCATION_CHANGE",
        amountDelta: input.allocatedAmount.toString(),
        referenceType: "BUDGET",
        referenceId: budget.id,
        note: input.reason,
        createdBy: currentUser.id
      });
      
      res.status(201).json(budget);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.get(api.requests.list.path, isAuthenticated, async (req, res) => {
    const departmentId = req.query.departmentId ? Number(req.query.departmentId) : undefined;
    const status = req.query.status as string | undefined;
    const isMine = req.query.mine === "true";
    const currentUser = (req as any).user;
    const userId = isMine ? currentUser.id : undefined;
    
    const reqs = await storage.getRequests(departmentId, status, userId);
    res.json(reqs);
  });

  app.get(api.requests.get.path, isAuthenticated, async (req, res) => {
    const reqData = await storage.getRequest(Number(req.params.id));
    if (!reqData) return res.status(404).json({ message: "Not found" });
    res.json(reqData);
  });

  app.post(api.requests.create.path, isAuthenticated, async (req, res) => {
    try {
      const body = { ...req.body, amount: String(req.body.amount) };
      const currentUser = (req as any).user;
      body.requesterId = currentUser.id;
      
      if (body.expenseDate) body.expenseDate = new Date(body.expenseDate);
      if (body.neededBy) body.neededBy = new Date(body.neededBy);
      if (body.recurrenceEndDate) body.recurrenceEndDate = new Date(body.recurrenceEndDate);

      const input = api.requests.create.input.parse(body);
      const expenseReq = await storage.createRequest(input);
      
      await storage.createAuditLog(currentUser.id, "CREATE", "REQUEST", expenseReq.id, {
        title: expenseReq.title,
        amount: expenseReq.amount,
        category: expenseReq.category
      });
      
      const dept = await storage.getDepartments().then(depts => depts.find(d => d.id === expenseReq.departmentId));
      if (dept && dept.approverId) {
        await storage.createNotification(dept.approverId, "NEW_REQUEST", {
          message: `New request ${expenseReq.title} submitted.`,
          requestId: expenseReq.id
        });
      }
      
      res.status(201).json(expenseReq);
    } catch (err) {
      console.error(err);
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.post(api.requests.approve.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.requests.approve.input.parse(req.body);
      const currentUser = (req as any).user;
      const expenseReq = await storage.updateRequestStatus(Number(req.params.id), "APPROVED", currentUser.id, input.comment);
      
      await storage.createAuditLog(currentUser.id, "APPROVE", "REQUEST", expenseReq.id, {
        title: expenseReq.title,
        amount: expenseReq.amount,
        comment: input.comment
      });
      
      await storage.createNotification(expenseReq.requesterId, "REQUEST_APPROVED", {
        message: `Your request ${expenseReq.title} was approved.`,
        requestId: expenseReq.id
      });
      
      res.json(expenseReq);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.post(api.requests.decline.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.requests.decline.input.parse(req.body);
      const currentUser = (req as any).user;
      const expenseReq = await storage.updateRequestStatus(Number(req.params.id), "DECLINED", currentUser.id, input.comment);
      
      await storage.createAuditLog(currentUser.id, "DECLINE", "REQUEST", expenseReq.id, {
        title: expenseReq.title,
        amount: expenseReq.amount,
        comment: input.comment
      });
      
      await storage.createNotification(expenseReq.requesterId, "REQUEST_DECLINED", {
        message: `Your request ${expenseReq.title} was declined. Reason: ${input.comment}`,
        requestId: expenseReq.id
      });
      
      res.json(expenseReq);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.get(api.recurring.list.path, isAuthenticated, async (req, res) => {
    const departmentId = req.query.departmentId ? Number(req.query.departmentId) : undefined;
    const reqs = await storage.getRecurringExpenses(departmentId);
    res.json(reqs);
  });

  app.post(api.recurring.stop.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.recurring.stop.input.parse(req.body);
      const currentUser = (req as any).user;
      const stopped = await storage.stopRecurringExpense(Number(req.params.id), input.reason, currentUser.id);
      
      await storage.createAuditLog(currentUser.id, "STOP_RECURRING", "RECURRING", stopped.id, {
        requestId: stopped.requestId,
        reason: input.reason
      });
      
      res.json(stopped);
    } catch (err) {
      if (err instanceof z.ZodError) return res.status(400).json({ message: err.errors[0].message });
      throw err;
    }
  });

  app.get(api.stats.orgDashboard.path, isAuthenticated, async (req, res) => {
    const stats = await storage.getOrgStats();
    res.json(stats);
  });

  app.get(api.notifications.list.path, isAuthenticated, async (req, res) => {
    const currentUser = (req as any).user;
    const notifs = await storage.getNotifications(currentUser.id);
    res.json(notifs);
  });

  app.patch(api.notifications.markRead.path, isAuthenticated, async (req, res) => {
    const notif = await storage.markNotificationRead(Number(req.params.id));
    res.json(notif);
  });

  app.get(api.auditLogs.list.path, isAuthenticated, async (req, res) => {
    const currentUser = (req as any).user;
    if (currentUser.role !== "SUPER_ADMIN") {
      return res.status(403).json({ message: "Forbidden" });
    }

    const action = req.query.action as string | undefined;
    const entityType = req.query.entityType as string | undefined;
    const userId = req.query.userId as string | undefined;
    const limit = req.query.limit ? Number(req.query.limit) : 100;
    const offset = req.query.offset ? Number(req.query.offset) : 0;

    const logs = await storage.getAuditLogs(action, entityType, userId, limit, offset);
    res.json(logs);
  });

  app.post("/api/seed", async (req, res) => {
    const bcrypt = await import("bcryptjs");
    const allUsers = await storage.getUsers();
    const hasSuperAdmin = allUsers.some(u => u.role === "SUPER_ADMIN" && u.status === "ACTIVE");

    if (!hasSuperAdmin) {
      const hashedPassword = await bcrypt.hash("admin123", 12);
      await storage.createAuthUser({
        email: "admin@spendflow.com",
        password: hashedPassword,
        firstName: "Super",
        lastName: "Admin",
        role: "SUPER_ADMIN",
        status: "ACTIVE",
      });
    }

    const depts = await storage.getDepartments();
    if (depts.length === 0) {
      const d1 = await storage.createDepartment({ name: "Engineering", code: "ENG" });
      const d2 = await storage.createDepartment({ name: "Marketing", code: "MKT" });
      await storage.setDepartmentBudget(d1.id, { allocatedAmount: 50000, periodType: "MONTHLY", reason: "Initial seed" });
      await storage.setDepartmentBudget(d2.id, { allocatedAmount: 20000, periodType: "MONTHLY", reason: "Initial seed" });
    }

    res.json({ message: "Seeded. Super Admin: admin@spendflow.com / admin123" });
  });

  return httpServer;
}
