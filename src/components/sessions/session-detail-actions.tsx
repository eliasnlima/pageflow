"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteSessionAction,
  updateSessionAction,
  type SessionActionState,
} from "@/actions/session.actions";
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

interface SessionDetailActionsProps {
  session: {
    id: string;
    title: string | null;
    notes: string | null;
    durationSeconds: number;
    startPage: number | null;
    endPage: number | null;
    pagesRead: number | null;
  };
}

const initialState: SessionActionState = {};

export function SessionDetailActions({ session }: SessionDetailActionsProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeletePending, startDeleteTransition] = useTransition();

  const [editState, editFormAction, isEditPending] = useActionState(
    updateSessionAction,
    initialState
  );

  const initialHours = Math.floor(session.durationSeconds / 3600);
  const initialMinutes = Math.floor((session.durationSeconds % 3600) / 60);

  useEffect(() => {
    if (editState.success) {
      toast.success(editState.success);
      setEditOpen(false);
    }
    if (editState.error) {
      toast.error(editState.error);
    }
  }, [editState]);

  function handleDelete() {
    startDeleteTransition(async () => {
      const result = await deleteSessionAction(session.id);
      if (result?.error) {
        toast.error(result.error);
      }
    });
  }

  return (
    <div className="flex items-center gap-2">
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Pencil className="h-4 w-4" />
            Editar
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar sessão de leitura</DialogTitle>
            <DialogDescription>
              Ajuste duração, páginas, título ou citação desta atividade.
            </DialogDescription>
          </DialogHeader>

          <form action={editFormAction} className="space-y-4">
            <input type="hidden" name="sessionId" value={session.id} />

            <div className="space-y-1.5">
              <Label htmlFor="edit-session-title">Título</Label>
              <Input
                id="edit-session-title"
                name="title"
                maxLength={120}
                defaultValue={session.title ?? ""}
                placeholder="Ex.: Leitura da manhã"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-hours">Horas</Label>
                <Input
                  id="edit-hours"
                  name="durationHours"
                  type="number"
                  min={0}
                  max={24}
                  defaultValue={initialHours}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-minutes">Minutos</Label>
                <Input
                  id="edit-minutes"
                  name="durationMinutes"
                  type="number"
                  min={0}
                  max={59}
                  defaultValue={initialMinutes}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="edit-start" className="text-xs">
                  Pág. inicial
                </Label>
                <Input
                  id="edit-start"
                  name="startPage"
                  type="number"
                  min={0}
                  max={50000}
                  defaultValue={session.startPage ?? ""}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-end" className="text-xs">
                  Pág. final
                </Label>
                <Input
                  id="edit-end"
                  name="endPage"
                  type="number"
                  min={0}
                  max={50000}
                  defaultValue={session.endPage ?? ""}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-pages" className="text-xs">
                  Págs lidas
                </Label>
                <Input
                  id="edit-pages"
                  name="pagesRead"
                  type="number"
                  min={0}
                  max={50000}
                  defaultValue={session.pagesRead ?? ""}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-notes">Nota / citação</Label>
              <textarea
                id="edit-notes"
                name="notes"
                rows={3}
                maxLength={600}
                defaultValue={session.notes ?? ""}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
            <DialogTitle>Excluir sessão de leitura?</DialogTitle>
            <DialogDescription>
              Esta atividade será removida do seu histórico e as estatísticas do
              painel serão recalculadas automaticamente.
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
                "Excluir sessão"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
