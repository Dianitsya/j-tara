import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { extractCoordsFromMapUrl, isFnbCategory, parseJsonArray, parseNearbyPlaces, slugify } from "@/lib/utils";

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
      nearbyPlaces: parseNearbyPlaces(p.nearbyPlaces),
    }));

    if (search) {
      const q = search.toLowerCase();
      formatted = formatted.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.facilities.some((f) => f.toLowerCase().includes(q)) ||
          p.nearbyPlaces.some((n) => n.name.toLowerCase().includes(q))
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
      pmsPropertyId,
      name,
      category,
      city,
      address,
      latitude,
      longitude,
      mapUrl,
      nearbyPlaces,
      description,
      priceFrom,
      photos,
      facilities,
      bookingUrl,
      whatsappNumber,
      webhookUrl,
    } = body;

    let parsedPmsPropertyId: number | null = null;
    if (pmsPropertyId !== undefined && pmsPropertyId !== null && pmsPropertyId !== "") {
      parsedPmsPropertyId = Number(pmsPropertyId);
      if (!Number.isInteger(parsedPmsPropertyId) || parsedPmsPropertyId <= 0) {
        return NextResponse.json(
          { error: "pmsPropertyId tidak valid" },
          { status: 400 }
        );
      }

      const alreadyListed = await prisma.property.findUnique({
        where: { pmsPropertyId: parsedPmsPropertyId },
        select: { id: true },
      });
      if (alreadyListed) {
        return NextResponse.json(
          { error: "Properti PMS ini sudah pernah diiklankan di J-Tara" },
          { status: 409 }
        );
      }
    }

    if (!name || !city || !address) {
      return NextResponse.json(
        { error: "Nama properti, kota/lokasi, dan alamat wajib diisi" },
        { status: 400 }
      );
    }

    const isFnb = isFnbCategory(category);
    if (isFnb && !whatsappNumber) {
      return NextResponse.json(
        { error: "Nomor WhatsApp wajib diisi untuk kategori Restoran & Kafe" },
        { status: 400 }
      );
    }

    if (!isFnb && !bookingUrl && !whatsappNumber) {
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
    const nearbyList = Array.isArray(nearbyPlaces)
      ? nearbyPlaces
          .filter((item) => item && typeof item.name === "string" && item.name.trim())
          .map((item) => ({
            name: String(item.name).trim(),
            category: String(item.category || "Wisata").trim(),
            distance: String(item.distance || "").trim(),
          }))
      : [];

    const trimmedMapUrl = mapUrl ? String(mapUrl).trim() : null;
    let parsedLat =
      latitude !== undefined && latitude !== null && latitude !== "" && Number.isFinite(Number(latitude))
        ? Number(latitude)
        : null;
    let parsedLng =
      longitude !== undefined && longitude !== null && longitude !== "" && Number.isFinite(Number(longitude))
        ? Number(longitude)
        : null;

    if ((parsedLat === null || parsedLng === null) && trimmedMapUrl) {
      const extracted = extractCoordsFromMapUrl(trimmedMapUrl);
      if (extracted) {
        parsedLat = extracted.lat;
        parsedLng = extracted.lng;
      }
    }

    const property = await prisma.property.create({
      data: {
        ownerId: user.id,
        pmsPropertyId: parsedPmsPropertyId,
        slug: slugify(String(name)),
        name: String(name).trim(),
        category: String(category || "Villa"),
        city: String(city).trim(),
        address: String(address).trim(),
        latitude: parsedLat,
        longitude: parsedLng,
        mapUrl: trimmedMapUrl,
        nearbyPlaces: JSON.stringify(nearbyList),
        description: String(description || "Properti pilihan terverifikasi di J-Tara.").trim(),
        priceFrom: Math.max(
          isFnbCategory(category) ? 10000 : 50000,
          Number(priceFrom) || (isFnbCategory(category) ? 50000 : 500000)
        ),
        photos: JSON.stringify(photoList),
        facilities: JSON.stringify(facilityList),
        bookingUrl: isFnb ? null : bookingUrl ? String(bookingUrl).trim() : null,
        whatsappNumber: whatsappNumber ? String(whatsappNumber).trim() : null,
        webhookUrl: isFnb ? null : webhookUrl ? String(webhookUrl).trim() : null,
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
          nearbyPlaces: nearbyList,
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
