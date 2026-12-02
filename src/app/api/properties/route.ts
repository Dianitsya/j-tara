import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { parseJsonArray, slugify } from "@/lib/utils";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const city = searchParams.get("city")?.trim() || "";
    const category = searchParams.get("category")?.trim() || "";
    const facility = searchParams.get("facility")?.trim() || "";
    const facilitiesParam = searchParams.get("facilities")?.trim() || "";
    const scope = searchParams.get("scope") || "public";

    const user = await getCurrentUser();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const where: any = {};

    if (scope === "mine") {
      if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      where.ownerId = user.id;
    } else if (scope === "all") {
      if (!user || user.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else {
      where.status = "APPROVED";
    }

    if (category && category !== "Semua") {
      where.category = category;
    }
    if (city && city !== "Semua") {
      where.city = { contains: city };
    }

    const properties = await prisma.property.findMany({
      where,
      include: {
        owner: {
          select: { id: true, name: true, companyName: true, email: true, phone: true },
        },
        _count: {
          select: { referrals: true, otaInvoices: true },
        },
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    });

    let formatted = properties.map((p) => ({
      ...p,
      photos: parseJsonArray(p.photos),
      facilities: parseJsonArray(p.facilities),
    }));

    if (search) {
      const q = search.toLowerCase();
      formatted = formatted.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.facilities.some((f) => f.toLowerCase().includes(q))
      );
    }

    const requiredFacilities = facilitiesParam
      ? facilitiesParam
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean)
      : facility
      ? [facility.toLowerCase()]
      : [];

    if (requiredFacilities.length > 0) {
      formatted = formatted.filter((p) =>
        requiredFacilities.every((req) =>
          p.facilities.some((f) => f.toLowerCase() === req)
        )
      );
    }

    return NextResponse.json({ properties: formatted });
  } catch (error) {
    console.error("GET /api/properties error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar properti" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Silakan login sebagai Partner untuk memasang iklan properti" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      name,
      category,
      city,
      address,
      description,
      priceFrom,
      photos,
      facilities,
      bookingUrl,
      whatsappNumber,
      webhookUrl,
    } = body;

    if (!name || !city || !address) {
      return NextResponse.json(
        { error: "Nama properti, kota/lokasi, dan alamat wajib diisi" },
        { status: 400 }
      );
    }

    if (!bookingUrl && !whatsappNumber) {
      return NextResponse.json(
        { error: "Isi minimal salah satu: Link Website/PMS atau Nomor WhatsApp" },
        { status: 400 }
      );
    }

    const photoList = Array.isArray(photos) && photos.length > 0
      ? photos.filter(Boolean)
      : [
          "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80",
        ];

    const facilityList = Array.isArray(facilities) ? facilities.filter(Boolean) : [];

    const property = await prisma.property.create({
      data: {
        ownerId: user.id,
        slug: slugify(String(name)),
        name: String(name).trim(),
        category: String(category || "Villa"),
        city: String(city).trim(),
        address: String(address).trim(),
        description: String(description || "Properti pilihan terverifikasi di J-Tara.").trim(),
        priceFrom: Math.max(50000, Number(priceFrom) || 500000),
        photos: JSON.stringify(photoList),
        facilities: JSON.stringify(facilityList),
        bookingUrl: bookingUrl ? String(bookingUrl).trim() : null,
        whatsappNumber: whatsappNumber ? String(whatsappNumber).trim() : null,
        webhookUrl: webhookUrl ? String(webhookUrl).trim() : null,
        status: user.role === "ADMIN" ? "APPROVED" : "PENDING",
      },
    });

    // Notify Admins about new property listing
    if (user.role !== "ADMIN") {
      const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            propertyId: property.id,
            title: "Iklan Properti Baru Menunggu Verifikasi",
            message: `${user.companyName || user.name} mengajukan iklan properti "${property.name}" (${property.city}).`,
            type: "PROPERTY_APPROVED",
          })),
        });
      }
    }

    return NextResponse.json(
      {
        property: {
          ...property,
          photos: photoList,
          facilities: facilityList,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/properties error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan iklan properti" },
      { status: 500 }
    );
  }
}
