import { describe, expect, it } from "vitest";
import Task from "../src/modules/task/task.module";
import TaskComment from "../src/modules/task/task-comment.module";
import LeaveRequest from "../src/modules/leave/leave-request.module";
import Notification from "../src/modules/notification/notification.module";
import { addDays, companyDateKey, keyToUtcDate } from "../src/shared/dates";
import { escalateStaleRequests as escalateStaleLeave } from "../src/services/leave/leave.service";
import { daysFromToday, makeTask, makeUser, nextYearMonday, organisation, signIn, today } from "./helpers";

describe("task review", () => {
  it("makes employees submit work for review and lets the manager accept or send it back", async () => {
    const { manager, employee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const employeeClient = await signIn(employee.email);
    const managerClient = await signIn(manager.email);

    expect((await employeeClient.patch(`/api/tasks/${task.id}/status`).send({ status: "completed" })).status).toBe(403);
    const submitted = await employeeClient.patch(`/api/tasks/${task.id}/status`).send({ status: "in_review" });
    expect(submitted.body.status).toBe("in_review");
    expect(submitted.body.submittedAt).toBeTruthy();
    expect(await Notification.countDocuments({ userId: manager._id, type: "task.review_requested" })).toBe(1);

    expect((await managerClient.patch(`/api/tasks/${task.id}/review`).send({ decision: "send_back" })).status).toBe(400);
    const back = await managerClient.patch(`/api/tasks/${task.id}/review`).send({ decision: "send_back", comment: "Add the tests" });
    expect(back.body.status).toBe("in_progress");
    expect(await TaskComment.countDocuments({ taskId: task._id, body: "Add the tests" })).toBe(1);
    expect(await Notification.countDocuments({ userId: employee._id, type: "task.sent_back" })).toBe(1);

    await employeeClient.patch(`/api/tasks/${task.id}/status`).send({ status: "in_review" }).expect(200);
    const accepted = await managerClient.patch(`/api/tasks/${task.id}/review`).send({ decision: "accept" });
    expect(accepted.body.status).toBe("completed");
    expect(accepted.body.completedAt).toBeTruthy();
    expect((await managerClient.patch(`/api/tasks/${task.id}/review`).send({ decision: "accept" })).status).toBe(409);
    expect((await employeeClient.patch(`/api/tasks/${task.id}/status`).send({ status: "in_progress" })).status).toBe(403);

    const history = await managerClient.get(`/api/tasks/${task.id}/activity`);
    expect(history.body.map((e: { summary: string }) => e.summary).join(" | ")).toMatch(/sent back – Add the tests/);
    expect((await managerClient.get("/api/tasks/summary")).body.completed).toBe(1);
  });
});

describe("assigning work", () => {
  it("assigns one task to several people at once, or to nobody if any assignee is invalid", async () => {
    const { manager, employee, otherEmployee } = await organisation();
    const second = await makeUser("employee", { managerId: manager._id });
    const client = await signIn(manager.email);
    const body = { title: "Complete security training", dueDate: daysFromToday(5) };

    expect((await client.post("/api/tasks").send({ ...body, assignedTo: [employee.id, otherEmployee.id] })).status).toBe(400);
    expect(await Task.countDocuments()).toBe(0);

    const res = await client.post("/api/tasks").send({ ...body, assignedTo: [employee.id, second.id] });
    expect(res.status).toBe(201);
    expect(res.body.items).toHaveLength(2);
    expect(await Notification.countDocuments({ type: "task.assigned" })).toBe(2);
  });

  it("shows open and overdue work per team member", async () => {
    const { manager, employee, otherManager, otherEmployee } = await organisation();
    await makeTask(manager._id, employee._id);
    await makeTask(manager._id, employee._id, { dueDate: keyToUtcDate(daysFromToday(-1)) });
    await makeTask(manager._id, employee._id, { status: "completed" });
    await makeTask(otherManager._id, otherEmployee._id);
    const client = await signIn(manager.email);
    const res = await client.get("/api/tasks/workload");
    expect(res.body).toEqual([{ userId: employee.id, open: 2, overdue: 1, inReview: 0 }]);
  });
});

describe("leave decisions with context", () => {
  it("shows the approver who else is off, the balance and history", async () => {
    const { manager, employee, otherManager } = await organisation();
    const teammate = await makeUser("employee", { managerId: manager._id });
    const monday = nextYearMonday();
    await LeaveRequest.create({ userId: teammate._id, type: "casual", startDate: addDays(monday, 1), endDate: addDays(monday, 2), days: 2, reason: "Trip", status: "approved" });
    const request = await LeaveRequest.create({ userId: employee._id, type: "earned", startDate: monday, endDate: addDays(monday, 3), days: 4, reason: "Wedding" });

    const client = await signIn(manager.email);
    const res = await client.get(`/api/leave/${request.id}/context`);
    expect(res.status).toBe(200);
    expect(res.body.overlapping.map((o: { userId: { name: string } }) => o.userId.name)).toEqual([teammate.name]);
    expect(res.body.balances.find((b: { type: string }) => b.type === "earned").pending).toBe(4);
    expect(res.body.teamSize).toBe(2);

    const outsider = await signIn(otherManager.email);
    expect((await outsider.get(`/api/leave/${request.id}/context`)).status).toBe(404);
  });

  it("has a team calendar that hides leave types from colleagues", async () => {
    const { manager, employee } = await organisation();
    const teammate = await makeUser("employee", { managerId: manager._id });
    const month = companyDateKey().slice(0, 7);
    const day = `${month}-15`;
    await LeaveRequest.create({ userId: teammate._id, type: "sick", startDate: day, endDate: day, days: 1, reason: "Flu", status: "approved" });
    await LeaveRequest.create({ userId: employee._id, type: "casual", startDate: `${month}-20`, endDate: `${month}-20`, days: 1, reason: "Errand" });

    const employeeView = await (await signIn(employee.email)).get(`/api/leave/calendar?month=${month}`);
    expect(employeeView.body.entries).toHaveLength(1); // own pending request is hidden from the calendar view; teammate's approved leave shows
    expect(employeeView.body.entries[0].type).toBeNull();

    const managerView = await (await signIn(manager.email)).get(`/api/leave/calendar?month=${month}`);
    expect(managerView.body.entries).toHaveLength(2);
    expect(managerView.body.entries.find((e: { type: string }) => e.type === "sick")).toBeTruthy();
  });

  it("lets managers see a team member's leave history", async () => {
    const { manager, employee, otherManager } = await organisation();
    await LeaveRequest.create({ userId: employee._id, type: "casual", startDate: `${today().slice(0, 4)}-01-05`, endDate: `${today().slice(0, 4)}-01-05`, days: 1, reason: "Errand", status: "approved" });
    expect((await (await signIn(manager.email)).get(`/api/leave/user/${employee.id}`)).body).toHaveLength(1);
    expect((await (await signIn(otherManager.email)).get(`/api/leave/user/${employee.id}`)).status).toBe(404);
  });
});

describe("approvals don't get stuck", () => {
  it("also sends a request to admins when the manager is on leave today", async () => {
    const { admin, manager, employee } = await organisation();
    await LeaveRequest.create({ userId: manager._id, type: "casual", startDate: today(), endDate: today(), days: 1, reason: "Off", status: "approved" });
    const monday = nextYearMonday();
    const res = await (await signIn(employee.email)).post("/api/leave").send({ type: "casual", startDate: monday, endDate: monday, reason: "Errand" });
    expect(res.body.escalatedAt).toBeTruthy();
    expect(await Notification.countDocuments({ userId: admin._id, type: "leave.requested" })).toBe(1);
    expect(await Notification.countDocuments({ userId: manager._id, type: "leave.requested" })).toBe(1);
  });

  it("escalates requests that waited too long, once", async () => {
    const { admin, employee } = await organisation();
    const monday = nextYearMonday();
    const old = await LeaveRequest.create({ userId: employee._id, type: "casual", startDate: monday, endDate: monday, days: 1, reason: "Errand" });
    await LeaveRequest.collection.updateOne({ _id: old._id }, { $set: { createdAt: new Date(Date.now() - 7 * 86400000) } });
    await LeaveRequest.create({ userId: employee._id, type: "casual", startDate: addDays(monday, 1), endDate: addDays(monday, 1), days: 1, reason: "Fresh" });

    await escalateStaleLeave();
    await escalateStaleLeave();
    expect(await Notification.countDocuments({ userId: admin._id, type: "leave.escalated" })).toBe(1);
    expect((await LeaveRequest.findById(old._id))!.escalatedAt).toBeTruthy();
  });
});
