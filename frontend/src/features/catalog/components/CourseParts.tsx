import { useFormatter, useTranslations } from "next-intl";

import { CATEGORY_STYLE } from "@/components/ui/category-badge";
import { cn } from "@/lib/utils";

import { getTrainer } from "../../trainers/data";
import type { Course } from "../data";

export { CATEGORY_STYLE };
export { CourseCta, StatusChip } from "./LiveStatus";

export function useCourseText() {
  const t = useTranslations("Catalog");
  const format = useFormatter();
  const time = { hour: "numeric", minute: "2-digit" } as const;
  return {
    level: (c: Course) =>
      c.level === "preliminary" && c.part
        ? t("preliminaryPart", { part: c.part })
        : t(`levelName.${c.level}`),
    date: (c: Pick<Course, "startsAt" | "endsAt">) =>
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
    time: (c: Pick<Course, "startsAt" | "endsAt">) =>
      t("timeIct", {
        time: `${format.dateTime(new Date(c.startsAt), time)} – ${format.dateTime(new Date(c.endsAt), time)}`,
      }),
  };
}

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
