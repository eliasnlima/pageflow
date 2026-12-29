import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CardStudio } from "@/components/share/card-studio";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Compartilhar no Instagram",
};

export default async function ShareSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ justFinished?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [{ id }, query] = await Promise.all([params, searchParams]);

  const session = await prisma.readingSession.findFirst({
    where: { id, userId: user.id },
    include: {
      book: {
        select: {
          title: true,
          coverUrl: true,
          totalPages: true,
        },
      },
    },
  });

  if (!session) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="icon" aria-label="Voltar">
          <Link href={`/sessions/${session.id}`}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Estúdio Instagram
          </h1>
          <p className="text-sm text-muted-foreground">
            {session.book.title} · Personalize e exporte em PNG alta resolução.
          </p>
        </div>
      </div>

      <CardStudio
        sessionId={session.id}
        bookTitle={session.book.title}
        hasCover={Boolean(session.book.coverUrl)}
        hasPages={Boolean(session.pagesRead && session.pagesRead > 0)}
        hasProgress={Boolean(
          session.book.totalPages && session.book.totalPages > 0
        )}
        hasNotes={Boolean(session.notes)}
        userHandle={user.handle}
        justFinished={query.justFinished === "1"}
      />
    </div>
  );
}
