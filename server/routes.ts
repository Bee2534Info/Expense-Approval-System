import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { registerAuthRoutes, setupAuth } from "./replit_integrations/auth";
import { isAuthenticated } from "./replit_integrations/auth/replitAuth";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Auth (session, passport, etc.)
  await setupAuth(app);

  // Register Auth routes (handles /api/login, /api/callback, /api/logout, /api/auth/user)
  registerAuthRoutes(app);

  app.get(api.auth.users.path, isAuthenticated, async (req, res) => {
    const users = await storage.getUsers();
    res.json(users);
  });

  app.post(api.auth.createUser.path, isAuthenticated, async (req, res) => {
    try {
      const user = (req as any).user.claims;
      // Only super admin can create users
      const userData = await storage.getUsers().then(u => u.find(x => x.id === user.sub));
      if (userData?.role !== "SUPER_ADMIN") {
        return res.status(403).json({ message: "Forbidden" });
      }

      const input = api.auth.createUser.input.parse(req.body);
      const newUser = await storage.createAuthUser({
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role || "REQUESTER",
        departmentId: input.departmentId || null
      });

      // Create audit log
      await storage.createAuditLog(user.sub, "CREATE", "USER", parseInt(newUser.id), {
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
      
      const user = (req as any).user.claims;
      await storage.createLedgerEntry({
        departmentId: Number(req.params.id),
        entryType: "ALLOCATION_CHANGE",
        amountDelta: input.allocatedAmount.toString(),
        referenceType: "BUDGET",
        referenceId: budget.id,
        note: input.reason,
        createdBy: user.sub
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
    const user = (req as any).user.claims;
    const userId = isMine ? user.sub : undefined;
    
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
      const user = (req as any).user.claims;
      body.requesterId = user.sub;
      
      if (body.expenseDate) body.expenseDate = new Date(body.expenseDate);
      if (body.neededBy) body.neededBy = new Date(body.neededBy);
      if (body.recurrenceEndDate) body.recurrenceEndDate = new Date(body.recurrenceEndDate);

      const input = api.requests.create.input.parse(body);
      const expenseReq = await storage.createRequest(input);
      
      // Create audit log
      await storage.createAuditLog(user.sub, "CREATE", "REQUEST", expenseReq.id, {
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
      const user = (req as any).user.claims;
      const expenseReq = await storage.updateRequestStatus(Number(req.params.id), "APPROVED", user.sub, input.comment);
      
      // Create audit log
      await storage.createAuditLog(user.sub, "APPROVE", "REQUEST", expenseReq.id, {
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
      const user = (req as any).user.claims;
      const expenseReq = await storage.updateRequestStatus(Number(req.params.id), "DECLINED", user.sub, input.comment);
      
      // Create audit log
      await storage.createAuditLog(user.sub, "DECLINE", "REQUEST", expenseReq.id, {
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
      const user = (req as any).user.claims;
      const stopped = await storage.stopRecurringExpense(Number(req.params.id), input.reason, user.sub);
      
      // Create audit log
      await storage.createAuditLog(user.sub, "STOP_RECURRING", "RECURRING", stopped.id, {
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
    const user = (req as any).user.claims;
    const notifs = await storage.getNotifications(user.sub);
    res.json(notifs);
  });

  app.patch(api.notifications.markRead.path, isAuthenticated, async (req, res) => {
    const notif = await storage.markNotificationRead(Number(req.params.id));
    res.json(notif);
  });

  app.get(api.auditLogs.list.path, isAuthenticated, async (req, res) => {
    const user = (req as any).user.claims;
    // Only super admin can view audit logs
    const userData = await storage.getUsers().then(u => u.find(x => x.id === user.sub));
    if (userData?.role !== "SUPER_ADMIN") {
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

  // Basic seed function if no departments exist
  app.post("/api/seed", async (req, res) => {
    const depts = await storage.getDepartments();
    if (depts.length === 0) {
      const d1 = await storage.createDepartment({ name: "Engineering", code: "ENG" });
      const d2 = await storage.createDepartment({ name: "Marketing", code: "MKT" });
      await storage.setDepartmentBudget(d1.id, { allocatedAmount: 50000, periodType: "MONTHLY", reason: "Initial seed" });
      await storage.setDepartmentBudget(d2.id, { allocatedAmount: 20000, periodType: "MONTHLY", reason: "Initial seed" });
      res.json({ message: "Seeded" });
    } else {
      res.json({ message: "Already seeded" });
    }
  });

  return httpServer;
}
