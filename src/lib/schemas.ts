import { z } from "zod";

// Shared form validation. The database enforces the same limits with CHECK
// constraints, so bypassing the browser doesn't bypass the rules.
export const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);
export const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letters and at least one number");

export const LoginInput = z.object({ email, password: z.string().min(1, "Enter your password") });
export const SignupInput = z
  .object({ email, password, confirm: z.string(), agree: z.literal(true, { message: "Please accept the terms" }) })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match", path: ["confirm"] });

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Pick a time");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const priority = z.enum(["high", "medium", "low"]);
const optId = z.string().uuid().nullable();

export const SessionInput = z
  .object({
    day,
    start_time: time,
    end_time: time,
    title: z.string().trim().min(1, "Give the session a title").max(120),
    description: z.string().max(1000, "Keep it under 1000 characters"),
    category_id: optId,
    priority,
  })
  .strict()
  .refine((v) => v.end_time > v.start_time, { message: "End time must be after start time", path: ["end_time"] });

export const TaskInput = z
  .object({
    day,
    title: z.string().trim().min(1, "Give the task a name").max(200),
    category_id: optId,
    priority,
    est_minutes: z.coerce.number().int().min(0).max(1440, "At most 24 hours"),
    deadline: time.nullable(),
    notes: z.string().max(2000, "Keep notes under 2000 characters"),
  })
  .strict();

export const TopicInput = z
  .object({
    name: z.string().trim().min(1, "Give the topic a name").max(100),
    module: z.string().trim().max(80, "Keep the module name under 80 characters"),
    notes: z.string().max(2000),
    target_date: day.nullable(),
  })
  .strict();

export const CategoryInput = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(60),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  })
  .strict();

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
