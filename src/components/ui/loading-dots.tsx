import * as React from "react"

import { cn } from "@/lib/utils"

type LoadingDotsProps = {
  className?: string
  dotClassName?: string
  label?: string
}

/**
 * Minimal 3-dot loading indicator.
 * Uses currentColor so it inherits text color inside buttons.
 */
export function LoadingDots({ className, dotClassName, label }: LoadingDotsProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      {label ? <span className="text-sm font-medium">{label}</span> : null}
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        <span
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-full bg-current animate-bounce",
            dotClassName
          )}
          style={{ animationDelay: '-0.2s' }}
        />
        <span
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-full bg-current animate-bounce",
            dotClassName
          )}
          style={{ animationDelay: '-0.1s' }}
        />
        <span
          className={cn(
            "inline-block w-1.5 h-1.5 rounded-full bg-current animate-bounce",
            dotClassName
          )}
        />
      </span>
      <span className="sr-only">Loading</span>
    </span>
  )
}
