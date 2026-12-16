import { siteConfig } from "@/lib/site-config";

type Division = {
  key: "lawFirm" | "company" | "academy";
  phone: string;
  email: string;
  mapUrl?: string;
};

// Contact details per division. Placeholder data until approved content arrives (T1.4).
export const officeMapUrl = "https://www.google.com/maps/search/?api=1&query=Phnom+Penh";

export const divisions: readonly Division[] = [
  { key: "lawFirm", phone: "012-000-201", email: "law@example.com", mapUrl: officeMapUrl },
  { key: "company", phone: "012-000-202", email: "contact@example.com" },
  { key: "academy", phone: siteConfig.contact.phone, email: siteConfig.contact.email },
];
