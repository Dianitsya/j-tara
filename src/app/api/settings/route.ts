import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

interface SettingRow {
  id: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
  payment_instruction: string | null;
}

const DEFAULT_SETTING = {
  bankName: "BCA",
  bankAccountNumber: "8810-2233-44",
  bankAccountName: "PT J-Tara Digital Hospitality",
  paymentInstruction: "Cantumkan nomor invoice pada berita transfer.",
};

export async function GET() {
  try {
    const rows = await prisma.$queryRaw<SettingRow[]>`
      SELECT id, bank_name, bank_account_number, bank_account_name, payment_instruction
      FROM platform_settings
      WHERE id = 'default'
      LIMIT 1
    `;

    if (!rows || rows.length === 0) {
      return NextResponse.json({ settings: DEFAULT_SETTING });
    }

    const row = rows[0];
    return NextResponse.json({
      settings: {
        bankName: row.bank_name,
        bankAccountNumber: row.bank_account_number,
        bankAccountName: row.bank_account_name,
        paymentInstruction: row.payment_instruction || "",
      },
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ settings: DEFAULT_SETTING });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const bankName = String(body.bankName || "").trim();
    const bankAccountNumber = String(body.bankAccountNumber || "").trim();
    const bankAccountName = String(body.bankAccountName || "").trim();
    const paymentInstruction = body.paymentInstruction
      ? String(body.paymentInstruction).trim()
      : null;

    if (!bankName || !bankAccountNumber || !bankAccountName) {
      return NextResponse.json(
        { error: "Nama bank, nomor rekening, dan atas nama wajib diisi" },
        { status: 400 }
      );
    }

    await prisma.$executeRaw`
      INSERT INTO platform_settings (id, bank_name, bank_account_number, bank_account_name, payment_instruction, updated_at)
      VALUES ('default', ${bankName}, ${bankAccountNumber}, ${bankAccountName}, ${paymentInstruction}, NOW())
      ON CONFLICT (id) DO UPDATE SET
        bank_name = EXCLUDED.bank_name,
        bank_account_number = EXCLUDED.bank_account_number,
        bank_account_name = EXCLUDED.bank_account_name,
        payment_instruction = EXCLUDED.payment_instruction,
        updated_at = NOW()
    `;

    return NextResponse.json({
      settings: {
        bankName,
        bankAccountNumber,
        bankAccountName,
        paymentInstruction: paymentInstruction || "",
      },
    });
  } catch (error) {
    console.error("PATCH /api/settings error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan rekening" },
      { status: 500 }
    );
  }
}
