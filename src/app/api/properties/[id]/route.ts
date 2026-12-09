import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { extractCoordsFromMapUrl, isFnbCategory, parseJsonArray, parseNearbyPlaces } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const property = await prisma.property.findFirst({
      where: {
        OR: [{ id }, { slug: id }],
      },
      include: {
        owner: {
          select: { id: true, name: true, companyName: true },
        },
        _count: {
          select: { referrals: true },
        },
      },
    });

    if (!property) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    return NextResponse.json({
      property: {
        ...property,
        photos: parseJsonArray(property.photos),
        facilities: parseJsonArray(property.facilities),
        nearbyPlaces: parseNearbyPlaces(property.nearbyPlaces),
      },
    });
  } catch (error) {
    console.error("GET /api/properties/[id] error:", error);
    return NextResponse.json({ error: "Gagal memuat properti" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.property.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    const isOwner = existing.ownerId === user.id;
    const isAdmin = user.role === "ADMIN";
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data: any = {};

    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.category !== undefined) data.category = String(body.category);
    if (body.city !== undefined) data.city = String(body.city).trim();
    if (body.address !== undefined) data.address = String(body.address).trim();
    if (body.mapUrl !== undefined) {
      data.mapUrl = body.mapUrl ? String(body.mapUrl).trim() : null;
    }
    if (body.latitude !== undefined) {
      data.latitude =
        body.latitude !== null && body.latitude !== "" && Number.isFinite(Number(body.latitude))
          ? Number(body.latitude)
          : null;
    }
    if (body.longitude !== undefined) {
      data.longitude =
        body.longitude !== null && body.longitude !== "" && Number.isFinite(Number(body.longitude))
          ? Number(body.longitude)
          : null;
    }
    if (
      (data.latitude === undefined || data.latitude === null) &&
      (data.longitude === undefined || data.longitude === null) &&
      data.mapUrl
    ) {
      const extracted = extractCoordsFromMapUrl(data.mapUrl);
      if (extracted) {
        data.latitude = extracted.lat;
        data.longitude = extracted.lng;
      }
    }
    if (Array.isArray(body.nearbyPlaces)) {
      data.nearbyPlaces = JSON.stringify(
        body.nearbyPlaces
          .filter((item: { name?: unknown }) => item && typeof item.name === "string" && item.name.trim())
          .map((item: { name: string; category?: string; distance?: string }) => ({
            name: String(item.name).trim(),
            category: String(item.category || "Wisata").trim(),
            distance: String(item.distance || "").trim(),
          }))
      );
    }
    if (body.description !== undefined) data.description = String(body.description).trim();
    if (body.priceFrom !== undefined) {
      const targetCat = body.category !== undefined ? String(body.category) : existing.category;
      const isFnb = isFnbCategory(targetCat);
      data.priceFrom = Math.max(
        isFnb ? 10000 : 50000,
        Number(body.priceFrom) || (isFnb ? 50000 : 500000)
      );
    }
    if (Array.isArray(body.photos)) data.photos = JSON.stringify(body.photos.filter(Boolean));
    if (Array.isArray(body.facilities)) data.facilities = JSON.stringify(body.facilities.filter(Boolean));
    const targetCategory = body.category !== undefined ? String(body.category) : existing.category;
    const isFnbTarget = isFnbCategory(targetCategory);

    if (body.bookingUrl !== undefined) {
      data.bookingUrl = isFnbTarget ? null : body.bookingUrl ? String(body.bookingUrl).trim() : null;
    } else if (isFnbTarget && existing.bookingUrl) {
      data.bookingUrl = null;
    }
    if (body.whatsappNumber !== undefined) data.whatsappNumber = body.whatsappNumber ? String(body.whatsappNumber).trim() : null;
    if (body.webhookUrl !== undefined) {
      data.webhookUrl = isFnbTarget ? null : body.webhookUrl ? String(body.webhookUrl).trim() : null;
    } else if (isFnbTarget && existing.webhookUrl) {
      data.webhookUrl = null;
    }

    const nextWhatsapp = data.whatsappNumber !== undefined ? data.whatsappNumber : existing.whatsappNumber;
    if (isFnbTarget && !nextWhatsapp) {
      return NextResponse.json(
        { error: "Nomor WhatsApp wajib diisi untuk kategori Restoran & Kafe" },
        { status: 400 }
      );
    }

    // Owner-allowed status transitions: Takedown & Tayangkan Kembali
    const partnerTakedown =
      isOwner && !isAdmin && body.status === "TAKEDOWN" && existing.status === "APPROVED";
    const partnerReactivate =
      isOwner && !isAdmin && body.status === "APPROVED" && existing.status === "TAKEDOWN";

    if (partnerTakedown) {
      data.status = "TAKEDOWN";
    } else if (partnerReactivate) {
      data.status = "APPROVED";
    } else if (!isAdmin && body.status !== undefined && body.status !== existing.status) {
      return NextResponse.json(
        { error: "Perubahan status ini hanya dapat dilakukan oleh Admin" },
        { status: 403 }
      );
    }

    // Admin-only fields
    if (isAdmin) {
      if (body.status !== undefined) data.status = String(body.status);
      if (body.featured !== undefined) data.featured = Boolean(body.featured);
      if (body.otaCommissionType !== undefined) data.otaCommissionType = String(body.otaCommissionType);
      if (body.otaCommissionRate !== undefined) data.otaCommissionRate = Number(body.otaCommissionRate) || 10;
    }

    const updated = await prisma.property.update({
      where: { id },
      data,
    });

    // Notify admins when partner takes down or reactivates a property
    if (partnerTakedown || partnerReactivate) {
      const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
      if (admins.length > 0) {
        const reasonNote =
          typeof body.takedownReason === "string" && body.takedownReason.trim()
            ? ` Alasan: ${body.takedownReason.trim()}.`
            : "";
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            propertyId: existing.id,
            title: partnerTakedown
              ? `Iklan Di-takedown Partner: ${existing.name}`
              : `Iklan Ditayangkan Kembali: ${existing.name}`,
            message: partnerTakedown
              ? `${user.companyName || user.name} menonaktifkan (takedown) iklan "${existing.name}" dari katalog publik.${reasonNote}`
              : `${user.companyName || user.name} menayangkan kembali iklan "${existing.name}" di katalog publik J-Tara.`,
            type: "PROPERTY_APPROVED",
          })),
        });
      }
    }

    // Notify partner if admin changed status
    if (isAdmin && body.status && body.status !== existing.status) {
      await prisma.notification.create({
        data: {
          userId: existing.ownerId,
          propertyId: existing.id,
          title:
            body.status === "APPROVED"
              ? `Iklan Properti Disetujui: ${existing.name}`
              : body.status === "TAKEDOWN"
                ? `Iklan Properti Di-takedown Admin: ${existing.name}`
                : `Status Iklan Diperbarui: ${existing.name}`,
          message:
            body.status === "APPROVED"
              ? `Selamat! Properti "${existing.name}" kini tayang di katalog publik J-Tara dan siap menerima tamu referral.`
              : body.status === "TAKEDOWN"
                ? `Iklan properti "${existing.name}" dinonaktifkan sementara oleh Admin dari katalog publik J-Tara.`
                : `Status iklan "${existing.name}" diubah menjadi ${body.status}.`,
          type: "PROPERTY_APPROVED",
        },
      });
    }

    return NextResponse.json({
      property: {
        ...updated,
        photos: parseJsonArray(updated.photos),
        facilities: parseJsonArray(updated.facilities),
        nearbyPlaces: parseNearbyPlaces(updated.nearbyPlaces),
      },
    });
  } catch (error) {
    console.error("PATCH /api/properties/[id] error:", error);
    return NextResponse.json({ error: "Gagal memperbarui properti" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.property.findUnique({
      where: { id },
      include: {
        _count: {
          select: { referrals: true, otaInvoices: true },
        },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    if (existing.ownerId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (existing._count.referrals > 0 || existing._count.otaInvoices > 0) {
      return NextResponse.json(
        {
          error:
            "Properti ini sudah memiliki riwayat referral/tagihan OTA sehingga tidak dapat dihapus permanen. Gunakan fitur Takedown Iklan agar riwayat transaksi tetap aman.",
        },
        { status: 409 }
      );
    }

    await prisma.property.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/properties/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus properti" }, { status: 500 });
  }
}
