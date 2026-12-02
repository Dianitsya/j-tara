import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { calculateCommission, formatIDR } from "@/lib/utils";
import { sendOtaInvoiceEmail } from "@/lib/mailer";
import { upsertConsolidatedOtaInvoice } from "@/lib/ota-billing";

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
    const referral = await prisma.referral.findUnique({
      where: { id },
      include: {
        property: {
          include: {
            owner: { select: { name: true, email: true, companyName: true } },
          },
        },
      },
    });

    if (!referral) {
      return NextResponse.json({ error: "Referral tidak ditemukan" }, { status: 404 });
    }

    const isOwner = referral.property.ownerId === user.id;
    const isAdmin = user.role === "ADMIN";
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { status, bookingAmount, notes } = body;

    if (status === "BOOKING_CONFIRMED") {
      const resolvedAmount =
        Number(bookingAmount) || referral.property.priceFrom * referral.nights;
      const finalCommission = calculateCommission(
        resolvedAmount,
        referral.property.otaCommissionType,
        referral.property.otaCommissionRate
      );

      const updated = await prisma.referral.update({
        where: { id },
        data: {
          status: "BOOKING_CONFIRMED",
          bookingAmount: resolvedAmount,
          finalCommission,
          notes: notes !== undefined ? String(notes) : referral.notes,
        },
      });

      const invoice = await upsertConsolidatedOtaInvoice({
        propertyId: referral.propertyId,
        referralId: referral.id,
        commissionAmount: finalCommission,
      });

      await prisma.notification.create({
        data: {
          userId: referral.property.ownerId,
          propertyId: referral.propertyId,
          referralId: referral.id,
          title: invoice.isNew
            ? `Tagihan Komisi OTA Baru (${invoice.invoiceNumber})`
            : `Tagihan Komisi OTA Diperbarui (${invoice.invoiceNumber})`,
          message: `Booking dari referral ${referral.code} di "${referral.property.name}" (+${formatIDR(
            finalCommission
          )}) telah dikonfirmasi. Total kewajiban OTA berjalan untuk properti ini sekarang ${formatIDR(
            invoice.amount
          )} (${invoice.referralCount} booking, Invoice ${invoice.invoiceNumber}).`,
          type: "OTA_OBLIGATION",
        },
      });

      if (referral.property.owner?.email) {
        void sendOtaInvoiceEmail({
          ownerEmail: referral.property.owner.email,
          ownerName: referral.property.owner.companyName || referral.property.owner.name,
          propertyName: referral.property.name,
          referralCode: referral.code,
          invoiceNumber: invoice.invoiceNumber,
          bookingAmount: resolvedAmount,
          commissionAmount: invoice.amount,
          dueDate: invoice.dueDate,
        });
      }

      return NextResponse.json({ referral: updated, invoice });
    }

    const updated = await prisma.referral.update({
      where: { id },
      data: {
        status: status || referral.status,
        notes: notes !== undefined ? String(notes) : referral.notes,
      },
    });

    return NextResponse.json({ referral: updated });
  } catch (error) {
    console.error("PATCH /api/referrals/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status referral" },
      { status: 500 }
    );
  }
}
