import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { FaqItem } from "@/lib/faq";
import { cn } from "@/lib/utils";

type FaqSectionProps = {
  headingId: string;
  items: readonly FaqItem[];
  headerLabel?: string;
  description?: string;
  descriptionClassName?: string;
};

export function FaqSection({
  headingId,
  items,
  headerLabel,
  description,
  descriptionClassName,
}: FaqSectionProps) {
  return (
    <section
      className="border-t border-border bg-background py-12 sm:py-14"
      aria-labelledby={headingId}
    >
      <div className="mx-auto max-w-6xl px-5">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Dobrze wiedzieć
        </p>
        <h2 id={headingId} className="mt-3 text-4xl leading-[0.95] uppercase sm:text-5xl">
          {headerLabel || "Najczęściej zadawane pytania"}
        </h2>
        <p
          className={cn(
            "mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground",
            descriptionClassName,
          )}
        >
          {description ||
            "Zebraliśmy najważniejsze informacje, żeby łatwiej było wybrać właściwy termin i ruszyć w drogę."}
        </p>
        <Accordion type="single" collapsible className="mt-8 border-t border-border">
          {items.map(({ question, answer, links = [] }, index) => (
            <AccordionItem key={question} value={`faq-${index}`} className="border-border">
              <AccordionTrigger className="py-5 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:text-xl">
                {question}
              </AccordionTrigger>
              <AccordionContent className="max-w-3xl space-y-4 text-base leading-relaxed text-muted-foreground text-start lg:text-justify lg:text-lg">
                {answer
                  .split(/\n\s*\n/)
                  .map((paragraph) => paragraph.trim())
                  .filter(Boolean)
                  .map((paragraph, paragraphIndex) => {
                    const matches = links
                      .map((link) => ({ ...link, index: paragraph.indexOf(link.text) }))
                      .filter(({ index }) => index >= 0)
                      .sort((a, b) => a.index - b.index);
                    let cursor = 0;
                    return (
                      <p key={`${question}-${paragraphIndex}`}>
                        {matches.map(({ text, href, external, index }) => {
                          const precedingText = paragraph.slice(cursor, index);
                          cursor = index + text.length;
                          return (
                            <span key={href}>
                              {precedingText}
                              <a
                                className="text-primary underline underline-offset-4 hover:text-interaction focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                href={href}
                                target={external ? "_blank" : undefined}
                                rel={external ? "noopener noreferrer" : undefined}
                              >
                                {text}
                              </a>
                            </span>
                          );
                        })}
                        {paragraph.slice(cursor)}
                      </p>
                    );
                  })}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
