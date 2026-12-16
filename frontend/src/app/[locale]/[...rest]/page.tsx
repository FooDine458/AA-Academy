import { notFound } from "next/navigation";

// Sends unknown URLs under a locale to [locale]/not-found.tsx (next-intl pattern).
export default function CatchAllPage() {
  notFound();
}
