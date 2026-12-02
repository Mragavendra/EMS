import { ReactNode } from "react";
import { Avatar } from "@/components/ui";

interface PersonLike {
  name: string;
  avatarUrl?: string | null;
  designation?: string;
  email?: string;
}

/** A person in a table cell: photo, name and a subtitle (job title or email by default). */
export function PersonCell({ person, subtitle, size = "sm" }: { person: PersonLike; subtitle?: ReactNode; size?: "sm" | "md" }) {
  const secondary = subtitle ?? person.designation ?? person.email;
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={person.name} src={person.avatarUrl} size={size} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-900">{person.name}</span>
        {secondary && <span className="block truncate text-xs text-zinc-500">{secondary}</span>}
      </span>
    </span>
  );
}
