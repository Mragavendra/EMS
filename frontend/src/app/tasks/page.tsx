import type { Metadata } from "next";
import TasksPage from "@/views/task/task.view";

export const metadata: Metadata = { title: "Tasks" };

/** Route: /tasks */
export default function Page() {
  return <TasksPage />;
}
