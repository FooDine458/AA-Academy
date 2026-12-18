"use client";

import { AlertTriangleIcon, ArrowLeftIcon, CheckCircle2Icon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { errorStatus } from "@/features/auth/components/FormParts";
import {
  ApiError,
  getAdminRegistration,
  setAdminRegistrationStatus,
  type AdminRegistration,
} from "@/lib/api/client";

import { RegistrationStatusBadge } from "./RegistrationsScreen";
import { canSetRegistrationStatus } from "./rules";

type LoadState =
  | { status: "loading" }
  | { status: "notFound" }
  | { status: "error" }
  | { status: "ready"; registration: AdminRegistration };
type Failure = "invalidStatus" | "courseFull" | "forbidden" | "generic";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Phnom_Penh",
});

function failureOf(e: unknown): Failure {
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
  if (code === "invalid_status") return "invalidStatus";
  if (code === "course_full") return "courseFull";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

// T5.6: one registration with confirm and cancel (PATCH /api/admin/registrations/:reference).
export function RegistrationDetail({ reference }: { reference: string }) {
  const tReg = useTranslations("Admin.registrations");
  const tDetail = useTranslations("Admin.registrations.detail");
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [changed, setChanged] = useState<"confirmed" | "cancelled" | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let active = true;
    getAdminRegistration(reference).then(
      ({ registration }) => {
        if (active) setState({ status: "ready", registration });
      },
      (e) => {
        if (!active || errorStatus(e) === 401) return;
        setState({ status: errorStatus(e) === 404 ? "notFound" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [reference]);

  async function change(next: "confirmed" | "cancelled") {
    setFailure(null);
    setChanged(null);
    setSaving(true);
    try {
      const { registration } = await setAdminRegistrationStatus(reference, next);
      setState({ status: "ready", registration });
      setChanged(next);
      setCancelOpen(false);
      // The button that was used is gone now, so move focus to the result.
      if (next === "confirmed") requestAnimationFrame(() => noticeRef.current?.focus());
    } catch (e) {
      if (errorStatus(e) !== 401) setFailure(failureOf(e));
    } finally {
      setSaving(false);
    }
  }

  const back = (
    <NextLink
      href="/admin/registrations"
      className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {tDetail("back")}
    </NextLink>
  );

  if (state.status === "loading") {
    return (
      <section className="flex flex-col gap-6">
        {back}
        <div role="status" aria-label={tDetail("loading")} className="flex flex-col gap-4">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-secondary" />
          <div className="h-48 animate-pulse rounded-2xl bg-secondary" />
        </div>
      </section>
    );
  }

  if (state.status !== "ready") {
    return (
      <section className="flex flex-col gap-6">
        {back}
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h1 className="text-lg font-bold">
                {state.status === "notFound" ? tDetail("notFoundTitle") : tReg("loadErrorTitle")}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {state.status === "notFound"
                  ? tDetail("notFoundText", { reference })
                  : tReg("loadErrorText")}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const r = state.registration;

  return (
    <section className="flex flex-col gap-6">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{tDetail("eyebrow")}</p>
          <h1 className="mt-2 font-mono text-2xl font-extrabold tracking-tight md:text-3xl">
            {r.reference}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {tDetail("enrolledOn", { date: dateTime.format(new Date(r.enrolledAt)) })}
          </p>
        </div>
        <RegistrationStatusBadge status={r.status} />
      </div>

      {changed && (
        <p
          ref={noticeRef}
          tabIndex={-1}
          role="status"
          className="flex items-start gap-2 rounded-xl bg-status-open-soft px-4 py-3 text-sm font-semibold text-status-open outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <CheckCircle2Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {tDetail(`changed.${changed}`)}
        </p>
      )}

      {failure && !cancelOpen && <FailureAlert failure={failure} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <InfoCard title={tDetail("studentTitle")}>
          <Info label={tReg("csv.studentId")} mono>
            {r.studentId}
          </Info>
          <Info label={tReg("csv.name")}>{r.name}</Info>
          <Info label={tReg("csv.email")}>
            <a className="break-all underline underline-offset-2" href={`mailto:${r.email}`}>
              {r.email}
            </a>
          </Info>
          <Info label={tReg("csv.phone")}>
            <a className="underline underline-offset-2" href={`tel:${r.phone}`}>
              {r.phone}
            </a>
          </Info>
          <Info label={tReg("csv.organization")}>{r.organization || tDetail("none")}</Info>
          <Info label={tReg("csv.position")}>{r.position || tDetail("none")}</Info>
        </InfoCard>
        <InfoCard title={tDetail("courseTitle")}>
          <Info label={tReg("csv.courseCode")} mono>
            {r.courseCode}
          </Info>
          <Info label={tReg("csv.courseTitle")}>{r.courseTitle}</Info>
          <Info label={tDetail("category")}>{r.category}</Info>
          <Info label={tDetail("startsAt")}>{formatCourseDate(r.startsAt)}</Info>
        </InfoCard>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
        <h2 className="text-lg font-bold">{tDetail("statusTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{tDetail("statusLead")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {canSetRegistrationStatus(r.status, "confirmed") && (
            <Button type="button" disabled={saving} onClick={() => void change("confirmed")}>
              {saving ? tDetail("saving") : tDetail("confirm")}
            </Button>
          )}
          {canSetRegistrationStatus(r.status, "cancelled") && (
            <Dialog
              open={cancelOpen}
              onOpenChange={(open) => {
                setCancelOpen(open);
                setFailure(null);
                if (open) setChanged(null);
              }}
            >
              <DialogTrigger asChild>
                <Button type="button" variant="destructive" disabled={saving}>
                  {tDetail("cancel")}
                </Button>
              </DialogTrigger>
              <DialogContent
                closeLabel={tDetail("cancelDialog.close")}
                onCloseAutoFocus={(event) => {
                  // After a cancel the trigger is gone; the notice takes focus instead.
                  if (!noticeRef.current) return;
                  event.preventDefault();
                  noticeRef.current.focus();
                }}
              >
                <DialogHeader>
                  <DialogTitle>{tDetail("cancelDialog.title")}</DialogTitle>
                  <DialogDescription>
                    {tDetail("cancelDialog.description", {
                      reference: r.reference,
                      name: r.name,
                      course: r.courseCode,
                    })}
                  </DialogDescription>
                </DialogHeader>
                {failure && <FailureAlert failure={failure} />}
                <DialogFooter className="mt-2">
                  <Button
                    type="button"
                    variant="outline"
                    autoFocus
                    disabled={saving}
                    onClick={() => setCancelOpen(false)}
                  >
                    {tDetail("cancelDialog.keep")}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={saving}
                    onClick={() => void change("cancelled")}
                  >
                    {saving ? tDetail("saving") : tDetail("cancelDialog.confirm")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>
    </section>
  );
}

function FailureAlert({ failure }: { failure: Failure }) {
  const t = useTranslations("Admin.registrations.detail.errors");
  return (
    <p
      role="alert"
      className="rounded-xl border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
    >
      {t(failure)}
    </p>
  );
}

export function InfoCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
      <h2 className="text-lg font-bold">{title}</h2>
      <dl className="mt-4 grid gap-3">{children}</dl>
    </div>
  );
}

export function Info({ label, mono, children }: { label: string; mono?: boolean; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={mono ? "font-mono text-sm font-semibold" : "text-sm font-medium"}>
        {children}
      </dd>
    </div>
  );
}
