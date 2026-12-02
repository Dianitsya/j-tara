import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { formatIDR } from "@/lib/utils";
import { sendPaymentVerifiedEmail } from "@/lib/mailer";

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
    const invoice = await prisma.otaInvoice.findUnique({
      where: { id },
      include: {
        property: {
          include: {
            owner: { select: { name: true, email: true, companyName: true } },
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice tidak ditemukan" }, { status: 404 });
    }

    const isOwner = invoice.property.ownerId === user.id;
    const isAdmin = user.role === "ADMIN";
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { action, paymentMethod, paymentNote, paymentProofUrl } = body;

    if (action === "SUBMIT_PAYMENT" && (isOwner || isAdmin)) {
      const updated = await prisma.otaInvoice.update({
        where: { id },
        data: {
          status: "VERIFYING",
          paymentMethod: paymentMethod ? String(paymentMethod) : "Transfer Bank",
          paymentNote: paymentNote ? String(paymentNote) : "Menunggu verifikasi Admin J-Tara",
        },
      });

      if (paymentProofUrl) {
        await prisma.$executeRaw`
          UPDATE ota_invoices
          SET payment_proof_url = ${String(paymentProofUrl)}, updated_at = NOW()
          WHERE id = ${id}
        `;
      }

      const admins = await prisma.user.findMany({ where: { role: "ADMIN" } });
      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            propertyId: invoice.propertyId,
            title: `Konfirmasi Bayar OTA (${invoice.invoiceNumber})`,
            message: `Partner "${invoice.property.name}" melaporkan pembayaran komisi OTA sebesar ${formatIDR(
              invoice.amount
            )} via ${updated.paymentMethod}${paymentProofUrl ? " (dilengkapi bukti transfer)" : ""}. Mohon verifikasi.`,
            type: "PAYMENT_CONFIRMED",
          })),
        });
      }

      return NextResponse.json({
        invoice: { ...updated, paymentProofUrl: paymentProofUrl || null },
      });
    }

    if (action === "MARK_PAID" && isAdmin) {
      const updated = await prisma.otaInvoice.update({
        where: { id },
        data: {
          status: "PAID",
          paidAt: new Date(),
          paymentMethod: paymentMethod || invoice.paymentMethod || "Transfer Bank",
          paymentNote: paymentNote || invoice.paymentNote || "Lunas diverifikasi Admin",
        },
      });

      // Mark ALL referrals bundled in this invoice as PAID!
      await prisma.$executeRaw`
        UPDATE referrals
        SET status = 'PAID', updated_at = NOW()
        WHERE ota_invoice_id = ${id}
      `;

      await prisma.notification.create({
        data: {
          userId: invoice.property.ownerId,
          propertyId: invoice.propertyId,
          title: `Pembayaran Komisi OTA Lunas (${invoice.invoiceNumber})`,
          message: `Terima kasih! Pembayaran komisi OTA sebesar ${formatIDR(
            invoice.amount
          )} untuk properti "${invoice.property.name}" telah diverifikasi LUNAS oleh Admin J-Tara. Tagihan OTA baru akan dibuat otomatis saat ada booking berikutnya.`,
          type: "PAYMENT_CONFIRMED",
        },
      });

      if (invoice.property.owner?.email) {
        void sendPaymentVerifiedEmail({
          ownerEmail: invoice.property.owner.email,
          ownerName: invoice.property.owner.companyName || invoice.property.owner.name,
          propertyName: invoice.property.name,
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.amount,
        });
      }

      return NextResponse.json({ invoice: updated });
    }

    return NextResponse.json({ error: "Aksi tidak valid" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/invoices/[id] error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui invoice" },
      { status: 500 }
    );
  }
}
