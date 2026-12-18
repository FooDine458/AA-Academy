"use client";

import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  MailIcon,
  RefreshCwIcon,
} from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Info, InfoCard } from "@/features/admin/registrations/RegistrationDetail";
import { errorStatus } from "@/features/auth/components/FormParts";
import {
  ApiError,
  getAdminInquiry,
  setAdminInquiryStatus,
  type AdminInquiry,
} from "@/lib/api/client";

import { InquiryStatusBadge } from "./InquiriesScreen";
import type { InquiryStatus } from "./rules";

type LoadState =
  | { attempt: number; status: "notFound" | "error" }
  | { attempt: number; status: "ready"; inquiry: AdminInquiry };

type Failure = "invalidStatus" | "forbidden" | "generic";

const dateTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Phnom_Penh",
});

function failureOf(e: unknown): Failure {
  const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
  if (code === "invalid_status") return "invalidStatus";
  return errorStatus(e) === 403 ? "forbidden" : "generic";
}

// T5.8b: one contact inquiry with full message, mailto link and close/reopen actions.
export function InquiryDetail({ id }: { id: string }) {
  const tInq = useTranslations("Admin.inquiries");
  const tDetail = useTranslations("Admin.inquiries.detail");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const state = loaded?.attempt === attempt ? loaded : { status: "loading" as const };
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [changed, setChanged] = useState<InquiryStatus | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let active = true;
    getAdminInquiry(id).then(
      ({ inquiry }) => {
        if (active) setLoaded({ attempt, status: "ready", inquiry });
      },
      (e) => {
        if (!active || errorStatus(e) === 401) return;
        setLoaded({ attempt, status: errorStatus(e) === 404 ? "notFound" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [id, attempt]);

  async function change(next: InquiryStatus) {
    setFailure(null);
    setChanged(null);
    setSaving(true);
    try {
      const { inquiry } = await setAdminInquiryStatus(id, next);
      setLoaded({ attempt, status: "ready", inquiry });
      setChanged(next);
      requestAnimationFrame(() => noticeRef.current?.focus());
    } catch (e) {
      if (errorStatus(e) !== 401) setFailure(failureOf(e));
    } finally {
      setSaving(false);
    }
  }

  const back = (
    <NextLink
      href="/admin/inquiries"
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
    const notFound = state.status === "notFound";
    return (
      <section className="flex flex-col gap-6">
        {back}
        <div className="rounded-2xl border border-destructive/40 bg-card p-6 shadow-xs md:p-8">
          <div className="flex items-start gap-3">
            <AlertTriangleIcon aria-hidden="true" className="mt-0.5 size-5 text-destructive" />
            <div>
              <h1 className="text-lg font-bold">
                {notFound ? tDetail("notFoundTitle") : tInq("loadErrorTitle")}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {notFound ? tDetail("notFoundText", { id }) : tInq("loadErrorText")}
              </p>
            </div>
          </div>
          {!notFound && (
            <Button
              type="button"
              variant="outline"
              className="mt-5"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCwIcon aria-hidden="true" />
              {tInq("retry")}
            </Button>
          )}
        </div>
      </section>
    );
  }

  const inq = state.inquiry;
  const topicLabel = tInq(`topics.${inq.topic}`);
  const replyHref = `mailto:${inq.email}?subject=${encodeURIComponent(`Re: ${topicLabel} (${inq.id})`)}`;

  return (
    <section className="flex flex-col gap-6">
      {back}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow text-brand-deep">{tDetail("eyebrow")}</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight md:text-3xl">{inq.name}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {tDetail("receivedOn", { date: dateTime.format(new Date(inq.createdAt)) })}
          </p>
        </div>
        <InquiryStatusBadge status={inq.status} />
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

      {failure && (
        <p
          role="alert"
          className="rounded-xl border border-destructive bg-destructive/10 p-4 text-sm font-semibold text-destructive"
        >
          {tDetail(`errors.${failure}`)}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <InfoCard title={tDetail("senderTitle")}>
          <Info label={tInq("csv.id")} mono>
            {inq.id}
          </Info>
          <Info label={tInq("csv.email")}>
            <a className="break-all underline underline-offset-2" href={`mailto:${inq.email}`}>
              {inq.email}
            </a>
          </Info>
          <Info label={tInq("csv.phone")}>
            {inq.phone ? (
              <a className="underline underline-offset-2" href={`tel:${inq.phone}`}>
                {inq.phone}
              </a>
            ) : (
              tDetail("none")
            )}
          </Info>
          <Info label={tInq("columns.topic")}>{topicLabel}</Info>
          <Info label={tInq("csv.locale")}>{tInq(`locales.${inq.locale}`)}</Info>
          {inq.closedAt && (
            <Info label={tInq("csv.closedAt")}>{dateTime.format(new Date(inq.closedAt))}</Info>
          )}
        </InfoCard>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
          <h2 className="text-lg font-bold">{tDetail("messageTitle")}</h2>
          <p className="mt-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
            {inq.message}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
        <h2 className="text-lg font-bold">{tDetail("statusTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{tDetail("statusLead")}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          {inq.status === "open" ? (
            <Button type="button" disabled={saving} onClick={() => void change("closed")}>
              {saving ? tDetail("saving") : tDetail("close")}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => void change("open")}
            >
              {saving ? tDetail("saving") : tDetail("reopen")}
            </Button>
          )}
          <Button asChild variant="outline">
            <a href={replyHref}>
              <MailIcon aria-hidden="true" />
              {tDetail("reply")}
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}
