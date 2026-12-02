import { describe, expect, it } from "vitest";
import User from "../src/modules/user/user.module";
import Task from "../src/modules/task/task.module";
import Department from "../src/modules/department/department.module";
import AuditLog from "../src/modules/audit/audit-log.module";
import { makeTask, makeUser, organisation, signIn } from "./helpers";

describe("user management", () => {
  it("creates accounts that must change their password, with an employee code and department", async () => {
    const { admin, manager } = await organisation();
    const department = await Department.create({ name: "Engineering" });
    const client = await signIn(admin.email);
    const res = await client.post("/api/users").send({
      name: "New Hire",
      email: "hire@example.com",
      role: "employee",
      managerId: manager.id,
      departmentId: department.id,
      designation: "Developer",
      joiningDate: "2026-01-15",
      temporaryPassword: "Welc0me123",
    });
    expect(res.status).toBe(201);
    expect(res.body.employeeCode).toMatch(/^EMP\d{4}$/);
    expect(res.body.departmentId.name).toBe("Engineering");
    expect(res.body.mustChangePassword).toBe(true);
    expect(await AuditLog.countDocuments({ action: "user.created" })).toBe(1);
  });

  it("rejects employees without an active manager", async () => {
    const { admin } = await organisation();
    const client = await signIn(admin.email);
    const res = await client.post("/api/users").send({
      name: "X", email: "x@example.com", role: "employee", temporaryPassword: "Welc0me123",
    });
    expect(res.status).toBe(400);
  });

  it("requires moving a manager's team before demoting them, then moves employees and open tasks", async () => {
    const { admin, manager, employee, otherManager } = await organisation();
    const open = await makeTask(manager._id, employee._id);
    const done = await makeTask(manager._id, employee._id, { status: "completed" });
    const client = await signIn(admin.email);

    const refused = await client.put(`/api/users/${manager.id}`).send({ role: "employee", managerId: otherManager.id });
    expect(refused.status).toBe(400);

    const ok = await client.put(`/api/users/${manager.id}`).send({
      role: "employee", managerId: otherManager.id, reassignToManagerId: otherManager.id,
    });
    expect(ok.status).toBe(200);
    expect((await User.findById(employee._id))!.managerId!.toString()).toBe(otherManager.id);
    expect((await Task.findById(open._id))!.assignedBy.toString()).toBe(otherManager.id);
    expect((await Task.findById(done._id))!.assignedBy.toString()).toBe(manager.id);
  });

  it("requires moving a manager's team before deactivating them", async () => {
    const { admin, manager, employee, otherManager } = await organisation();
    const client = await signIn(admin.email);
    expect((await client.patch(`/api/users/${manager.id}/status`).send({ isActive: false })).status).toBe(400);
    const ok = await client.patch(`/api/users/${manager.id}/status`).send({ isActive: false, reassignToManagerId: otherManager.id });
    expect(ok.status).toBe(200);
    expect((await User.findById(employee._id))!.managerId!.toString()).toBe(otherManager.id);
  });

  it("hands an employee's open tasks to their new manager", async () => {
    const { admin, manager, employee, otherManager } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const client = await signIn(admin.email);
    await client.put(`/api/users/${employee.id}`).send({ managerId: otherManager.id }).expect(200);
    expect((await Task.findById(task._id))!.assignedBy.toString()).toBe(otherManager.id);
  });

  it("deactivation signs the user out immediately", async () => {
    const { admin, employee } = await organisation();
    const employeeClient = await signIn(employee.email);
    const adminClient = await signIn(admin.email);
    await adminClient.patch(`/api/users/${employee.id}/status`).send({ isActive: false }).expect(200);
    expect((await employeeClient.get("/api/auth/me")).status).toBe(401);
  });

  it("admin password reset forces a change and ends existing sessions", async () => {
    const { admin, employee } = await organisation();
    const employeeClient = await signIn(employee.email);
    const adminClient = await signIn(admin.email);
    await adminClient.post(`/api/users/${employee.id}/reset-password`).send({ temporaryPassword: "Temp0rary1" }).expect(200);
    expect((await employeeClient.get("/api/auth/me")).status).toBe(401);
    const fresh = await signIn(employee.email, "Temp0rary1");
    expect((await fresh.get("/api/tasks")).body.code).toBe("PASSWORD_CHANGE_REQUIRED");
  });

  it("lets managers list only their own team, and employees nobody", async () => {
    const { manager, employee, otherEmployee } = await organisation();
    const managerClient = await signIn(manager.email);
    const res = await managerClient.get("/api/users");
    expect(res.body.items.map((u: { _id: string }) => u._id)).toEqual([employee.id]);
    expect((await managerClient.get(`/api/users/${otherEmployee.id}`)).status).toBe(404);
    const employeeClient = await signIn(employee.email);
    expect((await employeeClient.get("/api/users")).status).toBe(403);
  });

  it("searches and paginates the directory", async () => {
    const { admin } = await organisation();
    await makeUser("employee", { name: "Priya Sharma" });
    const client = await signIn(admin.email);
    const res = await client.get("/api/users?q=priya");
    expect(res.body.total).toBe(1);
    const page = await client.get("/api/users?limit=2&page=2");
    expect(page.body.items).toHaveLength(2);
    expect(page.body.pages).toBe(3);
  });

  it("never returns password hashes", async () => {
    const { admin } = await organisation();
    const client = await signIn(admin.email);
    const res = await client.get("/api/users");
    expect(JSON.stringify(res.body)).not.toMatch(/password"|\$2[aby]\$/);
  });
});

describe("profile photos", () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

  it("lets people set their own photo, admins set anyone's, and everyone view them", async () => {
    const { admin, employee, otherEmployee } = await organisation();
    const me = await signIn(employee.email);
    const res = await me.put(`/api/users/${employee.id}/avatar`).attach("file", png, "me.png");
    expect(res.status).toBe(200);
    expect(res.body.avatarUrl).toContain(`/api/users/${employee.id}/avatar?v=`);
    expect((await me.get("/api/auth/me")).body.avatarUrl).toBe(res.body.avatarUrl);

    const colleague = await signIn(otherEmployee.email);
    const image = await colleague.get(`/api/users/${employee.id}/avatar`);
    expect(image.status).toBe(200);
    expect(image.headers["content-type"]).toBe("image/png");
    expect((await colleague.put(`/api/users/${employee.id}/avatar`).attach("file", png, "x.png")).status).toBe(403);

    const adminClient = await signIn(admin.email);
    expect((await adminClient.put(`/api/users/${otherEmployee.id}/avatar`).attach("file", png, "x.png")).status).toBe(200);

    const removed = await me.delete(`/api/users/${employee.id}/avatar`);
    expect(removed.body.avatarUrl).toBeNull();
    expect((await colleague.get(`/api/users/${employee.id}/avatar`)).status).toBe(404);
  });

  it("only accepts real raster images", async () => {
    const { employee } = await organisation();
    const me = await signIn(employee.email);
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect((await me.put(`/api/users/${employee.id}/avatar`).attach("file", svg, { filename: "x.png", contentType: "image/png" })).status).toBe(400);
  });
});
