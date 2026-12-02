import nodemailer from "nodemailer";
import { prisma } from "./prisma";
import { formatIDR } from "./utils";

function createTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 2525;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

async function getBankInfo() {
  try {
    const rows = await prisma.$queryRaw<
      {
        bank_name: string;
        bank_account_number: string;
        bank_account_name: string;
      }[]
    >`SELECT bank_name, bank_account_number, bank_account_name FROM platform_settings WHERE id = 'default' LIMIT 1`;
    if (rows && rows.length > 0) {
      return {
        bankName: rows[0].bank_name,
        accountNumber: rows[0].bank_account_number,
        accountName: rows[0].bank_account_name,
      };
    }
  } catch {
    // fallback
  }
  return {
    bankName: "BCA",
    accountNumber: "8810-2233-44",
    accountName: "PT J-Tara Digital Hospitality",
  };
}

function wrapHtml(title: string, bodyHtml: string): string {
  return `
  <div style="font-family:'Plus Jakarta Sans',Arial,sans-serif;background:#F7F9FC;padding:24px;color:#0F172A;">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
      <div style="background:linear-gradient(90deg,#0F2A47,#1D63B8);padding:20px 24px;color:#FFFFFF;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#BFDBFE;font-weight:700;">J-TARA TRAVEL</div>
        <h2 style="margin:6px 0 0;font-size:18px;font-weight:800;">${title}</h2>
      </div>
      <div style="padding:24px;font-size:14px;line-height:1.6;color:#334155;">
        ${bodyHtml}
      </div>
      <div style="padding:14px 24px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;text-align:center;">
        Email otomatis dari J-TARA TRAVEL &middot; Ekosistem TERRA
      </div>
    </div>
  </div>`;
}

async function sendMailSafe(to: string | null | undefined, subject: string, html: string) {
  if (!to) return;
  const transporter = createTransporter();
  if (!transporter) {
    console.log(`[J-Tara Mailer] SMTP_USER/SMTP_PASS belum diisi di .env. Skip kirim email ke ${to}: ${subject}`);
    return;
  }
  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || "J-TARA TRAVEL <no-reply@jtara.id>",
      to,
      subject,
      html,
    });
  } catch (err) {
    console.error("[J-Tara Mailer] Gagal mengirim email:", err);
  }
}

export async function sendNewReferralEmail(params: {
  ownerEmail: string;
  ownerName: string;
  propertyName: string;
  referralCode: string;
  guestName: string;
  guestPhone?: string | null;
  checkInDate?: string | null;
  nights: number;
  channel: string;
  estimatedCommission: number;
}) {
  const html = wrapHtml(
    `Tamu Baru dari J-Tara (${params.referralCode})`,
    `
      <p>Halo <strong>${params.ownerName}</strong>,</p>
      <p>Ada calon tamu baru yang tertarik dengan properti <strong>${params.propertyName}</strong> melalui <strong>J-TARA TRAVEL</strong>.</p>
      <div style="background:#EDF4FC;border:1px solid #BFDBFE;border-radius:12px;padding:16px;margin:16px 0;">
        <div style="font-size:11px;text-transform:uppercase;color:#1D63B8;font-weight:700;">Kode Referensi J-Tara</div>
        <div style="font-size:22px;font-weight:800;letter-spacing:2px;color:#0F172A;font-family:monospace;margin-top:4px;">${params.referralCode}</div>
      </div>
      <table style="width:100%;font-size:13px;border-collapse:collapse;">
        <tr><td style="padding:6px 0;color:#64748B;">Nama Tamu</td><td style="padding:6px 0;font-weight:700;text-align:right;">${params.guestName}</td></tr>
        ${params.guestPhone ? `<tr><td style="padding:6px 0;color:#64748B;">No. HP / WA</td><td style="padding:6px 0;font-weight:700;text-align:right;">${params.guestPhone}</td></tr>` : ""}
        ${params.checkInDate ? `<tr><td style="padding:6px 0;color:#64748B;">Rencana Check-in</td><td style="padding:6px 0;font-weight:700;text-align:right;">${params.checkInDate} (${params.nights} malam)</td></tr>` : ""}
        <tr><td style="padding:6px 0;color:#64748B;">Kanal Kontak</td><td style="padding:6px 0;font-weight:700;text-align:right;">${params.channel === "WEBSITE_PMS" ? "Website Properti" : "WhatsApp Properti"}</td></tr>
        <tr><td style="padding:6px 0;color:#64748B;">Estimasi Komisi OTA</td><td style="padding:6px 0;font-weight:700;color:#B45309;text-align:right;">${formatIDR(params.estimatedCommission)}</td></tr>
      </table>
      <p style="margin-top:16px;">Jika tamu menyelesaikan pemesanan, mohon konfirmasi di <strong>Portal Partner J-Tara</strong> agar tagihan komisi OTA tercatat dengan rapi.</p>
    `
  );

  await sendMailSafe(
    params.ownerEmail,
    `[J-Tara] Tamu Baru untuk ${params.propertyName} (${params.referralCode})`,
    html
  );
}

export async function sendOtaInvoiceEmail(params: {
  ownerEmail: string;
  ownerName: string;
  propertyName: string;
  referralCode: string;
  invoiceNumber: string;
  bookingAmount: number;
  commissionAmount: number;
  dueDate: Date;
}) {
  const bank = await getBankInfo();
  const html = wrapHtml(
    `Tagihan Komisi OTA Terbit (${params.invoiceNumber})`,
    `
      <p>Halo <strong>${params.ownerName}</strong>,</p>
      <p>Booking tamu dari referral <strong>${params.referralCode}</strong> di <strong>${params.propertyName}</strong> telah terkonfirmasi.</p>
      <div style="background:#FFFBEB;border:1px solid #FDE68A;border-radius:12px;padding:16px;margin:16px 0;">
        <div style="font-size:12px;color:#92400E;">Total Kewajiban Komisi OTA:</div>
        <div style="font-size:24px;font-weight:800;color:#B45309;margin:4px 0;">${formatIDR(params.commissionAmount)}</div>
        <div style="font-size:12px;color:#64748B;">Invoice: <strong>${params.invoiceNumber}</strong> &middot; Nilai Booking: ${formatIDR(params.bookingAmount)}</div>
        <div style="font-size:12px;color:#64748B;">Jatuh Tempo: ${params.dueDate.toLocaleDateString("id-ID")}</div>
      </div>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:14px;font-size:13px;">
        <div style="font-weight:700;color:#0F172A;margin-bottom:4px;">Transfer Bank (1 Pintu):</div>
        <div>Bank <strong>${bank.bankName}</strong> &mdash; <span style="font-family:monospace;font-weight:800;">${bank.accountNumber}</span></div>
        <div>a.n. <strong>${bank.accountName}</strong></div>
      </div>
      <p style="margin-top:16px;">Setelah transfer, silakan unggah bukti transfer melalui <strong>Portal Partner J-Tara &rarr; Tab Tagihan OTA</strong>.</p>
    `
  );

  await sendMailSafe(
    params.ownerEmail,
    `[J-Tara] Tagihan Komisi OTA ${params.invoiceNumber} — ${formatIDR(params.commissionAmount)}`,
    html
  );
}

export async function sendPaymentVerifiedEmail(params: {
  ownerEmail: string;
  ownerName: string;
  propertyName: string;
  invoiceNumber: string;
  amount: number;
}) {
  const html = wrapHtml(
    `Pembayaran Komisi OTA Lunas (${params.invoiceNumber})`,
    `
      <p>Halo <strong>${params.ownerName}</strong>,</p>
      <p>Terima kasih! Pembayaran komisi OTA untuk <strong>${params.propertyName}</strong> telah diverifikasi <strong>LUNAS (PAID)</strong> oleh Admin J-Tara.</p>
      <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:16px;margin:16px 0;">
        <div style="font-size:12px;color:#065F46;">Invoice: <strong>${params.invoiceNumber}</strong></div>
        <div style="font-size:22px;font-weight:800;color:#047857;margin-top:4px;">${formatIDR(params.amount)} &mdash; LUNAS</div>
      </div>
    `
  );

  await sendMailSafe(
    params.ownerEmail,
    `[J-Tara] Pembayaran Lunas (${params.invoiceNumber})`,
    html
  );
}
