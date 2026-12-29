"use client";

import { useActionState, useState } from "react";
import { BookStatus } from "@prisma/client";
import { Loader2 } from "lucide-react";
import {
  createBookManualAction,
  type BookActionResult,
} from "@/actions/book.actions";
import {
  BOOK_STATUS_LABELS,
  BOOK_STATUS_VALUES,
} from "@/lib/validations/book";
import { BookCover } from "@/components/books/book-cover";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const initialState: BookActionResult = {};

export function ManualBookForm() {
  const [state, formAction, isPending] = useActionState(
    createBookManualAction,
    initialState
  );
  const [title, setTitle] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [status, setStatus] = useState<BookStatus>(BookStatus.READING);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Cadastro manual</CardTitle>
        <CardDescription>
          Não encontrou na busca ou quer personalizar os dados? Preencha abaixo.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <CardContent className="space-y-4">
          {state.error && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive"
            >
              {state.error}
            </div>
          )}

          <div className="flex items-start gap-4">
            <BookCover
              title={title || "Seu livro"}
              coverUrl={coverUrl.trim() || null}
              size="md"
              className="mt-1"
            />
            <div className="flex-1 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="manual-title">Título *</Label>
                <Input
                  id="manual-title"
                  name="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: O Senhor dos Anéis"
                  required
                />
                {state.fieldErrors?.title?.[0] && (
                  <p className="text-xs text-destructive">
                    {state.fieldErrors.title[0]}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="manual-author">Autor *</Label>
                <Input
                  id="manual-author"
                  name="author"
                  placeholder="Ex.: J. R. R. Tolkien"
                  required
                />
                {state.fieldErrors?.author?.[0] && (
                  <p className="text-xs text-destructive">
                    {state.fieldErrors.author[0]}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="manual-total-pages">Total de páginas</Label>
              <Input
                id="manual-total-pages"
                name="totalPages"
                type="number"
                min={1}
                max={50000}
                placeholder="Ex.: 320"
              />
              {state.fieldErrors?.totalPages?.[0] && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.totalPages[0]}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="manual-current-page">Página atual</Label>
              <Input
                id="manual-current-page"
                name="currentPage"
                type="number"
                min={0}
                max={50000}
                defaultValue={0}
              />
              {state.fieldErrors?.currentPage?.[0] && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.currentPage[0]}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="manual-status">Status</Label>
              <input type="hidden" name="status" value={status} />
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as BookStatus)}
              >
                <SelectTrigger id="manual-status">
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
              <Label htmlFor="manual-isbn">ISBN (opcional)</Label>
              <Input
                id="manual-isbn"
                name="isbn"
                placeholder="Ex.: 9788576573135"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="manual-cover">URL da capa (opcional)</Label>
            <Input
              id="manual-cover"
              name="coverUrl"
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://..."
            />
            {state.fieldErrors?.coverUrl?.[0] && (
              <p className="text-xs text-destructive">
                {state.fieldErrors.coverUrl[0]}
              </p>
            )}
          </div>
        </CardContent>

        <CardFooter className="justify-end">
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Salvando...
              </>
            ) : (
              "Salvar livro na estante"
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
