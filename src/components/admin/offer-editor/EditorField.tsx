import type { ReactNode } from "react";
import { Textarea } from "@/components/admin/form-controls";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";

type FieldProps = {
  id: string;
  label: string;
  hint?: string | undefined;
  characterCount?: { value: string; max: number } | undefined;
  error?: string | undefined;
  repeatedLabel?: boolean;
  children: ReactNode;
};
export function CharacterCounter({ value, max }: { value: string; max: number }) {
  return (
    <span className="block text-right text-xs text-muted-foreground">{`${value.length}/${max} znaków`}</span>
  );
}

export function EditorField({
  id,
  label,
  hint,
  characterCount,
  error,
  repeatedLabel,
  children,
}: FieldProps) {
  return (
    <div className="group/field min-w-0 space-y-1">
      <div
        className={cn(
          "flex flex-wrap items-baseline justify-between gap-x-2",
          repeatedLabel && "sm:sr-only",
        )}
      >
        <Label htmlFor={id} className="text-sm font-semibold">
          {label}
        </Label>
        {hint || characterCount ? (
          <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
            {hint ? <span>{hint}</span> : null}
            {characterCount ? (
              <span
                className={cn(
                  characterCount.value.length < characterCount.max * 0.85 &&
                    "opacity-0 group-focus-within/field:opacity-100",
                )}
              >
                <CharacterCounter {...characterCount} />
              </span>
            ) : null}
          </span>
        ) : null}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function SubtitleField({
  value,
  error,
  ariaError,
  disabled,
  onChange,
}: {
  value: string;
  error?: string | undefined;
  ariaError?: string | undefined;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <EditorField
      id="subtitle"
      label="Zdanie pod tytułem"
      hint="Hero oferty"
      characterCount={{ value, max: 280 }}
      error={error}
    >
      <Textarea
        id="subtitle"
        value={value}
        maxLength={280}
        className="min-h-20"
        disabled={disabled}
        aria-describedby={ariaError ? "subtitle-error" : undefined}
        aria-invalid={ariaError ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
    </EditorField>
  );
}
