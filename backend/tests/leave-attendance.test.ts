import { describe, expect, it } from "vitest";
import Holiday from "../src/modules/holiday/holiday.module";
import Attendance from "../src/modules/attendance/attendance.module";
import Notification from "../src/modules/notification/notification.module";
import { addDays } from "../src/shared/dates";
import { makeTask, nextYearMonday, organisation, signIn, today } from "./helpers";

describe("leave", () => {
  it("counts only working days, excluding weekends and holidays", async () => {
    const { employee } = await organisation();
    const monday = nextYearMonday();
    await Holiday.create({ date: addDays(monday, 2), name: "Festival" });
    const client = await signIn(employee.email);
    // Monday to the following Monday = 6 weekdays, minus 1 holiday.
    const res = await client.post("/api/leave").send({ type: "casual", startDate: monday, endDate: addDays(monday, 7), reason: "Family trip" });
    expect(res.status).toBe(201);
    expect(res.body.days).toBe(5);
  });

  it("refuses overlapping requests and requests beyond the balance", async () => {
    const { employee } = await organisation();
    const monday = nextYearMonday();
    const client = await signIn(employee.email);
    await client.post("/api/leave").send({ type: "sick", startDate: monday, endDate: monday, reason: "Unwell" }).expect(201);
    expect((await client.post("/api/leave").send({ type: "casual", startDate: monday, endDate: addDays(monday, 1), reason: "Again" })).status).toBe(409);
    // 3 weeks of casual leave = 15 working days > 12 allowed.
    const tooLong = await client.post("/api/leave").send({ type: "casual", startDate: addDays(monday, 7), endDate: addDays(monday, 27), reason: "Long trip" });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.message).toMatch(/Not enough casual leave/);
  });

  it("is approved by the employee's own manager only, who is notified", async () => {
    const { admin, manager, employee, otherManager } = await organisation();
    const monday = nextYearMonday();
    const employeeClient = await signIn(employee.email);
    const created = await employeeClient.post("/api/leave").send({ type: "earned", startDate: monday, endDate: addDays(monday, 1), reason: "Wedding" });
    expect(await Notification.countDocuments({ userId: manager._id, type: "leave.requested" })).toBe(1);

    const other = await signIn(otherManager.email);
    expect((await other.get("/api/leave/approvals")).body.total).toBe(0);
    expect((await other.patch(`/api/leave/${created.body._id}/decision`).send({ status: "approved" })).status).toBe(404);
    expect((await employeeClient.patch(`/api/leave/${created.body._id}/decision`).send({ status: "approved" })).status).toBe(403);

    const managerClient = await signIn(manager.email);
    expect((await managerClient.get("/api/leave/approvals")).body.total).toBe(1);
    const approved = await managerClient.patch(`/api/leave/${created.body._id}/decision`).send({ status: "approved" });
    expect(approved.status).toBe(200);
    expect(approved.body.reviewedBy.name).toBe(manager.name);

    const balance = await employeeClient.get(`/api/leave/balance?year=${monday.slice(0, 4)}`);
    expect(balance.body.balances.find((b: { type: string }) => b.type === "earned")).toMatchObject({ used: 2, remaining: 13 });

    // A manager's own leave goes to admins.
    const managerLeave = await managerClient.post("/api/leave").send({ type: "casual", startDate: addDays(monday, 7), endDate: addDays(monday, 7), reason: "Errand" });
    expect(managerLeave.status).toBe(201);
    expect(await Notification.countDocuments({ userId: admin._id, type: "leave.requested" })).toBe(1);
  });

  it("needs a note to reject, and the requester can cancel future leave", async () => {
    const { manager, employee } = await organisation();
    const monday = nextYearMonday();
    const employeeClient = await signIn(employee.email);
    const managerClient = await signIn(manager.email);
    const first = await employeeClient.post("/api/leave").send({ type: "casual", startDate: monday, endDate: monday, reason: "Errand" });
    expect((await managerClient.patch(`/api/leave/${first.body._id}/decision`).send({ status: "rejected" })).status).toBe(400);
    await managerClient.patch(`/api/leave/${first.body._id}/decision`).send({ status: "rejected", note: "Release week" }).expect(200);

    const second = await employeeClient.post("/api/leave").send({ type: "casual", startDate: addDays(monday, 1), endDate: addDays(monday, 1), reason: "Errand" });
    await managerClient.patch(`/api/leave/${second.body._id}/decision`).send({ status: "approved" }).expect(200);
    const cancelled = await employeeClient.patch(`/api/leave/${second.body._id}/cancel`);
    expect(cancelled.body.status).toBe("cancelled");
  });
});

describe("attendance", () => {
  it("checks in once and out once per day", async () => {
    const { employee } = await organisation();
    const client = await signIn(employee.email);
    expect((await client.post("/api/attendance/check-out")).status).toBe(400);
    expect((await client.post("/api/attendance/check-in")).status).toBe(201);
    expect((await client.post("/api/attendance/check-in")).status).toBe(409);
    const out = await client.post("/api/attendance/check-out");
    expect(out.status).toBe(200);
    expect(out.body.workedMinutes).toBeGreaterThanOrEqual(0);
    expect((await client.post("/api/attendance/check-out")).status).toBe(409);
    expect((await client.get("/api/attendance/today")).body.record.date).toBe(today());
  });

  it("shows managers who is in today, for their team only", async () => {
    const { manager, employee, otherEmployee } = await organisation();
    await Attendance.create({ userId: employee._id, date: today(), checkIn: new Date(), isLate: true });
    await Attendance.create({ userId: otherEmployee._id, date: today(), checkIn: new Date() });
    const client = await signIn(manager.email);
    const res = await client.get("/api/attendance/team");
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(1);
    expect(res.body.rows[0].status).toBe("late");
    expect(res.body.totals).toMatchObject({ people: 1, present: 1, late: 1 });
  });

  it("summarises the month for the user", async () => {
    const { employee } = await organisation();
    await Attendance.create({ userId: employee._id, date: today(), checkIn: new Date(Date.now() - 3600_000), checkOut: new Date(), workedMinutes: 60 });
    const client = await signIn(employee.email);
    const res = await client.get("/api/attendance/me");
    expect(res.body.summary.present).toBe(1);
    expect(res.body.summary.avgWorkedHours).toBe(1);
  });
});

describe("reports and dashboard", () => {
  it("returns role-specific dashboards and team-scoped reports", async () => {
    const { admin, manager, employee } = await organisation();
    for (const user of [admin, manager, employee]) {
      const client = await signIn(user.email);
      const res = await client.get("/api/dashboard");
      expect(res.status).toBe(200);
      expect(res.body.role).toBe(user.role);
    }
    const managerClient = await signIn(manager.email);
    const report = await managerClient.get("/api/reports/tasks");
    expect(report.body.map((row: { name: string }) => row.name)).toEqual([employee.name]);
    expect((await managerClient.get("/api/reports/attendance")).status).toBe(200);
    expect((await managerClient.get("/api/reports/leave")).status).toBe(200);
    expect((await managerClient.get("/api/audit")).status).toBe(403);
    const employeeClient = await signIn(employee.email);
    expect((await employeeClient.get("/api/reports/tasks")).status).toBe(403);
  });

  it("counts tasks waiting for review in the task report", async () => {
    const { manager, employee } = await organisation();
    await makeTask(manager._id, employee._id, { status: "in_review" });
    await makeTask(manager._id, employee._id);
    const report = await (await signIn(manager.email)).get("/api/reports/tasks");
    expect(report.body[0]).toMatchObject({ total: 2, inReview: 1, pending: 1, inProgress: 0, completed: 0 });
  });
});
