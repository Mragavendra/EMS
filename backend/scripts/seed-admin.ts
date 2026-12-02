import { config } from "../src/config/env";
import mongoose from "mongoose";
import { connectDB } from "../src/config/database";
import User from "../src/modules/user/user.module";
import { password } from "../src/shared/validation";

async function seedAdmin() {
  const email = (process.env.ADMIN_EMAIL || "admin@EMS.com").toLowerCase();
  const name = process.env.ADMIN_NAME || "System Admin";
  await connectDB(config.mongoUri);

  if (await User.exists({ role: "admin" })) {
    console.log("An administrator already exists; no account was created.");
    return;
  }
  const check = password.safeParse(process.env.ADMIN_PASSWORD ?? "");
  if (!check.success) {
    throw new Error(
      `ADMIN_PASSWORD ${check.error.issues.map((issue) => issue.message).join(", ")}. Set it in backend/.env before seeding.`,
    );
  }

  await User.create({ name, email, password: check.data, role: "admin" });
  console.log(`Administrator created for ${email}.`);
}

seedAdmin()
  .catch((error: unknown) => {
    console.error("Failed to seed administrator:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
