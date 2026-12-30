import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type PlayerSetting = {
  key: string;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
};

const ROW =
  "min-h-11 cursor-pointer gap-3 px-3 text-[15px] focus:bg-white/15 focus:text-white not-data-[variant=destructive]:focus:**:text-white";

/** One button for every setting: first the list of settings, then the choices of one. */
export function PlayerSettings({
  settings,
  container,
  className,
}: {
  settings: PlayerSetting[];
  /** In full screen only what is inside the player shows. */
  container: HTMLElement | null;
  className: string;
}) {
  const t = useTranslations("Learn.lesson");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  // The row that takes the focus once the other list shows.
  const focusNext = useRef<string | null>(null);
  const setting = settings.find((s) => s.key === openKey);

  useEffect(() => {
    if (!focusNext.current) return;
    list.current?.querySelector<HTMLElement>(focusNext.current)?.focus();
    focusNext.current = null;
  }, [openKey]);

  function show(key: string) {
    focusNext.current = '[aria-checked="true"]';
    setOpenKey(key);
  }
  function back() {
    focusNext.current = `[data-setting="${openKey}"]`;
    setOpenKey(null);
  }

  return (
    <DropdownMenu
      modal={false}
      onOpenChange={(open) => {
        if (open) setOpenKey(null);
      }}
    >
      <DropdownMenuTrigger aria-label={t("settings")} title={t("settings")} className={className}>
        <SettingsIcon aria-hidden="true" className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        ref={list}
        container={container}
        side="top"
        align="end"
        sideOffset={8}
        collisionPadding={12}
        className="w-64 rounded-xl bg-lms-dark p-1.5 text-white ring-white/20"
        onKeyDown={(e) => {
          if (!setting || e.key !== "ArrowLeft") return;
          e.preventDefault();
          back();
        }}
      >
        {setting ? (
          <>
            <DropdownMenuItem
              aria-label={t("backToSettings", { name: setting.name })}
              className={cn(ROW, "mb-1 rounded-b-none border-b border-white/20 font-bold")}
              onSelect={(e) => {
                e.preventDefault();
                back();
              }}
            >
              <ChevronLeftIcon aria-hidden="true" className="size-5" />
              {setting.name}
            </DropdownMenuItem>
            {setting.options.map(({ value, label }) => (
              <DropdownMenuItem
                key={value}
                role="menuitemradio"
                aria-checked={value === setting.value}
                className={ROW}
                onSelect={() => setting.onChange(value)}
              >
                <CheckIcon
                  aria-hidden="true"
                  className={cn("size-5", value !== setting.value && "invisible")}
                />
                {label}
              </DropdownMenuItem>
            ))}
          </>
        ) : (
          settings.map(({ key, name, value, options }) => (
            <DropdownMenuItem
              key={key}
              data-setting={key}
              className={ROW}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight") return;
                e.preventDefault();
                show(key);
              }}
              onSelect={(e) => {
                e.preventDefault();
                show(key);
              }}
            >
              <span className="flex-1 font-semibold">{name}</span>
              <span className="text-lms-dark-muted">
                {options.find((o) => o.value === value)?.label}
              </span>
              <ChevronRightIcon aria-hidden="true" className="size-5" />
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
