import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  buildReferralTargetUrl,
  calculateCommission,
  formatIDR,
  generateReferralCode,
  isFnbCategory,
} from "@/lib/utils";
import { sendNewReferralEmail } from "@/lib/mailer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      propertyId,
      channel,
      guestName,
      guestPhone,
      guestEmail,
      checkInDate,
      visitTime,
      nights,
      notes,
    } = body;

    if (!propertyId) {
      return NextResponse.json({ error: "propertyId wajib diisi" }, { status: 400 });
    }

    const property = await prisma.property.findUnique({
      where: { id: String(propertyId) },
      include: { owner: { select: { name: true, email: true, companyName: true } } },
    });

    if (!property) {
      return NextResponse.json({ error: "Properti tidak ditemukan" }, { status: 404 });
    }

    const isFnb = isFnbCategory(property.category);
    const resolvedChannel: "WEBSITE_PMS" | "WHATSAPP" = isFnb
      ? "WHATSAPP"
      : channel === "WEBSITE_PMS" && property.bookingUrl
      ? "WEBSITE_PMS"
      : channel === "WHATSAPP" && property.whatsappNumber
      ? "WHATSAPP"
      : property.bookingUrl
      ? "WEBSITE_PMS"
      : "WHATSAPP";

    const referralCode = generateReferralCode();
    const nightsCount = Math.max(1, Number(nights) || (isFnb ? 2 : 1));
    const estimatedBooking = property.priceFrom * nightsCount;
    const estimatedCommission = calculateCommission(
      estimatedBooking,
      property.otaCommissionType,
      property.otaCommissionRate
    );
    const formattedSchedule = isFnb
      ? [
          checkInDate ? String(checkInDate).trim() : "",
          visitTime ? String(visitTime).trim() : "",
        ]
          .filter(Boolean)
          .join(" ") || null
      : checkInDate
      ? String(checkInDate).trim()
      : null;

    const targetUrl = buildReferralTargetUrl({
      channel: resolvedChannel,
      bookingUrl: property.bookingUrl,
      whatsappNumber: property.whatsappNumber,
      propertyName: property.name,
      category: property.category,
      referralCode,
      guestName: guestName ? String(guestName).trim() : null,
      checkInDate: checkInDate ? String(checkInDate).trim() : null,
      visitTime: visitTime ? String(visitTime).trim() : null,
      nights: nightsCount,
      notes: notes ? String(notes).trim() : null,
    });

    // Optional real-time webhook push to the property's PMS
    let webhookDelivered = false;
    let webhookStatus = "Notifikasi Dashboard Partner (Tanpa Webhook PMS)";

    if (property.webhookUrl) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 2500);
        const res = await fetch(property.webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-JTara-Event": "referral.created",
            "X-JTara-Referral-Code": referralCode,
          },
          body: JSON.stringify({
            event: "jtara.referral.created",
            referralCode,
            propertyId: property.id,
            propertyName: property.name,
            channel: resolvedChannel,
            guest: {
              name: guestName || "Tamu J-Tara",
              phone: guestPhone || null,
              email: guestEmail || null,
            },
            stay: {
              checkInDate: checkInDate || null,
              nights: nightsCount,
            },
            otaAgreement: {
              commissionType: property.otaCommissionType,
              commissionRate: property.otaCommissionRate,
              estimatedCommission,
            },
            timestamp: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        webhookDelivered = res.ok;
        webhookStatus = res.ok
          ? `${res.status} OK (Terkirim ke PMS)`
          : `HTTP ${res.status} (Fallback ke Notifikasi Dashboard)`;
      } catch {
        webhookDelivered = false;
        webhookStatus = "Webhook PMS tidak terjangkau (Tercatat di Dashboard Partner)";
      }
    }

    const referral = await prisma.referral.create({
      data: {
        code: referralCode,
        propertyId: property.id,
        guestName: guestName ? String(guestName).trim() : "Tamu J-Tara",
        guestPhone: guestPhone ? String(guestPhone).trim() : null,
        guestEmail: guestEmail ? String(guestEmail).trim() : null,
        checkInDate: formattedSchedule,
        nights: nightsCount,
        channel: resolvedChannel,
        targetUrl,
        status: "CLICKED",
        estimatedCommission,
        webhookDelivered,
        webhookStatus,
        notes: notes ? String(notes).trim() : null,
      },
    });

    const commissionText =
      property.otaCommissionType === "PERCENTAGE"
        ? `${property.otaCommissionRate}% dari total transaksi`
        : `${formatIDR(property.otaCommissionRate)} flat per booking`;

    // Immediately notify the Property Owner!
    await prisma.notification.create({
      data: {
        userId: property.ownerId,
        propertyId: property.id,
        referralId: referral.id,
        title: `Tamu Baru dari J-Tara! (${referralCode})`,
        message: `${referral.guestName} mengklik properti "${property.name}" via ${
          resolvedChannel === "WEBSITE_PMS" ? "Website/PMS" : "WhatsApp"
        } dengan kode referral ${referralCode}. Jika tamu melakukan booking, berlaku kewajiban komisi OTA sebesar ${commissionText} (estimasi ${formatIDR(
          estimatedCommission
        )}).`,
        type: "REFERRAL_NEW",
      },
    });

    // Send email notification to Property Owner (non-blocking)
    if (property.owner?.email) {
      void sendNewReferralEmail({
        ownerEmail: property.owner.email,
        ownerName: property.owner.companyName || property.owner.name,
        propertyName: property.name,
        referralCode,
        guestName: referral.guestName || "Tamu J-Tara",
        guestPhone: referral.guestPhone,
        checkInDate: referral.checkInDate,
        nights: nightsCount,
        channel: resolvedChannel,
        estimatedCommission,
      });
    }

    return NextResponse.json(
      {
        referral,
        targetUrl,
        commissionInfo: {
          type: property.otaCommissionType,
          rate: property.otaCommissionRate,
          estimatedCommission,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/referrals/track error:", error);
    return NextResponse.json(
      { error: "Gagal membuat kode referral J-Tara" },
      { status: 500 }
    );
  }
}
