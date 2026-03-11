import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

async function initializeDatabase() {
  const { db } = await import("./db");
  const { users } = await import("@shared/models/auth");
  const { eq, isNull, sql } = await import("drizzle-orm");
  const bcrypt = await import("bcryptjs");

  // Clean up whitespace in user IDs and status
  await db.execute(sql`UPDATE users SET id = REGEXP_REPLACE(id, E'[\\t\\n\\r ]+', '', 'g'), status = REGEXP_REPLACE(status, E'[\\t\\n\\r ]+', '', 'g') WHERE id ~ E'[\\t\\n\\r ]' OR status ~ E'[\\t\\n\\r ]'`);

  // Ensure all users have passwords (set default for legacy users)
  const usersWithoutPasswords = await db.select().from(users).where(isNull(users.password));
  if (usersWithoutPasswords.length > 0) {
    const defaultHash = await bcrypt.hash("admin123", 12);
    for (const u of usersWithoutPasswords) {
      await db.update(users).set({ password: defaultHash }).where(eq(users.id, u.id));
      log(`Set default password for user ${u.email}`);
    }
  }

  // Ensure known admin emails are set as SUPER_ADMIN and ACTIVE
  const adminEmails = [
    "sandeep.harjani@infojiniconsulting.com",
    "bijoy.f@infojiniconsulting.com",
  ];
  for (const email of adminEmails) {
    const allUsersForAdmin = await db.select().from(users);
    const existing = allUsersForAdmin.find(u => u.email?.toLowerCase() === email.toLowerCase());
    if (existing && (existing.role !== "SUPER_ADMIN" || existing.status !== "ACTIVE")) {
      const updates: any = { role: "SUPER_ADMIN", status: "ACTIVE" };
      if (!existing.password) {
        updates.password = await bcrypt.hash("admin123", 12);
      }
      await db.update(users).set(updates).where(eq(users.id, existing.id));
      log(`Promoted ${email} to SUPER_ADMIN/ACTIVE`);
    }
  }

  // Ensure at least one SUPER_ADMIN exists
  const allUsers = await db.select().from(users);
  const hasSuperAdmin = allUsers.some(u => u.role === "SUPER_ADMIN" && u.status === "ACTIVE");
  if (!hasSuperAdmin) {
    const hash = await bcrypt.hash("admin123", 12);
    await db.insert(users).values({
      email: "admin@spendflow.com",
      password: hash,
      firstName: "Super",
      lastName: "Admin",
      role: "SUPER_ADMIN",
      status: "ACTIVE",
    });
    log("Created default super admin: admin@spendflow.com / admin123");
  }
}

(async () => {
  await registerRoutes(httpServer, app);

  // Initialize database (set passwords, ensure admin exists)
  try {
    await initializeDatabase();
    log("Database initialized");
  } catch (err) {
    console.error("Database initialization error:", err);
  }

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
