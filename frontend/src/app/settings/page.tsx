import type { Metadata } from "next";
import SettingsPage from "@/views/settings/settings.view";

export const metadata: Metadata = { title: "Settings" };

/** Route: /settings */
export default function Page() {
  return <SettingsPage />;
}
