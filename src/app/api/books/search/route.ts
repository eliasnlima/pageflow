import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { bookSearchQuerySchema } from "@/lib/validations/book";
import { searchExternalBooks } from "@/server/services/book-search";

export const maxDuration = 30;

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = bookSearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
    page: searchParams.get("page") ?? 1,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.flatten().fieldErrors.q?.[0] ??
          parsed.error.flatten().fieldErrors.page?.[0] ??
          "Parâmetro de busca inválido.",
      },
      { status: 400 }
    );
  }

  const data = await searchExternalBooks(parsed.data.q, parsed.data.page);
  return NextResponse.json(data);
}
