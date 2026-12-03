import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";

import { listPublicContactDocuments } from "@/lib/documents/repository";
import { documentCategories } from "@/lib/documents/categories";
import { Button } from "@/components/ui/button";

export function ContactDocuments() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["contact-documents"],
    queryFn: listPublicContactDocuments,
  });

  const cancelledAlignment = useRef(false);
  const aligned = useRef(false);

  useEffect(() => {
    const cancel = (event: Event) => {
      const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (
        target instanceof HTMLAnchorElement &&
        target.pathname === "/kontakt" &&
        target.hash === "#dokumenty"
      ) {
        cancelledAlignment.current = false;
        return;
      }
      if (window.location.hash !== "#dokumenty" || event.type === "pointerdown") return;
      if (
        event instanceof KeyboardEvent &&
        !["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)
      )
        return;
      cancelledAlignment.current = true;
    };
    const events = ["touchstart", "wheel", "keydown", "pointerdown"] as const;
    for (const event of events) window.addEventListener(event, cancel, { passive: true });
    return () => {
      for (const event of events) window.removeEventListener(event, cancel);
    };
  }, []);

  useEffect(() => {
    if (isPending || !data?.length || aligned.current || window.location.hash !== "#dokumenty")
      return;
    let disposed = false;
    let frame = 0;
    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (disposed || cancelledAlignment.current) return;
      frame = window.requestAnimationFrame(() => {
        if (disposed || cancelledAlignment.current || window.location.hash !== "#dokumenty") return;
        document
          .getElementById("dokumenty")
          ?.scrollIntoView({ behavior: "instant", block: "start" });
        aligned.current = true;
      });
    });
    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
    };
  }, [data, isPending]);

  if (isPending)
    return (
      <div id="dokumenty" className="contact-documents-anchor">
        <p aria-live="polite" className="mt-10 text-sm text-muted-foreground">
          Ładowanie dokumentów…
        </p>
      </div>
    );
  if (isError)
    return (
      <div
        id="dokumenty"
        role="alert"
        className="contact-documents-anchor mt-10 rounded-2xl border border-border p-5"
      >
        <p className="text-sm text-muted-foreground">Nie udało się pobrać dokumentów.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3 rounded-full"
          onClick={() => void refetch()}
        >
          Spróbuj ponownie
        </Button>
      </div>
    );
  if (!data?.length) return <div id="dokumenty" className="contact-documents-anchor" />;

  return (
    <section
      id="dokumenty"
      className="contact-documents-anchor mt-12 border-t-2 border-foreground pt-6"
      aria-labelledby="contact-documents-heading"
    >
      <h2 id="contact-documents-heading" className="text-2xl">
        Do pobrania
      </h2>
      {([...Object.entries(documentCategories), ["", "Pozostałe dokumenty"]] as const).map(
        ([category, label]) => {
          const documents = data.filter(
            (document) => (document.category ?? "") === category && document.signedUrl,
          );
          if (!documents.length) return null;
          return (
            <section key={category} className="mt-5">
              <h3 className="text-xl">{label}</h3>
              <ul className="mt-3 space-y-3 text-md text-muted-foreground">
                {documents.map((document) => (
                  <li key={document.id}>
                    <a
                      href={document.signedUrl!}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-1 underline-offset-4 hover:text-foreground winter:hover:text-interaction focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {document.title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        },
      )}
    </section>
  );
}
