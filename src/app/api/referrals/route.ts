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

    const referrals = await prisma.referral.findMany({
      where,
      include: {
        property: {
          select: {
            id: true,
            name: true,
            category: true,
            city: true,
            priceFrom: true,
            otaCommissionType: true,
            otaCommissionRate: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ referrals });
  } catch (error) {
    console.error("GET /api/referrals error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data referral" },
      { status: 500 }
    );
  }
}
