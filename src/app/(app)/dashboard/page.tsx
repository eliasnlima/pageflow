import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BookPlus, Play, Plus, Timer } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardData } from "@/server/services/dashboard-stats";
import { ActivityCard } from "@/components/sessions/activity-card";
import { StatsSummary } from "@/components/sessions/stats-summary";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Início",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { stats, sessions, activeTimer, booksCount } = await getDashboardData(
    user.id,
    user.timezone
  );

  const firstName = user.name.split(" ")[0] ?? "Leitor";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Olá, {firstName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Acompanhe seu ritmo de leitura e compartilhe suas conquistas.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/sessions/new">
              <Plus className="h-4 w-4" />
              Registrar manual
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/read">
              <Play className="h-4 w-4 fill-current" />
              Iniciar leitura
            </Link>
          </Button>
        </div>
      </div>

      {activeTimer && (
        <Card className="border-primary/40 bg-accent/40">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Timer className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">
                  Leitura em andamento: {activeTimer.book.title}
                </p>
                <p className="text-xs text-muted-foreground">
                  Status:{" "}
                  {activeTimer.status === "RUNNING" ? "Cronometrando" : "Pausado"}
                </p>
              </div>
            </div>
            <Button asChild size="sm">
              <Link href="/read">Abrir cronômetro</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <StatsSummary stats={stats} />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight">
            Atividades recentes
          </h2>
          {sessions.length > 0 && (
            <span className="text-xs text-muted-foreground">
              {sessions.length}{" "}
              {sessions.length === 1 ? "registro" : "registros"}
            </span>
          )}
        </div>

        {sessions.length === 0 ? (
          <Card className="border-dashed">
            <CardHeader className="items-center text-center">
              <CardTitle className="text-lg">
                Nenhuma leitura registrada ainda
              </CardTitle>
              <CardDescription className="max-w-md">
                {booksCount === 0
                  ? "Comece adicionando o livro que você está lendo na sua estante para registrar sua primeira atividade."
                  : "Inicie o cronômetro ou lance uma leitura manual para gerar seu primeiro card do Instagram."}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap justify-center gap-2 pb-8">
              {booksCount === 0 ? (
                <Button asChild>
                  <Link href="/books/new">
                    <BookPlus className="h-4 w-4" />
                    Adicionar primeiro livro
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild>
                    <Link href="/read">
                      <Play className="h-4 w-4 fill-current" />
                      Iniciar cronômetro
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/sessions/new">
                      <Plus className="h-4 w-4" />
                      Registrar manualmente
                    </Link>
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {sessions.map((session) => (
              <ActivityCard
                key={session.id}
                session={session}
                timezone={user.timezone}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
