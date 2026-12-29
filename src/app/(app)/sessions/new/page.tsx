import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ManualSessionForm } from "@/components/sessions/manual-session-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Registrar leitura manual",
};

export default async function NewManualSessionPage({
  searchParams,
}: {
  searchParams: Promise<{ bookId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;

  const books = await prisma.book.findMany({
    where: { userId: user.id },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      id: true,
      title: true,
      author: true,
      currentPage: true,
      totalPages: true,
      status: true,
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Voltar">
          <Link href="/dashboard">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Registrar leitura manual
          </h1>
          <p className="text-sm text-muted-foreground">
            Lance o tempo e as páginas de uma leitura já realizada.
          </p>
        </div>
      </div>

      <ManualSessionForm books={books} initialBookId={params.bookId} />
    </div>
  );
}
