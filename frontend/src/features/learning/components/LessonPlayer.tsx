"use client";

import {
  CaptionsIcon,
  CaptionsOffIcon,
  MaximizeIcon,
  MinimizeIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  RotateCwIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Link } from "@/i18n/navigation";
import { fetchFile, saveFile } from "@/lib/api/documents";
import { cn } from "@/lib/utils";

import { lessonFilePath, type OnlineLesson } from "../api";
import { clock, FILE_FORMAT_NAMES, fileSize } from "../format";
import { stepHref } from "../steps";
import { usePlayback } from "../usePlayback";
import { TOP_SPEED } from "../watch";
import { FocusHeading } from "./FocusHeading";
import { PdfView } from "./PdfView";
import { ON_DARK, PlayerBar, RED } from "./PlayerBar";
import { PlayerSettings, type PlayerSetting } from "./PlayerSettings";
import { SampleVideo } from "./SampleVideo";

const SPEEDS = [0.75, 1, 1.25, TOP_SPEED];
const QUALITIES = ["auto", "saver", "high"] as const;
type Quality = (typeof QUALITIES)[number];

const FOCUS = "outline-none focus-visible:ring-3 focus-visible:ring-ring";
const ICON_BUTTON = cn(
  "flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full hover:bg-white/10",
  ON_DARK,
);
const TEXT_LINK = cn(
  "inline-flex min-h-11 items-center rounded-md text-[15px] font-semibold underline underline-offset-3",
  FOCUS,
);

// The lesson shown before this one. The first page load leaves the focus alone.
let shown: string | null = null;

// LMS design screens 6 and 9 (P3.3-01, 04, 05).
export function LessonPlayer({
  lesson: loaded,
  closed,
}: {
  lesson: OnlineLesson;
  /** Shown when the access ends while watching. */
  closed: ReactNode;
}) {
  const t = useTranslations("Learn.lesson");
  const tHome = useTranslations("Learn.home");
  const tHeader = useTranslations("Learn.header");
  const playback = usePlayback(loaded);
  const { lesson, position, playing, problem, toggle } = playback;
  // shortcut: the sample has one quality, so this choice does nothing until P3.3-02.
  const [quality, setQuality] = useState<Quality>("auto");
  const [tab, setTab] = useState<"lessons" | "files">("lessons");
  const [changed] = useState(() => shown !== null && shown !== loaded.id);
  const tSite = useTranslations("Metadata");
  const pageTitle = `${loaded.title} | ${tSite("title")}`;
  useEffect(() => {
    shown = loaded.id;
    document.title = pageTitle;
  }, [loaded.id, pageTitle]);
  if (problem === "closed") return closed;

  const steps = lesson.syllabus.flatMap((m) => m.steps);
  const moduleTitle = lesson.syllabus[lesson.moduleNumber - 1]!.title;
  return (
    // The bar at the bottom of a phone must not cover what has the focus.
    <div className="max-[701px]:[&_:is(a,button,input)]:scroll-mb-28">
      <PlayerBar href="/learn" back={tHeader("myLearning")} title={lesson.courseTitle}>
        <p className="text-[15px] text-lms-dark-muted max-[701px]:hidden">
          {tHome("steps", {
            done: steps.filter((s) => s.state === "done").length,
            total: steps.length,
          })}
        </p>
      </PlayerBar>

      <div className="mt-5 flex flex-wrap items-start gap-x-8 gap-y-10 max-[701px]:gap-y-0">
        <div className="min-w-0 flex-[999_1_560px] max-[701px]:basis-full">
          <Video
            playback={playback}
            moduleTitle={moduleTitle}
            quality={quality}
            setQuality={setQuality}
          />
          <div className="max-[701px]:pt-5">
            <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-5 min-[701px]:mt-7">
              <div className="min-w-0 flex-[1_1_420px] max-[701px]:basis-full">
                <FocusHeading
                  focus={changed}
                  className="text-[36px] leading-[1.12] font-bold tracking-[-0.8px] max-[701px]:text-[26px] max-[701px]:tracking-[-0.5px]"
                >
                  {lesson.title}
                </FocusHeading>
                <p className="mt-3 max-w-[620px] text-base leading-[1.6] text-lms-body">
                  {lesson.description ?? t("partOf", { title: moduleTitle })}
                </p>
              </div>
              <Progress lesson={lesson} unsaved={problem === "unsaved"} />
            </div>

            <div className="mt-[18px] flex items-center justify-between gap-4 rounded-2xl border border-lms-line bg-white px-4 py-3 min-[701px]:hidden">
              <label htmlFor="data-saver" className="text-base font-semibold">
                {t("saver")}
                <span className="block text-[14px] font-normal text-lms-muted">
                  {t("saverText")}
                </span>
              </label>
              <Switch
                id="data-saver"
                checked={quality === "saver"}
                onChange={(e) => setQuality(e.target.checked ? "saver" : "auto")}
              />
            </div>
            <div
              role="group"
              aria-label={t("sections")}
              className="mt-[18px] grid grid-cols-2 border-b border-lms-line min-[701px]:hidden"
            >
              {(["lessons", "files"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tab === key}
                  onClick={() => setTab(key)}
                  className={cn(
                    "min-h-[46px] text-base",
                    FOCUS,
                    tab === key
                      ? "font-bold shadow-[inset_0_-3px_0_var(--lms-dark)]"
                      : "text-lms-muted",
                  )}
                >
                  {t(key)}
                </button>
              ))}
            </div>
            <Files lesson={lesson} className={cn(tab !== "files" && "max-[701px]:hidden")} />
          </div>
        </div>
        <Lessons lesson={lesson} className={cn(tab !== "lessons" && "max-[701px]:hidden")} />
      </div>

      <div className="sticky bottom-0 z-20 -mx-5 border-t border-lms-line bg-white px-5 pt-3 pb-5 min-[701px]:hidden">
        <Button onClick={toggle} className={cn(RED, "h-[52px] w-full")}>
          {playing
            ? t("pause")
            : position >= lesson.durationSeconds
              ? t("again")
              : position > 0
                ? t("resumeAt", { position: clock(position) })
                : t("start")}
        </Button>
      </div>
    </div>
  );
}

const onFullscreen = (update: () => void) => {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
};

/** The arrow with the 10 in it. */
function SkipButton({ by, label, onSkip }: { by: 10 | -10; label: string; onSkip: () => void }) {
  const Icon = by < 0 ? RotateCcwIcon : RotateCwIcon;
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onSkip}
      className={cn("relative", ICON_BUTTON)}
    >
      <Icon aria-hidden="true" strokeWidth={1.75} className="size-7" />
      <span aria-hidden="true" className="absolute text-[9px] leading-none font-bold">
        10
      </span>
    </button>
  );
}

export function Video({
  playback: { lesson, position, playing, speed, setSpeed, seek, toggle },
  moduleTitle,
  quality,
  setQuality,
}: {
  playback: ReturnType<typeof usePlayback>;
  moduleTitle: string;
  quality: Quality;
  setQuality: (quality: Quality) => void;
}) {
  const t = useTranslations("Learn.lesson");
  const tLanguage = useTranslations("Learn.course.languages");
  const languages = [...lesson.captions, "off"] as const;
  const [captions, setCaptions] = useState<(typeof languages)[number]>(languages[0]!);
  const CaptionsNow = captions === "off" ? CaptionsOffIcon : CaptionsIcon;
  const settings: PlayerSetting[] = [
    {
      key: "speed",
      name: t("speed"),
      value: String(speed),
      options: SPEEDS.map((n) => ({
        value: String(n),
        label: n === 1 ? t("normalSpeed") : `${n}×`,
      })),
      onChange: (value) => setSpeed(Number(value)),
    },
    {
      key: "quality",
      name: t("qualityName"),
      value: quality,
      options: QUALITIES.map((q) => ({ value: q, label: t(`quality.${q}`) })),
      onChange: (value) => setQuality(value as Quality),
    },
    ...(lesson.captions.length
      ? [
          {
            key: "captions",
            name: t("captions"),
            value: captions,
            options: languages.map((l) => ({
              value: l,
              label: l === "off" ? t("captionsOff") : tLanguage(l),
            })),
            onChange: (value: string) => setCaptions(value as typeof captions),
          },
        ]
      : []),
  ];
  const control = useRef<HTMLButtonElement>(null);
  const frame = useRef<HTMLElement>(null);
  const full = useSyncExternalStore(
    onFullscreen,
    () => document.fullscreenElement !== null,
    () => false,
  );
  // An iPhone cannot show a part of a page in full screen, so it gets no button.
  const canFull = useSyncExternalStore(
    onFullscreen,
    () => document.fullscreenEnabled ?? false,
    () => false,
  );
  // Refused by the browser: the page stays as it is.
  const toggleFull = () =>
    void (full ? document.exitFullscreen() : frame.current!.requestFullscreen()).catch(() => {});
  const time = { position: clock(position), duration: clock(lesson.durationSeconds) };
  return (
    <section
      ref={frame}
      aria-label={t("video")}
      className={cn(
        "overflow-hidden text-white",
        full ? "flex flex-col bg-lms-dark" : "rounded-[22px]",
      )}
    >
      <div
        className={cn(
          "@container relative aspect-video bg-lms-tint",
          // As large as fits above the controls.
          full && "m-auto w-[min(100%,calc((100dvh-140px)*16/9))]",
        )}
      >
        <SampleVideo
          lesson={{ id: lesson.id, title: lesson.title, moduleTitle }}
          position={position}
          captions={captions !== "off"}
        />
        {playing ? null : (
          <button
            type="button"
            aria-label={t("play")}
            onClick={() => {
              // This button goes away; the one below stays.
              control.current?.focus();
              toggle();
            }}
            className="absolute top-1/2 left-1/2 flex size-[clamp(56px,12cqw,88px)] -translate-1/2 items-center justify-center rounded-full bg-lms-red outline-none hover:bg-lms-red-deep focus-visible:ring-4 focus-visible:ring-lms-dark"
          >
            <PlayIcon aria-hidden="true" className="size-[40%] fill-current" />
          </button>
        )}
      </div>
      <div className="bg-lms-dark px-[18px] pt-2.5 pb-3.5">
        <input
          type="range"
          aria-label={t("seek")}
          aria-valuetext={t("ofLength", time)}
          min={0}
          max={lesson.durationSeconds}
          value={Math.floor(position)}
          onChange={(e) => seek(Number(e.target.value))}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
            if (!step) return;
            e.preventDefault();
            seek(position + step);
          }}
          className={cn("block h-6 w-full cursor-pointer rounded accent-[#ff5a60]", ON_DARK)}
        />
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 max-[701px]:gap-x-0">
          <SkipButton by={-10} label={t("back")} onSkip={() => seek(position - 10)} />
          <button
            ref={control}
            type="button"
            aria-label={t(playing ? "pause" : "play")}
            onClick={toggle}
            className={ICON_BUTTON}
          >
            {playing ? (
              <PauseIcon aria-hidden="true" className="size-6 fill-current" />
            ) : (
              <PlayIcon aria-hidden="true" className="size-6 fill-current" />
            )}
          </button>
          <SkipButton by={10} label={t("forward")} onSkip={() => seek(position + 10)} />
          <span className="flex-1 text-[15px] whitespace-nowrap text-lms-dark-muted tabular-nums">
            {time.position} / {time.duration}
          </span>
          <div className="ml-auto flex gap-x-2">
            {lesson.captions.length ? (
              <button
                type="button"
                aria-label={t("captions")}
                aria-pressed={captions !== "off"}
                title={t("captions")}
                onClick={() => setCaptions(captions === "off" ? languages[0]! : "off")}
                className={ICON_BUTTON}
              >
                <CaptionsNow aria-hidden="true" className="size-6" />
              </button>
            ) : null}
            <PlayerSettings
              settings={settings}
              container={full ? (document.fullscreenElement as HTMLElement) : null}
              className={ICON_BUTTON}
            />
            {canFull ? (
              <button
                type="button"
                aria-label={t(full ? "exitFullScreen" : "fullScreen")}
                title={t(full ? "exitFullScreen" : "fullScreen")}
                onClick={toggleFull}
                className={ICON_BUTTON}
              >
                {full ? (
                  <MinimizeIcon aria-hidden="true" className="size-5" />
                ) : (
                  <MaximizeIcon aria-hidden="true" className="size-5" />
                )}
              </button>
            ) : null}
          </div>
        </div>
        <p className="mt-1 px-3 text-[13px] text-lms-dark-muted">{t("sample")}</p>
      </div>
    </section>
  );
}

/** What counts, and where to go next. */
function Progress({ lesson, unsaved }: { lesson: OnlineLesson; unsaved: boolean }) {
  const t = useTranslations("Learn.lesson");
  const steps = lesson.syllabus.flatMap((m) => m.steps);
  const index = steps.findIndex((s) => s.id === lesson.id);
  const next = steps[index + 1];
  const previous = steps.slice(0, index).findLast((s) => s.kind === "lesson");
  const canOpen = (step: typeof next) => step?.state === "open" || step?.state === "done";
  const done = lesson.state === "done";
  const nextText =
    next?.kind !== "quiz" ? t("next") : t(index + 2 === steps.length ? "takeFinal" : "takeQuiz");
  return (
    <div className="max-w-[270px] text-[15px] leading-normal text-lms-muted">
      {next && canOpen(next) && done ? (
        <Button asChild className={cn(RED, "mb-2 h-12")}>
          <Link href={stepHref(lesson.code, next)}>{nextText}</Link>
        </Button>
      ) : null}
      <div role="status">
        {done ? <p className="text-[14px] font-semibold text-lms-green">{t("done")}</p> : null}
        {unsaved ? <p className="font-semibold text-lms-red-deep">{t("unsaved")}</p> : null}
      </div>
      {lesson.state === "free" ? (
        <p>
          {t("free")}{" "}
          <Link href={`/learn/courses/${lesson.code}`} className={TEXT_LINK}>
            {t("toCourse")}
          </Link>
        </p>
      ) : done ? null : (
        <p>
          {t("rule", {
            required: clock(lesson.requiredSeconds),
            left: clock(Math.max(0, lesson.requiredSeconds - lesson.watchedSeconds)),
          })}
        </p>
      )}
      <p className="flex flex-wrap gap-x-5">
        {previous && canOpen(previous) ? (
          <Link href={stepHref(lesson.code, previous)} className={TEXT_LINK}>
            {t("previous")}
          </Link>
        ) : null}
        {next && canOpen(next) && !done ? (
          <Link href={stepHref(lesson.code, next)} className={TEXT_LINK}>
            {nextText}
          </Link>
        ) : null}
      </p>
    </div>
  );
}

export function Files({
  lesson,
  className,
  pathOf = (fileId) => lessonFilePath(lesson, fileId),
}: {
  lesson: OnlineLesson;
  className: string;
  /** Where the API gives a file. */
  pathOf?: (fileId: string) => string;
}) {
  const t = useTranslations("Learn.lesson");
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function download(fileId: string) {
    if (busy) return;
    setFailed(false);
    setBusy(fileId);
    try {
      const { blob, name } = await fetchFile(pathOf(fileId));
      saveFile(blob, name ?? fileId);
    } catch {
      setFailed(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="lesson-files" className={cn("max-[701px]:pb-6", className)}>
      <h2
        id="lesson-files"
        className="mt-10 text-[22px] leading-[1.2] font-bold tracking-[-0.4px] max-[701px]:sr-only"
      >
        {t("lessonFiles")}
      </h2>
      {lesson.files.length ? (
        <ul className="mt-3.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
          {lesson.files.map(({ id, title, format, sizeBytes }) => (
            <li key={id} className="flex gap-2">
              <button
                type="button"
                aria-disabled={busy !== null}
                onClick={() => void download(id)}
                className={cn(
                  "min-w-0 flex-1 break-words rounded-2xl border border-lms-line bg-white px-5 py-[18px] text-left hover:border-lms-control aria-disabled:opacity-60",
                  FOCUS,
                )}
              >
                <span className="block text-base font-bold">{title}</span>
                <span className="text-[14px] text-lms-muted">
                  {FILE_FORMAT_NAMES[format]}, {fileSize(sizeBytes)}
                </span>
              </button>
              {format === "pdf" ? (
                <PdfView path={pathOf(id)} fileId={id} title={title} className={FOCUS} />
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3.5 text-[15px] text-lms-muted">
          {t(lesson.state === "free" ? "filesNotFree" : "noFiles")}
        </p>
      )}
      <p
        role="status"
        className={cn(
          "mt-3 text-[15px]",
          failed ? "font-semibold text-lms-red-deep" : "text-lms-muted",
        )}
      >
        {failed ? t("fileFailed") : busy ? t("downloading") : null}
      </p>
    </section>
  );
}

export function Lessons({
  lesson,
  className,
  onOpen,
}: {
  lesson: OnlineLesson;
  className: string;
  /** Opens a step in place instead of going to its page. */
  onOpen?: (stepId: string) => void;
}) {
  const t = useTranslations("Learn.lesson");
  const tCourse = useTranslations("Learn.course");
  return (
    <nav
      aria-label={t("courseLessons")}
      className={cn(
        "flex-[1_1_330px] max-[701px]:basis-full min-[701px]:rounded-[22px] min-[701px]:border min-[701px]:border-lms-line min-[701px]:bg-white min-[701px]:px-5 min-[701px]:pt-6 min-[701px]:pb-7",
        className,
      )}
    >
      <h2 className="text-[20px] leading-[1.3] font-bold max-[701px]:sr-only">{t("lessons")}</h2>
      {lesson.syllabus.map(({ title, steps }, i) => {
        const done = steps.filter((s) => s.state === "done").length;
        return (
          <section key={i} className="mt-[22px]">
            <div className="flex items-baseline justify-between gap-3 px-2.5">
              <h3 className="text-[15px] font-bold">{title}</h3>
              <span className="text-[13px] whitespace-nowrap text-lms-muted">
                {done === steps.length
                  ? t("moduleDone")
                  : t("moduleCount", { done, total: steps.length })}
              </span>
            </div>
            <ol className="mt-1.5">
              {steps.map((step) => {
                const current = step.id === lesson.id;
                const row = cn(
                  "flex min-h-[46px] items-center gap-3 rounded-xl px-2.5 py-1.5 text-[15px] leading-[1.35]",
                  current && "bg-lms-red-tint font-bold max-[701px]:text-lms-red-deep",
                );
                const content = (
                  <>
                    <StepIcon done={step.state === "done"} current={current} />
                    <span className="min-w-0 flex-1">
                      {step.title}
                      <span className="sr-only">, {t(`state.${step.state}`)}</span>
                    </span>
                    <span className="text-[13px] font-normal whitespace-nowrap text-lms-muted">
                      {step.state === "locked"
                        ? tCourse("locked")
                        : step.questions === null
                          ? clock(step.durationSeconds)
                          : tCourse("questions", { count: step.questions })}
                    </span>
                  </>
                );
                return (
                  <li key={step.id}>
                    {step.state === "locked" ? (
                      <span className={cn(row, "text-lms-muted")}>{content}</span>
                    ) : onOpen ? (
                      <button
                        type="button"
                        aria-current={current ? "page" : undefined}
                        onClick={() => onOpen(step.id)}
                        className={cn(
                          row,
                          "w-full cursor-pointer text-left hover:bg-lms-bg",
                          FOCUS,
                        )}
                      >
                        {content}
                      </button>
                    ) : (
                      <Link
                        href={stepHref(lesson.code, step)}
                        aria-current={current ? "page" : undefined}
                        className={cn(row, "hover:bg-lms-bg", FOCUS)}
                      >
                        {content}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </nav>
  );
}

function StepIcon({ done, current }: { done: boolean; current: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        "size-5 shrink-0",
        done ? "stroke-lms-green" : current ? "stroke-lms-red-deep" : "stroke-[#a8a29a]",
      )}
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d={done ? "M8 12.5l2.8 2.8L16.2 9.5" : current ? "M10.5 8.5v7l5-3.5z" : ""} />
    </svg>
  );
}
