import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const where =
      user.role === "ADMIN" ? {} : { property: { ownerId: user.id } };

    const invoices = await prisma.otaInvoice.findMany({
      where,
      include: {
        property: {
          select: {
            id: true,
            name: true,
            city: true,
            owner: { select: { name: true, companyName: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const proofRows = await prisma.$queryRaw<
      { id: string; payment_proof_url: string | null }[]
    >`SELECT id, payment_proof_url FROM ota_invoices`;
    const proofMap = new Map(proofRows.map((r) => [r.id, r.payment_proof_url]));

    const refRows = await prisma.$queryRaw<
      {
        id: string;
        code: string;
        guest_name: string | null;
        booking_amount: number | null;
        final_commission: number | null;
        ota_invoice_id: string | null;
      }[]
    >`
      SELECT id, code, guest_name, booking_amount, final_commission, ota_invoice_id
      FROM referrals
      WHERE ota_invoice_id IS NOT NULL
      ORDER BY created_at DESC
    `;

    const refsByInvoice = new Map<
      string,
      {
        id: string;
        code: string;
        guestName: string | null;
        bookingAmount: number | null;
        finalCommission: number | null;
      }[]
    >();

    for (const r of refRows) {
      if (!r.ota_invoice_id) continue;
      const list = refsByInvoice.get(r.ota_invoice_id) || [];
      list.push({
        id: r.id,
        code: r.code,
        guestName: r.guest_name,
        bookingAmount: r.booking_amount,
        finalCommission: r.final_commission,
      });
      refsByInvoice.set(r.ota_invoice_id, list);
    }

    const enriched = invoices.map((inv) => {
      const includedRefs = refsByInvoice.get(inv.id) || [];
      return {
        ...inv,
        paymentProofUrl: proofMap.get(inv.id) || null,
        referrals: includedRefs,
        referral: includedRefs[0] || {
          id: inv.referralId || "",
          code: "-",
          guestName: "-",
          bookingAmount: null,
        },
      };
    });

    return NextResponse.json({ invoices: enriched });
  } catch (error) {
    console.error("GET /api/invoices error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar tagihan OTA" },
      { status: 500 }
    );
  }
}
