import { z } from "zod";

// T5.2: Admin creates a staff account and assigns Coordinator or Admin.
// Error `message` values are keys under Admin.users.errors; the form translates them.
export const createStaffSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  email: z.string().trim().pipe(z.email("emailInvalid")),
  role: z.enum(["coordinator", "admin"], { error: "roleInvalid" }),
  password: z.string().min(8, "passwordTooShort").max(128, "passwordTooLong"),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
