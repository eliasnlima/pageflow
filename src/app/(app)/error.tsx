"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Erro na aplicação:", error);
  }, [error]);

  return (
    <Card className="mx-auto my-8 max-w-md">
      <CardContent className="flex flex-col items-center py-10 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-semibold">Algo deu errado</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Não foi possível carregar esta tela agora. Tente novamente ou volte
          para o início.
        </p>
        <div className="mt-5 flex gap-2">
          <Button onClick={reset}>Tentar novamente</Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">Ir para o início</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
