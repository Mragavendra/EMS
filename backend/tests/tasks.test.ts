import { describe, expect, it } from "vitest";
import Notification from "../src/modules/notification/notification.module";
import { keyToUtcDate } from "../src/shared/dates";
import { sendDueReminders } from "../src/services/task/task.service";
import { daysFromToday, makeTask, organisation, signIn, today } from "./helpers";

describe("tasks", () => {
  it("lets a manager assign work only to their own active employees", async () => {
    const { manager, employee, otherEmployee } = await organisation();
    const client = await signIn(manager.email);
    const body = { title: "Write docs", priority: "high", dueDate: daysFromToday(2) };
    expect((await client.post("/api/tasks").send({ ...body, assignedTo: otherEmployee.id })).status).toBe(400);
    const res = await client.post("/api/tasks").send({ ...body, assignedTo: employee.id });
    expect(res.status).toBe(201);
    expect(res.body.assignedTo.name).toBe(employee.name);
    expect(await Notification.countDocuments({ userId: employee._id, type: "task.assigned" })).toBe(1);
  });

  it("rejects due dates in the past", async () => {
    const { manager, employee } = await organisation();
    const client = await signIn(manager.email);
    const res = await client.post("/api/tasks").send({ title: "Late", assignedTo: employee.id, dueDate: daysFromToday(-1) });
    expect(res.status).toBe(400);
    expect((await client.post("/api/tasks").send({ title: "Today", assignedTo: employee.id, dueDate: today() })).status).toBe(201);
  });

  it("rejects calendar dates that don't exist", async () => {
    const { manager, employee } = await organisation();
    const client = await signIn(manager.email);
    const year = Number(today().slice(0, 4)) + 1;
    const res = await client.post("/api/tasks").send({ title: "Ghost day", assignedTo: employee.id, dueDate: `${year}-02-31` });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/real date/);
  });

  it("keeps roles isolated", async () => {
    const { admin, manager, employee, otherManager, otherEmployee } = await organisation();
    const mine = await makeTask(manager._id, employee._id);
    const theirs = await makeTask(otherManager._id, otherEmployee._id);

    const employeeClient = await signIn(employee.email);
    expect((await employeeClient.get("/api/tasks")).body.items.map((t: { _id: string }) => t._id)).toEqual([mine.id]);
    expect((await employeeClient.get(`/api/tasks/${theirs.id}`)).status).toBe(404);
    expect((await employeeClient.patch(`/api/tasks/${theirs.id}/status`).send({ status: "completed" })).status).toBe(404);
    expect((await employeeClient.post("/api/tasks").send({})).status).toBe(403);

    const managerClient = await signIn(manager.email);
    expect((await managerClient.put(`/api/tasks/${theirs.id}`).send({ title: "Hijacked" })).status).toBe(404);
    expect((await managerClient.delete(`/api/tasks/${theirs.id}`)).status).toBe(404);

    const adminClient = await signIn(admin.email);
    expect((await adminClient.get("/api/tasks")).body.total).toBe(2);
  });

  it("tracks status changes in the activity history and notifies the manager", async () => {
    const { manager, employee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const client = await signIn(employee.email);
    const res = await client.patch(`/api/tasks/${task.id}/status`).send({ status: "in_progress" });
    expect(res.status).toBe(200);

    const activity = await client.get(`/api/tasks/${task.id}/activity`);
    expect(activity.body[0].summary).toMatch(/pending to in progress/);
    expect(await Notification.countDocuments({ userId: manager._id, type: "task.status" })).toBe(1);
  });

  it("filters, counts overdue work and paginates", async () => {
    const { manager, employee } = await organisation();
    await makeTask(manager._id, employee._id, { title: "Old one", dueDate: keyToUtcDate(daysFromToday(-2)) });
    await makeTask(manager._id, employee._id, { title: "Old but done", dueDate: keyToUtcDate(daysFromToday(-2)), status: "completed" });
    for (let i = 0; i < 3; i++) await makeTask(manager._id, employee._id, { title: `Future ${i}`, priority: "high" });
    const client = await signIn(manager.email);

    const overdue = await client.get("/api/tasks?overdue=true");
    expect(overdue.body.items.map((t: { title: string }) => t.title)).toEqual(["Old one"]);
    expect((await client.get("/api/tasks?q=future")).body.total).toBe(3);
    expect((await client.get("/api/tasks?priority=high&limit=2")).body).toMatchObject({ total: 3, pages: 2 });
    expect((await client.get("/api/tasks?sort=-priority")).body.items[0].priority).toBe("high");

    const summary = await client.get("/api/tasks/summary");
    expect(summary.body).toMatchObject({ total: 5, completed: 1, pending: 4, overdue: 1 });
  });

  it("supports comments from both sides", async () => {
    const { manager, employee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const employeeClient = await signIn(employee.email);
    await employeeClient.post(`/api/tasks/${task.id}/comments`).send({ body: "Blocked on access" }).expect(201);
    const managerClient = await signIn(manager.email);
    await managerClient.post(`/api/tasks/${task.id}/comments`).send({ body: "Granted" }).expect(201);
    const comments = await employeeClient.get(`/api/tasks/${task.id}/comments`);
    expect(comments.body.map((c: { body: string }) => c.body)).toEqual(["Blocked on access", "Granted"]);
    expect(await Notification.countDocuments({ userId: manager._id, type: "task.comment" })).toBe(1);
  });

  it("stores, downloads and deletes attachments", async () => {
    const { manager, employee, otherEmployee } = await organisation();
    const task = await makeTask(manager._id, employee._id);
    const client = await signIn(employee.email);
    const uploaded = await client.post(`/api/tasks/${task.id}/attachments`).attach("file", Buffer.from("hello world"), "notes.txt");
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.size).toBe(11);

    const download = await client.get(`/api/tasks/${task.id}/attachments/${uploaded.body._id}/download`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => cb(null, Buffer.concat(chunks)));
    });
    expect(download.status).toBe(200);
    expect(download.headers["content-disposition"]).toMatch(/attachment/);
    expect((download.body as Buffer).toString()).toBe("hello world");

    const outsider = await signIn(otherEmployee.email);
    expect((await outsider.get(`/api/tasks/${task.id}/attachments`)).status).toBe(404);

    await client.delete(`/api/tasks/${task.id}/attachments/${uploaded.body._id}`).expect(204);
    expect((await client.get(`/api/tasks/${task.id}/attachments`)).body).toHaveLength(0);
  });

  it("sends one due-soon reminder per task", async () => {
    const { manager, employee } = await organisation();
    await makeTask(manager._id, employee._id, { dueDate: keyToUtcDate(daysFromToday(1)) });
    await makeTask(manager._id, employee._id, { dueDate: keyToUtcDate(daysFromToday(5)) });
    await sendDueReminders();
    await sendDueReminders();
    expect(await Notification.countDocuments({ userId: employee._id, type: "task.due_soon" })).toBe(1);
  });
});
