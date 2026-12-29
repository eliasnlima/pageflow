import Link from "next/link";
import { SessionSource } from "@prisma/client";
import { Quote, Share2, Timer } from "lucide-react";
import { calculatePace, formatDuration } from "@/lib/domain/metrics";
import { BookCover } from "@/components/books/book-cover";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";

export interface ActivityCardSession {
  id: string;
  title: string | null;
  notes: string | null;
  startedAt: Date;
  durationSeconds: number;
  startPage: number | null;
  endPage: number | null;
  pagesRead: number | null;
  source: SessionSource;
  book: {
    id: string;
    title: string;
    author: string;
    coverUrl: string | null;
  };
}

function formatSessionDate(date: Date, timezone: string) {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date);
  }
}

export function ActivityCard({
  session,
  timezone,
}: {
  session: ActivityCardSession;
  timezone: string;
}) {
  const pace = calculatePace(session.pagesRead, session.durationSeconds);

  return (
    <Card className="overflow-hidden transition-colors hover:border-primary/35">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/sessions/${session.id}`}
              className="line-clamp-1 text-base font-semibold leading-snug hover:text-primary"
            >
              {session.title || `Leitura de ${session.book.title}`}
            </Link>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatSessionDate(session.startedAt, timezone)}
            </p>
          </div>

          <Badge variant="secondary" className="shrink-0 gap-1 text-[10px]">
            {session.source === SessionSource.TIMER && (
              <Timer className="h-3 w-3 text-primary" />
            )}
            {session.source === SessionSource.TIMER ? "Cronômetro" : "Manual"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pb-4">
        <Link
          href={`/books/${session.book.id}`}
          className="flex items-center gap-3 rounded-lg bg-muted/40 p-2.5 transition-colors hover:bg-muted/70"
        >
          <BookCover
            title={session.book.title}
            coverUrl={session.book.coverUrl}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-sm font-medium">
              {session.book.title}
            </p>
            <p className="line-clamp-1 text-xs text-muted-foreground">
              {session.book.author}
            </p>
            {session.startPage !== null && session.endPage !== null && (
              <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                Pág. {session.startPage} → {session.endPage}
              </p>
            )}
          </div>
        </Link>

        {/* Grid de métricas da sessão */}
        <div className="grid grid-cols-3 divide-x rounded-lg border py-2.5 text-center">
          <div className="px-2">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Tempo
            </p>
            <p className="mt-0.5 text-base font-bold tabular-nums">
              {formatDuration(session.durationSeconds)}
            </p>
          </div>

          <div className="px-2">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Páginas
            </p>
            <p className="mt-0.5 text-base font-bold tabular-nums">
              {session.pagesRead !== null ? session.pagesRead : "—"}
            </p>
          </div>

          <div className="px-2">
            <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Ritmo
            </p>
            <p className="mt-0.5 text-base font-bold tabular-nums">
              {pace !== null ? `${pace} p/h` : "—"}
            </p>
          </div>
        </div>

        {session.notes && (
          <blockquote className="flex gap-2 rounded-lg border-l-2 border-primary bg-accent/35 px-3 py-2 text-xs italic text-foreground/90">
            <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <p className="line-clamp-3">{session.notes}</p>
          </blockquote>
        )}
      </CardContent>

      <CardFooter className="justify-between border-t bg-muted/20 px-5 py-3">
        <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs">
          <Link href={`/sessions/${session.id}`}>Ver detalhes</Link>
        </Button>

        <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
          <Link href={`/sessions/${session.id}/share`}>
            <Share2 className="h-3.5 w-3.5 text-primary" />
            Compartilhar no Instagram
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
