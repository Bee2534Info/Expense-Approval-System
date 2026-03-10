# Expense Approval Application

## Project Overview
A comprehensive expense approval application for organizations with multiple departments. Built with Express/Node.js, React, PostgreSQL (Drizzle ORM), Replit Auth, and Shadcn UI.

## Key Features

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
- **User Management**: Super admins can create users and assign roles/departments

### User Management
- Super Admins can create new users via form (email, name, role, department)
- Super Admins have access to all departments (no department assignment needed)
- Role assignment: Super Admin, Approver, or Requester
- Department assignment for Approvers and Requesters (optional for Requesters)

## Technology Stack
- **Backend**: Express.js, Node.js, TypeScript
- **Frontend**: React, TypeScript, Wouter (routing), React Hook Form
- **Database**: PostgreSQL with Drizzle ORM
- **UI**: Shadcn UI components, Tailwind CSS
- **Auth**: Replit Auth

## Database Schema
- `users`: User accounts with role and department
- `sessions`: Auth session management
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
├── pages/          # User-facing pages (dashboard, requests, approvals, users, audit-logs)
├── hooks/          # Custom React hooks (auth, data fetching)
└── components/     # Reusable UI components

server/
├── routes.ts       # API endpoint definitions
├── storage.ts      # Database abstraction layer
└── index.ts        # Express server setup

shared/
├── schema.ts       # Drizzle ORM schema & types
└── routes.ts       # API route definitions
```

## Key Implementation Details
- User IDs may have trailing whitespace in database - trim before using in SelectItem
- Department field is hidden for Super Admin users
- Super Admins display "All Departments" badge in user table
- Form validation uses Zod schemas with react-hook-form
- All user actions are logged to audit_logs table
- TanStack Query (React Query) handles data fetching and caching

## Running Locally
```bash
npm run dev  # Starts Express backend + Vite frontend dev server
npm run db:push  # Sync database schema
```

## Notes
- No session plan is being used for this project
- Dev Role Switcher in top bar allows testing different roles
- SelectItem values must not be empty strings (use "none" instead)
- Super admins automatically see all departments regardless of assignment
