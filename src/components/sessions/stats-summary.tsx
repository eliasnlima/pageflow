import { BookOpen, Clock, Flame, Gauge } from "lucide-react";
import { formatDuration } from "@/lib/domain/metrics";
import type { DashboardStats } from "@/server/services/dashboard-stats";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";

export function StatsSummary({ stats }: { stats: DashboardStats }) {
  const items = [
    {
      label: "Tempo na semana",
      value: formatDuration(stats.weeklySeconds),
      sub:
        stats.weeklySessionsCount === 1
          ? "1 sessão"
          : `${stats.weeklySessionsCount} sessões`,
      icon: Clock,
    },
    {
      label: "Páginas na semana",
      value: String(stats.weeklyPages),
      sub: stats.weeklyPages === 1 ? "página lida" : "páginas lidas",
      icon: BookOpen,
    },
    {
      label: "Sequência",
      value:
        stats.currentStreak === 1
          ? "1 dia"
          : `${stats.currentStreak} dias`,
      sub: stats.currentStreak > 0 ? "ritmo ativo" : "comece hoje",
      icon: Flame,
      highlight: stats.currentStreak > 0,
    },
    {
      label: "Ritmo médio",
      value: stats.averagePace ? `${stats.averagePace}` : "—",
      sub: stats.averagePace ? "páginas / hora" : "sem páginas ainda",
      icon: Gauge,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.label}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 p-4 pb-1.5">
              <CardDescription className="text-xs font-medium">
                {item.label}
              </CardDescription>
              <Icon
                className={`h-4 w-4 ${
                  item.highlight ? "text-primary" : "text-muted-foreground"
                }`}
              />
            </CardHeader>
            <CardContent className="p-4 pt-0">
              <p className="text-xl font-bold tracking-tight tabular-nums">
                {item.value}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {item.sub}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
