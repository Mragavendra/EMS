import { z } from "zod";
import mongoose from "mongoose";
import { HttpError } from "./errors";

/** Validates `data` against `schema`, throwing a 400 with a readable message on failure. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => (issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message))
      .join("; ");
    throw new HttpError(400, message);
  }
  return result.data;
}

// ---------- Reusable field schemas ----------

export const objectId = z.string().refine((value) => mongoose.isValidObjectId(value), { message: "must be a valid id" });

export const dateKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be a date in YYYY-MM-DD format")
  // Date.parse rolls impossible days over (2026-02-31 becomes March 3), so the date must round-trip unchanged.
  .refine((value) => {
    const time = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
  }, { message: "must be a real date" });

export const monthKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "must be a month in YYYY-MM format");

export const yearNumber = z.coerce.number().int().min(2000).max(2100);

export const email = z.string().trim().toLowerCase().pipe(z.email("must be a valid email"));

export const password = z
  .string()
  .min(8, "must be at least 8 characters")
  .max(128, "must be at most 128 characters")
  .regex(/[A-Za-z]/, "must contain a letter")
  .regex(/\d/, "must contain a number");

export const personName = z.string().trim().min(1, "is required").max(120);

export const optionalText = (max: number) => z.string().trim().max(max).optional();

export const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "must be HH:MM (24-hour)");

// ---------- Pagination ----------

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export function paginate<T>(items: T[], total: number, page: number, limit: number): Page<T> {
  return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Escapes user input for safe use inside a RegExp. */
export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
