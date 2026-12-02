import { prisma } from "@/lib/db";
import { ok, toErrorResponse } from "@/lib/http";
import { PUBLIC_ACTIVE_ORG_WHERE, syncWorkspaceSubscriptions } from "@/lib/subscription";

export async function GET() {
  try {
    await syncWorkspaceSubscriptions();
    const workspaces = await prisma.organization.findMany({
      where: PUBLIC_ACTIVE_ORG_WHERE,
      include: {
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            slug: true,
            capacity: true,
            pricePerHour: true,
            type: true,
            imageUrl: true,
            openTime: true,
            closeTime: true,
          },
        },
        facilities: {
          where: { isAvailable: true },
          select: {
            id: true,
            name: true,
            category: true,
            price: true,
            icon: true,
            description: true,
            servings: true,
          },
        },
      },
      orderBy: [{ rating: "desc" }, { name: "asc" }],
    });

    // Format DTO
    const formatted = workspaces.map((ws) => ({
      id: ws.id,
      name: ws.name,
      slug: ws.slug,
      shortName: ws.shortName,
      faculty: ws.faculty,
      description: ws.description,
      address: ws.address,
      city: ws.city,
      rating: ws.rating,
      imageUrl: ws.imageUrl,
      colorHex: ws.colorHex,
      subscriptionFee: Number(ws.subscriptionFee),
      subscriptionStatus: ws.subscriptionStatus,
      rooms: ws.rooms.map((r) => ({
        ...r,
        pricePerHour: Number(r.pricePerHour),
      })),
      facilities: ws.facilities.map((f) => ({
        ...f,
        price: Number(f.price),
      })),
    }));

    return ok(formatted);
  } catch (error) {
    return toErrorResponse(error);
  }
}
