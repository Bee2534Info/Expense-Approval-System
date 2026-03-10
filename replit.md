# Expense Approval Application

## Project Overview
A comprehensive expense approval application for organizations with multiple departments. Built with Express/Node.js, React, PostgreSQL (Drizzle ORM), and Shadcn UI.

## Key Features

### Authentication
- **Custom email/password authentication** (replaced Replit Auth)
- Login, Registration, Forgot Password flows
- New user registrations require approval from Super Admin or Approver
- Password hashing with bcryptjs
- Session-based auth stored in PostgreSQL
- Forgot password generates reset tokens (1 hour expiry)

### Core Functionality
- **Department Budget Management**: Super admins manage budgets for each department
- **Expense Request Workflow**: Users submit, approvers review, admins track all expenses
- **Role-Based Access Control**: 
  - **Super Admin**: Organization-wide overview, user management, all departments
  - **Approver**: Department-specific budget and approval management
  - **Requester**: Submit and track personal expense requests
- **Recurring Expenses**: Support for repeated expense submissions
- **Budget Tracking**: Real-time utilization metrics per department
- **Audit Logging**: Complete activity trail for all user actions
- **User Management**: Super admins can create users, approve registrations, assign roles

### User Management
- Super Admins can create new users via form (email, name, role, department)
- Super Admins have access to all departments (no department assignment needed)
- New user sign-ups go to PENDING_APPROVAL status
- Super Admins and Approvers can approve or reject pending users
- Role assignment: Super Admin, Approver, or Requester
- Department assignment for Approvers and Requesters

## Technology Stack
- **Backend**: Express.js, Node.js, TypeScript
- **Frontend**: React, TypeScript, Wouter (routing), React Hook Form
- **Database**: PostgreSQL with Drizzle ORM
- **UI**: Shadcn UI components, Tailwind CSS
- **Auth**: Custom email/password with bcryptjs, express-session, connect-pg-simple

## Database Schema
- `users`: User accounts with password hash, role, department, status (PENDING_APPROVAL/ACTIVE/REJECTED/SUSPENDED)
- `sessions`: Session storage (express-session + connect-pg-simple)
- `departments`: Organization departments
- `departmentBudgets`: Budget allocation per department
- `expenseRequests`: Individual expense submissions
- `budgetLedgerEntries`: Transaction log for budget tracking
- `recurringExpenses`: Recurring expense templates
- `notifications`: User notifications for approvals/declines
- `auditLogs`: Complete audit trail of user actions

## Code Structure
```
client/src/
├── pages/          # login, register, forgot-password, dashboard, requests, users, audit-logs
├── hooks/          # use-auth, use-users, use-create-user, use-departments, etc.
└── components/     # Reusable UI components, layout, sidebar

server/
├── auth.ts         # Custom auth (login, register, forgot/reset password, middleware)
├── routes.ts       # API endpoint definitions
├── storage.ts      # Database abstraction layer
└── index.ts        # Express server setup

shared/
├── schema.ts       # Drizzle ORM schema & types
├── models/auth.ts  # User and session table definitions
└── routes.ts       # API route definitions
```

## Auth Flow
- `POST /api/auth/register` - Create account (status: PENDING_APPROVAL)
- `POST /api/auth/login` - Login (only ACTIVE users)
- `POST /api/auth/logout` - Destroy session
- `GET /api/auth/user` - Get current user from session
- `POST /api/auth/forgot-password` - Generate reset token
- `POST /api/auth/reset-password` - Reset password with token
- `POST /api/users/:id/approve` - Approve pending user (Super Admin/Approver)
- `POST /api/users/:id/reject` - Reject pending user (Super Admin/Approver)

## Key Implementation Details
- Department field is hidden for Super Admin users (they have access to all)
- Super Admins display "All Departments" badge in user table
- Form validation uses Zod schemas with react-hook-form
- All user actions are logged to audit_logs table
- TanStack Query (React Query) handles data fetching and caching
- SelectItem values must not be empty strings (use "none" instead)
- isAuthenticated middleware checks session + user status is ACTIVE
- User object is attached to request as `(req as any).user`

## Seed Data
- POST /api/seed creates a default Super Admin if none exists
- Default credentials: admin@spendflow.com / admin123
- Seeds Engineering and Marketing departments with budgets

## Running Locally
```bash
npm run dev       # Starts Express backend + Vite frontend dev server
npm run db:push   # Sync database schema
```
