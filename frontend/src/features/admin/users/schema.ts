import { z } from "zod";

import { STAFF_ROLES } from "@/lib/auth/permissions";

// T5.2, P2.0-08: create a staff account with a staff role. The API decides who may assign which.
// Error `message` values are keys under Admin.users.errors; the form translates them.
export const createStaffSchema = z.object({
  name: z.string().trim().min(1, "nameRequired").max(100, "nameTooLong"),
  email: z.string().trim().pipe(z.email("emailInvalid")),
  role: z.enum(STAFF_ROLES, { error: "roleInvalid" }),
  password: z.string().min(8, "passwordTooShort").max(128, "passwordTooLong"),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
