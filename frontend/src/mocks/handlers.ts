import { delay, http, HttpResponse } from "msw";
import { inquirySchema } from "@/features/contact/schema";

export const handlers = [
  http.post("/api/inquiries", async ({ request }) => {
    const parsed = inquirySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "form");
        errors[field] ??= issue.message;
      }
      return HttpResponse.json({ errors }, { status: 400 });
    }
    if (parsed.data.email.endsWith("@fail.example.com")) {
      return HttpResponse.json({ message: "Mock failure" }, { status: 500 });
    }
    await delay(600);
    return HttpResponse.json({ id: "INQ-MOCK-0001" }, { status: 201 });
  }),
];
