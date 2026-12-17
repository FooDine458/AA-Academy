import {
  BotIcon,
  CalculatorIcon,
  LaptopIcon,
  ScaleIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import { getTrainer } from "../../trainers/data";
import type { Course } from "../data";

// Full class names so Tailwind can see them.
export const CATEGORY_STYLE = {
  AI: {
    cover: "bg-cat-ai",
    text: "text-cat-ai",
    soft: "bg-cat-ai-soft",
    dot: "bg-cat-ai",
    Icon: BotIcon,
  },
  LAW: {
    cover: "bg-cat-law",
    text: "text-cat-law",
    soft: "bg-cat-law-soft",
    dot: "bg-cat-law",
    Icon: ScaleIcon,
  },
  TAX: {
    cover: "bg-cat-tax",
    text: "text-cat-tax",
    soft: "bg-cat-tax-soft",
    dot: "bg-cat-tax",
    Icon: CalculatorIcon,
  },
  HR: {
    cover: "bg-cat-hr",
    text: "text-cat-hr",
    soft: "bg-cat-hr-soft",
    dot: "bg-cat-hr",
    Icon: UsersIcon,
  },
  IT: {
    cover: "bg-cat-it",
    text: "text-cat-it",
    soft: "bg-cat-it-soft",
    dot: "bg-cat-it",
    Icon: LaptopIcon,
  },
  BUS: {
    cover: "bg-cat-bus",
    text: "text-cat-bus",
    soft: "bg-cat-bus-soft",
    dot: "bg-cat-bus",
    Icon: TrendingUpIcon,
  },
} satisfies Record<Course["category"], object>;

const STATUS_STYLE = {
  open: "bg-status-open-soft text-status-open",
  few: "bg-status-few-soft text-status-few",
  waitlist: "bg-status-waitlist-soft text-status-waitlist",
  closed: "bg-status-closed-soft text-status-closed",
} satisfies Record<Course["status"], string>;

export function useCourseText() {
  const t = useTranslations("Catalog");
  const format = useFormatter();
  const time = { hour: "numeric", minute: "2-digit" } as const;
  return {
    level: (c: Course) =>
      c.level === "preliminary" && c.part
        ? t("preliminaryPart", { part: c.part })
        : t(`levelName.${c.level}`),
    date: (c: Course) =>
      c.startsAt.slice(0, 10) === c.endsAt.slice(0, 10)
        ? format.dateTime(new Date(c.startsAt), {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : format.dateTimeRange(new Date(c.startsAt), new Date(c.endsAt), {
            day: "numeric",
            month: "short",
            year: "numeric",
          }),
    time: (c: Course) =>
      t("timeIct", {
        time: `${format.dateTime(new Date(c.startsAt), time)} – ${format.dateTime(new Date(c.endsAt), time)}`,
      }),
  };
}

export function StatusChip({ course }: { course: Course }) {
  const t = useTranslations("Catalog.status");
  const label =
    course.status === "open" || course.status === "few"
      ? course.seatsLeft
        ? t("seatsLeft", { count: course.seatsLeft })
        : t("seatsOpen")
      : t(course.status);
  return (
    <span
      className={cn(
        "inline-block rounded-full px-2.5 py-1 text-[11px] font-bold",
        STATUS_STYLE[course.status],
      )}
    >
      {label}
    </span>
  );
}

export function CourseCta({ course }: { course: Course }) {
  const t = useTranslations("Catalog");
  const full = course.status === "waitlist" || course.status === "closed";
  return (
    <Link
      href={`/courses/${course.code}`}
      className={cn(
        "inline-flex h-10 items-center rounded-full px-[18px] text-[13px] font-bold whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2",
        full
          ? "border border-foreground/20 bg-card text-foreground hover:bg-secondary"
          : "bg-brand text-white hover:bg-brand-deep",
      )}
    >
      {full ? t("joinWaitlist") : t("register")}
      <span className="sr-only">: {course.code}</span>
    </Link>
  );
}

export const Fee = ({ course }: { course: Course }) => (
  <span className="text-xl font-bold">${course.fee}</span>
);

export function TrainerLine({ course }: { course: Course }) {
  const t = useTranslations("Catalog");
  const trainer = course.trainerId ? getTrainer(course.trainerId) : undefined;
  const initials = trainer
    ? trainer.name
        .split(" ")
        .slice(1, 3)
        .map((w) => w[0])
        .join("")
    : "?";
  return (
    <div className="mt-3.5 flex items-center gap-2.5 border-t border-border pt-3.5">
      <span
        aria-hidden="true"
        className={cn(
          "grid size-[34px] shrink-0 place-items-center rounded-full text-xs font-bold",
          CATEGORY_STYLE[course.category].soft,
          CATEGORY_STYLE[course.category].text,
        )}
      >
        {initials}
      </span>
      <div>
        <p className="text-[13px] font-semibold">{trainer?.name ?? t("trainerTbc")}</p>
        <p className="font-mono text-[11px] text-muted-foreground">
          {trainer?.id ?? t("trainerTbcId")}
        </p>
      </div>
    </div>
  );
}
