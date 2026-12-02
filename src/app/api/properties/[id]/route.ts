import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { parseJsonArray } from "@/lib/utils";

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
    if (body.description !== undefined) data.description = String(body.description).trim();
    if (body.priceFrom !== undefined) data.priceFrom = Math.max(50000, Number(body.priceFrom) || 500000);
    if (Array.isArray(body.photos)) data.photos = JSON.stringify(body.photos.filter(Boolean));
    if (Array.isArray(body.facilities)) data.facilities = JSON.stringify(body.facilities.filter(Boolean));
    if (body.bookingUrl !== undefined) data.bookingUrl = body.bookingUrl ? String(body.bookingUrl).trim() : null;
    if (body.whatsappNumber !== undefined) data.whatsappNumber = body.whatsappNumber ? String(body.whatsappNumber).trim() : null;
    if (body.webhookUrl !== undefined) data.webhookUrl = body.webhookUrl ? String(body.webhookUrl).trim() : null;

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

    // Notify partner if admin changed status
    if (isAdmin && body.status && body.status !== existing.status) {
      await prisma.notification.create({
        data: {
          userId: existing.ownerId,
          propertyId: existing.id,
          title:
            body.status === "APPROVED"
              ? `Iklan Properti Disetujui: ${existing.name}`
              : `Status Iklan Diperbarui: ${existing.name}`,
          message:
            body.status === "APPROVED"
              ? `Selamat! Properti "${existing.name}" kini tayang di katalog publik J-Tara dan siap menerima tamu referral.`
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
    const existing = await prisma.property.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    if (existing.ownerId !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.property.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/properties/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus properti" }, { status: 500 });
  }
}
