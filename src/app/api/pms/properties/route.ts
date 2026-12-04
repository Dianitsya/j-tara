import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPmsPropertiesForAdmin } from "@/lib/pms";

/**
 * GET /api/pms/properties
 * Mengembalikan daftar properti aktif dari schema `public.properties` (PMS)
 * yang dimiliki/dikelola oleh akun admin PMS yang tertaut dengan user J-Tara saat ini.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!user.pmsAdminId) {
      return NextResponse.json({
        linkedToPms: false,
        properties: [],
      });
    }

    const properties = await getPmsPropertiesForAdmin(user.pmsAdminId);

    return NextResponse.json({
      linkedToPms: true,
      pmsAdminId: user.pmsAdminId,
      properties,
    });
  } catch (error) {
    console.error("GET /api/pms/properties error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data properti dari PMS" },
      { status: 500 }
    );
  }
}
