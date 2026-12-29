import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { BookShelf } from "@/components/books/book-shelf";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Estante",
};

export default async function BooksPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const books = await prisma.book.findMany({
    where: { userId: user.id },
    orderBy: [{ updatedAt: "desc" }],
    include: {
      _count: {
        select: { sessions: true },
      },
    },
  });

  const shelfItems = books.map((book) => ({
    id: book.id,
    title: book.title,
    author: book.author,
    coverUrl: book.coverUrl,
    totalPages: book.totalPages,
    currentPage: book.currentPage,
    status: book.status,
    sessionsCount: book._count.sessions,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Minha Estante</h1>
          <p className="text-sm text-muted-foreground">
            Gerencie suas leituras atuais, fila e livros concluídos.
          </p>
        </div>

        <Button asChild>
          <Link href="/books/new">
            <Plus className="h-4 w-4" />
            Adicionar livro
          </Link>
        </Button>
      </div>

      <BookShelf books={shelfItems} />
    </div>
  );
}
