import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AddBookTabs } from "@/components/books/add-book-tabs";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Adicionar livro",
};

export default function NewBookPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Voltar">
          <Link href="/books">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Adicionar livro</h1>
          <p className="text-sm text-muted-foreground">
            Pesquise no catálogo ou cadastre manualmente na sua estante.
          </p>
        </div>
      </div>

      <AddBookTabs />
    </div>
  );
}
