import { prisma } from "./db";

export interface TopSpenderItem {
  userId: string;
  name: string;
  imageUrl: string | null;
  sessions: number;
  totalSpent: number;
}

export function getCurrentMonthPrefix(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export async function getMonthlyTopSpenders(
  monthPrefix = getCurrentMonthPrefix(),
  limit = 5,
): Promise<TopSpenderItem[]> {
  const rows = await prisma.booking.findMany({
    where: {
      deletedAt: null,
      status: { not: "DIBATALKAN" },
      date: { startsWith: monthPrefix },
      organization: { isActive: true },
      createdBy: { isActive: true, role: "USER" },
    },
    select: {
      createdById: true,
      totalPrice: true,
      createdBy: {
        select: {
          id: true,
          name: true,
          imageUrl: true,
        },
      },
    },
  });

  const map = new Map<string, TopSpenderItem>();
  for (const row of rows) {
    const existing = map.get(row.createdById) ?? {
      userId: row.createdBy.id,
      name: row.createdBy.name,
      imageUrl: row.createdBy.imageUrl ?? null,
      sessions: 0,
      totalSpent: 0,
    };
    existing.sessions += 1;
    existing.totalSpent += Number(row.totalPrice) || 0;
    map.set(row.createdById, existing);
  }

  return [...map.values()]
    .sort((a, b) => b.totalSpent - a.totalSpent || b.sessions - a.sessions)
    .slice(0, limit);
}
