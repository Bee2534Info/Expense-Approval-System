import { z } from 'zod';
import { 
  insertDepartmentSchema, 
  insertBudgetSchema, 
  insertExpenseRequestSchema,
  departments,
  departmentBudgets,
  expenseRequests,
  budgetLedgerEntries,
  recurringExpenses,
  notifications,
  auditLogs,
  users
} from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    me: {
      method: 'GET' as const,
      path: '/api/auth/user' as const,
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      }
    },
    users: {
      method: 'GET' as const,
      path: '/api/users' as const,
      responses: {
        200: z.array(z.custom<typeof users.$inferSelect>()),
      }
    },
    createUser: {
      method: 'POST' as const,
      path: '/api/users' as const,
      input: z.object({
        email: z.string().email(),
        firstName: z.string(),
        lastName: z.string(),
        role: z.string().default("REQUESTER"),
        departmentId: z.number().nullable().optional()
      }),
      responses: {
        201: z.custom<typeof users.$inferSelect>(),
      }
    },
    updateUser: {
      method: 'PATCH' as const,
      path: '/api/users/:id' as const,
      input: z.object({
        role: z.string().optional(),
        departmentId: z.number().nullable().optional(),
        status: z.string().optional()
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
      }
    },
    deleteUser: {
      method: 'DELETE' as const,
      path: '/api/users/:id' as const,
      responses: {
        200: z.object({ message: z.string() }),
      }
    }
  },
  departments: {
    list: {
      method: 'GET' as const,
      path: '/api/departments' as const,
      responses: {
        200: z.array(z.any()), // Frontend will type as DepartmentWithBudget
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/departments' as const,
      input: insertDepartmentSchema,
      responses: {
        201: z.custom<typeof departments.$inferSelect>(),
      }
    },
    update: {
      method: 'PATCH' as const,
      path: '/api/departments/:id' as const,
      input: insertDepartmentSchema.partial(),
      responses: {
        200: z.custom<typeof departments.$inferSelect>(),
      }
    },
    setBudget: {
      method: 'POST' as const,
      path: '/api/departments/:id/budget' as const,
      input: z.object({
        allocatedAmount: z.number(),
        periodType: z.string(),
        currency: z.string().optional(),
        reason: z.string()
      }),
      responses: {
        201: z.custom<typeof departmentBudgets.$inferSelect>(),
      }
    }
  },
  requests: {
    list: {
      method: 'GET' as const,
      path: '/api/requests' as const,
      input: z.object({
        departmentId: z.number().optional(),
        status: z.string().optional(),
        mine: z.boolean().optional(),
      }).optional(),
      responses: {
        200: z.array(z.any()), // ExpenseRequestWithDetails
      }
    },
    get: {
      method: 'GET' as const,
      path: '/api/requests/:id' as const,
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      }
    },
    create: {
      method: 'POST' as const,
      path: '/api/requests' as const,
      input: insertExpenseRequestSchema,
      responses: {
        201: z.custom<typeof expenseRequests.$inferSelect>(),
      }
    },
    approve: {
      method: 'POST' as const,
      path: '/api/requests/:id/approve' as const,
      input: z.object({ comment: z.string().optional() }),
      responses: {
        200: z.custom<typeof expenseRequests.$inferSelect>(),
      }
    },
    decline: {
      method: 'POST' as const,
      path: '/api/requests/:id/decline' as const,
      input: z.object({ comment: z.string() }),
      responses: {
        200: z.custom<typeof expenseRequests.$inferSelect>(),
      }
    }
  },
  recurring: {
    list: {
      method: 'GET' as const,
      path: '/api/recurring' as const,
      input: z.object({
        departmentId: z.number().optional()
      }).optional(),
      responses: {
        200: z.array(z.any()),
      }
    },
    stop: {
      method: 'POST' as const,
      path: '/api/recurring/:id/stop' as const,
      input: z.object({ reason: z.string() }),
      responses: {
        200: z.custom<typeof recurringExpenses.$inferSelect>(),
      }
    }
  },
  stats: {
    orgDashboard: {
      method: 'GET' as const,
      path: '/api/stats/org' as const,
      responses: {
        200: z.any()
      }
    }
  },
  notifications: {
    list: {
      method: 'GET' as const,
      path: '/api/notifications' as const,
      responses: {
        200: z.array(z.custom<typeof notifications.$inferSelect>()),
      }
    },
    markRead: {
      method: 'PATCH' as const,
      path: '/api/notifications/:id/read' as const,
      responses: {
        200: z.custom<typeof notifications.$inferSelect>(),
      }
    }
  },
  auditLogs: {
    list: {
      method: 'GET' as const,
      path: '/api/audit-logs' as const,
      input: z.object({
        action: z.string().optional(),
        entityType: z.string().optional(),
        userId: z.string().optional(),
        limit: z.number().optional(),
        offset: z.number().optional(),
      }).optional(),
      responses: {
        200: z.array(z.custom<typeof auditLogs.$inferSelect>()),
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
