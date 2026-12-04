import { useEffect, useRef, useState } from "react";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OfferStatus } from "@/lib/offers/types";

type Props = {
  status: OfferStatus;
  isSubmitting: boolean;
  canPublish: boolean;
  onSaveDraft: () => void | Promise<void>;
  onPreview?: () => void | Promise<void>;
  onPublish: () => void | Promise<void>;
  onUnpublish: () => void | Promise<void>;
};

export function OfferStatusActions({
  status,
  isSubmitting,
  canPublish,
  onSaveDraft,
  onPreview,
  onPublish,
  onUnpublish,
}: Props) {
  const isActionInFlight = useRef(false);
  const actionsDisclosure = useRef<HTMLDetailsElement>(null);
  const [isActionPending, setIsActionPending] = useState(false);
  const isEditable = status === "draft" || status === "published";
  const isBusy = isSubmitting || isActionPending;

  useEffect(() => {
    if (status !== "published") return;
    const dismissOnOutsidePointer = (event: PointerEvent) => {
      const disclosure = actionsDisclosure.current;
      if (disclosure?.open && event.target instanceof Node && !disclosure.contains(event.target)) {
        disclosure.open = false;
      }
    };
    document.addEventListener("pointerdown", dismissOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", dismissOnOutsidePointer);
  }, [status]);

  const runAction = (action: () => void | Promise<void>) => {
    if (isSubmitting || isActionInFlight.current) {
      return;
    }

    isActionInFlight.current = true;
    setIsActionPending(true);

    const finishAction = () => {
      isActionInFlight.current = false;
      setIsActionPending(false);
    };

    try {
      void Promise.resolve(action()).then(finishAction, finishAction);
    } catch {
      finishAction();
    }
  };

  if (!isEditable) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {onPreview ? (
        <Button
          type="button"
          variant="outline"
          disabled={isBusy}
          onClick={() => runAction(onPreview)}
        >
          Podgląd
        </Button>
      ) : null}
      <Button
        type="button"
        variant={status === "published" || !canPublish ? "default" : "outline"}
        disabled={isBusy}
        onClick={() => runAction(onSaveDraft)}
      >
        {status === "published" ? "Zapisz" : "Zapisz szkic"}
      </Button>
      {status === "draft" ? (
        <Button type="button" disabled={isBusy || !canPublish} onClick={() => runAction(onPublish)}>
          Opublikuj
        </Button>
      ) : null}
      {status === "published" ? (
        <details
          ref={actionsDisclosure}
          className="relative"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !event.currentTarget.open) return;
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
              event.currentTarget.open = false;
          }}
        >
          <summary
            aria-label="Więcej działań"
            className="flex size-9 cursor-pointer list-none items-center justify-center rounded-md border border-input bg-background focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
          >
            <Ellipsis className="size-4" aria-hidden="true" />
          </summary>
          <div className="absolute right-0 top-full z-10 mt-1 rounded-lg border border-border bg-background p-1 shadow-sm">
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              disabled={isBusy}
              onClick={() => runAction(onUnpublish)}
            >
              Cofnij publikację
            </Button>
          </div>
        </details>
      ) : null}
    </div>
  );
}
