import * as React from "react";

import { Input as BaseInput } from "@/components/ui/input";
import { Textarea as BaseTextarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<typeof BaseInput>>(
  ({ className, ...props }, ref) => (
    <BaseInput ref={ref} className={cn("bg-card", className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentProps<typeof BaseTextarea>
>(({ className, ...props }, ref) => (
  <BaseTextarea ref={ref} className={cn("bg-card", className)} {...props} />
));
Textarea.displayName = "Textarea";

export const adminSelectClassName =
  "h-9 w-full min-w-0 rounded-lg border border-input bg-card px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 aria-invalid:border-destructive";
