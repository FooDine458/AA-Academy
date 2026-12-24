import { useEffect, useState } from "react";

import { usePathname } from "@/i18n/navigation";
import { useSession } from "@/lib/auth/session";
import { features } from "@/lib/features";

import { getMyMembership, type Membership } from "./api";

/**
 * The signed-in student's membership while its benefits are active. Null for a normal account,
 * undefined until known. A failed request leaves the normal look: it only changes the design.
 */
export function useActiveMembership(): Membership | null | undefined {
  const { status, user } = useSession();
  // Asks again on each page, so a payment or an expiry shows without a reload.
  const pathname = usePathname();
  const student = status === "signed-in" && user.role === "student" && features.membership;
  const [membership, setMembership] = useState<Membership | null>();

  useEffect(() => {
    if (!student) return;
    let active = true;
    getMyMembership().then(
      (r) => active && setMembership(r.membership?.benefitActive ? r.membership : null),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [student, pathname]);

  return student ? membership : null;
}
