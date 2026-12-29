import Link from "next/link";
import { BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-primary">
        <BookOpen className="h-6 w-6" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-widest text-primary">
        Erro 404
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight">
        Página não encontrada
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        O livro ou sessão que você procurou não existe ou foi removido.
      </p>
      <div className="mt-6 flex gap-2">
        <Button asChild>
          <Link href="/dashboard">Ir para o início</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/books">Ver estante</Link>
        </Button>
      </div>
    </main>
  );
}
