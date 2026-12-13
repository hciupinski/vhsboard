import { useState } from "react";
import { ArrowDown, ArrowUp, Star, Trash2 } from "lucide-react";

import {
  deleteOfferImage,
  ImageCleanupPendingError,
  ImageRepositoryError,
  reorderOfferImages,
  retryOfferImageObjectCleanup,
  setOfferHeroImage,
  setOfferImageInStory,
  uploadOfferImage,
  updateOfferImageAlt,
} from "@/lib/images/repository";
import { useQueryClient } from "@tanstack/react-query";
import { adminGalleryKey, useOfferGallery } from "./use-offer-gallery";
import { ImageUploadForm } from "./ImageUploadForm";
import type { OfferImage, OfferImageCategory } from "@/lib/offers/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/admin/form-controls";
import { Label } from "@/components/ui/label";

type OfferImageManagerProps = {
  offerId: string;
  heroImagePath: string | null;
  disabled: boolean;
  category?: OfferImageCategory;
  onHeroChanged?: (path: string) => void | Promise<void>;
  onImagesChanged: () => void | Promise<void>;
};

const isValidAltText = (altText: string) => {
  const length = altText.trim().length;
  return length >= 1 && length <= 180;
};

const imageActionError = "Nie udało się wykonać tej operacji na zdjęciu. Spróbuj ponownie.";
const imageSyncWarning =
  "Zmiana została zapisana, ale nie udało się odświeżyć widoku. Odśwież stronę.";

const synchronizeImageState = async (
  tasks: Array<() => void | Promise<void>>,
): Promise<boolean> => {
  const results = await Promise.allSettled(
    tasks.map((task) => Promise.resolve().then(() => task())),
  );
  return results.every((result) => result.status === "fulfilled");
};

export function OfferImageManager({
  offerId,
  heroImagePath,
  disabled,
  category = "gallery",
  onHeroChanged,
  onImagesChanged,
}: OfferImageManagerProps) {
  const queryClient = useQueryClient();
  const gallery = useOfferGallery(offerId, category);
  const images = gallery.data ?? [];
  const [actionError, setError] = useState<string | null>(null);
  const error = actionError ?? (gallery.isError ? "Nie udało się pobrać zdjęć oferty." : null);
  const [isSelectingStory, setIsSelectingStory] = useState(false);
  const [editingAltId, setEditingAltId] = useState<string | null>(null);
  const [editedAlt, setEditedAlt] = useState("");
  const [pendingCleanupPath, setPendingCleanupPath] = useState<string | null>(null);
  const [isRetryingCleanup, setIsRetryingCleanup] = useState(false);

  const refreshImages = async () => {
    await queryClient.invalidateQueries(
      { queryKey: adminGalleryKey(offerId), exact: true },
      { throwOnError: true },
    );
  };

  const setImages = (update: (current: OfferImage[]) => OfferImage[]) => {
    const key = adminGalleryKey(offerId);
    const previous = queryClient.getQueryState(key);
    queryClient.setQueryData<OfferImage[]>(
      key,
      (rows) => {
        if (!rows) return rows;
        const inCategory = (image: OfferImage) => (image.category ?? "gallery") === category;
        return [...rows.filter((image) => !inCategory(image)), ...update(rows.filter(inCategory))];
      },
      previous && { updatedAt: previous.dataUpdatedAt },
    );
  };

  const synchronizeConfirmedEdit = () => {
    // An older gallery response could restore rows that were just moved or deleted.
    const status = queryClient.getQueryState(adminGalleryKey(offerId))?.fetchStatus;
    const fetching = status === "fetching" || status === "paused";
    return synchronizeImageState(fetching ? [refreshImages, onImagesChanged] : [onImagesChanged]);
  };

  const handleUpload = async (selectedFile: File, altText: string): Promise<boolean> => {
    setError(null);
    const nextPosition =
      images.reduce((maximum, image) => Math.max(maximum, image.position), -1) + 1;
    let uploadedImage: OfferImage;
    try {
      uploadedImage =
        category === "gallery"
          ? await uploadOfferImage(offerId, selectedFile, altText.trim(), nextPosition)
          : await uploadOfferImage(offerId, selectedFile, altText.trim(), nextPosition, category);
    } catch (caught) {
      if (caught instanceof ImageCleanupPendingError) {
        setPendingCleanupPath(caught.storagePath);
      }
      if (category === "resort_map" || caught instanceof ImageCleanupPendingError)
        await synchronizeImageState([refreshImages, onImagesChanged]);
      setError(
        caught instanceof ImageRepositoryError
          ? caught.message
          : "Nie udało się dodać zdjęcia. Spróbuj ponownie.",
      );
      return false;
    }

    setImages((current) =>
      category === "resort_map"
        ? [uploadedImage]
        : [...current.filter((image) => image.id !== uploadedImage.id), uploadedImage],
    );
    const synchronized = await synchronizeImageState([refreshImages, onImagesChanged]);
    if (!synchronized) setError(imageSyncWarning);
    return true;
  };

  const handleSetHero = async (image: OfferImage) => {
    setError(null);
    try {
      await setOfferHeroImage(offerId, image.id);
    } catch {
      setError("Nie udało się wybrać obrazu głównego. Spróbuj ponownie.");
      return;
    }

    const synchronized = await synchronizeImageState([
      () => onHeroChanged?.(image.path),
      onImagesChanged,
    ]);
    if (!synchronized) setError(imageSyncWarning);
  };

  const handleToggleStory = async (image: OfferImage) => {
    setError(null);
    setIsSelectingStory(true);
    try {
      await setOfferImageInStory(offerId, image.id, !image.showInStory);
      if (!(await synchronizeImageState([refreshImages, onImagesChanged])))
        setError(imageSyncWarning);
    } catch (caught) {
      setError(
        caught instanceof ImageRepositoryError && caught.message.includes("migracji")
          ? caught.message
          : "Nie udało się zmienić wyboru zdjęcia. Można wybrać maksymalnie trzy.",
      );
      await synchronizeImageState([refreshImages, onImagesChanged]);
    } finally {
      setIsSelectingStory(false);
    }
  };

  const handleSaveAlt = async (image: OfferImage) => {
    if (!isValidAltText(editedAlt)) {
      setError("Opis alternatywny musi mieć od 1 do 180 znaków.");
      return;
    }
    setError(null);
    setIsSelectingStory(true);
    try {
      await updateOfferImageAlt(offerId, image.id, editedAlt);
      setEditingAltId(null);
      if (!(await synchronizeImageState([refreshImages, onImagesChanged])))
        setError(imageSyncWarning);
    } catch {
      setError("Nie udało się zmienić opisu zdjęcia. Spróbuj ponownie.");
    } finally {
      setIsSelectingStory(false);
    }
  };

  const handleMove = async (imageId: string, direction: -1 | 1) => {
    const currentIndex = images.findIndex((image) => image.id === imageId);
    const targetIndex = currentIndex + direction;
    if (currentIndex < 0 || targetIndex < 0 || targetIndex >= images.length) return;

    const reordered = [...images];
    const [movedImage] = reordered.splice(currentIndex, 1);
    if (!movedImage) return;
    reordered.splice(targetIndex, 0, movedImage);

    setError(null);
    try {
      const orderedIds = reordered.map((image) => image.id);
      if (category === "gallery") {
        await reorderOfferImages(offerId, orderedIds);
      } else {
        await reorderOfferImages(offerId, orderedIds, category);
      }
    } catch {
      setError("Nie udało się zmienić kolejności zdjęć. Spróbuj ponownie.");
      return;
    }

    const positions = new Map(reordered.map((image, position) => [image.id, position]));
    setImages((current) =>
      current.map((image) => ({ ...image, position: positions.get(image.id) ?? image.position })),
    );
    const synchronized = await synchronizeConfirmedEdit();
    if (!synchronized) setError(imageSyncWarning);
  };

  const handleDelete = async (image: OfferImage) => {
    if (image.path === heroImagePath) {
      setError("Nie można usunąć obrazu głównego. Najpierw wybierz inny obraz główny.");
      return;
    }

    setError(null);
    setPendingCleanupPath(null);
    try {
      await deleteOfferImage(image.id);
    } catch (caught) {
      if (caught instanceof ImageCleanupPendingError) {
        setImages((current) => current.filter((currentImage) => currentImage.id !== image.id));
        setPendingCleanupPath(caught.storagePath);
        setError("Obraz usunięto z galerii, ale usunięcie pliku wymaga ponowienia.");
        await synchronizeConfirmedEdit();
        return;
      }
      setError(
        caught instanceof ImageRepositoryError &&
          (caught.message.startsWith("Najpierw usuń zdjęcie z obiektu") ||
            caught.message.startsWith("Opublikowana oferta wymaga co najmniej jednego zdjęcia"))
          ? caught.message
          : imageActionError,
      );
      return;
    }

    setImages((current) => current.filter((currentImage) => currentImage.id !== image.id));
    const synchronized = await synchronizeConfirmedEdit();
    if (!synchronized) setError(imageSyncWarning);
  };

  const handleRetryCleanup = async () => {
    if (!pendingCleanupPath) return;

    setError(null);
    setIsRetryingCleanup(true);
    try {
      await retryOfferImageObjectCleanup(pendingCleanupPath);
      setPendingCleanupPath(null);
    } catch {
      setError("Nie udało się ponowić usunięcia pliku. Spróbuj ponownie.");
    } finally {
      setIsRetryingCleanup(false);
    }
  };

  return (
    <section
      className="space-y-6 rounded-2xl border border-border/70 bg-background p-6"
      aria-label={
        category === "resort_gallery"
          ? "Zdjęcia resortu"
          : category === "resort_map"
            ? "Mapa resortu"
            : category === "accommodation"
              ? "Zdjęcia zakwaterowania"
              : "Zdjęcia oferty"
      }
    >
      <ImageUploadForm
        key={`${offerId}-${category}`}
        disabled={disabled || gallery.data === undefined}
        onUpload={handleUpload}
        onChange={() => setError(null)}
      />

      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {pendingCleanupPath ? (
        <Button
          type="button"
          variant="outline"
          disabled={disabled || isRetryingCleanup}
          onClick={() => void handleRetryCleanup()}
        >
          {isRetryingCleanup ? "Ponawianie usunięcia…" : "Ponów usunięcie pliku"}
        </Button>
      ) : null}

      <div>
        <h2 className="font-display text-xl tracking-wide">
          {category === "training_gallery"
            ? "Galeria szkoleń"
            : category === "resort_gallery"
              ? "Galeria resortu"
              : category === "resort_map"
                ? "Mapa tras resortu"
                : category === "accommodation"
                  ? "Galeria zakwaterowania"
                  : "Galeria"}
        </h2>
        {category === "gallery" ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Wybierz maksymalnie trzy zdjęcia do sekcji „O wyjeździe” lub „O obozie”. Kolejność zdjęć
            przy opisie odpowiada kolejności w galerii; pierwsze będzie największe.
          </p>
        ) : null}
        {gallery.isLoading ? (
          <p className="mt-3 text-sm text-muted-foreground">Ładowanie zdjęć…</p>
        ) : null}
        {!gallery.isLoading && images.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Galeria jest jeszcze pusta.</p>
        ) : null}
        <ul
          className="mt-4 grid gap-4 sm:grid-cols-2"
          aria-label={
            category === "training_gallery"
              ? "Galeria zdjęć szkoleń"
              : category === "resort_gallery"
                ? "Galeria zdjęć resortu"
                : category === "resort_map"
                  ? "Mapa resortu"
                  : category === "accommodation"
                    ? "Galeria zdjęć zakwaterowania"
                    : "Galeria zdjęć oferty"
          }
        >
          {images.map((image, index) => {
            const isHero = image.path === heroImagePath;
            return (
              <li key={image.id} className="rounded-xl border border-border/70 p-3">
                <div className="flex gap-3">
                  {image.signedUrl ? (
                    <img
                      src={image.signedUrl}
                      loading="lazy"
                      alt=""
                      className="size-20 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="size-20 shrink-0 rounded-lg bg-secondary" aria-hidden="true" />
                  )}
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-medium">{image.alt}</p>
                    {isHero ? (
                      <p className="flex items-center gap-1 text-sm font-semibold text-primary">
                        <Star className="size-4" aria-hidden="true" /> Obraz główny
                      </p>
                    ) : null}
                  </div>
                </div>
                {category === "gallery" && editingAltId === image.id ? (
                  <div className="mt-4 space-y-2">
                    <Label htmlFor={`edit-alt-${image.id}`}>Opis alternatywny</Label>
                    <Input
                      id={`edit-alt-${image.id}`}
                      value={editedAlt}
                      maxLength={180}
                      onChange={(event) => setEditedAlt(event.target.value)}
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={disabled || isSelectingStory}
                      onClick={() => void handleSaveAlt(image)}
                    >
                      Zapisz opis
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingAltId(null)}
                    >
                      Anuluj
                    </Button>
                  </div>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-2">
                  {category === "gallery" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Edytuj opis: ${image.alt}`}
                      disabled={disabled || isSelectingStory}
                      onClick={() => {
                        setEditingAltId(image.id);
                        setEditedAlt(image.alt);
                      }}
                    >
                      Edytuj opis
                    </Button>
                  ) : null}
                  {category === "gallery" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-pressed={!!image.showInStory}
                      aria-label={`Zdjęcie przy opisie: ${image.alt}`}
                      disabled={
                        disabled ||
                        isSelectingStory ||
                        (!image.showInStory &&
                          images.filter((item) => item.showInStory).length >= 3)
                      }
                      onClick={() => void handleToggleStory(image)}
                    >
                      {image.showInStory ? "Usuń z opisu" : "Pokaż przy opisie"}
                    </Button>
                  ) : null}
                  {category === "gallery" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Ustaw jako obraz główny: ${image.alt}`}
                      disabled={disabled || isHero}
                      onClick={() => void handleSetHero(image)}
                    >
                      Ustaw jako obraz główny
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Przesuń wyżej: ${image.alt}`}
                    disabled={disabled || index === 0}
                    onClick={() => void handleMove(image.id, -1)}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Przesuń niżej: ${image.alt}`}
                    disabled={disabled || index === images.length - 1}
                    onClick={() => void handleMove(image.id, 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  {isHero && category === "gallery" ? (
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      aria-label={`Usuń zdjęcie: ${image.alt}`}
                      disabled={disabled}
                      onClick={() => void handleDelete(image)}
                    >
                      <Trash2 aria-hidden="true" /> Usuń zdjęcie
                    </Button>
                  ) : (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          aria-label={`Usuń zdjęcie: ${image.alt}`}
                          disabled={disabled}
                        >
                          <Trash2 aria-hidden="true" /> Usuń zdjęcie
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Usunąć zdjęcie z galerii?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Ta operacja jest trwała. Zdjęcie zniknie z galerii, a nieużywany plik
                            zostanie usunięty.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Anuluj</AlertDialogCancel>
                          <AlertDialogAction onClick={() => void handleDelete(image)}>
                            Usuń zdjęcie
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
