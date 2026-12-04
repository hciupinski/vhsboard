import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function OfferRowActions({
  remove,
  moveUp,
  moveDown,
}: {
  remove: { label: string; action: () => void };
  moveUp?: { label: string; action: () => void; disabled: boolean };
  moveDown?: { label: string; action: () => void; disabled: boolean };
}) {
  return (
    <div className="flex items-center gap-0.5">
      {moveUp ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={moveUp.label}
          title={moveUp.label}
          disabled={moveUp.disabled}
          onClick={moveUp.action}
        >
          <ArrowUp className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
      {moveDown ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={moveDown.label}
          title={moveDown.label}
          disabled={moveDown.disabled}
          onClick={moveDown.action}
        >
          <ArrowDown className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-muted-foreground hover:text-destructive"
        aria-label={remove.label}
        title={remove.label}
        onClick={remove.action}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </Button>
    </div>
  );
}
