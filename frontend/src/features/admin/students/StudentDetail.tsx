"use client";

import { AlertTriangleIcon, ArrowLeftIcon, RefreshCwIcon } from "lucide-react";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatCourseDate } from "@/features/admin/courses/CourseParts";
import { Info, InfoCard } from "@/features/admin/registrations/RegistrationDetail";
import { RegistrationStatusBadge } from "@/features/admin/registrations/RegistrationsScreen";
import { errorStatus } from "@/features/auth/components/FormParts";
import { getAdminStudent, type AdminStudent, type AdminStudentEnrollment } from "@/lib/api/client";

type LoadState =
  | { attempt: number; status: "notFound" | "error" }
  | {
      attempt: number;
      status: "ready";
      student: AdminStudent;
      enrollments: AdminStudentEnrollment[];
    };

const linkClass =
  "rounded underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-none";

// T5.7: one student with their enrollment history (GET /api/admin/students/:studentId).
export function StudentDetail({ studentId }: { studentId: string }) {
  const tStu = useTranslations("Admin.students");
  const tDetail = useTranslations("Admin.students.detail");
  const tReg = useTranslations("Admin.registrations");
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const state = loaded?.attempt === attempt ? loaded : { status: "loading" as const };

  useEffect(() => {
    let active = true;
    getAdminStudent(studentId).then(
      ({ student, enrollments }) => {
        if (active) setLoaded({ attempt, status: "ready", student, enrollments });
      },
      (e) => {
        if (!active || errorStatus(e) === 401) return;
        setLoaded({ attempt, status: errorStatus(e) === 404 ? "notFound" : "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [studentId, attempt]);

  const back = (
    <NextLink
      href="/admin/students"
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
                {notFound ? tDetail("notFoundTitle") : tDetail("loadErrorTitle")}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {notFound ? tDetail("notFoundText", { studentId }) : tStu("loadErrorText")}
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
              {tStu("retry")}
            </Button>
          )}
        </div>
      </section>
    );
  }

  const { student: s, enrollments } = state;

  return (
    <section className="flex flex-col gap-6">
      {back}
      <div>
        <p className="eyebrow text-brand-deep">{tDetail("eyebrow")}</p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight md:text-3xl">{s.name}</h1>
        <p className="mt-2 font-mono text-sm font-semibold text-muted-foreground">{s.studentId}</p>
      </div>

      <InfoCard title={tDetail("profileTitle")}>
        <Info label={tStu("csv.email")}>
          <a className={`break-all ${linkClass}`} href={`mailto:${s.email}`}>
            {s.email}
          </a>
        </Info>
        <Info label={tStu("csv.phone")}>
          <a className={linkClass} href={`tel:${s.phone}`}>
            {s.phone}
          </a>
        </Info>
        <Info label={tStu("columns.organization")}>{s.organization || tDetail("none")}</Info>
        <Info label={tStu("csv.position")}>{s.position || tDetail("none")}</Info>
        <Info label={tStu("csv.createdAt")}>{formatCourseDate(s.createdAt)}</Info>
      </InfoCard>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-xs md:p-6">
        <h2 className="text-lg font-bold">
          {tDetail("historyTitle", { count: enrollments.length })}
        </h2>
        {enrollments.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{tDetail("historyEmpty")}</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <caption className="sr-only">{tDetail("historyCaption", { name: s.name })}</caption>
              <thead className="text-muted-foreground">
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {tReg("columns.reference")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {tReg("columns.course")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {tReg("columns.enrolledAt")}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {tReg("detail.startsAt")}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {tReg("columns.status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {enrollments.map((e) => (
                  <tr key={e.reference} className="border-b border-border last:border-0">
                    <td className="py-3 pr-4 whitespace-nowrap">
                      <NextLink
                        href={`/admin/registrations/${encodeURIComponent(e.reference)}`}
                        className={`font-mono font-semibold ${linkClass}`}
                      >
                        {e.reference}
                      </NextLink>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-mono font-semibold whitespace-nowrap">{e.courseCode}</p>
                      <p className="text-muted-foreground">{e.courseTitle}</p>
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {formatCourseDate(e.enrolledAt)}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">{formatCourseDate(e.startsAt)}</td>
                    <td className="py-3">
                      <RegistrationStatusBadge status={e.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
