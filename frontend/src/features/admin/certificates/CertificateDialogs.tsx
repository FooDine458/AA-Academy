"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/admin/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Textarea } from "@/components/ui/textarea";
import { errorStatus } from "@/features/auth/components/FormParts";
import { ApiError } from "@/lib/api/client";

import {
  issueCertificates,
  revokeCertificate,
  type AdminCertificate,
  type CertificateCandidate,
} from "./api";
import { revokeSchema, type RevokeInput } from "./schema";

type ErrorBody = { code?: string; references?: string[]; errors?: Record<string, string> } | null;
const bodyOf = (e: unknown) => (e instanceof ApiError ? (e.body as ErrorBody) : null);

function FormError({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 p-3 text-[13px] font-semibold text-destructive"
    >
      {children}
    </p>
  );
}

/** The confirmation the contract asks for: it names the person before anything is sent. */
export function IssueDialogBody({
  person,
  onBusy,
  onCancel,
  onIssued,
  onStale,
}: {
  person: CertificateCandidate;
  onBusy: (busy: boolean) => void;
  onCancel: () => void;
  onIssued: (certificate: AdminCertificate) => void;
  /** The list is out of date, so the screen loads it again. */
  onStale: () => void;
}) {
  const t = useTranslations("Admin.certificates.issueDialog");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (saving) return;
    setError("");
    setSaving(true);
    onBusy(true);
    try {
      const { certificates } = await issueCertificates([person.reference]);
      onBusy(false);
      onIssued(certificates[0]!);
    } catch (e) {
      onBusy(false);
      setSaving(false);
      if (errorStatus(e) === 401) return;
      const body = bodyOf(e);
      if (body?.code === "not_eligible" || body?.code === "already_issued") {
        setError(t(`errors.${body.code}`, { name: person.name }));
        onStale();
      } else {
        setError(t(errorStatus(e) === 403 ? "errors.forbidden" : "errors.generic"));
      }
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{t("title", { name: person.name })}</DialogTitle>
        <DialogDescription>{t("description")}</DialogDescription>
      </DialogHeader>
      <p className="rounded-md border border-admin-border px-3 py-2 text-[11px] text-admin-muted">
        <span className="font-mono">{person.studentId}</span> ·{" "}
        <span className="font-mono">{person.courseCode}</span> · {person.courseTitle}
      </p>
      {error ? <FormError>{error}</FormError> : null}
      <DialogFooter className="mt-2">
        <Button type="button" variant="cancel" disabled={saving} onClick={onCancel} autoFocus>
          {t("cancel")}
        </Button>
        <Button type="button" disabled={saving} onClick={() => void confirm()}>
          {saving ? t("saving") : t("confirm")}
        </Button>
      </DialogFooter>
    </>
  );
}

export function RevokeDialogBody({
  certificate,
  onBusy,
  onCancel,
  onRevoked,
  onStale,
}: {
  certificate: AdminCertificate;
  onBusy: (busy: boolean) => void;
  onCancel: () => void;
  onRevoked: (certificate: AdminCertificate) => void;
  onStale: () => void;
}) {
  const t = useTranslations("Admin.certificates.revokeDialog");
  const [error, setError] = useState<"alreadyRevoked" | "notFound" | "forbidden" | "generic">();
  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<RevokeInput>({
    resolver: zodResolver(revokeSchema),
    defaultValues: { reason: "" },
  });
  const reasonError = errors.reason?.message as "reasonRequired" | "reasonTooLong" | undefined;

  async function submit({ reason }: RevokeInput) {
    setError(undefined);
    onBusy(true);
    try {
      const result = await revokeCertificate(certificate.number, reason);
      onBusy(false);
      onRevoked(result.certificate);
    } catch (e) {
      onBusy(false);
      if (errorStatus(e) === 401) return;
      const body = bodyOf(e);
      if (body?.errors?.reason) setFieldError("reason", { message: body.errors.reason });
      else if (body?.code === "invalid_status" || body?.code === "certificate_not_found") {
        setError(body.code === "invalid_status" ? "alreadyRevoked" : "notFound");
        onStale();
      } else setError(errorStatus(e) === 403 ? "forbidden" : "generic");
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{t("title", { number: certificate.number })}</DialogTitle>
        <DialogDescription>
          {t("description", { name: certificate.studentName, course: certificate.courseCode })}
        </DialogDescription>
      </DialogHeader>
      <FormField
        label={t("reason")}
        hint={t("reasonHint")}
        error={reasonError ? t(`errors.${reasonError}`) : undefined}
        required
      >
        <Textarea {...register("reason")} autoFocus />
      </FormField>
      {error ? <FormError>{t(`errors.${error}`)}</FormError> : null}
      <DialogFooter className="mt-2">
        <Button type="button" variant="cancel" disabled={isSubmitting} onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="destructive" disabled={isSubmitting}>
          {isSubmitting ? t("saving") : t("confirm")}
        </Button>
      </DialogFooter>
    </form>
  );
}
