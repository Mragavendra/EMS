# EMS

EMS is an employee management system for small teams: people and departments, task assignment, attendance, leave, reports and an audit log, with separate views for admins, managers and employees.

- `backend/` is the Express 5 + Mongoose API (TypeScript).
- `frontend/` is the Next.js 16 app. It proxies `/api/*` to the backend, so the browser only ever talks to one origin.

## Project structure

### Backend (`backend/src`)

The code is grouped by **what kind of file it is**. Inside each of those folders there is **one folder per feature**, so you always find a file at `<kind>/<feature>/<feature>.<kind>.ts`. For example, everything for tasks lives here:

```
modules/task/task.module.ts            the database shape (Mongoose model)
routes/task/task.routes.ts             the URLs (/api/tasks/...) and who may call them
controllers/task/task.controller.ts    reads the request, calls the service, sends the response
services/task/task.service.ts          the business rules and database work
validations/task/task.validation.ts    what valid input looks like (Zod)
```

The whole layout:

```
server.ts            Starts the app: connects to MongoDB, loads settings, starts background jobs
app.ts               Builds the Express app: security headers, CORS, logging, JSON, rate limits

modules/             Database models, one folder each:
                       user · task · attendance · leave · department · holiday
                       notification · audit · settings · counter
routes/              index.ts lists every URL prefix; then one folder per feature
controllers/         One folder per feature
services/            One folder per feature (task/ also has task-comment and task-attachment;
                       leave/ also has leave-balance; attendance/ also has attendance-summary)
validations/         One folder per feature

config/              env.ts (all environment variables, typed) · database.ts
middleware/          auth (sessions, roles) · error-handler · rate-limit · upload (multer)
shared/              Helpers used everywhere: errors, validation helpers, dates, logger, mailer, file storage, jwt
jobs/scheduler.ts    Runs background jobs hourly (due-date reminders, missed check-outs, leave escalation)
```

Features: `auth`, `user`, `department`, `task`, `attendance`, `leave`, `holiday`, `notification`, `report`, `dashboard`, `audit`, `settings`. (`auth`, `report` and `dashboard` have no database model of their own, so they have no folder under `modules/`.)

**Admins, managers and employees are all users.** They're stored in one `user` model and told apart by the `role` field. Everything about people (creating an employee or a manager, editing, deactivating, photos) is in `modules/user`, `controllers/user`, `services/user` and `routes/user`.

**How a request flows:** `routes` → `controller` (checks the input with `validations`) → `service` (rules + `modules`) → response. Services throw errors from `shared/errors.ts` (e.g. `notFound("Task")`), and `middleware/error-handler.ts` turns them into JSON responses.

**To add a feature** (say, `payroll`): create `modules/payroll/payroll.module.ts`, `validations/payroll/payroll.validation.ts`, `services/payroll/payroll.service.ts`, `controllers/payroll/payroll.controller.ts` and `routes/payroll/payroll.routes.ts`, then add one line to `routes/index.ts`.

`scripts/seed-admin.ts` creates the first admin. `tests/` holds the API tests (one file per area).

### Frontend (`frontend/src`)

The frontend follows the same idea as the backend: **a folder for each kind of file, with one folder per feature inside**. For example, everything for tasks:

```
app/tasks/page.tsx                    the URL /tasks (Next.js needs this file here)
views/task/task.view.tsx              the full Tasks screen
components/task/task-form.tsx         pieces of that screen: the form…
components/task/task-drawer.tsx       …and the side panel
```

The whole layout:

```
app/<route>/page.tsx    Next.js routes. Tiny files: set the tab title and show the view
views/<feature>/        One full screen per file: <feature>.view.tsx (guarded by role)
                          auth/ has login, register, forgot/reset/change password
components/<feature>/   Pieces used by a feature's screen: forms, side panels, widgets
                          employee/ · task/ · attendance/ · leave/
components/ui/          The shared UI kit: Button, Card, form fields, Badge, Modal/Drawer, Tabs,
                          Pagination, icons and DataTable. Import from "@/components/ui".
components/layout/      App shell (sidebar + top bar), notification bell, sign-in layout, route guard
components/providers/   Toasts and confirmation dialogs (useToast, useConfirm)
hooks/                  useApi (load data) · useDebounced (search boxes)
validations/            Input rules shared by screens (auth/password.validation.ts)
types/                  The shapes of the data the API returns (User, Task, LeaveRequest, …)
lib/                    api.ts (fetch wrapper) · auth-context (who is signed in) · format (dates, labels, CSV)
```

Views: `landing`, `auth`, `dashboard`, `employee`, `department`, `task`, `attendance`, `leave`, `holiday`, `report`, `audit`, `settings`, `profile`.

**One table component for everything.** Every list uses `DataTable`. You declare columns once and it handles loading skeletons, errors, empty states, row clicks, expandable rows, a filter toolbar and pagination:

```tsx
<DataTable<Task>
  rows={data?.items}
  rowKey={(task) => task._id}
  loading={loading}
  onRowClick={(task) => open(task._id)}
  pagination={{ page, pages, total, limit, onPage: setPage }}
  columns={[
    { key: "title", header: "Task", cell: (task) => task.title },
    { key: "status", header: "Status", cell: (task) => <Badge tone={STATUS_TONE[task.status]}>{STATUS_LABEL[task.status]}</Badge> },
  ]}
/>
```

## What each role can do

| | Admin | Manager | Employee |
|---|---|---|---|
| People | Create (including other admins), edit, deactivate, reset passwords, move teams | View own team | — |
| Departments, holidays & settings | Manage | View holidays | View holidays |
| Tasks | See all; edit, reassign to any employee, change status, delete; view and download files (can't upload) | Create, edit, delete for own team; comment; attach files | See own; change status; comment; attach files |
| Attendance | See everyone; add or correct any day | Check in/out; see and correct own team | Check in/out; see own month |
| Leave | Approve anyone's; managers' leave comes here; adjust balances | Request; approve own team's | Request; cancel |
| Reports | Whole organisation | Own team | — |
| Audit log | Yes | — | — |

## Local setup

Requirements: Node.js 20 or newer and a MongoDB database (Atlas or local).

1. Install dependencies: `npm install` in both `backend/` and `frontend/`.
2. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI`, a long random `JWT_SECRET` and `ADMIN_PASSWORD` (at least 8 characters with a letter and a number).
3. In `backend/`, run `npm run seed:admin` once, then `npm run dev` (port 4000).
4. Copy `frontend/.env.example` to `frontend/.env.local` (`BACKEND_URL=http://localhost:4000`), then run `npm run dev` in `frontend/` (port 3000).
5. Open http://localhost:3000 and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

Getting started as an admin: open **Settings** (company name, timezone, work start, weekends, leave policy), then add departments, managers and employees (each employee reports to a manager), and finally your company holidays. Add a second admin early so you're never locked out.

**Email.** Without SMTP settings, emails (password reset links, new-task and leave notices) are written to the backend log instead of being sent. Set the `SMTP_*` variables to send real email. In production the log only records that an email was skipped, never its contents, because reset links must not end up in logs. The server prints a warning at start-up if SMTP is missing.

## Security model

- Sessions are httpOnly, `SameSite=Lax` cookies holding a 7-day JWT. Every request re-checks the account, so deactivation and role changes apply immediately.
- Cookie-authenticated writes must send `X-Requested-With`, as a CSRF defence. API clients can use `Authorization: Bearer <token>` (the token is returned by `/api/auth/login`).
- Changing or resetting a password signs out every other session. Profile → "Sign out of all devices" does the same.
- Accounts created by an admin must replace their temporary password at first sign-in. The API enforces this, not just the UI.
- Passwords need at least 8 characters with a letter and a number. They're hashed with bcrypt (cost 12).
- Sign-in, password reset and the API as a whole are rate-limited. `helmet` sets the security headers.
- All input is validated with Zod. Users can only read and change records their role allows, and changes are recorded in the audit log.

## Business rules worth knowing

- **Admins:** there is always at least one active admin. The last one can't be deactivated or demoted, and admins can't change their own role.
- **Settings** (Settings page, stored in the database) override the `COMPANY_TIMEZONE`, `WORK_START`, `WEEKEND_DAYS` and `LEAVE_*` environment defaults and apply immediately.
- **Attendance corrections** by an admin or the employee's manager need a reason, notify the employee and are audit-logged. Past days with no check-out are flagged automatically and the employee is told to request a correction.
- **Leave balance** = base allowance + carried-forward earned leave (up to the configured maximum) + admin adjustments. People with a joining date in the current year get a proportional allowance (when enabled). Accounts without a joining date get the full allowance.
- **Admin task changes:** when an admin reassigns a task, it moves to the new assignee's manager.
- **Task review:** employees move tasks through Pending → In progress → In review. Only the manager (or an admin) can mark a task completed: they **accept** it or **send it back** with a required comment, which is added to the task's comments and history.
- **Assigning to several people** creates a separate copy of the task for each person. If any one of them isn't on the manager's team, nothing is created.
- **Leave escalation:** if an employee's manager is on leave or inactive when a request is made, admins get it straight away. Otherwise, requests still pending after 2 working days are sent to the admins once. Admins can approve any request, and escalated requests are marked "Escalated".
- **Team calendar:** managers and admins see approved and pending leave with types. Employees see when teammates are away (approved only), but not the leave type.

- **Demoting or deactivating a manager** who still has employees requires choosing another manager. The employees move, along with the open tasks the old manager had assigned them.
- **Moving an employee to a new manager** hands their open tasks to the new manager.
- **Leave days** count working days only (weekends and company holidays are skipped). Requests can't overlap or exceed the yearly balance (casual 12, sick 10, earned 15 by default; unpaid is unlimited). Rejections need a note.
- **Attendance** uses the company timezone (`COMPANY_TIMEZONE`). A check-in after `WORK_START` counts as late.
- **Due dates** are calendar dates. Tasks can't be created with a past due date. Assignees get one reminder when a task is due today or tomorrow.
- Files attached to tasks are stored in MongoDB GridFS (5 MB each by default), so no separate file storage is needed.

## Tests and checks

```bash
cd backend
npm run typecheck   # source and tests
npm test            # API tests against an in-memory MongoDB (downloaded on first run)

cd ../frontend
npx tsc --noEmit && npm run lint && npm run build
```

`.github/workflows/ci.yml` runs all of the above on every push and pull request.

The Postman collection in `backend/postman/` walks through the full flow: setup, first sign-in, tasks, attendance, leave, and role isolation. Set `adminPassword` and run the folders in order against a freshly seeded database.

## API overview

All routes are under `/api`. Everything except sign-in, password reset and health requires a session.

| Area | Routes |
|---|---|
| Auth | `POST /auth/login`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password`, `/auth/forgot-password`, `/auth/reset-password`; `GET/PATCH /auth/me` |
| Dashboard | `GET /dashboard` (role-specific) |
| People | `GET/POST /users`, `GET/PUT /users/:id`, `PATCH /users/:id/status`, `POST /users/:id/reset-password`, `GET /users/managers`, `GET /users/team` |
| Departments | `GET/POST /departments`, `PUT/DELETE /departments/:id` |
| Tasks | `GET/POST /tasks` (filters: `q`, `status`, `priority`, `assignedTo`, `overdue`, `sort`, `page`), `GET /tasks/summary`, `GET/PUT/DELETE /tasks/:id`, `PATCH /tasks/:id/status`, `/tasks/:id/comments`, `/tasks/:id/attachments`, `GET /tasks/:id/activity` |
| Attendance | `POST /attendance/check-in`, `/attendance/check-out`; `GET /attendance/today`, `/attendance/me?month=`, `/attendance/team?date=`, `/attendance/user/:id` |
| Leave | `GET /leave/types`, `/leave/balance`, `/leave/me`, `/leave/approvals`; `POST /leave`; `PATCH /leave/:id/decision`, `/leave/:id/cancel` |
| Holidays | `GET/POST /holidays`, `PUT/DELETE /holidays/:id` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all` |
| Reports | `GET /reports/tasks`, `/reports/attendance?month=`, `/reports/leave?year=` |
| Audit | `GET /audit` |
| Settings | `GET /settings`, `PUT /settings` (admin) |
| Corrections | `PUT/DELETE /attendance/user/:id/:date` (admin, manager), `GET/POST /leave/adjustments` (admin) |

List endpoints return `{ items, total, page, limit, pages }`.

## Deployment

- **API on Render or Railway.** `render.yaml` is a ready blueprint. Set `MONGODB_URI`, `FRONTEND_URL` (your Vercel URL) and the SMTP variables. `JWT_SECRET` is generated. Keep `TRUST_PROXY=1` so rate limiting sees real client IPs. Run `npm run seed:admin` once from a shell with the production environment.
- **Use an always-on plan and one instance.** The blueprint uses Render's `starter` plan. Free instances sleep when idle, which pauses the hourly jobs (due reminders, missed check-outs, leave escalation). Run a single instance: company settings are cached in memory and the jobs run inside the server, so a second instance would miss settings changes and send every reminder twice.
- **Frontend on Vercel.** Set the root directory to `frontend` and set `BACKEND_URL` to the API URL. Because the frontend proxies `/api`, the session cookie is first-party and no cross-site cookie settings are needed.
- **Database on MongoDB Atlas.** Restrict network access to your API host.
- Use unique production secrets, and rotate the admin password after the first sign-in.
