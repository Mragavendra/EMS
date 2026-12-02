import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import User from "../src/modules/user/user.module";
import { outbox } from "../src/shared/mailer";
import { app, makeUser, signIn, PASSWORD } from "./helpers";

describe("sign in", () => {
  it("sets an httpOnly session cookie that authenticates later requests", async () => {
    const user = await makeUser("employee");
    const res = await request(app).post("/api/auth/login").send({ email: user.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.user.password).toBeUndefined();
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toMatch(/mt_session=/);
    expect(cookie).toMatch(/HttpOnly/i);

    const client = await signIn(user.email);
    const me = await client.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(me.body.employeeCode).toMatch(/^EMP\d{4}$/);
  });

  it("rejects wrong passwords and deactivated accounts", async () => {
    const user = await makeUser("employee");
    expect((await request(app).post("/api/auth/login").send({ email: user.email, password: "nope" })).status).toBe(401);
    expect((await request(app).post("/api/auth/login").send({ email: "missing@example.com", password: "nope" })).status).toBe(401);
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await request(app).post("/api/auth/login").send({ email: user.email, password: PASSWORD })).status).toBe(403);
  });

  it("requires the CSRF header for cookie-authenticated writes", async () => {
    const user = await makeUser("employee");
    const client = await signIn(user.email);
    const res = await client.raw.post("/api/attendance/check-in");
    expect(res.status).toBe(403);
    expect((await client.post("/api/attendance/check-in")).status).toBe(201);
  });

  it("still accepts Bearer tokens for API clients", async () => {
    const user = await makeUser("employee");
    const login = await request(app).post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    const res = await request(app).post("/api/attendance/check-in").set("Authorization", `Bearer ${login.body.token}`);
    expect(res.status).toBe(201);
  });

  it("logs out by clearing the cookie", async () => {
    const user = await makeUser("employee");
    const client = await signIn(user.email);
    await client.post("/api/auth/logout");
    expect((await client.get("/api/auth/me")).status).toBe(401);
  });

  it("limits repeated failed sign-ins", async () => {
    const limited = createApp({ rateLimit: true });
    const user = await makeUser("employee");
    for (let i = 0; i < 10; i++) {
      await request(limited).post("/api/auth/login").send({ email: user.email, password: "wrong" });
    }
    const res = await request(limited).post("/api/auth/login").send({ email: user.email, password: PASSWORD });
    expect(res.status).toBe(429);
  });
});

describe("passwords", () => {
  it("forces a password change before anything else when an admin created the account", async () => {
    const user = await makeUser("employee", { mustChangePassword: true });
    const client = await signIn(user.email);
    const blocked = await client.get("/api/tasks");
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("PASSWORD_CHANGE_REQUIRED");
    expect((await client.get("/api/auth/me")).body.mustChangePassword).toBe(true);

    const changed = await client.post("/api/auth/change-password").send({ currentPassword: PASSWORD, newPassword: "NewPassw0rd" });
    expect(changed.status).toBe(200);
    expect((await client.get("/api/tasks")).status).toBe(200);
  });

  it("requires the current password and a strong new one", async () => {
    const user = await makeUser("employee");
    const client = await signIn(user.email);
    expect((await client.post("/api/auth/change-password").send({ currentPassword: "wrong", newPassword: "NewPassw0rd" })).status).toBe(400);
    expect((await client.post("/api/auth/change-password").send({ currentPassword: PASSWORD, newPassword: "short" })).status).toBe(400);
    expect((await client.post("/api/auth/change-password").send({ currentPassword: PASSWORD, newPassword: "lettersonly" })).status).toBe(400);
  });

  it("signs out other sessions after a password change but keeps the current one", async () => {
    const user = await makeUser("employee");
    const laptop = await signIn(user.email);
    const phone = await signIn(user.email);
    await laptop.post("/api/auth/change-password").send({ currentPassword: PASSWORD, newPassword: "NewPassw0rd" }).expect(200);
    expect((await laptop.get("/api/auth/me")).status).toBe(200);
    expect((await phone.get("/api/auth/me")).status).toBe(401);
  });

  it("does not allow changing the password through the profile endpoint", async () => {
    const user = await makeUser("employee");
    const client = await signIn(user.email);
    await client.patch("/api/auth/me").send({ password: "Hijack3d!" }).expect(200);
    await signIn(user.email, PASSWORD); // old password still works
  });

  it("requires the current password to change email", async () => {
    const user = await makeUser("employee");
    const client = await signIn(user.email);
    expect((await client.patch("/api/auth/me").send({ email: "new@example.com" })).status).toBe(400);
    const ok = await client.patch("/api/auth/me").send({ email: "new@example.com", currentPassword: PASSWORD });
    expect(ok.body.email).toBe("new@example.com");
  });

  it("resets a forgotten password with an emailed, single-use link", async () => {
    const user = await makeUser("employee");
    const other = await signIn(user.email);
    const res = await request(app).post("/api/auth/forgot-password").send({ email: user.email });
    expect(res.status).toBe(200);
    // Unknown emails get the same answer and no email.
    await request(app).post("/api/auth/forgot-password").send({ email: "nobody@example.com" }).expect(200);
    expect(outbox).toHaveLength(1);

    const token = outbox[0].text.match(/token=([a-f0-9]+)/)![1];
    await request(app).post("/api/auth/reset-password").send({ token, password: "Rec0vered!" }).expect(200);
    await request(app).post("/api/auth/reset-password").send({ token, password: "Again123!" }).expect(400);
    await signIn(user.email, "Rec0vered!");
    expect((await other.get("/api/auth/me")).status).toBe(401);
  });
});
