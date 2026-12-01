import { prisma } from "@/lib/db";
import { ok, fail, toErrorResponse } from "@/lib/http";

export async function GET(
  _request: Request,
  props: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await props.params;

    const ws = await prisma.organization.findUnique({
      where: { slug },
      include: {
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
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
    });

    if (!ws) return fail("Workspace tidak ditemukan.", 404);

    const formatted = {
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
      rooms: ws.rooms.map((r) => ({
        ...r,
        pricePerHour: Number(r.pricePerHour),
      })),
      facilities: ws.facilities.map((f) => ({
        ...f,
        price: Number(f.price),
      })),
    };

    return ok(formatted);
  } catch (error) {
    return toErrorResponse(error);
  }
}
