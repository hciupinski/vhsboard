import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export function OfferDisclosure({
  title,
  initiallyOpen,
  hasError,
  summary,
  children,
}: {
  title: string;
  initiallyOpen: boolean;
  hasError: boolean;
  summary?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen || hasError);
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="group/disclosure min-w-0 rounded-xl border border-border/70 bg-background"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl bg-muted/50 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 shrink-0 group-open/disclosure:rotate-90"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 wrap-break-word">{title}</span>
        {hasError ? <span className="shrink-0 text-xs text-destructive">Do poprawy</span> : null}
        {summary}
      </summary>
      {children}
    </details>
  );
}
