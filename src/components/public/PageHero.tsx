import type { ComponentProps, ReactNode } from "react";

import { ResponsiveImage } from "@/components/public/ResponsiveImage";
import { cn } from "@/lib/utils";

type PageHeroProps = {
  photo: ComponentProps<typeof ResponsiveImage>;
  eyebrow: string;
  title: ReactNode;
  description: string;
  action?: ReactNode;
  className?: string | undefined;
};

export function PageHero({ photo, eyebrow, title, description, action, className }: PageHeroProps) {
  return (
    <section
      className={cn(
        "relative isolate flex min-h-[calc(100svh-73px-var(--development-banner-height,0px))] flex-col justify-end overflow-hidden lg:min-h-[36.5rem] lg:flex-row lg:items-center",
        className,
      )}
    >
      <ResponsiveImage
        {...photo}
        className={cn("absolute inset-0 -z-20 size-full object-cover", photo.className)}
      />
      <div aria-hidden="true" className="absolute inset-0 -z-10 hidden bg-foreground/20 lg:block" />
      <div className="relative w-full bg-linear-to-t from-foreground via-foreground/85 via-65% to-transparent px-5 pt-16 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:mx-auto lg:max-w-6xl lg:bg-none lg:py-36">
        <p className="inline-block rounded-full border border-background/40 bg-foreground/80 px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-background lg:block lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:text-primary-foreground/80">
          {eyebrow}
        </p>
        <h1 className="mt-3 max-w-3xl text-5xl leading-[0.95] text-background text-shadow-md text-shadow-foreground/50 sm:text-7xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-background text-shadow-md text-shadow-foreground/50 sm:text-lg lg:mt-6 lg:text-background/85 text-start">
          {description}
        </p>
        {action}
      </div>
    </section>
  );
}
