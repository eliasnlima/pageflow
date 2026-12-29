"use client";

import { useState } from "react";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

interface BookCoverProps {
  title: string;
  coverUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-16 w-11 rounded-md text-[10px]",
  md: "h-24 w-16 rounded-lg text-xs",
  lg: "h-40 w-28 rounded-xl text-sm",
};

export function BookCover({
  title,
  coverUrl,
  size = "md",
  className,
}: BookCoverProps) {
  const [failed, setFailed] = useState(false);

  if (coverUrl && !failed) {
    return (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden border bg-muted shadow-xs",
          SIZE_CLASSES[size],
          className
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl}
          alt={`Capa de ${title}`}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`Sem capa para ${title}`}
      className={cn(
        "flex shrink-0 flex-col items-center justify-center gap-1 border bg-gradient-to-br from-zinc-900 via-zinc-800 to-zinc-900 p-2 text-center font-medium text-zinc-100 shadow-xs",
        SIZE_CLASSES[size],
        className
      )}
    >
      <BookOpen className="h-4 w-4 text-primary" />
      <span className="line-clamp-3 leading-tight">{title}</span>
    </div>
  );
}
