"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { BookStatus } from "@prisma/client";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteBookAction,
  updateBookAction,
  updateBookStatusAction,
  type BookActionResult,
} from "@/actions/book.actions";
import {
  BOOK_STATUS_LABELS,
  BOOK_STATUS_VALUES,
} from "@/lib/validations/book";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface BookDetailActionsProps {
  book: {
    id: string;
    title: string;
    author: string;
    isbn: string | null;
    coverUrl: string | null;
    totalPages: number | null;
    currentPage: number;
    status: BookStatus;
  };
}

const initialState: BookActionResult = {};

export function BookDetailActions({ book }: BookDetailActionsProps) {
  const [status, setStatus] = useState<BookStatus>(book.status);
  const [editStatus, setEditStatus] = useState<BookStatus>(book.status);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isStatusPending, startStatusTransition] = useTransition();
  const [isDeletePending, startDeleteTransition] = useTransition();

  const [editState, editFormAction, isEditPending] = useActionState(
    updateBookAction,
    initialState
  );

  useEffect(() => {
    if (editState.success) {
      toast.success(editState.success);
      setEditOpen(false);
    }
    if (editState.error) {
      toast.error(editState.error);
    }
  }, [editState]);

  function handleQuickStatusChange(nextStatus: BookStatus) {
    setStatus(nextStatus);
    setEditStatus(nextStatus);
    startStatusTransition(async () => {
      const res = await updateBookStatusAction(book.id, nextStatus);
      if (res.error) {
        toast.error(res.error);
        setStatus(book.status);
      } else {
        toast.success(`Status alterado para "${BOOK_STATUS_LABELS[nextStatus]}"`);
      }
    });
  }

  function handleDelete() {
    startDeleteTransition(async () => {
      const res = await deleteBookAction(book.id);
      if (res?.error) {
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        value={status}
        onValueChange={(v) => handleQuickStatusChange(v as BookStatus)}
        disabled={isStatusPending}
      >
        <SelectTrigger className="h-9 w-[150px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {BOOK_STATUS_VALUES.map((item) => (
            <SelectItem key={item} value={item}>
              {BOOK_STATUS_LABELS[item]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Pencil className="h-4 w-4" />
            Editar
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar livro</DialogTitle>
            <DialogDescription>
              Atualize informações como número total de páginas ou capa.
            </DialogDescription>
          </DialogHeader>

          <form action={editFormAction} className="space-y-4">
            <input type="hidden" name="bookId" value={book.id} />

            <div className="space-y-1.5">
              <Label htmlFor="edit-title">Título *</Label>
              <Input
                id="edit-title"
                name="title"
                defaultValue={book.title}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-author">Autor *</Label>
              <Input
                id="edit-author"
                name="author"
                defaultValue={book.author}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-total-pages">Total de páginas</Label>
                <Input
                  id="edit-total-pages"
                  name="totalPages"
                  type="number"
                  min={1}
                  max={50000}
                  defaultValue={book.totalPages ?? ""}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-current-page">Página atual</Label>
                <Input
                  id="edit-current-page"
                  name="currentPage"
                  type="number"
                  min={0}
                  max={50000}
                  defaultValue={book.currentPage}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-status">Status</Label>
                <input type="hidden" name="status" value={editStatus} />
                <Select
                  value={editStatus}
                  onValueChange={(v) => setEditStatus(v as BookStatus)}
                >
                  <SelectTrigger id="edit-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BOOK_STATUS_VALUES.map((item) => (
                      <SelectItem key={item} value={item}>
                        {BOOK_STATUS_LABELS[item]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-isbn">ISBN</Label>
                <Input
                  id="edit-isbn"
                  name="isbn"
                  defaultValue={book.isbn ?? ""}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-cover">URL da capa</Label>
              <Input
                id="edit-cover"
                name="coverUrl"
                type="url"
                defaultValue={book.coverUrl ?? ""}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isEditPending}>
                {isEditPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  "Salvar"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="h-4 w-4" />
            Excluir
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir livro?</DialogTitle>
            <DialogDescription>
              Isso removerá <strong>{book.title}</strong> e todas as sessões de
              leitura associadas a ele. Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isDeletePending}
              onClick={handleDelete}
            >
              {isDeletePending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Excluindo...
                </>
              ) : (
                "Excluir definitivamente"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
