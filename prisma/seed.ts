import { PrismaClient, BookStatus, SessionSource } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("demo123456", 10);

  const user = await prisma.user.upsert({
    where: { email: "demo@pageflow.app" },
    update: {},
    create: {
      name: "Leitor Demo",
      email: "demo@pageflow.app",
      passwordHash,
      handle: "leitordemo",
      timezone: "America/Sao_Paulo",
    },
  });

  const existingBooks = await prisma.book.count({
    where: { userId: user.id },
  });

  if (existingBooks > 0) {
    console.log("Seed já aplicado anteriormente. Pulando criação de livros/sessões.");
    return;
  }

  const dune = await prisma.book.create({
    data: {
      userId: user.id,
      title: "Duna",
      author: "Frank Herbert",
      isbn: "9788576573135",
      totalPages: 680,
      currentPage: 148,
      status: BookStatus.READING,
    },
  });

  const atomicHabits = await prisma.book.create({
    data: {
      userId: user.id,
      title: "Hábitos Atômicos",
      author: "James Clear",
      isbn: "9788550807560",
      totalPages: 320,
      currentPage: 320,
      status: BookStatus.FINISHED,
    },
  });

  const now = new Date();
  const oneDayMs = 24 * 60 * 60 * 1000;

  await prisma.readingSession.createMany({
    data: [
      {
        userId: user.id,
        bookId: dune.id,
        title: "Leitura da manhã com café",
        notes: "Não devo ter medo. O medo é o assassino da mente.",
        startedAt: new Date(now.getTime() - 45 * 60 * 1000),
        endedAt: now,
        durationSeconds: 45 * 60,
        startPage: 112,
        endPage: 148,
        pagesRead: 36,
        source: SessionSource.TIMER,
      },
      {
        userId: user.id,
        bookId: dune.id,
        title: "Sessão antes de dormir",
        startedAt: new Date(now.getTime() - oneDayMs - 30 * 60 * 1000),
        endedAt: new Date(now.getTime() - oneDayMs),
        durationSeconds: 30 * 60,
        startPage: 88,
        endPage: 112,
        pagesRead: 24,
        source: SessionSource.TIMER,
      },
      {
        userId: user.id,
        bookId: atomicHabits.id,
        title: "Capítulo final concluído!",
        notes: "Você não sobe ao nível dos seus objetivos. Você cai ao nível dos seus sistemas.",
        startedAt: new Date(now.getTime() - 2 * oneDayMs - 50 * 60 * 1000),
        endedAt: new Date(now.getTime() - 2 * oneDayMs),
        durationSeconds: 50 * 60,
        startPage: 275,
        endPage: 320,
        pagesRead: 45,
        source: SessionSource.MANUAL,
      },
    ],
  });

  console.log(`Seed concluído para ${user.email} (senha: demo123456)`);
}

main()
  .catch((error) => {
    console.error("Erro no seed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
