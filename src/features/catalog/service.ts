import { db } from "@/lib/db";
export async function catalog(page = 1) {
  return db.domain.findMany({
    orderBy: { name: "asc" },
    take: 50,
    skip: (page - 1) * 50,
    include: {
      topics: { orderBy: { title: "asc" } },
      assessments: {
        orderBy: [{ title: "asc" }, { id: "asc" }],
        include: {
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { number: "desc" },
            take: 1,
            select: {
              id: true,
              number: true,
              timeLimitMinutes: true,
              _count: { select: { questions: true } },
            },
          },
        },
      },
    },
  });
}

export async function catalogCount() {
  return db.domain.count();
}
