import { describe, expect, it } from "vitest";
import User from "../src/modules/user/user.module";
import Task from "../src/modules/task/task.module";
import Attendance from "../src/modules/attendance/attendance.module";
import LeaveRequest from "../src/modules/leave/leave-request.module";
import Notification from "../src/modules/notification/notification.module";
import { companyDateKey, addDays, companyDateTime } from "../src/shared/dates";
import { flagMissedCheckouts } from "../src/services/attendance/attendance.service";
import { makeTask, makeUser, organisation, signIn, today } from "./helpers";

describe("multiple admins", () => {
  it("lets an admin create another admin, who can sign in and manage people", async () => {
    const { admin } = await organisation();
    const client = await signIn(admin.email);
    const res = await client.post("/api/users").send({ name: "Second Admin", email: "admin2@example.com", role: "admin", temporaryPassword: "Welc0me123" });
    expect(res.status).toBe(201);
    expect(res.body.managerId).toBeNull();
    await User.updateOne({ _id: res.body._id }, { mustChangePassword: false });
    const second = await signIn("admin2@example.com", "Welc0me123");
    expect((await second.get("/api/users")).status).toBe(200);
  });

  it("never removes the last active admin, and admins can't change their own role", async () => {
    const { admin } = await organisation();
    const client = await signIn(admin.email);
    expect((await client.put(`/api/users/${admin.id}`).send({ role: "manager" })).status).toBe(400);

    const other = await makeUser("admin");
    // Now there are two admins: demoting the other one is fine…
    expect((await client.put(`/api/users/${other.id}`).send({ role: "manager" })).status).toBe(200);
    // …but the remaining admin can't be deactivated by anyone.
    const third = await makeUser("admin");
    const thirdClient = await signIn(third.email);
    await thirdClient.patch(`/api/users/${admin.id}/status`).send({ isActive: false }).expect(200);
    const res = await client.patch(`/api/users/${third.id}/status`).send({ isActive: false });
    expect(res.status).toBe(401); // the deactivated admin's session is gone
    const last = await thirdClient.patch(`/api/users/${third.id}/status`).send({ isActive: false });
    expect(last.status).toBe(400);
  });

  it("can reset another admin's password but not their own", async () => {
    const { admin } = await organisation();
    const other = await makeUser("admin");
    const client = await signIn(admin.email);
    await client.post(`/api/users/${other.id}/reset-password`).send({ temporaryPassword: "Temp0rary1" }).expect(200);
    expect((await client.post(`/api/users/${admin.id}/reset-password`).send({ temporaryPassword: "Temp0rary1" })).status).toBe(400);
  });
});

describe("company settings", () => {
  it("are editable by admins only and take effect immediately", async () => {
    const { admin, employee } = await organisation();
    const adminClient = await signIn(admin.email);
    const employeeClient = await signIn(employee.email);
    expect((await employeeClient.put("/api/settings").send({ workStart: "10:00" })).status).toBe(403);
    expect((await adminClient.put("/api/settings").send({ timezone: "Mars/Olympus" })).status).toBe(400);

    const saved = await adminClient.put("/api/settings").send({
      companyName: "Acme", workStart: "23:59", leaveAllowance: { casual: 5, sick: 5, earned: 5 },
    });
    expect(saved.status).toBe(200);
    expect((await employeeClient.get("/api/settings")).body.companyName).toBe("Acme");
    // Nobody is late before 23:59.
    expect((await employeeClient.post("/api/attendance/check-in")).body.isLate).toBe(false);
    const balance = await employeeClient.get("/api/leave/balance");
    expect(balance.body.balances.find((b: { type: string }) => b.type === "casual").base).toBe(5);
  });
});

describe("attendance corrections", () => {
  it("lets admins and the employee's manager fix a day, with a reason, and notifies the employee", async () => {
    const { admin, manager, employee, otherManager } = await organisation();
    const yesterday = addDays(companyDateKey(), -1);
    const managerClient = await signIn(manager.email);
    const res = await managerClient.put(`/api/attendance/user/${employee.id}/${yesterday}`).send({ checkIn: "09:00", checkOut: "17:30", reason: "Forgot to check in" });
    expect(res.status).toBe(200);
    expect(res.body.workedMinutes).toBe(510);
    expect(new Date(res.body.checkIn).getTime()).toBe(companyDateTime(yesterday, "09:00").getTime());
    expect(await Notification.countDocuments({ userId: employee._id, type: "attendance.corrected" })).toBe(1);

    const outsider = await signIn(otherManager.email);
    expect((await outsider.put(`/api/attendance/user/${employee.id}/${yesterday}`).send({ checkIn: "09:00", reason: "Nope" })).status).toBe(404);
    expect((await managerClient.put(`/api/attendance/user/${employee.id}/${addDays(companyDateKey(), 2)}`).send({ checkIn: "09:00", reason: "Future" })).status).toBe(400);
    expect((await managerClient.put(`/api/attendance/user/${employee.id}/${yesterday}`).send({ checkIn: "18:00", checkOut: "09:00", reason: "Backwards" })).status).toBe(400);

    const adminClient = await signIn(admin.email);
    await adminClient.delete(`/api/attendance/user/${employee.id}/${yesterday}`).send({ reason: "Was on leave" }).expect(204);
    expect(await Attendance.countDocuments({ userId: employee._id })).toBe(0);
  });

  it("flags past days without a check-out once", async () => {
    const { employee } = await organisation();
    const yesterday = addDays(companyDateKey(), -1);
    await Attendance.create({ userId: employee._id, date: yesterday, checkIn: new Date(Date.now() - 86400000) });
    await Attendance.create({ userId: employee._id, date: today(), checkIn: new Date() });
    await flagMissedCheckouts();
    await flagMissedCheckouts();
    expect((await Attendance.findOne({ date: yesterday }))!.missedCheckout).toBe(true);
    expect((await Attendance.findOne({ date: today() }))!.missedCheckout).toBe(false);
    expect(await Notification.countDocuments({ userId: employee._id, type: "attendance.missed_checkout" })).toBe(1);
  });
});

describe("leave balance management", () => {
  it("applies admin adjustments, and only admins can make them", async () => {
    const { admin, manager, employee } = await organisation();
    const year = Number(companyDateKey().slice(0, 4));
    const adminClient = await signIn(admin.email);
    const res = await adminClient.post("/api/leave/adjustments").send({ userId: employee.id, year, type: "casual", days: 3, reason: "Overtime during launch" });
    expect(res.status).toBe(201);
    const casual = res.body.balances.find((b: { type: string }) => b.type === "casual");
    expect(casual).toMatchObject({ adjusted: 3, allowance: casual.base + 3 });
    expect((await adminClient.post("/api/leave/adjustments").send({ userId: employee.id, year, type: "casual", days: 0.3, reason: "Bad" })).status).toBe(400);
    const managerClient = await signIn(manager.email);
    expect((await managerClient.post("/api/leave/adjustments").send({ userId: employee.id, year, type: "casual", days: 1, reason: "Nope" })).status).toBe(403);
    expect(await Notification.countDocuments({ userId: employee._id, type: "leave.adjusted" })).toBe(1);
  });

  it("gives mid-year joiners a proportional first-year allowance", async () => {
    const year = Number(companyDateKey().slice(0, 4));
    const joiner = await makeUser("employee", { joiningDate: new Date(`${year}-07-01T00:00:00Z`) });
    const client = await signIn(joiner.email);
    const res = await client.get(`/api/leave/balance?year=${year}`);
    // Joined in July: 6 of 12 months → half of 12 casual days.
    expect(res.body.balances.find((b: { type: string }) => b.type === "casual").base).toBe(6);
    const next = await client.get(`/api/leave/balance?year=${year + 1}`);
    expect(next.body.balances.find((b: { type: string }) => b.type === "casual").base).toBe(12);
  });

  it("carries unused earned leave forward up to the limit", async () => {
    const { admin } = await organisation();
    const year = Number(companyDateKey().slice(0, 4));
    const veteran = await makeUser("employee", { joiningDate: new Date(`${year - 2}-01-01T00:00:00Z`) });
    await LeaveRequest.create({ userId: veteran._id, type: "earned", startDate: `${year - 1}-03-02`, endDate: `${year - 1}-03-06`, days: 5, reason: "Trip", status: "approved" });
    const adminClient = await signIn(admin.email);
    await adminClient.put("/api/settings").send({ earnedCarryForwardMax: 8 }).expect(200);
    const res = await adminClient.get(`/api/leave/balance?userId=${veteran.id}&year=${year}`);
    // Last year: 15 earned - 5 used = 10 unused (plus up to 8 from the year before), capped at 8.
    const earned = res.body.balances.find((b: { type: string }) => b.type === "earned");
    expect(earned).toMatchObject({ carriedForward: 8, allowance: 23 });
  });
});

describe("admin control over tasks", () => {
  it("lets an admin reassign any task across teams, handing it to the new manager", async () => {
    const { admin, manager, employee, otherManager, otherEmployee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const client = await signIn(admin.email);
    const res = await client.put(`/api/tasks/${task.id}`).send({ assignedTo: otherEmployee.id, priority: "high" });
    expect(res.status).toBe(200);
    const saved = (await Task.findById(task._id))!;
    expect(saved.assignedTo.toString()).toBe(otherEmployee.id);
    expect(saved.assignedBy.toString()).toBe(otherManager.id);
    expect(await Notification.countDocuments({ userId: otherEmployee._id, type: "task.assigned" })).toBe(1);
  });

  it("lets an admin change status and delete, notifying both sides", async () => {
    const { admin, manager, employee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const client = await signIn(admin.email);
    await client.patch(`/api/tasks/${task.id}/status`).send({ status: "completed" }).expect(200);
    expect(await Notification.countDocuments({ type: "task.status", userId: { $in: [manager._id, employee._id] } })).toBe(2);
    await client.delete(`/api/tasks/${task.id}`).expect(204);
    expect(await Task.countDocuments()).toBe(0);
  });

  it("still keeps managers out of other teams' tasks", async () => {
    const { otherManager, manager, employee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const client = await signIn(otherManager.email);
    expect((await client.patch(`/api/tasks/${task.id}/status`).send({ status: "completed" })).status).toBe(404);
  });
});

