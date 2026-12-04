import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import {
  authenticatePmsAdmin,
  verifyLinkedPmsAdminPassword,
} from "@/lib/pms";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email dan password wajib diisi" },
        { status: 400 }
      );
    }

    const identifier = String(email).trim().toLowerCase();
    const plainPassword = String(password);

    let user = await prisma.user.findUnique({
      where: { email: identifier },
    });

    if (user) {
      let valid = await bcrypt.compare(plainPassword, user.passwordHash);

      // Jika akun tertaut dengan PMS dan password diubah di PMS, sinkronkan dari PMS
      if (!valid && user.pmsAdminId) {
        const synced = await verifyLinkedPmsAdminPassword(
          user.email,
          user.pmsAdminId,
          plainPassword
        );
        if (synced) {
          valid = true;
          user = await prisma.user.update({
            where: { id: user.id },
            data: {
              passwordHash: synced.syncedPasswordHash,
              name: synced.admin.name,
            },
          });
        }
      }

      if (!valid) {
        return NextResponse.json(
          { error: "Email atau password salah" },
          { status: 401 }
        );
      }
    } else {
      // SSO Fallback: cek akun admin aktif di TerraPrime (via API atau public.admins)
      const pmsAuth = await authenticatePmsAdmin(identifier, plainPassword);
      if (!pmsAuth) {
        return NextResponse.json(
          { error: "Email atau password salah" },
          { status: 401 }
        );
      }

      const { admin: pmsAdmin, syncedPasswordHash } = pmsAuth;

      // Cek apakah pmsAdminId sudah pernah ditautkan (misal email berubah di PMS)
      const linkedByPmsId = await prisma.user.findUnique({
        where: { pmsAdminId: pmsAdmin.id },
      });

      if (linkedByPmsId) {
        user = await prisma.user.update({
          where: { id: linkedByPmsId.id },
          data: {
            name: pmsAdmin.name,
            email: pmsAdmin.email,
            passwordHash: syncedPasswordHash,
          },
        });
      } else {
        // Auto-provision akun Partner J-Tara yang tertaut ke admin PMS
        user = await prisma.user.create({
          data: {
            pmsAdminId: pmsAdmin.id,
            name: pmsAdmin.name,
            email: pmsAdmin.email,
            passwordHash: syncedPasswordHash,
            role: "PARTNER",
          },
        });
      }
    }

    await setSessionCookie(user.id, user.role);

    return NextResponse.json({
      user: {
        id: user.id,
        pmsAdminId: user.pmsAdminId,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        companyName: user.companyName,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json({ error: "Gagal login" }, { status: 500 });
  }
}
