import crypto from "crypto";
import { prisma } from "./prisma";
import { generateInvoiceNumber } from "./utils";

interface InvoiceSummary {
  id: string;
  invoiceNumber: string;
  amount: number;
  status: string;
  dueDate: Date;
  isNew: boolean;
  referralCount: number;
}

/**
 * Consolidated OTA Billing per Property:
 * - If the property already has an open `UNPAID` invoice, accumulate this referral's
 *   commission into that same `UNPAID` invoice and link the referral to it.
 * - If the property has NO `UNPAID` invoice (e.g. previous invoice was already submitted
 *   for verification `VERIFYING` or already `PAID`), create a brand new invoice!
 */
export async function upsertConsolidatedOtaInvoice(params: {
  propertyId: string;
  referralId: string;
  commissionAmount: number;
}): Promise<InvoiceSummary> {
  const { propertyId, referralId, commissionAmount } = params;

  // Check if this referral is already attached to an invoice
  const existingLink = await prisma.$queryRaw<
    { ota_invoice_id: string | null }[]
  >`SELECT ota_invoice_id FROM referrals WHERE id = ${referralId} LIMIT 1`;

  if (existingLink[0]?.ota_invoice_id) {
    const existingInvId = existingLink[0].ota_invoice_id;
    // Recalculate total amount from all confirmed referrals in this invoice
    const sumRows = await prisma.$queryRaw<{ total: number; cnt: number }[]>`
      SELECT COALESCE(SUM(COALESCE(final_commission, estimated_commission, 0)), 0)::int AS total,
             COUNT(*)::int AS cnt
      FROM referrals
      WHERE ota_invoice_id = ${existingInvId}
    `;
    const total = sumRows[0]?.total || commissionAmount;
    const cnt = sumRows[0]?.cnt || 1;

    await prisma.$executeRaw`
      UPDATE ota_invoices
      SET amount = ${total}, updated_at = NOW()
      WHERE id = ${existingInvId}
    `;

    const invRows = await prisma.$queryRaw<
      { id: string; invoice_number: string; amount: number; status: string; due_date: Date }[]
    >`SELECT id, invoice_number, amount, status, due_date FROM ota_invoices WHERE id = ${existingInvId} LIMIT 1`;

    const inv = invRows[0];
    return {
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      amount: inv.amount,
      status: inv.status,
      dueDate: new Date(inv.due_date),
      isNew: false,
      referralCount: cnt,
    };
  }

  // Look for an open UNPAID invoice for this property
  const openInvoices = await prisma.$queryRaw<
    { id: string; invoice_number: string; amount: number; status: string; due_date: Date }[]
  >`
    SELECT id, invoice_number, amount, status, due_date
    FROM ota_invoices
    WHERE property_id = ${propertyId} AND status = 'UNPAID'
    ORDER BY created_at DESC
    LIMIT 1
  `;

  if (openInvoices.length > 0) {
    const openInv = openInvoices[0];
    const newTotal = openInv.amount + commissionAmount;

    await prisma.$executeRaw`
      UPDATE ota_invoices
      SET amount = ${newTotal}, updated_at = NOW()
      WHERE id = ${openInv.id}
    `;

    await prisma.$executeRaw`
      UPDATE referrals
      SET ota_invoice_id = ${openInv.id}, updated_at = NOW()
      WHERE id = ${referralId}
    `;

    const cntRows = await prisma.$queryRaw<{ cnt: number }[]>`
      SELECT COUNT(*)::int AS cnt FROM referrals WHERE ota_invoice_id = ${openInv.id}
    `;

    return {
      id: openInv.id,
      invoiceNumber: openInv.invoice_number,
      amount: newTotal,
      status: openInv.status,
      dueDate: new Date(openInv.due_date),
      isNew: false,
      referralCount: cntRows[0]?.cnt || 1,
    };
  }

  // No open UNPAID invoice -> create a fresh invoice for this property!
  const newId = `inv_${crypto.randomBytes(10).toString("hex")}`;
  const invoiceNumber = generateInvoiceNumber();
  const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await prisma.$executeRaw`
    INSERT INTO ota_invoices (id, invoice_number, property_id, referral_id, amount, status, due_date, created_at, updated_at)
    VALUES (${newId}, ${invoiceNumber}, ${propertyId}, ${referralId}, ${commissionAmount}, 'UNPAID', ${dueDate}, NOW(), NOW())
  `;

  await prisma.$executeRaw`
    UPDATE referrals
    SET ota_invoice_id = ${newId}, updated_at = NOW()
    WHERE id = ${referralId}
  `;

  return {
    id: newId,
    invoiceNumber,
    amount: commissionAmount,
    status: "UNPAID",
    dueDate,
    isNew: true,
    referralCount: 1,
  };
}
