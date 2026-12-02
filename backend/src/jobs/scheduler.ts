import { sendDueReminders } from "../services/task/task.service";
import { flagMissedCheckouts } from "../services/attendance/attendance.service";
import { escalateStaleRequests } from "../services/leave/leave.service";
import { logger } from "../shared/logger";

/** Background jobs. Each lives in its module's service; this file only schedules them. */
const JOBS: { name: string; run: () => Promise<void> }[] = [
  { name: "task due-date reminders", run: sendDueReminders },
  { name: "missed check-out flags", run: flagMissedCheckouts },
  { name: "leave escalation", run: escalateStaleRequests },
];

async function runAll() {
  for (const job of JOBS) {
    try {
      await job.run();
    } catch (error) {
      logger.error({ err: error, job: job.name }, "Background job failed");
    }
  }
}

/** Runs every job now and then hourly. Returns a function that stops the schedule. */
export function startScheduler(intervalMs = 60 * 60 * 1000) {
  void runAll();
  const timer = setInterval(() => void runAll(), intervalMs);
  timer.unref();
  return () => clearInterval(timer);
}
