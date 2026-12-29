import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("Fase 0 — Smoke test", () => {
  it("combina classes Tailwind corretamente via cn()", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});
