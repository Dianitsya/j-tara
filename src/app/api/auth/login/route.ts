import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import {
  findPmsAdminById,
  findPmsAdminByIdentifier,
  verifyLaravelBcryptPassword,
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

      // Jika akun tertaut dengan PMS dan password diubah di PMS, sinkronkan dari public.admins
      if (!valid && user.pmsAdminId) {
        const pmsAdmin = await findPmsAdminById(user.pmsAdminId);
        if (
          pmsAdmin &&
          (await verifyLaravelBcryptPassword(plainPassword, pmsAdmin.password))
        ) {
          valid = true;
          const syncedHash = pmsAdmin.password.replace(/^\$2y\$/, "$2a$");
          user = await prisma.user.update({
            where: { id: user.id },
            data: { passwordHash: syncedHash, name: pmsAdmin.name },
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
      // SSO Fallback: cek akun admin aktif di Property Management Software (public.admins)
      const pmsAdmin = await findPmsAdminByIdentifier(identifier);
      if (!pmsAdmin) {
        return NextResponse.json(
          { error: "Email atau password salah" },
          { status: 401 }
        );
      }

      const validPms = await verifyLaravelBcryptPassword(
        plainPassword,
        pmsAdmin.password
      );
      if (!validPms) {
        return NextResponse.json(
          { error: "Email atau password salah" },
          { status: 401 }
        );
      }

      // Cek apakah pmsAdminId sudah pernah ditautkan (misal email berubah di PMS)
      const linkedByPmsId = await prisma.user.findUnique({
        where: { pmsAdminId: pmsAdmin.id },
      });

      const syncedHash = pmsAdmin.password.replace(/^\$2y\$/, "$2a$");

      if (linkedByPmsId) {
        user = await prisma.user.update({
          where: { id: linkedByPmsId.id },
          data: {
            name: pmsAdmin.name,
            email: pmsAdmin.email,
            passwordHash: syncedHash,
          },
        });
      } else {
        // Auto-provision akun Partner J-Tara yang tertaut ke public.admins
        user = await prisma.user.create({
          data: {
            pmsAdminId: pmsAdmin.id,
            name: pmsAdmin.name,
            email: pmsAdmin.email,
            passwordHash: syncedHash,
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
