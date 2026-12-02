import type { Metadata } from "next";
import ProfilePage from "@/views/profile/profile.view";

export const metadata: Metadata = { title: "My profile" };

/** Route: /profile */
export default function Page() {
  return <ProfilePage />;
}
