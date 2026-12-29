"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BookStatus } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createBookSchema,
  updateBookSchema,
  updateBookStatusSchema,
} from "@/lib/validations/book";
import { enrichBookMetadata } from "@/server/services/book-search";

export type BookActionResult = {
  error?: string;
  success?: string;
  bookId?: string;
  totalPages?: number | null;
  fieldErrors?: Record<string, string[] | undefined>;
};

export async function createBookFromSearchAction(input: {
  title: string;
  author: string;
  isbn: string | null;
  externalId: string | null;
  coverUrl: string | null;
  totalPages: number | null;
  status?: BookStatus;
}): Promise<BookActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = createBookSchema.safeParse({
    ...input,
    currentPage: 0,
    status: input.status ?? BookStatus.READING,
  });

  if (!parsed.success) {
    return {
      error: "Dados do livro inválidos.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const enriched = await enrichBookMetadata({
    title: parsed.data.title,
    author: parsed.data.author,
    isbn: parsed.data.isbn,
    totalPages: parsed.data.totalPages,
  });

  const book = await prisma.book.create({
    data: {
      userId: session.user.id,
      ...parsed.data,
      isbn: enriched.isbn,
      totalPages: enriched.totalPages,
    },
    select: { id: true },
  });

  revalidatePath("/books");
  revalidatePath("/dashboard");

  return {
    success: "Livro adicionado à sua estante!",
    bookId: book.id,
    totalPages: enriched.totalPages,
  };
}

export async function createBookManualAction(
  _prevState: BookActionResult,
  formData: FormData
): Promise<BookActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = createBookSchema.safeParse({
    title: formData.get("title"),
    author: formData.get("author"),
    isbn: formData.get("isbn"),
    externalId: null,
    coverUrl: formData.get("coverUrl"),
    totalPages: formData.get("totalPages"),
    currentPage: formData.get("currentPage"),
    status: formData.get("status") || BookStatus.READING,
  });

  if (!parsed.success) {
    return {
      error: "Corrija os campos destacados antes de salvar.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const data = parsed.data;
  const adjustedCurrentPage =
    data.status === BookStatus.FINISHED && data.totalPages
      ? data.totalPages
      : data.currentPage;

  const book = await prisma.book.create({
    data: {
      userId: session.user.id,
      ...data,
      currentPage: adjustedCurrentPage,
    },
    select: { id: true },
  });

  revalidatePath("/books");
  revalidatePath("/dashboard");
  redirect(`/books/${book.id}`);
}

export async function updateBookAction(
  _prevState: BookActionResult,
  formData: FormData
): Promise<BookActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = updateBookSchema.safeParse({
    bookId: formData.get("bookId"),
    title: formData.get("title"),
    author: formData.get("author"),
    isbn: formData.get("isbn"),
    externalId: undefined,
    coverUrl: formData.get("coverUrl"),
    totalPages: formData.get("totalPages"),
    currentPage: formData.get("currentPage"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    return {
      error: "Verifique os campos destacados.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const { bookId, title, author, isbn, coverUrl, totalPages, currentPage, status } =
    parsed.data;

  const existing = await prisma.book.findFirst({
    where: { id: bookId, userId: session.user.id },
    select: { id: true },
  });

  if (!existing) {
    return { error: "Livro não encontrado na sua estante." };
  }

  await prisma.book.update({
    where: { id: bookId },
    data: {
      title,
      author,
      isbn,
      coverUrl,
      totalPages,
      currentPage,
      status,
    },
  });

  revalidatePath("/books");
  revalidatePath(`/books/${bookId}`);
  revalidatePath("/dashboard");

  return { success: "Livro atualizado com sucesso!" };
}

export async function updateBookStatusAction(
  bookId: string,
  status: BookStatus
): Promise<BookActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const parsed = updateBookStatusSchema.safeParse({ bookId, status });
  if (!parsed.success) {
    return { error: "Status inválido." };
  }

  const existing = await prisma.book.findFirst({
    where: { id: parsed.data.bookId, userId: session.user.id },
    select: { id: true, totalPages: true, currentPage: true },
  });

  if (!existing) {
    return { error: "Livro não encontrado." };
  }

  const nextCurrentPage =
    parsed.data.status === BookStatus.FINISHED && existing.totalPages
      ? existing.totalPages
      : existing.currentPage;

  await prisma.book.update({
    where: { id: existing.id },
    data: {
      status: parsed.data.status,
      currentPage: nextCurrentPage,
    },
  });

  revalidatePath("/books");
  revalidatePath(`/books/${existing.id}`);
  revalidatePath("/dashboard");

  return { success: "Status atualizado!" };
}

export async function deleteBookAction(bookId: string): Promise<BookActionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Sessão expirada. Faça login novamente." };
  }

  const existing = await prisma.book.findFirst({
    where: { id: bookId, userId: session.user.id },
    select: { id: true },
  });

  if (!existing) {
    return { error: "Livro não encontrado." };
  }

  await prisma.book.delete({
    where: { id: existing.id },
  });

  revalidatePath("/books");
  revalidatePath("/dashboard");
  redirect("/books");
}
