"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, LogOut, Sparkles } from "lucide-react";
import { toast } from "sonner";
import {
  logoutAction,
  updateProfileAction,
  type ActionState,
} from "@/actions/auth.actions";
import {
  normalizeHandle,
  SUPPORTED_TIMEZONES,
} from "@/lib/validations/auth";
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

interface ProfileFormProps {
  user: {
    name: string;
    email: string;
    handle: string | null;
    timezone: string;
  };
}

const initialState: ActionState = {};

export function ProfileForm({ user }: ProfileFormProps) {
  const [state, formAction, isPending] = useActionState(
    updateProfileAction,
    initialState
  );
  const [handleInput, setHandleInput] = useState(user.handle ?? "");
  const [timezone, setTimezone] = useState(user.timezone);

  useEffect(() => {
    if (state.success) {
      toast.success(state.success);
    }
    if (state.error) {
      toast.error(state.error);
    }
  }, [state]);

  const previewHandle = normalizeHandle(handleInput);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Dados do Leitor</CardTitle>
          <CardDescription>
            Seu @handle aparece opcionalmente como assinatura nos cards e
            stickers do Instagram.
          </CardDescription>
        </CardHeader>

        <form action={formAction}>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" value={user.email} disabled />
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Nome</Label>
              <Input
                id="name"
                name="name"
                defaultValue={user.name}
                required
                minLength={2}
                maxLength={80}
              />
              {state.fieldErrors?.name?.[0] && (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.name[0]}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="handle">@handle (para os cards)</Label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                  @
                </span>
                <Input
                  id="handle"
                  name="handle"
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="seu.perfil"
                  className="pl-7"
                />
              </div>
              {state.fieldErrors?.handle?.[0] ? (
                <p className="text-xs text-destructive">
                  {state.fieldErrors.handle[0]}
                </p>
              ) : (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span>
                    Prévia no card:{" "}
                    <strong className="text-foreground">
                      {previewHandle ? `@${previewHandle}` : "oculto"}
                    </strong>
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="timezone">Fuso horário</Label>
              <input type="hidden" name="timezone" value={timezone} />
              <Select value={timezone} onValueChange={setTimezone}>
                <SelectTrigger id="timezone">
                  <SelectValue placeholder="Selecione o fuso horário" />
                </SelectTrigger>
                <SelectContent>
                  {SUPPORTED_TIMEZONES.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      {tz.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Usado para calcular sua sequência diária (streak) e metas da
                semana sem erro na virada do dia.
              </p>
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
                "Salvar alterações"
              )}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Sessão</CardTitle>
          <CardDescription>
            Encerre sua sessão atual neste dispositivo.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" className="text-destructive">
              <LogOut className="h-4 w-4" />
              Sair da conta
            </Button>
          </form>
        </CardFooter>
      </Card>
    </div>
  );
}
