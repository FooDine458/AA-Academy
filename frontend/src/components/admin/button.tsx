import type { ComponentProps } from "react";

import { Button as BaseButton } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Site button in the admin shape: 12px corners and no glow. */
export function Button({ className, ...props }: ComponentProps<typeof BaseButton>) {
  return (
    <BaseButton
      className={cn(
        "rounded-md shadow-none",
        (props.variant ?? "default") === "default" &&
          "bg-admin-ink text-white hover:bg-black focus-visible:ring-admin-ink/30",
        className,
      )}
      {...props}
    />
  );
}
