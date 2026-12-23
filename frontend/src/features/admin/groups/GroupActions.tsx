"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState, type RefObject } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ControlField } from "@/features/admin/courses/CourseParts";
import { applyFieldErrors, errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";
import { useSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/permissions";

import { approveGroup, rejectGroup, type AdminGroupRegistration } from "./api";
import { rejectSchema, type RejectInput } from "./schema";

export type Outcome =
  | { kind: "approved" | "enrolled" | "rejected" }
  | { kind: "courseFull"; seats: number }
  | { kind: "alreadyEnrolled"; emails: string }
  | { kind: "registrationClosed" | "invalidStatus" | "forbidden" | "generic" };

function failureOf(e: unknown): Outcome {
  const body = (e instanceof ApiError ? e.body : null) as {
    code?: string;
    seatsLeft?: number;
    emails?: string[];
  } | null;
  if (body?.code === "course_full") return { kind: "courseFull", seats: body.seatsLeft ?? 0 };
  if (body?.code === "already_enrolled")
    return { kind: "alreadyEnrolled", emails: (body.emails ?? []).join(", ") };
  if (body?.code === "registration_closed") return { kind: "registrationClosed" };
  if (body?.code === "invalid_status") return { kind: "invalidStatus" };
  return { kind: errorStatus(e) === 403 ? "forbidden" : "generic" };
}

/**
 * Approve and reject. Success and state errors are reported to the page, which reloads the record;
 * focus then goes to the page message (`noticeRef`) because the used button may be gone. Other
 * failures stay in the dialog, so a typed reason is not lost.
 */
export function GroupActions({
  group,
  onDone,
  noticeRef,
}: {
  group: AdminGroupRegistration;
  onDone: (outcome: Outcome) => Promise<void>;
  noticeRef: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations("Admin.groups");
  const role = useSession().user?.role;
  const [open, setOpen] = useState<"approve" | "reject" | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const focusFailure = useCallback((node: HTMLElement | null) => node?.focus(), []);
  const done = useRef(false);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RejectInput>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });

  const canApprove = group.status === "pending_approval";
  const canReject = canApprove || group.status === "quote_requested";
  if (!role || !can(role, "groups.approve") || !canReject) return null;

  async function run(action: () => Promise<Outcome>) {
    setSaving(true);
    setFailed(false);
    let outcome: Outcome;
    try {
      outcome = await action();
    } catch (e) {
      setSaving(false);
      const status = errorStatus(e);
      if (status === 401 || applyFieldErrors(e, setError)) return;
      if (![403, 404, 409].includes(status)) return setFailed(true);
      outcome = failureOf(e);
    }
    await onDone(outcome);
    done.current = true;
    setSaving(false);
    setOpen(null);
    // The dialog may already be unmounted with its trigger, so focus the message directly too.
    requestAnimationFrame(() => noticeRef.current?.focus());
  }

  const toggle = (which: "approve" | "reject") => (next: boolean) => {
    if (saving) return;
    done.current = false;
    setFailed(false);
    reset();
    setOpen(next ? which : null);
  };
  const keepFocusOnNotice = (event: Event) => {
    if (!done.current || !noticeRef.current) return;
    event.preventDefault();
    noticeRef.current.focus();
  };
  const reasonError = errors.reason?.message;
  const failure = failed && (
    <p
      ref={focusFailure}
      tabIndex={-1}
      role="alert"
      className="mt-3 text-sm font-semibold text-destructive outline-none"
    >
      {t("outcome.generic", { seats: 0, emails: "" })}
    </p>
  );

  return (
    <div className="flex flex-wrap gap-2">
      {canApprove && (
        <Dialog open={open === "approve"} onOpenChange={toggle("approve")}>
          <DialogTrigger asChild>
            <Button type="button">{t("approve.button")}</Button>
          </DialogTrigger>
          <DialogContent closeLabel={t("close")} onCloseAutoFocus={keepFocusOnNotice}>
            <DialogHeader>
              <DialogTitle>{t("approve.title")}</DialogTitle>
              <DialogDescription>
                {group.totalCents === 0
                  ? t("approve.free", { count: group.attendeeCount })
                  : t("approve.text", {
                      count: group.attendeeCount,
                      email: group.organizer.email,
                    })}
              </DialogDescription>
            </DialogHeader>
            {failure}
            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                autoFocus
                disabled={saving}
                onClick={() => toggle("approve")(false)}
              >
                {t("back")}
              </Button>
              <Button
                type="button"
                disabled={saving}
                onClick={() =>
                  void run(async () => {
                    const { groupRegistration } = await approveGroup(group.id);
                    return {
                      kind: groupRegistration.status === "paid" ? "enrolled" : "approved",
                    };
                  })
                }
              >
                {saving ? t("saving") : t("approve.confirm")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      <Dialog open={open === "reject"} onOpenChange={toggle("reject")}>
        <DialogTrigger asChild>
          <Button type="button" variant="cancel">
            {t("reject.button")}
          </Button>
        </DialogTrigger>
        <DialogContent closeLabel={t("close")} onCloseAutoFocus={keepFocusOnNotice}>
          <DialogHeader>
            <DialogTitle>{t("reject.title")}</DialogTitle>
            <DialogDescription>{t("reject.text")}</DialogDescription>
          </DialogHeader>
          <form
            noValidate
            onSubmit={(e) =>
              void handleSubmit((input) =>
                run(async () => {
                  await rejectGroup(group.id, input);
                  return { kind: "rejected" };
                }),
              )(e)
            }
          >
            {reasonError && (
              <p role="alert" className="mb-3 text-sm font-semibold text-destructive">
                {t("reject.formError")}
              </p>
            )}
            <ControlField
              id="reject-reason"
              label={t("fields.reason")}
              required
              error={
                reasonError &&
                t(`errors.${reasonError === "reasonTooLong" ? "reasonTooLong" : "reasonRequired"}`)
              }
            >
              {(describedBy) => (
                <Textarea
                  id="reject-reason"
                  aria-required="true"
                  aria-invalid={reasonError ? true : undefined}
                  aria-describedby={describedBy}
                  {...register("reason")}
                />
              )}
            </ControlField>
            {failure}
            <DialogFooter className="mt-5">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => toggle("reject")(false)}
              >
                {t("back")}
              </Button>
              <Button type="submit" variant="destructive" disabled={saving}>
                {saving ? t("saving") : t("reject.confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
