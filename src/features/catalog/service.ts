import { db } from "@/lib/db";
export async function catalog() {
  return db.domain.findMany({
    orderBy: { name: "asc" },
    take: 50,
    include: {
      topics: { orderBy: { title: "asc" } },
      assessments: {
        include: {
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { number: "desc" },
            take: 1,
            select: { id: true, number: true, timeLimitMinutes: true },
          },
        },
      },
    },
  });
}
