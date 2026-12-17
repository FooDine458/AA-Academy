"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, type FieldErrors, type FieldValues } from "react-hook-form";

import { Link } from "@/i18n/navigation";
import {
  forgotPassword,
  login,
  registerAccount,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "@/lib/api/client";

import {
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  safeNext,
  type EmailInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
} from "../schema";
import { AuthHeading, AuthNotice } from "./AuthShell";
import { Alert, applyFieldErrors, errorStatus, Field, SubmitButton } from "./FormParts";

const LINK =
  "rounded font-bold text-brand-deep hover:underline focus-visible:ring-3 focus-visible:ring-ring outline-none";
const FORM = "mt-8 flex flex-col gap-[18px]";
const CHECK = "flex gap-2.5 text-sm leading-normal text-muted-foreground";
const CHECKBOX = "mt-px size-[18px] flex-none accent-primary";

type ErrorKey = "emailInvalid";

/** Translated field error, or undefined. Schema messages are keys under Auth.errors. */
function useFieldError<T extends FieldValues>(errors: FieldErrors<T>) {
  const t = useTranslations("Auth.errors");
  return (f: keyof T & string) => {
    const key = errors[f]?.message;
    return typeof key === "string" ? t(key as ErrorKey) : undefined;
  };
}

function GenericError() {
  const t = useTranslations("Auth.errors");
  return <Alert title={t("genericTitle")}>{t("genericText")}</Alert>;
}

export function LoginForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const next = safeNext(useSearchParams().get("next"));
  const [failure, setFailure] = useState<number | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    mode: "onTouched",
    defaultValues: { email: "", password: "", remember: false },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit(values: LoginInput) {
    setFailure(null);
    try {
      await login(values);
      // Full load so the header and server pages see the new session cookie.
      window.location.assign(next ?? `/${locale}`);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailure(errorStatus(e));
    }
  }

  return (
    <>
      <AuthHeading title={t("login.title")} lead={t("login.lead")} />
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className={FORM}>
        {failure === 401 && <Alert>{t("errors.invalidCredentials")}</Alert>}
        {failure === 403 && (
          <Alert>
            {t.rich("errors.notVerified", {
              link: (c) => (
                <Link href="/verify-email" className={LINK}>
                  {c}
                </Link>
              ),
            })}
          </Alert>
        )}
        {failure === 429 && <Alert>{t("errors.tooManyAttempts")}</Alert>}
        {failure !== null && ![401, 403, 429].includes(failure) && <GenericError />}
        <Field
          id="email"
          label={t("fields.email")}
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          error={fe("email")}
          {...register("email")}
        />
        <Field
          id="password"
          label={t("fields.password")}
          type="password"
          autoComplete="current-password"
          placeholder={t("fields.passwordPlaceholder")}
          error={fe("password")}
          labelEnd={
            <Link href="/forgot-password" className={`text-[13px] ${LINK}`}>
              {t("login.forgot")}
            </Link>
          }
          {...register("password")}
        />
        <label className={CHECK}>
          <input type="checkbox" className={CHECKBOX} {...register("remember")} />
          {t("login.remember")}
        </label>
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("login.submit")}
          busyLabel={t("login.submitting")}
        />
      </form>
      <p className="mt-[22px] text-center text-sm text-muted-foreground">
        {t("login.switchText")}{" "}
        <Link href="/register" className={LINK}>
          {t("login.switchLink")}
        </Link>
      </p>
    </>
  );
}

export function RegisterForm() {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [failed, setFailed] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", password: "", confirm: "", linkGuestEnrollments: false },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit({ name, email, password, linkGuestEnrollments }: RegisterInput) {
    setFailed(false);
    try {
      // The API answers the same for new and existing emails (no account enumeration).
      await registerAccount({ name, email, password, linkGuestEnrollments, locale });
      setSentTo(email);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailed(true);
    }
  }

  if (sentTo) {
    return (
      <AuthNotice title={t("register.doneTitle")}>
        <p className="text-muted-foreground">{t("register.doneText", { email: sentTo })}</p>
      </AuthNotice>
    );
  }

  return (
    <>
      <AuthHeading title={t("register.title")} lead={t("register.lead")} />
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className={FORM}>
        <p className="text-sm text-muted-foreground">{t("requiredNote")}</p>
        {failed && <GenericError />}
        <Field
          id="name"
          label={t("fields.name")}
          required
          autoComplete="name"
          placeholder={t("fields.namePlaceholder")}
          error={fe("name")}
          {...register("name")}
        />
        <Field
          id="email"
          label={t("fields.email")}
          required
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          error={fe("email")}
          {...register("email")}
        />
        <Field
          id="password"
          label={t("fields.password")}
          required
          type="password"
          autoComplete="new-password"
          placeholder={t("fields.newPasswordPlaceholder")}
          error={fe("password")}
          {...register("password")}
        />
        <Field
          id="confirm"
          label={t("fields.confirmPassword")}
          required
          type="password"
          autoComplete="new-password"
          error={fe("confirm")}
          {...register("confirm")}
        />
        <label className={CHECK}>
          <input type="checkbox" className={CHECKBOX} {...register("linkGuestEnrollments")} />
          {t("register.linkGuest")}
        </label>
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("register.submit")}
          busyLabel={t("register.submitting")}
        />
      </form>
      <p className="mt-[18px] text-center text-sm text-muted-foreground">
        {t("register.switchText")}{" "}
        <Link href="/login" className={LINK}>
          {t("register.switchLink")}
        </Link>
      </p>
    </>
  );
}

/** One email field that asks for a link. Always shows the same "sent" text (no enumeration). */
function EmailLinkForm({
  ns,
  send,
  title,
  lead,
}: {
  ns: "forgot" | "verify";
  send: (email: string, locale: string) => Promise<unknown>;
  title: string;
  lead: string;
}) {
  const t = useTranslations("Auth");
  const locale = useLocale();
  const [failed, setFailed] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<EmailInput>({
    resolver: zodResolver(emailSchema),
    mode: "onTouched",
    defaultValues: { email: "" },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit({ email }: EmailInput) {
    setFailed(false);
    try {
      await send(email, locale);
      setSentTo(email);
    } catch (e) {
      if (!applyFieldErrors(e, setError)) setFailed(true);
    }
  }

  if (sentTo) {
    return (
      <AuthNotice title={t(`${ns}.sentTitle`)}>
        <p className="text-muted-foreground">{t(`${ns}.sentText`, { email: sentTo })}</p>
        <Link href="/login" className={`inline-block text-sm ${LINK}`}>
          {t("forgot.back")}
        </Link>
      </AuthNotice>
    );
  }

  return (
    <>
      <AuthHeading title={title} lead={lead} />
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className={FORM}>
        {failed && <GenericError />}
        <Field
          id="email"
          label={t("fields.email")}
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          error={fe("email")}
          {...register("email")}
        />
        <SubmitButton
          busy={formState.isSubmitting}
          label={t(`${ns}.submit`)}
          busyLabel={t(`${ns}.submitting`)}
        />
      </form>
      <p className="mt-[22px] text-center text-sm">
        <Link href="/login" className={LINK}>
          {t("forgot.back")}
        </Link>
      </p>
    </>
  );
}

export function ForgotPasswordForm() {
  const t = useTranslations("Auth.forgot");
  return <EmailLinkForm ns="forgot" send={forgotPassword} title={t("title")} lead={t("lead")} />;
}

export function VerifyEmail() {
  const t = useTranslations("Auth.verify");
  const token = useSearchParams().get("token");
  const [status, setStatus] = useState<"checking" | "verified" | "invalid" | "error">("checking");
  const started = useRef(false);

  useEffect(() => {
    // Tokens work once: the ref stops React's dev double effect from spending it twice.
    if (!token || started.current) return;
    started.current = true;
    verifyEmail(token).then(
      () => setStatus("verified"),
      (e: unknown) => setStatus(errorStatus(e) === 400 ? "invalid" : "error"),
    );
  }, [token]);

  if (token && status === "checking") {
    return (
      <p role="status" className="text-muted-foreground">
        {t("checking")}
      </p>
    );
  }
  if (status === "verified") {
    return (
      <AuthNotice title={t("doneTitle")}>
        <p className="text-muted-foreground">{t("doneText")}</p>
        <Link href="/login" className={`inline-block ${LINK}`}>
          {t("loginLink")}
        </Link>
      </AuthNotice>
    );
  }
  // No token (came from the login page) or a bad one: offer a new link.
  return (
    <>
      {status === "error" && <GenericError />}
      <EmailLinkForm
        ns="verify"
        send={resendVerification}
        title={token ? t("failedTitle") : t("resendTitle")}
        lead={token ? t("failedText") : t("resendLead")}
      />
    </>
  );
}

export function ResetPasswordForm() {
  const t = useTranslations("Auth");
  const token = useSearchParams().get("token");
  const [status, setStatus] = useState<"form" | "done" | "invalid" | "error">("form");
  const { register, handleSubmit, setError, formState } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onTouched",
    defaultValues: { password: "", confirm: "" },
  });
  const fe = useFieldError(formState.errors);

  async function onSubmit({ password }: ResetPasswordInput) {
    setStatus("form");
    try {
      await resetPassword(token!, password);
      setStatus("done");
    } catch (e) {
      if (applyFieldErrors(e, setError)) return;
      setStatus(errorStatus(e) === 400 ? "invalid" : "error");
    }
  }

  if (!token || status === "invalid") {
    return (
      <AuthNotice title={t("reset.invalidTitle")}>
        <p className="text-muted-foreground">{t("reset.invalidText")}</p>
        <Link href="/forgot-password" className={`inline-block ${LINK}`}>
          {t("reset.newLink")}
        </Link>
      </AuthNotice>
    );
  }
  if (status === "done") {
    return (
      <AuthNotice title={t("reset.doneTitle")}>
        <p className="text-muted-foreground">{t("reset.doneText")}</p>
        <Link href="/login" className={`inline-block ${LINK}`}>
          {t("reset.loginLink")}
        </Link>
      </AuthNotice>
    );
  }
  return (
    <>
      <AuthHeading title={t("reset.title")} lead={t("reset.lead")} />
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className={FORM}>
        {status === "error" && <GenericError />}
        <Field
          id="password"
          label={t("fields.newPassword")}
          type="password"
          autoComplete="new-password"
          placeholder={t("fields.newPasswordPlaceholder")}
          error={fe("password")}
          {...register("password")}
        />
        <Field
          id="confirm"
          label={t("fields.confirmPassword")}
          type="password"
          autoComplete="new-password"
          error={fe("confirm")}
          {...register("confirm")}
        />
        <SubmitButton
          busy={formState.isSubmitting}
          label={t("reset.submit")}
          busyLabel={t("reset.submitting")}
        />
      </form>
    </>
  );
}
