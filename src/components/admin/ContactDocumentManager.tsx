import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  deleteContactDocument,
  listAdminContactDocuments,
  reorderContactDocuments,
  uploadContactDocument,
  updateContactDocument,
} from "@/lib/documents/repository";
import { documentCategories, type DocumentCategory } from "@/lib/documents/categories";
import type { ContactDocument } from "@/lib/documents/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/admin/form-controls";
import { Label } from "@/components/ui/label";

function SortableDocument({
  document,
  disabled,
  children,
}: {
  document: ContactDocument;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const sortable = useSortable({ id: document.id, disabled });
  return (
    <li
      ref={sortable.setNodeRef}
      style={{
        transform: CSS.Transform.toString(sortable.transform),
        transition: sortable.transition,
      }}
      className={`flex flex-wrap items-center gap-3 rounded-xl border border-border p-4 ${sortable.isDragging ? "relative z-10 opacity-70" : ""}`}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={disabled}
        className="touch-none cursor-grab active:cursor-grabbing"
        {...sortable.attributes}
        {...sortable.listeners}
        aria-label={`Przeciągnij dokument ${document.title}`}
      >
        <GripVertical aria-hidden="true" />
      </Button>
      {children}
    </li>
  );
}

export function ContactDocumentManager() {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<ContactDocument[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<DocumentCategory | "">("");
  const [editing, setEditing] = useState<ContactDocument | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const refresh = async () => {
    const next = await listAdminContactDocuments();
    setDocuments(next);
  };

  useEffect(() => {
    void refresh()
      .catch(() => setError("Nie udało się pobrać dokumentów."))
      .finally(() => setIsLoading(false));
  }, []);

  const addDocument = async () => {
    if (!title.trim()) {
      setError("Nazwa dokumentu jest wymagana.");
      return;
    }
    if (!file) {
      setError("Wybierz plik PDF.");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await uploadContactDocument(
        title,
        file,
        Math.max(-1, ...documents.map(({ position }) => position)) + 1,
        category || null,
      );
      setTitle("");
      setCategory("");
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      await refresh();
    } catch {
      setError("Nie udało się dodać dokumentu. Spróbuj ponownie.");
    } finally {
      setIsSaving(false);
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    setIsSaving(true);
    setError(null);
    try {
      await updateContactDocument(editing.id, editing.title, editing.category ?? null);
      setEditing(null);
      await refresh();
    } catch {
      setError("Nie udało się zapisać zmian dokumentu.");
    } finally {
      setIsSaving(false);
    }
  };

  const removeDocument = async (document: ContactDocument) => {
    if (!window.confirm(`Usunąć dokument „${document.title}”?`)) return;
    setError(null);
    setIsSaving(true);
    try {
      await deleteContactDocument(document.id);
      await refresh();
    } catch {
      setError("Nie udało się usunąć dokumentu. Spróbuj ponownie.");
    } finally {
      setIsSaving(false);
    }
  };

  const moveDocument = async (group: ContactDocument[], index: number, target: number) => {
    if (target < 0 || target >= group.length || !group[index]) return;
    if (target === index) return;
    const order = arrayMove(
      group.map(({ id }) => id),
      index,
      target,
    );
    setError(null);
    setIsSaving(true);
    try {
      await reorderContactDocuments(group[index].category ?? null, group, order);
      await refresh();
      setAnnouncement(`Dokument „${group[index].title}” przeniesiony na pozycję ${target + 1}.`);
    } catch {
      setError(
        "Nie udało się zmienić kolejności. Lista mogła zostać zmieniona; sprawdź ją i spróbuj ponownie.",
      );
      try {
        await refresh();
      } catch {
        setError("Nie udało się zmienić kolejności ani odświeżyć listy. Odśwież stronę.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mt-8 space-y-8">
      <section className="rounded-2xl border border-border bg-background p-5">
        <h2 className="text-2xl">Dodaj dokument</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="document-title">Nazwa dokumentu</Label>
            <Input
              id="document-title"
              value={title}
              disabled={isLoading || isSaving}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="document-category">Grupa dokumentu</Label>
            <select
              id="document-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as DocumentCategory | "")}
              disabled={isLoading || isSaving}
              className="block h-9 w-full rounded-md border bg-card px-3"
            >
              <option value="">Pozostałe dokumenty</option>
              {Object.entries(documentCategories).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="document-file">Wybierz plik PDF</Label>
            <Input
              id="document-file"
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              disabled={isLoading || isSaving}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </div>
        </div>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button
          type="button"
          className="mt-5 rounded-full"
          disabled={isLoading || isSaving}
          onClick={() => void addDocument()}
        >
          Dodaj dokument
        </Button>
      </section>
      {editing ? (
        <section className="rounded-2xl border p-5 space-y-3">
          <Label htmlFor="edit-document-title">Nazwa edytowanego dokumentu</Label>
          <Input
            id="edit-document-title"
            value={editing.title}
            onChange={(event) => setEditing({ ...editing, title: event.target.value })}
          />
          <Label htmlFor="edit-document-category">Grupa edytowanego dokumentu</Label>
          <select
            id="edit-document-category"
            value={editing.category ?? ""}
            onChange={(event) =>
              setEditing({
                ...editing,
                category: (event.target.value || null) as DocumentCategory | null,
              })
            }
            className="block h-9 w-full rounded-md border bg-card px-3"
          >
            <option value="">Pozostałe dokumenty</option>
            {Object.entries(documentCategories).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button type="button" disabled={isSaving} onClick={() => void saveEdit()}>
            Zapisz zmiany
          </Button>{" "}
          <Button type="button" variant="outline" onClick={() => setEditing(null)}>
            Anuluj
          </Button>
        </section>
      ) : null}
      <section>
        <h2 className="text-2xl">Zapisane dokumenty</h2>
        <p className="sr-only" aria-live="polite">
          {announcement}
        </p>
        {isLoading ? (
          <p aria-live="polite" className="mt-4 text-sm text-muted-foreground">
            Ładowanie dokumentów…
          </p>
        ) : (
          <div className="mt-4 space-y-6">
            {([...Object.entries(documentCategories), ["", "Pozostałe dokumenty"]] as const).map(
              ([categoryKey, label]) => {
                const group = documents.filter(
                  (document) => (document.category ?? "") === categoryKey,
                );
                if (!group.length) return null;
                return (
                  <section key={categoryKey}>
                    <h3 className="text-xl">{label}</h3>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Przeciągnij uchwyt lub użyj strzałek, aby zmienić kolejność.
                    </p>
                    <DndContext
                      sensors={sensors}
                      collisionDetection={closestCenter}
                      onDragEnd={({ active, over }: DragEndEvent) => {
                        if (!over) return;
                        const from = group.findIndex(({ id }) => id === active.id);
                        const to = group.findIndex(({ id }) => id === over.id);
                        if (from >= 0 && to >= 0) void moveDocument(group, from, to);
                      }}
                      accessibility={{
                        screenReaderInstructions: {
                          draggable:
                            "Naciśnij spację, aby rozpocząć przenoszenie. Użyj strzałek, aby zmienić pozycję, spacji, aby zatwierdzić, lub Escape, aby anulować.",
                        },
                        announcements: {
                          onDragStart: ({ active }) =>
                            `Przenoszenie dokumentu ${group.find(({ id }) => id === active.id)?.title ?? ""}.`,
                          onDragOver: ({ over }) =>
                            over
                              ? `Pozycja docelowa: ${group.findIndex(({ id }) => id === over.id) + 1}.`
                              : "Poza listą.",
                          onDragEnd: ({ over }) =>
                            over ? "Kończenie przenoszenia." : "Przenoszenie anulowane.",
                          onDragCancel: () => "Przenoszenie anulowane.",
                        },
                      }}
                    >
                      <SortableContext
                        items={group.map(({ id }) => id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <ul className="mt-3 space-y-3">
                          {group.map((document, index) => (
                            <SortableDocument
                              key={document.id}
                              document={document}
                              disabled={isSaving}
                            >
                              <a
                                href={document.signedUrl ?? undefined}
                                target="_blank"
                                rel="noreferrer"
                                className="mr-auto underline underline-offset-4"
                              >
                                {document.title}
                              </a>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Przesuń ${document.title} w górę`}
                                disabled={isSaving || index === 0}
                                onClick={() => void moveDocument(group, index, index - 1)}
                              >
                                ↑
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Przesuń ${document.title} w dół`}
                                disabled={isSaving || index === group.length - 1}
                                onClick={() => void moveDocument(group, index, index + 1)}
                              >
                                ↓
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                aria-label={`Edytuj ${document.title}`}
                                disabled={isSaving}
                                onClick={() => setEditing(document)}
                              >
                                Edytuj
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isSaving}
                                onClick={() => void removeDocument(document)}
                              >
                                Usuń
                              </Button>
                            </SortableDocument>
                          ))}
                        </ul>
                      </SortableContext>
                    </DndContext>
                  </section>
                );
              },
            )}
          </div>
        )}
      </section>
    </div>
  );
}
