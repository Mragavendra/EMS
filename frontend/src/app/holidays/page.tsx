import type { Metadata } from "next";
import HolidaysPage from "@/views/holiday/holiday.view";

export const metadata: Metadata = { title: "Holidays" };

/** Route: /holidays */
export default function Page() {
  return <HolidaysPage />;
}
