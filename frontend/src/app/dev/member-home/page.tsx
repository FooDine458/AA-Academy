import { redirect } from "next/navigation";

// The prototype became the real Home: log in as a member (nhem.dalin@example.com) to see it.
export default function MemberHomePage() {
  redirect("/en");
}
