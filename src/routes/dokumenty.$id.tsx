import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicFooter } from "@/components/public/PublicFooter";
import { Button } from "@/components/ui/button";
import { getPublicContactDocument } from "@/lib/documents/repository";
import { getPublicRentalDocument } from "@/lib/documents/rental-repository";
import { createPageMetadata } from "@/lib/seo";

export const Route = createFileRoute("/dokumenty/$id")({
  head: () =>
    createPageMetadata({
      path: "/kontakt",
      title: "Dokumenty | VHSBOARD",
      description: "Podgląd dokumentu VHSBOARD.",
      indexable: false,
    }),
  component: DocumentPage,
});

function DocumentPage() {
  const { id } = Route.useParams();
  const isRental = id === "oferta-wypozyczalni";
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["public-document", id],
    queryFn: () => (isRental ? getPublicRentalDocument() : getPublicContactDocument(id)),
    retry: false,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!data) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(data.file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [data]);
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12">
        {isRental ? (
          <Link to="/wypozyczalnia" className="underline underline-offset-4">
            Wróć do wypożyczalni
          </Link>
        ) : (
          <Link to="/kontakt" hash="dokumenty" className="underline underline-offset-4">
            Wróć do dokumentów
          </Link>
        )}
        {isPending ? (
          <p role="status" className="mt-8">
            Ładowanie dokumentu…
          </p>
        ) : isError ? (
          <div role="alert" className="mt-8">
            <p>Nie udało się pobrać dokumentu.</p>
            <Button className="mt-4" onClick={() => void refetch()}>
              Spróbuj ponownie
            </Button>
          </div>
        ) : !data ? (
          <p className="mt-8">Nie znaleziono dokumentu.</p>
        ) : (
          <>
            <div className="my-8 flex flex-wrap items-center justify-between gap-4">
              <h1 className="text-4xl">{data.document.title}</h1>
              {url && (
                <Button asChild>
                  <a href={url} download={`${data.document.title}.pdf`}>
                    Pobierz PDF
                  </a>
                </Button>
              )}
            </div>
            {url && (
              <object
                data={url}
                type="application/pdf"
                aria-label={`Podgląd dokumentu ${data.document.title}`}
                className="h-[75vh] min-h-96 w-full rounded-xl border border-border"
              >
                <p>
                  Twoja przeglądarka nie obsługuje podglądu PDF.{" "}
                  <a href={url} download={`${data.document.title}.pdf`} className="underline">
                    Pobierz dokument
                  </a>
                  .
                </p>
              </object>
            )}
          </>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
