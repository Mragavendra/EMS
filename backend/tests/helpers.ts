import request from "supertest";
import { Types } from "mongoose";
import { createApp } from "../src/app";
import User, { UserRole } from "../src/modules/user/user.module";
import Task from "../src/modules/task/task.module";
import { addDays, companyDateKey, keyToUtcDate } from "../src/shared/dates";

export const app = createApp({ rateLimit: false });
export const PASSWORD = "Passw0rd!";

let counter = 0;

export async function makeUser(role: UserRole, overrides: Record<string, unknown> = {}) {
  counter += 1;
  return User.create({
    name: `${role} ${counter}`,
    email: `${role}${counter}@example.com`,
    password: PASSWORD,
    role,
    ...overrides,
  });
}

/** A signed-in client that keeps the session cookie and sends the CSRF header. */
export async function signIn(email: string, password = PASSWORD, target = app) {
  const agent = request.agent(target);
  const res = await agent.post("/api/auth/login").send({ email, password });
  if (res.status !== 200) throw new Error(`Sign-in failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return {
    get: (url: string) => agent.get(url),
    post: (url: string) => agent.post(url).set("X-Requested-With", "EMS"),
    put: (url: string) => agent.put(url).set("X-Requested-With", "EMS"),
    patch: (url: string) => agent.patch(url).set("X-Requested-With", "EMS"),
    delete: (url: string) => agent.delete(url).set("X-Requested-With", "EMS"),
    raw: agent,
  };
}

export type Client = Awaited<ReturnType<typeof signIn>>;

/** An admin, a manager with one employee, and a second manager with their own employee. */
export async function organisation() {
  const admin = await makeUser("admin");
  const manager = await makeUser("manager");
  const employee = await makeUser("employee", { managerId: manager._id });
  const otherManager = await makeUser("manager");
  const otherEmployee = await makeUser("employee", { managerId: otherManager._id });
  return { admin, manager, employee, otherManager, otherEmployee };
}

export const today = () => companyDateKey();
export const daysFromToday = (days: number) => addDays(companyDateKey(), days);

export async function makeTask(managerId: Types.ObjectId, employeeId: Types.ObjectId, overrides: Record<string, unknown> = {}) {
  return Task.create({
    title: "Prepare report",
    assignedBy: managerId,
    assignedTo: employeeId,
    dueDate: keyToUtcDate(daysFromToday(3)),
    ...overrides,
  });
}

/** The first Monday of March next year: a date range with no weekends to worry about. */
export function nextYearMonday() {
  const year = Number(companyDateKey().slice(0, 4)) + 1;
  let key = `${year}-03-01`;
  while (keyToUtcDate(key).getUTCDay() !== 1) key = addDays(key, 1);
  return key;
}
