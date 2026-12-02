import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calculateCommission, formatIDR } from "@/lib/utils";
import { sendOtaInvoiceEmail } from "@/lib/mailer";
import { upsertConsolidatedOtaInvoice } from "@/lib/ota-billing";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-JTara-Key",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { referralCode, bookingAmount, pmsBookingId, guestName } = body;

    if (!referralCode) {
      return NextResponse.json(
        { error: "referralCode wajib dikirim (contoh: JTARA-XXXXXX)" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const referral = await prisma.referral.findUnique({
      where: { code: String(referralCode).trim().toUpperCase() },
      include: {
        property: {
          include: {
            owner: { select: { name: true, email: true, companyName: true } },
          },
        },
      },
    });

    if (!referral) {
      return NextResponse.json(
        { error: `Kode referral ${referralCode} tidak ditemukan di J-Tara` },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    const resolvedAmount =
      Number(bookingAmount) || referral.property.priceFrom * referral.nights;
    const finalCommission = calculateCommission(
      resolvedAmount,
      referral.property.otaCommissionType,
      referral.property.otaCommissionRate
    );

    const updatedReferral = await prisma.referral.update({
      where: { id: referral.id },
      data: {
        status: "BOOKING_CONFIRMED",
        bookingAmount: resolvedAmount,
        finalCommission,
        guestName: guestName ? String(guestName) : referral.guestName,
        notes: pmsBookingId
          ? `Terkonfirmasi otomatis dari PMS (Booking ID: ${pmsBookingId})`
          : "Terkonfirmasi otomatis via Webhook PMS",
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
          ? `Tagihan OTA Baru (${invoice.invoiceNumber})`
          : `Tagihan OTA Ditambahkan (${invoice.invoiceNumber})`,
        message: `PMS melaporkan booking sukses untuk tamu ${updatedReferral.guestName} (Ref: ${referral.code}, komisi +${formatIDR(
          finalCommission
        )}). Total kewajiban OTA properti "${referral.property.name}" sekarang ${formatIDR(
          invoice.amount
        )} (${invoice.referralCount} booking).`,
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

    return NextResponse.json(
      {
        ok: true,
        message: "Booking referral berhasil dikonfirmasi & digabungkan ke tagihan OTA properti",
        referralCode: referral.code,
        bookingAmount: resolvedAmount,
        otaCommission: finalCommission,
        totalInvoiceAmount: invoice.amount,
        invoiceNumber: invoice.invoiceNumber,
        referralCountInInvoice: invoice.referralCount,
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("POST /api/webhooks/pms-confirm error:", error);
    return NextResponse.json(
      { error: "Gagal memproses webhook konfirmasi PMS" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
